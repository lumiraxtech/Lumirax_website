import {DatabaseSync} from 'node:sqlite';
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const record='maintenance/records/20261217_素材差異與動態圖600';
const before=new DatabaseSync('maintenance/records/20261217_內建素材流程驗收/promotion-1797489987895/studio-before.sqlite',{readOnly:true}),db=new DatabaseSync('.studio-data/studio.sqlite',{readOnly:true});
const catalog=JSON.parse(await readFile('public/library/quality-gif600-catalog.json','utf8')),allowed=new Set(catalog.map(a=>a.id));
const tables=before.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all().map(r=>r.name),unchanged=[],originalAssets=before.prepare('SELECT * FROM assets').all(),assets=db.prepare('SELECT * FROM assets').all();
const key=r=>JSON.stringify(r),oldAssetIds=new Set(originalAssets.map(a=>a.id));
for(const table of tables){
 const old=before.prepare('SELECT * FROM "'+table+'"').all(),current=db.prepare('SELECT * FROM "'+table+'"').all();
 if(table==='views'){
  for(const row of old){const now=current.find(r=>r.day===row.day&&r.project_id===row.project_id&&r.page===row.page);assert.ok(now&&now.count>=row.count,'既有瀏覽統計不可減少');}continue;
 }
 const set=new Set(current.map(key));for(const row of old)assert.ok(set.has(key(row)),'既有資料列被改動：'+table);
 if(table!=='assets'){assert.equal(current.length,old.length,table);unchanged.push(table);}
}
for(const a of assets.filter(a=>!oldAssetIds.has(a.id)))assert.ok(allowed.has(a.id),'未核對的新素材：'+a.id);
const sha=b=>createHash('sha256').update(b).digest('hex');
for(const a of catalog)assert.equal(sha(await readFile('public'+a.path)),a.sha256);
const motherSha=sha(await readFile('D:/Codex_洸研管理系統/work/lumirax-hr-server-deploy/src/platform.js'));assert.equal(motherSha,'0409eb8f39ec8b43897f4f4b9e9fc9679c340a02d14e898ffcb7d732691f8850');
const project=db.prepare("SELECT revision,document FROM projects WHERE id='orbita'").get();
const result={checked:new Date().toISOString(),revision:project.revision,pages:JSON.parse(project.document).pages.length,unchangedTables:unchanged,originalAssets:originalAssets.length,assets:assets.length,added:assets.length-originalAssets.length,originalRowsPreserved:true,motherUnchanged:true,motherSha,mainServerRestarted:false,qaDatabaseCopiedToMain:false,note:'只允許本輪核對過的素材追加；既有瀏覽統計允許正常增加，未還原或覆寫。'};
db.close();before.close();await writeFile(record+'/preservation.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result));
