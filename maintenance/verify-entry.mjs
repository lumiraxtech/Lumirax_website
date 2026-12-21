// Isolated source and visual inspection; no production connection or writes.
import fs from 'node:fs/promises';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createServer} from 'node:http';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const project=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const deploy='D:/Codex_洸研管理系統/work/lumirax-hr-server-deploy';
const out=path.join(project,'maintenance/records/20261215_初始化與母系統入口同步');
const require=createRequire(deploy+'/package.json');
process.env.HR_TRAVEL_READY='1';
const platform=require('./src/platform.js'),permissions=require('./src/permissions.js');
const definition=JSON.parse(await fs.readFile(path.join(project,'integration/module-definition.json'),'utf8'));
assert.deepEqual(JSON.parse(JSON.stringify(platform.definitions.find(m=>m.id===definition.id))),definition);
const oldSource=await fs.readFile(path.join(out,'before/work/lumirax-hr-server-deploy/src/platform.js'),'utf8');
const context={module:{exports:{}},process,require:id=>{assert.equal(id,'./permissions.js');return permissions;}};
vm.runInNewContext(oldSource,context);
const oldPlatform=context.module.exports;
const plain=value=>JSON.parse(JSON.stringify(value));
assert.deepEqual(plain(platform.definitions.filter(m=>m.id!==definition.id)),plain(oldPlatform.definitions));
assert.deepEqual(plain(platform.categories),plain(oldPlatform.categories));
for(const role of ['admin','hr','supervisor','employee']){
 const actor={id:'QA',name:'介面檢查',role,active:true,permissions:permissions.defaults(role)};
 assert.equal(platform.entryAllowed(actor,definition.id),false);
 assert.equal(platform.canEnter({...actor,moduleAccess:{[definition.id]:true}},definition.id),false);
 for(const old of oldPlatform.definitions)assert.equal(platform.entryAllowed(actor,old.id),oldPlatform.entryAllowed(actor,old.id));
}
const puppet=await import(pathToFileURL(createRequire(deploy+'/server/package.json').resolve('puppeteer-core')));
const executablePath='D:/Codex_洸研管理系統/work/maintenance-tools/work/shared-runtime/browser/chrome-headless-shell/win64-155.0.8059.84/chrome-headless-shell-win64/chrome-headless-shell.exe';
const source=await fs.readFile(deploy+'/src/platform-ui.js','utf8');
const heading=source.slice(source.indexOf('function portalVersionDetails('),source.indexOf('function patchPortalVersions('));
const filtering=source.slice(source.indexOf('function filterPortalSystems('),source.indexOf('const portalClientUpdatePanel='));
const portal=source.slice(source.indexOf('function portalUnreadCount('),source.indexOf('const accountsBeforePlatform='));
const helpers=['portalCategories','portalCategoryFor'].map(name=>source.split('\n').find(line=>line.startsWith('function '+name+'('))).join('\n');
const html=`<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>官網管理入口檢查</title><link rel="stylesheet" href="/shell.css"><link rel="stylesheet" href="/platform.css"></head><body class="hr-portal"><main><div id="content"></div></main><script src="/permissions.js"></script><script src="/platform.js"></script><script>
let state={user:{id:'QA',name:'介面檢查',role:'admin',active:true},platform:{canManageModuleStatus:true},notificationInbox:{unread:0}},busy=false,currentView='portal',runtimeModuleId=null,portalSystemCategory='general',portalSystemQuery='';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),name=v=>v,canView=()=>false;
const portalModuleVersions=new Map();function toast(){}function refreshPortalVersions(){}async function call(){throw Error('Read-only inspection');}
${helpers}\n${heading}\n${filtering}\n${portal}
function render(){$('#content').innerHTML=platformPortal();}render();</script></body></html>`;
const assets=new Set(['shell.css','platform.css','permissions.js','platform.js']);
const server=createServer(async(req,res)=>{
 try{
  const name=new URL(req.url,'http://127.0.0.1').pathname.slice(1);
  if(!name){res.setHeader('Content-Type','text/html; charset=utf-8');res.end(html);return;}
  if(!assets.has(name)){res.writeHead(404).end();return;}
  res.setHeader('Content-Type',name.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8');
  res.end(await fs.readFile(deploy+'/src/'+name));
 }catch{res.writeHead(500).end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
let browser;
const errors=[],checks=[];
try{
 browser=await puppet.default.launch({executablePath,headless:true,args:['--no-sandbox'],defaultViewport:{width:1440,height:1000}});
 const page=await browser.newPage(),origin='http://127.0.0.1:'+server.address().port;
 await page.setRequestInterception(true);
 page.on('request',request=>request.url().startsWith(origin+'/')?request.continue():(errors.push('Unexpected external request'),request.abort()));
 page.on('pageerror',error=>errors.push(error.message));
 await page.goto(origin+'/',{waitUntil:'networkidle0'});
 assert.deepEqual(await page.$$eval('.module-card',nodes=>nodes.map(node=>node.dataset.moduleId)),['meeting-reservation','document-archive','website-management']);
 for(const theme of ['light','dark'])for(const [width,columns] of [[1440,3],[880,2],[480,1]]){
  await page.setViewport({width,height:1000});
  await page.evaluate(theme=>{document.documentElement.dataset.theme=theme;},theme);
  const layout=await page.evaluate(()=>{
   const cards=[...document.querySelectorAll('.module-card')],site=cards.find(n=>n.dataset.moduleId==='website-management');
   const boxes=cards.map(n=>n.getBoundingClientRect());
   return {columns:getComputedStyle(document.querySelector('.module-grid')).gridTemplateColumns.split(' ').length,
    overflow:document.documentElement.scrollWidth>innerWidth,
    overlap:boxes.some((a,i)=>boxes.some((b,j)=>i!==j&&Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1)),
    status:site.querySelector('[data-module-display-status]').textContent,disabled:site.querySelector(':scope>button').disabled};
  });
  assert.equal(layout.columns,columns);assert.equal(layout.overflow,false);assert.equal(layout.overlap,false);
  assert.equal(layout.status,'準備中');assert.equal(layout.disabled,true);
  await page.screenshot({path:path.join(out,`general-${theme}-${width}.png`),fullPage:true});
  checks.push({theme,width,...layout});
 }
 assert.deepEqual(errors,[]);
 const report={passed:true,module:definition,unchangedExistingDefinitions:true,unchangedCategories:true,
  defaultAccessClosedForAllRoles:true,explicitGrantCannotEnterPlannedModule:true,
  existingEntryDecisionsPreserved:true,visualChecks:checks,errors,productionConnections:0,
  formalReleasePublished:false};
 await fs.writeFile(path.join(out,'verification.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({passed:true,catalog:platform.definitions.length,visualScenarios:checks.length,productionConnections:0}));
}finally{
 await browser?.close();await new Promise(resolve=>server.close(resolve));
}
