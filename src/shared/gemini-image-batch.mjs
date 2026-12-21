export const batchDraftKind='image-batch';
export function gifScenePrompt(scene){
 const style=scene.style?'視覺風格：'+scene.style+'。保留這個場景指定的藝術方向，不改成另一種風格。':'專業商業攝影，真實實物材質與空間尺度。';
 const motion=scene.motion?'指定動作：'+scene.motion+'。':'';
 return '請實際生成一個可下載的完整 GIF 動態圖片，16:9、約3秒、至少24個不同畫面。不要只提供靜態圖、程式碼、教學、拼貼或影片連結。原創'+scene.industry+'產業橫幅影像素材，無字版。只輸出完整場景影像，不是網頁設計稿，不得有網站截圖、頁首、導覽列、標誌、選單、按鈕或版面框線。獨立場景：'+scene.scene+' '+style+motion+'固定鏡頭，主體運動要連貫可信，構圖保留適量乾淨留白。不能只是照片平移、縮放、旋轉、換色或閃燈；不能讓固定零件憑空漂浮。不要商標、文字、浮水印、抽象線條圓圈占位。請完成一個完整GIF供下載。';
}
export function validateGifScenePlan(plan){
 if(plan?.provider!=='Gemini'||!Array.isArray(plan.scenes)||!plan.scenes.length||plan.scenes.length>600)throw Error('需要 Gemini 原創場景規格，最多600件');
 if(plan.focusIndustry!==undefined&&!['建築','科技','文創','醫療','電競','餐飲'].includes(plan.focusIndustry))throw Error('優先產業不正確');
 if(plan.supplementalScenes!==undefined&&(!Array.isArray(plan.supplementalScenes)||plan.supplementalScenes.length>200))throw Error('補充規格須為陣列，最多200件');
 const ids=new Set(),names=new Set();
 for(const s of [...plan.scenes,...(plan.supplementalScenes||[])]){
  if(!/^[a-z0-9-]{3,90}$/.test(s.id)||ids.has(s.id)||!['建築','科技','文創','醫療','電競','餐飲'].includes(s.industry)||typeof s.name!=='string'||!s.name.trim()||s.name.length>70||typeof s.scene!=='string'||s.scene.length<20||s.scene.length>4000||!/^https:\/\/gemini\.google\.com\/app\/[\w-]+$/.test(s.source))throw Error('場景需有唯一名稱、完整動作及 Gemini 來源');
  ids.add(s.id);
  const name=s.industry+'|'+s.name.trim().normalize('NFKC');
  if(names.has(name))throw Error('同產業場景名稱需唯一，不能重複計數');
  names.add(name);
  for(const key of ['style','motion','difference'])if(s[key]!==undefined&&(typeof s[key]!=='string'||!s[key].trim()||s[key].length>4000))throw Error('場景風格與動作需為完整文字');
 }
 return plan;
}
export function selectGifBatchScenes(plan,entries){
 validateGifScenePlan(plan);
 const specifications=[...plan.scenes,...(plan.supplementalScenes||[])];
 if(!plan.focusIndustry)return specifications;
 const pending=new Set(entries.filter(e=>e.jobId&&!e.received&&!e.deferred).map(e=>e.sceneId));
 // Receive already submitted work first. Retain every entry, including other
 // industries and deferred jobs; only new submissions are scoped.
 const focused=[...(plan.supplementalScenes||[]),...plan.scenes];
 return [...specifications.filter(s=>pending.has(s.id)),...focused.filter(s=>s.industry===plan.focusIndustry&&!pending.has(s.id))];
}
const stoppedPhases=new Set(['limited','login_required','action_required','failed','cancelled','awaiting_result','awaiting_download']);
export function updateGeminiBatchDeferral(entries,sceneId,reason,at=new Date().toISOString()){
 const entry=entries.find(e=>e.sceneId===sceneId);
 if(!entry?.jobId||entry.received)throw Error('只能暫緩或恢復已有任務的待收場景');
 if(reason!==null&&(typeof reason!=='string'||reason.trim().length<4||reason.trim().length>200||typeof at!=='string'||!Number.isFinite(Date.parse(at))))throw Error('請填寫4至200字的暫緩原因');
 return entries.map(e=>{if(e.sceneId!==sceneId)return structuredClone(e);const {deferred,...original}=structuredClone(e);return reason===null?original:{...original,deferred:{reason:reason.trim(),at}};});
}
// Uses the existing native bridge. No credentials, browser identifiers or
// authentication behavior are changed by the queue.
export async function runGeminiImageBatch({scenes,entries,api,bridge,save,shouldRun,onProgress=progress=>{},delay=ms=>new Promise(r=>setTimeout(r,ms))}){
 const state=structuredClone(entries);
 for(const entry of state)if(entry.deferred!==undefined&&(!entry.jobId||entry.received||!entry.deferred||typeof entry.deferred.reason!=='string'||entry.deferred.reason.trim().length<4||entry.deferred.reason.length>200||typeof entry.deferred.at!=='string'||!Number.isFinite(Date.parse(entry.deferred.at))))throw Error('暫緩進度格式不正確，請先核對原任務');
 for(const scene of scenes){
  if(!shouldRun())return state;
  let entry=state.find(e=>e.sceneId===scene.id);
  if(entry?.received||entry?.deferred)continue;
  let status=await bridge.status();
  if(['limited','login_required','action_required'].includes(status.phase)&&!status.jobId)throw Error(status.message||'請先處理 Gemini 額度、登入或驗證狀態');
  if(status.jobId&&status.jobId!==entry?.jobId)throw Error('另有一件 Gemini 需求正在處理，批次已暫停，不會取消該需求。');
  let job=entry?.jobId?await api('/production/jobs/'+entry.jobId):null;
  if(!job){
   job=await api('/production/jobs',{method:'POST',body:JSON.stringify({kind:'animated-image',studioKind:'image',mode:'web',name:scene.industry+'｜'+scene.name+'｜完整動圖',prompt:gifScenePrompt(scene),referenceIds:[]})});
   entry={sceneId:scene.id,jobId:job.id,received:false};state.push(entry);
   await save(state); // Do not send a request which cannot be resumed safely.
  }
  if(!shouldRun())return state;
  if(job.status!=='completed'){
   if(job.status!=='awaiting_web_result')throw Error('這件需求已取消或失敗，請先檢查製作紀錄：'+scene.name);
   if(!status.jobId){await bridge.run(job.id);}
   onProgress({scene,phase:'generating',entries:state});
   const deadline=Date.now()+15*60*1000;
   while(shouldRun()){
    job=await api('/production/jobs/'+entry.jobId);
    if(job.status==='completed')break;
    if(job.status!=='awaiting_web_result')throw Error('需求狀態變更，批次已暫停：'+scene.name);
    status=await bridge.status();
    if(stoppedPhases.has(status.phase))throw Error(status.message||'Gemini 需要檢查，批次已暫停');
    if(Date.now()>deadline)throw Error('本件生成仍未完成，已保留原對話與批次進度。');
    await delay(1500);
   }
  }
  if(!shouldRun())return state;
  if(!job.resultId)throw Error('結果尚未加入素材庫，不能當作已收到。');
  const asset=await api('/materials/'+job.resultId);
  if(asset.type!=='animated-image')throw Error('回傳不是完整動圖，請先檢查；不計入數量。');
  entry.received=true;entry.assetId=asset.id;
  await save(state);onProgress({scene,phase:'received',entries:state});
 }
 return state;
}
