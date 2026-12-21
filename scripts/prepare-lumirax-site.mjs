import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {openDatabase,getProject,saveProject,putAsset} from '../server/db.mjs';
import {createLumiraxSite,lumiraxMedia} from '../src/shared/lumirax-site.mjs';
const delivery=process.argv.includes('--deliver');
const file=delivery?'.studio-data/studio.sqlite':'qa/lumirax-site-20261220/studio.sqlite';
const record=resolve('maintenance/records/20261220_洸研官網');mkdirSync(record,{recursive:true});
const sha=buffer=>createHash('sha256').update(buffer).digest('hex');
const db=openDatabase(file),current=getProject(db,'lumirax');
if(delivery&&current)throw Error('洸研官網已存在；禁止覆蓋既有設計。');
const assets=[
 ['lumirax-brand-logo','洸研官網 · 標準橫式識別',lumiraxMedia.logo,'使用者提供 VI PDF 第四頁'],
 ['lumirax-device-catalog','洸研官網 · 探傷儀型錄示意',lumiraxMedia.device,'使用者提供產品型錄第十二頁'],
 ['lumirax-platform-catalog','洸研官網 · 分析工具型錄示意',lumiraxMedia.platform,'使用者提供產品型錄第十二頁'],
 ['lumirax-inspection-hero','洸研官網 · 亞太赫茲檢測主視覺',lumiraxMedia.hero,'https://gemini.google.com/app/6f50f713198e4f97'],
 ['lumirax-platform-hero','洸研官網 · NDT分析平台主視覺',lumiraxMedia.software,'https://gemini.google.com/app/6f50f713198e4f97']
].map(([id,name,path,source])=>({id,name,path,source,type:'image',category:'洸研官網',tags:'洸研 LUMIRAX 科技 官網 品牌 產品',license:'自有素材',author:source.startsWith('https')?'Gemini 協作生成':'洸研科技股份有限公司',sha256:sha(readFileSync(resolve('public','.'+path))),meta:{folder:'洸研官網',industry:'科技',dynamic:false,generated:source.startsWith('https'),representative:source.startsWith('https'),contentNote:source.startsWith('https')?'代表性視覺，非正式產品外觀或真實軟體截圖':'使用者提供公司品牌與產品資料',createdFor:'lumirax',countsAs:1}}));
for(const a of assets){const old=db.prepare('SELECT * FROM assets WHERE id=?').get(a.id);if(old&&old.sha256!==a.sha256)throw Error('既有素材不同，不可覆蓋：'+a.id);}
const p=createLumiraxSite();const saved=saveProject(db,p,current?.revision||0,delivery?'追加洸研官網設計稿':'更新洸研隔離設計稿');
for(const a of assets)if(!db.prepare('SELECT id FROM assets WHERE id=?').get(a.id))putAsset(db,a);
const result={date:new Date().toISOString(),database:file,id:p.id,revision:saved.revision,pages:p.pages.length,assets:assets.map(a=>({id:a.id,name:a.name,path:a.path,sha256:a.sha256})),documentSha:sha(JSON.stringify(p)),publiclyDeployed:false,motherReady:false};
writeFileSync(resolve(record,delivery?'delivery.json':'qa-project.json'),JSON.stringify(result,null,2));writeFileSync(resolve(record,'lumirax-project.json'),JSON.stringify(p,null,2));db.close();console.log(JSON.stringify(result));
