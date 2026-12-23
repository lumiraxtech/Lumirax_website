import test from 'node:test';
import assert from 'node:assert/strict';
import {openDatabase,seedDatabase,getProject} from '../server/db.mjs';
import {createApp} from '../server/app.mjs';
import {createSeed} from '../src/shared/seed.mjs';
import {validateProject,findNode} from '../src/shared/core.mjs';
import {materialCompatibility,applyMaterialAt,applyFrames,applyFlowTextSize,alignFree,snapFrame,convertFree} from '../src/shared/canvas-design.mjs';
import {enclosingBounds,nearestSpacing,spacingBetween} from '../src/editor/canvas-distance.mjs';
const image={id:'image-test',name:'原圖',type:'image',path:'/library/original/orbit-grid.svg',meta:{}};
const fixture=()=>{const p=createSeed();p.pages[0].nodes=[{id:'region',name:'自由區',type:'section',props:{layout:'free',designWidth:1200,freeHeight:640},style:{},children:[{id:'title',name:'標題',type:'heading',props:{text:'原始文字',frame:{x:32,y:40,width:300,height:100,rotation:0}},style:{},children:[]},{id:'photo',name:'圖片',type:'image',props:{src:image.path,frame:{x:400,y:160,width:200,height:150,rotation:0}},style:{},children:[]}]}];return p;};
test('拖放依類型區分可用目標，尚未分析模型不能加入空白畫布',()=>{
 const font={type:'font'},hdri={type:'hdri'},model={type:'model',meta:{}};
 assert.equal(materialCompatibility(font,{type:'heading'}).allowed,true);
 assert.equal(materialCompatibility(font,{type:'video'}).allowed,false);
 assert.equal(materialCompatibility(hdri,{type:'product'}).allowed,true);
 assert.equal(materialCompatibility(hdri,{type:'heading'}).allowed,false);
 assert.equal(materialCompatibility(model,null,'canvas').allowed,false);
 assert.equal(materialCompatibility({...model,modelReady:true},null,'canvas').allowed,true);
 assert.equal(materialCompatibility(image,{type:'section',locked:true},'inside').allowed,false);
});
test('自由畫布拖入圖片保留舊內容，使用放置座標且結果通過匯出資料驗證',()=>{
 const p=fixture(),original=structuredClone(p),page=p.pages[0];
 const r=applyMaterialAt(p,page.id,image,{nodeId:'region',zone:'inside',x:112,y:240});
 assert.deepEqual(p,original);assert.deepEqual(r.project.pages.slice(1),p.pages.slice(1));
 const region=findNode(r.project,'region');assert.equal(region.children.length,3);
 assert.equal(region.children[2].props.frame.x,112);assert.equal(region.children[2].props.frame.y,240);
 assert.deepEqual(region.children.slice(0,2),page.nodes[0].children);assert.deepEqual(validateProject(r.project),[]);
});
test('不相容拖放與祖先鎖定不會產生部分寫入或署名變更',()=>{
 const p=fixture(),original=structuredClone(p),page=p.pages[0];
 assert.throws(()=>applyMaterialAt(p,page.id,image,{nodeId:'title'}),/圖片/);assert.deepEqual(p,original);
 page.nodes[0].locked=true;
 assert.throws(()=>applyMaterialAt(p,page.id,image,{nodeId:'photo'}),/鎖定/);
 assert.throws(()=>applyFrames(p,page.id,[{id:'photo',frame:{x:0,y:0,width:100,height:100}}]),/鎖定/);
});
test('移動縮放批次採原位置比對，遇到舊位置或非法尺寸整批不變',()=>{
 const p=fixture(),page=p.pages[0],before=structuredClone(p),frame=findNode(p,'photo').props.frame;
 assert.throws(()=>applyFrames(p,page.id,[{id:'title',frame:{x:0,y:0,width:100,height:100}},{id:'photo',base:{...frame,x:1},frame:{...frame,x:8}}]),/其他操作/);
 assert.deepEqual(p,before);
 assert.throws(()=>applyFrames(p,page.id,[{id:'photo',frame:{...frame,width:-1}}]),/只能/);
 const r=applyFrames(p,page.id,[{id:'photo',base:frame,frame:{...frame,x:440,rotation:12}}]);
 assert.equal(findNode(r,'photo').props.frame.rotation,12);assert.deepEqual(p,before);
});
test('對齊及貼齊保留物件大小，關閉自由布局恢復原本流程樣式',()=>{
 const p=fixture(),pg=p.pages[0];const r=alignFree(p,pg.id,['title','photo'],'left');
 assert.equal(findNode(r,'photo').props.frame.x,32);assert.equal(findNode(r,'photo').props.frame.width,200);
 assert.equal(snapFrame({x:397,y:157,width:80,height:40},[{x:400,y:160,width:200,height:100}]).frame.x,400);
 const flow=convertFree(p,pg.id,'region');assert.equal(findNode(flow,'region').props.layout,undefined);
 assert.deepEqual(findNode(flow,'photo').props.frame,findNode(p,'photo').props.frame);
});
test('流動文字尺寸使用所選斷點，維持其他版型與字級並拒絕過期或鎖定的操作',()=>{
 const p=fixture(),page=p.pages[0],region=page.nodes[0];
 const size={id:'title',breakpoint:'mobile',base:{width:null,minHeight:null},size:{width:160,minHeight:100}};
 assert.throws(()=>applyFlowTextSize(p,page.id,size),/自由排版/);
 delete region.props.layout;
 const original=findNode(p,'title');
 original.style={width:300,fontSize:40};
 const updated=applyFlowTextSize(p,page.id,size);
 const text=findNode(updated,'title');
 assert.deepEqual(text.responsive.mobile,{width:160,minHeight:100});
 assert.deepEqual(text.style,original.style);
 assert.equal(original.responsive,undefined);
 assert.throws(()=>applyFlowTextSize(updated,page.id,size),/其他操作/);
 assert.throws(()=>applyFlowTextSize(p,page.id,{...size,size:{width:0}}),/尺寸不正確/);
 original.style.maxWidth=260;
 original.responsive={mobile:{maxWidth:140}};
 const wider={...size,base:{width:null,maxWidth:140},size:{width:190,maxWidth:190}};
 const resized=findNode(applyFlowTextSize(p,page.id,wider),'title');
 assert.equal(resized.style.maxWidth,260);
 assert.deepEqual(resized.responsive.mobile,{width:190,maxWidth:190});
 assert.throws(()=>applyFlowTextSize(p,page.id,{...wider,base:{width:null,maxWidth:120}}),/其他操作/);
 assert.throws(()=>applyFlowTextSize(p,page.id,{...wider,size:{maxWidth:190}}),/尺寸不正確/);
 region.locked=true;
 assert.throws(()=>applyFlowTextSize(p,page.id,size),/未鎖定/);
});
test('畫布間距以物件邊緣量測並換算成自由排版像素',()=>{
 const a={left:20,right:120,top:20,bottom:90};
 const b={left:160,right:212,top:40,bottom:80};
 assert.deepEqual(spacingBetween(a,b,0.5),[{axis:'x',start:120,end:160,cross:60,fromEdge:60,toEdge:60,pixels:80}]);
 assert.equal(spacingBetween(a,{...b,left:120})[0].pixels,0);
 assert.deepEqual(spacingBetween(a,{...b,left:100}),[]);
 const diagonal=spacingBetween(a,{...b,top:140,bottom:175});
 assert.deepEqual(diagonal.map(line=>[line.axis,line.pixels]),[['x',40],['y',50]]);
 assert.deepEqual([diagonal[0].fromEdge,diagonal[0].toEdge],[90,140]);
});
test('拖曳間距會選取最近的水平與垂直物件，並跳過重疊物件',()=>{
 const bounds=enclosingBounds([{left:0,right:30,top:0,bottom:20},{left:25,right:70,top:15,bottom:40}]);
 assert.deepEqual(bounds,{left:0,right:70,top:0,bottom:40});
 const near={left:84,right:106,top:15,bottom:28};
 const below={left:25,right:55,top:60,bottom:90};
 const diagonal={left:75,right:80,top:55,bottom:65};
 const lines=nearestSpacing(bounds,[{...near,left:95},bounds,diagonal,near,below]);
 assert.deepEqual(lines.map(line=>[line.axis,line.pixels]),[['x',14],['y',20]]);
 assert.deepEqual(nearestSpacing(bounds,[diagonal]).map(line=>line.pixels),[5,15]);
});
test('三種生成草稿獨立保存並受工作階段與版本保護，不改網站專案',async()=>{
 const db=openDatabase(':memory:');seedDatabase(db);const before=getProject(db);
 const server=createApp({db,root:process.cwd()}).listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
 const base='http://127.0.0.1:'+server.address().port;
 try{
 assert.equal((await fetch(base+'/api/creation/drafts/image')).status,401);
 const token=(await(await fetch(base+'/api/session')).json()).token;
 const headers={'Content-Type':'application/json','X-Studio-Token':token};
 for(const kind of ['image','video','model']){
 const draft={prompt:kind+'描述',referenceIds:[],trimEnd:2.4};
 const saved=await fetch(base+'/api/creation/drafts/'+kind,{method:'PUT',headers,body:JSON.stringify({draft,expectedRevision:0})});assert.equal(saved.status,200);
 assert.equal((await fetch(base+'/api/creation/drafts/'+kind,{method:'PUT',headers,body:JSON.stringify({draft,expectedRevision:0})})).status,409);
 assert.deepEqual((await(await fetch(base+'/api/creation/drafts/'+kind,{headers})).json()).draft,draft);
 }
 assert.equal((await fetch(base+'/api/creation/drafts/image',{method:'PUT',headers,body:JSON.stringify({draft:{prompt:'x',referenceIds:Array(13).fill('a')},expectedRevision:1})})).status,400);
 const batch={prompt:'',referenceIds:[],planId:'original-scenes',entries:[{sceneId:'technology-021',jobId:'original-job',received:false}]};
 assert.equal((await fetch(base+'/api/creation/drafts/image-batch',{method:'PUT',headers,body:JSON.stringify({draft:batch,expectedRevision:0})})).status,200);
 assert.equal((await fetch(base+'/api/creation/drafts/image-batch',{method:'PUT',headers,body:JSON.stringify({draft:batch,expectedRevision:0})})).status,409);
 assert.deepEqual((await(await fetch(base+'/api/creation/drafts/image-batch',{headers})).json()).draft,batch);
 assert.equal((await fetch(base+'/api/creation/drafts/image-batch',{method:'PUT',headers,body:JSON.stringify({draft:{...batch,entries:[...batch.entries,...batch.entries]},expectedRevision:1})})).status,400);
 const fullBatch={...batch,entries:Array.from({length:600},(_,i)=>({sceneId:'technology-scene-'+String(i).padStart(3,'0'),jobId:'00000000-0000-4000-8000-'+String(i).padStart(12,'0'),assetId:'11111111-1111-4111-8111-'+String(i).padStart(12,'0'),received:true}))};
 assert.ok(JSON.stringify(fullBatch).length>80000);
 assert.equal((await fetch(base+'/api/creation/drafts/image-batch',{method:'PUT',headers,body:JSON.stringify({draft:fullBatch,expectedRevision:1})})).status,200);
 assert.deepEqual((await(await fetch(base+'/api/creation/drafts/image-batch',{headers})).json()).draft,fullBatch);
 const deferredBatch={...batch,entries:[{...batch.entries[0],deferred:{reason:'原對話一般能力回覆，保留原任務',at:'2026-12-17T15:00:00.000Z'}}]};
 assert.equal((await fetch(base+'/api/creation/drafts/image-batch',{method:'PUT',headers,body:JSON.stringify({draft:deferredBatch,expectedRevision:2})})).status,200);
 assert.deepEqual((await(await fetch(base+'/api/creation/drafts/image-batch',{headers})).json()).draft,deferredBatch);
 assert.equal((await fetch(base+'/api/creation/drafts/image-batch',{method:'PUT',headers,body:JSON.stringify({draft:batch,expectedRevision:2})})).status,409);
 assert.deepEqual((await(await fetch(base+'/api/creation/drafts/image-batch',{headers})).json()).draft,deferredBatch,'衝突不會清除暫緩或重建原任務');
 assert.equal((await fetch(base+'/api/creation/drafts/image',{method:'PUT',headers,body:JSON.stringify({draft:{prompt:'x',referenceIds:[],padding:'x'.repeat(80000)},expectedRevision:1})})).status,400);
 assert.deepEqual((await(await fetch(base+'/api/creation/drafts/image',{headers})).json()).draft,{prompt:'image描述',referenceIds:[],trimEnd:2.4});
 assert.deepEqual(getProject(db),before);
 }finally{await new Promise(r=>server.close(r));db.close();}
});
