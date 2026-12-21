import assert from 'node:assert/strict';
import {DatabaseSync,backup} from 'node:sqlite';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {validateProject,walk} from '../src/shared/core.mjs';

const marker='maintenance/current-lumirax-esg-report.json';
const source={url:'https://esgtimes.com.tw/24791-2/',publisher:'ESG Times',author:'李喬智',published:'2026-11-04',category:'媒體報導'};
const title='ESG Times 專訪｜亞太赫茲技術，讓航空檢測更有效率';
const summary='報導介紹洸研科技的亞太赫茲成像技術、航空複材檢測應用，以及手持設備與產線整合方向。';
const slug='news-esg-times-20261104',prefix='lx-esg24791-';
const visual='/library/lumirax/inspection-hero.png';
const sha=x=>createHash('sha256').update(typeof x==='string'||Buffer.isBuffer(x)?x:JSON.stringify(x)).digest('hex');
const node=(id,type,name,props={},style={},children=[])=>({id:prefix+id,type,name,props,style,children});
const text=(id,value,role='body')=>node(id,'text',value,{text:value,layoutRole:role});
const heading=(id,value,level=2)=>({...node(id,'heading',value,{text:value,level},{fontSize:level===1?52:level===2?42:26,lineHeight:1.4,fontWeight:600,letterSpacing:'-.035em'}),responsive:{mobile:{fontSize:level===1?28:level===2?29:23}}});
const box=(id,name,role,children)=>node(id,'section',name,{layoutRole:role},{},children);
const image=(id,role='visual')=>node(id,'image','亞太赫茲手持探傷儀應用情境示意',{src:visual,alt:'亞太赫茲手持探傷儀應用情境示意，非報導照片',layoutRole:role});
const button=(id,label,href,external=false,role='primary')=>node(id,'button',label,{text:label,href,newTab:external,layoutRole:role});
const animate=(n,preset='rise',trigger='entrance')=>({...n,motion:{preset,trigger,duration:900,delay:0,start:4,end:70,strength:.5,easing:'smooth'}});
function addReport(project){
 assert.equal(project.id,'lumirax');assert.equal(project.settings.siteIdentity,'lumirax');
 assert.ok(!project.pages.some(p=>p.slug===slug),'報導已存在，不重複建立');
 const news=project.pages.find(p=>p.slug==='news');assert.ok(news);
 const existingIds=new Set();for(const page of project.pages)walk(page.nodes,n=>existingIds.add(n.id));
 const featured=box('featured','ESG Times 媒體報導','section',[
  text('feature-label','MEDIA COVERAGE','eyebrow'),animate(heading('feature-heading','媒體報導。')),
  node('feature-grid','grid','ESG Times 報導焦點',{layoutRole:'split'},{display:'grid',gridTemplateColumns:'repeat(2, minmax(0, 1fr))',gap:48},[
   image('feature-image'),animate(box('feature-copy','ESG Times 報導內容','box',[
    text('feature-meta','ESG Times · 2026.11.04','eyebrow'),heading('feature-title',title,3),text('feature-summary',summary),
    button('feature-original','閱讀原文',source.url,true),button('feature-detail','查看報導摘要','/'+slug,false,'secondary'),
    text('feature-caption','配圖為官網既有情境示意，非報導原圖。','demo-note'),
   ])),
  ]),
 ]);
 const article={id:'lx-page-'+slug,slug,name:'ESG Times 專訪',group:'新聞中心',locale:'zh-Hant',seo:{title:title+'｜洸研科技 LUMIRAX',description:summary,noindex:true},nodes:[
  box('article-intro','ESG Times 專訪','intro',[
   box('article-intro-copy','報導頁首文字','intro-copy',[
    text('article-label','媒體報導 / ESG TIMES','eyebrow'),heading('article-title','亞太赫茲技術，\n讓航空檢測更有效率。',1),
    text('article-meta','2026.11.04｜來源：ESG Times｜記者：李喬智','body'),
    text('article-scroll','向下閱讀報導摘要 ↓','scroll-cue'),
   ]),animate(image('article-image','intro-image'),'parallax','scroll'),
  ]),
  box('article-body','ESG Times 報導摘要','section',[
   text('article-section-label','PRESS HIGHLIGHT','eyebrow'),animate(heading('article-section-title','報導摘要。')),
   text('article-summary',summary,'lead'),
   text('article-attribution','本頁摘要由洸研科技整理；完整內容、採訪文字及照片請前往 ESG Times 原文閱讀。'),
   text('article-caption','本頁配圖為官網既有產品情境示意，非原文照片。','demo-note'),
   button('article-original','前往 ESG Times 閱讀原文',source.url,true),button('article-back','返回新聞中心','/news',false,'secondary'),
  ]),
 ]};
 for(const n of [featured,...article.nodes])walk([n],n=>assert.ok(!existingIds.has(n.id),'節點 ID 不可重複'));
 news.nodes.splice(1,0,featured);
 project.pages.splice(project.pages.indexOf(news)+1,0,article);
 assert.deepEqual(validateProject(project),[]);
 return project;
}
const db=new DatabaseSync('.studio-data/studio.sqlite',{readOnly:true});
try{
 if(!process.argv.includes('--apply')&&!process.argv.includes('--verify')){
  const record=`maintenance/records/lumirax-esg-report-${Date.now()}`;mkdirSync(record,{recursive:true});await backup(db,record+'/main-before.sqlite');
  const row=db.prepare('SELECT * FROM projects WHERE id=?').get('lumirax');assert.ok(row);
  const original=JSON.parse(row.document),project=addReport(structuredClone(original));
  const unchanged=structuredClone(project);unchanged.pages=unchanged.pages.filter(p=>p.slug!==slug);unchanged.pages.find(p=>p.slug==='news').nodes=unchanged.pages.find(p=>p.slug==='news').nodes.filter(n=>n.id!==prefix+'featured');assert.deepEqual(unchanged,original);
  const tables=db.prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").all().map(({name})=>({name,sha:sha(db.prepare(`SELECT * FROM "${name}" ORDER BY rowid`).all())}));
  const files=Object.keys(JSON.parse(readFileSync('maintenance/records/20261217_素材差異與動態圖600/gemini-preserved.json','utf8')).files);
  files.push('D:/Codex_洸研管理系統/work/lumirax-hr-server-deploy/src/platform.js','qa/flaticon-1797477904519/studio.sqlite');
  writeFileSync(record+'/before.json',JSON.stringify({row,tables,protectedFiles:Object.fromEntries(files.map(f=>[f,sha(readFileSync(f))]))},null,2));
  writeFileSync(record+'/proposal.json',JSON.stringify(project,null,2));writeFileSync(record+'/source.json',JSON.stringify({...source,title,summary,visual,visualNote:'官網既有情境示意，非原文照片',sourceVerified:true},null,2));
  writeFileSync(marker,JSON.stringify({record,expectedRevision:row.revision},null,2));console.log(JSON.stringify({record,expectedRevision:row.revision,pages:project.pages.length,prepared:true}));
 }else{
  const {record}=JSON.parse(readFileSync(marker,'utf8')),before=JSON.parse(readFileSync(record+'/before.json','utf8')),project=JSON.parse(readFileSync(record+'/proposal.json','utf8'));
  if(process.argv.includes('--apply')){
   const base='http://127.0.0.1:5221',session=await(await fetch(base+'/api/session')).json();assert.ok(session.token);
   const headers={'X-Studio-Token':session.token,'X-Studio-Project':'lumirax','Content-Type':'application/json',Origin:base};
   const current=await(await fetch(base+'/api/project/lumirax',{headers})).json();assert.equal(current.revision,before.row.revision,'主稿有新內容，請重新準備');assert.equal(sha(current.project),sha(before.row.document));
   const response=await fetch(base+'/api/project/lumirax',{method:'PUT',headers,body:JSON.stringify({project,expectedRevision:current.revision,label:'新聞中心追加 ESG Times 媒體報導示範'})});const result=await response.json();assert.ok(response.ok,JSON.stringify(result));
  }
  const polish=process.argv.includes('--verify')&&existsSync(record+'/polish.json')?JSON.parse(readFileSync(record+'/polish.json','utf8')):null;
  const expected=polish?JSON.parse(readFileSync(record+'/proposal-final.json','utf8')):project;
  const row=db.prepare('SELECT * FROM projects WHERE id=?').get('lumirax');assert.equal(row.revision,polish?.revision??before.row.revision+1);assert.equal(sha(row.document),sha(expected));
  const snap=new DatabaseSync(record+'/main-before.sqlite',{readOnly:true});
  try{for(const {name,sha:hash} of before.tables){const rows=db.prepare(`SELECT * FROM "${name}" ORDER BY rowid`).all();if(!['projects','revisions','sqlite_sequence','views'].includes(name))assert.equal(sha(rows),hash,name);if(['projects','revisions'].includes(name)){const old=snap.prepare(`SELECT * FROM "${name}" ORDER BY rowid`).all();assert.deepEqual(rows.filter(r=>name==='projects'?r.id!=='lumirax':old.some(v=>v.id===r.id)),old.filter(r=>name!=='projects'||r.id!=='lumirax'));}}}finally{snap.close();}
  for(const [f,h]of Object.entries(before.protectedFiles))assert.equal(sha(readFileSync(f)),h,f);
  const report={record,revision:row.revision,documentSha:sha(row.document),pages:project.pages.length,newArticle:slug,source,existingContentPreserved:true,otherTablesAndProtectedFilesPreserved:true,motherEntry:'準備中',permissionDefault:false};writeFileSync(record+'/delivery.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
 }
}finally{db.close();}
