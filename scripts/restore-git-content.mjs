import {existsSync,readFileSync,mkdirSync,statSync,writeFileSync} from 'node:fs';
import {resolve,relative} from 'node:path';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {openDatabase,saveProject} from '../server/db.mjs';
import {validateProject} from '../src/shared/core.mjs';

const args=process.argv.slice(2),i=args.indexOf('--target');
if(args.some((a,n)=>a!=='--target'&&n!==i+1))throw Error('僅支援 --target <專案內新資料夾>');
const root=resolve('.'),target=resolve(i<0?'.studio-data':args[i+1]||'');
if(!target.startsWith(root+'/')&&!target.startsWith(root+'\\'))throw Error('還原目錄必須位於本專案內');
const file=resolve(target,'studio.sqlite');
if(existsSync(file))throw Error('目的資料庫已存在，拒絕覆蓋。請指定全新的 --target。');
const hash=x=>createHash('sha256').update(x).digest('hex');
const manifest=JSON.parse(readFileSync('content/manifest.json','utf8'));
if(manifest.schema!==1)throw Error('不支援的快照格式');
function load(item){const path=resolve('content',item.path);if(!path.startsWith(resolve('content')+requireSeparator()))throw Error('快照路徑超出範圍');const b=readFileSync(path);if(hash(b)!==item.sha256)throw Error('快照雜湊不符：'+item.path+'；請先執行git lfs pull');return b;}
function requireSeparator(){return process.platform==='win32'?'\\':'/';}
const projects=manifest.projects.map(p=>{const doc=JSON.parse(load(p));const errors=validateProject(doc);if(errors.length)throw Error(errors.join('；'));if(doc.id!==p.id)throw Error('專案ID不一致');return doc;});
const assets=JSON.parse(gunzipSync(load(manifest.assets))),state=JSON.parse(load(manifest.state)),files=JSON.parse(load(manifest.files));
if(assets.length!==manifest.assets.count||state.length!==manifest.state.count||files.length!==manifest.files.count)throw Error('快照筆數不符');
const hashCache={};
for(const f of files){const p=resolve(f.path),rel=relative(root,p);if(!rel.startsWith('public/')&&!rel.startsWith('public\\'))throw Error('素材路徑超出範圍');const before=statSync(p),b=readFileSync(p),after=statSync(p);if(b.length!==f.bytes||hash(b)!==f.sha256)throw Error('素材不完整：'+f.path+'；請先執行git lfs pull');if(before.size!==after.size||before.mtimeMs!==after.mtimeMs||before.ctimeMs!==after.ctimeMs)throw Error('驗證期間素材改變，請重試：'+f.path);hashCache[f.path]={bytes:after.size,mtime:after.mtimeMs,ctime:after.ctimeMs,sha256:f.sha256};}
mkdirSync('maintenance/git',{recursive:true});writeFileSync('maintenance/git/file-hashes.json',JSON.stringify(hashCache));
mkdirSync(target,{recursive:true});const db=openDatabase(file);
try{
 db.exec('BEGIN IMMEDIATE');
 const asset=db.prepare('INSERT INTO assets(id,name,type,category,tags,path,license,source,author,sha256,favorite,meta) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)');
 for(const a of assets)asset.run(a.id,a.name,a.type,a.category,a.tags,a.path,a.license,a.source,a.author,a.sha256,a.favorite,a.meta);
 const s=db.prepare('INSERT INTO material_asset_state(asset_id,deleted_at,hidden,parent_id,updated) VALUES(?,?,?,?,?)');
 for(const x of state)s.run(x.asset_id,x.deleted_at,x.hidden,x.parent_id,x.updated);
 db.exec('COMMIT');
 for(const p of projects)saveProject(db,p,0,'由Git內容快照建立新工作區');
}catch(e){try{db.exec('ROLLBACK');}catch{}throw e;}finally{db.close();}
console.log(JSON.stringify({created:relative(root,file),projects:projects.map(p=>p.id),assets:assets.length,note:'新工作區各自建立版本1，來源版本保存在content/manifest.json；不包含舊本機歷史或帳號資料。'}));
