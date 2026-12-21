import { useEffect, useState } from "react";
import {
  Input,
  Select,
  TextArea,
  NumberField,
  Toggle,
  JsonField,
} from "./Fields";
import { productOperations } from "../shared/production.mjs";
import type { Asset } from "../shared/types";
export type Api = (path: string, options?: RequestInit) => Promise<any>;
export async function uploadMaterial(api: Api, file: File, extra: any = {}) {
  const data = await new Promise<string>((yes, no) => {
    const reader = new FileReader();
    reader.onload = () => yes(reader.result as string);
    reader.onerror = no;
    reader.readAsDataURL(file);
  });
  return api("/upload", {
    method: "POST",
    body: JSON.stringify({
      name: file.name,
      data: data.replace(
        /^data:;base64,/,
        "data:application/octet-stream;base64,",
      ),
      license: "自有素材",
      ...extra,
    }),
  });
}
export function ProductionStudio({
  api,
  asset,
  onResult,
  getDownload,
}: {
  api: Api;
  asset: Asset | null;
  onResult: (a: Asset) => void;
  getDownload: (p: string) => Promise<Blob>;
}) {
  const [mode, setMode] = useState("local"),
    [kind, setKind] = useState(
      asset?.type === "model"
        ? "product"
        : asset?.type === "video"
          ? "video"
          : "image-edit",
    ),
    [prompt, setPrompt] = useState("產品緩慢旋轉一圈，4 秒，淺灰背景。"),
    [name, setName] = useState("我的生成素材"),
    [refs, setRefs] = useState<Asset[]>(asset ? [asset] : []),
    [jobs, setJobs] = useState<any[]>([]),
    [caps, setCaps] = useState<any>({}),
    [options, setOptions] = useState<any>({}),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [source, setSource] = useState("https://gemini.google.com/");
  async function refresh() {
    try {
      setJobs(await api("/production/jobs"));
    } catch (e) {
      setError((e as Error).message);
    }
  }
  useEffect(() => {
    api("/production/capabilities")
      .then(setCaps)
      .catch(() => {});
    void refresh();
    const timer = setInterval(refresh, 3000);
    return () => clearInterval(timer);
  }, []);
  const change = (key: string, value: any) =>
    setOptions((o: any) => ({ ...o, [key]: value }));
  async function start() {
    setBusy(true);
    setError("");
    try {
      await api("/production/jobs", {
        method: "POST",
        body: JSON.stringify({
          mode,
          kind,
          name,
          prompt,
          referenceIds: refs.map((a) => a.id),
          options,
        }),
      });
      await refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function upload(files: FileList | null) {
    if (!files) return;
    setBusy(true);
    try {
      const items: Asset[] = [];
      for (const f of Array.from(files).slice(0, 12))
        items.push(await uploadMaterial(api, f));
      setRefs((r) => [...r, ...items].slice(0, 12));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function importResult(job: any, file: File | undefined) {
    if (!file) return;
    setBusy(true);
    try {
      const a = await uploadMaterial(api, file, { source });
      await api("/production/jobs/" + job.id + "/result", {
        method: "POST",
        body: JSON.stringify({ assetId: a.id, source }),
      });
      onResult(a);
      await refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const download = (blob: Blob, name: string) => {
    const href = URL.createObjectURL(blob),
      a = document.createElement("a");
    a.href = href;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
  };
  return (
    <div className="production-studio">
      <section className="production-form">
        <div className="material-kicker">MEDIA STUDIO</div>
        <h3>素材生成與編輯</h3>
        <p className="muted">
          本機渲染與 Gemini 網頁協作。每個結果各保存一份素材，編輯另存版本。
        </p>
        <div className="material-form-grid">
          <Select
            label="製作方式"
            value={mode}
            options={[
              ["local", "本機渲染／編輯"],
              ["web", "Gemini 網頁協作"],
            ]}
            onChange={(v) => {
              setMode(v);
              setKind(v === "web" ? "image" : "video");
              setOptions({});
            }}
          />
          <Select
            label="素材類型"
            value={kind}
            onChange={(v) => {
              setKind(v);
              setOptions({});
            }}
            options={
              mode === "web"
                ? [
                    ["image", "靜態圖片"],
                    ["animated-image", "動態圖片／GIF"],
                    ["video", "動畫影片"],
                  ]
                : [
                    ["product", "產品三維動畫"],
                    ["analyze", "分析零件與模型預覽"],
                    ["video", "圖片鏡頭動畫／影片剪輯"],
                    ["animated-image", "動態 WebP"],
                    ["image-edit", "圖片編輯"],
                  ]
            }
          />
        </div>
        <Input label="結果名稱" value={name} onChange={setName} />
        <TextArea
          label="描述你要的畫面與動作"
          value={prompt}
          onChange={setPrompt}
        />
        {refs[0] && (
          <div className="production-source-preview">
            <small>來源預覽</small>
            {refs[0].type === "video" ? (
              <video controls src={refs[0].path} />
            ) : ["image", "animated-image", "icon"].includes(refs[0].type) ? (
              <img src={refs[0].path} alt={refs[0].name} />
            ) : refs[0].meta.cover ? (
              <img src={refs[0].meta.cover} alt={refs[0].name} />
            ) : (
              <p className="muted">
                模型可在素材庫完整預覽；分析後取得零件清單與封面。
              </p>
            )}
          </div>
        )}
        <div className="material-reference-list">
          {refs.map((a, i) => (
            <div key={a.id}>
              <span>
                {i === 0 ? "主要來源 · " : ""}
                {a.name}
              </span>
              <button
                onClick={() => setRefs((r) => r.filter((x) => x.id !== a.id))}
              >
                移除
              </button>
            </div>
          ))}
        </div>
        <label className="button file-button">
          加入圖片、影片或模型
          <input
            type="file"
            multiple
            accept="image/*,video/mp4,video/webm,.glb,.obj,.stl"
            onChange={(e) => void upload(e.target.files)}
          />
        </label>
        <small className="muted">
          本機使用第一份主要來源；其他參考檔供 Gemini 協作使用。
        </small>
        {mode === "web" ? (
          <div className="material-note">
            建立後可複製描述、下載參考檔並開啟已登入的
            Gemini。下載生成結果後回到任務匯入；匯入前會維持「等待網頁生成結果」。
          </div>
        ) : (
          <>
            {["product", "analyze"].includes(kind) ? (
              <>
                <p className="material-note">
                  GLB／OBJ／STL
                  可分析實際網格零件；分解需要多個零件。渲染圖片可改用鏡頭動畫，或交給
                  Gemini 製作概念動畫；不推斷隱藏工程結構。
                </p>
                <Select
                  label="動作（留空依描述解析）"
                  value={options.operation || ""}
                  onChange={(v) => change("operation", v || undefined)}
                  options={[
                    ["", "依描述解析"],
                    ...(productOperations as [string, string][]),
                  ]}
                />
                <div className="material-form-grid">
                  <NumberField
                    label="分解距離"
                    value={options.distance ?? 0.8}
                    min={0}
                    max={4}
                    step={0.1}
                    onChange={(v) => change("distance", v)}
                  />
                  <NumberField
                    label="旋轉圈數"
                    value={options.turns ?? 1}
                    min={0.05}
                    max={5}
                    step={0.05}
                    onChange={(v) => change("turns", v)}
                  />
                </div>
                <JsonField
                  label="零件動作（從分析結果複製零件 id）"
                  value={options.parts || []}
                  onApply={(v) => change("parts", v)}
                />
                <p className="muted">
                  零件支援 enabled、selected、direction
                  [x,y,z]、distanceScale、rotationAxis、angle、translation。
                </p>
              </>
            ) : kind === "image-edit" ? (
              <>
                <div className="material-form-grid">
                  <Select
                    label="旋轉"
                    value={String(options.rotate || 0)}
                    options={["0", "90", "180", "270"]}
                    onChange={(v) => change("rotate", +v)}
                  />
                  <NumberField
                    label="輸出寬度"
                    value={options.width ?? 1600}
                    min={32}
                    max={4096}
                    onChange={(v) => change("width", v)}
                  />
                  <NumberField
                    label="亮度"
                    value={options.brightness ?? 1}
                    min={0.1}
                    max={3}
                    step={0.1}
                    onChange={(v) => change("brightness", v)}
                  />
                  <NumberField
                    label="飽和度"
                    value={options.saturation ?? 1}
                    min={0}
                    max={3}
                    step={0.1}
                    onChange={(v) => change("saturation", v)}
                  />
                </div>
                <Toggle
                  label="水平翻轉"
                  value={!!options.flop}
                  onChange={(v) => change("flop", v)}
                />
                <JsonField
                  label="裁切像素（left、top、width、height；留 null 保留原圖）"
                  value={options.crop || null}
                  onApply={(v) => change("crop", v)}
                />
              </>
            ) : (
              <>
                <Select
                  label="圖片鏡頭"
                  value={options.motion || "zoom-in"}
                  options={[
                    ["zoom-in", "緩慢推近"],
                    ["zoom-out", "緩慢拉遠"],
                    ["pan-left", "向左平移"],
                    ["pan-right", "向右平移"],
                    ["still", "固定畫面"],
                  ]}
                  onChange={(v) => change("motion", v)}
                />
                <div className="material-form-grid">
                  <NumberField
                    label="來源起點（秒）"
                    value={options.start ?? 0}
                    min={0}
                    max={36000}
                    step={0.1}
                    onChange={(v) => change("start", v)}
                  />
                  <NumberField
                    label="速度"
                    value={options.speed ?? 1}
                    min={0.25}
                    max={4}
                    step={0.25}
                    onChange={(v) => change("speed", v)}
                  />
                  <NumberField
                    label="亮度調整"
                    value={options.brightness ?? 0}
                    min={-0.5}
                    max={0.5}
                    step={0.05}
                    onChange={(v) => change("brightness", v)}
                  />
                  <NumberField
                    label="對比"
                    value={options.contrast ?? 1}
                    min={0.2}
                    max={3}
                    step={0.1}
                    onChange={(v) => change("contrast", v)}
                  />
                  <NumberField
                    label="飽和度"
                    value={options.saturation ?? 1}
                    min={0}
                    max={3}
                    step={0.1}
                    onChange={(v) => change("saturation", v)}
                  />
                </div>
                <Input
                  label="字幕"
                  value={options.caption || ""}
                  onChange={(v) => change("caption", v)}
                />
                <Toggle
                  label="倒放"
                  value={!!options.reverse}
                  onChange={(v) => change("reverse", v)}
                />
                <Toggle
                  label="靜音"
                  value={options.mute !== false}
                  onChange={(v) => change("mute", v)}
                />
              </>
            )}
            {kind !== "image-edit" && (
              <div className="material-form-grid">
                <NumberField
                  label="時長（秒）"
                  value={options.duration ?? 4}
                  min={0.25}
                  max={30}
                  step={0.25}
                  onChange={(v) => change("duration", v)}
                />
                <Select
                  label="尺寸"
                  value={String(options.width || 960)}
                  options={[
                    ["320", "320 × 180 · 快速測試"],
                    ["960", "960 × 540"],
                    ["1280", "1280 × 720"],
                    ["1920", "1920 × 1080"],
                  ]}
                  onChange={(v) =>
                    setOptions((o: any) => ({
                      ...o,
                      width: +v,
                      height: (+v * 9) / 16,
                    }))
                  }
                />
                <NumberField
                  label="每秒影格"
                  value={options.fps ?? 24}
                  min={4}
                  max={30}
                  onChange={(v) => change("fps", v)}
                />
                <Input
                  label="背景顏色"
                  type="color"
                  value={options.background || "#edf1f3"}
                  onChange={(v) => change("background", v)}
                />
              </div>
            )}
            <small className="muted">
              本機工具：影片 {caps.ffmpeg ? "可用" : "未安裝"} · 三維渲染{" "}
              {caps.blender ? "可用" : "未安裝"}
            </small>
          </>
        )}
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <button
          className="primary"
          disabled={busy}
          onClick={() => void start()}
        >
          {busy
            ? "正在處理…"
            : mode === "web"
              ? "建立 Gemini 協作任務"
              : "開始製作"}
        </button>
      </section>
      <section className="production-jobs">
        <h3>製作紀錄</h3>
        {!jobs.length && (
          <p className="muted">完成的素材會出現在這裡及素材庫。</p>
        )}
        {jobs.map((job) => (
          <article key={job.id}>
            <div className="material-kicker">
              {
                (
                  {
                    awaiting_web_result: "等待網頁生成結果",
                    queued: "排隊中",
                    analyzing: "分析模型中",
                    rendering: "製作中",
                    completed: "已完成",
                    failed: "未完成",
                    cancelled: "已取消",
                  } as any
                )[job.status]
              }
            </div>
            <h4>{job.name}</h4>
            <p className="muted">{job.prompt}</p>
            {["rendering", "analyzing", "queued"].includes(job.status) && (
              <progress max={100} value={job.progress} />
            )}
            {job.error && <p className="error">{job.error}</p>}
            {job.analysis && (
              <details>
                <summary>
                  {job.analysis.meshCount} 個零件 ·{" "}
                  {job.analysis.triangleCount.toLocaleString()} 個三角形
                </summary>
                <pre>{JSON.stringify(job.analysis.parts, null, 2)}</pre>
                <button
                  onClick={() =>
                    setOptions((o: any) => ({
                      ...o,
                      parts: job.analysis.parts.map((p: any) => ({
                        id: p.id,
                        enabled: true,
                        selected: true,
                        distanceScale: 1,
                        rotationAxis: "z",
                        angle: 360,
                      })),
                    }))
                  }
                >
                  載入零件動作編輯
                </button>
              </details>
            )}
            {job.status === "awaiting_web_result" && (
              <>
                <textarea
                  aria-label="Gemini 生成描述"
                  readOnly
                  value={job.brief}
                />
                <div className="material-actions">
                  <button
                    onClick={() =>
                      navigator.clipboard
                        .writeText(job.brief)
                        .catch((e) => setError(e.message))
                    }
                  >
                    複製描述
                  </button>
                  <a
                    className="button"
                    href="https://gemini.google.com/"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    開啟 Gemini
                  </a>
                  <button
                    onClick={async () => {
                      try {
                        download(
                          await getDownload(
                            "/production/jobs/" + job.id + "/references",
                          ),
                          "生成參考素材.zip",
                        );
                      } catch (e) {
                        setError((e as Error).message);
                      }
                    }}
                  >
                    下載參考素材
                  </button>
                </div>
                <Input
                  label="生成來源網址"
                  value={source}
                  onChange={setSource}
                />
                <label className="button file-button">
                  匯入實際生成結果
                  <input
                    type="file"
                    accept="image/*,video/mp4,video/webm"
                    onChange={(e) =>
                      void importResult(job, e.target.files?.[0])
                    }
                  />
                </label>
              </>
            )}
            {job.resultId && (
              <button
                className="primary"
                onClick={async () =>
                  onResult(await api("/materials/" + job.resultId))
                }
              >
                預覽與編輯結果
              </button>
            )}
            {!["completed", "failed", "cancelled"].includes(job.status) && (
              <button
                onClick={async () => {
                  await api("/production/jobs/" + job.id + "/cancel", {
                    method: "POST",
                    body: "{}",
                  });
                  await refresh();
                }}
              >
                取消任務
              </button>
            )}
          </article>
        ))}
      </section>
    </div>
  );
}
