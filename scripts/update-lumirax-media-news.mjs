import assert from 'node:assert/strict';
import {DatabaseSync,backup} from 'node:sqlite';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {validateProject,walk,assetPath} from '../src/shared/core.mjs';

const marker='maintenance/current-lumirax-media-news.json';
const sha=x=>createHash('sha256').update(typeof x==='string'||Buffer.isBuffer(x)?x:JSON.stringify(x)).digest('hex');
const reports=[
 {key:'startup44',slug:'news-startup-sme-44',name:'新創圓夢網企業案例',title:'新創圓夢網｜手持檢測與智慧分析的創業實踐',heroTitle:'手持檢測，\n連結智慧分析。',category:'政府案例',source:'新創圓夢網',date:'更新 2026.12.18',sourceUrl:'https://startup.sme.gov.tw/home/event/case/?view=detail&id=44',summary:'新創圓夢網介紹洸研科技的創業歷程、手持探傷設備與跨設備損傷分析平台，呈現從航空維修需求出發的技術發展。',meta:'更新日期：2026.12.18｜來源：新創圓夢網｜主辦：經濟部中小及新創企業署',image:'/library/lumirax/platform-hero.png',alt:'官網既有檢測資料分析情境示意，非原文照片',action:'前往新創圓夢網閱讀原文'},
 {key:'esg24791',slug:'news-esg-times-20261104',name:'ESG Times 專訪',title:'ESG Times 專訪｜亞太赫茲技術，讓航空檢測更有效率',category:'媒體專訪',source:'ESG Times',date:'2026.11.04',summary:'報導介紹洸研科技的亞太赫茲成像技術、航空複材檢測應用，以及手持設備與產線整合方向。',image:'/library/lumirax/inspection-hero.png',alt:'官網既有產品情境示意，非原文照片'},
 {key:'futexvideo',slug:'news-futex-video-qwnyb2p',name:'未來科技獎影音報導',title:'2026 未來科技獎｜快速透視複材內部缺陷',heroTitle:'複材內部缺陷，\n也能快速透視。',category:'影音報導',source:'未來科技館 FUTEX',date:'2026.09.17',sourceUrl:'https://youtu.be/QwnYb2P-bXk?si=Ye3ZDugnVFZDJgrZ',summary:'未來科技館以專題影片介紹亞太赫茲高速透視檢測技術，以及在複合材料內部缺陷檢查的應用。',meta:'發布日期：2026.09.17｜來源：未來科技館 FUTEX - Future Tech｜YouTube · 3 分 10 秒',image:'/library/generated/gemini-technology-32.jpeg',alt:'官網既有航太複材製造情境示意，非影片縮圖',action:'前往 YouTube 觀看影片',originalTitle:'2026 未來科技獎｜科研出招！看不見的複材內部缺陷，也能快速透視'},
 {key:'futexpavilion',slug:'news-futex-sub-thz',name:'未來科技館技術資料',title:'未來科技館｜亞太赫茲結構安全檢測技術',heroTitle:'亞太赫茲，\n探索結構檢測。',category:'技術資料',source:'未來科技館 FUTEX',date:'2025 年度',sourceUrl:'https://www.futuretech.org.tw/futuretech/index.php?action=product_detail&prod_no=P0008700007918',summary:'未來科技館收錄北科大亞太赫茲雷達研究，介紹動態掃描、成像分析及航太、軌道與建築檢測的應用方向。',meta:'2025 年技術資料｜來源：未來科技館｜計畫單位：國立臺北科技大學｜計畫主持人：鍾明桉',image:'/library/lumirax/device-catalog.png',alt:'公司型錄既有產品圖，非未來科技館原頁圖片',fit:'contain',action:'前往未來科技館閱讀資料'},
];

