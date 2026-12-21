import{readFile,writeFile,readdir,mkdir,access}from'node:fs/promises';import{resolve}from'node:path';import{createHash}from'node:crypto';import{compileSiteBlueprint}from'../src/shared/site-blueprint.mjs';import{parseGeminiArray}from'./gemini-json.mjs';
const record='maintenance/records/20261216_產業素材重整',hash=s=>createHash('sha256').update(s).digest('hex'),motions=JSON.parse(await readFile('public/library/motion-catalog.json','utf8')),photos=JSON.parse(await readFile('public/library/industry-catalog.json','utf8')).filter(a=>a.type==='image'),allowed=new Set(photos.map(a=>a.path)),assets=[],rejected=[];
await mkdir('public/library/sites/gemini',{recursive:true});
const revisions=new Map();for(const file of(await readdir(record)).filter(f=>/^gemini-sites-home-\d+\.txt$/.test(f)).sort()){
 const {rows}=parseGeminiArray(await readFile(resolve(record,file),'utf8')),receipt=JSON.parse(await readFile(resolve(record,file+'.source.json'),'utf8'));
 for(const r of rows){if(!r.id||!r.home||r.home.slug!=='')throw Error('首頁改稿缺少識別或首頁');if(revisions.has(r.id))throw Error('首頁改稿重複');revisions.set(r.id,{home:r.home,file,source:receipt.source||receipt.url});}
}
for(const file of(await readdir(record)).filter(f=>/^gemini-sites-\d+\.txt$/.test(f)).sort()){
 try{const {rows}=parseGeminiArray(await readFile(resolve(record,file),'utf8')),source=JSON.parse(await readFile(resolve(record,file+'.source.json'),'utf8')).source;
 for(const row of rows)try{const revision=revisions.get(row.id);if(revision)row.pages=row.pages.map(p=>p.slug===''?revision.home:p);for(const design of compileSiteBlueprint(row,motions)){
  if(assets.some(a=>a.id===design.id))throw Error('整站識別碼重複');for(const path of design.media){if(!allowed.has(path))throw Error('整站僅使用本批已核對的靜態產業原圖');await access('public'+path);}
  const bytes=JSON.stringify(design.project,null,2),sha256=hash(bytes),path='/library/sites/gemini/'+design.id+'-'+sha256.slice(0,12)+'.json';await writeFile('public'+path,bytes);
  assets.push({id:design.id,name:design.name,type:'template',category:design.industry,tags:[design.industry,row.artDirection,'整站 四頁 原創'].join(' '),path,sha256,source:revision?.source||source,license:'本專案原創',author:'官網管理 · Gemini 整站設計協作',meta:{...design,contentFingerprint:hash(JSON.stringify(design.project,(k,v)=>k==='id'?undefined:v)),countsAs:1,productionEvidence:{reference:file,...(revision?{homepageRevision:revision.file}:{}),method:'固定節點格式、四頁關聯、安全樣式、原圖白名單及動畫目標驗證',date:'2026-12-16'}}});
 }}catch(error){rejected.push({file,id:row.id,error:error.message});}
 }catch(error){rejected.push({file,error:error.message});}
}
await writeFile('public/library/site-blueprints-catalog.json',JSON.stringify(assets,null,2));await writeFile(record+'/site-blueprints-import.json',JSON.stringify({accepted:assets.length,rejected},null,2));console.log(JSON.stringify({accepted:assets.length,rejected}));
