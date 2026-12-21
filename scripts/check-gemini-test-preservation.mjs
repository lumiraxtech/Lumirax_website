import {DatabaseSync} from 'node:sqlite';
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const baseline=JSON.parse(await readFile('maintenance/records/20261217_內建素材流程驗收/main-before.json','utf8'));
const before=new DatabaseSync(resolve('maintenance/records/20261217_內建素材流程驗收/promotion-1797489987895/studio-before.sqlite'),{readOnly:true});
const db=new DatabaseSync(resolve('.studio-data/studio.sqlite'),{readOnly:true});
db.exec('BEGIN');
const preserved=[];
for(const [name,entry] of Object.entries(baseline.tables)){
 if(name==='views')continue;
 assert.match(name,/^[a-z_]+$/);
 const rows=db.prepare('SELECT * FROM "'+name+'"').all().map(row=>JSON.stringify(row)).sort();
 assert.equal(rows.length,entry.count,name);assert.equal(hash(rows.join('\n')),entry.sha256,name);
 preserved.push(name);
}
const oldViews=before.prepare('SELECT * FROM views').all(),views=db.prepare('SELECT * FROM views').all();
const key=row=>JSON.stringify([row.day,row.project_id,row.page]);
const previous=new Map(oldViews.map(row=>[key(row),row]));
const viewChanges=[];
for(const row of oldViews){const current=views.find(v=>key(v)===key(row));assert.ok(current,'既有瀏覽統計不得移除');assert.ok(current.count>=row.count,'既有瀏覽統計不得減少');}
for(const row of views){const old=previous.get(key(row));if(!old||old.count!==row.count)viewChanges.push({day:row.day,projectId:row.project_id,page:row.page,before:old?.count||0,after:row.count});}
const project=db.prepare('SELECT revision,document FROM projects WHERE id=?').get('orbita');
db.exec('COMMIT');db.close();before.close();
const motherSha=hash(await readFile('D:/Codex_洸研管理系統/work/lumirax-hr-server-deploy/src/platform.js'));
assert.equal(motherSha,baseline.motherSha);
const result={checked:new Date().toISOString(),revision:project.revision,pages:JSON.parse(project.document).pages.length,unchangedTables:preserved,viewChanges,viewChangeAttribution:'Only the existing website visit counter changed; no attribution to a particular visitor is inferred. No counter was restored or rewritten.',motherSha,motherUnchanged:true,qaDataCopiedToMain:false,mainServerRestarted:false};
await writeFile('maintenance/records/20261217_Gemini生成與Flaticon排查/preservation.json',JSON.stringify(result,null,2));
console.log(JSON.stringify({revision:result.revision,pages:result.pages,unchangedTables:preserved.length,viewChanges,motherUnchanged:true}));
