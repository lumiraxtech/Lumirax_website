import assert from 'node:assert/strict';
import {DatabaseSync,backup} from 'node:sqlite';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {installLumiraxContact,LUMIRAX_COMPANY_CONTACT} from '../src/shared/lumirax-contact.mjs';
import {validateProject,walk} from '../src/shared/core.mjs';

const marker='maintenance/current-lumirax-contact.json';
const sha=x=>createHash('sha256').update(typeof x==='string'||Buffer.isBuffer(x)?x:JSON.stringify(x)).digest('hex');
const db=new DatabaseSync('.studio-data/studio.sqlite',{readOnly:true});
try{
 if(!process.argv.includes('--apply')){
  const rec=`maintenance/records/lumirax-contact-${Date.now()}`;mkdirSync(rec,{recursive:true});
  await backup(db,rec+'/main-before.sqlite');
  const row=db.prepare('SELECT * FROM projects WHERE id=?').get('lumirax');assert.ok(row);
  const project=installLumiraxContact(JSON.parse(row.document));assert.deepEqual(validateProject(project),[]);
  const tables=db.prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").all().map(({name})=>({name,sha:sha(db.prepare(`SELECT * FROM "${name}" ORDER BY rowid`).all())}));
  const protectedFiles=Object.keys(JSON.parse(readFileSync('maintenance/records/20261217_素材差異與動態圖600/gemini-preserved.json','utf8')).files);
  protectedFiles.push('D:/Codex_洸研管理系統/work/lumirax-hr-server-deploy/src/platform.js');
  const before={row,tables,protectedFiles:Object.fromEntries(protectedFiles.map(f=>[f,sha(readFileSync(f))]))};
  writeFileSync(rec+'/before.json',JSON.stringify(before,null,2));
  writeFileSync(rec+'/proposal.json',JSON.stringify(project,null,2));
  writeFileSync(marker,JSON.stringify({record:rec,expectedRevision:row.revision},null,2));
  console.log(JSON.stringify({record:rec,expectedRevision:row.revision,contact:LUMIRAX_COMPANY_CONTACT,prepared:true}));
 }else{
  const {record:rec}=JSON.parse(readFileSync(marker,'utf8'));
  const before=JSON.parse(readFileSync(rec+'/before.json','utf8'));
  const project=JSON.parse(readFileSync(rec+'/proposal.json','utf8'));
  const base='http://127.0.0.1:5221';
  const session=await(await fetch(base+'/api/session')).json();assert.ok(session.token);
  const headers={'X-Studio-Token':session.token,'X-Studio-Project':'lumirax','Content-Type':'application/json',Origin:base};
  const latest=await(await fetch(base+'/api/project/lumirax',{headers})).json();
  assert.equal(latest.revision,before.row.revision,'主稿已更新，需重新準備以保留新內容');
  assert.equal(sha(latest.project),sha(before.row.document),'主稿內容已更新');
  const response=await fetch(base+'/api/project/lumirax',{method:'PUT',headers,body:JSON.stringify({project,expectedRevision:before.row.revision,label:'更新公司地址與營業時間'})});
  const result=await response.json();assert.ok(response.ok,JSON.stringify(result));
  const row=db.prepare('SELECT * FROM projects WHERE id=?').get('lumirax');
  assert.equal(row.revision,before.row.revision+1);assert.equal(sha(row.document),sha(project));
  const snap=new DatabaseSync(rec+'/main-before.sqlite',{readOnly:true});
  try{
   for(const table of before.tables){
    const current=db.prepare(`SELECT * FROM "${table.name}" ORDER BY rowid`).all();
    if(!['projects','revisions','sqlite_sequence','views'].includes(table.name))assert.equal(sha(current),table.sha,table.name);
    if(['projects','revisions'].includes(table.name)){
     const old=snap.prepare(`SELECT * FROM "${table.name}" ORDER BY rowid`).all();
     const originalRows=current.filter(r=>table.name==='projects'?r.id!=='lumirax':old.some(v=>v.id===r.id));
     assert.equal(sha(originalRows),sha(old.filter(r=>table.name!=='projects'||r.id!=='lumirax')),table.name+' existing rows');
    }
   }
  }finally{snap.close();}
  for(const [file,hash] of Object.entries(before.protectedFiles))assert.equal(sha(readFileSync(file)),hash,file);
  const fields=[];for(const page of project.pages)walk(page.nodes,n=>{if(n.props.companyContactField)fields.push({page:page.slug,id:n.id,field:n.props.companyContactField,text:n.props.text});});
  assert.equal(fields.length,8);
  const report={record:rec,revision:row.revision,pages:project.pages.length,contact:project.settings.companyContact,fields,otherProjectsAndExistingRevisionsPreserved:true,otherTablesAndProtectedFilesUnchanged:true,motherEntry:'準備中',permissionDefault:false};
  writeFileSync(rec+'/delivery.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
 }
}finally{db.close();}
