import {useEffect,useRef,useState} from 'react';
export function GeminiPanel({close}:{close:()=>void}){
  const host=useRef<HTMLDivElement>(null),bridge=(window as any).websiteStudioGemini;
  const [error,setError]=useState(''),[status,setStatus]=useState<any>({});
  useEffect(()=>{
    if(!bridge||!host.current)return;
    const bounds=()=>{const r=host.current!.getBoundingClientRect();return{x:r.x,y:r.y,width:r.width,height:r.height};};
    const observer=new ResizeObserver(()=>void bridge.bounds(bounds()).catch(()=>{}));observer.observe(host.current);
    const off=bridge.onStatus(setStatus);
    void bridge.open(bounds()).catch((e:Error)=>setError(e.message));
    return()=>{observer.disconnect();off();void bridge.hide();};
  },[bridge]);
  return <section className="gemini-workspace" aria-label="內建 Gemini">
    <header><strong>Gemini</strong><span>{error||status.message||'在此登入與查看生成進度'}</span><button onClick={close}>返回生成</button></header>
    <div className="gemini-browser-host" ref={host}>{!bridge&&<div className="gemini-desktop-guide"><h2>連接 Gemini</h2><p>請使用本專案的桌面工作台，在系統內登入及接收生成結果。</p><p>目前是瀏覽器工作台；已保留需求與參考檔案，尚未連接 Gemini。</p><button onClick={close}>返回需求編輯</button></div>}</div>
  </section>;
}
