import{readFile,writeFile,readdir,mkdir}from'node:fs/promises';import{resolve}from'node:path';import{createHash}from'node:crypto';import{compileQualitySite}from'../src/shared/quality-site.mjs';
const record='maintenance/records/20261217_素材預覽與擴充',photos=JSON.parse(await readFile('public/library/industry-catalog.json','utf8')),motions=JSON.parse(await readFile('public/library/motion-catalog.json','utf8')),assets=[],rejected=[],repairs=[],hash=s=>createHash('sha256').update(s).digest('hex');await mkdir('public/library/sites/quality',{recursive:true});
for(const file of (await readdir(record)).filter(f=>/^gemini-quality-.*\.(txt|json)$/.test(f)&&!f.endsWith('.source.json')).sort()){
 try{
  const raw=await readFile(resolve(record,file),'utf8');let value=raw;
  // Recorded syntax-only correction; it does not invent missing design data.
  if(value.includes('"slug "/advisory"')){value=value.replace('"slug "/advisory"','"slug": "/advisory"');repairs.push({file,operation:'補回 slug 屬性的結束引號與冒號'});}
  const specs=JSON.parse(value),receipt=JSON.parse(await readFile(resolve(record,file.replace(/\.(txt|json)$/,'')+'.source.json'),'utf8'));receipt.source ||= receipt.url;
  for(const original of specs)try{const industry=receipt.requestedIndustry||({technology:'科技',architecture:'建築',creative:'文創',medical:'醫療',gaming:'電競',food:'餐飲'})[file.match(/^gemini-quality-([a-z]+)-/)?.[1]];const spec=industry?{...original,industry}:original;if(industry&&original.industry!==industry)repairs.push({file,id:original.id,operation:'依請求將細項產業歸入 '+industry,originalIndustry:original.industry});for(const design of compileQualitySite(spec,photos,motions)){
   if(assets.some(a=>a.id===design.id))throw Error('識別碼重複');const bytes=JSON.stringify(design.project),sha256=hash(bytes),path='/library/sites/quality/'+design.id+'-'+sha256.slice(0,12)+'.json';await writeFile('public'+path,bytes);
   assets.push({id:design.id,name:design.name,type:'template',category:design.industry,tags:[design.industry,spec.name,spec.artDirection,spec.hero.photoSubject,design.dynamic?'動態':'靜態',design.pageCount+'頁原創官網'].join(' '),path,sha256,source:receipt.source,license:'本專案原創',author:'官網管理 · Gemini 原創規格協作',meta:{...design,countsAs:1,contentFingerprint:hash(JSON.stringify(design.project,(k,v)=>k==='id'?undefined:v)),productionEvidence:{reference:file,method:'Gemini 美術與文案規格；完整多頁可編輯網站，白名單照片與安全結構驗證；藝術品質另行實測',reviewed:false,date:'2026-12-17'}}});
  }}catch(error){rejected.push({file,id:original.id,error:error.message});}
 }catch(error){rejected.push({file,error:error.message});}
}
await writeFile('public/library/quality-sites-catalog.json',JSON.stringify(assets,null,2));await writeFile(record+'/quality-sites-import.json',JSON.stringify({accepted:assets.length,repairs,rejected},null,2));console.log(JSON.stringify({accepted:assets.length,repairs:repairs.length,rejected}));
