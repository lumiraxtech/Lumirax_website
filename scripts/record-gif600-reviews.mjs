// Apply explicit per-asset visual decisions to new Gemini QA assets only.
// No quality decisions are inferred by this script.
import {readFile,writeFile} from 'node:fs/promises';
import {resolve,relative,isAbsolute} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {trashMaterial} from '../server/materials.mjs';
import {industries} from '../src/shared/material-folders.mjs';

const root=resolve('maintenance/records/20261217_素材差異與動態圖600');
const input=resolve(process.argv[2]||'');
const location=relative(root,input);
if(!location||location.startsWith('..')||isAbsolute(location))throw Error('決策檔必須在本輪維護紀錄內');
const decisions=JSON.parse(await readFile(input,'utf8'));
const reviewFile=resolve(root,'visual-reviews.json');
const reviews=JSON.parse(await readFile(reviewFile,'utf8'));
if(!Array.isArray(decisions)||!decisions.length||new Set(decisions.map(d=>d.assetId)).size!==decisions.length)throw Error('需要不重複的逐件決策');
const qa=new DatabaseSync('qa/flaticon-1797477904519/studio.sqlite');
const fixture=new DatabaseSync('qa/gif600-ui-review/studio.sqlite');
const main=new DatabaseSync('.studio-data/studio.sqlite',{readOnly:true});
const jobs=qa.prepare('SELECT document FROM production_jobs').all().map(j=>JSON.parse(j.document));
for(const d of decisions){
 if(typeof d.accepted!=='boolean'||typeof d.reason!=='string'||d.reason.length<20||typeof d.method!=='string'||!d.method.trim())throw Error('需要明確品質決策、人工檢查方式與原因');
 if(reviews.some(r=>r.assetId===d.assetId))throw Error('已有決策，不可覆寫：'+d.assetId);
 if(main.prepare('SELECT id FROM assets WHERE id=?').get(d.assetId))throw Error('本工具不能修改已交付素材：'+d.assetId);
 const a=qa.prepare('SELECT * FROM assets WHERE id=?').get(d.assetId);
 const job=jobs.find(j=>j.kind==='animated-image'&&j.mode==='web'&&j.resultId===d.assetId&&j.status==='completed'),industry=job?.name.split('｜')[0];
 if(a?.type!=='animated-image'||!job||!industries.includes(industry))throw Error('只接受有明確產業的已完成新Gemini完整動圖');
 const meta=JSON.parse(a.meta);
 if(meta.folder&&meta.folder!==industry||meta.industry&&meta.industry!==industry)throw Error('既有明確分類與原生成任務不同，不能自動覆寫');
 if(d.name!==undefined&&(typeof d.name!=='string'||!d.name.startsWith(industry+'｜')||!d.name.endsWith('｜完整動圖')||d.name.length>100))throw Error('名稱需保持產業與完整動圖識別');
}
for(const d of decisions){
 const {name,...review}=d;
 const source=qa.prepare('SELECT meta FROM assets WHERE id=?').get(d.assetId),industry=jobs.find(j=>j.resultId===d.assetId&&j.status==='completed').name.split('｜')[0];
 const meta=JSON.stringify({...JSON.parse(source.meta),folder:industry,industry});
 qa.prepare('UPDATE assets SET meta=? WHERE id=?').run(meta,d.assetId);
 fixture.prepare('UPDATE assets SET meta=? WHERE id=?').run(meta,d.assetId);
 if(name){
  qa.prepare('UPDATE assets SET name=? WHERE id=?').run(name,d.assetId);
  fixture.prepare('UPDATE assets SET name=? WHERE id=?').run(name,d.assetId);
 }
 if(!d.accepted){
  const state=qa.prepare('SELECT deleted_at FROM material_asset_state WHERE asset_id=?').get(d.assetId);
  if(!state?.deleted_at)trashMaterial(qa,d.assetId);
 }
 reviews.push({...review,industry,decisionFile:location.replaceAll('\\','/'),checked:new Date().toISOString()});
}
await writeFile(reviewFile,JSON.stringify(reviews,null,2));
qa.close();fixture.close();main.close();
console.log(JSON.stringify({recorded:decisions.length,accepted:decisions.filter(d=>d.accepted).length,rejected:decisions.filter(d=>!d.accepted).length,mainModified:false}));
