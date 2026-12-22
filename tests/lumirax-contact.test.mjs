import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createLumiraxSite} from '../src/shared/lumirax-site.mjs';
import {installLumiraxContact,updateLumiraxContact,lumiraxPhoneHref,LUMIRAX_COMPANY_CONTACT} from '../src/shared/lumirax-contact.mjs';
import {walk,validateProject} from '../src/shared/core.mjs';

test('公司聯絡資訊統一更新聯絡相關頁面，保留其他節點與既有版面',()=>{
 const before=JSON.parse(readFileSync(new URL('../content/projects/lumirax.json',import.meta.url),'utf8'));
 const project=structuredClone(before),old=new Map();
 for(const page of before.pages)walk(page.nodes,n=>old.set(n.id,n));
 installLumiraxContact(project);
 assert.deepEqual(validateProject(project),[]);
 assert.equal(project.pages.length,before.pages.length);
 const tagged=[];
 for(const page of project.pages)walk(page.nodes,n=>{
  if(n.props.companyContactField)tagged.push({page:page.slug,node:n});
  else if(old.has(n.id)){
   const original=old.get(n.id);
   assert.deepEqual({...n,children:[]},{...original,children:[]});
  }
 });
 assert.equal(tagged.length,6);
 assert.deepEqual([...new Set(tagged.map(n=>n.page))].sort(),['contact','inquiry','partnership']);
 assert.equal(tagged.filter(n=>n.node.props.text.includes(LUMIRAX_COMPANY_CONTACT.address)).length,3);
 const first=JSON.stringify(project);installLumiraxContact(project);assert.equal(JSON.stringify(project),first);
 updateLumiraxContact(project,{businessHours:'周一到周五 09:00~18:00', phone:'02 1234 5678', email:'contact@example.com', taxId:'00000000'});
 assert.equal(project.settings.companyContact.address,LUMIRAX_COMPANY_CONTACT.address);
 assert.equal(project.settings.companyContact.phone,'02 1234 5678');
 assert.equal(project.settings.companyContact.email,'contact@example.com');
 assert.equal(project.settings.companyContact.taxId,'00000000');
 for(const page of project.pages)walk(page.nodes,n=>{if(n.props.companyContactField==='businessHours')assert.equal(n.props.text,'營業時間：周一到周五 09:00~18:00');});
});

test('其他網站拒絕修改；新站藍圖帶入公司提供的聯絡資訊',()=>{
 const other={settings:{},pages:[]},original=JSON.stringify(other);
 assert.throws(()=>installLumiraxContact(other));assert.equal(JSON.stringify(other),original);
 const project=createLumiraxSite();assert.deepEqual(project.settings.companyContact,LUMIRAX_COMPANY_CONTACT);
 assert.throws(()=>updateLumiraxContact(project,{address:42}));
 assert.throws(()=>updateLumiraxContact(project,{businessHours:'x'.repeat(301)}));
 assert.equal(lumiraxPhoneHref(LUMIRAX_COMPANY_CONTACT.phone),'tel:+886222260186');
 assert.equal(lumiraxPhoneHref('02 2226 0186'),'tel:0222260186');
});
