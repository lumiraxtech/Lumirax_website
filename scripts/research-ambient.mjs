import{readFile,writeFile,mkdir}from'node:fs/promises';
const dir='maintenance/records/20261216_產業素材重整';await mkdir(dir,{recursive:true});
const url='https://ambientcg.com/api/v3/assets?type=material&limit=500&offset=0&include=title,tags,type,url';
const r=await fetch(url,{headers:{'User-Agent':'Lumirax-WebsiteStudio/0.5 (CC0 material research)'},signal:AbortSignal.timeout(30000)});if(!r.ok)throw Error('ambientCG '+r.status);const data=await r.json();await writeFile(dir+'/ambient-materials-first.json',JSON.stringify(data,null,2));console.log(JSON.stringify({keys:Object.keys(data),sample:JSON.stringify(data).slice(0,2200)}));
