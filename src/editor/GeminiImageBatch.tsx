import {useEffect,useRef,useState} from 'react';
import {batchDraftKind,validateGifScenePlan,selectGifBatchScenes,runGeminiImageBatch,updateGeminiBatchDeferral} from '../shared/gemini-image-batch.mjs';
import {validGif600DeliveryStatus} from '../shared/gif600-delivery-status.mjs';
import type {Api} from './ProductionStudio';
export function GeminiImageBatch({api,sessionActive,onRunning}:{api:Api;sessionActive:boolean;onRunning:(running:boolean)=>void}){
 const bridge=(window as any).websiteStudioGemini;
 const [open,setOpen]=useState(false),[plan,setPlan]=useState<any>(null),[entries,setEntries]=useState<any[]>([]),[running,setRunning]=useState(false),[message,setMessage]=useState(''),[loaded,setLoaded]=useState(false);
 const [delivery,setDelivery]=useState<any>(null);
 const [changing,setChanging]=useState(false),[deferScene,setDeferScene]=useState(''),[deferReason,setDeferReason]=useState('');
 const version=useRef(0),go=useRef(false),allowed=useRef(sessionActive),worker=useRef(false);
 allowed.current=sessionActive;
 useEffect(()=>{if(!sessionActive){go.current=false;setRunning(false);onRunning(false);setOpen(false);setEntries([]);setLoaded(false);setDeferScene('');setDeferReason('');}},[sessionActive]);
 useEffect(()=>{
  if(!open||!sessionActive){setDelivery(null);return;}
  let active=true;
  const read=async()=>{try{const r=await fetch('/library/quality-gif600-status.json',{cache:'no-store'});if(!r.ok)throw Error();const value=await r.json();if(active)setDelivery(validGif600DeliveryStatus(value)?value:null);}catch{if(active)setDelivery(null);}};
  void read();const timer=window.setInterval(()=>void read(),15000);
  return()=>{active=false;window.clearInterval(timer);};
 },[open,sessionActive]);
 async function load(){
  const r=await fetch('/library/gif600-scenes.json',{cache:'no-store'});if(!r.ok)throw Error('無法載入原創場景規格');
  const next=validateGifScenePlan(await r.json()),stored=await api('/creation/drafts/'+batchDraftKind);
  if(stored.draft?.planId&&stored.draft.planId!==next.id)throw Error('批次規格已變更，請先核對原進度；不會重複生成。');
  version.current=stored.revision;setPlan(next);setEntries(stored.draft?.entries||next.existing||[]);setLoaded(true);return {plan:next,entries:stored.draft?.entries||next.existing||[]};
 }
 async function start(){
  if(worker.current||!bridge||!allowed.current)return;
  worker.current=true;go.current=true;setRunning(true);onRunning(true);setMessage('正在準備下一件需求');
  try{
   const next=await load();
   const result=await runGeminiImageBatch({scenes:selectGifBatchScenes(next.plan,next.entries),entries:next.entries,api,bridge,shouldRun:()=>go.current&&allowed.current,
    save:async(value:any[])=>{const saved=await api('/creation/drafts/'+batchDraftKind,{method:'PUT',body:JSON.stringify({expectedRevision:version.current,draft:{prompt:'',referenceIds:[],planId:next.plan.id,entries:value}})});version.current=saved.revision;if(allowed.current)setEntries([...value]);},
    onProgress:(p:any)=>{if(allowed.current)setMessage(p.phase==='received'?'已收到，保留待驗收：'+p.scene.name:'正在生成：'+p.scene.industry+' · '+p.scene.name);}});
   if(go.current&&allowed.current)setMessage(next.plan.focusIndustry?next.plan.focusIndustry+'本輪規格已收到，仍須逐件驗收；其他產業進度保留，未新增送出。':result.some((e:any)=>e.deferred)?'目前可處理項目已收到；仍有'+result.filter((e:any)=>e.deferred).length+'件暫緩，尚未全部完成。':'目前規格均已收到，仍需逐件檢查差異與品質。');
   else if(allowed.current)setMessage('已暫停；本件若仍在生成會保留原對話，接續時不會重複送出。');
  }catch(e){if(allowed.current)setMessage((e as Error).message);}
  finally{go.current=false;worker.current=false;setRunning(false);onRunning(false);}
 }
 async function changeDeferral(sceneId:string,reason:string|null){
  if(worker.current||!bridge||!allowed.current)return;
  worker.current=true;setChanging(true);onRunning(true);
  try{
   const status=await bridge.status();
   if(status.jobId||reason!==null&&!['ready','cancelled','failed'].includes(status.phase))throw Error('請先暫停批次並停止接收；額度、登入或驗證限制須先處理。');
   const next=await load(),value=updateGeminiBatchDeferral(next.entries,sceneId,reason);
   if(!allowed.current)return;
   const saved=await api('/creation/drafts/'+batchDraftKind,{method:'PUT',body:JSON.stringify({expectedRevision:version.current,draft:{prompt:'',referenceIds:[],planId:next.plan.id,entries:value}})});
   version.current=saved.revision;
   if(allowed.current){setEntries(value);setDeferReason('');setMessage(reason===null?'已恢復到原佇列，接續時沿用原任務與對話。':'本件已暫緩，原任務與對話保留；按開始／接續生成可處理其他場景。');}
  }catch(e){if(allowed.current)setMessage((e as Error).message);}
  finally{worker.current=false;setChanging(false);if(allowed.current)onRunning(false);}
 }
 useEffect(()=>()=>{go.current=false;},[]);
 const pending=entries.filter(e=>!e.received&&e.jobId&&!e.deferred),deferred=entries.filter(e=>e.deferred);
 const selectedPending=pending.find(e=>e.sceneId===deferScene)||pending[0];
 const sceneName=(id:string)=>{const scene=[...(plan?.scenes||[]),...(plan?.supplementalScenes||[])].find((s:any)=>s.id===id);return scene?scene.industry+' · '+scene.name:id;};
 return <section className="gemini-batch">
  <button aria-expanded={open} onClick={()=>{setOpen(v=>!v);if(!loaded)void load().catch(e=>setMessage(e.message));}}>六產業動圖擴充{running?' · 生成中':''}</button>
  {open&&<div>
   <p>目標：每個產業100種完整動圖。收到後仍須驗收，相近款與不合格結果不計入。</p>
   {plan?.focusIndustry&&<p>本輪優先：{plan.focusIndustry} · 目標100件合格動圖。其他產業原任務與素材保留。</p>}
   <p aria-label="已核對入庫進度">{delivery?<>已核對並入庫 {delivery.total}／600 件：{['科技','建築','文創','醫療','電競','餐飲'].map(i=>i+' '+delivery.counts[i]+'／100').join(' · ')}。<small>更新 {new Date(delivery.checked).toLocaleTimeString('zh-TW',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Taipei'})}</small></>:<>已核對入庫數量尚未載入；不以收到數量代替。</>}</p>
   <div className="gemini-batch-counts">{['科技','建築','文創','醫療','電競','餐飲'].map(industry=>{const scenes=[...(plan?.scenes||[]),...(plan?.supplementalScenes||[])].filter((s:any)=>s.industry===industry);return <span key={industry}>{industry} · 已收到 {scenes.filter((s:any)=>entries.some(e=>e.sceneId===s.id&&e.received)).length}／規格 {scenes.length}</span>;})}</div>
   <p>已收到 {entries.filter(e=>e.received).length} 件 · 原規格 {plan?.scenes?.length||0} 件{plan?.supplementalScenes?.length>0?'＋補充 '+plan.supplementalScenes.length+' 件':''}。規格不是成品；每件來源與結果分別保留。</p>
   <div className="gemini-batch-actions"><button disabled={!bridge||running||changing||!sessionActive} onClick={()=>void start()}>開始／接續生成</button><button disabled={!running} onClick={()=>{go.current=false;setMessage('本件完成後暫停，不再送出下一件。');}}>本件後暫停</button></div>
   <details className="gemini-batch-deferred"><summary>單件暫緩與恢復 · {deferred.length} 件暫緩</summary>
    <p>一般能力回覆沒有成品時，可先暫緩本件。原任務與對話保留，不計入收到或完成數；恢復後沿用原對話接收。</p>
    {pending.length>0&&<div className="gemini-batch-defer-form">
     <label>待收場景<select aria-label="暫緩場景" value={selectedPending?.sceneId||''} disabled={running||changing} onChange={e=>setDeferScene(e.target.value)}>{pending.map(e=><option key={e.sceneId} value={e.sceneId}>{sceneName(e.sceneId)}</option>)}</select></label>
     <label>暫緩原因<input aria-label="暫緩原因" value={deferReason} maxLength={200} disabled={running||changing} onChange={e=>setDeferReason(e.target.value)}/></label>
     <button disabled={!bridge||running||changing||!sessionActive||deferReason.trim().length<4} onClick={()=>void changeDeferral(selectedPending.sceneId,deferReason)}>暫緩本件</button>
    </div>}
    {deferred.map(e=><div className="gemini-batch-deferred-item" key={e.sceneId}><span>{sceneName(e.sceneId)}<small>{e.deferred.reason}</small></span><button disabled={!bridge||running||changing||!sessionActive} onClick={()=>void changeDeferral(e.sceneId,null)} aria-label={'恢復 '+sceneName(e.sceneId)}>恢復到佇列</button></div>)}
   </details>
   {!bridge&&<p>請使用已連接 Gemini 的桌面工作台。</p>}
   <p role="status">{message}</p><small>切換到網頁設計可繼續目前批次；工作區鎖定、頁面關閉、額度限制或驗證會暫停，進度留在本專案。</small>
  </div>}
 </section>;
}
