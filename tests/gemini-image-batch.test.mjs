import test from 'node:test';
import assert from 'node:assert/strict';
import {runGeminiImageBatch,validateGifScenePlan,selectGifBatchScenes,gifScenePrompt,updateGeminiBatchDeferral} from '../src/shared/gemini-image-batch.mjs';
const scenes=[{id:'technology-100',industry:'科技',name:'自動光學裝配',scene:'機械手臂將精密玻璃鏡片裝入金屬鏡筒，夾具平穩移動並釋放鏡片。',source:'https://gemini.google.com/app/original'}];

test('補充場景沿用同一批次且不覆寫原規格，拒絕跨區重複ID名稱、無來源與過量補充',()=>{
 const extra={...scenes[0],id:'technology-extra-001',name:'全新原創主體'},plan={provider:'Gemini',focusIndustry:'科技',scenes:structuredClone(scenes),supplementalScenes:[extra]},before=structuredClone(plan);
 assert.deepEqual(selectGifBatchScenes(plan,[]).map(s=>s.id),[extra.id,scenes[0].id]);assert.deepEqual(plan,before);
 const originalPending=[{sceneId:scenes[0].id,jobId:'original-base-job',received:false}];assert.deepEqual(selectGifBatchScenes(plan,originalPending).map(s=>s.id),[scenes[0].id,extra.id]);
 const pending=[{sceneId:extra.id,jobId:'original-extra-job',received:false}];assert.deepEqual(selectGifBatchScenes(plan,pending).map(s=>s.id),[extra.id,scenes[0].id]);
 for(const supplementalScenes of [[{...extra,id:scenes[0].id}],[{...extra,name:scenes[0].name}],[{...extra,source:''}],{},Array(201).fill(extra)])assert.throws(()=>validateGifScenePlan({...plan,supplementalScenes}));
 assert.throws(()=>validateGifScenePlan({...plan,scenes:Array(601).fill(scenes[0])}),/最多600/);
});

test('優先產業先接收其他既有待收job，只建立科技新需求並完整保留其他產業進度',async()=>{
 const other={...scenes[0],id:'creative-pending',industry:'文創',name:'既有待收'},future={...other,id:'creative-future',name:'其他未送出'},held={...other,id:'creative-held',name:'既有暫緩'};
 const plan={provider:'Gemini',focusIndustry:'科技',scenes:[future,...scenes,other,held]},entries=[{sceneId:other.id,jobId:'old-job',received:false},{sceneId:held.id,jobId:'held-job',received:false,deferred:{reason:'原對話沒有生成結果',at:'2026-12-18T02:00:00.000Z'}}],before=structuredClone(entries),calls=[];
 const selected=selectGifBatchScenes(plan,entries);assert.deepEqual(selected.map(s=>s.id),[other.id,scenes[0].id]);
 let techDone=false;
 const api=async(path,options)=>{calls.push({path,body:options?.body});if(options){assert.match(options.body,/科技｜自動光學裝配/);return{id:'new-tech',status:'awaiting_web_result'};}if(path==='/production/jobs/old-job')return{id:'old-job',status:'completed',resultId:'old-asset'};if(path==='/production/jobs/new-tech')return{id:'new-tech',status:techDone?'completed':'awaiting_web_result',resultId:techDone?'tech-asset':null};return{id:path.split('/').at(-1),type:'animated-image'};};
 const result=await runGeminiImageBatch({scenes:selected,entries,api,bridge:{status:async()=>({phase:'ready'}),run:async id=>{assert.equal(id,'new-tech');techDone=true;}},save:async()=>{},shouldRun:()=>true,delay:async()=>{}});
 assert.deepEqual(entries,before);assert.deepEqual(result[1],before[1]);assert.equal(result[0].jobId,'old-job');assert.equal(result[0].assetId,'old-asset');assert.equal(calls.filter(c=>c.path==='/production/jobs').length,1);assert.equal(result[2].received,true);
 assert.deepEqual(selectGifBatchScenes({...plan,focusIndustry:undefined},entries),plan.scenes);
 assert.throws(()=>selectGifBatchScenes({...plan,focusIndustry:'不存在'},entries),/優先產業/);
});

