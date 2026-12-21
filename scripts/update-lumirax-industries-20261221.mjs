import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {existsSync,readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {validateProject,walk} from '../src/shared/core.mjs';
const {record}=JSON.parse(readFileSync('maintenance/current-lumirax-industry-content.json','utf8'));
const before=JSON.parse(readFileSync(record+'/before.json','utf8')),original=JSON.parse(before.row.document),reports=JSON.parse(readFileSync('scripts/data/lumirax-industries-20261221.json','utf8'));
const sha=x=>createHash('sha256').update(typeof x==='string'||Buffer.isBuffer(x)?x:JSON.stringify(x)).digest('hex');
const base='http://127.0.0.1:5221';
async function headers(){const s=await(await fetch(base+'/api/session')).json();assert.ok(s.token);return {'X-Studio-Token':s.token,'X-Studio-Project':'lumirax','Content-Type':'application/json',Origin:base};}
const motion={preset:'rise',trigger:'entrance',duration:800,delay:0,start:4,end:70,strength:.45,easing:'smooth'};
function prepare(uploads){
 const p=structuredClone(original),asset=key=>{const a=uploads.find(x=>x.key===key)?.asset;assert.ok(a,key);return a;};
 for(const report of reports){
  let seq=0;const prefix='lx-ind-'+report.key+'-';
  const node=(type,name,props={},children=[],style={})=>({id:prefix+(++seq),type,name:name.slice(0,120),props,style,children});
  const text=(value,role='body')=>node('text',value,{text:value,layoutRole:role});
  const heading=(value,level=2)=>({...node('heading',value,{text:value,level},[],{fontSize:level===1?52:level===2?40:27,lineHeight:1.4,fontWeight:600,letterSpacing:'-.035em'}),responsive:{mobile:{fontSize:level===1?32:level===2?28:23}},...(level===2?{motion:structuredClone(motion)}:{})});
  const image=(key,alt,role)=>{const a=asset(key);return node('image',alt,{src:a.path,alt,sourceAssetId:a.id,layoutRole:role},[],{objectFit:'contain'});};
  const button=(label,href,role='primary')=>node('button',label,{text:label,href,layoutRole:role});
  const section=(label,title,lead,children,anchor)=>node('section',title,{layoutRole:'section',anchor},[text(label,'eyebrow'),heading(title),text(lead,'lead'),...children]);
  const hero=node('section',report.name+'產業應用',{layoutRole:'industry-intro'},[
   node('section','頁首文字',{layoutRole:'industry-intro-copy'},[text(report.eyebrow,'eyebrow'),heading(report.title,1),text(report.lead,'lead'),text('向下探索產業痛點、場景與解決方案 ↓','scroll-cue')]),
   image(report.hero,report.name+'非接觸檢測應用情境，來源：公司型錄','industry-intro-image'),
  ]);
  const pains=section('INDUSTRY CHALLENGES',report.painTitle,report.painLead,[node('accordion',report.name+'產業痛點',{layoutRole:'industry-pain',expanded:true,items:report.pains})],'pain-points');
  const scenes=section('APPLICATION SCENARIOS',report.sceneTitle,report.sceneLead,[node('carousel',report.name+'應用場景',{layoutRole:'industry-scenes',label:report.name+'應用場景',headingLevel:3,autoplay:false,transition:'fade',caption:'公司應用型錄 · 圖像為應用情境',slides:report.scenes.map(s=>({title:s.title,eyebrow:s.eyebrow,description:s.body,image:asset(s.image).path,imageAlt:report.name+'｜'+s.title+'，來源：公司型錄',imageFit:'contain',tone:'light',button:'查看洸研解決方案',href:'/industry-'+report.key+'#solutions'}))})],'application-scenarios');
  const split=node('grid','洸研解決方案圖文',{layoutRole:'industry-solution'},[
   image(report.workflow,report.workflowAlt,'industry-workflow'),
   node('section','解決方案內容',{layoutRole:'box'},[heading(report.solutionHeading,3),...report.solutions.map(v=>text(v)),button('了解手持探傷儀','/sub-thz','text-link'),button('了解NDT智慧分析平台','/ndt-platform','text-link')]),
  ],{display:'grid',gridTemplateColumns:'repeat(2, minmax(0, 1fr))',gap:48});
  const solution=section('LUMIRAX SOLUTIONS',report.solutionTitle,report.solutionLead,[split,text(report.note,'demo-note')],'solutions');
  if(report.key==='composites'){
   let source;walk(original.pages.find(pg=>pg.slug==='sub-thz').nodes,n=>{if(n.id==='lx-239')source=n;});assert.ok(source);
   const film=structuredClone(source);film.id=prefix+'principle-film';film.name='複材內部波束與回波原理示意';solution.children.splice(solution.children.length-1,0,film);
  }
  const cta=node('section','討論'+report.name+'應用需求',{layoutRole:'cta'},[heading('從樣品到現場，\n一起確認適合的檢測路徑。'),button('討論'+report.name+'檢測需求','/inquiry'),button('洽談技術整合','/partnership','secondary')]);
  const slug='industry-'+report.key,old=p.pages.find(pg=>pg.slug===slug);
  const page={id:old?.id||'lx-page-'+slug,slug,name:report.name+'產業應用',group:'產業應用',locale:'zh-Hant',seo:{title:report.name+'產業應用｜洸研科技 LUMIRAX',description:report.lead,noindex:true},nodes:[hero,pains,scenes,solution,cta]};
  if(old)p.pages[p.pages.indexOf(old)]=page;else p.pages.splice(p.pages.findIndex(pg=>pg.slug==='industry-chemical')+1,0,page);
 }
 const nav=p.settings.navigation.find(n=>n.href==='/industries');assert.ok(!nav.groups.flatMap(g=>g.items).some(i=>i.href==='/industry-composites'));nav.groups.find(g=>g.label==='材料與製程').items.unshift({label:'複合材料',href:'/industry-composites'});
 for(const slug of ['', 'industries']){
  const page=p.pages.find(pg=>pg.slug===slug);let grid;walk(page.nodes,n=>{if(n.type==='grid'&&n.children.some(c=>c.type==='section'&&c.children.some(x=>x.props.layoutRole==='card-copy'&&x.children.some(y=>y.props.href==='/industry-aerospace'))))grid=n;});assert.ok(grid,slug);
  for(const report of reports.filter(r=>r.key!=='composites')){const card=grid.children.find(c=>{let yes=false;walk([c],n=>{if(n.props.href==='/industry-'+report.key)yes=true;});return yes;});assert.ok(card);walk([card],n=>{if(n.type==='image'){const a=asset(report.hero);n.props.src=a.path;n.props.alt=report.name+'檢測應用，來源：公司型錄';n.props.sourceAssetId=a.id;}if(n.type==='text'&&n.props.layoutRole==='body'){n.props.text=report.lead;n.name=report.name+'應用摘要';}});}
  const template=grid.children[0],card=structuredClone(template);let seq=0;walk([card],n=>{n.id='lx-ind-composites-'+(slug?'hub':'home')+'-'+(++seq);if(n.type==='heading'){n.props.text='複合材料';n.name='複合材料';}if(n.type==='image'){const a=asset('composites-scan');n.props.src=a.path;n.props.alt='複合材料非接觸檢測應用，來源：公司型錄';n.props.sourceAssetId=a.id;}if(n.type==='text'){n.props.text=n.props.layoutRole==='eyebrow'?'COMPOSITES':reports[2].lead;n.name='複合材料應用摘要';}if(n.type==='button')n.props.href='/industry-composites';});card.name='複合材料';grid.children.splice(2,0,card);grid.name='產業應用';
 }
 for(const page of p.pages.filter(pg=>['inquiry','partnership'].includes(pg.slug)))walk(page.nodes,n=>{if(n.type==='form')for(const f of n.props.fields||[])if(f.name==='field_industry'&&!f.options.includes('複合材料'))f.options.splice(2,0,'複合材料');});
 const allowed=['industry-aerospace','industry-chemical','','industries','inquiry','partnership'];assert.deepEqual(p.pages.filter(pg=>!allowed.includes(pg.slug)&&pg.slug!=='industry-composites'),original.pages.filter(pg=>!allowed.includes(pg.slug)));
 let count=0;for(const pg of p.pages)walk(pg.nodes,()=>count++);assert.ok(count<=2500,'沿用現有文件限制');assert.deepEqual(validateProject(p),[]);return {project:p,count};
}
const db=new DatabaseSync('.studio-data/studio.sqlite',{readOnly:true});
try{
 if(!process.argv.includes('--apply')&&!process.argv.includes('--verify')){
  assert.equal(db.prepare('SELECT document FROM projects WHERE id=?').get('lumirax').document,before.row.document,'主稿已有新內容，停止寫入');
  const h=await headers(),manifest=JSON.parse(readFileSync(record+'/extracted/manifest.json','utf8')),uploads=existsSync(record+'/uploads.json')?JSON.parse(readFileSync(record+'/uploads.json','utf8')):[];
  for(const source of manifest){if(uploads.some(u=>u.key===source.key))continue;const bytes=readFileSync(source.file);const response=await fetch(base+'/api/upload',{method:'POST',headers:h,body:JSON.stringify({name:source.key.startsWith('aerospace')?'航太_型錄應用_'+source.key:source.key.startsWith('chemical')?'化工_型錄應用_'+source.key:'複合材料_型錄應用_'+source.key,data:'data:image/png;base64,'+bytes.toString('base64'),license:'依來源授權',author:'洸研科技｜使用者提供型錄',source:'本機上傳'})});const asset=await response.json();assert.ok(response.ok,JSON.stringify(asset));uploads.push({...source,sourceSha:sha(bytes),asset});writeFileSync(record+'/uploads.json',JSON.stringify(uploads,null,2));}
  const {project,count}=prepare(uploads);writeFileSync(record+'/proposal.json',JSON.stringify(project,null,2));writeFileSync(record+'/content.json',JSON.stringify(reports,null,2));console.log(JSON.stringify({record,prepared:true,pages:project.pages.length,nodes:count,addedAssets:uploads.length}));
 }else{
  const project=JSON.parse(readFileSync(record+'/proposal.json','utf8')),uploads=JSON.parse(readFileSync(record+'/uploads.json','utf8'));assert.deepEqual(validateProject(project),[]);
  if(process.argv.includes('--apply')){const h=await headers(),current=await(await fetch(base+'/api/project/lumirax',{headers:h})).json();assert.equal(current.revision,before.row.revision);assert.equal(sha(current.project),sha(before.row.document));const response=await fetch(base+'/api/project/lumirax',{method:'PUT',headers:h,body:JSON.stringify({project,expectedRevision:current.revision,label:'依公司型錄更新航太、化工及複合材料產業應用'})});assert.ok(response.ok,JSON.stringify(await response.json()));}
  const row=db.prepare('SELECT * FROM projects WHERE id=?').get('lumirax');assert.equal(row.revision,before.row.revision+1);assert.equal(sha(row.document),sha(project));
  const snap=new DatabaseSync(record+'/main-before.sqlite',{readOnly:true});try{for(const{name,sha:hash}of before.tables){const rows=db.prepare(`SELECT * FROM "${name}" ORDER BY rowid`).all();if(!['projects','revisions','assets','sqlite_sequence','views'].includes(name))assert.equal(sha(rows),hash,name);if(['projects','revisions','assets'].includes(name)){const old=snap.prepare(`SELECT * FROM "${name}" ORDER BY rowid`).all(),ids=new Set(old.map(r=>r.id));assert.deepEqual(rows.filter(r=>name==='projects'?r.id!=='lumirax':ids.has(r.id)),old.filter(r=>name!=='projects'||r.id!=='lumirax'));assert.equal(rows.length-old.length,name==='projects'?0:name==='assets'?uploads.length:1);}}}finally{snap.close();}
  for(const[f,h]of Object.entries(before.protectedFiles))assert.equal(sha(readFileSync(f)),h,f);for(const{asset}of uploads)assert.equal(sha(readFileSync('public'+asset.path)),db.prepare('SELECT sha256 FROM assets WHERE id=?').get(asset.id).sha256);
  let nodes=0;for(const pg of project.pages)walk(pg.nodes,()=>nodes++);const delivery={record,revision:row.revision,documentSha:sha(row.document),pages:project.pages.length,nodes,addedAssets:uploads.length,source:'使用者提供型錄，第6–8、12–14頁',otherProjectsOldAssetsTablesVersionsProtectedFilesPreserved:true,motherEntry:'準備中',permissionDefault:false};writeFileSync(record+'/delivery.json',JSON.stringify(delivery,null,2));console.log(JSON.stringify(delivery));
 }
}finally{db.close();}
