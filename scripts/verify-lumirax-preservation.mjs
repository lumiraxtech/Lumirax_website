import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
const rec='maintenance/records/20261220_洸研官網';
const before=JSON.parse(readFileSync(rec+'/before.json','utf8'));
const digest=x=>createHash('sha256').update(Buffer.isBuffer(x)||typeof x==='string'?x:JSON.stringify(x)).digest('hex');
const d=new DatabaseSync('.studio-data/studio.sqlite',{readOnly:true});
try{
 const changed=[];
 for(const[name,b]of Object.entries(before.tables)){
  if(name==='sqlite_sequence')continue;
  let rows=d.prepare(`SELECT * FROM "${name}" ORDER BY rowid`).all();
  if(['projects','revisions','views','submissions','publications'].includes(name))rows=rows.filter(r=>(r.project_id||r.id)!=='lumirax');
  if(name==='assets')rows=rows.filter(r=>!r.id.startsWith('lumirax-'));
  if(digest(rows)!==b.sha)changed.push(name);
 }
 if(changed.length)throw Error('Existing data differs: '+changed.join(','));
 const protectedFiles=JSON.parse(readFileSync('maintenance/records/20261217_素材差異與動態圖600/gemini-preserved.json','utf8')).files;
 for(const[file,sha]of Object.entries(protectedFiles))if(digest(readFileSync(file))!==sha)throw Error('Protected source differs: '+file);
 const motherBytes=readFileSync('D:/Codex_洸研管理系統/work/lumirax-hr-server-deploy/src/platform.js');
 // Initial before.json serialized a Buffer as JSON. Check that exact baseline,
 // and independently check the historical raw-byte SHA to avoid mixing encodings.
 const motherRaw=digest(motherBytes),motherBufferJSON=digest(JSON.stringify(motherBytes));
 if(motherBufferJSON!==before.mother&&motherRaw!==before.mother)throw Error('Mother platform differs from task baseline');
 if(motherRaw!=='0409eb8f39ec8b43897f4f4b9e9fc9679c340a02d14e898ffcb7d732691f8850')throw Error('Mother platform differs from protected raw-byte baseline');
 const qa=new DatabaseSync('qa/flaticon-1797477904519/studio.sqlite',{readOnly:true}),oldQA=qa.prepare("SELECT revision,document FROM projects WHERE id='orbita'").get();qa.close();
 const report={checked:new Date().toISOString(),originalTablesPreserved:Object.keys(before.tables).filter(n=>n!=='sqlite_sequence'),originalAssetCount:before.tables.assets.count,currentAssetCount:d.prepare('SELECT count(*) n FROM assets').get().n,originalSite:d.prepare("SELECT id,revision FROM projects WHERE id='orbita'").get(),lumirax:d.prepare("SELECT id,revision FROM projects WHERE id='lumirax'").get(),legacyQA:{revision:oldQA.revision,sha:digest(oldQA.document)},motherSha:motherRaw,motherInitialBufferJsonSha:motherBufferJSON,motherReady:false,entry:'準備中',permissionDefault:false,protectedGeminiSourcesUnchanged:true};
 if(report.legacyQA.revision!==35||report.legacyQA.sha!=='6e5993bebf67abfe20f1f4d4e4e05d4dd103fca0908dcad8c65ddd90e55357af')throw Error('Legacy generation QA changed');
 writeFileSync(rec+'/preservation-final.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
}finally{d.close();}
