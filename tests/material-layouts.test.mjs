import test from'node:test';import assert from'node:assert/strict';
import{BoxGeometry}from'three';import{withBoxUv}from'../src/shared/uv-projection.mjs';
import{blockFromSpec}from'../src/shared/block-spec.mjs';import{appendIndustryDemo}from'../src/shared/industry-demo.mjs';import{createSeed}from'../src/shared/seed.mjs';import{validateProject}from'../src/shared/core.mjs';
const spec={name:'精密設備橫幅',tree:['section',{}, {padding:'40px',background:'#102635',display:'grid',gridTemplateColumns:'1fr 1fr'},[
 ['heading',{text:'看見細節',level:1},{fontSize:60},[]],['text',{text:'精密量測平台。'},{fontSize:18},[]],['image',{src:'/library/test.png',alt:'測試設備'},{width:'100%'},[]],['button',{text:'探索設備',href:'/equipment'},{},[]]
]]};
test('Gemini區塊只解析固定節點與安全樣式，單根列表與單節點具有相同可編輯結構',()=>{
 const a=blockFromSpec(spec,'test'),b=blockFromSpec({...spec,tree:[spec.tree]},'test');assert.deepEqual(a,b);assert.equal(a.children[0].responsive.mobile.fontSize,38);
 assert.equal(a.responsive.mobile.gridTemplateColumns,'1fr');
 assert.throws(()=>blockFromSpec({...spec,tree:['script',{}, {},[]]}),/不支援/);
 const unsafe=structuredClone(spec);unsafe.tree[3][2][1].src='https://evil.test/track.png';assert.throws(()=>blockFromSpec(unsafe),/本地/);
 unsafe.tree[3][2][1].src='/library/test.png';unsafe.tree[2].background='url(https://evil.test/a)';assert.throws(()=>blockFromSpec(unsafe),/不安全/);
 const interactive=structuredClone(spec);interactive.tree[3][1]=['tabs',{items:[{title:'輸入',body:'檢視來源。'},{title:'驗證',body:'比對欄位與順序。'}]},{},[]];const parsed=blockFromSpec(interactive);assert.equal(parsed.children[1].props.presentation,'content');interactive.tree[3][1][1].items[0].body={html:'invalid'};assert.throws(()=>blockFromSpec(interactive),/內容不正確/);
 const invisible=structuredClone(spec);invisible.tree[3][1][3].push(['text',{text:'未呈現內容'},{},[]]);assert.throws(()=>blockFromSpec(invisible),/未呈現/);
 const fold=structuredClone(spec);fold.tree[3][1]=['accordion',{items:[{title:'異常交接',body:'記錄異常，再交由工程人員確認。'}]},{},[]];assert.equal(blockFromSpec(fold).children[1].props.items.length,1);fold.tree[3][1][0]='tabs';assert.throws(()=>blockFromSpec(fold),/內容不正確/);
});
test('缺少UV的三維模型使用記憶體盒式投影，原始幾何及已有UV模型保持原樣',()=>{
 const original=new BoxGeometry(2,3,4);assert.equal(withBoxUv(original),original);original.deleteAttribute('uv');
 const projected=withBoxUv(original);assert.notEqual(projected,original);assert.equal(original.getAttribute('uv'),undefined);assert.equal(projected.getAttribute('uv').count,projected.getAttribute('position').count);
 assert.ok([...projected.getAttribute('uv').array].every(n=>Number.isFinite(n)&&n>=0&&n<=1));assert.equal(original.index.count,projected.getAttribute('position').count);
 original.dispose();projected.dispose();
});
test('追加素材示範完整保留原網站頁面與資料集合；重複執行不覆寫已編輯示範',()=>{
 const p=createSeed(),before=structuredClone(p),pbr={colorMap:'/library/material.jpg'};
 const assets=[{id:'gemini-industry-wafer-inspection',path:'/library/photo.png',name:'晶圓',meta:{}},{id:'ambientcg-Metal064',name:'金屬',type:'surface',meta:{pbr,folder:'金屬與工程'}},...['石材與建築','織物與皮革'].map(folder=>({name:folder,type:'surface',meta:{folder,pbr}})),...['棚拍與室內','城市與建築','自然與戶外'].map(folder=>({type:'hdri',path:'/library/light.hdr',meta:{folder}})),...['wafer-scan','overhead-transport'].map(id=>({id:'gemini-video-'+id,name:id,path:'/library/'+id+'.mp4',meta:{}}))];
 const result=appendIndustryDemo(p,assets);assert.equal(result.added,true);assert.deepEqual(p,before);assert.deepEqual(result.project.pages.slice(0,p.pages.length),p.pages);assert.deepEqual(result.project.collections,p.collections);assert.deepEqual(validateProject(result.project),[]);
 result.project.pages.at(-1).name='使用者修改名稱';const repeated=appendIndustryDemo(result.project,assets);assert.equal(repeated.added,false);assert.deepEqual(repeated.project,result.project);
});
