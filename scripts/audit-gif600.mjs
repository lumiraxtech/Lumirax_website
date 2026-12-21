import {DatabaseSync} from 'node:sqlite';
import {readFile,writeFile,mkdir,readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import sharp from 'sharp';
import {materialFolder,industries} from '../src/shared/material-folders.mjs';
const record='maintenance/records/20261217_素材差異與動態圖600';
await mkdir(record,{recursive:true});
const hash=b=>createHash('sha256').update(b).digest('hex');
const baseline=new DatabaseSync('maintenance/records/20261217_內建素材流程驗收/promotion-1797489987895/studio-before.sqlite',{readOnly:true});
const main=new DatabaseSync('.studio-data/studio.sqlite',{readOnly:true});
const qa=new DatabaseSync('qa/flaticon-1797477904519/studio.sqlite',{readOnly:true});
const old=baseline.prepare("SELECT a.* FROM assets a LEFT JOIN material_asset_state s ON s.asset_id=a.id WHERE a.type='animated-image' AND s.deleted_at IS NULL AND COALESCE(s.hidden,0)=0").all().map(a=>({...a,meta:JSON.parse(a.meta)}));
const jobs=qa.prepare('SELECT document FROM production_jobs').all().map(r=>JSON.parse(r.document)).filter(j=>j.kind==='animated-image'&&j.name.endsWith('｜完整動圖'));
const batchEntries=JSON.parse(qa.prepare("SELECT document FROM creation_drafts WHERE kind='image-batch'").get()?.document||'{"entries":[]}').entries;
const reviews=JSON.parse(await readFile(record+'/visual-reviews.json','utf8').catch(e=>{if(e.code==='ENOENT')return'[]';throw e;}));
const cachePath=record+'/gif600-technical-cache.json',cache=JSON.parse(await readFile(cachePath,'utf8').catch(e=>{if(e.code==='ENOENT')return'{}';throw e;}));
const ui=JSON.parse(await readFile(record+'/ui-review-verified.json','utf8').catch(e=>{if(e.code==='ENOENT')return'{"results":[]}';throw e;}));
const results=[];
for(const job of jobs){
 const row=qa.prepare('SELECT * FROM assets WHERE id=?').get(job.resultId||'');
 if(!row){const deferred=batchEntries.find(e=>e.jobId===job.id)?.deferred;results.push({jobId:job.id,name:job.name,status:job.status,received:false,accepted:false,countsAs:0,...(deferred?{deferred}:{})});continue;}
 const a={...row,meta:JSON.parse(row.meta)},p='public'+a.path,bytes=await readFile(p),actualSha=hash(bytes),m=await sharp(bytes,{animated:true}).metadata();
 const sheet=record+'/'+job.id+'-review.webp';
 let analysis=cache[a.id];
 if(!analysis||analysis.sha256!==actualSha){
  const indices=[0,Math.floor((m.pages-1)/3),Math.floor((m.pages-1)*2/3),m.pages-1];
  const buffers=await Promise.all(indices.map(n=>sharp(bytes,{page:n,pages:1}).resize(640,360,{fit:'contain',background:'#152332'}).webp().toBuffer()));
  const frameHashes=await Promise.all(Array.from({length:m.pages},async(_,n)=>hash(await sharp(bytes,{page:n,pages:1}).raw().toBuffer())));
  await sharp({create:{width:1280,height:720,channels:3,background:'#152332'}}).composite(buffers.map((input,i)=>({input,left:i%2*640,top:Math.floor(i/2)*360}))).webp().toFile(sheet);
  analysis={sha256:actualSha,uniqueFrames:new Set(frameHashes).size};cache[a.id]=analysis;
 }
 const directory='qa/flaticon-browser-session/gemini-downloads/'+job.id;
 const files=await readdir(directory).catch(()=>[]);
 const receipts=[];
 for(const file of files.filter(f=>f.endsWith('.source.json'))){const r=JSON.parse(await readFile(directory+'/'+file,'utf8'));if(r.assetId===a.id)receipts.push({...r,rawPath:directory+'/'+file.replace(/\.source\.json$/,''),rawSha256:hash(await readFile(directory+'/'+file.replace(/\.source\.json$/,'')))});}
 const review=reviews.find(r=>r.assetId===a.id),technical=m.pages>=24&&analysis.uniqueFrames>=24&&receipts.length===1&&receipts[0].source===job.webConversation&&actualSha===a.sha256;
 const workflow=ui.results.find(r=>r.assetId===a.id&&r.sha256===a.sha256&&r.storedHistoryVerified&&r.fullProjectRestored);
 results.push({jobId:job.id,assetId:a.id,name:a.name,industry:materialFolder(a),status:job.status,received:true,path:a.path,sha256:a.sha256,width:m.width,height:m.pageHeight||m.height,frames:m.pages,uniqueFrames:analysis.uniqueFrames,durationMs:m.delay?.reduce((n,d)=>n+d,0),reviewSheet:sheet,receipts,technical,visualReview:review||null,accepted:technical&&review?.accepted===true,uiVerified:!!workflow,uiReview:workflow||null,readyToDeliver:technical&&review?.accepted===true&&!!workflow,countsAs:technical&&review?.accepted===true&&workflow?1:0});
}
const independent=old.filter(a=>!a.meta.parentIds?.length);
const counts=Object.fromEntries(industries.map(industry=>{const existing=independent.filter(a=>materialFolder(a)===industry).length,qualityAccepted=results.filter(a=>a.industry===industry&&a.accepted).length,added=results.filter(a=>a.industry===industry&&a.readyToDeliver).length,delivered=results.filter(a=>a.industry===industry&&a.readyToDeliver&&main.prepare('SELECT id FROM assets WHERE id=?').get(a.assetId)).length;return[industry,{target:100,existing,qualityAccepted,added,delivered,total:existing+added,remaining:Math.max(0,100-existing-added)}];}));
const result={checked:new Date().toISOString(),target:600,counts,existingRaw:old.length,excludedDerivatives:old.filter(a=>a.meta.parentIds?.length).map(a=>({id:a.id,reason:'同源素材的編輯／平移縮放版本，保留可使用但不當獨立新設計計數'})),results,note:'只有一個完整動圖計一件；影格、來源規格、未收到或未驗收結果不計。既有素材仍須持續檢查近似款，本盤點不宣稱600種已完成。'};
await writeFile(record+'/gif600-progress.json',JSON.stringify(result,null,2));
await writeFile(cachePath,JSON.stringify(cache,null,2));
baseline.close();qa.close();main.close();
console.log(JSON.stringify({counts,received:results.filter(a=>a.received).length,accepted:results.filter(a=>a.accepted).length,pending:results.filter(a=>!a.received).map(a=>({name:a.name,status:a.status,deferred:!!a.deferred}))}));
