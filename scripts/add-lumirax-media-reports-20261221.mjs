import assert from 'node:assert/strict';
import {DatabaseSync,backup} from 'node:sqlite';
import {copyFileSync,existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import sharp from 'sharp';
import {validateProject,walk} from '../src/shared/core.mjs';

const marker='maintenance/current-lumirax-additional-reports.json';
const base='http://127.0.0.1:5221';
const sha=x=>createHash('sha256').update(typeof x==='string'||Buffer.isBuffer(x)?x:JSON.stringify(x)).digest('hex');
const reports=[
 {key:'technews20260910',slug:'news-technews-20260910',name:'科技新報｜未來科技館',title:'科技新報｜未來科技館聚焦科研技術產業化',heroTitle:'從研究成果，\n走向產業應用。',category:'媒體報導',source:'TechNews 科技新報',date:'2026.09.10',sourceUrl:'https://technews.tw/2026/09/10/advanced-semiconductor-processes/',originalTitle:'從實驗室直通下一個產業獨角獸！2026 未來科技館端 84 項黑科技',summary:'科技新報整理未來科技館的科研成果與產業媒合方向，文中介紹亞太赫茲高速透視檢測及其航空檢測應用。',meta:'2026.09.10｜來源：TechNews 科技新報｜作者：姚惠茹',credit:'未來科技館（刊載於 TechNews 科技新報）',alt:'科技新報原文首圖：晶片散熱與跨重力場液氣分流技術介紹，圖／未來科技館',file:'C:/Users/home/Downloads/499393.jpg',imageUrl:'https://img.technews.tw/wp-content/uploads/2026/09/10145846/499393.jpg',action:'前往科技新報閱讀原文'},
 {key:'cna441484',slug:'news-cna-441484',name:'中央社訊息平台｜產業媒合',title:'中央社訊息平台｜未來科技館啟動產業媒合',heroTitle:'科研與產業，\n從媒合開始連結。',category:'訊息平台',source:'中央社訊息平台',date:'2026.08.12',sourceUrl:'https://www.cna.com.tw/postwrite/chi/441484',originalTitle:'2026未來科技館 產業媒合啟動 下一個產業獨角獸就在這',summary:'中央社訊息平台刊登未來科技館產業媒合資訊，提及亞太赫茲高速透視檢測等技術，介紹科研與產業合作的交流機制。',meta:'2026.08.12｜來源：中央社訊息平台｜中央社訊息服務',credit:'中央社訊息平台原文圖片',alt:'中央社訊息平台原文圖片：未來科技館企業專屬導覽、一般導覽及技術媒合服務',file:'C:/Users/home/Downloads/00441484.20260812150752396M.jpg',imageUrl:'https://imgcdn.cna.com.tw/www/postwrite/2026/20260812/00441484.20260812150752396M.jpg',action:'前往中央社訊息平台閱讀原文',attribution:'本頁摘要由洸研科技依中央社訊息平台原文整理。該平台刊載投稿單位提供的訊息，完整內容請至原頁查看。'},
 {key:'hipostar2026',slug:'news-hipostar-2026',name:'Hi-Po Star 潛力新創獲選公告',title:'洸研科技獲選 2026 Hi-Po Star 潛力新創',heroTitle:'洸研科技，\n獲選 Hi-Po Star。',category:'社群公告',source:'Taiwan Startup Terrace',date:'2026.07',sourceUrl:'https://www.instagram.com/p/DbW_eVhFAIf/',originalTitle:'2026潛力新創選拔Hi-Po Star｜獲選名單公告',summary:'Taiwan Startup Terrace 公布 2026 Hi-Po Star 潛力新創選拔結果，洸研科技列入 23 家獲選團隊。公告涵蓋深科技、消費科技與綠科技領域。',meta:'2026.07｜來源：Taiwan Startup Terrace｜Instagram @startupterrace.tw',credit:'Taiwan Startup Terrace（Instagram @startupterrace.tw）',alt:'Taiwan Startup Terrace 原貼文封面：2026 Hi-Po Star 潛力新創 23 家獲選名單，包含洸研科技',file:'C:/Users/home/Downloads/758444623_1340858948164863_2574445929250955498_n.jpg',imageUrl:'https://instagram.ftpe7-4.fna.fbcdn.net/v/t39.30808-6/758444623_1340858948164863_2574445929250955498_n.jpg',action:'前往 Instagram 查看原公告',attribution:'本頁摘要由洸研科技依 Taiwan Startup Terrace 的 Instagram 公開公告整理；獲選名單及完整說明請至原貼文查看。',dateNote:'原頁可見日期為7月28日、圖片alt為2026年7月28日，但time datetime為2026-07-29T02:00:17Z，故網站僅標2026.07，不推定精確發布日。'},
];
async function headers(){const s=await(await fetch(base+'/api/session')).json();assert.ok(s.token);return {'X-Studio-Token':s.token,'X-Studio-Project':'lumirax','Content-Type':'application/json',Origin:base};}
function prepare(original,uploads){
 const p=structuredClone(original);assert.equal(p.id,'lumirax');
 const news=p.pages.find(pg=>pg.slug==='news'),media=news.nodes.find(n=>n.id==='lx-esg24791-featured'),grid=media.children.find(n=>n.id==='lx-esg24791-feature-grid');
 const template=grid.children.find(n=>n.id==='lx-media-esg24791-card-1'),article=p.pages.find(pg=>pg.slug==='news-esg-times-20261104');assert.ok(template&&article);
 const cards=[];
 for(const report of reports){
  assert.ok(!p.pages.some(pg=>pg.slug===report.slug),'報導已存在，禁止重複新增');
  const asset=uploads.find(u=>u.key===report.key).asset;
  const setImage=n=>{n.name=report.alt;n.props.src=asset.path;n.props.alt=report.alt;n.props.sourceAssetId=asset.id;n.style.objectFit='contain';};
  const card=structuredClone(template);let seq=0;walk([card],n=>{n.id=`lx-media-${report.key}-card-${++seq}`;});card.name=report.title;
  const copy=card.children.find(n=>n.props.layoutRole==='card-copy');copy.name=report.title+'內容';setImage(card.children.find(n=>n.type==='image'));
  for(const n of copy.children){
   if(n.type==='heading'){n.name=report.title;n.props.text=report.title;}
   if(n.type==='text'){const value=n.props.layoutRole==='eyebrow'?`${report.source} · ${report.date}${report.category==='社群公告'?' · 社群公告':''}`:report.summary;n.name=value;n.props.text=value;}
   if(n.type==='button'){n.props.href='/'+report.slug;n.props.newTab=false;}
  }
  cards.push(card);
  const page=structuredClone(article);page.id='lx-page-'+report.slug;page.slug=report.slug;page.name=report.name;page.seo={title:report.title+'｜洸研科技 LUMIRAX',description:report.summary,noindex:true};
  walk(page.nodes,n=>{
   const suffix=n.id.replace('lx-esg24791-','');n.id=`lx-media-${report.key}-${suffix}`;
   if(n.type==='image')setImage(n);
   if(suffix==='article-intro')n.name=report.name;
   if(suffix==='article-body')n.name=report.name+'摘要';
   const value={
    'article-label':`${report.category} / ${report.source}`,
    'article-title':report.heroTitle,'article-meta':report.meta,'article-summary':report.summary,
    'article-attribution':report.attribution||`本頁摘要由洸研科技依${report.source}原文整理；完整內容請前往原文閱讀。`,
    'article-caption':`圖片來源：${report.credit}；原圖著作權由原作者保有。`,
    'article-section-label':report.category==='社群公告'?'COMMUNITY HIGHLIGHT':'PRESS HIGHLIGHT',
    'article-section-title':report.category==='社群公告'?'公告摘要。':'報導摘要。',
    'article-scroll':report.category==='社群公告'?'向下閱讀公告摘要 ↓':'向下閱讀報導摘要 ↓',
   }[suffix];if(value!==undefined){n.name=value;n.props.text=value;}
   if(suffix==='article-original'){n.name=report.action;n.props.text=report.action;n.props.href=report.sourceUrl;n.props.newTab=true;}
  });
  p.pages.push(page);
 }
 const pavilionIndex=grid.children.findIndex(n=>n.id==='lx-media-futexpavilion-card-1');assert.equal(pavilionIndex,3);grid.children.splice(pavilionIndex,0,...cards);
 const lead=media.children.find(n=>n.id==='lx-media-section-lead');lead.props.text='媒體專訪、政府案例、社群公告、技術資料與影音報導。';
 const note=media.children.find(n=>n.id==='lx-media-section-note');note.props.text='圖片來源：新創圓夢網、ESG Times、未來科技館 FUTEX、中央社訊息平台、TechNews 科技新報、Taiwan Startup Terrace。各圖著作權由原作者保有；詳細出處見各篇摘要。';
 assert.deepEqual(validateProject(p),[]);
 assert.deepEqual(p.pages.filter(pg=>pg.slug!=='news'&&original.pages.some(o=>o.id===pg.id)),original.pages.filter(pg=>pg.slug!=='news'));
 for(const id of ['lx-1824','lx-1850','lx-1856'])assert.deepEqual(news.nodes.find(n=>n.id===id),original.pages.find(pg=>pg.slug==='news').nodes.find(n=>n.id===id));
 const oldGrid=original.pages.find(pg=>pg.slug==='news').nodes.find(n=>n.id===media.id).children.find(n=>n.id===grid.id);for(const card of oldGrid.children)assert.deepEqual(grid.children.find(n=>n.id===card.id),card);
 let nodes=0,motions=0;for(const pg of p.pages)walk(pg.nodes,n=>{nodes++;if(n.motion)motions++;});assert.ok(nodes<=2500);return {project:p,nodes,motions};
}

const db=new DatabaseSync('.studio-data/studio.sqlite',{readOnly:true});
try{
 if(process.argv.includes('--init')){
  const record=`maintenance/records/lumirax-additional-reports-${Date.now()}`;mkdirSync(record+'/originals',{recursive:true});await backup(db,record+'/main-before.sqlite');
  const row=db.prepare('SELECT * FROM projects WHERE id=?').get('lumirax');assert.equal(row.revision,8);
  const tables=db.prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").all().map(({name})=>({name,sha:sha(db.prepare(`SELECT * FROM "${name}" ORDER BY rowid`).all())}));
  const files=Object.keys(JSON.parse(readFileSync('maintenance/records/20261217_素材差異與動態圖600/gemini-preserved.json','utf8')).files);files.push('D:/Codex_洸研管理系統/work/lumirax-hr-server-deploy/src/platform.js','qa/flaticon-1797477904519/studio.sqlite');
  writeFileSync(record+'/before.json',JSON.stringify({row,tables,protectedFiles:Object.fromEntries(files.map(f=>[f,sha(readFileSync(f))]))},null,2));
  copyFileSync('maintenance/records/20261220_官網逐節點驗收/continuation-current.json',record+'/continuation-before.json');
  const sources=[];for(const report of reports){const original=record+'/originals/'+report.key+'.jpg';copyFileSync(report.file,original);const bytes=readFileSync(original),meta=await sharp(bytes).metadata();sources.push({...report,original,sha:sha(bytes),width:meta.width,height:meta.height,mime:'image/jpeg',retrieval:'normal browser media download',rights:'原來源著作權，未宣告開源'});}
  writeFileSync(record+'/sources.json',JSON.stringify(sources,null,2));writeFileSync(marker,JSON.stringify({record,expectedRevision:row.revision},null,2));console.log(JSON.stringify({record,expectedRevision:row.revision,backup:true,sourceImages:sources.length}));
 }else{
  const {record}=JSON.parse(readFileSync(marker,'utf8')),before=JSON.parse(readFileSync(record+'/before.json','utf8')),original=JSON.parse(before.row.document);
  if(!process.argv.includes('--apply')&&!process.argv.includes('--verify')){
   assert.equal(db.prepare('SELECT document FROM projects WHERE id=?').get('lumirax').document,before.row.document,'主稿已變更，停止寫入');
   const sources=JSON.parse(readFileSync(record+'/sources.json','utf8')),uploads=existsSync(record+'/uploads.json')?JSON.parse(readFileSync(record+'/uploads.json','utf8')):[],h=await headers();
   for(const source of sources){if(uploads.some(u=>u.key===source.key))continue;const bytes=readFileSync(source.original);assert.equal(sha(bytes),source.sha);
    const response=await fetch(base+'/api/upload',{method:'POST',headers:h,body:JSON.stringify({name:`媒體報導_${source.source}_${source.date}_原文封面`,data:`data:${source.mime};base64,${bytes.toString('base64')}`,license:'依來源授權',author:source.credit,source:source.sourceUrl})});const asset=await response.json();assert.ok(response.ok,JSON.stringify(asset));assert.ok(asset.id&&asset.path);uploads.push({key:source.key,sourceImageSha:source.sha,asset});writeFileSync(record+'/uploads.json',JSON.stringify(uploads,null,2));
   }
   const {project,nodes,motions}=prepare(original,uploads);writeFileSync(record+'/proposal.json',JSON.stringify(project,null,2));console.log(JSON.stringify({record,prepared:true,pages:project.pages.length,mediaCards:7,nodes,motions}));
  }else{
   const uploads=JSON.parse(readFileSync(record+'/uploads.json','utf8')),project=JSON.parse(readFileSync(record+'/proposal.json','utf8'));assert.deepEqual(validateProject(project),[]);
   if(process.argv.includes('--apply')){const h=await headers(),current=await(await fetch(base+'/api/project/lumirax',{headers:h})).json();assert.equal(current.revision,before.row.revision);assert.equal(sha(current.project),sha(before.row.document));const response=await fetch(base+'/api/project/lumirax',{method:'PUT',headers:h,body:JSON.stringify({project,expectedRevision:current.revision,label:'新增科技新報、中央社訊息平台與Hi-Po Star公告及原文封面'})});const result=await response.json();assert.ok(response.ok,JSON.stringify(result));}
   const row=db.prepare('SELECT * FROM projects WHERE id=?').get('lumirax');assert.equal(row.revision,before.row.revision+1);assert.equal(sha(row.document),sha(project));
   const snap=new DatabaseSync(record+'/main-before.sqlite',{readOnly:true});try{for(const{name,sha:hash}of before.tables){const rows=db.prepare(`SELECT * FROM "${name}" ORDER BY rowid`).all();if(!['projects','revisions','assets','sqlite_sequence','views'].includes(name))assert.equal(sha(rows),hash,name);if(['projects','revisions','assets'].includes(name)){const old=snap.prepare(`SELECT * FROM "${name}" ORDER BY rowid`).all(),oldIds=new Set(old.map(r=>r.id));assert.deepEqual(rows.filter(r=>name==='projects'?r.id!=='lumirax':oldIds.has(r.id)),old.filter(r=>name!=='projects'||r.id!=='lumirax'));assert.equal(rows.length-old.length,name==='assets'?3:name==='revisions'?1:0);}}}finally{snap.close();}
   for(const[f,h]of Object.entries(before.protectedFiles))assert.equal(sha(readFileSync(f)),h,f);
   for(const{asset}of uploads){const stored=db.prepare('SELECT * FROM assets WHERE id=?').get(asset.id);assert.ok(stored);assert.equal(sha(readFileSync('public'+asset.path)),stored.sha256);}
   const result={record,revision:row.revision,documentSha:sha(row.document),pages:project.pages.length,mediaCards:7,addedAssets:3,allExistingPagesExceptMediaSectionPreserved:true,allExistingCardsAndAssetsPreserved:true,allOtherTablesAndProtectedFilesPreserved:true,motherEntry:'準備中',permissionDefault:false};writeFileSync(record+'/delivery.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result));
  }
 }
}finally{db.close();}
