import assert from 'node:assert/strict';
import {DatabaseSync,backup} from 'node:sqlite';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {validateProject,walk} from '../src/shared/core.mjs';

const marker='maintenance/current-lumirax-news-menu.json';
const sha=x=>createHash('sha256').update(typeof x==='string'||Buffer.isBuffer(x)?x:JSON.stringify(x)).digest('hex');
const db=new DatabaseSync('.studio-data/studio.sqlite',{readOnly:true});
try{
 if(!process.argv.includes('--apply')&&!process.argv.includes('--verify')){
  const record=`maintenance/records/lumirax-news-menu-${Date.now()}`;mkdirSync(record,{recursive:true});await backup(db,record+'/main-before.sqlite');
  const row=db.prepare('SELECT * FROM projects WHERE id=?').get('lumirax'),original=JSON.parse(row.document),project=structuredClone(original);
  const menu=project.settings.navigation.find(n=>n.href==='/news');assert.ok(menu);const group=menu.groups.find(g=>g.label==='洸研動向');assert.ok(group);assert.ok(!group.items.some(i=>i.label==='媒體報導'));
  let anchor=false;walk(project.pages.find(p=>p.slug==='news').nodes,n=>{if(n.props.anchor==='media-reports')anchor=true;});assert.ok(anchor);
  group.items.push({label:'媒體報導',href:'/news#media-reports'});assert.deepEqual(validateProject(project),[]);
  const unchanged=structuredClone(project);unchanged.settings.navigation.find(n=>n.href==='/news').groups.find(g=>g.label==='洸研動向').items.pop();assert.deepEqual(unchanged,original);
  const tables=db.prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").all().map(({name})=>({name,sha:sha(db.prepare(`SELECT * FROM "${name}" ORDER BY rowid`).all())}));
  const files=Object.keys(JSON.parse(readFileSync('maintenance/records/20261217_素材差異與動態圖600/gemini-preserved.json','utf8')).files);files.push('D:/Codex_洸研管理系統/work/lumirax-hr-server-deploy/src/platform.js','qa/flaticon-1797477904519/studio.sqlite');
  writeFileSync(record+'/before.json',JSON.stringify({row,tables,protectedFiles:Object.fromEntries(files.map(f=>[f,sha(readFileSync(f))]))},null,2));writeFileSync(record+'/proposal.json',JSON.stringify(project,null,2));writeFileSync(marker,JSON.stringify({record,expectedRevision:row.revision},null,2));console.log(JSON.stringify({record,expectedRevision:row.revision,prepared:true}));
 }else{
  const {record}=JSON.parse(readFileSync(marker,'utf8')),before=JSON.parse(readFileSync(record+'/before.json','utf8')),project=JSON.parse(readFileSync(record+'/proposal.json','utf8'));
  if(process.argv.includes('--apply')){
   const base='http://127.0.0.1:5221',session=await(await fetch(base+'/api/session')).json();assert.ok(session.token);const headers={'X-Studio-Token':session.token,'X-Studio-Project':'lumirax','Content-Type':'application/json',Origin:base};
   const latest=await(await fetch(base+'/api/project/lumirax',{headers})).json();assert.equal(latest.revision,before.row.revision);assert.equal(sha(latest.project),sha(before.row.document));
   const response=await fetch(base+'/api/project/lumirax',{method:'PUT',headers,body:JSON.stringify({project,expectedRevision:latest.revision,label:'新聞中心下拉選單新增媒體報導入口'})});assert.ok(response.ok,JSON.stringify(await response.json()));
  }
  const row=db.prepare('SELECT * FROM projects WHERE id=?').get('lumirax');assert.equal(row.revision,before.row.revision+1);assert.equal(sha(row.document),sha(project));
  const snap=new DatabaseSync(record+'/main-before.sqlite',{readOnly:true});try{for(const{name,sha:hash}of before.tables){const rows=db.prepare(`SELECT * FROM "${name}" ORDER BY rowid`).all();if(!['projects','revisions','sqlite_sequence','views'].includes(name))assert.equal(sha(rows),hash,name);if(['projects','revisions'].includes(name)){const old=snap.prepare(`SELECT * FROM "${name}" ORDER BY rowid`).all(),ids=new Set(old.map(r=>r.id));assert.deepEqual(rows.filter(r=>name==='projects'?r.id!=='lumirax':ids.has(r.id)),old.filter(r=>name!=='projects'||r.id!=='lumirax'));}}}finally{snap.close();}
  for(const[f,h]of Object.entries(before.protectedFiles))assert.equal(sha(readFileSync(f)),h,f);
  const report={record,revision:row.revision,documentSha:sha(row.document),pages:project.pages.length,change:{label:'媒體報導',href:'/news#media-reports'},allPageContentAndAssetsPreserved:true,otherProjectsTablesHistoryAndProtectedFilesPreserved:true,motherEntry:'準備中',permissionDefault:false};writeFileSync(record+'/delivery.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
 }
}finally{db.close();}
