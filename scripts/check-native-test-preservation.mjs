import {DatabaseSync} from 'node:sqlite';
import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';

const mode = process.argv[2];
assert.ok(['before', 'after'].includes(mode));
const record = resolve('maintenance/records/20261217_內建素材流程驗收');
await mkdir(record, {recursive:true});
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const db = new DatabaseSync(resolve('.studio-data/studio.sqlite'), {readOnly:true});
db.exec('BEGIN');
const tables = {};
for (const {name} of db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all()) {
  assert.match(name, /^[a-z_]+$/);
  const rows = db.prepare('SELECT * FROM "' + name + '"').all().map(row => JSON.stringify(row)).sort();
  tables[name] = {count:rows.length, sha256:hash(rows.join('\n'))};
}
const row = db.prepare('SELECT revision,document FROM projects WHERE id=?').get('orbita');
db.exec('COMMIT'); db.close();
const snapshot = {
  checked:new Date().toISOString(), revision:row.revision,
  pages:JSON.parse(row.document).pages.length, tables,
  motherSha:hash(await readFile('D:/Codex_洸研管理系統/work/lumirax-hr-server-deploy/src/platform.js')),
};
if (mode === 'after') {
  const before = JSON.parse(await readFile(resolve(record, 'main-before.json'), 'utf8'));
  assert.deepEqual(snapshot.tables, before.tables, '主要工作台資料列出現變化，必須查明原因');
  assert.equal(snapshot.motherSha, before.motherSha);
  snapshot.mainRowsUnchanged = true;
  snapshot.motherUnchanged = true;
} else {
  try { await readFile(resolve(record, 'main-before.json')); throw Error('基準已存在，不能覆寫'); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
}
await writeFile(resolve(record, 'main-' + mode + '.json'), JSON.stringify(snapshot,null,2));
console.log(JSON.stringify({mode, revision:snapshot.revision, pages:snapshot.pages, tables:Object.keys(tables).length, assets:tables.assets.count, mainRowsUnchanged:snapshot.mainRowsUnchanged, motherUnchanged:snapshot.motherUnchanged}));
