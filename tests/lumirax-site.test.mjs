import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {createLumiraxSite,linkLumiraxNavigationCards,industries,technologyGroups,companyGroups,supportItems,policies} from '../src/shared/lumirax-site.mjs';
import {validateProject,validateNavigation,walk} from '../src/shared/core.mjs';
import {openDatabase,seedDatabase,saveProject,getProject} from '../server/db.mjs';
import {createApp} from '../server/app.mjs';
test('洸研官網：需求路由、示範資訊與所有連結可達',()=>{
 const p=createLumiraxSite();assert.deepEqual(validateProject(p),[]);assert.equal(p.pages.length,52);assert.equal(p.settings.navigation.length,8);
 const slugs=new Set(p.pages.map(p=>p.slug));
 const needed=['','products','sub-thz','ndt-platform','industries','technologies','company','news','support','contact','partnership','inquiry',...industries.map(i=>'industry-'+i[0]),...technologyGroups.flatMap(g=>['technology-'+g.slug,...g.items.map(i=>'technology-'+i[0])]),...companyGroups.flatMap(g=>g.items.map(i=>i[0])),...supportItems.map(i=>i[0]),...policies.map(i=>'policy-'+i[0])];
 needed.forEach(s=>assert.ok(slugs.has(s),s));
 const verifyLink=href=>{if(href?.startsWith('/')&&!href.startsWith('/library/'))assert.ok(slugs.has(href.slice(1).split('#')[0]),'missing '+href);};
 for(const item of p.settings.navigation){verifyLink(item.href);for(const group of item.groups||[]){verifyLink(group.href);group.items.forEach(i=>verifyLink(i.href));}}
 for(const pg of p.pages){assert.ok(pg.seo.noindex);let animated=false;walk(pg.nodes,n=>{verifyLink(n.props.href);if(n.motion||['carousel','scroll-product','video'].includes(n.type))animated=true;for(const s of n.props.slides||[])verifyLink(s.href);});assert.ok(animated,pg.slug+' needs motion');}
 for(const slug of ['sub-thz','ndt-platform']){const pg=p.pages.find(p=>p.slug===slug),anchors=[];walk(pg.nodes,n=>{if(n.props.anchor)anchors.push(n.props.anchor);});assert.deepEqual(anchors,['overview','applications','technology','specifications']);}
 assert.match(JSON.stringify(p.pages.find(p=>p.slug==='financial-statements')),/待公司提供|待補/);
 assert.deepEqual(validateNavigation(p.settings.navigation),p.settings.navigation);
 assert.throws(()=>validateNavigation([{label:'產品',href:'/products',groups:[{label:'錯誤分類',items:null}]}]));
 assert.throws(()=>validateNavigation([{label:'錯誤連結',href:'javascript:alert(1)'}]));
 const paths=[...new Set([...JSON.stringify(p).matchAll(/\/library\/[a-zA-Z0-9_./-]+/g)].map(m=>m[0]))];
 for(const path of paths)assert.ok(existsSync('public'+path),'missing local media '+path);
});
test('洸研官網導覽卡使用整區連結，聯絡頁首為純文字',()=>{
 const project=createLumiraxSite();
 const cards=[];
 for(const page of project.pages) walk(page.nodes,node=>{
  if(node.props.layoutRole==='card') cards.push(node);
 });
 assert.ok(cards.length>0);
 for(const card of cards){
  assert.ok(card.props.href.startsWith('/'));
  walk(card.children,node=>assert.notEqual(node.type,'button'));
 }
 assert.deepEqual(linkLumiraxNavigationCards(project),[]);
 const contactIntro=project.pages.find(page=>page.slug==='contact').nodes[0];
 assert.deepEqual(contactIntro.children.map(node=>node.props.layoutRole),['intro-copy']);
});
test('整區連結轉換只移除單一的「深入了解」按鈕，保留原有目標及其他操作',()=>{
 const button=(id,text,href)=>({id,type:'button',props:{text,href,newTab:true},children:[]});
 const makeCard=(id,buttons)=>({
  id,type:'section',props:{layoutRole:'card'},
  children:[{type:'section',props:{layoutRole:'card-copy'},children:buttons}],
 });
 const single=makeCard('single',[button('details','深入了解','/details#section')]);
 const multiple=makeCard('multiple',[button('read','深入了解','/details'),button('ask','聯絡我們','/contact')]);
 const unsafe=makeCard('unsafe',[button('bad','深入了解','javascript:alert(1)')]);
 const project={settings:{siteIdentity:'lumirax'},pages:[{id:'page',nodes:[single,multiple,unsafe]}]};
 assert.deepEqual(linkLumiraxNavigationCards(project),[{pageId:'page',cardId:'single',buttonId:'details',href:'/details#section'}]);
 assert.equal(single.props.newTab,true);
 assert.deepEqual(single.children[0].children,[]);
 assert.equal(multiple.children[0].children.length,2);
 assert.equal(unsafe.children[0].children.length,1);
});
test('洸研官網：獨立專案儲存／歷史／分支／素材範本不觸及原站',async()=>{
 const db=openDatabase(':memory:');seedDatabase(db);const baseline=JSON.stringify(getProject(db));const app=createApp({db,root:process.cwd()});const p=createLumiraxSite();saveProject(db,p,0,'洸研新站');
 const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));const base='http://127.0.0.1:'+server.address().port;const token=(await(await fetch(base+'/api/session')).json()).token;
 const req=async(path,method='GET',body,project='lumirax')=>{const r=await fetch(base+'/api'+path,{method,headers:{'X-Studio-Token':token,'X-Studio-Project':project,'Content-Type':'application/json',Origin:base},...(body?{body:JSON.stringify(body)}:{})});return {status:r.status,body:await r.json()};};
 try{
  assert.equal((await req('/projects')).body.length,2);
  p.tagline='洸研網站測試';assert.equal((await req('/project/lumirax','PUT',{project:p,expectedRevision:1})).body.revision,2);
  assert.equal((await req('/project/lumirax/revisions')).body.length,2);
  const branch=await req('/branches','POST',{name:'洸研版型'});assert.equal((await req('/branches')).body.length,1);assert.equal((await req('/branches','GET',null,'orbita')).body.length,0);
  assert.equal((await req('/branches/'+branch.body.id+'/apply','POST',{expectedRevision:1},'orbita')).status,403);
  const saved=await req('/materials/save-design','POST',{expectedRevision:2,scope:'site',name:'洸研範本'});assert.equal(saved.status,200);assert.equal(saved.body.meta.project.id,'lumirax');
  const restored=await req('/project/lumirax/restore','POST',{revision:1,expectedRevision:2});assert.equal(restored.body.project.tagline,'洸研科技股份有限公司');
  assert.equal(JSON.stringify(getProject(db)),baseline);
 }finally{server.closeAllConnections();await new Promise(r=>server.close(r));db.close();}
});
