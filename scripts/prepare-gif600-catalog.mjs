import {readFile,writeFile} from 'node:fs/promises';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const record='maintenance/records/20261217_素材差異與動態圖600';
const report=JSON.parse(await readFile(record+'/gif600-progress.json','utf8'));
const path='public/library/quality-gif600-catalog.json';
const catalog=JSON.parse(await readFile(path,'utf8').catch(e=>{if(e.code==='ENOENT')return'[]';throw e;}));
const db=new DatabaseSync('qa/flaticon-1797477904519/studio.sqlite',{readOnly:true});
for(const result of report.results.filter(r=>r.readyToDeliver)){
 if(catalog.some(a=>a.id===result.assetId))continue;
 const row=db.prepare('SELECT * FROM assets WHERE id=?').get(result.assetId),meta=JSON.parse(row.meta);
 assert.equal(createHash('sha256').update(await readFile('public'+row.path)).digest('hex'),result.sha256);
 delete meta.productionJob;
 catalog.push({...row,category:result.industry,author:'官網管理 · Gemini 原創協作',source:result.receipts[0].source,meta:{...meta,folder:result.industry,industry:result.industry,dynamic:true,countsAs:1,frameCount:result.frames,duration:result.durationMs/1000,originProductionJob:{id:result.jobId,workspace:'隔離素材生成與驗收'},productionEvidence:{provider:'Gemini',originalDownload:result.receipts[0].rawPath,originalSha256:result.receipts[0].rawSha256,receivedAssetSha256:result.sha256,reviewed:true,review:result.visualReview,reviewSheet:result.reviewSheet,countsAs:'one-complete-animated-image'}}});
}
db.close();
assert.equal(new Set(catalog.map(a=>a.id)).size,catalog.length);
assert.equal(new Set(catalog.map(a=>a.sha256)).size,catalog.length,'相同檔案不得加入兩次');
await writeFile(path,JSON.stringify(catalog,null,2));
console.log(JSON.stringify({catalog:path,count:catalog.length,byIndustry:Object.fromEntries([...new Set(catalog.map(a=>a.category))].map(i=>[i,catalog.filter(a=>a.category===i).length]))}));
