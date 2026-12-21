import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {HDRLoader} from 'three/examples/jsm/loaders/HDRLoader.js';
import {FloatType} from 'three';
const record='maintenance/records/20261216_產業素材重整',hash=b=>createHash('sha256').update(b).digest('hex');
const all=[],lighting=[],surfaces=[];
for(const name of ['lighting','surface','industry','gemini-icons','motion','block','site-blueprints']){
 const assets=JSON.parse(await readFile('public/library/'+name+'-catalog.json','utf8'));
 assert.equal(new Set(assets.map(a=>a.id)).size,assets.length,name+'識別碼重複');
 for(const asset of assets){
  const bytes=await readFile('public'+asset.path);assert.equal(hash(bytes),asset.sha256,asset.id+'雜湊不符');assert.ok(asset.license&&asset.source&&asset.author);
  if(asset.type==='hdri'){
   const raw=new HDRLoader().setDataType(FloatType).parse(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
   assert.ok(raw.width>=1000&&raw.height>=500);let peak=0;
   for(let i=0;i<raw.data.length;i++){const value=raw.data[i];assert.ok(Number.isFinite(value)&&value>=0,asset.id+'HDR解碼錯誤');if(i%4!==3)peak=Math.max(peak,value);}
   assert.ok(peak>0);lighting.push({id:asset.id,width:raw.width,height:raw.height,peak,sha256:asset.sha256});
  }
  if(asset.meta.pbr){
   const reference=await sharp('public'+asset.meta.pbr.colorMap).metadata();
   for(const[kind,path]of Object.entries(asset.meta.pbr))if(/Map$/.test(kind)&&path){
    const bytes=await readFile('public'+path),info=await sharp(bytes).metadata();assert.equal(Math.max(info.width,info.height),1024,asset.id+' 1K長邊');assert.ok(Math.min(info.width,info.height)>=512);assert.equal(info.width,reference.width,asset.id+'貼圖尺寸不一致');assert.equal(info.height,reference.height);
    const key={colorMap:'Color',normalMap:'NormalGL',roughnessMap:'Roughness',metalnessMap:'Metalness'}[kind];assert.equal(hash(bytes),asset.meta.mapHashes[key]);
   }
   surfaces.push({id:asset.id,folder:asset.meta.folder,fingerprint:asset.meta.mapFingerprint,maps:Object.keys(asset.meta.mapHashes).length});
  }
  all.push({id:asset.id,type:asset.type,folder:asset.meta.folder});
 }
 console.log(JSON.stringify({catalog:name,verified:assets.length}));
}
assert.equal(new Set(lighting.map(a=>a.sha256)).size,300);assert.equal(new Set(surfaces.map(a=>a.fingerprint)).size,400);
const report={checked:new Date().toISOString(),assets:all.length,lighting,surfaces,groups:Object.fromEntries([...new Set(all.map(a=>a.type))].map(t=>[t,all.filter(a=>a.type===t).length]))};
await writeFile(record+'/material-integrity.json',JSON.stringify(report,null,2));console.log(JSON.stringify({complete:true,assets:all.length,HDRI:lighting.length,PBR:surfaces.length}));
