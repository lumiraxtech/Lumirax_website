import { useEffect, useState } from "react";
import { Site } from "../site/Site";
import { createSeed, blockTemplates } from "../shared/seed.mjs";
import { uid } from "../shared/core.mjs";
import {motionFromMaterial} from '../shared/motion-material.mjs';
import {materialDynamic} from '../shared/material-folders.mjs';
import "./material-preview.css";
export function MaterialPreview() {
  const [state, set] = useState<any>(null),
    [pageId, setPage] = useState(""),
    [localProgress, setProgress] = useState(0.5),
    [playing, setPlaying] = useState(false),[loadError,setLoadError]=useState('');
  const standalone = window.parent === window;
  useEffect(()=>{
    const id=new URLSearchParams(location.search).get('asset');if(!standalone||opener||!id||!/^[a-zA-Z0-9_-]{1,200}$/.test(id))return;
    let active=true;
    void(async()=>{const session=await(await fetch('/api/session')).json();const response=await fetch('/api/materials/'+encodeURIComponent(id),{headers:{'X-Studio-Token':session.token}});const asset=await response.json();if(!response.ok)throw Error(asset.error||'找不到素材');if(active)set({asset,progress:1,playing:false,sample:'讓文字清楚呈現。'});})().catch(error=>{if(active)setLoadError(error.message);});
    return()=>{active=false;};
  },[]);
  useEffect(()=>{if(state?.asset){setProgress(['block','template'].includes(state.asset.type)?1:.5);setPlaying(false);}},[state?.asset?.id]);
  useEffect(() => {
    if (!playing||['icon','image','animated-image'].includes(state?.asset?.type)) return;
    let raf = 0,
      start = performance.now();
    const tick = (t: number) => {
      setProgress(((t - start) % 4000) / 4000);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing,state?.asset?.type]);
  useEffect(() => {
    const escape=(e:KeyboardEvent)=>{if(e.key==='Escape'&&window.parent!==window)parent.postMessage({source:'material-preview',type:'close'},location.origin);};
    addEventListener('keydown',escape);
    return()=>removeEventListener('keydown',escape);
  },[]);
  useEffect(() => {
    const listener = (e: MessageEvent) => {
      if (
        e.source !== (opener || parent) ||
        e.origin !== location.origin ||
        e.data?.source !== "material-library"
      )
        return;
      set(e.data);
      setPage(e.data.pageId || "");
    };
    addEventListener("message", listener);
    (opener || parent).postMessage(
      { source: "material-preview", type: "ready" },
      location.origin,
    );
    return () => removeEventListener("message", listener);
  }, []);
  if(loadError)return <p role="alert" style={{padding:30}}>{loadError}</p>;
  if (!state) return <p style={{ padding: 30 }}>正在準備完整預覽…</p>;
  const a = state.asset;
  const timeline=['sequence','motion'].includes(a.type)||(['block','template'].includes(a.type)&&materialDynamic(a));
  const animatedPicture=['icon','image','animated-image'].includes(a.type)&&a.meta.dynamic&&a.meta.staticPoster;
  let project =
    a.type === "template" ? structuredClone(a.meta.project) : createSeed();
  project.id = "material-preview";
  let nodeIndex = 0;
  const node = (type: string, props: any, style: any = {}) => ({
    id: "preview-node-" + nodeIndex++,
    name: a.name,
    type,
    props,
    style,
    children: [],
  });
  if (a.type !== "template") {
    if (a.type === "block" && a.meta.collections) {
      project.collections = a.meta.collections;
      project.settings.fontCss = a.meta.fontCss || [];
    }
    let n: any = node(
      "image",
      { src: animatedPicture&&!(standalone?playing:state.playing??state.progress===null)?a.meta.staticPoster:a.path, alt: a.name,staticPoster:a.meta.staticPoster },
      { width: "100%", height: 430, objectFit: "contain" },
    );
    if (a.type === "block")
      n =
        a.meta.node ||
        blockTemplates().find((b: any) => b.id === a.meta.templateId)?.node ||
        n;
    if (a.type === "model" && !a.meta.modelSrc && !a.meta.model)
      return (
        <div style={{ padding: 40, fontFamily: "sans-serif" }}>
          <h2>{a.name}</h2>
          <p>
            請至「生成／編輯此素材」執行模型分析，轉為可完整預覽的
            GLB。來源檔案保持原樣。
          </p>
        </div>
      );
    if (a.type === "model" || a.type === "hdri")
      n = node("product", {
        modelSrc: a.meta.modelSrc,
        model: a.meta.model || "edge",
        environment: a.type === "hdri" ? a.path : undefined,
        rotate: true,
        height: 480,
      });
    if (a.type === "sequence")
      n = node("sequence", {
        frames: a.meta.frames,
        height: 480,
        fit: "contain",
      });
    if (a.type === "video")
      n = node("video", { src: a.path, controls: true, height: 480 });
    if (a.type === "surface")
      n = node(
        "section",
        { surface: a.meta.id },
        { padding: "70px 8%", borderRadius: 24 },
      );
    if(a.type==='surface'&&a.meta.pbr)n=node('product',{model:'material-preview',pbr:{...a.meta.pbr,name:a.name},rotate:true,height:480});
    if ((a.type === "surface"&&!a.meta.pbr) || a.type === "motion") {
      if (a.type === "motion")
        n = node(
          "section",
          {},
          { padding: "70px 8%", background: "#d6eee7", borderRadius: 24 },
        );
      n.children = [
        node(
          "heading",
          { text: "讓設計，清楚呈現。", level: 1 },
          { fontSize: 48 },
        ),
        node(
          "text",
          {
            text:
              a.name +
              " · " +
              (a.meta.description || "拖曳時間軸，或播放查看完整效果。"),
          },
          { fontSize: 18 },
        ),
      ];
      if (a.type === "motion")
        n.motion = motionFromMaterial(a);
    }
    if (a.type === "font") {
      project.settings.fontCss = [a.path];
      const family =
        a.meta.family ||
        (a.id === "font-inter" ? "Inter Variable" : "Noto Sans TC Variable");
      n = node(
        "section",
        {},
        { padding: "60px 6%", fontFamily: `"${family}",sans-serif` },
      );
      n.children = [
        node(
          "heading",
          { text: state.sample || "讓文字，成為設計的風景。", level: 1 },
          { fontSize: 48 },
        ),
        node(
          "text",
          { text: "Design for a better tomorrow. 0123456789" },
          { fontSize: 30 },
        ),
        node(
          "text",
          {
            text: "天地之間，每一個細節都值得用心。 Aa Bb Cc Dd — 產品、空間、生活。",
          },
          { fontSize: 20 },
        ),
      ];
    }
    project.pages = [
      {
        id: "material",
        name: a.name,
        slug: "",
        seo: { title: a.name, description: a.name },
        nodes: [node("section", {}, { padding: "40px 4%", minHeight: 480 })],
      },
    ];
    project.pages[0].nodes[0].children = [n];
    project.settings.navigation = [];
    project.brand = "素材預覽";
    project.tagline = a.name;
  }
  const page =
    project.pages.find((p: any) => p.id === pageId) || project.pages[0];
  return (
    <div
      className={
        a.type === "template"
          ? "material-preview-site"
          : "material-preview-only"
      }
      onClickCapture={(e) => {
        const anchor = (e.target as Element).closest("a");
        if (!anchor) return;
        const url=new URL(anchor.href);if(url.hash&&url.pathname===location.pathname)return;
        e.preventDefault();
        const slug = url.pathname
          .replace(/^\/preview\/orbita\/?/, "")
          .replace(/^\//,'').replace(/\/$/, "").replace(/\.html$/,'').replace(/^index$/,'');
        const target = project.pages.find((p: any) => p.slug === slug);
        if (target) {
          setPage(target.id);
          window.scrollTo(0, 0);
          parent.postMessage(
            { source: "material-preview", type: "page", pageId: target.id },
            location.origin,
          );
        }
      }}
    >
      {standalone && (
        <div className="material-standalone-toolbar">
          <strong>{a.name}</strong>
          {a.type === "template" && (
            <select
              aria-label="預覽頁面"
              value={page.id}
              onChange={(e) => {
                setPage(e.target.value);
                window.scrollTo(0, 0);
              }}
            >
              {project.pages.map((p: any) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          )}
          {timeline && (
            <>
              <button onClick={() => setPlaying((v) => !v)}>
                {playing ? "暫停" : "播放"}
              </button>
              <input
                type="range"
                aria-label="預覽時間軸"
                min={0}
                max={1}
                step={0.005}
                value={localProgress}
                onChange={(e) => {
                  setPlaying(false);
                  setProgress(+e.target.value);
                }}
              />
            </>
          )}
          {animatedPicture&&<button onClick={()=>setPlaying(v=>!v)}>{playing?'靜止預覽':'播放動態'}</button>}
        </div>
      )}
      <Site
        preview
        project={project}
        page={page}
        scrub={
          timeline
            ? standalone
              ? localProgress
              : state.progress
            : null
        }
      />
    </div>
  );
}
