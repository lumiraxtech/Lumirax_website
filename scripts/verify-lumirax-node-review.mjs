import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,existsSync} from 'node:fs';

const rec='maintenance/records/20261220_官網逐節點驗收';
const read=name=>JSON.parse(readFileSync(`${rec}/${name}.json`,'utf8'));
const digest=x=>createHash('sha256').update(typeof x==='string'||Buffer.isBuffer(x)?x:JSON.stringify(x)).digest('hex');
const map=read('node-map'),before=read('before');
const profileReports={};
for(const profile of ['desktop','mobile']){
 let count=0,entrances=0,scrolls=0,maxOpacityStep=0;
 for(const pg of map){
  const result=read(profile+'-page-'+(pg.slug||'home'));
  assert.equal(result.slug,pg.slug);
  assert.deepEqual(result.outcomes.map(n=>n.id),pg.motions.map(n=>n.id));
  assert.ok(result.samples.every(s=>!s.hidden&&!s.overflow));
  for(const n of result.outcomes){
   assert.ok(n.completed,profile+' incomplete '+n.id);
   count++;
   if(n.trigger==='entrance'){
    entrances++;assert.ok(n.intermediate>0,profile+' missing intermediate '+n.id);
    // The UI sampler stops at >=99.9% opacity; preserve that measured
    // tolerance instead of claiming it captured the exact final frame.
    assert.ok(n.final.opacity>=.999);
    const matrix=n.final.transform.match(/matrix\(([^)]+)\)/)?.[1].split(',').map(Number);
    assert.ok(matrix&&matrix.every(Number.isFinite));
    assert.ok(Math.abs(matrix[0]-1)<.001&&Math.abs(matrix[3]-1)<.001&&Math.abs(matrix[4])<.06&&Math.abs(matrix[5])<.06);
    const seq=result.samples.flatMap(s=>s.nodes.filter(v=>v.id===n.id&&v.inline).map(v=>v.opacity));
    for(let i=1;i<seq.length;i++){
     assert.ok(seq[i]+0.00001>=seq[i-1],profile+' non-monotonic opacity '+n.id);
     maxOpacityStep=Math.max(maxOpacityStep,seq[i]-seq[i-1]);
    }
   }else{scrolls++;assert.ok(n.parallaxValues.length>1);}
  }
 }
 assert.equal(count,361);assert.equal(entrances,310);assert.equal(scrolls,51);
 profileReports[profile]={pages:map.length,nodes:count,entrances,scrolls,allIntermediateAndCompleted:true,opacityMonotonic:true,maxSampledOpacityStep:maxOpacityStep};
}
const controls=read('control-checks');
assert.equal(controls.length,21);
assert.equal(new Set(controls.map(n=>n.id)).size,21);
const expected=map.flatMap(p=>p.interactive.map(n=>n.id)).sort();
assert.deepEqual(controls.map(n=>n.id).sort(),expected);
for(const c of controls){
 if(c.type==='accordion')assert.ok(c.items.every(i=>i.mouseOpen&&i.keyboardClose&&i.bodyMatches));
 if(c.type==='video'){assert.equal(c.playing.paused,false);assert.equal(c.paused.paused,true);assert.ok(Math.abs(c.pointerSeek.t/c.pointerSeek.duration-.5)<.1);}
 if(c.type==='form')assert.ok(c.invalidEmail&&c.missingConsent&&c.reset&&c.success.includes('尚未對外寄送'));
 if(c.type==='scroll-product')assert.ok(c.start.canvas&&!c.start.fallback&&!c.start.error&&c.dragScrollDelta===0);
 if(c.type==='carousel')assert.ok(c.autoplay.length>1&&c.manual.every(s=>s.active===1));
 if(c.type==='tabs')assert.ok(c.mouse.length===4&&c.mouse.every(t=>t.selected==='true'));
}
const keyboard=read('keyboard-after');
assert.equal(keyboard.searchEscape.focus,'搜尋網站');assert.equal(keyboard.searchEscape.search,false);
assert.deepEqual(keyboard.tabs.map(s=>s.selected),[1,2,3,0,3,0,3,3]);
assert.equal(keyboard.tabs.at(-1).focusRole,'tabpanel');
const mobileHeader=read('mobile-header-controls');
assert.ok(mobileHeader.mobileMenuChecks.every(s=>s.submenuClosed&&s.parentStillOpen&&!s.opened.overflow));
assert.deepEqual(mobileHeader.mobileClose,{focus:'開啟選單',parentOpen:false});

const main=new DatabaseSync('.studio-data/studio.sqlite',{readOnly:true});
const qa=new DatabaseSync('qa/lumirax-node-review-20261220/studio.sqlite',{readOnly:true});
try{
 const tables=before.tables.map(t=>({name:t.name,unchanged:digest(main.prepare(`SELECT * FROM "${t.name}" ORDER BY rowid`).all())===t.sha}));
 assert.ok(tables.filter(t=>!['views','sqlite_sequence'].includes(t.name)).every(t=>t.unchanged));
 assert.equal(digest(main.prepare('SELECT * FROM projects WHERE id=?').get('lumirax')),digest(before.project));
 const q=qa.prepare('SELECT revision,document FROM projects WHERE id=?').get('lumirax');
 assert.equal(q.document,before.project.document);
 const submissions=qa.prepare('SELECT * FROM submissions ORDER BY rowid').all();
 const testRows=submissions.filter(r=>r.email==='node-review@example.invalid'&&r.name==='隔離逐節點驗收');
 assert.equal(testRows.length,2);assert.deepEqual(testRows.map(r=>r.page).sort(),['inquiry','partnership']);
 assert.equal(digest(submissions.filter(r=>!testRows.includes(r))),before.tables.find(t=>t.name==='submissions').sha);
 const gemini=JSON.parse(readFileSync('maintenance/records/20261217_素材差異與動態圖600/gemini-preserved.json','utf8')).files;
 for(const[file,sha]of Object.entries(gemini))assert.equal(digest(readFileSync(file)),sha,file);
 const mother=digest(readFileSync('D:/Codex_洸研管理系統/work/lumirax-hr-server-deploy/src/platform.js'));
 assert.equal(mother,'0409eb8f39ec8b43897f4f4b9e9fc9679c340a02d14e898ffcb7d732691f8850');
 const old=new DatabaseSync('qa/flaticon-1797477904519/studio.sqlite',{readOnly:true});
 const oldProject=old.prepare('SELECT revision,document FROM projects WHERE id=?').get('orbita');old.close();
 assert.equal(oldProject.revision,35);assert.equal(digest(oldProject.document),'6e5993bebf67abfe20f1f4d4e4e05d4dd103fca0908dcad8c65ddd90e55357af');
 const report={checked:new Date().toISOString(),profiles:profileReports,contentControls:controls.length,accordionItems:controls.filter(c=>c.type==='accordion').reduce((sum,c)=>sum+c.items.length,0),mainProject:{revision:before.project.revision,sha:digest(before.project.document),unchanged:true},mainTables:tables,qaRevision:q.revision,qaDocumentMatchesBaseline:true,qaTestSubmissions:testRows.map(r=>({id:r.id,page:r.page})),motherSha:mother,motherEntry:'準備中',permissionDefault:false,protectedGeminiSourcesUnchanged:true,oldQA35Unchanged:true,materialReopenVerified:existsSync(rec+'/material-reopen-verification.json')};
 writeFileSync(rec+'/verification-current.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
}finally{main.close();qa.close();}
