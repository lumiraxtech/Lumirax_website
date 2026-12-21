import {DatabaseSync} from 'node:sqlite';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {putAsset} from '../server/db.mjs';
import {writeGif600DeliveryStatus} from './write-gif600-delivery-status.mjs';
if(process.env.STUDIO_LOCAL_PROMOTE!=='1')throw Error('僅供已驗收素材的本機追加');
const record=resolve('maintenance/records/20261217_素材差異與動態圖600','delivery-'+Date.now());await mkdir(record,{recursive:true});
const sha=b=>createHash('sha256').update(b).digest('hex');
const mother='D:/Codex_洸研管理系統/work/lumirax-hr-server-deploy/src/platform.js',motherSha='0409eb8f39ec8b43897f4f4b9e9fc9679c340a02d14e898ffcb7d732691f8850';
assert.equal(sha(await readFile(mother)),motherSha);
const catalog=JSON.parse(await readFile('public/library/quality-gif600-catalog.json','utf8'));
const progress=JSON.parse(await readFile('maintenance/records/20261217_素材差異與動態圖600/gif600-progress.json','utf8'));
for(const a of catalog){const checked=progress.results.find(r=>r.assetId===a.id);assert.ok(checked?.readyToDeliver&&checked.uiVerified,'每件必須完成品質、預覽、實際拖曳、切頁保留及復原驗收：'+a.id);assert.equal(checked.sha256,a.sha256);assert.ok(a.meta.productionEvidence.reviewed);assert.equal(sha(await readFile('public'+a.path)),a.sha256);const evidence=a.meta.productionEvidence;assert.equal(sha(await readFile(evidence.originalDownload)),evidence.originalSha256);}
const db=new DatabaseSync('.studio-data/studio.sqlite');db.exec('PRAGMA busy_timeout=5000');
db.prepare('VACUUM INTO ?').run(resolve(record,'studio-before.sqlite'));
const tables=db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all().map(r=>r.name);
const before=Object.fromEntries(tables.map(t=>[t,db.prepare('SELECT * FROM "'+t+'"').all()]));
let inserted=0;db.exec('BEGIN IMMEDIATE');
try{for(const a of catalog){const old=db.prepare('SELECT * FROM assets WHERE id=?').get(a.id);if(old){assert.equal(old.sha256,a.sha256);continue;}putAsset(db,a);inserted++;}db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');db.close();throw e;}
const preserved={};
for(const t of tables){const after=db.prepare('SELECT * FROM "'+t+'"').all(),set=new Set(after.map(r=>JSON.stringify(r)));for(const row of before[t])assert.ok(set.has(JSON.stringify(row)),'既有資料列不可覆寫：'+t);assert.equal(after.length,before[t].length+(t==='assets'?inserted:0),'非預期資料變更：'+t);preserved[t]={before:before[t].length,after:after.length};}
const project=db.prepare('SELECT revision,document FROM projects WHERE id=?').get('orbita');db.close();
assert.equal(sha(await readFile(mother)),motherSha);
const result={delivered:new Date().toISOString(),inserted,catalogCount:catalog.length,revision:project.revision,pages:JSON.parse(project.document).pages.length,preserved,motherSha,motherUnchanged:true,qaDatabaseCopiedToMain:false,mainServerRestarted:false,frontendPromoted:false,note:'僅追加已收到且經抽樣畫面檢查的完整動圖；所有舊資料列保持，原始素材與網頁未覆寫；沒有宣稱600件完成。'};
await writeFile(resolve(record,'verification.json'),JSON.stringify(result,null,2));
await writeFile('maintenance/records/20261217_素材差異與動態圖600/latest-delivery.json',JSON.stringify({...result,directory:record},null,2));
await writeGif600DeliveryStatus();
console.log(JSON.stringify({directory:record,inserted,revision:result.revision,pages:result.pages,unchangedTables:tables.length-1,motherUnchanged:true}));
