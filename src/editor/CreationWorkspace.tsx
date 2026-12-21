import { useEffect, useRef, useState } from "react";
import {
  Paperclip,
  ArrowUp,
  Plus,
  Image as ImageIcon,
  Film,
  Box,
  Download,
  Play,
  Scissors,
  RotateCw,
  FlipHorizontal,
  ChevronDown,
} from "lucide-react";
import { Input, Select, NumberField, Toggle } from "./Fields";
import { uploadMaterial, type Api } from "./ProductionStudio";
import { ThreeScene } from "../site/ThreeScene";
import {GeminiPanel} from './GeminiPanel';
import {GeminiImageBatch} from './GeminiImageBatch';
import type { Asset } from "../shared/types";
import "./creation-workspace.css";
type Kind = "image" | "video" | "model";
const labels = {
  image: {
    title: "圖片生成",
    question: "想創作什麼畫面？",
    caption: "描述畫面，加入參考圖片，就可以開始。",
    suggestions: [
      "溫暖晨光下的現代建築，橫幅留白，適合科技品牌官網",
      "把產品放在乾淨攝影棚中，柔和光線，保留外觀細節",
      "由這張圖片製作三秒的自然動態 GIF",
    ],
  },
  video: {
    title: "影片生成",
    question: "想讓畫面如何動起來？",
    caption: "提供圖片、影片或文字，說明鏡頭與動作。",
    suggestions: [
      "鏡頭緩慢推近產品，柔和光線，4 秒",
      "由這張圖片向右平移，讓光線自然變化",
      "產品在深色背景中緩慢旋轉，科技感開場",
    ],
  },
  model: {
    title: "模型動畫",
    question: "想讓產品如何展示？",
    caption: "加入三維模型，描述旋轉、分解或零件動作。",
    suggestions: [
      "產品緩慢旋轉一圈，4 秒",
      "沿零件方向分解後回組，4 秒",
      "第一個零件旋轉 360 度，呈現運作方式",
    ],
  },
};
const statusLabels: any = {
  queued: "排隊中",
  analyzing: "正在分析模型",
  rendering: "正在製作",
  awaiting_web_result: "等待匯入 Gemini 結果",
  completed: "已完成",
  failed: "未完成",
  cancelled: "已取消",
};
function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob),
    a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function CreationWorkspace({
  kind,
  active,
  sessionActive,
  api,
  getDownload,
  seedAsset,
  onUse,
}: {
  kind: Kind;
  active: boolean;
  sessionActive: boolean;
  api: Api;
  getDownload: (p: string) => Promise<Blob>;
  seedAsset: Asset | null;
  onUse: (a: Asset) => void;
}) {
  const config = labels[kind];
  const [tab, setTab] = useState("generate"),
    [draft, setDraft] = useState<any>({
      prompt: "",
      name:
        kind === "model"
          ? "產品動畫"
          : kind === "video"
            ? "我的影片"
            : "我的圖片",
      mode: kind === "model" ? "local" : "web",
      format: "image",
      options: {},
      referenceIds: [],
    }),
    [refs, setRefs] = useState<Asset[]>([]),
    [ready, setReady] = useState(false),
    [saveStatus, setSaveStatus] = useState("載入草稿…"),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [jobs, setJobs] = useState<any[]>([]),
    [picker, setPicker] = useState(false),
    [items, setItems] = useState<Asset[]>([]),
    [search, setSearch] = useState(""),
    [pickType, setPickType] = useState(
      kind === "model" ? "model" : kind === "video" ? "video" : "image",
    ),
    [result, setResult] = useState<Asset | null>(null),
    [selectedJob, setSelectedJob] = useState<string | null>(null),
    [duration, setDuration] = useState(4),
    [end, setEnd] = useState(4),
    [cropMode, setCropMode] = useState(false),
    [imageDimensions, setImageDimensions] = useState({ width: 1, height: 1 }),
    [modelPreview, setModelPreview] = useState(0.2),
    [notice, setNotice] = useState("");
  const gemini=(window as any).websiteStudioGemini;
  const [geminiOpen,setGeminiOpen]=useState(false),[geminiStatus,setGeminiStatus]=useState<any>({});
  useEffect(()=>{
    if(!gemini||!active)return;
    void gemini.status().then(setGeminiStatus);
    const off=gemini.onStatus(setGeminiStatus),received=gemini.onImport((event:any)=>{setResult(event.asset);setSelectedJob(event.jobId);void refresh();});
    return()=>{off();received();};
  },[active,gemini]);
  const version = useRef(0),
    saved = useRef(""),
    latest = useRef(""),
    serial = useRef(Promise.resolve()),
    hydrating = useRef(false),
    conflict = useRef(false),
    file = useRef<HTMLInputElement>(null),
    image = useRef<HTMLImageElement>(null),
    cropStart = useRef<any>(null),
    seedId = useRef(""),
    video = useRef<HTMLVideoElement>(null);
  const document = { ...draft, referenceIds: refs.map((a) => a.id) },
    encoded = JSON.stringify(document);
  latest.current = encoded;
  const set = (key: string, value: any) =>
      setDraft((d: any) => ({ ...d, [key]: value })),
    option = (key: string, value: any) =>
      setDraft((d: any) => ({ ...d, options: { ...d.options, [key]: value } }));
  async function hydrate() {
    if (hydrating.current) return;
    hydrating.current = true;
    try {
      const stored = await api("/creation/drafts/" + kind);
      version.current = stored.revision;
      if (stored.draft) {
        const values = await Promise.all(
          stored.draft.referenceIds.map((id: string) =>
            api("/materials/" + id).catch(() => null),
          ),
        );
        setRefs(values.filter(Boolean));
        setDraft(stored.draft);
        saved.current = JSON.stringify({
          ...stored.draft,
          referenceIds: values.filter(Boolean).map((a: Asset) => a.id),
        });
      } else saved.current = latest.current;
      conflict.current = false;
      setReady(true);
      setSaveStatus("草稿已儲存");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      hydrating.current = false;
    }
  }
  useEffect(() => {
    if (active && !ready) void hydrate();
  }, [active, ready]);
  useEffect(() => {
    if (!ready || encoded === saved.current || conflict.current) return;
    setSaveStatus("正在儲存描述…");
    const timer = setTimeout(() => {
      serial.current = serial.current
        .catch(() => {})
        .then(async () => {
          const snapshot = latest.current;
          if (snapshot === saved.current || conflict.current) return;
          try {
            const r = await api("/creation/drafts/" + kind, {
              method: "PUT",
              body: JSON.stringify({
                expectedRevision: version.current,
                draft: JSON.parse(snapshot),
              }),
            });
            version.current = r.revision;
            saved.current = snapshot;
            setSaveStatus(
              latest.current === snapshot ? "草稿已儲存" : "正在儲存描述…",
            );
          } catch (e) {
            if ((e as any).status === 409) conflict.current = true;
            setError((e as Error).message);
            setSaveStatus("描述尚未儲存");
          }
        });
    }, 600);
    return () => clearTimeout(timer);
  }, [encoded, ready]);
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (ready && latest.current !== saved.current) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    addEventListener("beforeunload", handler);
    return () => removeEventListener("beforeunload", handler);
  }, [ready]);
  function chooseAsset(a: Asset, edit = false) {
    if (tab === "works" && !edit) {
      setResult(a);
      setPicker(false);
      return;
    }
    if (
      edit &&
      !(
        (kind === "image" &&
          ["image", "animated-image", "icon"].includes(a.type)) ||
        (kind === "video" && ["video","sequence"].includes(a.type)) ||
        (kind === "model" && ["model", "video"].includes(a.type))
      )
    ) {
      setError(
        "請選擇" +
          (kind === "image"
            ? "圖片或動態圖片"
            : kind === "video"
              ? "影片；圖片製作動畫請切換至「生成」"
              : "三維模型或產品動畫影片"),
      );
      return;
    }
    setRefs([a]);
    setPicker(false);
    setResult(null);
    setError("");
    if (edit) setTab("edit");
    setDraft((d: any) => ({
      ...d,
      options: {},
      name: a.name + " · 編輯",
      referenceIds: [a.id],
    }));
    setEnd(4);
    if(a.type==='sequence'){
      const d=Number(a.meta.duration)||4;setDuration(d);setEnd(Math.min(d,30));
    }
    setCropMode(false);
  }
  useEffect(() => {
    if (seedAsset && seedAsset.id !== seedId.current && ready) {
      seedId.current = seedAsset.id;
      chooseAsset(seedAsset, true);
    }
  }, [seedAsset?.id, ready]);
  async function refresh() {
    try {
      const all = await api("/production/jobs");
      setJobs(
        all.filter(
          (j: any) =>
            (j.studioKind ||
              (["product", "analyze"].includes(j.kind)
                ? "model"
                : j.kind === "video"
                  ? "video"
                  : "image")) === kind,
        ),
      );
    } catch (e) {
      setError((e as Error).message);
    }
  }
  useEffect(() => {
    if (!active) return;
    void refresh();
    const timer = setInterval(refresh, 1800);
    return () => clearInterval(timer);
  }, [active]);
  useEffect(() => {
    if (!active || !picker) return;
    let valid = true;
    const timer = setTimeout(() => {
      api(
        "/materials?" +
          new URLSearchParams({ type: pickType, q: search, limit: "60" }),
      )
        .then((data) => {
          if (valid)
            setItems(
              data.items.filter(
                (a: Asset) =>
                  kind !== "model" ||
                  pickType !== "model" ||
                  a.meta.modelSrc ||
                  /\.(glb|obj|stl)$/.test(a.path),
              ),
            );
        })
        .catch((e) => setError(e.message));
    }, 150);
    return () => {
      valid = false;
      clearTimeout(timer);
    };
  }, [picker, pickType, search, active]);
  async function upload(files: FileList | File[] | null) {
    if (!files) return;
    setBusy(true);
    setError("");
    try {
      const added: Asset[] = [];
      for (const f of Array.from(files).slice(0, 12))
        added.push(await uploadMaterial(api, f));
      setRefs((r) => [...r, ...added].slice(0, 12));
      if (tab === "edit" && added[0]) chooseAsset(added[0], true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const primary = refs[0],
    isModel = primary?.type === "model",
    imageEdit =
      kind === "image" &&
      !!primary &&
      ["image", "animated-image", "icon"].includes(primary.type),
    modelEdit = kind === "model" && isModel;
  const options = draft.options || {},
    parts =
      primary?.meta.analysis?.parts ||
      jobs.find((j) => j.analysis && j.referenceIds.includes(primary?.id))
        ?.analysis?.parts ||
      [];
  async function start(analyze = false) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      let mode = tab === "edit" ? "local" : draft.mode,
        jobKind =
          kind === "model"
            ? "product"
            : kind === "video"
              ? "video"
              : draft.format,
        opts = { ...options };
      if (tab === "edit") {
        jobKind = modelEdit ? "product" : imageEdit ? "image-edit" : "video";
        if (jobKind === "video")
          opts.duration = Math.max(
            0.25,
            Math.min(30, (end - (options.start || 0)) / (options.speed || 1)),
          );
      }
      if (kind === "model" && mode === "web") jobKind = "video";
      if (analyze) {
        mode = "local";
        jobKind = "analyze";
        opts = { width: 640, height: 360 };
      }
      if (mode === "local" && !primary)
        throw new Error("先加入來源素材，再開始製作。");
      if (mode === "web" && !draft.prompt.trim())
        throw new Error("請先描述想生成的畫面。");
      const job = await api("/production/jobs", {
        method: "POST",
        body: JSON.stringify({
          studioKind: kind,
          mode,
          kind: jobKind,
          name: draft.name || config.title,
          prompt:
            draft.prompt || (imageEdit ? "圖片調整" : "依目前設定製作動畫"),
          referenceIds: refs.map((a) => a.id),
          options: opts,
        }),
      });
      setSelectedJob(job.id);
      await refresh();
      if(mode==='web'){
        if(gemini){try{await gemini.run(job.id);setNotice('已送往內建 Gemini，結果會自動回到作品與素材庫。');}catch(e){setError((e as Error).message);setGeminiOpen(true);}}
        else setNotice('需求已保存；請使用桌面工作台連接 Gemini。');
        return;
      }
      setNotice(
        mode === "web"
          ? "描述已準備好，下一步開啟 Gemini。"
          : "開始製作，完成後會自動加入素材庫。",
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function showResult(job: any) {
    try {
      const a = await api("/materials/" + job.resultId);
      setResult(a);
      setSelectedJob(job.id);
    } catch (e) {
      setError((e as Error).message);
    }
  }
  useEffect(() => {
    const job = jobs.find((j) => j.id === selectedJob);
    if (
      job?.status === "completed" &&
      job.resultId &&
      result?.id !== job.resultId
    )
      void showResult(job);
  }, [jobs, selectedJob]);
  async function importResult(job: any, f: File | undefined) {
    if (!f) return;
    setBusy(true);
    setError("");
    try {
      const a = await uploadMaterial(api, f, {
        source: "https://gemini.google.com/",
      });
      await api("/production/jobs/" + job.id + "/result", {
        method: "POST",
        body: JSON.stringify({
          assetId: a.id,
          source: "https://gemini.google.com/",
        }),
      });
      setSelectedJob(job.id);
      await refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function openGemini(job: any) {
    setSelectedJob(job.id);setGeminiOpen(true);
  }
  async function recipe(a: Asset) {
    const parent = a.meta.parentIds?.[0];
    if (!parent) return;
    try {
      const original = await api("/materials/" + parent);
      chooseAsset(original, true);
      setDraft((d: any) => ({
        ...d,
        prompt: a.meta.prompt || "",
        options: a.meta.recipe || {},
        name: a.name + " · 調整",
      }));
      setResult(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }
  function cropPoint(e: React.PointerEvent) {
    const rect = image.current?.getBoundingClientRect();
    if (!rect) return null;
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
    };
  }
  function cropDown(e: React.PointerEvent) {
    if (!cropMode) return;
    const p = cropPoint(e);
    if (!p) return;
    cropStart.current = p;
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function cropMove(e: React.PointerEvent) {
    if (!cropStart.current) return;
    const p = cropPoint(e);
    if (!p) return;
    const origin = cropStart.current;
    option("crop", {
      left: Math.floor(Math.min(origin.x, p.x) * imageDimensions.width),
      top: Math.floor(Math.min(origin.y, p.y) * imageDimensions.height),
      width: Math.max(
        1,
        Math.floor(Math.abs(p.x - origin.x) * imageDimensions.width),
      ),
      height: Math.max(
        1,
        Math.floor(Math.abs(p.y - origin.y) * imageDimensions.height),
      ),
    });
  }
  const crop = options.crop;
  const cropStyle = crop
    ? {
        left: (crop.left / imageDimensions.width) * 100 + "%",
        top: (crop.top / imageDimensions.height) * 100 + "%",
        width: (crop.width / imageDimensions.width) * 100 + "%",
        height: (crop.height / imageDimensions.height) * 100 + "%",
      }
    : {};
  const selected = jobs.find((j) => j.id === selectedJob) || jobs[0];
  return (
    <div
      className={"creation-workspace creation-" + kind}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes("Files")) e.preventDefault();
      }}
      onDrop={(e) => {
        if (e.dataTransfer.files.length) {
          e.preventDefault();
          e.stopPropagation();
          void upload(e.dataTransfer.files);
        }
      }}
    >
      <header className="creation-heading">
        <div>
          <span className="creation-eyebrow">
            {kind === "image"
              ? "IMAGE STUDIO"
              : kind === "video"
                ? "VIDEO STUDIO"
                : "PRODUCT ANIMATION"}
          </span>
          <h1>{config.title}</h1>
        </div>
        <nav aria-label={config.title + "功能"}>
          <button onClick={()=>setGeminiOpen(true)}>連接 Gemini</button>
          {[
            ["generate", "生成"],
            ["edit", "編輯"],
            ["works", "作品"],
          ].map(([id, label]) => (
            <button
              key={id}
              className={tab === id ? "active" : ""}
              onClick={() => {
                setTab(id);
                setResult(null);
              }}
            >
              {label}
            </button>
          ))}
        </nav>
        <span className="creation-save-status">{saveStatus}</span>
      </header>
      {draft.mode==='web'&&<div className="gemini-connection-status" role="status"><span>{geminiStatus.message||'連接 Gemini 後，即可在此送出需求並接收結果。'}</span><button onClick={()=>setGeminiOpen(true)}>查看連線</button>{geminiStatus.jobId&&<button onClick={()=>void gemini?.cancel()}>停止接收</button>}</div>}
      {kind==='image'&&<GeminiImageBatch api={api} sessionActive={sessionActive} onRunning={setBusy}/>}
      <div className="creation-body">
        <main className="creation-main">
          {error && (
            <div role="alert" className="creation-error">
              <span>{error}</span>
              <button
                onClick={() =>
                  download(
                    new Blob([draft.prompt], { type: "text/plain" }),
                    "生成描述.txt",
                  )
                }
              >
                下載描述
              </button>
              {conflict.current && (
                <button
                  onClick={() => {
                    setReady(false);
                    void hydrate();
                  }}
                >
                  載入最新草稿
                </button>
              )}
              <button onClick={() => setError("")}>關閉</button>
            </div>
          )}
          {tab === "generate" && (
            <>
              <section className="creation-welcome">
                <div className="creation-symbol">
                  {kind === "image" ? (
                    <ImageIcon />
                  ) : kind === "video" ? (
                    <Film />
                  ) : (
                    <Box />
                  )}
                </div>
                <h2>{config.question}</h2>
                <p>{config.caption}</p>
              </section>
              <div className="creation-suggestions">
                {config.suggestions.map((s) => (
                  <button key={s} onClick={() => set("prompt", s)}>
                    {s}
                  </button>
                ))}
              </div>
            </>
          )}
          {tab === "edit" && !primary && (
            <div className="creation-empty">
              <h2>選一份素材，開始編輯</h2>
              <p>
                {kind === "image"
                  ? "裁切、旋轉與調色。"
                  : kind === "model"
                    ? "調整模型動作，或剪輯已生成的產品動畫。"
                    : "剪輯時間、速度、字幕與聲音。"}
              </p>
              <button
                className="creation-primary"
                onClick={() => setPicker(true)}
              >
                從素材庫選擇
              </button>
              <button onClick={() => file.current?.click()}>匯入檔案</button>
            </div>
          )}
          {tab !== "works" && primary && (
            <div className="creation-reference-strip">
              {refs.map((a, i) => (
                <div key={a.id}>
                  {["image", "animated-image", "icon"].includes(a.type) ? (
                    <img src={a.path} alt="" />
                  ) : (
                    <span>{a.type === "model" ? "◇" : "▶"}</span>
                  )}
                  <span>
                    {i === 0 ? "主要來源 · " : ""}
                    {a.name}
                  </span>
                  <button
                    aria-label={"移除參考 " + a.name}
                    onClick={() =>
                      setRefs((r) => r.filter((x) => x.id !== a.id))
                    }
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}
          {tab === "edit" && primary && (
            <div className="creation-edit-layout">
              <section className="creation-edit-preview">
                <header>
                  <strong>{primary.name}</strong>
                  <button onClick={() => setPicker((v) => !v)}>更換素材</button>
                </header>
                {modelEdit ? (
                  <>
                    <div className="creation-model-view">
                      <ThreeScene
                        modelSrc={primary.meta.modelSrc}
                        model={primary.meta.model || "edge"}
                        rotate={false}
                        explode={
                          ["explode", "explode-assemble", "sequence"].includes(
                            options.operation,
                          )
                            ? (options.distance ?? 0.8)
                            : 0
                        }
                        progress={modelPreview}
                      />
                    </div>
                    <label className="creation-range">
                      互動預覽
                      <input
                        aria-label="模型預覽位置"
                        type="range"
                        min={0}
                        max={1}
                        step={0.01}
                        value={modelPreview}
                        onChange={(e) => setModelPreview(+e.target.value)}
                      />
                    </label>
                  </>
                ) : imageEdit ? (
                  <div
                    className={
                      "creation-image-stage " + (cropMode ? "cropping" : "")
                    }
                    onPointerDown={cropDown}
                    onPointerMove={cropMove}
                    onPointerUp={() => {
                      cropStart.current = null;
                    }}
                    onPointerCancel={() => {
                      cropStart.current = null;
                    }}
                  >
                    <div className="creation-image-wrap">
                      <img
                        ref={image}
                        src={primary.path}
                        alt={primary.name}
                        onLoad={(e) =>
                          setImageDimensions({
                            width: e.currentTarget.naturalWidth,
                            height: e.currentTarget.naturalHeight,
                          })
                        }
                        style={{
                          filter: `brightness(${options.brightness ?? 1}) saturate(${options.saturation ?? 1})`,
                          transform: cropMode ? "none" : `rotate(${options.rotate || 0}deg) scaleX(${options.flop ? -1 : 1})`,
                        }}
                      />
                      {crop && (
                        <div
                          className="creation-crop-selection"
                          style={cropStyle}
                        />
                      )}
                    </div>
                  </div>
                ) : (
                  <>
                    {primary.type==='sequence' ? <SequencePreview asset={primary} time={options.start || 0}/> : <video
                      ref={video}
                      className="creation-video-player"
                      src={primary.path}
                      controls
                      onLoadedMetadata={(e) => {
                        const d = e.currentTarget.duration;
                        if (Number.isFinite(d)) {
                          setDuration(d);
                          setEnd(
                            Math.min(
                              d,
                              draft.trimEnd || (options.start || 0) + 30 * (options.speed || 1),
                            ),
                          );
                        }
                      }}
                    />}
                    <div className="creation-trim">
                      <label>
                        開始 {Number(options.start || 0).toFixed(1)} 秒
                        <input
                          aria-label="剪輯開始"
                          type="range"
                          min={0}
                          max={Math.max(0, duration - 0.25)}
                          step={0.1}
                          value={options.start || 0}
                          onChange={(e) => {
                            option("start", +e.target.value);
                            if (video.current)
                              video.current.currentTime = +e.target.value;
                            setEnd((v) => Math.max(v, +e.target.value + 0.25));
                          }}
                        />
                      </label>
                      <label>
                        結束 {end.toFixed(1)} 秒
                        <input
                          aria-label="剪輯結束"
                          type="range"
                          min={(options.start || 0) + 0.25}
                          max={duration}
                          step={0.05}
                          value={end}
                          onChange={(e) => {
                            setEnd(+e.target.value);
                            setDraft((d: any) => ({...d,trimEnd:+e.target.value}));
                            if (video.current)
                              video.current.currentTime = +e.target.value;
                          }}
                        />
                      </label>
                      <span>
                        選取{" "}
                        {Math.max(
                          0.25,
                          (end - (options.start || 0)) / (options.speed || 1),
                        ).toFixed(1)}{" "}
                        秒 · 單次最多輸出 30 秒
                      </span>
                    </div>
                  </>
                )}
              </section>
              <aside className="creation-edit-tools">
                <h3>
                  {modelEdit ? "動畫設定" : imageEdit ? "圖片調整" : "影片調整"}
                </h3>
                {modelEdit ? (
                  <>
                    <Select
                      label="產品動作"
                      value={options.operation || "rotate"}
                      onChange={(v) => option("operation", v)}
                      options={[
                        ["rotate", "旋轉展示"],
                        ["orbit", "鏡頭環繞"],
                        ["explode", "分解"],
                        ["explode-assemble", "分解後回組"],
                        ["assemble", "組合"],
                        ["sequence", "依序分解"],
                        ["operate", "零件運作"],
                      ]}
                    />
                    <NumberField
                      label="分解距離"
                      value={options.distance ?? 0.8}
                      min={0}
                      max={4}
                      step={0.1}
                      onChange={(v) => option("distance", v)}
                    />
                    <NumberField
                      label="時長（秒）"
                      value={options.duration ?? 4}
                      min={0.25}
                      max={30}
                      step={0.25}
                      onChange={(v) => option("duration", v)}
                    />
                    <Input
                      label="背景顏色"
                      type="color"
                      value={options.background || "#edf1f3"}
                      onChange={(v) => option("background", v)}
                    />
                    <button onClick={() => void start(true)} disabled={busy}>
                      分析零件
                    </button>
                    {parts.length > 0 && (
                      <details>
                        <summary>個別零件動作 · {parts.length}</summary>
                        {parts.map((part: any) => (
                          <div className="creation-part" key={part.id}>
                            <Toggle
                              label={part.name || part.id}
                              value={
                                options.parts?.find(
                                  (p: any) => p.id === part.id,
                                )?.selected ?? true
                              }
                              onChange={(value) =>
                                option(
                                  "parts",
                                  parts.map((p: any) => {
                                    const old = options.parts?.find(
                                      (r: any) => r.id === p.id,
                                    ) || {
                                      id: p.id,
                                      selected: true,
                                      enabled: true,
                                    };
                                    return p.id === part.id
                                      ? {
                                          ...old,
                                          selected: value,
                                          enabled: value,
                                        }
                                      : old;
                                  }),
                                )
                              }
                            />
                          </div>
                        ))}
                      </details>
                    )}
                  </>
                ) : imageEdit ? (
                  <>
                    <div className="creation-tool-buttons">
                      <button
                        aria-pressed={cropMode}
                        onClick={() => setCropMode((v) => !v)}
                      >
                        <Scissors size={16} />
                        裁切
                      </button>
                      <button
                        onClick={() =>
                          option("rotate", ((options.rotate || 0) + 90) % 360)
                        }
                      >
                        <RotateCw size={16} />
                        旋轉
                      </button>
                      <button onClick={() => option("flop", !options.flop)}>
                        <FlipHorizontal size={16} />
                        翻轉
                      </button>
                    </div>
                    {cropMode && (
                      <p className="muted">在圖片上拖出要保留的範圍。</p>
                    )}
                    {crop && (
                      <button onClick={() => option("crop", null)}>
                        取消裁切
                      </button>
                    )}
                    <label className="creation-range">
                      亮度
                      <input
                        aria-label="圖片亮度"
                        type="range"
                        min={0.1}
                        max={3}
                        step={0.05}
                        value={options.brightness ?? 1}
                        onChange={(e) => option("brightness", +e.target.value)}
                      />
                    </label>
                    <label className="creation-range">
                      飽和度
                      <input
                        aria-label="圖片飽和度"
                        type="range"
                        min={0}
                        max={3}
                        step={0.05}
                        value={options.saturation ?? 1}
                        onChange={(e) => option("saturation", +e.target.value)}
                      />
                    </label>
                    <NumberField
                      label="輸出寬度"
                      value={options.width ?? 1600}
                      min={32}
                      max={4096}
                      onChange={(v) => option("width", v)}
                    />
                  </>
                ) : (
                  <>
                    <Select
                      label="播放速度"
                      value={String(options.speed || 1)}
                      onChange={(v) => option("speed", +v)}
                      options={[
                        ["0.5", "0.5 倍"],
                        ["1", "正常"],
                        ["1.5", "1.5 倍"],
                        ["2", "2 倍"],
                      ]}
                    />
                    <Input
                      label="字幕"
                      value={options.caption || ""}
                      onChange={(v) => option("caption", v)}
                    />
                    <Toggle
                      label="靜音"
                      value={options.mute !== false}
                      onChange={(v) => option("mute", v)}
                    />
                    <Toggle
                      label="倒放"
                      value={!!options.reverse}
                      onChange={(v) => option("reverse", v)}
                    />
                    <label className="creation-range">
                      影片亮度
                      <input
                        aria-label="影片亮度"
                        type="range"
                        min={-0.5}
                        max={0.5}
                        step={0.05}
                        value={options.brightness || 0}
                        onChange={(e) => option("brightness", +e.target.value)}
                      />
                    </label>
                  </>
                )}
                <Input
                  label="另存名稱"
                  value={draft.name}
                  onChange={(v) => set("name", v)}
                />
                <button
                  className="creation-primary"
                  disabled={busy || !ready}
                  onClick={() => void start()}
                >
                  另存新素材
                </button>
                <p className="creation-note">原始素材保留，調整後另存。</p>
              </aside>
            </div>
          )}
          {picker && (
            <section className="creation-picker">
              <header>
                <h3>選擇來源素材</h3>
                <button onClick={() => setPicker(false)}>收起</button>
              </header>
              <div className="creation-picker-search">
                <input
                  aria-label="搜尋製作素材"
                  placeholder="搜尋名稱…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                <select
                  aria-label="製作素材類型"
                  value={pickType}
                  onChange={(e) => setPickType(e.target.value)}
                >
                  <option value="image">圖片</option>
                  <option value="animated-image">動態圖片</option>
                  <option value="video">影片</option>
                  <option value="model">三維模型</option>
                </select>
              </div>
              <div className="creation-asset-grid">
                {items.map((a) => (
                  <button
                    key={a.id}
                    onClick={() => chooseAsset(a, tab === "edit")}
                  >
                    {["image", "animated-image"].includes(a.type) ? (
                      <img src={a.path} alt="" />
                    ) : a.meta.cover ? (
                      <img src={a.meta.cover} alt="" />
                    ) : (
                      <span>{a.type === "model" ? "◇" : "▶"}</span>
                    )}
                    <strong>{a.name}</strong>
                  </button>
                ))}
              </div>
            </section>
          )}
          {tab === "generate" && (
            <section className="creation-composer">
              <textarea
                aria-label={config.title + "描述"}
                disabled={!ready}
                placeholder={config.caption}
                value={draft.prompt}
                onChange={(e) => set("prompt", e.target.value)}
                onPaste={e=>{if(e.clipboardData.files.length){e.preventDefault();void upload(e.clipboardData.files);}}}
                onKeyDown={(e) => {
                  if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                    e.preventDefault();
                    void start();
                  }
                }}
              />
              <div className="creation-composer-footer">
                <button
                  onClick={() => file.current?.click()}
                  title="加入參考檔案"
                >
                  <Paperclip size={17} />
                  加入參考
                </button>
                <button onClick={() => setPicker((v) => !v)}>選擇素材</button>
                <select
                  aria-label="生成方式"
                  value={draft.mode}
                  onChange={(e) => set("mode", e.target.value)}
                >
                  {kind === "model" ? (
                    <>
                      <option value="local">依模型渲染</option>
                      <option value="web">Gemini 概念動畫</option>
                    </>
                  ) : (
                    <>
                      <option value="web">Gemini 網頁協作</option>
                      {kind === "video" && (
                        <option value="local">本機鏡頭動畫</option>
                      )}
                    </>
                  )}
                </select>
                {kind === "image" && (
                  <select
                    aria-label="圖片輸出類型"
                    value={draft.format}
                    onChange={(e) => set("format", e.target.value)}
                  >
                    <option value="image">靜態圖片</option>
                    <option value="animated-image">動態 GIF</option>
                  </select>
                )}
                <button
                  className="creation-send"
                  aria-label="開始生成"
                  disabled={
                    busy || !ready || (!draft.prompt.trim() && !primary)
                  }
                  onClick={() => void start()}
                >
                  <ArrowUp size={20} />
                </button>
              </div>
              <details>
                <summary>更多設定</summary>
                <div className="creation-more-settings">
                  <Input
                    label="作品名稱"
                    value={draft.name}
                    onChange={(v) => set("name", v)}
                  />
                  {draft.mode === "local" && (
                    <>
                      <NumberField
                        label="時長（秒）"
                        value={options.duration ?? 4}
                        min={0.25}
                        max={30}
                        step={0.25}
                        onChange={(v) => option("duration", v)}
                      />
                      <Select
                        label="輸出尺寸"
                        value={String(options.width || 960)}
                        onChange={(v) =>
                          setDraft((d: any) => ({
                            ...d,
                            options: {
                              ...d.options,
                              width: +v,
                              height: (+v * 9) / 16,
                            },
                          }))
                        }
                        options={[
                          ["320", "320×180 · 快速測試"],
                          ["960", "960×540"],
                          ["1280", "1280×720"],
                          ["1920", "1920×1080"],
                        ]}
                      />
                      <NumberField
                        label="每秒影格"
                        value={options.fps ?? 24}
                        min={4}
                        max={30}
                        onChange={(v) => option("fps", v)}
                      />
                    </>
                  )}
                </div>
              </details>
              <p className="creation-note">
                {draft.mode === "web"
                  ? "在系統內連接 Gemini，再送出描述與參考檔案。結果下載後自動加入作品及素材庫。"
                  : "依來源與動作設定製作，完成後自動加入素材庫。"}
                {kind === "model" &&
                  " 只有圖片時，請使用 Gemini 概念動畫；分解需要多零件模型。"}
              </p>
            </section>
          )}
          {notice && (
            <p role="status" className="creation-notice">
              {notice}
            </p>
          )}
          {tab === "works" && (
            <section className="creation-works">
              <h2>{config.title}作品</h2>
              <button onClick={() => setPicker((v) => !v)}>
                從素材庫選擇作品
              </button>
              <div className="creation-work-grid">
                {jobs
                  .filter((j) => j.status === "completed")
                  .map((job) => (
                    <button key={job.id} onClick={() => void showResult(job)}>
                      <span>
                        {kind === "image" ? "▧" : kind === "video" ? "▶" : "◇"}
                      </span>
                      <strong>{job.name}</strong>
                      <small>
                        {new Date(job.updated).toLocaleString("zh-TW")}
                      </small>
                    </button>
                  ))}
              </div>
              {!jobs.some((j) => j.status === "completed") && (
                <p className="muted">
                  製作完成後，作品會保留在這裡，也會加入素材庫。
                </p>
              )}
            </section>
          )}
          {result && (
            <section className="creation-result">
              <header>
                <div>
                  <span className="creation-eyebrow">已完成並加入素材庫</span>
                  <h3>{result.name}</h3>
                </div>
                <div>
                  <button
                    onClick={() => {
                      chooseAsset(result, true);
                      setResult(null);
                    }}
                  >
                    繼續編輯
                  </button>
                  {result.meta.recipe && kind === "model" && (
                    <button onClick={() => void recipe(result)}>
                      調整原始模型動作
                    </button>
                  )}
                  <button
                    className="creation-primary"
                    onClick={() => onUse(result)}
                  >
                    帶回網頁設計
                  </button>
                </div>
              </header>
              <AssetPreview asset={result} />
            </section>
          )}
          <input
            ref={file}
            type="file"
            hidden
            multiple
            accept="image/*,video/mp4,video/webm,.glb,.obj,.stl"
            onChange={(e) => void upload(e.target.files)}
          />
        </main>
        <aside className="creation-history">
          <header>
            <h3>製作紀錄</h3>
            <button
              onClick={() => {
                setResult(null);
                setSelectedJob(null);
                setTab("generate");
              }}
            >
              ＋新描述
            </button>
          </header>
          {jobs.map((job) => (
            <article
              key={job.id}
              className={selected?.id === job.id ? "active" : ""}
              onClick={() => {
                setSelectedJob(job.id);
                if (job.resultId) void showResult(job);
              }}
            >
              <small>{statusLabels[job.status]}</small>
              <strong>{job.name}</strong>
              <p>{job.prompt}</p>
              {["queued", "analyzing", "rendering"].includes(job.status) && (
                <progress max={100} value={job.progress} />
              )}{" "}
              {job.error && <p className="creation-error-text">{job.error}</p>}
              {job.status === "awaiting_web_result" && (
                <div className="creation-web-steps">
                  <button
                    className="creation-primary"
                    onClick={(e) => {
                      e.stopPropagation();
                      void openGemini(job);
                    }}
                  >
                    查看內建 Gemini
                  </button>
                  <button disabled={!gemini||busy} onClick={async e=>{e.stopPropagation();try{await gemini.run(job.id);}catch(error){setError((error as Error).message);setGeminiOpen(true);}}}>{job.webConversation?'接收原對話結果':'送出此需求'}</button>
                  {job.referenceIds.length > 0 && (
                    <button
                      onClick={async (e) => {
                        e.stopPropagation();
                        try {
                          download(
                            await getDownload(
                              "/production/jobs/" + job.id + "/references",
                            ),
                            "生成參考.zip",
                          );
                        } catch (error) {
                          setError((error as Error).message);
                        }
                      }}
                    >
                      下載參考檔案
                    </button>
                  )}
                  <label className="creation-import-result">
                    手動匯入結果
                    <input
                      type="file"
                      accept="image/*,video/mp4,video/webm"
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) =>
                        void importResult(job, e.target.files?.[0])
                      }
                    />
                  </label>
                  <details onClick={(e) => e.stopPropagation()}>
                    <summary>生成描述</summary>
                    <textarea
                      aria-label="可複製生成描述"
                      readOnly
                      value={job.brief}
                    />
                  </details>
                </div>
              )}
              {job.resultId && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    void showResult(job);
                  }}
                >
                  預覽作品
                </button>
              )}
              {!["completed", "failed", "cancelled"].includes(job.status) && (
                <button
                  onClick={async (e) => {
                    e.stopPropagation();
                    await api("/production/jobs/" + job.id + "/cancel", {
                      method: "POST",
                      body: "{}",
                    });
                    void refresh();
                  }}
                >
                  取消
                </button>
              )}
            </article>
          ))}
        </aside>
      </div>
      {active&&geminiOpen&&<GeminiPanel close={()=>setGeminiOpen(false)}/>}
    </div>
  );
}
function AssetPreview({ asset }: { asset: Asset }) {
  if (asset.type === "sequence") return <SequencePreview asset={asset} time={0}/>;
  if (asset.type === "video") return <video controls src={asset.path} />;
  if (asset.type === "model")
    return (
      <div className="creation-model-view">
        <ThreeScene
          modelSrc={asset.meta.modelSrc}
          model={asset.meta.model || "edge"}
          rotate
        />
      </div>
    );
  return <img src={asset.path} alt={asset.name} />;
}
function SequencePreview({asset,time}:{asset:Asset;time:number}){
  const frames=(asset.meta.frames || []) as string[],duration=Number(asset.meta.duration)||4;
  const [position,setPosition]=useState(time),[playing,setPlaying]=useState(false);
  useEffect(()=>{setPosition(time);setPlaying(false);},[time,asset.id]);
  useEffect(()=>{if(!playing)return;const started=performance.now(),start=position;const timer=window.setInterval(()=>setPosition((start+(performance.now()-started)/1000)%duration),40);return()=>clearInterval(timer);},[playing,asset.id,duration]);
  return <div className="creation-sequence-preview"><img className="creation-video-player" src={frames[Math.min(frames.length-1,Math.floor(position/duration*frames.length))] || asset.path} alt={asset.name}/><div><button onClick={()=>setPlaying(v=>!v)}>{playing?'暫停':'播放完整動畫'}</button><input aria-label="動畫播放位置" type="range" min={0} max={duration} step={.04} value={position} onChange={e=>{setPlaying(false);setPosition(+e.target.value);}}/><span>{position.toFixed(1)} / {duration.toFixed(1)} 秒</span></div></div>;
}
