import assert from 'node:assert/strict';
import {DatabaseSync,backup} from 'node:sqlite';
import {copyFileSync,existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import ffmpeg from 'ffmpeg-static';
import {validateProject,walk} from '../src/shared/core.mjs';

const marker='maintenance/current-lumirax-subthz-principle.json',base='http://127.0.0.1:5221';
const sha=x=>createHash('sha256').update(typeof x==='string'||Buffer.isBuffer(x)?x:JSON.stringify(x)).digest('hex');
async function headers(){const s=await(await fetch(base+'/api/session')).json();assert.ok(s.token);return {'X-Studio-Token':s.token,'X-Studio-Project':'lumirax','Content-Type':'application/json',Origin:base};}
function prepare(original,asset,poster){
 const p=structuredClone(original),pg=p.pages.find(p=>p.slug==='sub-thz');assert.ok(pg);
 const nodes=new Map();walk(pg.nodes,n=>nodes.set(n.id,n));const image=nodes.get('lx-194');assert.equal(image.type,'image');image.props.imageTone='light';image.props.alt='亞太赫茲手持探傷儀應用情境示意';
 const section=nodes.get('lx-257');assert.equal(section.props.anchor,'technology');section.name='亞太赫茲成像原理';
 const texts={
  'lx-254':'SUB-THz IMAGING PRINCIPLE',
  'lx-255':'讓反射訊號，\n描繪材料內部。',
  'lx-256':'亞太赫茲電磁波可進入部分非金屬材料；材料層間、分層與孔隙的介面差異，會形成不同的反射回波。系統將回波資訊與掃描位置對應，重建材料內部的成像資訊。',
  'lx-240':'成像原理示意｜青色為入射波、橙色為反射回波；影片示範分層與內部孔隙的反射差異，非設備實測畫面。',
  'lx-242':'發射與穿透',
  'lx-243':'非接觸發射亞太赫茲電磁波，能量依材料特性向內傳播，遇到不同介面時會產生反射。',
  'lx-246':'接收介面回波',
  'lx-247':'層間、分層與孔隙會改變反射訊號；比較回波強度與時間／距離資訊，觀察內部結構差異。',
  'lx-250':'掃描與成像',
  'lx-251':'結合掃描座標與回波資料建立內部影像，協助定位異常區域。可檢深度與解析度依材料及量測條件確認。',
 };
 for(const[id,text]of Object.entries(texts)){const n=nodes.get(id);assert.ok(n);n.name=text;n.props.text=text;}
 for(const[id,name]of [['lx-244','發射與穿透'],['lx-248','接收介面回波'],['lx-252','掃描與成像']])nodes.get(id).name=name;
 const video=nodes.get('lx-239');assert.equal(video.type,'scroll-product');video.type='video';video.name='亞太赫茲反射成像原理示意';video.props={layoutRole:'principle-video',title:video.name,src:asset.path,poster,sourceAssetId:asset.id,controls:true,autoplay:true,scrollScrub:false,height:600};video.style={width:'100%'};
 assert.deepEqual(validateProject(p),[]);assert.deepEqual(p.pages.filter(x=>x.id!==pg.id),original.pages.filter(x=>x.id!==pg.id));assert.deepEqual(p.settings,original.settings);
 for(const n of pg.nodes.filter(n=>!['lx-195','lx-257'].includes(n.id)))assert.deepEqual(n,original.pages.find(p=>p.id===pg.id).nodes.find(x=>x.id===n.id));
 return p;
}
const db=new DatabaseSync('.studio-data/studio.sqlite',{readOnly:true});
try{
 if(process.argv.includes('--init')){
  const record=`maintenance/records/lumirax-subthz-principle-${Date.now()}`;mkdirSync(record+'/originals',{recursive:true});mkdirSync(record+'/source-backup',{recursive:true});await backup(db,record+'/main-before.sqlite');
  const row=db.prepare('SELECT * FROM projects WHERE id=?').get('lumirax');assert.equal(row.revision,10);
  const tables=db.prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").all().map(({name})=>({name,sha:sha(db.prepare(`SELECT * FROM "${name}" ORDER BY rowid`).all())}));
  const files=Object.keys(JSON.parse(readFileSync('maintenance/records/20261217_素材差異與動態圖600/gemini-preserved.json','utf8')).files);files.push('D:/Codex_洸研管理系統/work/lumirax-hr-server-deploy/src/platform.js','qa/flaticon-1797477904519/studio.sqlite');
  writeFileSync(record+'/before.json',JSON.stringify({row,tables,protectedFiles:Object.fromEntries(files.map(f=>[f,sha(readFileSync(f))]))},null,2));
  for(const f of ['src/site/Site.tsx','src/site/lumirax.css','src/editor/Inspector.tsx'])copyFileSync(f,record+'/source-backup/'+f.split('/').at(-1));
  const original=record+'/originals/05_material-inspection-5s.mp4';copyFileSync('E:/05_material-inspection-5s.mp4',original);
  execFileSync(ffmpeg,['-hide_banner','-loglevel','error','-ss','3.6','-i',original,'-frames:v','1',record+'/originals/principle-poster.webp'],{windowsHide:true});
  writeFileSync(record+'/source.json',JSON.stringify({providedFile:'E:/05_material-inspection-5s.mp4',original,sha:sha(readFileSync(original)),duration:5,width:1920,height:1080,fps:30,hasAudio:false,review:{method:'Video Understanding',sourceRef:'sediment://file_0000000009488206a0d403b681b9220d',sampledFrames:10,observed:'入射波、分層及孔隙界面的反射、接收回波；原理示意而非設備實測'},technicalReferences:['https://www.npl.co.uk/getattachment/8ddaa11d-1062-4ef2-ba9b-db400e26e33e/Terahertz-Leaflet-A4.pdf?lang=en-GB','https://teraview.com/coatings/'],poster:{atSeconds:3.6,countsAsAsset:false}},null,2));
  writeFileSync(marker,JSON.stringify({record,expectedRevision:row.revision},null,2));console.log(JSON.stringify({record,expectedRevision:row.revision,backedUp:true}));
 }else{
  const {record}=JSON.parse(readFileSync(marker,'utf8')),before=JSON.parse(readFileSync(record+'/before.json','utf8'));
  if(!process.argv.includes('--apply')&&!process.argv.includes('--verify')){
   assert.equal(db.prepare('SELECT document FROM projects WHERE id=?').get('lumirax').document,before.row.document);
   let asset;if(existsSync(record+'/upload.json'))asset=JSON.parse(readFileSync(record+'/upload.json','utf8'));else{const bytes=readFileSync(record+'/originals/05_material-inspection-5s.mp4');const response=await fetch(base+'/api/upload',{method:'POST',headers:await headers(),body:JSON.stringify({name:'亞太赫茲成像原理_分層與孔隙回波_5秒.mp4',data:'data:video/mp4;base64,'+bytes.toString('base64'),license:'依來源授權',author:'使用者提供',source:'本機上傳'})});asset=await response.json();assert.ok(response.ok,JSON.stringify(asset));writeFileSync(record+'/upload.json',JSON.stringify(asset,null,2));}
   const poster=asset.path.replace(/\.mp4$/,'-poster.webp');copyFileSync(record+'/originals/principle-poster.webp','public'+poster);
   const p=prepare(JSON.parse(before.row.document),asset,poster);writeFileSync(record+'/proposal.json',JSON.stringify(p,null,2));console.log(JSON.stringify({record,prepared:true,video:asset.path,poster,addedAssets:1,pages:p.pages.length}));
  }else{
   const p=JSON.parse(readFileSync(record+'/proposal.json','utf8')),asset=JSON.parse(readFileSync(record+'/upload.json','utf8'));assert.deepEqual(validateProject(p),[]);
   if(process.argv.includes('--apply')){const h=await headers(),latest=await(await fetch(base+'/api/project/lumirax',{headers:h})).json();assert.equal(latest.revision,before.row.revision);assert.equal(sha(latest.project),sha(before.row.document));const response=await fetch(base+'/api/project/lumirax',{method:'PUT',headers:h,body:JSON.stringify({project:p,expectedRevision:latest.revision,label:'手持探傷儀主圖淺色調與亞太赫茲成像原理介紹'})});assert.ok(response.ok,JSON.stringify(await response.json()));}
   const row=db.prepare('SELECT * FROM projects WHERE id=?').get('lumirax');assert.equal(row.revision,before.row.revision+1);assert.equal(sha(row.document),sha(p));
   const snap=new DatabaseSync(record+'/main-before.sqlite',{readOnly:true});try{for(const{name,sha:hash}of before.tables){const rows=db.prepare(`SELECT * FROM "${name}" ORDER BY rowid`).all();if(!['projects','revisions','assets','sqlite_sequence','views'].includes(name))assert.equal(sha(rows),hash,name);if(['projects','revisions','assets'].includes(name)){const old=snap.prepare(`SELECT * FROM "${name}" ORDER BY rowid`).all(),ids=new Set(old.map(r=>r.id));assert.deepEqual(rows.filter(r=>name==='projects'?r.id!=='lumirax':ids.has(r.id)),old.filter(r=>name!=='projects'||r.id!=='lumirax'));assert.equal(rows.length-old.length,name==='projects'?0:1);}}}finally{snap.close();}
   for(const[f,h]of Object.entries(before.protectedFiles))assert.equal(sha(readFileSync(f)),h,f);assert.equal(sha(readFileSync('public'+asset.path)),sha(readFileSync(record+'/originals/05_material-inspection-5s.mp4')));
   const delivery={record,revision:row.revision,documentSha:sha(row.document),pages:p.pages.length,addedAssets:1,originalVideoBytesPreserved:true,posterCountsAsAsset:false,other58PagesAndSettingsPreserved:true,allOriginalAssetsAndOtherTablesHistoryProtectedFilesPreserved:true,motherEntry:'準備中',permissionDefault:false};writeFileSync(record+'/delivery.json',JSON.stringify(delivery,null,2));console.log(JSON.stringify(delivery));
  }
 }
}finally{db.close();}
