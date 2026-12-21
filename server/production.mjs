import { spawn } from "node:child_process";
import { randomUUID, createHash } from "node:crypto";
import { mkdir, readFile, writeFile, access } from "node:fs/promises";
import { resolve, extname, dirname } from "node:path";
import ffmpeg from "ffmpeg-static";
import sharp from "sharp";
import {editRasterImage,editAnimatedSvg}from'./image-edit.mjs';
import {createImagePreview}from'./asset-previews.mjs';
import {sequenceInput}from'./sequence-input.mjs';
import { zipSync } from "fflate";
import { putAsset } from "./db.mjs";
import { getMaterial } from "./materials.mjs";
import { validateGlb } from "./security.mjs";
import {
  productionPlan,
  mediaPlan,
  webGenerationBrief,
} from "../src/shared/production.mjs";
const defaultBlender =
  "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe";
export function localMaterialPath(root, path) {
  if (
    typeof path !== "string" ||
    !/^\/library\/[a-zA-Z0-9_./-]+$/.test(path) ||
    path.split("/").includes("..")
  )
    throw new Error("素材路徑不正確");
  const base = resolve(root, "public/library"),
    file = resolve(root, "public", "." + path);
  if (!file.startsWith(base + "/") && !file.startsWith(base + "\\"))
    throw new Error("素材路徑不正確");
  return file;
}
export function installProduction(
  app,
  {
    db,
    auth,
    root,
    dataDirectory = resolve(root, ".studio-data"),
    blender = defaultBlender,
  },
) {
  db.exec(
    "CREATE TABLE IF NOT EXISTS production_jobs(id TEXT PRIMARY KEY,document TEXT NOT NULL,updated TEXT NOT NULL)",
  );
  const decode = (row) => (row ? JSON.parse(row.document) : null),
    get = (id) =>
      decode(
        db.prepare("SELECT document FROM production_jobs WHERE id=?").get(id),
      );
  const save = (job) => {
    job.updated = new Date().toISOString();
    db.prepare(
      "INSERT INTO production_jobs VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET document=excluded.document,updated=excluded.updated",
    ).run(job.id, JSON.stringify(job), job.updated);
    return job;
  };
  for (const row of db.prepare("SELECT document FROM production_jobs").all()) {
    const job = JSON.parse(row.document);
    if (["queued", "analyzing", "rendering"].includes(job.status))
      save({
        ...job,
        status: "failed",
        error: "工作區曾中斷，請重新建立任務；來源素材已保留。",
      });
  }
  let running = null;
  const queue = [],
    processes = new Map();
  async function execute(executable, args, job, progress) {
    return new Promise((yes, no) => {
      const child = spawn(executable, args, {
        windowsHide: true,
        cwd: job.directory || root,
        stdio: ["ignore", "pipe", "pipe"],
      });
      processes.set(job.id, child);
      let tail = "";
      const timer = setTimeout(() => {
        child.kill();
        no(new Error("處理超過 20 分鐘，請降低解析度或時長"));
      }, 1200000);
      const chunk = (data) => {
        const s = data.toString();
        tail = (tail + s).slice(-6000);
        progress?.(s);
      };
      child.stdout.on("data", chunk);
      child.stderr.on("data", chunk);
      child.once("error", (e) => {
        clearTimeout(timer);
        processes.delete(job.id);
        no(e);
      });
      child.once("close", (code) => {
        clearTimeout(timer);
        processes.delete(job.id);
        if (get(job.id)?.status === "cancelled") return no(new Error("已取消"));
        code === 0
          ? yes(tail)
          : no(new Error("處理失敗：" + tail.slice(-1200)));
      });
    });
  }
  async function blenderRun(cfg, job) {
    await access(blender).catch(() => {
      throw new Error("此電腦未安裝 Blender 5.2；請安裝後再使用模型渲染");
    });
    const config = resolve(job.directory, "render.json");
    await writeFile(config, JSON.stringify(cfg));
    await execute(
      blender,
      [
        "--background",
        "--factory-startup",
        "--disable-autoexec",
        "--threads",
        "4",
        "--python-exit-code",
        "1",
        "--python",
        resolve(root, "server/render-product.py"),
        "--",
        config,
      ],
      job,
      (s) => {
        const m = [...s.matchAll(/STUDIO_FRAME (\d+)\/(\d+)/g)].at(-1);
        if (m && get(job.id)?.status !== "cancelled") {
          job.progress = Math.round((+m[1] / +m[2]) * 90);
          save(job);
        }
      },
    );
  }
  async function createOutput(job, bytes, extension, type, extra = {}) {
    const id = randomUUID(),
      path = "/library/generated/" + id + "." + extension;
    await mkdir(resolve(root, "public/library/generated"), { recursive: true });
    await writeFile(localMaterialPath(root, path), bytes);
    const refs = job.referenceIds
      .map((id) => getMaterial(db, id))
      .filter(Boolean);
    const asset = {
      id,
      name: job.name,
      type,
      category: "我的生成與編輯",
      tags: "生成 編輯 " + job.kind + " " + job.prompt,
      path,
      license: refs[0]?.license || "自有素材",
      source: job.mode === "web" ? "Gemini 網頁協作" : "本機渲染／非破壞編輯",
      author: "工作區使用者",
      sha256: createHash("sha256").update(bytes).digest("hex"),
      meta: {
        recipe: job.options,
        prompt: job.prompt,
        parentIds: job.referenceIds,
        origins: refs.map((a) => ({
          id: a.id,
          source: a.source,
          author: a.author,
          license: a.license,
        })),
        productionJob: job.id,
        countsAs: 1,
        attributions: refs.flatMap(
          (a) =>
            a.meta.attributions ||
            (a.meta.attribution ? [a.meta.attribution] : []),
        ),
        ...(['image','icon','animated-image'].includes(type)?await createImagePreview(root,id,bytes,{svg:extension==='svg',animated:type==='animated-image'||!!extra.dynamic}):{}),
        ...extra,
        licenseReview:refs.some(a=>a.meta?.licenseReview)||extra.licenseReview===true,
      },
    };
    putAsset(db, asset);
    return asset;
  }
  async function run(job) {
    job.directory = resolve(dataDirectory, "production", job.id);
    await mkdir(job.directory, { recursive: true });
    job.status = job.kind === "analyze" ? "analyzing" : "rendering";
    save(job);
    const ref = getMaterial(db, job.referenceIds[0]);
    if (!ref) throw new Error("請先匯入並選取來源素材");
    const input = localMaterialPath(root, ref.meta.modelSrc || ref.path);
    if (job.kind === "analyze" || job.kind === "product") {
      if (![".glb", ".obj", ".stl"].includes(extname(input).toLowerCase()))
        throw new Error(
          "請選擇 GLB、OBJ 或 STL；圖片只能製作平面鏡頭動畫或由 Gemini 構想動畫",
        );
      const bytes = await readFile(input);
      if (extname(input) === ".glb") validateGlb(bytes);
      if (
        extname(input) === ".obj" &&
        (/(^|\n)\s*(mtllib|call|csh)\b/i.test(bytes.toString()) ||
          bytes.length > 20000000)
      )
        throw new Error("OBJ 請先內嵌材質或轉為 GLB；不讀取外部材質或指令");
      const analysis = resolve(job.directory, "analysis.json"),
        normalized = resolve(job.directory, "normalized.glb"),
        cover = resolve(job.directory, "cover.png"),
        frames = resolve(job.directory, "frames");
      await blenderRun(
        {
          ...job.options,
          input,
          analysis,
          frames,
          normalized: job.kind === "analyze" ? normalized : undefined,
          cover: job.kind === "analyze" ? cover : undefined,
          analyzeOnly: job.kind === "analyze",
        },
        job,
      );
      job.analysis = JSON.parse(await readFile(analysis, "utf8"));
      if (job.kind === "analyze") {
        const bytes = await readFile(normalized),
          asset = await createOutput(job, bytes, "glb", "model", {
            analysis: job.analysis,
            embedded: true,
          });
        const coverPath = "/library/generated/" + asset.id + "-cover.webp";
        await writeFile(
          localMaterialPath(root, coverPath),
          await sharp(await readFile(cover))
            .webp()
            .toBuffer(),
        );
        asset.meta = { ...asset.meta, modelSrc: asset.path, cover: coverPath };
        putAsset(db, asset);
        return asset;
      }
      const out = resolve(job.directory, "result.mp4");
      await execute(
        ffmpeg,
        [
          "-y",
          "-framerate",
          String(job.options.fps),
          "-i",
          resolve(frames, "frame-%05d.png"),
          "-c:v",
          "libx264",
          "-pix_fmt",
          "yuv420p",
          "-movflags",
          "+faststart",
          out,
        ],
        job,
      );
      return createOutput(job, await readFile(out), "mp4", "video", {
        duration: job.options.duration,
        analysis: job.analysis,
        width: job.options.width,
        height: job.options.height,
      });
    }
    if (job.kind === "image-edit") {
      if (!["image", "icon", "animated-image"].includes(ref.type))
        throw new Error("請選取圖片");
      const o=job.options,animated=ref.type==='animated-image'||!!ref.meta.dynamic;
      if(animated&&extname(input).toLowerCase()==='.svg')return createOutput(job,await editAnimatedSvg(input,o),'svg',ref.type==='icon'?'icon':'animated-image',{dynamic:true});
      return createOutput(
        job,
        await editRasterImage(input,o,animated),
        "webp",
        ref.type==='icon'?'icon':animated ? "animated-image" : "image",
        {dynamic:animated},
      );
    }
    if (!["image", "icon", "video", "animated-image", "sequence"].includes(ref.type))
      throw new Error("請選取圖片或影片");
    const o = job.options,
      out = resolve(
        job.directory,
        "result." + (job.kind === "animated-image" ? "webp" : "mp4"),
      );
    let filters = [
      `scale=${o.width}:${o.height}:force_original_aspect_ratio=increase`,
      `crop=${o.width}:${o.height}`,
      'setsar=1',
      `fps=${o.fps}`,
    ];
    const still = ["image", "icon"].includes(ref.type),
      frames = Math.round(o.duration * o.fps);
    if (still && o.motion !== "still") {
      const z =
          o.motion === "zoom-out"
            ? `1.15-on/${frames}*0.15`
            : o.motion === "zoom-in"
              ? `1+on/${frames}*0.15`
              : "1.12",
        x =
          o.motion === "pan-left"
            ? `(iw-iw/zoom)*(1-on/${frames})`
            : o.motion === "pan-right"
              ? `(iw-iw/zoom)*on/${frames}`
              : "iw/2-iw/zoom/2";
      filters.push(
        `zoompan=z='${z}':x='${x}':y='ih/2-ih/zoom/2':d=1:s=${o.width}x${o.height}:fps=${o.fps}`,
      );
    }
    if (!still) filters.push(`trim=duration=${o.duration * o.speed}`);
    if (o.reverse && !still) filters.push("reverse");
    filters.push(
      `setpts=(PTS-STARTPTS)/${o.speed}`,
      `eq=brightness=${o.brightness}:contrast=${o.contrast}:saturation=${o.saturation}`,
    );
    if (o.caption) {
      await writeFile(resolve(job.directory, "caption.txt"), o.caption);
      filters.push(
        "drawtext=fontfile='C\\:/Windows/Fonts/msjh.ttc':textfile='caption.txt':fontcolor=white:fontsize=32:box=1:boxcolor=black@0.4:boxborderw=14:x=(w-text_w)/2:y=h-text_h-35",
      );
    }
    const args = [
      "-y",
      ...(still ? ["-loop", "1"] : ref.type==='sequence' ? ["-f","concat","-safe","0","-ss",String(o.start)] : ["-ss", String(o.start)]),
      "-i",
      ref.type==='sequence' ? await sequenceInput(ref,job.directory,path=>localMaterialPath(root,path)) : input,
      "-t",
      String(o.duration),
      "-vf",
      filters.join(","),
      ...(job.kind === "animated-image"
        ? ["-an", "-c:v", "libwebp_anim", "-loop", "0", "-quality", "82"]
        : [
            "-c:v",
            "libx264",
            "-preset",
            "fast",
            "-pix_fmt",
            "yuv420p",
            "-movflags",
            "+faststart",
            ...(o.mute || still
              ? ["-an"]
              : ["-af", `atempo=${o.speed}`, "-c:a", "aac"]),
          ]),
      out,
    ];
    // Caption paths remain relative to a task-only directory; no user text enters filter syntax.
    await execute(ffmpeg, args, job);
    return createOutput(
      job,
      await readFile(out),
      job.kind === "animated-image" ? "webp" : "mp4",
      job.kind === "animated-image" ? "animated-image" : "video",
      { duration: o.duration, width: o.width, height: o.height },
    );
  }
  async function drain() {
    if (running) return;
    const job = queue.shift();
    if (!job) return;
    running = job.id;
    try {
      if (get(job.id)?.status === "cancelled") return;
      const asset = await run(job);
      if (get(job.id)?.status !== "cancelled")
        save({
          ...job,
          status: "completed",
          progress: 100,
          resultId: asset.id,
        });
    } catch (e) {
      if (get(job.id)?.status !== "cancelled")
        save({ ...job, status: "failed", error: e.message });
    } finally {
      running = null;
      void drain();
    }
  }
  app.get("/api/production/capabilities", auth, async (_, res) =>
    res.json({
      blender: await access(blender).then(
        () => true,
        () => false,
      ),
      ffmpeg: await access(ffmpeg).then(
        () => true,
        () => false,
      ),
      webProvider: "Gemini",
      webAutomatic: false,
    }),
  );
  app.get("/api/production/jobs", auth, (_, res) =>
    res.json(
      db
        .prepare(
          "SELECT document FROM production_jobs ORDER BY updated DESC LIMIT 100",
        )
        .all()
        .map(decode),
    ),
  );
  app.get("/api/production/jobs/:id", auth, (req, res) => {
    const job = get(req.params.id);
    job ? res.json(job) : res.status(404).json({ error: "找不到任務" });
  });
  app.post("/api/production/jobs", auth, (req, res, next) => {
    try {
      const b = req.body;
      if (
        ![
          "product",
          "analyze",
          "video",
          "animated-image",
          "image",
          "image-edit",
        ].includes(b.kind) ||
        !["local", "web"].includes(b.mode) ||
        typeof b.prompt !== "string" ||
        b.prompt.length > 8000 ||
        !Array.isArray(b.referenceIds) ||
        b.referenceIds.length > 12 ||
        b.referenceIds.some(
          (id) => typeof id !== "string" || !getMaterial(db, id),
        )
      )
        throw new Error("生成資料不正確");
      if (b.mode === "local" && (!b.referenceIds.length || b.kind === "image"))
        throw new Error("本機需要來源素材；開放式圖片生成請選 Gemini 網頁協作");
      const options =
        b.mode === "web"
          ? {}
          : ["product", "analyze"].includes(b.kind)
            ? productionPlan(b.prompt, b.options || {})
            : b.kind === "image-edit"
              ? validateImageOptions(b.options || {})
              : mediaPlan(b.prompt, b.options || {});
      const job = {
        id: randomUUID(),
        name: String(b.name || "生成素材").slice(0, 120),
        kind: b.kind,
        mode: b.mode,
        studioKind: ["image", "video", "model"].includes(b.studioKind)
          ? b.studioKind
          : ["product", "analyze"].includes(b.kind)
            ? "model"
            : b.kind === "video"
              ? "video"
              : "image",
        prompt: b.prompt,
        referenceIds: b.referenceIds,
        options,
        status: b.mode === "web" ? "awaiting_web_result" : "queued",
        progress: 0,
        created: new Date().toISOString(),
      };
      if (b.mode === "web")
        job.brief = webGenerationBrief({
          ...job,
          references: b.referenceIds.map((id) => getMaterial(db, id)),
        });
      save(job);
      if (b.mode === "local") {
        queue.push(job);
        void drain();
      }
      res.json(job);
    } catch (e) {
      e.status = 400;
      next(e);
    }
  });
  app.post("/api/production/jobs/:id/cancel", auth, (req, res) => {
    const job = get(req.params.id);
    if (!job) return res.status(404).json({ error: "找不到任務" });
    if (!["completed", "failed", "cancelled"].includes(job.status)) {
      save({ ...job, status: "cancelled" });
      processes.get(job.id)?.kill();
    }
    res.json(get(job.id));
  });
  app.post('/api/production/jobs/:id/web-session',auth,(req,res,next)=>{
    try {
      const job=get(req.params.id);
      if(!job||job.mode!=='web'||job.status!=='awaiting_web_result')throw Error('這件任務目前不能接收 Gemini 對話');
      const target=new URL(String(req.body.url||''));
      if(target.protocol!=='https:'||target.hostname!=='gemini.google.com'||target.port||target.username||target.password||target.search||target.hash||!/^\/app\/[a-zA-Z0-9_-]+$/.test(target.pathname))throw Error('請使用這件任務的 Gemini 對話網址');
      if(job.webConversation&&job.webConversation!==target.href)throw Error('這件任務已綁定其他對話，不會覆蓋原來源');
      res.json(save({...job,webConversation:target.href}));
    }catch(error){error.status=400;next(error);}
  });
  app.post("/api/production/jobs/:id/result", auth, (req, res, next) => {
    try {
      const job = get(req.params.id),
        asset = getMaterial(db, req.body.assetId);
      if (
        !job ||
        job.mode !== "web" ||
        job.status !== "awaiting_web_result" ||
        !asset
      )
        throw new Error("請先上傳 Gemini 產出的實際檔案");
      const expected =
        job.kind === "video"
          ? "video"
          : job.kind === "animated-image"
            ? "animated-image"
            : "image";
      if (asset.type !== expected)
        throw new Error("結果類型與任務不符，需要 " + expected);
      const source = String(req.body.source || "https://gemini.google.com/");
      if (!/^https:\/\/gemini\.google\.com\//.test(source))
        throw new Error("請提供 Gemini 來源網址");
      if(job.webConversation && source!==job.webConversation)
        throw new Error('結果來源與這件任務的原 Gemini 對話不同');
      asset.meta = {
        ...asset.meta,
        productionJob: job.id,
        prompt: job.prompt,
        parentIds: job.referenceIds,
        origin: "Gemini 網頁協作",
      };
      db.prepare("UPDATE assets SET meta=?,source=? WHERE id=?").run(
        JSON.stringify(asset.meta),
        source,
        asset.id,
      );
      save({
        ...job,
        status: "completed",
        progress: 100,
        resultId: asset.id,
        source,
      });
      res.json(get(job.id));
    } catch (e) {
      e.status = 400;
      next(e);
    }
  });
  app.get(
    "/api/production/jobs/:id/references",
    auth,
    async (req, res, next) => {
      try {
        const job = get(req.params.id);
        if (!job) throw new Error("找不到任務");
        const files = { "生成描述.txt": Buffer.from(job.brief || job.prompt) };
        for (const [i, id] of job.referenceIds.entries()) {
          const a = getMaterial(db, id);
          files[i + 1 + extname(a.path)] = await readFile(
            localMaterialPath(root, a.path),
          );
        }
        res.type("application/zip").send(Buffer.from(zipSync(files)));
      } catch (e) {
        e.status = 400;
        next(e);
      }
    },
  );
  return {
    get,
    whenIdle: async () => {
      while (running || queue.length)
        await new Promise((r) => setTimeout(r, 50));
    },
  };
}
function validateImageOptions(o) {
  for (const [key, min, max] of [
    ["width", 32, 4096],
    ["brightness", 0.1, 3],
    ["saturation", 0, 3],
  ])
    if (
      o[key] !== undefined &&
      (!Number.isFinite(o[key]) || o[key] < min || o[key] > max)
    )
      throw new Error("圖片參數不正確");
  if (o.rotate !== undefined && ![0, 90, 180, 270].includes(o.rotate))
    throw new Error("旋轉角度不正確");
  return o;
}
