import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {existsSync,readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {validateProject,walk} from '../src/shared/core.mjs';

const {record}=JSON.parse(readFileSync('maintenance/current-lumirax-media-covers.json','utf8'));
const before=JSON.parse(readFileSync(record+'/before.json','utf8'));
const sources=JSON.parse(readFileSync(record+'/source-images.json','utf8'));
const sha=x=>createHash('sha256').update(typeof x==='string'||Buffer.isBuffer(x)?x:JSON.stringify(x)).digest('hex');
const original=JSON.parse(before.row.document),base='http://127.0.0.1:5221';
const slugs={esg24791:'news-esg-times-20261104',startup44:'news-startup-sme-44',futexpavilion:'news-futex-sub-thz',futexvideo:'news-futex-video-qwnyb2p'};
const alts={esg24791:'洸研科技團隊合影，圖／ESG Times',startup44:'新創圓夢網原文圖片：亞太赫茲技術應用領域',futexpavilion:'未來科技館原文的亞太赫茲結構檢測設備圖',futexvideo:'未來科技館 FUTEX 官方 YouTube 影片封面'};
async function auth(){const s=await(await fetch(base+'/api/session')).json();assert.ok(s.token);return {'X-Studio-Token':s.token,'X-Studio-Project':'lumirax','Content-Type':'application/json',Origin:base};}
function prepare(uploads){
 const p=structuredClone(original);assert.equal(p.id,'lumirax');
 const news=p.pages.find(pg=>pg.slug==='news');
 for(const source of sources){
  const asset=uploads.find(a=>a.key===source.key).asset;
  const cardImageId=`lx-media-${source.key}-card-2`;
  const replace=n=>{n.name=alts[source.key];n.props.src=asset.path;n.props.alt=alts[source.key];n.props.sourceAssetId=asset.id;n.style.objectFit='contain';delete n.props.staticPoster;};
  let cover;walk(news.nodes,n=>{if(n.id===cardImageId)cover=n;});assert.ok(cover,cardImageId);replace(cover);
  const page=p.pages.find(pg=>pg.slug===slugs[source.key]);let image,caption;
  walk(page.nodes,n=>{if(n.type==='image')image=n;if(n.id.endsWith('article-caption'))caption=n;});assert.ok(image&&caption);replace(image);
  caption.props.text=`圖片來源：${source.credit}；原圖著作權由原作者保有。`;caption.name='原文圖片來源';
  if(source.key==='futexvideo'){
   walk(page.nodes,n=>{
    if(n.id.endsWith('article-original')){
     n.type='video';n.name='快速透視複材內部缺陷｜官網內播放';n.props={provider:'youtube',youtubeUrl:'https://www.youtube.com/watch?v=QwnYb2P-bXk',title:'未來科技館｜快速透視複材內部缺陷',poster:asset.path,controls:true,anchor:'report-video',layoutRole:'embedded-video'};n.style={width:'100%'};
    }
    if(n.id.endsWith('article-attribution')){n.props.text='影片來源：未來科技館 FUTEX - Future Tech（YouTube）。請直接使用下方播放器觀看。';n.name='影片來源與播放說明';}
   });
  }
 }
 walk(news.nodes,n=>{if(n.id==='lx-media-section-note'){n.props.text='圖片來源：新創圓夢網、ESG Times、未來科技館 FUTEX。各圖著作權由原作者保有。';n.name='原文圖片來源說明';}});
 assert.deepEqual(validateProject(p),[]);
 const untouched=original.pages.filter(pg=>!['news',...Object.values(slugs)].includes(pg.slug));assert.deepEqual(p.pages.filter(pg=>untouched.some(o=>o.id===pg.id)),untouched);
 for(const id of ['lx-1824','lx-1850','lx-1856'])assert.deepEqual(news.nodes.find(n=>n.id===id),original.pages.find(pg=>pg.slug==='news').nodes.find(n=>n.id===id));
 return p;
}
const db=new DatabaseSync('.studio-data/studio.sqlite',{readOnly:true});
try{
 if(!process.argv.includes('--apply')&&!process.argv.includes('--verify')){
  assert.equal(db.prepare('SELECT document FROM projects WHERE id=?').get('lumirax').document,before.row.document,'主稿有新內容，需重新準備');
  const uploads=existsSync(record+'/uploads.json')?JSON.parse(readFileSync(record+'/uploads.json','utf8')):[];
  const headers=await auth();
  for(const source of sources){
   if(uploads.some(a=>a.key===source.key))continue;
   const bytes=readFileSync(source.original);assert.equal(sha(bytes),source.sha);
   const response=await fetch(base+'/api/upload',{method:'POST',headers,body:JSON.stringify({name:`媒體報導_${source.credit}_原文封面`,data:`data:${source.mime};base64,${bytes.toString('base64')}`,license:'依來源授權',author:source.credit,source:source.source})});
   const asset=await response.json();assert.ok(response.ok,JSON.stringify(asset));assert.ok(asset.id&&asset.path);
   uploads.push({key:source.key,sourceImageSha:source.sha,asset});writeFileSync(record+'/uploads.json',JSON.stringify(uploads,null,2));
  }
  assert.equal(uploads.length,4);const project=prepare(uploads);writeFileSync(record+'/proposal.json',JSON.stringify(project,null,2));
  console.log(JSON.stringify({record,prepared:true,expectedRevision:before.row.revision,imported:uploads.length,pages:project.pages.length}));
 }else{
  const uploads=JSON.parse(readFileSync(record+'/uploads.json','utf8')),project=JSON.parse(readFileSync(record+'/proposal.json','utf8'));
  if(process.argv.includes('--apply')){
   const headers=await auth(),current=await(await fetch(base+'/api/project/lumirax',{headers})).json();assert.equal(current.revision,before.row.revision,'主稿已有新內容，需保留後重新準備');assert.equal(sha(current.project),sha(before.row.document));
   const response=await fetch(base+'/api/project/lumirax',{method:'PUT',headers,body:JSON.stringify({project,expectedRevision:current.revision,label:'媒體封面改用原圖並加入官網內影片播放器'})});const result=await response.json();assert.ok(response.ok,JSON.stringify(result));
  }
  const row=db.prepare('SELECT * FROM projects WHERE id=?').get('lumirax');assert.equal(row.revision,before.row.revision+1);assert.equal(sha(row.document),sha(project));
  const snap=new DatabaseSync(record+'/main-before.sqlite',{readOnly:true});
  try{for(const{name,sha:hash}of before.tables){const rows=db.prepare(`SELECT * FROM "${name}" ORDER BY rowid`).all();if(!['projects','revisions','assets','sqlite_sequence','views'].includes(name))assert.equal(sha(rows),hash,name);if(['projects','revisions','assets'].includes(name)){const old=snap.prepare(`SELECT * FROM "${name}" ORDER BY rowid`).all();const preserved=rows.filter(r=>name==='projects'?r.id!=='lumirax':old.some(v=>v.id===r.id));assert.deepEqual(preserved,old.filter(r=>name!=='projects'||r.id!=='lumirax'));}}}finally{snap.close();}
  for(const[f,h]of Object.entries(before.protectedFiles))assert.equal(sha(readFileSync(f)),h,f);
  for(const{asset}of uploads){const stored=db.prepare('SELECT * FROM assets WHERE id=?').get(asset.id);assert.ok(stored);assert.equal(stored.path,asset.path);assert.equal(sha(readFileSync('public'+asset.path)),stored.sha256);}
  const report={record,revision:row.revision,documentSha:sha(row.document),pages:project.pages.length,addedAssets:4,allExistingAssetsAndOtherTablesPreserved:true,protectedFilesUnchanged:true,motherEntry:'準備中',permissionDefault:false};writeFileSync(record+'/delivery.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
 }
}finally{db.close();}
