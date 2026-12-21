import test from 'node:test';
import assert from 'node:assert/strict';
import {surfaceData} from '../src/shared/surface.mjs';
import {motionFromMaterial} from '../src/shared/motion-material.mjs';
import {createSeed} from '../src/shared/seed.mjs';
import {applyMaterialAt,materialCompatibility} from '../src/shared/canvas-design.mjs';
import {findNode,validateProject,sampleMotion} from '../src/shared/core.mjs';
const pbr={colorMap:'/library/surfaces/Test/Test_Color.jpg',normalMap:'/library/surfaces/Test/Test_NormalGL.jpg',roughnessMap:'/library/surfaces/Test/Test_Roughness.jpg',metalness:1,roughness:1};
test('PBR材質只接受本地圖檔與有界參數，外部或可執行路徑不能進入渲染器',()=>{
 assert.equal(surfaceData({colorMap:'https://evil.test/track.png'}),null);
 assert.equal(surfaceData({colorMap:'/library/../../secret.png'}),null);
 assert.equal(surfaceData({colorMap:'/library/x.svg'}),null);
 const data=surfaceData({...pbr,normalMap:'https://evil.test/x.jpg',roughness:99,normalStrength:-2});
 assert.equal(data.normalMap,'');assert.equal(data.roughness,1);assert.equal(data.normalStrength,0);
});
test('PBR拖放不改其他頁面，與CSS光澤互換時清除舊效果；不相容圖像拒絕套用',()=>{
 const p=createSeed(),pg=p.pages[0],target={id:'pbr-test',name:'材質測試區塊',type:'section',props:{},style:{},children:[]},id=target.id;pg.nodes.push(target);
 const original=structuredClone(p),material={id:'physical',name:'金屬',type:'surface',meta:{pbr}};
 const applied=applyMaterialAt(p,pg.id,material,{nodeId:id}).project;
 assert.deepEqual(p,original);assert.deepEqual(applied.pages.slice(1),p.pages.slice(1));
 assert.equal(findNode(applied,id).props.pbr.normalMap,pbr.normalMap);assert.deepEqual(validateProject(applied),[]);
 assert.equal(materialCompatibility(material,{type:'image'}).allowed,false);
 const reset=applyMaterialAt(applied,pg.id,{type:'surface',meta:{id:'chrome'}},{nodeId:id}).project;
 assert.equal(findNode(reset,id).props.pbr,undefined);assert.equal(findNode(reset,id).props.surface,'chrome');
 assert.throws(()=>applyMaterialAt(p,pg.id,{...material,meta:{pbr:{colorMap:'file:///secret'}}},{nodeId:id}),/不完整/);
 assert.deepEqual(p,original);
});
test('Gemini自訂動態保留所有關鍵點、名稱、觸發和時間，預覽與套用共用相同參數',()=>{
 const asset={name:'精密落位',type:'motion',meta:{motion:{trigger:'entrance',duration:1300,easing:'linear',keyframes:[{offset:0,x:-40,opacity:0},{offset:.45,x:6,scale:1.05},{offset:1,x:0,scale:1,opacity:1}]}}};
 const motion=motionFromMaterial(asset);assert.equal(motion.keyframes.length,3);assert.equal(motion.name,'精密落位');assert.equal(motion.duration,1300);
 assert.equal(sampleMotion(motion,.45).x,6);assert.equal(sampleMotion(motion,.45,true).x,0);
 const p=createSeed(),pg=p.pages[0],id=pg.nodes[0].id;
 assert.deepEqual(findNode(applyMaterialAt(p,pg.id,asset,{nodeId:id}).project,id).motion,motion);
 const invalid=structuredClone(asset);invalid.meta.motion.keyframes[1].offset=0;assert.throws(()=>motionFromMaterial(invalid),/依序/);
 invalid.meta.motion.keyframes[1].offset=.45;invalid.meta.motion.keyframes[1].url=1;assert.throws(()=>motionFromMaterial(invalid),/格式/);
});
