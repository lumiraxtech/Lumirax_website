import{readFile,writeFile}from'node:fs/promises';import{resolve}from'node:path';import{DatabaseSync}from'node:sqlite';import{createHash}from'node:crypto';import assert from'node:assert/strict';
if(process.env.STUDIO_LOCAL_PROMOTE!=='1')throw Error('僅供本專案剛新增素材的標籤核正');
const record=resolve('maintenance/records/20261217_素材預覽與擴充'),delivery=JSON.parse(await readFile(record+'/local-promotion.json','utf8')),catalog=JSON.parse(await readFile('public/library/quality-sites-catalog.json','utf8'));
assert.equal(delivery.version,'0.6.1');assert.equal(delivery.inserted,855);
const db=new DatabaseSync('.studio-data/studio.sqlite'),original=new DatabaseSync(delivery.backup,{readOnly:true}),backup=resolve(record,'template-labels-before-'+Date.now()+'.sqlite');db.prepare('VACUUM INTO ?').run(backup);
const beforeProjects=db.prepare('SELECT * FROM projects').all(),changed=[],skipped=[],sha=v=>createHash('sha256').update(v).digest('hex');
db.exec('BEGIN IMMEDIATE');try{
 for(const a of catalog){
  assert.ok(a.id.startsWith('quality-'));assert.equal(original.prepare('SELECT id FROM assets WHERE id=?').get(a.id),undefined,'不可修改本輪新增前的素材');
  const row=db.prepare('SELECT * FROM assets WHERE id=?').get(a.id);if(!row)throw Error('新增範本遺失');
  const old=JSON.parse(row.meta),expected=structuredClone(a.meta);expected.productionEvidence.method=old.productionEvidence.method;
  try{assert.deepEqual(old,expected);for(const key of['name','path','sha256','source','type','category'])assert.equal(row[key],a[key]);assert.equal(row.tags.replace(/五頁原創官網$/,a.meta.pageCount+'頁原創官網'),a.tags);}catch{skipped.push({id:a.id,reason:'素材已由使用者調整，保留目前資料'});continue;}
  db.prepare('UPDATE assets SET tags=?,meta=? WHERE id=?').run(a.tags,JSON.stringify(a.meta),a.id);changed.push({id:a.id,pages:a.meta.pageCount,previousMetadataSha:sha(row.meta),metadataSha:sha(JSON.stringify(a.meta))});
 }
 assert.deepEqual(db.prepare('SELECT * FROM projects').all(),beforeProjects);
 for(const row of original.prepare('SELECT * FROM assets').all())assert.deepEqual(db.prepare('SELECT * FROM assets WHERE id=?').get(row.id),row,'既有素材不可變動');
 db.exec('COMMIT');
}catch(error){db.exec('ROLLBACK');throw error;}finally{original.close();db.close();}
const result={corrected:new Date().toISOString(),backup,changed:changed.length,skipped,items:changed,note:'只核正本輪新追加範本的頁數搜尋標籤及檢查說明；4頁與5頁按實際內容顯示。全部原有10915筆素材及網站專案不變。'};await writeFile(record+'/template-label-correction.json',JSON.stringify(result,null,2));console.log(JSON.stringify({changed:result.changed,skipped,backup}));
