import {readFile,writeFile} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {createHash} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {qualityCatalogs} from './quality-delivery-catalogs.mjs';
import {validateProject,walk} from '../src/shared/core.mjs';
import {folderCatalog,folderGroups} from '../src/shared/material-folders.mjs';
const record='maintenance/records/20261217_素材預覽與擴充',all=[],catalogs={},files=new Set();
const sha=b=>createHash('sha256').update(b).digest('hex');
async function local(path){assert.match(path,/^\/library\/[\w/ .\-\u3400-\u9fff]+$/u,'非本機素材路徑');assert.ok(!path.split('/').includes('..'));const bytes=await readFile('public'+path);files.add(path);return bytes;}
function references(value,result=new Set()){
 if(typeof value==='string'&&value.startsWith('/library/'))result.add(value);
 else if(Array.isArray(value))for(const item of value)references(item,result);
 else if(value&&typeof value==='object')for(const item of Object.values(value))references(item,result);
 return result;
}
for(const name of qualityCatalogs){
 const assets=JSON.parse(await readFile('public/library/'+name+'-catalog.json','utf8'));
 for(const a of assets){
  assert.ok(!all.some(old=>old.id===a.id),'素材ID重複');assert.ok(a.name&&a.source&&a.author&&a.license,'來源資訊缺漏');
  assert.equal(sha(await local(a.path)),a.sha256,a.id+' 主檔雜湊不符');
  for(const path of references(a.meta))await local(path);
  if(a.type==='template'){
   assert.deepEqual(validateProject(a.meta.project),[]);assert.ok(a.meta.project.pages.length>=4);
   let photos=0;walk(a.meta.project.pages[0].nodes,n=>{if(n.type==='image'&&n.props.src?.startsWith('/library/generated/'))photos++;if(n.props.backgroundImage?.startsWith('/library/generated/'))photos++;});
   assert.ok(photos>=3,a.id+' 缺少實際設計照片');
   assert.deepEqual(JSON.parse(await local(a.path)),a.meta.project,'範本主檔與預覽不同');
  }
  if(a.type==='font'){
   const css=(await local(a.path)).toString();assert.doesNotMatch(css,/@import|url\(\s*['"]?https?:/i);
   for(const m of css.matchAll(/url\(['"]?([^)'"\s]+)['"]?\)/g))await local('/library/'+resolve('public'+dirname(a.path),m[1]).slice(resolve('public/library').length+1).replaceAll('\\','/'));
   assert.ok(a.meta.licensePath);await local(a.meta.licensePath);
   const fontFiles=(a.meta.files||[]).filter(p=>/\.(woff2?|otf|ttf)$/.test(p));assert.ok(fontFiles.length);for(const path of fontFiles){const bytes=await local(path);assert.ok(['wOF2','wOFF','OTTO'].includes(bytes.toString('ascii',0,4))||bytes.readUInt32BE(0)===0x00010000,'字體簽頭不符');if(a.meta.fontSha256)assert.equal(sha(bytes),a.meta.fontSha256,'字體原檔雜湊不同');}
  }
  if(a.type==='model'){
   const bytes=await local(a.path);assert.equal(bytes.toString('ascii',0,4),'glTF');const json=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));
   assert.ok(json.meshes?.length);assert.ok((json.buffers||[]).every(b=>!b.uri));assert.ok((json.images||[]).every(i=>!i.uri));
   const preview=await sharp(await local(a.meta.cover)).metadata();assert.ok(preview.width>=400&&preview.height>=300);
  }
  if(a.type==='animated-image'){const info=await sharp(await local(a.path),{animated:true}).metadata();assert.ok(info.pages>1);}
  all.push(a);
 }
 catalogs[name]={count:assets.length,sha256:sha(await readFile('public/library/'+name+'-catalog.json'))};
}
const db=new DatabaseSync('.studio-data/studio.sqlite',{readOnly:true}),existing=db.prepare('SELECT a.* FROM assets a LEFT JOIN material_asset_state s ON s.asset_id=a.id WHERE s.deleted_at IS NULL AND COALESCE(s.hidden,0)=0').all().map(a=>({...a,meta:JSON.parse(a.meta)}));db.close();
const combined=[...existing,...all.filter(a=>!existing.some(old=>old.id===a.id))];
const folders=Object.fromEntries(Object.keys(folderGroups).map(type=>[type,folderCatalog(combined,type)]));
const result={verified:new Date().toISOString(),catalogs,totalNewCatalogAssets:all.length,localFiles:files.size,templateDesignDirections:new Set(all.filter(a=>a.type==='template').map(a=>a.id.replace(/-(static|dynamic)$/,''))).size,folders,note:'只統計完整素材；靜動態範本配對獨立列明，字重／子集／模型零件／內部影格不另計；未達配額資料夾保留不足狀態。'};
await writeFile(record+'/quality-library-verification.json',JSON.stringify(result,null,2));console.log(JSON.stringify({total:all.length,files:files.size,catalogs,directions:result.templateDesignDirections}));
