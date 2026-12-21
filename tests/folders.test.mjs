import test from 'node:test';
import assert from 'node:assert/strict';
import {openDatabase,seedDatabase,putAsset,queryAssets,getProject} from '../server/db.mjs';
import {materialGroup,materialFolder,materialDynamic,folderCatalog} from '../src/shared/material-folders.mjs';
import {updateMaterial,getMaterial,trashMaterial} from '../server/materials.mjs';
import {flaticonUrl,flaticonEntryUrl,browserBounds,iconDownload,allowedWebNavigation,browserDisplayUrl} from '../desktop/policy.mjs';
import {FLATICON_LOGIN_URL} from '../src/shared/flaticon-browser.mjs';
import {industryTemplates} from '../src/shared/industry-templates.mjs';
import {applySiteTemplate} from '../src/shared/site-templates.mjs';
import {validateProject} from '../src/shared/core.mjs';
import {readFile} from 'node:fs/promises';
import {sanitizeSvg} from '../server/security.mjs';
const asset=(id,type,extra={})=>({id,type,name:'晶圓精密科技',category:'科技',tags:'科技',path:'/library/generated/'+id+'.png',license:'自有素材',source:'Gemini',author:'本案原創',sha256:id,meta:{industry:'科技'},...extra});
test('圖示以完整詞彙和具體用途分類，心臟不因art子字串誤入文創，遊戲設備優先歸電競',()=>{
 for(const[name,folder]of [['heart-pulse','醫療與健康'],['device-gamepad','電競與娛樂'],['salad','餐飲與食物'],['syringe','醫療與健康'],['smartphone','科技與設備'],['shopping-cart','介面與操作']])assert.equal(materialFolder({type:'icon',name,meta:{}}),folder);
});
test('圖片與動圖、影片與影格合併瀏覽，保留原始型別和全部既有資料',()=>{
 const db=openDatabase(':memory:');seedDatabase(db);const project=getProject(db);
 for(const type of ['image','animated-image','video','sequence'])putAsset(db,asset(type,type));
 assert.deepEqual(queryAssets(db,{type:'image',folder:'科技'}).items.map(a=>a.type).sort(),['animated-image','image']);
 assert.deepEqual(queryAssets(db,{type:'video',folder:'科技'}).items.map(a=>a.type).sort(),['sequence','video']);
 assert.equal(queryAssets(db,{type:'image',folder:'科技',dynamics:'dynamic'}).total,1);
 assert.equal(materialGroup('sequence'),'video');assert.deepEqual(getProject(db),project);db.close();
});
test('成品數排除同一檔案重複索引，靜態動態分開統計且空資料夾不冒充已完成',()=>{
 const rows=[asset('a','image'),asset('dup','image',{sha256:'a'}),asset('b','animated-image')];
 const folders=folderCatalog(rows,'image'),tech=folders.find(f=>f.name==='科技');
 assert.equal(tech.count,2);assert.equal(tech.versions,3);assert.equal(tech.unique,2);assert.equal(tech.static,1);assert.equal(tech.dynamic,1);assert.equal(tech.target,150);assert.equal(tech.dynamicTarget,100);
 assert.equal(folders.find(f=>f.name==='醫療').count,0);
 assert.equal(materialDynamic(asset('t','template',{meta:{project:{pages:[{nodes:[{type:'text',children:[]}]}]}}})),false);
});
test('字體中文英文分組，自訂資料夾編輯有歷史紀錄且不改素材檔案',()=>{
 const db=openDatabase(':memory:');seedDatabase(db);putAsset(db,asset('font','font',{name:'Noto Sans TC Variable',category:'可變字型'}));
 assert.equal(materialFolder(getMaterial(db,'font')),'中文');
 updateMaterial(db,'font',{folder:'公司標準字體'});assert.equal(queryAssets(db,{type:'font',folder:'公司標準字體'}).total,1);
 assert.equal(db.prepare('SELECT count(*) n FROM material_asset_history').get().n,1);
 assert.equal(getMaterial(db,'font').path,'/library/generated/font.png');trashMaterial(db,'font');assert.equal(queryAssets(db,{type:'font',folder:'公司標準字體'}).total,0);db.close();
});

test('上傳與生成素材改產業及資料夾後仍屬工作區，可獨立搜尋且不改網站',()=>{
 const db=openDatabase(':memory:');seedDatabase(db);const before=getProject(db);
 putAsset(db,asset('upload','image',{category:'上傳',path:'/library/uploads/own.webp'}));
 putAsset(db,asset('generated','image',{category:'我的生成與編輯',meta:{productionJob:'job-1'}}));
 putAsset(db,asset('stock','image'));
 for(const id of ['upload','generated'])updateMaterial(db,id,{name:'科技 鈦黑 工業電腦 '+id,category:'科技',folder:'科技'});
 const own=queryAssets(db,{mine:'1',folder:'科技',q:'鈦黑'});
 assert.deepEqual(own.items.map(a=>a.id).sort(),['generated','upload']);
 assert.equal(queryAssets(db,{mine:'1',folder:'醫療',q:'鈦黑'}).total,0);
 assert.deepEqual(getProject(db),before);db.close();
});