function prepare(project){
 assert.equal(project.id,'lumirax');assert.equal(project.settings.siteIdentity,'lumirax');
 const news=project.pages.find(p=>p.slug==='news'),latest=news.nodes.find(n=>n.id==='lx-1850'),media=news.nodes.find(n=>n.id==='lx-esg24791-featured');
 const latestGrid=latest.children.find(n=>n.type==='grid'),template=latestGrid.children[0],esg=project.pages.find(p=>p.slug==='news-esg-times-20261104');
 assert.ok(media&&template&&esg);
 const oldLabel=media.children.find(n=>n.id==='lx-esg24791-feature-label'),oldHeading=media.children.find(n=>n.id==='lx-esg24791-feature-heading');
 const cards=reports.map(report=>{
  const card=structuredClone(template);let seq=0;walk([card],n=>{n.id=`lx-media-${report.key}-card-${++seq}`;});card.name=report.title;
  const image=card.children.find(n=>n.type==='image'),copy=card.children.find(n=>n.props.layoutRole==='card-copy');
  image.name=report.alt;image.props.src=report.image;image.props.alt=report.alt;image.style.objectFit=report.fit||'cover';
  copy.name=report.title+'內容';
  for(const n of copy.children){
   if(n.type==='heading'){n.name=report.title;n.props.text=report.title;}
   if(n.type==='text'){const value=n.props.layoutRole==='eyebrow'?`${report.source} · ${report.date}`:report.summary;n.name=value;n.props.text=value;}
   if(n.type==='button'){n.props.href='/'+report.slug;n.props.newTab=false;}
  }
  return card;
 });
 media.name='媒體報導';media.props.anchor='media-reports';
 const lead={id:'lx-media-section-lead',name:'外部報導與技術交流',type:'text',props:{text:'媒體專訪、政府案例、技術資料與影音報導。',layoutRole:'lead'},style:{},children:[]};
 const note={id:'lx-media-section-note',name:'配圖與來源說明',type:'text',props:{text:'配圖沿用官網產品與應用情境；原始內容與圖片請至各來源查看。',layoutRole:'demo-note'},style:{},children:[]};
 media.children=[oldLabel,oldHeading,lead,{id:'lx-esg24791-feature-grid',name:'媒體報導卡片',type:'grid',props:{layoutRole:'cards'},style:structuredClone(latestGrid.style),children:cards},note];
 const roots=news.nodes.filter(n=>n!==media);roots.splice(roots.indexOf(latest)+1,0,media);news.nodes=roots;
 for(const report of reports.filter(r=>r.key!=='esg24791')){
  assert.ok(!project.pages.some(p=>p.slug===report.slug),'避免重複建立報導');
  const page=structuredClone(esg);page.id='lx-page-'+report.slug;page.slug=report.slug;page.name=report.name;page.seo={title:report.title+'｜洸研科技 LUMIRAX',description:report.summary,noindex:true};
  walk(page.nodes,n=>{
   const suffix=n.id.replace('lx-esg24791-','');n.id=`lx-media-${report.key}-${suffix}`;
   if(n.type==='image'){n.name=report.alt;n.props.src=report.image;n.props.alt=report.alt;n.style.objectFit=report.fit||'cover';}
   if(suffix==='article-intro')n.name=report.name;
   if(suffix==='article-body')n.name=report.name+'摘要';
   const text={
    'article-label':`${report.category} / ${report.source}`,
    'article-title':report.heroTitle,
    'article-meta':report.meta,
    'article-summary':report.summary,
    'article-attribution':`本頁摘要由洸研科技依來源介紹整理；完整內容請前往${report.source}${report.category==='影音報導'?'的 YouTube 影片':'原頁'}查看。`,
    'article-caption':report.key==='futexvideo'?'本頁配圖為官網既有應用情境，非影片縮圖。':'本頁配圖沿用官網既有素材，非原頁圖片。',
   }[suffix];if(text!==undefined){n.name=text;n.props.text=text;}
   if(suffix==='article-original'){n.name=report.action;n.props.text=report.action;n.props.href=report.sourceUrl;n.props.newTab=true;}
  });
  project.pages.splice(project.pages.indexOf(esg)+1,0,page);
 }
 assert.deepEqual(validateProject(project),[]);
 const slugs=new Set(project.pages.map(p=>p.slug));for(const pg of project.pages)walk(pg.nodes,n=>{if(n.props.src)assert.ok(assetPath(n.props.src));if(n.type==='button'&&n.props.href.startsWith('/')&&!n.props.href.startsWith('/library/'))assert.ok(slugs.has(n.props.href.slice(1).split('#')[0]),n.props.href);});
 return project;
}

