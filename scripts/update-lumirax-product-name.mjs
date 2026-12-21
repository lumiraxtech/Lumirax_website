import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {existsSync,readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {validateProject,walk} from '../src/shared/core.mjs';

const {record}=JSON.parse(readFileSync('maintenance/current-lumirax-product-refresh.json','utf8'));
const before=JSON.parse(readFileSync(record+'/before.json','utf8'));
const oldName='亞太赫茲3D探傷儀',newName='亞太赫茲手持探傷儀';
const sha=x=>createHash('sha256').update(typeof x==='string'||Buffer.isBuffer(x)?x:JSON.stringify(x)).digest('hex');
const original=JSON.parse(before.row.document);
assert.equal(original.id,'lumirax');
assert.equal(original.settings.siteIdentity,'lumirax');
const source=JSON.stringify(original),count=source.split(oldName).length-1;
assert.ok(count>0,'沒有待更新的產品名稱');
const project=JSON.parse(source.replaceAll(oldName,newName));
assert.deepEqual(validateProject(project),[]);
const media=p=>p.pages.flatMap(pg=>{const rows=[];walk(pg.nodes,n=>rows.push({page:pg.id,id:n.id,type:n.type,style:n.style,responsive:n.responsive,motion:n.motion,src:n.props.src,slides:n.props.slides?.map(s=>({image:s.image,href:s.href})),href:n.props.href}));return rows;});
assert.deepEqual(media(project),media(original),'節點、媒體、連結與互動必須保持');
assert.deepEqual(project.settings.companyContact,original.settings.companyContact);
writeFileSync(record+'/proposal.json',JSON.stringify(project,null,2));
const db=new DatabaseSync('.studio-data/studio.sqlite',{readOnly:true});
try{
 if(process.argv.includes('--apply')){
  const base='http://127.0.0.1:5221';
  const session=await(await fetch(base+'/api/session')).json();assert.ok(session.token);
  const headers={'X-Studio-Token':session.token,'X-Studio-Project':'lumirax','Content-Type':'application/json',Origin:base};
  const current=await(await fetch(base+'/api/project/lumirax',{headers})).json();
  assert.equal(current.revision,before.row.revision,'主稿已更新，請保留新內容並重新準備');
  assert.equal(sha(current.project),sha(before.row.document));
  const response=await fetch(base+'/api/project/lumirax',{method:'PUT',headers,body:JSON.stringify({project,expectedRevision:current.revision,label:'統一亞太赫茲手持探傷儀產品名稱'})});
  const result=await response.json();assert.ok(response.ok,JSON.stringify(result));
 }
 const row=db.prepare('SELECT * FROM projects WHERE id=?').get('lumirax');
 if(process.argv.includes('--apply')||process.argv.includes('--verify')){
  const toneUpdate=process.argv.includes('--verify')&&existsSync(record+'/tone-update.json')?JSON.parse(readFileSync(record+'/tone-update.json','utf8')):null;
  const expected=toneUpdate?JSON.parse(readFileSync(record+'/proposal-light.json','utf8')):project;
  assert.equal(row.revision,toneUpdate?.revision??before.row.revision+1);assert.equal(sha(row.document),sha(expected));
  assert.deepEqual(media(expected),media(original));
  const snap=new DatabaseSync(record+'/main-before.sqlite',{readOnly:true});
  try{
   for(const {name,sha:hash} of before.tables){
    const current=db.prepare(`SELECT * FROM "${name}" ORDER BY rowid`).all();
    if(!['projects','revisions','sqlite_sequence','views'].includes(name))assert.equal(sha(current),hash,name);
    if(['projects','revisions'].includes(name)){
     const old=snap.prepare(`SELECT * FROM "${name}" ORDER BY rowid`).all();
     const kept=current.filter(r=>name==='projects'?r.id!=='lumirax':old.some(v=>v.id===r.id));
     assert.equal(sha(kept),sha(old.filter(r=>name!=='projects'||r.id!=='lumirax')),name+' existing rows');
    }
   }
  }finally{snap.close();}
  for(const [file,hash] of Object.entries(before.protectedFiles))assert.equal(sha(readFileSync(file)),hash,file);
  const report={record,revision:row.revision,documentSha:sha(row.document),pages:project.pages.length,replacedStrings:count,lightSlides:toneUpdate?2:0,mediaAndMotionPreserved:true,existingRowsAndProtectedFilesPreserved:true,motherEntry:'準備中',permissionDefault:false};
  writeFileSync(record+'/delivery.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
 }else console.log(JSON.stringify({prepared:true,replacedStrings:count,expectedRevision:before.row.revision,record}));
}finally{db.close();}
