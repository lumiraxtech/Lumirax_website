import test from 'node:test';
import assert from 'node:assert/strict';
import {geminiDom} from '../desktop/gemini-dom.mjs';

function element(text='',attrs={},children={}) {
 return {innerText:text,textContent:text,id:attrs.id,disabled:false,clicks:0,
   getAttribute:k=>attrs[k]??null,getClientRects:()=>attrs.hidden?[]:[{}],
   querySelectorAll:selector=>children[selector]||[],click(){this.clicks++;}};
}
function page({buttons=[],images=[],videos=[],menus=[],oldButtons=[],signedIn=true,prompt='生成科技產品圖'}={}) {
 const response=element('已生成',{}, {button:buttons,img:images,video:videos});
 const selectors={'model-response':[element('',{},{button:oldButtons}),response],'user-query':[element(prompt)],button:buttons,'[role="menu"]':menus};
 const doc={querySelectorAll:s=>selectors[s]||[],querySelector:s=>s.startsWith('a[')?signedIn?{}:null:{},getElementById:id=>menus.find(m=>m.id===id)||null};
 return {doc,dom:geminiDom(doc)};
}
const image=()=>({...element(),complete:true,naturalWidth:1920,naturalHeight:1080});

test('Gemini 必須有內建帳號登入；只有舊回覆的下載鈕不能當成新成果',()=>{
 const old=element('下載完整大小的圖片');
 const p=page({signedIn:false,oldButtons:[old]});
 assert.equal(p.dom.snapshot().ready,false);assert.equal(p.dom.snapshot().download,false);
 assert.equal(p.dom.downloadStep().state,'waiting-media');assert.equal(old.clicks,0);
});
test('Gemini 保留直接下載的舊介面，送出描述不同時拒絕接收',()=>{
 const download=element('download\n下載');const p=page({buttons:[download]});
 assert.equal(p.dom.downloadStep({expectedPrompt:'其他需求'}).state,'wrong-prompt');assert.equal(download.clicks,0);
 assert.equal(p.dom.downloadStep({expectedPrompt:'生成 科技產品圖'}).state,'clicked');assert.equal(download.clicks,1);
});
test('Gemini 新介面只在實際媒體就緒後開啟自己的更多選單並下載',()=>{
 const more=element('',{'aria-label':'更多選項','aria-controls':'generated-menu'});
 const download=element('download\n下載');const menu=element('',{id:'generated-menu',hidden:true},{'[role="menuitem"],button':[download]});
 const p=page({buttons:[more],menus:[menu]});
 assert.equal(p.dom.snapshot().download,false);assert.equal(p.dom.downloadStep().state,'waiting-media');assert.equal(more.clicks,0);
 const ready=page({buttons:[more],images:[image()],menus:[menu]});
 assert.equal(ready.dom.snapshot().download,true);
 assert.deepEqual(ready.dom.downloadStep(),{state:'menu-opened',menuId:'generated-menu'});
 assert.equal(more.clicks,1);assert.equal(ready.dom.downloadStep({menuOpened:true,menuId:'generated-menu'}).state,'waiting-menu');
 menu.getClientRects=()=>[{}];download.disabled=true;
 assert.equal(ready.dom.downloadStep({menuOpened:true,menuId:'generated-menu'}).state,'waiting-item');
 download.disabled=false;assert.equal(ready.dom.downloadStep({menuOpened:true,menuId:'generated-menu'}).state,'clicked');assert.equal(download.clicks,1);
});
test('Gemini 常駐導覽選單不阻擋圖片下載，也不會誤點其他選單中的下載',()=>{
 const more=element('更多選項',{'aria-controls':'own'}),wrong=element('下載'),other=element('',{id:'unrelated'},{'[role="menuitem"],button':[wrong]});
 const p=page({buttons:[more],images:[image()],menus:[other]});
 assert.equal(p.dom.downloadStep().state,'menu-opened');assert.equal(more.clicks,1);
 assert.equal(p.dom.downloadStep({menuOpened:true}).state,'waiting-menu');assert.equal(wrong.clicks,0);
 const loaded=Function('document','return ('+geminiDom.toString()+')()')(p.doc);
 assert.equal(loaded.snapshot().ready,true);assert.equal(loaded.downloadStep({menuOpened:true}).state,'waiting-menu');
});
test('Gemini 長描述收合時以完整文字核對，不接受其他需求或選單代碼被更換',()=>{
 const more=element('更多選項',{'aria-controls':'own'}),p=page({buttons:[more],images:[image()],prompt:'生成科技產品圖，完整描述'});
 const query=p.doc.querySelectorAll('user-query')[0];query.innerText='生成科技…';
 assert.equal(p.dom.snapshot().prompt,'生成科技產品圖，完整描述');
 assert.equal(p.dom.downloadStep({expectedPrompt:'生成科技產品圖，完整描述'}).state,'menu-opened');
 assert.equal(p.dom.downloadStep({menuOpened:true,menuId:'different'}).state,'wrong-menu');
 assert.equal(p.dom.downloadStep({expectedPrompt:'另一個網站的內容'}).state,'wrong-prompt');
});
