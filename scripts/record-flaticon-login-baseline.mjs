import {DatabaseSync} from 'node:sqlite';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const directory=resolve('maintenance/records/20261217_Flaticon官方登入驗收');
await mkdir(directory,{recursive:true});
const hash=value=>createHash('sha256').update(value).digest('hex');
const db=new DatabaseSync(resolve('qa/flaticon-1797477904519/studio.sqlite'),{readOnly:true});
db.exec('BEGIN');
const project=db.prepare('SELECT revision,document FROM projects WHERE id=?').get('orbita');
assert.equal(project.revision,33);
const tables={};
for(const {name} of db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all()){
 assert.match(name,/^[a-z_]+$/);
 const rows=db.prepare('SELECT * FROM "'+name+'"').all().map(row=>hash(JSON.stringify(row))).sort();tables[name]={count:rows.length,rowHashes:rows};
}
db.exec('COMMIT');db.close();
const geminiSources={};
for(const file of ['desktop/gemini.mjs','desktop/gemini-dom.mjs','desktop/gemini-policy.mjs','desktop/preload.cjs','server/production.mjs'])geminiSources[file]=hash(await readFile(file));
const result={created:new Date().toISOString(),candidateVersion:'0.6.4',qaRevision:project.revision,qaDocumentSha256:hash(project.document),tables,geminiSources,motherSha256:hash(await readFile('D:/Codex_洸研管理系統/work/lumirax-hr-server-deploy/src/platform.js')),mainServerRestarted:false,qaServerRestarted:false};
await writeFile(resolve(directory,'baseline.json'),JSON.stringify(result,null,2),{flag:'wx'});
console.log(JSON.stringify({candidate:result.candidateVersion,qaRevision:result.qaRevision,tables:Object.keys(tables).length,geminiFiles:Object.keys(geminiSources).length}));
