import{readFile,writeFile}from'node:fs/promises';import{createHash}from'node:crypto';import sharp from'sharp';
const record='maintenance/records/20261217_素材預覽與擴充',progress=JSON.parse(await readFile(record+'/model-import-progress.json','utf8')),assets=[],rejected=[],sha=b=>createHash('sha256').update(b).digest('hex');
for(const original of progress.catalog)try{
 const a=structuredClone(original),bytes=await readFile('public'+a.path);if(sha(bytes)!==a.sha256||bytes.toString('ascii',0,4)!=='glTF'||bytes.readUInt32LE(8)!==bytes.length)throw Error('GLB 完整性不符');
 const json=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)).toString());if(json.buffers.some(b=>b.uri)||json.images?.some(i=>i.uri)||!json.meshes?.length)throw Error('模型仍包含外部依賴或缺少幾何');
 const preview=await readFile('public'+a.meta.cover),info=await sharp(preview).metadata(),stats=await sharp(preview).stats();if(info.width!==480||info.height!==400||stats.entropy<.1)throw Error('模型預覽不完整');
 delete a.meta.pendingPreview;a.meta.previewSha256=sha(preview);a.meta.previewDimensions={width:480,height:400};a.meta.productionEvidence.reviewed=true;a.meta.productionEvidence.method+='；自行渲染480×400縮圖與非空影像核對';a.meta.licensePath='/library/licenses/polyhaven-models-CC0.txt';
 await writeFile('public/library/models/polyhaven/'+a.meta.sourceModelId+'/asset.json',JSON.stringify(a,null,2));assets.push(a);
}catch(error){rejected.push({id:original.id,error:error.message});}
await writeFile('public/library/licenses/polyhaven-models-CC0.txt','模型原作者以每件素材的 author 欄位及來源網址為準。\nPoly Haven assets: CC0 1.0 Universal.\nhttps://polyhaven.com/license\nhttps://creativecommons.org/publicdomain/zero/1.0/\n本專案自行打包完整幾何與貼圖為GLB、渲染預覽；不表示原始模型由本專案生成。\n');
await writeFile('public/library/quality-models-catalog.json',JSON.stringify(assets,null,2));await writeFile(record+'/model-final-verification.json',JSON.stringify({ready:assets.length,rejected,modelFiles:assets.length,previewsCountAsMaterials:false},null,2));console.log(JSON.stringify({ready:assets.length,rejected}));