const db=new DatabaseSync('.studio-data/studio.sqlite',{readOnly:true});
try{
 if(!process.argv.includes('--apply')&&!process.argv.includes('--verify')){
  const record=`maintenance/records/lumirax-media-news-${Date.now()}`;mkdirSync(record,{recursive:true});await backup(db,record+'/main-before.sqlite');
  const row=db.prepare('SELECT * FROM projects WHERE id=?').get('lumirax'),original=JSON.parse(row.document),project=prepare(structuredClone(original));
  const oldPages=original.pages.filter(p=>p.slug!=='news');assert.deepEqual(project.pages.filter(p=>oldPages.some(v=>v.id===p.id)),oldPages);
  const tables=db.prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").all().map(({name})=>({name,sha:sha(db.prepare(`SELECT * FROM "${name}" ORDER BY rowid`).all())}));
  const files=Object.keys(JSON.parse(readFileSync('maintenance/records/20261217_素材差異與動態圖600/gemini-preserved.json','utf8')).files);files.push('D:/Codex_洸研管理系統/work/lumirax-hr-server-deploy/src/platform.js','qa/flaticon-1797477904519/studio.sqlite');
  writeFileSync(record+'/before.json',JSON.stringify({row,tables,protectedFiles:Object.fromEntries(files.map(f=>[f,sha(readFileSync(f))]))},null,2));
  writeFileSync(record+'/proposal.json',JSON.stringify(project,null,2));writeFileSync(record+'/sources.json',JSON.stringify(reports,null,2));writeFileSync(marker,JSON.stringify({record,expectedRevision:row.revision},null,2));
  console.log(JSON.stringify({record,expectedRevision:row.revision,pages:project.pages.length,mediaCards:reports.length,prepared:true}));
 }else{
  const {record}=JSON.parse(readFileSync(marker,'utf8')),before=JSON.parse(readFileSync(record+'/before.json','utf8')),project=JSON.parse(readFileSync(record+'/proposal.json','utf8'));
  if(process.argv.includes('--apply')){
   const base='http://127.0.0.1:5221',session=await(await fetch(base+'/api/session')).json();assert.ok(session.token);const headers={'X-Studio-Token':session.token,'X-Studio-Project':'lumirax','Content-Type':'application/json',Origin:base};
   const current=await(await fetch(base+'/api/project/lumirax',{headers})).json();assert.equal(current.revision,before.row.revision,'主稿已有新內容，需重新準備');assert.equal(sha(current.project),sha(before.row.document));
   const response=await fetch(base+'/api/project/lumirax',{method:'PUT',headers,body:JSON.stringify({project,expectedRevision:current.revision,label:'調整新聞順序與媒體卡片，新增三則外部報導'})});const result=await response.json();assert.ok(response.ok,JSON.stringify(result));
  }
  const row=db.prepare('SELECT * FROM projects WHERE id=?').get('lumirax');assert.equal(row.revision,before.row.revision+1);assert.equal(sha(row.document),sha(project));
  const snap=new DatabaseSync(record+'/main-before.sqlite',{readOnly:true});
  try{for(const {name,sha:hash}of before.tables){const rows=db.prepare(`SELECT * FROM "${name}" ORDER BY rowid`).all();if(!['projects','revisions','sqlite_sequence','views'].includes(name))assert.equal(sha(rows),hash,name);if(['projects','revisions'].includes(name)){const old=snap.prepare(`SELECT * FROM "${name}" ORDER BY rowid`).all();assert.deepEqual(rows.filter(r=>name==='projects'?r.id!=='lumirax':old.some(v=>v.id===r.id)),old.filter(r=>name!=='projects'||r.id!=='lumirax'));}}}finally{snap.close();}
  for(const[f,h]of Object.entries(before.protectedFiles))assert.equal(sha(readFileSync(f)),h,f);
  const report={record,revision:row.revision,documentSha:sha(row.document),pages:project.pages.length,mediaCards:reports.length,originalPagesExceptNewsPreserved:true,otherTablesAndProtectedFilesPreserved:true,motherEntry:'準備中',permissionDefault:false};writeFileSync(record+'/delivery.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
 }
}finally{db.close();}
