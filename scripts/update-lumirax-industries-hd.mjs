import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {existsSync,readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import sharp from 'sharp';
import {validateProject,walk} from '../src/shared/core.mjs';
const {record}=JSON.parse(readFileSync('maintenance/current-lumirax-industries-hd.json','utf8'));
const before=JSON.parse(readFileSync(record+'/before.json','utf8')),original=JSON.parse(before.row.document);
const sha=x=>createHash('sha256').update(typeof x==='string'||Buffer.isBuffer(x)?x:JSON.stringify(x)).digest('hex');
const base='http://127.0.0.1:5221';
const reports=[...JSON.parse(readFileSync('scripts/data/lumirax-industries-20261221.json','utf8')),...JSON.parse(readFileSync('scripts/data/lumirax-industries-remaining-20261221.json','utf8'))];
const flows={
 aerospace:[{title:'確認材料與位置',body:'複材結構、參考樣品與機身位置。'},{title:'現場掃描與覆核',body:'掃描條件、訊號與損傷標記。'},{title:'維修資料與履歷',body:'機尾號、維修索引、複驗及報告。'}],
 chemical:[{title:'現勘與材料評估',body:'外覆材質、工安許可及量測範圍。'},{title:'掃描與位置對應',body:'訊號、設備編號與管線索引。'},{title:'追蹤與維護覆核',body:'歷史影像、待確認區域與報告。'}],
 composites:[{title:'試片與方法確認',body:'材料、厚度、曲面及參考異常。'},{title:'彈性量測配置',body:'手持、桌上型、機械手臂或龍門。'},{title:'建立品質履歷',body:'工件、批次、製程條件與覆核。'}],
};
for(const r of reports){r.workflow=flows[r.key]||r.workflow;r.hero={aerospace:'aerospace-02',chemical:'chemical-01',composites:'composites-02',construction:'construction-03',wood:'wood-03'}[r.key]||r.key+'-01';r.scenes.forEach((s,i)=>s.image=r.key+'-'+String(i+1).padStart(2,'0'));if(flows[r.key])r.note=r.note.replace('圖文依公司型錄','技術內容依公司型錄').replace('圖像為型錄應用情境','圖像為新製情境示意，非實際客戶或設備外觀');}
const chemical=reports.find(r=>r.key==='chemical');chemical.scenes[0].image='chemical-03';chemical.scenes[1].image='chemical-01';chemical.scenes[2].image='chemical-02';
const motion={preset:'rise',trigger:'entrance',duration:800,delay:0,start:4,end:70,strength:.45,easing:'smooth'};
function prepare(uploads){
 const p=structuredClone(original),asset=key=>{const a=uploads.find(x=>x.key===key)?.asset;assert.ok(a,key);return a;};
 for(const r of reports){
  let seq=0;const prefix='lx-ind-'+r.key+'-';
  const n=(type,name,props={},children=[],style={})=>({id:prefix+(++seq),type,name:name.slice(0,120),props,style,children});
  const t=(v,role='body')=>n('text',v,{text:v,layoutRole:role});
  const h=(v,level=2)=>({...n('heading',v,{text:v,level},[],{fontSize:level===1?52:level===2?40:27,lineHeight:1.4,fontWeight:600,letterSpacing:'-.035em'}),responsive:{mobile:{fontSize:level===1?32:level===2?28:23}},...(level===2?{motion:structuredClone(motion)}:{})});
  const img=(key,alt,role)=>{const a=asset(key);return n('image',alt,{src:a.path,alt,sourceAssetId:a.id,layoutRole:role},[],{objectFit:'contain'});};
  const btn=(text,href,role='primary')=>n('button',text,{text,href,layoutRole:role});
  const section=(label,title,lead,children,anchor)=>n('section',title,{layoutRole:'section',anchor},[t(label,'eyebrow'),h(title),t(lead,'lead'),...children]);
  const hero=n('section',r.name+'產業應用',{layoutRole:'industry-intro'},[n('section','頁首文字',{layoutRole:'industry-intro-copy'},[t(r.eyebrow,'eyebrow'),h(r.title,1),t(r.lead,'lead'),t('向下探索產業痛點、場景與解決方案 ↓','scroll-cue')]),img(r.hero,r.name+'檢測應用情境示意，非實際客戶或設備外觀','industry-intro-image')]);
  const pains=section('INDUSTRY CHALLENGES',r.painTitle,r.painLead,[n('accordion',r.name+'產業痛點',{layoutRole:'industry-pain',expanded:true,items:r.pains})],'pain-points');
  const scenes=section('APPLICATION SCENARIOS',r.sceneTitle,r.sceneLead,[n('carousel',r.name+'應用場景',{layoutRole:'industry-scenes',label:r.name+'應用場景',headingLevel:3,autoplay:false,transition:'fade',caption:'應用情境示意 · 依材料與工況評估',slides:r.scenes.map(s=>({title:s.title,eyebrow:s.eyebrow,description:s.body,image:asset(s.image).path,imageAlt:r.name+'｜'+s.title+'情境示意',imageFit:'contain',tone:'light',button:'查看洸研解決方案',href:'/industry-'+r.key+'#solutions'}))})],'application-scenarios');
  const flow=n('section',r.name+'導入流程',{layoutRole:'industry-flow'},r.workflow.map((s,i)=>n('section',s.title,{layoutRole:'industry-flow-step'},[t(String(i+1).padStart(2,'0'),'step-index'),h(s.title,3),t(s.body)])));
  const split=n('grid','洸研解決方案圖文',{layoutRole:'industry-solution'},[flow,n('section','解決方案內容',{layoutRole:'box'},[h(r.solutionHeading,3),...r.solutions.map(v=>t(v)),btn('了解手持探傷儀','/sub-thz','text-link'),btn('了解NDT智慧分析平台','/ndt-platform','text-link')])],{display:'grid',gridTemplateColumns:'repeat(2, minmax(0, 1fr))',gap:48});
  const solution=section('LUMIRAX SOLUTIONS',r.solutionTitle,r.solutionLead,[split,t(r.note,'demo-note')],'solutions');
  if(r.key==='composites'){let source;walk(original.pages.find(pg=>pg.slug==='industry-composites').nodes,n=>{if(n.type==='video'&&n.props.scrollScrub)source=n;});assert.ok(source);solution.children.splice(solution.children.length-1,0,structuredClone(source));}
  const cta=n('section','討論'+r.name+'應用需求',{layoutRole:'cta'},[h('從樣品到現場，\n一起確認適合的檢測路徑。'),btn('討論'+r.name+'檢測需求','/inquiry'),btn('洽談技術整合','/partnership','secondary')]);
  const old=p.pages.find(pg=>pg.slug==='industry-'+r.key);assert.ok(old);p.pages[p.pages.indexOf(old)]={...old,seo:{...old.seo,description:r.lead},nodes:[hero,pains,scenes,solution,cta]};
 }
 for(const slug of ['', 'industries'])walk(p.pages.find(pg=>pg.slug===slug).nodes,n=>{if(n.type!=='section')return;let key;walk(n.children.filter(c=>c.props.layoutRole==='card-copy'),c=>{const m=/^\/industry-([a-z]+)$/.exec(c.props.href||'');if(m)key=m[1];});const r=reports.find(r=>r.key===key);if(!r)return;walk(n.children,c=>{if(c.type==='image'){const a=asset(r.hero);c.props.src=a.path;c.props.alt=r.name+'應用情境示意';c.props.sourceAssetId=a.id;}if(c.type==='text'&&c.props.layoutRole==='body')c.props.text=r.lead;});});
 const allowed=new Set(['','industries',...reports.map(r=>'industry-'+r.key)]);assert.deepEqual(p.pages.filter(pg=>!allowed.has(pg.slug)),original.pages.filter(pg=>!allowed.has(pg.slug)));assert.deepEqual(p.settings,original.settings);
 let count=0;for(const pg of p.pages)walk(pg.nodes,()=>count++);assert.ok(count<=2500,'沿用原文件上限');assert.deepEqual(validateProject(p),[]);return{project:p,count};
}
const db=new DatabaseSync('.studio-data/studio.sqlite',{readOnly:true});
try{
 if(process.argv.includes('--layout-check')){
  const placeholders=reports.flatMap(r=>[1,2,3].map(i=>({key:r.key+'-'+String(i).padStart(2,'0'),asset:{id:'layout-check-'+r.key+'-'+i,path:'/library/lumirax/inspection-hero.png'}})));
  const {project,count}=prepare(placeholders);console.log(JSON.stringify({layoutOnly:true,pages:project.pages.length,nodes:count,limit:2500,databaseWritten:false}));
 }else if(process.argv.includes('--prepare')){
  assert.equal(db.prepare('SELECT document FROM projects WHERE id=?').get('lumirax').document,before.row.document,'主稿已有新修改，請先合併');
  const generated=JSON.parse(readFileSync(record+'/generated.json','utf8'));assert.equal(generated.length,24);assert.equal(new Set(generated.map(a=>a.key)).size,24);assert.equal(new Set(generated.map(a=>a.sha)).size,24);
  const uploads=existsSync(record+'/uploads.json')?JSON.parse(readFileSync(record+'/uploads.json','utf8')):[];
  const session=await(await fetch(base+'/api/session')).json(),headers={'X-Studio-Token':session.token,'X-Studio-Project':'lumirax','Content-Type':'application/json',Origin:base};
  for(const a of generated){assert.equal(a.quality,'approved',a.key);assert.equal(sha(readFileSync(a.file)),a.sha);const m=await sharp(a.file).metadata();assert.ok(m.width>=2560&&m.height>=1440,a.key);if(uploads.some(x=>x.key===a.key))continue;const r=reports.find(r=>a.key.startsWith(r.key+'-'));const response=await fetch(base+'/api/upload',{method:'POST',headers,body:JSON.stringify({name:'洸研官網_'+r.name+'_'+a.key.split('-').at(-1)+'_高清情境示意',data:'data:image/jpeg;base64,'+readFileSync(a.file).toString('base64'),license:'自有素材',author:'Gemini協作生成｜洸研科技',source:a.source})});const asset=await response.json();assert.ok(response.ok,JSON.stringify(asset));uploads.push({...a,asset});writeFileSync(record+'/uploads.json',JSON.stringify(uploads,null,2));}
  for(const a of uploads){if(a.organized)continue;const r=reports.find(r=>a.key.startsWith(r.key+'-'));const response=await fetch(base+'/api/materials/'+a.asset.id,{method:'PATCH',headers,body:JSON.stringify({category:'洸研官網',folder:'洸研官網／'+r.name,tags:'洸研 官網 '+r.name+' 高清 圖片 靜態 情境示意 Gemini '+r.scenes.map(s=>s.title).join(' ')})});assert.ok(response.ok,JSON.stringify(await response.clone().json()));a.asset=await response.json();a.organized=true;writeFileSync(record+'/uploads.json',JSON.stringify(uploads,null,2));}
  const {project,count}=prepare(uploads);writeFileSync(record+'/proposal.json',JSON.stringify(project,null,2));writeFileSync(record+'/content.json',JSON.stringify(reports,null,2));console.log(JSON.stringify({record,prepared:true,pages:project.pages.length,nodes:count,assets:uploads.length}));
 }else if(process.argv.includes('--apply')){
  const p=JSON.parse(readFileSync(record+'/proposal.json','utf8'));assert.deepEqual(validateProject(p),[]);const current=db.prepare('SELECT revision,document FROM projects WHERE id=?').get('lumirax');assert.equal(current.document,before.row.document);assert.equal(current.revision,before.row.revision);const s=await(await fetch(base+'/api/session')).json(),headers={'X-Studio-Token':s.token,'X-Studio-Project':'lumirax','Content-Type':'application/json',Origin:base};const response=await fetch(base+'/api/project/lumirax',{method:'PUT',headers,body:JSON.stringify({project:p,expectedRevision:current.revision,label:'更新八產業高清情境圖片與完整應用方案'})});assert.ok(response.ok,JSON.stringify(await response.json()));console.log(JSON.stringify({applied:true,revision:current.revision+1}));
 }else if(process.argv.includes('--verify')){
  const p=JSON.parse(readFileSync(record+'/proposal.json','utf8')),uploads=JSON.parse(readFileSync(record+'/uploads.json','utf8')),row=db.prepare('SELECT * FROM projects WHERE id=?').get('lumirax');assert.equal(sha(row.document),sha(p));assert.equal(row.revision,before.row.revision+1);
  const old=new DatabaseSync(record+'/main-before.sqlite',{readOnly:true});try{for(const t of before.tables){const rows=db.prepare(`SELECT * FROM "${t.name}" ORDER BY rowid`).all();if(['projects','revisions','assets','material_asset_history'].includes(t.name)){const prev=old.prepare(`SELECT * FROM "${t.name}" ORDER BY rowid`).all(),ids=new Set(prev.map(r=>r.id));assert.deepEqual(rows.filter(r=>t.name==='projects'?r.id!=='lumirax':ids.has(r.id)),prev.filter(r=>t.name!=='projects'||r.id!=='lumirax'));assert.equal(rows.length-prev.length,['assets','material_asset_history'].includes(t.name)?uploads.length:t.name==='revisions'?1:0);if(t.name==='material_asset_history')for(const r of rows.filter(r=>!ids.has(r.id)))assert.ok(uploads.some(a=>a.asset.id===r.asset_id));}else if(!['views','sqlite_sequence'].includes(t.name))assert.equal(sha(rows),t.sha,t.name);}}finally{old.close();}
  for(const[f,h]of Object.entries(before.protectedFiles))assert.equal(sha(readFileSync(f)),h,f);for(const{asset}of uploads)assert.equal(sha(readFileSync('public'+asset.path)),db.prepare('SELECT sha256 FROM assets WHERE id=?').get(asset.id).sha256);
  const result={record,revision:row.revision,pages:p.pages.length,documentSha:sha(row.document),addedAssets:uploads.length,oldDataAndOtherProjectsPreserved:true,motherEntry:'準備中',permissionDefault:false};writeFileSync(record+'/delivery.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result));
 }else throw Error('請使用 --prepare、--apply 或 --verify');
}finally{db.close();}
