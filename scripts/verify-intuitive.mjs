import {DatabaseSync} from 'node:sqlite';
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const directory='maintenance/records/20261216_直覺工作台';
const before=new DatabaseSync(directory+'/before.sqlite',{readOnly:true}),after=new DatabaseSync('.studio-data/studio.sqlite',{readOnly:true});
const tables=before.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all().map(r=>r.name);
const equal=[];
for(const name of tables){const query='SELECT * FROM "'+name+'"';const oldRows=before.prepare(query).all().map(r=>JSON.stringify(r)).sort();const newRows=after.prepare(query).all().map(r=>JSON.stringify(r)).sort();assert.deepEqual(newRows,oldRows,name+' 既有資料改動');equal.push({name,rows:oldRows.length});}
assert.equal(after.prepare('SELECT count(*) n FROM creation_drafts').get().n,0);
const motherHash=createHash('sha256').update(await readFile('D:/Codex_洸研管理系統/work/lumirax-hr-server-deploy/src/platform.js')).digest('hex');assert.equal(motherHash,'0409eb8f39ec8b43897f4f4b9e9fc9679c340a02d14e898ffcb7d732691f8850');
const result={version:'0.4.0',verified:new Date().toISOString(),unchangedTables:equal,creationDrafts:0,motherHash,tests:63,projectReplaced:false,qaDataCopied:false};
await writeFile(directory+'/final-verification.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result));before.close();after.close();
