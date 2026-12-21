import{readFile,writeFile}from'node:fs/promises';import{resolve}from'node:path';import{createHash}from'node:crypto';import assert from'node:assert/strict';import sharp from'sharp';import{createImagePreview}from'../server/asset-previews.mjs';
const sourceFile=process.argv[2]||'gif-batch-downloads.json';assert.match(sourceFile,/^[\w-]+\.json$/);
const record='maintenance/records/20261217_素材預覽與擴充',rows=JSON.parse(await readFile(record+'/'+sourceFile,'utf8')),catalog=JSON.parse(await readFile('public/library/quality-images-catalog.json','utf8')),receipts=[],sha=b=>createHash('sha256').update(b).digest('hex');
assert.equal(new Set(rows.map(r=>r.path)).size,rows.length,'下載紀錄路徑重複');assert.equal(new Set(rows.map(r=>r.download)).size,rows.length,'同一原檔不得重複計數');
for(const row of rows){
 const bytes=await readFile('public'+row.path);assert.equal(sha(bytes),sha(await readFile(row.download)),'下載原檔不同');const info=await sharp(bytes,{animated:true}).metadata();assert.ok(info.pages>=20&&info.width>=600&&info.height>=300);const duration=(info.delay||[]).reduce((a,b)=>a+b,0)/1000;assert.ok(duration>=2);
 const id=row.path.split('/').pop().replace(/\.gif$/,''),preview=await createImagePreview(resolve('.'),id,bytes,{animated:true});
 assert.ok(!catalog.some(a=>a.id!==id&&a.sha256===sha(bytes)),'重複成品不得再入庫');
 const asset={id,name:row.industry+' · '+(row.name||row.scene.split('，').slice(0,2).join(' · ')),type:'animated-image',category:row.industry,tags:row.industry+' 動態 圖片 GIF 背景 '+row.scene,path:row.path,sha256:sha(bytes),license:'自有素材',source:row.source,author:'本案原創描述 · Gemini 生成',meta:{...preview,width:info.width,height:info.pageHeight||info.height,folder:row.industry,industry:row.industry,dynamic:true,duration,frameCount:info.pages,countsAs:1,description:row.scene,productionEvidence:{reviewed:false,reference:row.specification||sourceFile,method:'Gemini 實際生成成品，下載原檔逐位元核對、影格與時長驗證；視覺與動態另行檢查；不拆影格計數',date:'2026-12-17'}}};
 const at=catalog.findIndex(a=>a.id===id);if(at<0)catalog.push(asset);else catalog[at]=asset;
 const width=320,height=180,frames=[];
 for(let i=0;i<4;i++)frames.push({input:await sharp(bytes,{page:Math.round(i*(info.pages-1)/3),pages:1}).resize(width,height,{fit:'contain'}).toBuffer(),left:i%2*width,top:Math.floor(i/2)*height});
 await sharp({create:{width:width*2,height:height*2,channels:3,background:'#fff'}}).composite(frames).jpeg({quality:88}).toFile(record+'/'+id+'-review.jpg');
 receipts.push({...row,sha256:asset.sha256,frames:info.pages,width:info.width,height:info.pageHeight||info.height,duration});
}
await writeFile('public/library/quality-images-catalog.json',JSON.stringify(catalog,null,2));await writeFile(record+'/'+(sourceFile==='gif-batch-downloads.json'?'gif-batch':sourceFile.slice(0,-5))+'-verification.json',JSON.stringify(receipts,null,2));console.log(JSON.stringify({catalog:catalog.length,verified:receipts.length}));
