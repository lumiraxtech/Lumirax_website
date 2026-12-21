import {createSeed}from'./seed.mjs';
import {clone,walk,validateProject,safeStyle}from'./core.mjs';
import{motionFromMaterial}from'./motion-material.mjs';

const industries=['科技','建築','文創','醫療','電競','餐飲'];
const text=(v,max=1800)=>{if(typeof v!=='string'||!v.trim()||v.length>max)throw Error('範本文案不完整');return v.trim();};
const color=v=>{if(!/^#[\da-f]{6}$/i.test(v))throw Error('範本色彩不正確');return v;};
function terms(value){return new Set(String(value).match(/[\u3400-\u9fff]{2,}|[a-z]{3,}/gi)?.flatMap(word=>word.match(/[a-z]/i)?[word.toLowerCase()]:Array.from({length:Math.max(0,word.length-1)},(_,i)=>word.slice(i,i+2)))||[]);}
export function compileQualitySite(spec,photos,motions=[]){
 if(!spec||!/^[a-z0-9-]{3,80}$/.test(spec.id)||!industries.includes(spec.industry)||!Array.isArray(spec.sections)||spec.sections.length<4||spec.sections.length>8||!Array.isArray(spec.pages)||spec.pages.length!==3)throw Error('原創整站規格不完整');
 const name=text(spec.name,160),brand=text(spec.brand,100),direction=text(spec.artDirection,900),palette=Object.fromEntries(['background','foreground','accent','muted'].map(k=>[k,color(spec.palette?.[k])])),hero=spec.hero;
 for(const k of ['layout','eyebrow','title','body','cta','photoSubject'])text(hero?.[k]);
 const pool=photos.filter(a=>a.type==='image'&&a.category===spec.industry&&a.path?.startsWith('/library/')&&!a.meta?.licenseReview);
 if(pool.length<4)throw Error('需要已核對的產業照片，不能使用占位圖');
 let counter=0;const used=new Set(),media=new Set();
 function photo(subject){const wanted=terms(subject),ranked=pool.map(a=>({a,score:[...terms(a.name+' '+a.tags)].filter(t=>wanted.has(t)).length-(used.has(a.path)?100:0)})).sort((a,b)=>b.score-a.score||a.a.id.localeCompare(b.a.id));const a=ranked[0].a;used.add(a.path);media.add(a.path);return a;}
 const N=(type,name,props={},style={},children=[])=>({id:spec.id+'-n'+counter++,type,name,props,style,children});
 const T=(value,style={})=>N('text',String(value).slice(0,28),{text:value},{fontSize:17,lineHeight:1.8,...style});
 const H=(value,level=2,style={})=>({...N('heading',value.slice(0,28),{text:value,level},{fontSize:level===1?(value.length>18?54:64):36,lineHeight:1.18,fontWeight:500,...style}),responsive:{mobile:{fontSize:level===1?38:28}}});
 const B=(label,href='/contact')=>N('button',label,{text:label,href},{fontSize:14,padding:'13px 22px',borderRadius:4,background:palette.accent,color:palette.background});
 const S=(name,children,style={},props={})=>({...N('section',name,props,{padding:'76px 6%',...style},children),responsive:{mobile:{padding:'40px 6%'}}});
 const G=(name,children,columns='1fr 1fr',style={})=>({...N('grid',name,{}, {display:'grid',gridTemplateColumns:columns,gap:36,alignItems:'center',...style},children),responsive:{mobile:{gridTemplateColumns:'1fr',gap:22}}});
 const P=(asset,height=480,style={})=>({...N('image',asset.name,{src:asset.path,alt:asset.name},{width:'100%',height,objectFit:'cover',borderRadius:4,...style}),responsive:{mobile:{height:280}}});
 const kicker=v=>T(v,{fontSize:12,letterSpacing:'.15em',color:palette.accent});
 const primary=photo(hero.photoSubject),mode=hero.layout,copy=()=>S('首頁文案',[kicker(hero.eyebrow),H(hero.title,1),T(hero.body),B(hero.cta)],{padding:0,display:'grid',gap:22});
 let first;
 if(/全幅|全景|場景|沉浸/.test(mode))first=S('全幅攝影首頁',[S('攝影上的敘事',[kicker(hero.eyebrow),H(hero.title,1,{color:'#ffffff'}),T(hero.body,{color:'#f0f4f8'}),B(hero.cta)],{maxWidth:650,background:'#0b1429e8',padding:'38px',display:'grid',gap:22})],{minHeight:660,display:'grid',alignItems:'end',background:palette.foreground},{backgroundImage:primary.path});
 else if(/拼貼|雜誌|編輯/.test(mode)){const secondary=photo(spec.sections[0].photoSubject||hero.photoSubject);first=S('編輯式開篇',[kicker(hero.eyebrow),H(hero.title,1,{fontSize:78}),G('作品與主張',[P(primary,480),S('編輯註記',[P(secondary,230),T(hero.body),B(hero.cta)],{padding:0,display:'grid',gap:24})],'1.4fr .8fr')],{display:'grid',gap:28});}
 else if(/規格|索引|型錄/.test(mode))first=S('規格索引首頁',[G('標題與索引',[copy(),S('用途索引',spec.sections.slice(0,4).map((r,i)=>G('索引 '+(i+1),[kicker(String(i+1).padStart(2,'0')),H(text(r.title),3,{fontSize:21})],'50px 1fr',{border:'1px solid '+palette.muted,padding:'16px 0'})),{padding:24,background:palette.background})],'1.1fr 1fr'),P(primary,420)],{display:'grid',gap:36});
 else if(/主控台|軟體/.test(mode))first=S('軟體平台首頁',[G('平台操作',[copy(),S('工作流程面板',[kicker('WORKSPACE / OVERVIEW'),P(primary,300),N('tabs','功能檢視',{presentation:'content',items:spec.sections.slice(0,3).map(r=>({title:text(r.title),body:text(r.body)}))},{})],{padding:25,border:'1px solid '+palette.muted,borderRadius:14,display:'grid',gap:20})],'1fr 1.2fr')]);
 else if(/實驗|紀錄|觀察/.test(mode))first=S('觀察檔案首頁',[G('設備觀察',[S('設備照片',[P(primary,580),T(primary.name,{fontSize:12,color:palette.muted})],{padding:0,display:'grid',gap:10}),S('觀察筆記',[kicker(hero.eyebrow),H(hero.title,1),T(hero.body),N('accordion','觀察索引',{items:spec.sections.slice(0,3).map(r=>({title:text(r.title),body:text(r.body)}))},{}),B(hero.cta)],{padding:'20px 0',display:'grid',gap:24})],'1.2fr 1fr')]);
 else if(/產品|聚焦/.test(mode))first=S('產品聚焦首頁',[kicker(hero.eyebrow),H(hero.title,1,{textAlign:'center',maxWidth:1000,margin:'0 auto'}),P(primary,500),G('產品導覽',[T(hero.body),B(hero.cta)],'1fr auto')],{display:'grid',gap:28,textAlign:'center'});
 else first=S('分屏展演首頁',[G('主視覺與內容',[copy(),P(primary,590)],/分屏|展演/.test(mode)?'.9fr 1.3fr':'1.1fr 1fr')],{padding:'64px 6%',minHeight:650});
 function section(row,index){
  const title=text(row.title,160),body=text(row.body),layout=String(row.layout||''),asset=photo(row.photoSubject||title),label=String(index+1).padStart(2,'0');
  if(/全寬|全幅|橫幅|電影/.test(layout))return S(title,[P(asset,510),G('圖說與段落',[H(title),T(body)],'.9fr 1.2fr')],{padding:'40px 6%',display:'grid',gap:28});
  if(/分頁|互動|切換|模式/.test(layout))return S(title,[G('互動解說',[S('導讀',[kicker(label+' / EXPLORE'),H(title),T(body)],{padding:0,display:'grid',gap:18}),N('tabs',title,{presentation:'content',items:spec.sections.slice(0,3).map(r=>({title:text(r.title),body:text(r.body)}))},{padding:28,border:'1px solid '+palette.muted})])]);
  if(/索引|清單|表格|規格|時間|流程/.test(layout))return S(title,[G('索引導覽',[S('索引標題',[kicker(label+' / FIELD NOTES'),H(title),T(body)],{padding:0,display:'grid',gap:18}),S('觀察照片',[P(asset,330),T(asset.name,{fontSize:12,color:palette.muted})],{padding:0})],'1fr 1fr'),N('accordion',title+' · 詳細內容',{items:spec.sections.slice(0,3).map(r=>({title:text(r.title),body:text(r.body)}))},{marginTop:30})]);
  if(/網格|卡片|拼貼|圖集|展覽/.test(layout))return S(title,[G('編輯引言',[kicker(label+' / COLLECTION'),H(title),T(body)],'.2fr 1fr 1fr'),G('作品圖集',[P(asset,410),P(photo(row.photoSubject||title),310)],'1.3fr .9fr',{marginTop:30,alignItems:'end'})]);
  if(/數據|量測|對照|儀表/.test(layout))return S(title,[kicker(label+' / OBSERVATION'),H(title),G('證據與對照',[P(asset,430),S('規格說明',[H(title,3,{fontSize:25}),T(body),N('tabs','應用情境',{presentation:'content',items:spec.sections.slice(0,3).map(r=>({title:text(r.title),body:text(r.body)}))},{})],{padding:25,border:'1px solid '+palette.muted})],'1fr .9fr',{marginTop:25})]);
  return S(title,[G('主題敘事',index%2?[P(asset,420),S('主題段落',[kicker(label+' / PERSPECTIVE'),H(title),T(body)],{padding:0,display:'grid',gap:20})]:[S('主題段落',[kicker(label+' / PERSPECTIVE'),H(title),T(body)],{padding:0,display:'grid',gap:20}),P(asset,420)],index%2?'1.2fr 1fr':'1fr 1.2fr')],{background:index%2?palette.background:palette.foreground,color:index%2?palette.foreground:palette.background});
 }
 const base=createSeed();base.id='quality-'+spec.id;base.brand=brand;base.tagline=spec.industry+' · '+text(hero.eyebrow,80);base.name=name;base.collections={};base.components=[];
 const serif=spec.font==='serif'||/Noto Serif|Newsreader|Cormorant|Playfair|Bodoni|明朝|宋體/i.test(spec.font||''),mono=spec.font==='mono';
 base.theme={background:palette.background,dark:palette.foreground,accent:palette.accent,font:serif?'"Noto Serif TC",serif':mono?'Consolas,"Noto Sans TC Variable",monospace':'"Noto Sans TC Variable",sans-serif',radius:4};
 const pages=[{name:'首頁',slug:'',nodes:[first,...spec.sections.map(section)]}];
 for(const [i,row]of spec.pages.entries()){
  if(!Array.isArray(row.sections)||row.sections.length<2||row.sections.length>6)throw Error('內頁內容不足');
  const slug=String(row.slug).replace(/^\//,'');if(!/^[a-z0-9-]{1,60}$/.test(slug)||pages.some(p=>p.slug===slug))throw Error('內頁網址不正確或重複');
  pages.push({name:text(row.title,100),slug,nodes:[S(row.title,[kicker(brand),H(text(row.headline),1),T(text(row.body))],{maxWidth:1200,margin:'0 auto'}),...row.sections.map((r,j)=>section({...r,layout:j%2?'索引清單':'全幅敘事',photoSubject:r.photoSubject||row.headline},j))]});
 }
 const contact=S('聯絡與合作',[kicker(brand),H('從需求開始，一起完成下一步。',1),T('本頁為虛構品牌範本。可在右側編輯公司地址、電話、電子郵件與服務內容。'),N('form','聯絡表單',{heading:'告訴我們你的需求',description:'填寫後進入本機示範收件，正式網站需設定表單服務。'},{}),T('hello@'+spec.id+'.example',{color:palette.muted})],{maxWidth:1050,margin:'0 auto'});
 const existingContact=pages.find(p=>p.slug==='contact');if(existingContact)existingContact.nodes.push(contact);else pages.push({name:'聯絡與合作',slug:'contact',nodes:[contact]});
 base.pages=pages.map((p,i)=>({...p,id:spec.id+'-page-'+i,locale:'zh-Hant',seo:{title:p.name+'｜'+brand,description:hero.body.slice(0,300)}}));
 base.settings={...base.settings,navigation:pages.filter(p=>p.slug!=='contact').map(p=>({label:p.name,href:'/'+p.slug})),fontCss:serif?['/library/fonts/families/noto-serif-tc/family.css']:[],footerText:brand+' · 虛構品牌原創範本',siteUrl:'https://'+spec.id+'.example',materialAttributions:[]};
 const wanted=terms((spec.motion?.description||'')+' '+direction),motionRank=motions.filter(a=>a.type==='motion'&&a.meta?.motion).map(a=>({a,score:[...terms(a.name+' '+(a.meta.description||''))].filter(t=>wanted.has(t)).length})).sort((a,b)=>b.score-a.score||a.a.id.localeCompare(b.a.id));
 return [false,true].map(dynamic=>{
  const project=clone(base);
  if(dynamic)for(const page of project.pages){let count=0;walk(page.nodes,n=>{if(['image','heading'].includes(n.type)){
   const trigger=['scroll','hover','click'].includes(spec.motion?.trigger)?spec.motion.trigger:'entrance';
   const ranked=motionRank;
   const salt=[...spec.id+n.id].reduce((a,c)=>a+c.codePointAt(0),0),selected=ranked.length?ranked[salt%Math.min(12,ranked.length)].a:null;
   n.motion=selected?{...motionFromMaterial(selected),trigger:n.type==='heading'?'entrance':trigger}:{name:'分段揭露',preset:n.type==='image'?'reveal':'rise',trigger:n.type==='heading'?'entrance':trigger,duration:850,delay:count++%3*80,start:5,end:75,strength:.55,easing:'smooth'};
   if(selected){n.props.sourceMotionId=selected.id;if(n.motion.keyframes?.length){n.motion.keyframes=n.motion.keyframes.map((f,i,list)=>i===list.length-1?{...f,x:0,y:0,scale:1,rotate:0,opacity:1,blur:0}:['hover','click'].includes(n.motion.trigger)?{...f,opacity:1}:f);}}
  }});}
  const errors=validateProject(project);if(errors.length){const invalid=[];for(const page of project.pages)walk(page.nodes,n=>{for(const style of[n.style,...Object.values(n.responsive||{})])for(const key of Object.keys(style||{}))if(!(key in safeStyle(style)))invalid.push({node:n.name,key,value:style[key]});});throw Error(errors.join('；')+(invalid.length?JSON.stringify(invalid):''));}
  return {id:'quality-'+spec.id+(dynamic?'-dynamic':'-static'),name:spec.industry+' · '+name+' · '+(dynamic?'動態':'靜態'),project,industry:spec.industry,folder:spec.industry,styles:[mode,serif?'襯線編輯':mono?'精密等寬':'現代黑體'],dynamic,pageCount:project.pages.length,cover:primary.meta?.cover||primary.path,media:[...media],designEvidence:{artDirection:direction,heroLayout:mode,sectionLayouts:spec.sections.map(s=>s.layout),motion:spec.motion,fontRequest:spec.font}};
 });
}
