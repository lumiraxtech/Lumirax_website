import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createLumiraxSite} from '../src/shared/lumirax-site.mjs';
import {installLumiraxContact,updateLumiraxContact,LUMIRAX_COMPANY_CONTACT} from '../src/shared/lumirax-contact.mjs';
import {walk,validateProject} from '../src/shared/core.mjs';

test('公司聯絡資訊可統一更新四頁，保留現有節點、媒體與動畫且重複套入不新增副本',()=>{
 const before=JSON.parse(JSON.parse(readFileSync('maintenance/records/20261220_官網逐節點驗收/before.json','utf8')).project.document);
 const project=structuredClone(before),old=new Map();
 for(const page of before.pages)walk(page.nodes,n=>old.set(n.id,n));
 installLumiraxContact(project);
 assert.deepEqual(validateProject(project),[]);
 assert.equal(project.pages.length,before.pages.length);
 const tagged=[];let animations=0;
 for(const page of project.pages)walk(page.nodes,n=>{
  if(n.motion)animations++;
  if(n.props.companyContactField)tagged.push({page:page.slug,node:n});
  else if(old.has(n.id)){
   const original=old.get(n.id);
   assert.deepEqual({...n,children:[]},{...original,children:[]});
  }
 });
 assert.equal(animations,361);assert.equal(tagged.length,8);
 assert.deepEqual([...new Set(tagged.map(n=>n.page))].sort(),['company-profile','contact','inquiry','partnership']);
 assert.equal(tagged.filter(n=>n.node.props.text.includes(LUMIRAX_COMPANY_CONTACT.address)).length,4);
 const first=JSON.stringify(project);installLumiraxContact(project);assert.equal(JSON.stringify(project),first);
 updateLumiraxContact(project,{businessHours:'週一至週五 09:00–18:00'});
 assert.equal(project.settings.companyContact.address,LUMIRAX_COMPANY_CONTACT.address);
 for(const page of project.pages)walk(page.nodes,n=>{if(n.props.companyContactField==='businessHours')assert.equal(n.props.text,'營業時間：週一至週五 09:00–18:00');});
});

test('其他網站拒絕修改；新站藍圖帶入公司提供的聯絡資訊',()=>{
 const other={settings:{},pages:[]},original=JSON.stringify(other);
 assert.throws(()=>installLumiraxContact(other));assert.equal(JSON.stringify(other),original);
 const project=createLumiraxSite();assert.deepEqual(project.settings.companyContact,LUMIRAX_COMPANY_CONTACT);
 assert.throws(()=>updateLumiraxContact(project,{address:42}));
 assert.throws(()=>updateLumiraxContact(project,{businessHours:'x'.repeat(301)}));
});
