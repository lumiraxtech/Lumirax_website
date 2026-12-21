import { useCallback, useEffect, useRef, useState } from "react";
import type { Project } from "../shared/types";
import { clone } from "../shared/core.mjs";
import {mergeDocuments} from '../shared/design.mjs';
export function useStudio() {
  const projectId=useRef(new URLSearchParams(location.search).get('project')||'orbita').current;
  const [project, setProject] = useState<Project | null>(null),
    [revision, setRevision] = useState(0),
    [status, setStatus] = useState("載入工作區…"),
    [error, setError] = useState(""),
    [locked, setLocked] = useState(false),
    [dirty, setDirty] = useState(false),
    [historyTick, setHistoryTick] = useState(0),[presenceLabel,setPresenceLabel]=useState('');
  const token = useRef(""),
    doc = useRef<Project | null>(null),
    rev = useRef(0),
    past = useRef<Project[]>([]),
    future = useRef<Project[]>([]),
    version = useRef(0),
    savedVersion = useRef(0),
    saving = useRef<Promise<void> | null>(null),
    timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined),
    lastActivity = useRef(Date.now());
  const api = useCallback(async (path: string, options: RequestInit = {}) => {
    const r = await fetch("/api" + path, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        "X-Studio-Token": token.current,
        "X-Studio-Project":projectId,
        ...options.headers,
      },
    });
    if (r.status === 401) {
      setLocked(true);
      throw new Error("工作區已鎖定，請先保留草稿後重新載入");
    }
    const data = await r.json();
    if (!r.ok) {
      const e = new Error(data.error || "操作未完成") as Error & {
        status: number;
      };
      e.status = r.status;
      throw e;
    }
    return data;
  }, [projectId]);
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const s = await fetch("/api/session").then((r) => r.json());
        token.current = s.token;
        const r = await api('/project/'+encodeURIComponent(projectId));
        if (active) {
          doc.current = r.project;
          rev.current = r.revision;
          setProject(r.project);
          setRevision(r.revision);
          setStatus("所有變更已儲存");
        }
      } catch (e) {
        if (active) setError((e as Error).message);
      }
    })();
    return () => {
      active = false;
    };
  }, []);
  const save = useCallback(async (): Promise<void> => {
    if (timer.current) clearTimeout(timer.current);
    if (saving.current) {
      await saving.current;
      if (version.current !== savedVersion.current) return save();
      return;
    }
    if (!doc.current || version.current === savedVersion.current) return;
    const snapshot = clone(doc.current),
      v = version.current;
    setStatus("正在儲存…");
    saving.current = (async () => {
      try {
        let result;try{result = await api("/project/" + snapshot.id, {
          method: "PUT",
          body: JSON.stringify({
            project: snapshot,
            expectedRevision: rev.current,
            label: "設計草稿",
          }),
        });}catch(e){if((e as any).status!==409)throw e;result=await api('/project/'+snapshot.id+'/merge',{method:'POST',body:JSON.stringify({project:snapshot,baseRevision:rev.current})});if(result.project){const merged=version.current===v?{project:result.project,conflicts:[]}:mergeDocuments(snapshot,doc.current,result.project);if(merged.conflicts.length)throw new Error('背景合併發生同欄位衝突，請先下載目前草稿');doc.current=merged.project;setProject(merged.project);}}
        rev.current = result.revision;
        setRevision(result.revision);
        savedVersion.current = v;
        setDirty(version.current !== v);
        setStatus(version.current===v?"所有變更已儲存":"正在儲存最新變更…");
        setError("");
      } catch (e) {
        setStatus("儲存尚未完成");
        setError((e as Error).message);
        throw e;
      }
    })();
    try {
      await saving.current;
    } finally {
      saving.current = null;
    }
    if (version.current !== savedVersion.current) await save();
  }, [api]);
  const apply = useCallback(
    (next: Project, record = true) => {
      if (record && doc.current) {
        past.current.push(clone(doc.current));
        if (past.current.length > 80) past.current.shift();
        future.current = [];
      }
      doc.current = next;
      version.current++;
      setDirty(true);
      setProject(next);
      setHistoryTick((t) => t + 1);
      setStatus("有未儲存變更");
      clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        save().catch(() => {});
      }, 1200);
    },
    [save],
  );
  const change = useCallback(
    (fn: (draft: Project) => void) => {
      if (!doc.current || locked) return;
      lastActivity.current = Date.now();
      const next = clone(doc.current);
      fn(next);
      apply(next);
    },
    [apply, locked],
  );
  const undo = useCallback(() => {
    if (!past.current.length || !doc.current) return;
    future.current.push(clone(doc.current));
    apply(past.current.pop()!, false);
  }, [apply]);
  const redo = useCallback(() => {
    if (!future.current.length || !doc.current) return;
    past.current.push(clone(doc.current));
    apply(future.current.pop()!, false);
  }, [apply]);
  const restore = async (revision: number) => {
    await save();
    const result = await api('/project/'+projectId+'/restore', {
      method: "POST",
      body: JSON.stringify({ revision, expectedRevision: rev.current }),
    });
    past.current = [];
    future.current = [];
    rev.current = result.revision;
    doc.current = result.project;
    setRevision(result.revision);
    setProject(result.project);
    version.current++;
    savedVersion.current = version.current;
    setDirty(false);
    setHistoryTick((t) => t + 1);
  };
  useEffect(()=>{
    const flush=()=>{if(document.visibilityState==='hidden'&&version.current!==savedVersion.current)void save().catch(()=>{});};
    document.addEventListener('visibilitychange',flush);
    return()=>document.removeEventListener('visibilitychange',flush);
  },[save]);
  useEffect(() => {
    const activity = () => {
      lastActivity.current = Date.now();
    };
    for (const event of ["pointerdown", "keydown", "wheel","studio-activity"])
      addEventListener(event, activity, { passive: true });
    const interval = setInterval(() => {
      if (Date.now() - lastActivity.current > 480000) {
        setLocked(true);
        token.current = "";
      }
    }, 10000);
    const unload = (e: BeforeUnloadEvent) => {
      if (version.current !== savedVersion.current) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    addEventListener("beforeunload", unload);
    return () => {
      for (const event of ["pointerdown", "keydown", "wheel","studio-activity"])
        removeEventListener(event, activity);
      clearInterval(interval);
      removeEventListener("beforeunload", unload);
      clearTimeout(timer.current);
    };
  }, []);
  const getDownload = async (path: string) => {
    const r = await fetch("/api" + path, {
      headers: { "X-Studio-Token": token.current },
    });
    if (!r.ok) {
      const data = await r.json();
      throw new Error(data.error);
    }
    return r.blob();
  };
  const adopt=(result:any)=>{doc.current=result.project;rev.current=result.revision;setRevision(result.revision);setProject(result.project);version.current++;savedVersion.current=version.current;setDirty(false);setStatus('所有變更已儲存');past.current=[];future.current=[];setHistoryTick(v=>v+1);};
  const actor=useRef('設計視窗 '+crypto.randomUUID().slice(0,4));
  const presence=(nodeId:string)=>api('/collaboration/presence',{method:'POST',body:JSON.stringify({actor:actor.current,nodeId,projectId})}).catch(()=>{});
  useEffect(()=>{if(!project?.id||locked)return;const controller=new AbortController();(async()=>{try{const response=await fetch('/api/collaboration/events',{headers:{'X-Studio-Token':token.current},signal:controller.signal});if(!response.ok||!response.body)return;const reader=response.body.getReader(),decoder=new TextDecoder();let buffer='';while(!controller.signal.aborted){const {value,done}=await reader.read();if(done)break;buffer+=decoder.decode(value,{stream:true});let index;while((index=buffer.indexOf('\n\n'))>=0){const chunk=buffer.slice(0,index);buffer=buffer.slice(index+2);if(!chunk.startsWith('data: '))continue;const event=JSON.parse(chunk.slice(6));if(event.type==='presence'&&(event.projectId||'orbita')===projectId&&event.actor!==actor.current)setPresenceLabel(event.actor+' 正在設計');if(event.type==='revision'&&(event.projectId||'orbita')===projectId&&event.revision>rev.current&&!saving.current){const at=version.current;if(at===savedVersion.current){const latest=await api('/project/'+projectId);if(version.current===at)adopt(latest);}else setStatus('其他視窗已更新，儲存時將合併');}}}}catch(e){if(!controller.signal.aborted)setPresenceLabel('協作連線中斷，可繼續儲存');}})();return()=>controller.abort();},[project?.id,locked]);
  return {
    project,
    revision,
    status,
    error,
    setError,
    dirty,
    locked,
    change,
    save,
    undo,
    redo,
    canUndo: past.current.length > 0,
    canRedo: future.current.length > 0,
    api,
    restore,
    historyTick,
    getDownload,
    adopt,presence,presenceLabel,
  };
}
