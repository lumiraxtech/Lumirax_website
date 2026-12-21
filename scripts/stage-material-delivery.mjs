import{readFile,writeFile,mkdir,copyFile}from'node:fs/promises';import{resolve}from'node:path';import{DatabaseSync}from'node:sqlite';import{createHash}from'node:crypto';
import{openDatabase,putAsset,getProject,saveProject}from'../server/db.mjs';import{appendIndustryDemo}from'../src/shared/industry-demo.mjs';
const record=resolve('maintenance/records/20261216_產業素材重整'),stamp=Date.now(),directory=resolve('qa/material-delivery-'+stamp);await mkdir(directory,{recursive:true});
const source=new DatabaseSync(resolve('.studio-data/studio.sqlite'),{readOnly:true}),backup=resolve(record,'main-baseline-'+stamp+'.sqlite');
if(source.prepare('SELECT document FROM production_jobs').all().some(r=>['queued','running'].includes(JSON.parse(r.document).status)))throw Error('主要資料庫尚有製作工作');
source.prepare('VACUUM INTO ?').run(backup);source.close();await copyFile(backup,resolve(directory,'studio.sqlite'));
const db=openDatabase(resolve(directory,'studio.sqlite')),assets=[],counts={};
for(const name of ['lighting','surface','industry','gemini-icons','motion','block','site-blueprints']){
 const rows=JSON.parse(await readFile('public/library/'+name+'-catalog.json','utf8'));counts[name]=rows.length;
 for(const asset of rows){if(assets.some(a=>a.id===asset.id))throw Error('目錄識別碼重複：'+asset.id);assets.push(asset);if(!db.prepare('SELECT id FROM assets WHERE id=?').get(asset.id))putAsset(db,asset);}
}
const current=getProject(db),demo=appendIndustryDemo(current.project,assets);if(demo.added)saveProject(db,demo.project,current.revision,'追加素材與自由設計示範');
const after=getProject(db),result={version:'0.5.0',directory,backup,baselineRevision:current.revision,revision:after.revision,pages:after.project.pages.length,catalogs:counts,newAssets:assets.length,created:new Date().toISOString()};
await writeFile('maintenance/current-material-stage.json',JSON.stringify(result,null,2));await writeFile(resolve(record,'stage-'+stamp+'.json'),JSON.stringify(result,null,2));db.close();console.log(JSON.stringify(result));