test('Flaticon 新官方登入來源限精確主機與用戶端，顯示網址不洩漏驗證參數',()=>{
 assert.equal(allowedWebNavigation('https://id.magnific.com/v2/log-in?client_id=flaticon&lang=en'),true);
 assert.equal(allowedWebNavigation('https://id.magnific.com/callback?code=private&state=secret'),true);
 for(const value of ['http://id.magnific.com/','https://id.magnific.com.evil.test/','https://other.magnific.com/','https://user:pass@id.magnific.com/','https://id.magnific.com/?client_id=other','https://id.magnific.com/?client_id=flaticon&client_id=other'])assert.equal(allowedWebNavigation(value),false,value);
 assert.equal(flaticonUrl('https://id.magnific.com/'),null);
 assert.equal(browserDisplayUrl('https://id.magnific.com/callback?code=private&state=secret#access_token=hidden'),'https://id.magnific.com/callback');
 assert.equal(browserDisplayUrl('https://www.flaticon.com/search?word=technology&token=secret'),'https://www.flaticon.com/search?word=technology');
 assert.equal(browserDisplayUrl('https://evil.test/?code=secret'),'');
});

test('官方登入按鈕可直接前往固定入口；登入頁仍不能當作可自動匯入來源',()=>{
 assert.equal(flaticonEntryUrl(FLATICON_LOGIN_URL),FLATICON_LOGIN_URL);
 assert.equal(flaticonEntryUrl('https://www.flaticon.com/'),'https://www.flaticon.com/');
 assert.equal(flaticonUrl(FLATICON_LOGIN_URL),null);
 for(const url of [FLATICON_LOGIN_URL+'&redirect_uri=https://evil.test',FLATICON_LOGIN_URL.replace('flaticon','other'),'https://id.magnific.com/','https://www.flaticon.com:8443/','https://user:pass@www.flaticon.com/'])assert.equal(flaticonEntryUrl(url),null,url);
});
test('內嵌瀏覽器只能開啟指定 HTTPS 來源、邊界限制於工作台、禁止執行檔自動匯入',()=>{
 assert.ok(flaticonUrl('https://www.flaticon.com/free-icon/cpu_780477'));assert.equal(flaticonUrl('https://www.flaticon.com.evil.test/'),null);assert.equal(flaticonUrl('file:///C:/secret'),null);assert.equal(flaticonUrl('https://user:pass@flaticon.com/'),null);
 assert.equal(iconDownload('cpu.svg'),true);assert.equal(iconDownload('cpu.exe'),false);assert.equal(iconDownload('icons.zip'),false);
 assert.equal(allowedWebNavigation('https://accounts.google.com/'),true);assert.equal(allowedWebNavigation('https://google.com.evil.test/'),false);
 assert.equal(allowedWebNavigation('https://drive.google.com/'),false);assert.equal(allowedWebNavigation('https://user:pass@accounts.google.com/'),false);
 assert.deepEqual(browserBounds({x:-3,y:20,width:1000,height:1000},{width:800,height:600}),{x:0,y:20,width:800,height:580});
 assert.throws(()=>browserBounds({x:NaN,y:0,width:1,height:1},{width:1,height:1}));
});
test('六產業各有四頁靜態與動態範本，主視覺與內容結構不同，追加不影響原頁面',async()=>{
 const templates=industryTemplates();assert.equal(templates.length,12);
 const db=openDatabase(':memory:');seedDatabase(db);const original=getProject(db).project;
 const signatures=[];
 for(const template of templates){assert.equal(template.project.pages.length,4);assert.deepEqual(validateProject(template.project),[]);assert.equal(materialDynamic({type:'template',meta:template}),template.dynamic);const applied=applySiteTemplate(original,{...template.project,materialId:template.id});assert.deepEqual(applied.project.pages.slice(0,original.pages.length),original.pages);assert.deepEqual(validateProject(applied.project),[]);assert.ok((await readFile('public'+template.cover)).length>100000);if(!template.dynamic)signatures.push(template.project.pages[0].nodes.map(n=>n.name).join('|'));}
 assert.equal(new Set(signatures).size,6);db.close();
});
test('動態圖示保留安全零件動畫，禁止用動畫改寫網址、事件、過量或超短週期',()=>{
 const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><g><rect x="8" y="8" width="40" height="40"><animate attributeName="opacity" values="1;0.5;1" dur="2s" repeatCount="indefinite"/></rect></g></svg>';
 assert.match(sanitizeSvg(svg),/<animate /);
 assert.throws(()=>sanitizeSvg(svg.replace('attributeName="opacity"','attributeName="href"')),/只能/);
 assert.throws(()=>sanitizeSvg(svg.replace('dur="2s"','dur="0.01s"')),/時間/);
 assert.throws(()=>sanitizeSvg(svg.replace('values="1;0.5;1"','values="javascript:alert(1)"')),/動畫值/);
 assert.throws(()=>sanitizeSvg(svg.replace('dur="2s"','dur="2s" begin="click"')),/時間/);
});
