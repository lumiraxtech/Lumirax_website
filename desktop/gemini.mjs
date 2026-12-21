import {WebContentsView,session,ipcMain} from 'electron';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {mkdirSync}from'node:fs';
import {dirname,extname} from 'node:path';
import {randomUUID} from 'node:crypto';
import {browserBounds} from './policy.mjs';
import {geminiNavigation,geminiPage,sameGeminiConversation,geminiDownload,geminiOutputPath,geminiReferencePath} from './gemini-policy.mjs';
import {geminiDom} from './gemini-dom.mjs';

// The account stays in its own Chromium partition. No cookies or login fields
// cross the renderer bridge. DOM interaction is restricted to the Gemini app.
export function attachGemini({win,url,root,data}){
  const partition=session.fromPartition('persist:website-generation-gemini');
  partition.setPermissionRequestHandler((_,__,reply)=>reply(false));
  const view=new WebContentsView({webPreferences:{session:partition,nodeIntegration:false,contextIsolation:true,sandbox:true,webSecurity:true}});
  let visible=false,bounds=null,active=null,starting=false,epoch=0,timer=null,last={connected:false,phase:'disconnected',message:'尚未連接 Gemini'};
  const emit=(patch={})=>{last={...last,...(['completed','failed','limited','cancelled','login_required'].includes(patch.phase)?{jobId:null}:{}),...patch};if(!win.isDestroyed())win.webContents.send('studio-gemini:status',last);};
  const hide=()=>{if(visible){win.contentView.removeChildView(view);visible=false;}};
  const show=()=>{if(!visible){win.contentView.addChildView(view);visible=true;}if(bounds)view.setBounds(browserBounds(bounds,win.getContentBounds()));};
  const guard=e=>{if(e.sender!==win.webContents||!e.senderFrame?.url.startsWith(url))throw Error('不允許此來源操作 Gemini');};
  const api=async(path,body)=>{const s=await(await fetch(url+'api/session')).json();const r=await fetch(url+'api'+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json','X-Studio-Token':s.token},...(body?{body:JSON.stringify(body)}:{})});const value=await r.json();if(!r.ok)throw Error(value.error||'操作未完成');return value;};
  const stop=()=>{epoch++;clearTimeout(timer);timer=null;active=null;};
  const script=async(code)=>{if(!geminiPage(view.webContents.getURL()))throw Error('請先在工作台中登入 Gemini');return view.webContents.executeJavaScript(code,true);};
  const domCode=`(${geminiDom.toString()})()`;
  const probe=()=>script(domCode+'.snapshot()');
  async function downloadResult(jobId){
    const options={expectedPrompt:active?.brief};
    let opened=false,menuId=null,lastState='waiting-control';
    for(let i=0;i<100;i++){
      if(active?.id!==jobId||!sameGeminiConversation(active.chatUrl,view.webContents.getURL()))throw Error('對話已變更，停止下載以免接收其他結果。');
      const result=await script(domCode+'.downloadStep('+JSON.stringify({...options,menuOpened:opened,menuId})+')');
      lastState=result.state;
      if(result.state==='clicked')return;
      if(result.state==='menu-opened'){opened=true;menuId=result.menuId;}
      if(['wrong-prompt','wrong-menu'].includes(result.state))break;
      await new Promise(resolve=>setTimeout(resolve,200));
    }
    console.warn('[gemini] download not ready:',lastState);
    throw Error('圖片已產生，但下載選單尚未就緒，請在內建 Gemini 確認下載。');
  }
  async function watch(jobId,startCount,deadline){
    if(active?.id!==jobId)return;
    try{
      const p=await probe();
      if(active.chatUrl&&!sameGeminiConversation(active.chatUrl,view.webContents.getURL())){emit({phase:'action_required',message:'Gemini 已切換對話，這件任務停止接收，以免匯入錯誤結果。'});stop();return;}
      if(!active.chatUrl&&p.prompt.replace(/\s+/g,'').includes(active.brief.replace(/\s+/g,''))&&/^\/app\/[\w-]+$/.test(new URL(view.webContents.getURL()).pathname)){
        const conversation=new URL(view.webContents.getURL());
        const saved=await api('/production/jobs/'+jobId+'/web-session',{url:conversation.origin+conversation.pathname});
        if(active?.id!==jobId)return;
        active.chatUrl=saved.webConversation;
      }
      if(/limit resets|達到.*上限|已用完|reached.*limit|quota exceeded|temporarily unavailable/i.test(p.text)){emit({phase:'limited',message:'Gemini 目前額度或服務無法完成這次生成，任務與描述已保留。'});stop();return;}
      if(active.chatUrl&&p.responses>startCount&&!p.busy&&p.download){
        emit({phase:'downloading',message:'正在把生成結果下載至本專案'});
        await downloadResult(jobId);
        if(active?.id===jobId)timer=setTimeout(()=>{if(active?.id===jobId){emit({phase:'awaiting_download',message:'結果已產生；請在內建 Gemini 確認下載。'});}},30000);return;
      }
      if(Date.now()>deadline){emit({phase:'awaiting_result',message:'生成尚未完成，可開啟內建 Gemini 查看；不會自動重複送出。'});return;}
      timer=setTimeout(()=>void watch(jobId,startCount,deadline),1500);
    }catch(error){emit({phase:'action_required',message:error.message});}
  }
  ipcMain.handle('studio-gemini:open',async(e,args)=>{guard(e);bounds=args?.bounds||bounds;show();if(!geminiNavigation(view.webContents.getURL()))await view.webContents.loadURL('https://gemini.google.com/app');const ready=geminiPage(view.webContents.getURL())?(await probe().catch(()=>null))?.ready:false;emit({connected:!!ready,phase:active?'generating':ready?'ready':'login_required',message:active?'正在處理生成需求':ready?'已連接 Gemini，可返回生成畫面。':'在此登入 Gemini；登入完成後可返回生成畫面。'});return last;});
  ipcMain.handle('studio-gemini:bounds',(e,b)=>{guard(e);bounds=b;if(visible)view.setBounds(browserBounds(b,win.getContentBounds()));});
  ipcMain.handle('studio-gemini:hide',e=>{guard(e);hide();});
  ipcMain.handle('studio-gemini:status',e=>{guard(e);return last;});
  ipcMain.handle('studio-gemini:run',async(e,id)=>{
    guard(e);if(active||starting)throw Error('前一件生成尚在處理，請先完成或取消。');starting=true;const attempt=epoch;try{
    const job=await api('/production/jobs/'+encodeURIComponent(id));
    if(job.mode!=='web'||job.status!=='awaiting_web_result')throw Error('這件任務目前不能送往 Gemini');
    if(!geminiPage(view.webContents.getURL())){emit({phase:'login_required',message:'請先在工作台中連接並登入 Gemini'});throw Error(last.message);}
    const available=await probe();if(!available.ready||available.busy)throw Error('請完成 Gemini 登入，並等待目前回覆結束。');
    if(job.webConversation){
      if(!sameGeminiConversation(job.webConversation,job.webConversation))throw Error('這件任務的 Gemini 對話網址不正確');
      await view.webContents.loadURL(job.webConversation);
      if(attempt!==epoch)throw Error('這次接收已停止');
      active={id:job.id,kind:job.kind,name:job.name,brief:job.brief||job.prompt,source:job.webConversation,chatUrl:job.webConversation};
      hide();emit({connected:true,phase:'generating',jobId:job.id,message:'正在接收原 Gemini 對話的結果，不會重新生成。'});
      timer=setTimeout(()=>void watch(job.id,0,Date.now()+600000),1500);return last;
    }
    await view.webContents.loadURL('https://gemini.google.com/app');
    let before;for(let i=0;i<40;i++){before=await probe();if(before.ready)break;await new Promise(resolve=>setTimeout(resolve,500));}if(!before?.ready)throw Error('Gemini 輸入畫面尚未就緒，請查看內建畫面。');
    const references=[];
    for(const id of job.referenceIds){const a=await api('/materials/'+encodeURIComponent(id));if(!['image','animated-image','video'].includes(a.type))throw Error('Gemini 網頁協作參考檔需為圖片或影片；模型請先渲染為參考圖。');const bytes=await readFile(geminiReferencePath(root,a.path));if(bytes.length>20_000_000)throw Error('單一參考檔超過 20 MB，請先縮小檔案。');references.push({name:a.id+extname(a.path),mime:{'.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.gif':'image/gif','.mp4':'video/mp4','.webm':'video/webm'}[extname(a.path).toLowerCase()],base64:bytes.toString('base64')});}
    if(attempt!==epoch)throw Error('這次生成已停止');
    if(references.length){const uploaded=await script(`(()=>{const input=[...document.querySelectorAll('input[type="file"]')].find(e=>!e.disabled&&/image/.test(e.accept));if(!input)return false;const transfer=new DataTransfer();for(const f of ${JSON.stringify(references)}){const bytes=Uint8Array.from(atob(f.base64),c=>c.charCodeAt(0));transfer.items.add(new File([bytes],f.name,{type:f.mime}));}input.files=transfer.files;input.dispatchEvent(new Event('change',{bubbles:true}));return true;})()`);if(!uploaded)throw Error('請先在內建 Gemini 的「上傳」選單開啟參考檔入口，再重試；此次尚未送出。');}
    if(attempt!==epoch)throw Error('這次生成已停止');
    active={id:job.id,kind:job.kind,name:job.name,brief:job.brief||job.prompt,source:view.webContents.getURL()};
    try{
      await script(`(()=>{const e=document.querySelector('[contenteditable="true"][role="textbox"],rich-textarea [contenteditable="true"]');if(!e)throw Error('找不到 Gemini 輸入框');e.focus();document.execCommand('selectAll');document.execCommand('insertText',false,${JSON.stringify(job.brief||job.prompt)});})()`);
      if(references.length){emit({phase:'uploading_references',message:'正在上傳參考檔至 Gemini'});let ready=false;for(let i=0;i<120&&active?.id===job.id;i++){if((await probe()).canSend){ready=true;break;}await new Promise(resolve=>setTimeout(resolve,500));}if(!ready)throw Error('參考檔尚未上傳完成，請在內建畫面確認；此次沒有自動送出。');}
      if(attempt!==epoch)throw Error('這次生成已停止');
      await script(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>/^(傳送訊息|Send message|Send)$/.test(b.getAttribute('aria-label')||''));if(!b||b.disabled)throw Error('Gemini 目前無法送出，請開啟內建畫面確認。');b.click();})()`);
      hide();emit({phase:'generating',jobId:job.id,message:'Gemini 正在生成；完成後會自動加入素材庫。'});timer=setTimeout(()=>void watch(job.id,before.responses,Date.now()+600000),1500);return last;
    }catch(error){stop();emit({phase:'action_required',message:error.message});throw error;}
    }finally{starting=false;}
  });
  ipcMain.handle('studio-gemini:cancel',e=>{guard(e);stop();emit({phase:'cancelled',message:'已停止自動接收，可在 Gemini 中確認是否仍在生成。'});});
  for(const event of ['will-navigate','will-redirect'])view.webContents.on(event,(e,target)=>{if(active&&!geminiPage(target)){stop();emit({phase:'login_required',message:'登入狀態變更，已停止原任務的自動接收。'});}if(!geminiNavigation(target)){e.preventDefault();emit({phase:'action_required',message:'此登入方式需要 Google 支援的瀏覽器或正式服務串接，無法在內建畫面繼續。'});}});
  view.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  view.webContents.on('did-stop-loading',()=>{if(geminiPage(view.webContents.getURL()))void probe().then(p=>{if(!active)emit({connected:p.ready,phase:p.ready?'ready':'login_required',message:p.ready?'已連接 Gemini，可返回生成畫面。':'請在此登入 Gemini，登入完成後返回生成畫面。'});}).catch(()=>{});});
  partition.on('will-download',(event,item,contents)=>{
    if(contents!==view.webContents)return;
    if(!active?.chatUrl||!sameGeminiConversation(view.webContents.getURL(),active.chatUrl)||!geminiDownload(item.getFilename())||item.getTotalBytes()>20_000_000){event.preventDefault();emit({phase:'action_required',message:'請先選取生成任務；只接收該任務 20 MB 內的圖片或影片結果。'});return;}
    const job={...active},name=randomUUID()+extname(item.getFilename()).toLowerCase(),file=geminiOutputPath(root,job.id,name,data);
    mkdirSync(dirname(file),{recursive:true});item.setSavePath(file);
    item.on('updated',()=>{if(item.getReceivedBytes()>20_000_000)item.cancel();});
    item.once('done',async(_,state)=>{if(state!=='completed'){emit({phase:'failed',message:'下載未完成，任務保持待匯入。'});return;}try{
      if(active?.id!==job.id)return;
      const bytes=await readFile(file),mime={'.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.gif':'image/gif','.mp4':'video/mp4','.webm':'video/webm'}[extname(file)];
      if(active?.id!==job.id)return;
      await writeFile(file+'.source.json',JSON.stringify({jobId:job.id,source:new URL(view.webContents.getURL()).origin+new URL(view.webContents.getURL()).pathname,filename:item.getFilename(),downloaded:new Date().toISOString(),status:'downloaded'},null,2));
      const asset=await api('/upload',{name:job.name,license:'自有素材',data:'data:'+mime+';base64,'+bytes.toString('base64')});
      const currentSource=new URL(geminiPage(view.webContents.getURL())?view.webContents.getURL():job.source),source=currentSource.origin+currentSource.pathname;
      await api('/production/jobs/'+job.id+'/result',{assetId:asset.id,source});
      await writeFile(file+'.source.json',JSON.stringify({jobId:job.id,source,assetId:asset.id,filename:item.getFilename(),downloaded:new Date().toISOString()},null,2));
      if(!win.isDestroyed())win.webContents.send('studio-gemini:import',{jobId:job.id,asset});stop();emit({phase:'completed',message:'結果已存到本專案並加入素材庫。'});
    }catch(error){stop();emit({phase:'failed',message:'檔案已保留於專案，匯入未完成：'+error.message});}});
  });
  win.on('closed',()=>{stop();view.webContents.close();});
}