test('指定的立體場景風格與動作不會被攝影預設覆蓋，同類同名拒絕',()=>{
 const styled={...scenes[0],style:'原創高精度3D CG場景',motion:'裝甲板向外展開並定位，不轉動整個場景。'};
 const prompt=gifScenePrompt(styled);assert.match(prompt,/原創高精度3D CG場景/);assert.match(prompt,/裝甲板向外展開並定位/);assert.doesNotMatch(prompt,/專業商業攝影/);
 assert.match(gifScenePrompt(scenes[0]),/專業商業攝影/);
 assert.throws(()=>validateGifScenePlan({provider:'Gemini',scenes:[styled,{...styled,id:'another-scene'}]}),/名稱需唯一/);
 assert.throws(()=>validateGifScenePlan({provider:'Gemini',scenes:[{...styled,motion:{}}]}),/完整文字/);
});
test('批次收到完整動圖才記為已收到，保存任務後才送出，既有完成不重新生成',async()=>{
 const calls=[],saved=[];let received=false;
 const api=async(path,options)=>{calls.push(path);if(options)return{id:'job',status:'awaiting_web_result'};if(path==='/production/jobs/job')return{id:'job',status:received?'completed':'awaiting_web_result',resultId:received?'asset':null};return{id:'asset',type:'animated-image'};};
 const bridge={status:async()=>({phase:'ready'}),run:async id=>{assert.equal(saved.length,1);calls.push('run:'+id);received=true;}};
 const entries=await runGeminiImageBatch({scenes,entries:[],api,bridge,save:async value=>saved.push(structuredClone(value)),shouldRun:()=>true,delay:async()=>{}});
 assert.deepEqual(entries,[{sceneId:scenes[0].id,jobId:'job',received:true,assetId:'asset'}]);assert.equal(saved.length,2);
 calls.length=0;await runGeminiImageBatch({scenes,entries,api,bridge,save:async()=>assert.fail(),shouldRun:()=>true});assert.deepEqual(calls,[]);
});
test('限額時停在原任務，不送下一件；接續已有對話仍使用同一任務',async()=>{
 let sends=0,saveCount=0;
 const entries=[{sceneId:scenes[0].id,jobId:'original-job',received:false}];
 const api=async(path,options)=>{assert.equal(options,undefined,'不可建立重複任務');return{id:'original-job',status:'awaiting_web_result',webConversation:'https://gemini.google.com/app/original'};};
 const bridge={status:async()=>({phase:sends?'limited':'ready',message:'今日額度已用完'}),run:async id=>{assert.equal(id,'original-job');sends++;}};
 await assert.rejects(()=>runGeminiImageBatch({scenes,entries,api,bridge,save:async()=>saveCount++,shouldRun:()=>true,delay:async()=>{}}),/額度已用完/);
 assert.equal(sends,1);assert.equal(saveCount,0);assert.equal(entries[0].received,false);
});
test('工作區鎖定後不送新需求，另有工作不被取消，存檔失敗不送出',async()=>{
 let sent=0;
 const bridge={status:async()=>({phase:'ready'}),run:async()=>sent++};
 await runGeminiImageBatch({scenes,entries:[],api:async()=>assert.fail(),bridge,save:async()=>assert.fail(),shouldRun:()=>false});
 await assert.rejects(()=>runGeminiImageBatch({scenes,entries:[],api:async()=>assert.fail(),bridge:{...bridge,status:async()=>({jobId:'other',phase:'generating'})},save:async()=>assert.fail(),shouldRun:()=>true}),/另有一件/);
 await assert.rejects(()=>runGeminiImageBatch({scenes,entries:[],api:async()=>({id:'new',status:'awaiting_web_result'}),bridge,save:async()=>{throw Error('存檔衝突');},shouldRun:()=>true}),/存檔衝突/);assert.equal(sent,0);
});
test('靜態回傳不能充當完整動圖，無來源或重複場景規格拒絕',async()=>{
 assert.equal(validateGifScenePlan({provider:'Gemini',scenes}).scenes.length,1);
 assert.throws(()=>validateGifScenePlan({provider:'Gemini',scenes:[...scenes,...scenes]}),/唯一/);
 assert.throws(()=>validateGifScenePlan({provider:'Gemini',scenes:[{...scenes[0],source:''}]}),/來源/);
 await assert.rejects(()=>runGeminiImageBatch({scenes,entries:[{sceneId:scenes[0].id,jobId:'one',received:false}],api:async path=>path.startsWith('/materials/')?{id:'wrong',type:'image'}:{id:'one',status:'completed',resultId:'wrong'},bridge:{status:async()=>({phase:'ready'})},save:async()=>assert.fail(),shouldRun:()=>true}),/不是完整動圖/);
});
test('暫緩保留原任務與待收狀態，接續其他場景；恢復仍接收原job而不重建',async()=>{
 const original=[{sceneId:scenes[0].id,jobId:'original-job',received:false}],future={...scenes[0],id:'creative-future',industry:'文創',name:'原創紙鶴展翼'};
 const held=updateGeminiBatchDeferral(original,scenes[0].id,'原對話只有一般能力回覆');
 assert.deepEqual(original,[{sceneId:scenes[0].id,jobId:'original-job',received:false}]);
 assert.equal(held[0].received,false);assert.equal(held[0].jobId,'original-job');
 let received=false;const calls=[];
 const api=async(path,options)=>{calls.push(path);if(options)return{id:'future-job',status:'awaiting_web_result'};if(path==='/production/jobs/future-job')return{id:'future-job',status:received?'completed':'awaiting_web_result',resultId:received?'future-asset':null};if(path==='/materials/future-asset')return{id:'future-asset',type:'animated-image'};assert.fail('暫緩項目不應查詢或重送：'+path);};
 const result=await runGeminiImageBatch({scenes:[...scenes,future],entries:held,api,bridge:{status:async()=>({phase:'ready'}),run:async id=>{assert.equal(id,'future-job');received=true;}},save:async()=>{},shouldRun:()=>true,delay:async()=>{}});
 assert.deepEqual(result[0],held[0]);assert.equal(result[1].received,true);assert.equal(calls.filter(p=>p==='/production/jobs').length,1);
 const restored=updateGeminiBatchDeferral(held,scenes[0].id,null);assert.deepEqual(restored,original);
 let oldReceived=false,oldSent=0;
 const oldApi=async(path,options)=>{assert.equal(options,undefined,'恢復不能建立新job');return path.startsWith('/materials/')?{id:'original-asset',type:'animated-image'}:{id:'original-job',status:oldReceived?'completed':'awaiting_web_result',resultId:oldReceived?'original-asset':null,webConversation:'https://gemini.google.com/app/original'};};
 const oldResult=await runGeminiImageBatch({scenes,entries:restored,api:oldApi,bridge:{status:async()=>({phase:'ready'}),run:async id=>{assert.equal(id,'original-job');oldSent++;oldReceived=true;}},save:async()=>{},shouldRun:()=>true,delay:async()=>{}});
 assert.equal(oldSent,1);assert.equal(oldResult[0].jobId,'original-job');assert.equal(oldResult[0].assetId,'original-asset');
});
test('暫緩不能略過額度登入驗證屏障，壞進度或已收到項目不可假暫緩',async()=>{
 const held=updateGeminiBatchDeferral([{sceneId:scenes[0].id,jobId:'original-job',received:false}],scenes[0].id,'等待檢查原對話結果');
 const future={...scenes[0],id:'creative-future',name:'未送出場景'};
 for(const phase of ['limited','login_required','action_required'])await assert.rejects(()=>runGeminiImageBatch({scenes:[...scenes,future],entries:held,api:async()=>assert.fail('不可建立新任務'),bridge:{status:async()=>({phase,message:'外部狀態待處理'})},save:async()=>assert.fail(),shouldRun:()=>true}),/外部狀態待處理/);
 assert.throws(()=>updateGeminiBatchDeferral([{...held[0],received:true}],scenes[0].id,'原因必須保留'),/待收場景/);
 assert.throws(()=>updateGeminiBatchDeferral(held,scenes[0].id,'短'),/4至200/);
 await assert.rejects(()=>runGeminiImageBatch({scenes,entries:[{...held[0],deferred:true}],api:async()=>assert.fail(),bridge:{},save:async()=>assert.fail(),shouldRun:()=>true}),/暫緩進度格式/);
});
