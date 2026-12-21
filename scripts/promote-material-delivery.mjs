import{readFile,writeFile,mkdir,cp,copyFile}from'node:fs/promises';
import{resolve}from'node:path';import{createHash}from'node:crypto';import assert from'node:assert/strict';
import{openDatabase,putAsset,getProject,saveProject}from'../server/db.mjs';
import{appendIndustryDemo}from'../src/shared/industry-demo.mjs';
import{deliveryCatalogs}from'./quality-delivery-catalogs.mjs';
if(process.env.STUDIO_LOCAL_PROMOTE!=='1')throw Error('僅供本機驗證後提升，請設定 STUDIO_LOCAL_PROMOTE=1');
const baselineRecord=resolve('maintenance/records/20261216_產業素材重整'),record=resolve(process.env.STUDIO_PROMOTION_RECORD||baselineRecord),stamp=Date.now(),directory=resolve(record,'promotion-'+stamp),frontendOnly=process.env.STUDIO_FRONTEND_ONLY==='1',assetsOnly=process.env.STUDIO_ASSETS_ONLY==='1',version=JSON.parse(await readFile('package.json','utf8')).version;
assert.ok(!(frontendOnly&&assetsOnly),'請選擇單一提升模式');
assert.ok(record.startsWith(resolve('maintenance/records')+'\\')||record.startsWith(resolve('maintenance/records')+'/'),'提升紀錄須位於本專案維護目錄');await mkdir(directory,{recursive:true});
const hash=bytes=>createHash('sha256').update(bytes).digest('hex'),assets=[],catalogs={};
for(const name of deliveryCatalogs){
 const bytes=await readFile('public/library/'+name+'-catalog.json'),rows=JSON.parse(bytes);catalogs[name]={count:rows.length,sha256:hash(bytes)};
 for(const a of rows){assert.ok(!assets.some(old=>old.id===a.id),'素材識別碼重複');assert.equal(hash(await readFile('public'+a.path)),a.sha256,'素材檔案不符：'+a.id);assets.push(a);}
}
const oldFiles=JSON.parse(await readFile(resolve(baselineRecord,'old-assets-integrity.json'),'utf8'));
if(assetsOnly){const verified=JSON.parse(await readFile(resolve(record,'quality-library-verification.json'),'utf8'));for(const[name,entry]of Object.entries(verified.catalogs))assert.equal(catalogs[name]?.sha256,entry.sha256,'素材目錄驗證已過期：'+name);}
for(const [file,sha]of Object.entries(oldFiles.files||{}))assert.equal(hash(await readFile(file.startsWith('/library/')?'public'+file:file)),sha,'既有素材內容改變：'+file);
const motherFile='D:/Codex_洸研管理系統/work/lumirax-hr-server-deploy/src/platform.js',motherSha='0409eb8f39ec8b43897f4f4b9e9fc9679c340a02d14e898ffcb7d732691f8850';assert.equal(hash(await readFile(motherFile)),motherSha,'母系統檔案與基準不同，停止核對');
const db=openDatabase(resolve('.studio-data/studio.sqlite'));
const active=db.prepare('SELECT document FROM production_jobs').all().map(r=>JSON.parse(r.document)).filter(j=>['queued','running','analyzing','rendering'].includes(j.status));if(active.length)throw Error('尚有製作中工作，停止提升');
const backup=resolve(directory,'studio-before.sqlite');db.prepare('VACUUM INTO ?').run(backup);
const tables=db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all().map(r=>r.name),before={};
for(const table of tables)before[table]=db.prepare('SELECT * FROM "'+table+'"').all();
for(const a of before.assets){
 if(a.path?.startsWith('/library/')&&!oldFiles.files?.[a.path])assert.equal(hash(await readFile('public'+a.path)),a.sha256,'已入庫素材不可覆寫：'+a.id);
 const meta=JSON.parse(a.meta||'{}');if(meta.pbr&&meta.mapHashes)for(const[kind,key]of Object.entries({colorMap:'Color',normalMap:'NormalGL',roughnessMap:'Roughness',metalnessMap:'Metalness'}))if(meta.pbr[kind])assert.equal(hash(await readFile('public'+meta.pbr[kind])),meta.mapHashes[key],'已入庫材質貼圖不可覆寫：'+a.id+' '+kind);
}
await copyFile('dist/editor/index.html',resolve(directory,'editor-index-before.html'));for(const f of ['site.js','site.css'])await copyFile('dist/site/'+f,resolve(directory,f));
let inserted=0;db.exec('BEGIN IMMEDIATE');try{for(const a of assets)if(!db.prepare('SELECT id FROM assets WHERE id=?').get(a.id)){if(frontendOnly)throw Error('前端修正不新增素材：'+a.id);putAsset(db,a);inserted++;}db.exec('COMMIT');}catch(error){db.exec('ROLLBACK');throw error;}
const current=getProject(db),demo=frontendOnly||assetsOnly?{added:false}:appendIndustryDemo(current.project,assets);if(demo.added)saveProject(db,demo.project,current.revision,'追加素材與自由設計示範');
const after=getProject(db);assert.deepEqual(after.project.pages.slice(0,current.project.pages.length),current.project.pages,'既有頁面不可改動');
if(frontendOnly||assetsOnly)assert.deepEqual(after,current,'操作修正與素材追加不可改動專案');
const withoutDemo=p=>{const copy=structuredClone(p);delete copy.pages;if(Array.isArray(copy.settings.navigation))delete copy.settings.navigation;return copy;};assert.deepEqual(withoutDemo(after.project),withoutDemo(current.project));
if(Array.isArray(current.project.settings.navigation))assert.deepEqual(after.project.settings.navigation.slice(0,current.project.settings.navigation.length),current.project.settings.navigation);
const preserved={};for(const table of tables){if(table==='projects')continue;const rows=db.prepare('SELECT * FROM "'+table+'"').all(),set=new Set(rows.map(r=>JSON.stringify(r)));for(const row of before[table])assert.ok(set.has(JSON.stringify(row)),'既有資料列不可改動：'+table);preserved[table]={before:before[table].length,after:rows.length};}
for(const row of before.projects.filter(r=>r.id!==current.project.id))assert.deepEqual(db.prepare('SELECT * FROM projects WHERE id=?').get(row.id),row);
db.close();
await cp('dist/candidate/editor/assets','dist/editor/assets',{recursive:true});for(const f of ['site.js','site.css'])await copyFile('dist/candidate/site/'+f,'dist/site/'+f);await copyFile('dist/candidate/editor/index.html','dist/editor/index.html');
assert.equal(hash(await readFile(motherFile)),motherSha);
const result={version,frontendOnly,assetsOnly,promoted:new Date().toISOString(),directory,backup,catalogs,inserted,previousRevision:current.revision,revision:after.revision,pages:after.project.pages.length,preserved,existingAssetFiles:Object.keys(oldFiles.files||{}).length,motherSha,editorIndex:hash(await readFile('dist/editor/index.html')),siteJs:hash(await readFile('dist/site/site.js')),siteCss:hash(await readFile('dist/site/site.css')),note:assetsOnly?'本專案素材追加及操作修正；專案與全部舊資料列不變，未複製QA資料庫、未重啟主要服務、未正式發布或修改母系統。':frontendOnly?'本專案前端修正；專案與既有資料列不變，未複製QA資料庫、未重啟主要服務、未正式發布或修改母系統。':'本專案本機候選提升；資料庫僅追加素材與示範頁，未複製QA資料庫、未正式發布或修改母系統。'};
await writeFile(resolve(directory,'verification.json'),JSON.stringify(result,null,2));await writeFile(resolve(record,'local-promotion.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result));
