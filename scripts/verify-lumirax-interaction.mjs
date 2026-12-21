import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';

const record='maintenance/records/20261220_官網互動續驗';
const before=JSON.parse(readFileSync(record+'/before.json','utf8'));
const digest=x=>createHash('sha256').update(typeof x==='string'||Buffer.isBuffer(x)?x:JSON.stringify(x)).digest('hex');
const main=new DatabaseSync('.studio-data/studio.sqlite',{readOnly:true});
const qa=new DatabaseSync('qa/lumirax-interaction-review-20261220/studio.sqlite',{readOnly:true});
try {
 const tables=before.tables.map(({name,sha})=>({name,unchanged:digest(main.prepare(`SELECT * FROM "${name}" ORDER BY rowid`).all())===sha}));
 const changed=tables.filter(t=>!t.unchanged);
 // Page views may legitimately increase when the user opens a preview.
 assert.deepEqual(changed.filter(t=>!['views','sqlite_sequence'].includes(t.name)),[]);
 const original=main.prepare('SELECT * FROM projects WHERE id=?').get('lumirax');
 assert.equal(digest(original),digest(before.project));
 const restored=qa.prepare('SELECT * FROM projects WHERE id=?').get('lumirax');
 assert.equal(restored.revision,7);
 assert.equal(restored.document,before.project.document);
 const history=qa.prepare('SELECT revision,document FROM revisions WHERE project_id=? ORDER BY revision').all('lumirax');
 assert.deepEqual(history.map(r=>r.revision),[1,2,3,4,5,6,7]);
 assert.equal(history[0].document,history[6].document);
 const saved=JSON.parse(history[5].document),flat=new Map();
 const walk=nodes=>nodes.forEach(n=>{flat.set(n.id,n);walk(n.children||[]);});
 saved.pages.forEach(p=>walk(p.nodes));
 assert.deepEqual(flat.get('lx-1').props.slides.map(s=>s.image),['/library/lumirax/platform-hero.png','/library/generated/gemini-technology-wafer-inspection.gif']);
 assert.equal(flat.get('lx-356').props.src,'/library/original/product-exploration.mp4');
 assert.equal(flat.get('lx-239').props.modelSrc,'/library/original/modular-station.glb');
 assert.equal(flat.get('lx-190').motion.preset,'fade');
 const oldQA=new DatabaseSync('qa/flaticon-1797477904519/studio.sqlite',{readOnly:true});
 const old=oldQA.prepare('SELECT revision,document FROM projects WHERE id=?').get('orbita');oldQA.close();
 assert.equal(old.revision,35);
 assert.equal(digest(old.document),'6e5993bebf67abfe20f1f4d4e4e05d4dd103fca0908dcad8c65ddd90e55357af');
 const protectedFiles=JSON.parse(readFileSync('maintenance/records/20261217_素材差異與動態圖600/gemini-preserved.json','utf8')).files;
 for(const [file,sha]of Object.entries(protectedFiles))assert.equal(digest(readFileSync(file)),sha,file);
 const motherSha=digest(readFileSync('D:/Codex_洸研管理系統/work/lumirax-hr-server-deploy/src/platform.js'));
 assert.equal(motherSha,'0409eb8f39ec8b43897f4f4b9e9fc9679c340a02d14e898ffcb7d732691f8850');
 const desktop=JSON.parse(readFileSync(record+'/page-animation-checks.json'));
 const mobile=JSON.parse(readFileSync(record+'/mobile-animation-checks.json'));
 assert.equal(desktop.length,51);assert.equal(mobile.length,51);
 assert.ok([...desktop,...mobile].every(p=>p.changed&&!p.after.overflow));
 const report={checked:new Date().toISOString(),mainProjectUnchanged:{revision:original.revision,sha:digest(original.document)},mainTables:tables,qa:{restoredRevision:restored.revision,documentMatchesBaseline:true,retainedRevisions:history.map(r=>r.revision),savedReplacementRevision:6},desktopInnerPages:desktop.length,mobileInnerPages:mobile.length,legacyQAUnchanged:true,protectedGeminiSourcesUnchanged:true,motherSha,motherEntry:'準備中',permissionDefault:false};
 writeFileSync(record+'/preservation-final.json',JSON.stringify(report,null,2));
 console.log(JSON.stringify({...report,mainTables:tables.map(t=>({name:t.name,unchanged:t.unchanged}))}));
}finally{main.close();qa.close();}
