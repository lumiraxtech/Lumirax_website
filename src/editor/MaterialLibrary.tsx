import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Search,
  Plus,
  Star,
  Play,
  Pause,
  ArrowLeft,
  Trash2,
  Upload,
  SlidersHorizontal,
} from "lucide-react";
import { Dialog } from "./Dialogs";
import { Input, Select, TextArea, Toggle } from "./Fields";
import { uploadMaterial, type Api } from "./ProductionStudio";
import type { Asset, Project, Page, StudioNode } from "../shared/types";
import "./materials.css";
import { materialGroup, materialFolder,materialDynamic } from "../shared/material-folders.mjs";
import {materialCompatibility}from'../shared/canvas-design.mjs';
const types = [
  ["", "探索全部"],
  ["template", "整站範本"],
  ["block", "區塊布局"],
  ["image", "圖片"],
  ["video", "動畫影片"],
  ["model", "產品模型"],
  ["motion", "動態效果"],
  ["surface", "光澤材質"],
  ["font", "字體"],
  ["icon", "圖示"],
  ["hdri", "環境光源"],
];
function TemplateThumbnail({asset}:{asset:Asset}){
  const host=useRef<HTMLSpanElement>(null),frame=useRef<HTMLIFrameElement>(null);
  const [visible,setVisible]=useState(false),[scale,setScale]=useState(.12);
  const send=()=>frame.current?.contentWindow?.postMessage({source:'material-library',asset,pageId:asset.meta.project?.pages[0]?.id,progress:1,playing:false},location.origin);
  useEffect(()=>{
    const element=host.current!;
    const resize=new ResizeObserver(([entry])=>setScale(entry.contentRect.width/1440));resize.observe(element);
    const visibility=new IntersectionObserver(([entry])=>setVisible(entry.isIntersecting),{rootMargin:'80px'});visibility.observe(element);
    const ready=(e:MessageEvent)=>{if(e.origin===location.origin&&e.source===frame.current?.contentWindow&&e.data?.source==='material-preview'&&e.data.type==='ready')send();};
    addEventListener('message',ready);
    return()=>{resize.disconnect();visibility.disconnect();removeEventListener('message',ready);};
  },[asset.id]);
  return <span ref={host} className="template-live-thumb" aria-hidden="true" inert>{visible&&<iframe ref={frame} src="/material-preview" title={asset.name+' 網頁縮圖'} tabIndex={-1} onLoad={send} style={{width:1440,height:Math.max(800,110/scale),transform:`scale(${scale})`}}/>}</span>;
}
export function MaterialLibrary({
  api,
  close,
  choose,
  initialType = "",
  project,
  page,
  node,
  targetField,
  save,
  onChanged,
  getDownload,
  embedded = false,
  onDragStart,
  onDragEnd,
  onPointerDragStart,
  onPointerDragMove,
  onPointerDragEnd,
  onEditAsset,
  onCanvasPreview,
  onPick,
  focusAsset,
  onFlaticonBrowse,
}: {
  api: Api;
  close: () => void;
  choose: (a: Asset, options?: any) => void;
  initialType?: string;
  project: Project;
  page: Page;
  node: StudioNode | null;
  targetField?: string;
  save: () => Promise<void>;
  onChanged: () => void;
  getDownload: (p: string) => Promise<Blob>;
  embedded?: boolean;
  onDragStart?: (a: Asset, e: React.DragEvent) => void;
  onDragEnd?: () => void;
  onPointerDragStart?: (asset: Asset,event: React.PointerEvent) => void;
  onPointerDragMove?: (event: React.PointerEvent) => void;
  onPointerDragEnd?: (event: React.PointerEvent,cancel?:boolean) => boolean;
  onEditAsset?: (a: Asset) => void;
  onCanvasPreview?: (a: Asset) => void;
  onPick?: (a: Asset) => void;
  focusAsset?: Asset | null;
  onFlaticonBrowse?: () => void;
}) {
  const [type, setType] = useState(materialGroup(initialType || "image")),
    [q, setQ] = useState(""),
    [industry, setIndustry] = useState(""),
    [style, setStyle] = useState(""),
    [favorite, setFavorite] = useState(false),
    [mine, setMine] = useState(false),
    [fontLanguage, setFontLanguage] = useState(""),
    [trash, setTrash] = useState(false),
    [offset, setOffset] = useState(0),
    [data, setData] = useState<any>({ items: [], total: 0 }),
    [loading,setLoading]=useState(true),
    [facets, setFacets] = useState<any>({
      industries: [],
      styles: [],
      stats: {},
    }),
    [detail, setDetail] = useState<any>(null),
    [selectedAsset, setSelectedAsset] = useState(""),
    [screen, setScreen] = useState("browse"),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [previewPage, setPreviewPage] = useState(""),
    [viewport, setViewport] = useState("desktop"),
    [playing, setPlaying] = useState(false),
    [progress, setProgress] = useState(0.5),
    [sample, setSample] = useState("讓文字，成為設計的風景。"),
    [applyMode, setApplyMode] = useState("append"),
    [brand, setBrand] = useState(false),
    [target, setTarget] = useState("insert"),
    [editing, setEditing] = useState(false),
    [metadata, setMetadata] = useState<any>({}),
    [flaticon, setFlaticon] = useState(false),
    [iconUrl, setIconUrl] = useState(""),
    [iconAuthor, setIconAuthor] = useState(""),
    [licenseNote, setLicenseNote] = useState("依下載時授權使用並署名"),
    [uploadLicense, setUploadLicense] = useState("自有素材"),
    [managing, setManaging] = useState(false);
  const [folder, setFolder] = useState(
      ["image", "video", "template"].includes(
        materialGroup(initialType || "image"),
      )
        ? "科技"
        : "",
    ),
    [dynamics, setDynamics] = useState(""),
    [folderData, setFolderData] = useState<any>({ groups: {} });
  const frame = useRef<HTMLIFrameElement>(null),
    detailPanel = useRef<HTMLElement>(null),
    sequence = useRef(0),
    detailSequence = useRef(0),
    searches = useRef(new Map<string,string>()),
    file = useRef<HTMLInputElement>(null),
    iconFile = useRef<HTMLInputElement>(null);
  const skipClickUntil=useRef(0);
  const searchKey = [type,mine?'workspace':trash?'trash':folder].join(':');
  useEffect(()=>{setQ(searches.current.get(searchKey)||'');setOffset(0);},[searchKey]);
  function dismissPreview(){detailSequence.current++;setDetail(null);setPlaying(false);}
  function changeCategory(value:string){
    if(value==='flaticon'){onFlaticonBrowse?.();return;}
    setMine(value==='workspace');setTrash(value==='trash');
    setType(['workspace','trash'].includes(value)?'':value);
    setIndustry('');setStyle('');setOffset(0);setScreen('browse');setFontLanguage('');
  }
  async function refresh() {
    const seq = ++sequence.current;
    setLoading(true);
    try {
      const [d,facets,folders] = await Promise.all([api(
        "/materials?" +
          new URLSearchParams({
            q,
            mine: mine ? "1" : "",
            category: "",
            type,
            folder: mine || trash ? "" : folder,
            dynamics,
            industry,
            style,
            favorite: favorite ? "1" : "",
            trash: trash ? "1" : "",
            offset: String(offset),
            limit: "48",
          }),
      ),api('/materials/facets'),api('/material-folders')]);
      if(seq!==sequence.current)return;
      setData(d);
      setFacets(facets);
      setFolderData(folders);
      onChanged();
    } catch (e) {
      if(seq===sequence.current)setError((e as Error).message);
    }finally{if(seq===sequence.current)setLoading(false);}
  }
  useEffect(() => {
    sequence.current++;
    setLoading(true);
    setData({items:[],total:0});
    const timer = setTimeout(refresh, 180);
    return () => clearTimeout(timer);
  }, [
    q,
    type,
    industry,
    style,
    favorite,
    trash,
    offset,
    mine,
    fontLanguage,
    folder,
    dynamics,
  ]);
  useEffect(() => {
    setFolder(["image", "video", "template"].includes(type) ? "科技" : "");
    setDynamics("");
  }, [type]);
  useEffect(() => {
    if (!playing||['icon','image','animated-image'].includes(detail?.type)) return;
    let raf = 0,
      start = performance.now();
    const tick = (time: number) => {
      setProgress(((time - start) % 4000) / 4000);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing,detail?.type]);
  function post() {
    if (detail)
      frame.current?.contentWindow?.postMessage(
        {
          source: "material-library",
          asset: detail,
          pageId: previewPage,
          progress,
          playing,
          sample,
        },
        location.origin,
      );
  }
  useEffect(post, [detail, previewPage, progress, sample,playing]);
  useEffect(() => {
    const listener = (e: MessageEvent) => {
      if (
        e.origin !== location.origin ||
        e.source !== frame.current?.contentWindow ||
        e.data?.source !== "material-preview"
      )
        return;
      if (e.data.type === "ready") post();
      if (e.data.type === "close") dismissPreview();
      if (e.data.type === "page") setPreviewPage(e.data.pageId);
    };
    addEventListener("message", listener);
    return () => removeEventListener("message", listener);
  }, [detail, previewPage, progress, sample,playing]);
  async function select(a: Asset) {
    const request=++detailSequence.current;
    setSelectedAsset(a.id);
    if (a.meta?.licenseReview) {
      setFlaticon(true);
      setIconUrl(a.meta.attribution?.url||a.meta.origins?.find((origin:any)=>/flaticon\.com/.test(origin.source||''))?.source||a.source);
      setIconAuthor("");
      setLicenseNote(a.meta.licenseNote || "依下載時授權使用並署名");
    }
    if (detailPanel.current) detailPanel.current.scrollTop = 0;
    setError("");
    setEditing(false);
    setDetail(a);
    setPreviewPage(a.meta.project?.pages[0]?.id || "");
    setProgress(['template','block'].includes(a.type)?1:0.5);
    setPlaying(false);
    setTarget(
      ["motion", "surface", "hdri"].includes(a.type)
        ? "selected"
        : a.type === "font"
          ? "website"
          : targetField
            ? "selected"
            : "insert",
    );
    try {
      const full=await api("/materials/" + a.id);
      if(request===detailSequence.current)setDetail(full);
    } catch (e) {
      if(request===detailSequence.current)setError((e as Error).message);
    }
  }
  async function action(fn: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await fn();
      await refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  function showWorkspaceAsset(asset: Asset) {
    searches.current.delete(":workspace");
    changeCategory("workspace");
    setQ("");
    setFavorite(false);
    setDynamics("");
    return select(asset);
  }
  useEffect(() => {
    if (focusAsset) {
      void showWorkspaceAsset(focusAsset);
      void refresh();
    }
  }, [focusAsset]);
  async function upload(files: FileList | File[] | null, icon = false) {
    if (!files) return;
    await action(async () => {
      let last;
      for (const f of Array.from(files).slice(0, 24)) {
        last = await uploadMaterial(api, f, {
          license: icon ? "依來源授權" : uploadLicense,
        });
        if (icon)
          last = await api("/materials/" + last.id + "/flaticon-source", {
            method: "POST",
            body: JSON.stringify({
              url: iconUrl,
              author: iconAuthor,
              licenseNote,
            }),
          });
      }
      if (last) {
        setFlaticon(false);
        await showWorkspaceAsset(last);
      }
    });
  }
  const targetText =
    detail?.type === "template"
      ? applyMode === "append"
        ? `新增 ${detail.meta.pageCount} 個範本頁面至「${project.name}」`
        : `替換「${page.name}」目前頁面內容`
      : target === "website"
        ? "整個網站的預設字體"
        : target === "selected"
          ? `目前選取：${node?.name || "尚未選取元素"}${targetField ? " ／ " + (({ src: "圖片", frames: "完整影格動畫", environment: "環境光源", modelSrc: "模型", video: "影片", carouselImage: "輪播照片" } as Record<string, string>)[targetField] || targetField) : ""}`
          : target === "background"
            ? `「${node?.name || "尚未選取元素"}」的背景`
            : `新增元素至「${page.name}」`;
  const thumb = (a: Asset) =>
    a.type==='template'&&a.meta.project ? <TemplateThumbnail asset={a}/> : a.meta.cover ? (<img src={a.meta.cover} loading="lazy" alt=""/>) : a.type === "font" ? (
      <span className="material-font-thumb">Aa 字</span>
    ) : a.type === "motion" ? (
      <span className="material-effect-thumb">
        ↗<small>{a.name}</small>
      </span>
    ) : a.type === "surface" ? (
      <div className={"surface-thumb surface-" + a.meta.id}>Ag</div>
    ) : a.type === "video" ? (
      <video src={a.path} muted preload="metadata" />
    ) : a.path && !["hdri", "model"].includes(a.type) ? (
      <img src={a.meta.cover || a.path} loading="lazy" alt="" />
    ) : a.type==='template'&&a.meta.project ? <TemplateThumbnail asset={a}/> : a.meta.cover ? (
      <img src={a.meta.cover} alt="" />
    ) : (
      <span className="material-effect-thumb">
        {a.type === "model" ? "◇" : "☀"}
      </span>
    );
  return (
    <MaterialShell
      embedded={embedded}
      title="素材與設計"
      subtitle="先預覽，再套用到明確位置。整站、效果與生成素材集中管理。"
      close={close}
      wide
    >
      <div
        className={
          "material-library " +
          (embedded ? "is-docked" : "") +
          (managing ? " manage-open" : "")
        }
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes("Files")) e.preventDefault();
        }}
        onDrop={(e) => {
          if (e.dataTransfer.files.length) {
            e.preventDefault();
            void upload(e.dataTransfer.files);
          }
        }}
        onPaste={(e) => {
          if ((e.target as Element).closest("input,textarea")) return;
          if (e.clipboardData.files.length) {
            e.preventDefault();
            void upload(e.clipboardData.files);
          }
        }}
      >
        <nav className="material-nav">
          {embedded ? <div className="compact-material-category">
            <select aria-label="素材類別" value={mine?'workspace':trash?'trash':type} onChange={e=>changeCategory(e.target.value)}>
              <option value="workspace">我的素材（含上傳）</option>
              {types.map(([id,name])=><option key={id} value={id}>{name}</option>)}
              <option value="trash">回收區 · {facets.stats.trashed||0}</option>
            </select>
            <button title="從 Flaticon 匯入" onClick={()=>onFlaticonBrowse?.()}>Flaticon ↗</button>
          </div> : <>
          <div className="material-kicker">YOUR DESIGN LIBRARY</div>
          <button
            className={mine ? "active" : ""}
            onClick={() => {
              setMine(true);
              setType("");
              setScreen("browse");
              setTrash(false);
              setIndustry("");
              setStyle("");
              setOffset(0);
            }}
          >
            我的素材（含上傳）
          </button>
          {types.map(([id, name]) => (
            <button
              key={id}
              className={
                screen === "browse" && type === id && !trash && !mine
                  ? "active"
                  : ""
              }
              onClick={() => {
                setScreen("browse");
                setType(id);
                setOffset(0);
                setIndustry("");
                setStyle("");
                setTrash(false);
                setMine(false);
                setFontLanguage("");
              }}
            >
              {name}
            </button>
          ))}
          <hr />
          <button
            onClick={() => {
              if(onFlaticonBrowse){onFlaticonBrowse();return;}
              setFlaticon((v) => !v);
              setScreen("browse");
            }}
          >
            從 Flaticon 匯入
          </button>
          <button
            onClick={() => {
              setScreen("browse");
              setTrash(true);
              setType("");
              setOffset(0);
            }}
          >
            回收區 · {facets.stats.trashed || 0}
          </button>
          <p className="material-nav-note">
            動畫以完整片段計算；字型以家族計算。
            <br />
            影格與字型子集不另計素材。
          </p>
          </>}
        </nav>
        <main className="material-main">
          {embedded && (
            <div className="docked-library-intro">
              <span>拖曳套用 · 雙擊預覽</span>
              <button onClick={() => setManaging((v) => !v)}>
                {managing ? "返回瀏覽" : "管理素材"}
              </button>
            </div>
          )}
          {
            <>
              <div className="material-toolbar">
                <label className="material-search">
                  <Search size={18} />
                  <input
                    aria-label="搜尋素材"
                    placeholder={folder&&!mine&&!trash?`在「${folder}」搜尋素材…`:'搜尋素材名稱、用途或風格…'}
                    value={q}
                    onChange={(e) => {
                      setQ(e.target.value);
                      searches.current.set(searchKey,e.target.value);
                      setOffset(0);
                    }}
                  />
                </label>
                <button
                  className={favorite ? "active" : ""}
                  aria-pressed={favorite}
                  onClick={() => {
                    setFavorite((v) => !v);
                    setOffset(0);
                  }}
                >
                  <Star size={16} />
                  收藏
                </button>
                <button disabled={busy} onClick={() => file.current?.click()}>
                  <Upload size={16} />
                  上傳素材
                </button>
                <input
                  ref={file}
                  hidden
                  type="file"
                  multiple
                  accept="image/*,video/mp4,video/webm,.glb,.obj,.stl"
                  onChange={event => {
                    const files = Array.from(event.currentTarget.files ?? []);
                    event.currentTarget.value = "";
                    if (files.length) void upload(files);
                  }}
                />
              </div>
              <div className="material-filters">
                {type && !mine && !trash && (
                  <div className="material-folder-browser">
                    {embedded ? <div className="compact-material-folders">
                      <select aria-label="素材資料夾" value={folder} onChange={e=>{setFolder(e.target.value);setOffset(0);setIndustry('');setStyle('');}}>
                        <option value="">全部資料夾</option>
                        {(folderData.groups[materialGroup(type)]||[]).map((f:any)=><option key={f.name} value={f.name}>{f.name} · {f.count} 份</option>)}
                      </select>
                      {type==='template'&&<select aria-label="資料夾內風格" value={style} onChange={e=>{setStyle(e.target.value);setOffset(0);}}><option value="">全部風格</option>{(folderData.groups.template?.find((f:any)=>f.name===folder)?.styles||[]).map((s:string)=><option key={s} value={s}>{s}</option>)}</select>}
                    </div> : <>
                    <div className="material-folder-heading">
                      <strong>資料夾</strong>
                      {folder && (
                        <button
                          onClick={() => {
                            setFolder("");
                            setOffset(0);
                          }}
                        >
                          全部資料夾
                        </button>
                      )}
                    </div>
                    <div className="material-folder-grid">
                      {(folderData.groups[materialGroup(type)] || [])
                        .filter((f: any) => !folder || f.name === folder)
                        .map((f: any) => (
                          <button
                            key={f.name}
                            className={folder === f.name ? "active" : ""}
                            onClick={() => {
                              setFolder(f.name);
                              setOffset(0);
                              setIndustry("");
                              setStyle("");
                            }}
                          >
                            <span aria-hidden="true">▰</span>
                            <strong>{f.name}</strong>
                            <small>{f.count} 份</small>
                          </button>
                        ))}
                    </div>
                    {type==='template'&&folder&&!style&&<div className="material-style-folders">{(folderData.groups.template?.find((f:any)=>f.name===folder)?.styles||[]).map((name:string)=><button key={name} onClick={()=>{setStyle(name);setOffset(0);}}>▰ {name}</button>)}</div>}
                    {type==='template'&&style&&<button onClick={()=>{setStyle('');setOffset(0);}}>‹ {folder} ／ {style}</button>}
                    </>}
                    {folder && (
                      <div className="material-kind-filter">
                        {[
                          ["", "全部"],
                          ["static", "靜態"],
                          ["dynamic", "動態"],
                        ].map(([id, label]) => (
                          <button
                            key={id}
                            className={dynamics === id ? "active" : ""}
                            onClick={() => {
                              setDynamics(id);
                              setOffset(0);
                            }}
                          >
                            {label}
                          </button>
                        ))}
                        {managing &&
                          (() => {
                            const f = folderData.groups[
                              materialGroup(type)
                            ]?.find((f: any) => f.name === folder);
                            return f?.target ? (
                              <p>
                                設計組 {f.unique}／{f.target} · 靜態可用{" "}
                                {f.static}
                                {f.split ? "／"+(f.staticTarget||50) : ""} · 動態可用 {f.dynamic}
                                {f.split ? "／"+(f.dynamicTarget||50) : ""}
                              </p>
                            ) : null;
                          })()}
                      </div>
                    )}
                  </div>
                )}
                {false && type === "font" && (
                  <Select
                    label="字體語系"
                    value={fontLanguage}
                    options={[
                      "全部語系",
                      "繁體中文",
                      "簡體中文／書寫",
                      "英文字型",
                      "可變字型",
                    ].map((v) => [v === "全部語系" ? "" : v, v])}
                    onChange={(v) => {
                      setFontLanguage(v);
                      setOffset(0);
                    }}
                  />
                )}
                {type === "template" && !embedded && (
                  <>
                    <Select
                      label="產業"
                      value={industry}
                      options={[
                        ["", "全部產業"],
                        ...facets.industries.map((s: string) => [s, s]),
                      ]}
                      onChange={(v) => {
                        setIndustry(v);
                        setOffset(0);
                      }}
                    />
                    <Select
                      label="風格"
                      value={style}
                      options={[
                        ["", "全部風格"],
                        ...facets.styles.map((s: string) => [s, s]),
                      ]}
                      onChange={(v) => {
                        setStyle(v);
                        setOffset(0);
                      }}
                    />
                  </>
                )}
                <Select
                  label="匯入授權"
                  value={uploadLicense}
                  options={[
                    "自有素材",
                    "CC0",
                    "CC BY 4.0",
                    "MIT",
                    "ISC",
                    "OFL-1.1",
                  ]}
                  onChange={setUploadLicense}
                />
                <span className="muted">
                  {loading?'載入中':data.total.toLocaleString()+' 份'+(trash?'回收素材':'素材')}{" "}
                  · 雙擊預覽
                </span>
              </div>
              {flaticon && (
                <section className="material-import-panel">
                  <h3>Flaticon 圖示匯入</h3>
                  <button onClick={onFlaticonBrowse}>
                    在工作台瀏覽 Flaticon
                  </button>
                  {detail?.meta.licenseReview && (
                    <button
                      disabled={!iconUrl || !iconAuthor || busy}
                      onClick={() =>
                        void action(async () => {
                          await select(
                            await api(
                              "/materials/" + detail.id + "/flaticon-source",
                              {
                                method: "POST",
                                body: JSON.stringify({
                                  url: iconUrl,
                                  author: iconAuthor,
                                  licenseNote,
                                }),
                              },
                            ),
                          );
                          setFlaticon(false);
                        })
                      }
                    >
                      保存目前圖示的作者及授權
                    </button>
                  )}
                  <p>
                    在 Flaticon 選取並下載授權允許使用的
                    SVG／PNG，再於此匯入。來源及作者將保留，套用時自動加入網站署名。
                  </p>
                  <a
                    href={
                      "https://www.flaticon.com/search?word=" +
                      encodeURIComponent(q || "technology")
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    在 Flaticon 搜尋「{q || "technology"}」 ↗
                  </a>
                  <div className="material-form-grid">
                    <Input
                      label="圖示頁面網址"
                      value={iconUrl}
                      onChange={setIconUrl}
                    />
                    <Input
                      label="作者名稱"
                      value={iconAuthor}
                      onChange={setIconAuthor}
                    />
                  </div>
                  <Input
                    label="下載授權／署名說明"
                    value={licenseNote}
                    onChange={setLicenseNote}
                  />
                  <button
                    disabled={!iconUrl || !iconAuthor || busy}
                    onClick={() => iconFile.current?.click()}
                  >
                    匯入已下載圖示並保存來源
                  </button>
                  <input
                    ref={iconFile}
                    hidden
                    type="file"
                    accept="image/png,image/svg+xml"
                    onChange={(e) => void upload(e.target.files, true)}
                  />
                </section>
              )}
              <div className="material-save-row">
                <button
                  disabled={!node || busy}
                  onClick={() =>
                    void action(async () => {
                      await save();
                      const current = await api("/project/"+project.id);
                      const a = await api("/materials/save-design", {
                        method: "POST",
                        body: JSON.stringify({
                          expectedRevision: current.revision,
                          scope: "block",
                          pageId: page.id,
                          nodeId: node?.id,
                          name: node?.name + " · 自訂區塊",
                        }),
                      });
                      setType("block");
                      await select(a);
                    })
                  }
                >
                  保存選取區塊
                </button>
                <button
                  onClick={() =>
                    void action(async () => {
                      await save();
                      const current = await api("/project/"+project.id);
                      await api("/materials/save-design", {
                        method: "POST",
                        body: JSON.stringify({
                          expectedRevision: current.revision,
                          scope: "site",
                          name: project.name + " · 整站範本",
                        }),
                      });
                      setType("template");
                    })
                  }
                >
                  ＋保存目前整站為範本
                </button>
                <button
                  onClick={() =>
                    void action(async () => {
                      await save();
                      const current = await api("/project/"+project.id);
                      await api("/materials/save-design", {
                        method: "POST",
                        body: JSON.stringify({
                          expectedRevision: current.revision,
                          scope: "page",
                          pageId: page.id,
                          name: page.name + " · 頁面範本",
                        }),
                      });
                      setType("template");
                    })
                  }
                >
                  保存目前頁面
                </button>
              </div>
              {error && (
                <p role="alert" className="error">
                  {error}
                </p>
              )}
              <div className="material-content">
                <section
                  aria-busy={loading}
                  className={
                    "material-grid " + (!data.items.length ? "is-empty" : "")
                  }
                >
                  {!data.items.length ? (
                    <p className="muted">
                      {loading?'正在載入素材…':'找不到符合條件的素材，請調整搜尋或篩選。'}
                    </p>
                  ) : (
                    data.items.map((a: Asset) => (
                      <button
                        key={a.id}
                        draggable={!onPointerDragStart&&!trash&&!loading}
                        onDragStart={(e) => {if(onPointerDragStart){e.preventDefault();return;}onDragStart?.(a, e);}}
                        onDragEnd={onDragEnd}
                        onPointerDown={(e)=>{if(!trash&&!loading)onPointerDragStart?.(a,e);}}
                        onPointerMove={onPointerDragMove}
                        onPointerUp={(e)=>{if(onPointerDragEnd?.(e))skipClickUntil.current=performance.now()+400;}}
                        onPointerCancel={(e)=>{if(onPointerDragEnd?.(e,true))skipClickUntil.current=performance.now()+400;}}
                        onLostPointerCapture={(e)=>{if(onPointerDragEnd?.(e,true))skipClickUntil.current=performance.now()+400;}}
                        onKeyDown={(e) => {
                          if(e.key==='Enter'){e.preventDefault();void select(a);}
                          if (e.code === "Space" && embedded && !trash) {
                            e.preventDefault();
                            onPick?.(a);
                          }
                        }}
                        className={
                          "material-card " +
                          (selectedAsset === a.id ? "selected" : "")
                        }
                        title={a.name+' · 雙擊預覽，拖曳套用'}
                        onClick={() => {if(performance.now()>=skipClickUntil.current)setSelectedAsset(a.id);}}
                        onDoubleClick={() => {if(performance.now()>=skipClickUntil.current)void select(a);}}
                      >
                        <div className="material-thumb">
                          {thumb(a)}
                          {a.type === "template" && (
                            <span className="material-badge">
                              {a.meta.pageCount} 頁整站
                            </span>
                          )}
                          {(["video", "animated-image", "sequence"].includes(a.type)||a.meta.dynamic) && a.type!=='template' && <span className="material-badge">完整動畫</span>}
                        </div>
                        <strong>{a.designName||a.name}</strong>
                        {(a.designVariants?.length||0)>1&&<small>相近設計 {a.designVariants!.length} 個版本 · 預覽中切換</small>}
                        <small>
                          {a.category} ·{" "}
                          {a.type === "font"
                            ? a.meta.languageLabel||(materialFolder(a)==='中文'?'中文字體':'英文字體')
                            : a.meta.styles?.join(" / ") || a.license}
                        </small>
                      </button>
                    ))
                  )}
                </section>
                {detail && createPortal(<Dialog title={'素材預覽 · '+detail.name} subtitle="完整查看效果，再選擇套用位置。" close={dismissPreview} wide><div className="material-library material-preview-dialog">
                  <aside ref={detailPanel} className="material-detail">
                    {false && embedded && (
                      <div className="docked-preview-actions">
                        <span
                          draggable
                          onDragStart={(e) => onDragStart?.(detail, e)}
                          onDragEnd={onDragEnd}
                        >
                          ⠿ 拖到畫布套用
                        </span>
                        <button
                          aria-label="關閉素材預覽"
                          onClick={() => setDetail(null)}
                        >
                          收起預覽
                        </button>
                      </div>
                    )}
                    <div className="material-detail-heading">
                      <div>
                        <span className="material-kicker">FULL PREVIEW</span>
                        <h3>{detail.name}</h3>
                      </div>
                      <button
                        aria-label="收藏目前素材"
                        onClick={() =>
                          void action(async () => {
                            await api("/assets/" + detail.id + "/favorite", {
                              method: "POST",
                              body: JSON.stringify({
                                favorite: !detail.favorite,
                              }),
                            });
                            setDetail({
                              ...detail,
                              favorite: detail.favorite ? 0 : 1,
                            });
                          })
                        }
                      >
                        <Star
                          size={17}
                          fill={detail.favorite ? "currentColor" : "none"}
                        />
                      </button>
                    </div>
                    <div className="material-preview-toolbar">
                      {(detail.designVariants?.length||0)>1&&<select aria-label="設計版本" value={detail.id} onChange={e=>{const id=e.target.value;const variant=detail.designVariants.find((v:any)=>v.id===id);void select({...detail,id,name:variant?.name||detail.name});}}>{detail.designVariants.map((v:any)=><option key={v.id} value={v.id}>{v.dynamic?'動態':'靜態'} · {v.name}</option>)}</select>}
                      {detail.type === "template" && (
                        <select
                          aria-label="範本預覽頁面"
                          value={previewPage}
                          onChange={(e) => setPreviewPage(e.target.value)}
                        >
                          {detail.meta.project.pages.map((p: Page) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          ))}
                        </select>
                      )}
                      <select
                        aria-label="預覽裝置"
                        value={viewport}
                        onChange={(e) => setViewport(e.target.value)}
                      >
                        <option value="desktop">桌面</option>
                        <option value="tablet">平板</option>
                        <option value="mobile">手機</option>
                      </select>
                      <button
                        onClick={() => {
                          const tab = window.open(
                            "/material-preview",
                            "_blank",
                          );
                          const handler = (e: MessageEvent) => {
                            if (
                              e.source === tab &&
                              e.origin === location.origin &&
                              e.data?.source === "material-preview"
                            ) {
                              tab?.postMessage(
                                {
                                  source: "material-library",
                                  asset: detail,
                                  pageId: previewPage,
                                  progress,
                                  sample,
                                },
                                location.origin,
                              );
                              removeEventListener("message", handler);
                            }
                          };
                          addEventListener("message", handler);
                        }}
                      >
                        獨立預覽 ↗
                      </button>
                    </div>
                    <div className={"material-preview-viewport " + viewport}>
                      <iframe
                        ref={frame}
                        src="/material-preview"
                        title="素材完整預覽"
                        onLoad={post}
                      />
                    </div>
                    {(["sequence", "motion"].includes(detail.type)||(['block','template'].includes(detail.type)&&materialDynamic(detail))) && (
                      <div className="material-playbar">
                        <button
                          aria-label={playing ? "暫停素材預覽" : "播放素材預覽"}
                          onClick={() => setPlaying((v) => !v)}
                        >
                          {playing ? <Pause size={16} /> : <Play size={16} />}
                        </button>
                        <input
                          aria-label="素材時間軸"
                          type="range"
                          min={0}
                          max={1}
                          step={0.005}
                          value={progress}
                          onChange={(e) => {
                            setPlaying(false);
                            setProgress(+e.target.value);
                          }}
                        />
                        <small>{Math.round(progress * 100)}%</small>
                      </div>
                    )}
                    {['icon','image','animated-image'].includes(detail.type)&&detail.meta.dynamic&&detail.meta.staticPoster&&<button className="small-button" onClick={()=>setPlaying(v=>!v)}>{playing?'靜止預覽':'播放動態'}</button>}
                    {detail.type === "font" && (
                      <Input
                        label="預覽文字"
                        value={sample}
                        onChange={setSample}
                      />
                    )}
                    <p className="muted">
                      {detail.meta.description ||
                        detail.meta.prompt ||
                        detail.tags}
                    </p>
                    <div className="material-source">
                      {detail.license} · {detail.author}
                      {/^https:\/\//.test(detail.source) && (
                        <>
                          {" "}
                          ·{" "}
                          <a
                            href={detail.source}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            來源 ↗
                          </a>
                        </>
                      )}
                      {detail.meta.frameCount && (
                        <p>1 段動畫 · {detail.meta.frameCount} 個內部影格</p>
                      )}
                      {detail.meta.files && (
                        <p>
                          1 套字型家族 · {detail.meta.weights.join(" / ")} 字重
                        </p>
                      )}
                    </div>
                    {!trash && (
                      <div className="material-apply-box">
                        {detail.type === "template" ? (
                          <>
                            <Select
                              label="套用方式"
                              value={applyMode}
                              options={[
                                ["append", "新增完整範本頁面"],
                                ["page", "替換目前頁面（範本首頁）"],
                              ]}
                              onChange={setApplyMode}
                            />
                            <Toggle
                              label="同時套用品牌、導覽與網站主題"
                              value={brand}
                              onChange={setBrand}
                            />
                          </>
                        ) : (
                          <Select
                            label="套用位置"
                            value={target}
                            onChange={setTarget}
                            options={
                              detail.type === "block"
                                ? [["insert", "新增至目前頁面"]]
                                : detail.type === "font"
                                  ? [
                                      ["website", "整站預設字體"],
                                      ["selected", "目前選取元素"],
                                    ]
                                  : ["motion", "surface", "hdri"].includes(
                                        detail.type,
                                      )
                                    ? [["selected", "目前選取元素"]]
                                    : [
                                        ["insert", "新增至目前頁面"],
                                        ["selected", "替換目前選取元素"],
                                        ...([
                                          "image",
                                          "animated-image",
                                        ].includes(detail.type)
                                          ? [["background", "目前元素背景"]]
                                          : []),
                                      ]
                            }
                          />
                        )}
                        <p className="material-target">→ {targetText}</p>
                        {["selected","background"].includes(target)&&!materialCompatibility(detail,node,target==='background'?'background':'object').allowed&&<p role="status">{materialCompatibility(detail,node,target==='background'?'background':'object').reason}</p>}
                        <button
                          className="primary"
                          disabled={
                            busy ||
                            (["selected", "background"].includes(target) &&
                              !materialCompatibility(detail,node,target==='background'?'background':'object').allowed &&
                              detail.type !== "template")
                          }
                          onClick={() => {
                            try {
                              choose(detail, {
                                mode: applyMode,
                                brand,
                                target,
                              });
                              dismissPreview();
                            } catch (e) {
                              setError((e as Error).message);
                            }
                          }}
                        >
                          套用「{detail.name}」
                        </button>
                      </div>
                    )}
                    <div className="material-actions">
                      {[
                        "image",
                        "animated-image",
                        "video",
                        "sequence",
                        "model",
                        "icon",
                      ].includes(detail.type) && (
                        <button onClick={() => {onEditAsset?.(detail);dismissPreview();}}>
                          生成／編輯此素材
                        </button>
                      )}
                      <button
                        onClick={() => {
                          setEditing((v) => !v);
                          setMetadata({
                            name: detail.name,
                            category: detail.category,
                            tags: detail.tags,
                            folder: materialFolder(detail),
                          });
                        }}
                      >
                        編輯資訊
                      </button>
                      <button
                        onClick={() =>
                          void action(async () => {
                            await api("/materials/" + detail.id + "/trash", {
                              method: "POST",
                              body: JSON.stringify({ restore: trash }),
                            });
                            setDetail(null);
                          })
                        }
                      >
                        {trash ? "還原素材" : "移至回收區"}
                      </button>
                    </div>
                    {editing && (
                      <div className="material-edit-panel">
                        {["name", "category", "tags", "folder"].map(
                          (key, i) => (
                            <Input
                              key={key}
                              label={["名稱", "分類", "標籤", "資料夾"][i]}
                              value={metadata[key]}
                              onChange={(v) =>
                                setMetadata((m: any) => ({ ...m, [key]: v }))
                              }
                            />
                          ),
                        )}
                        <button
                          onClick={() =>
                            void action(async () => {
                              await api("/materials/" + detail.id, {
                                method: "PATCH",
                                body: JSON.stringify(metadata),
                              });
                              await select(
                                await api("/materials/" + detail.id),
                              );
                            })
                          }
                        >
                          保存資訊
                        </button>
                        {detail.type === "template" && (
                          <button
                            onClick={() =>
                              void action(async () => {
                                await save();
                                const current = await api("/project/"+project.id);
                                await api(
                                  "/materials/" +
                                    detail.id +
                                    "/update-template",
                                  {
                                    method: "POST",
                                    body: JSON.stringify({
                                      expectedRevision: current.revision,
                                    }),
                                  },
                                );
                                await select(
                                  await api("/materials/" + detail.id),
                                );
                              })
                            }
                          >
                            以工作區編輯結果更新此範本
                          </button>
                        )}
                      </div>
                    )}
                    {!!detail.versions?.length && (
                      <details>
                        <summary>素材版本 · {detail.versions.length}</summary>
                        {detail.versions.map((v: any) => (
                          <div className="material-version" key={v.id}>
                            <span>
                              {v.action} ·{" "}
                              {new Date(v.created).toLocaleString("zh-TW")}
                            </span>
                            <button
                              onClick={() =>
                                void action(async () => {
                                  await api(
                                    "/materials/" +
                                      detail.id +
                                      "/restore-version",
                                    {
                                      method: "POST",
                                      body: JSON.stringify({ versionId: v.id }),
                                    },
                                  );
                                  await select(
                                    await api("/materials/" + detail.id),
                                  );
                                })
                              }
                            >
                              還原
                            </button>
                          </div>
                        ))}
                      </details>
                    )}
                    {!!detail.usage?.length && (
                      <p className="material-note">
                        已使用於{" "}
                        {detail.usage.map((p: Page) => p.name).join("、")}
                        。移至回收區仍保留檔案，已使用的網頁可繼續顯示。
                      </p>
                    )}
                  </aside>
                  </div></Dialog>,document.querySelector('.studio')||document.body)}
              </div>
              <div className="material-pagination">
                <button
                  disabled={loading||offset === 0}
                  onClick={() => setOffset((o) => Math.max(0, o - 48))}
                >
                  上一頁
                </button>
                <span>
                  {data.total ? offset + 1 : 0}–
                  {Math.min(offset + 48, data.total)} /{" "}
                  {data.total.toLocaleString()}
                </span>
                <button
                  disabled={loading||offset + 48 >= data.total}
                  onClick={() => setOffset((o) => o + 48)}
                >
                  下一頁
                </button>
              </div>
            </>
          }
        </main>
      </div>
    </MaterialShell>
  );
}
function MaterialShell({ embedded, children, ...props }: any) {
  return embedded ? (
    <div className="docked-materials">{children}</div>
  ) : (
    <Dialog {...props}>{children}</Dialog>
  );
}
