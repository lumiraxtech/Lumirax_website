import express from "express";
import { randomBytes, randomUUID, createHash } from "node:crypto";
import { writeFile, mkdir, readFile, realpath } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import sharp from "sharp";
import {createImagePreview}from'./asset-previews.mjs';
import { getProject, saveProject, queryAssets, putAsset } from "./db.mjs";
import { sanitizeSvg, validateSubmission, validateGlb } from "./security.mjs";
import { assetPath, auditProject, findNode, walk } from "../src/shared/core.mjs";
import { formValues } from "../src/shared/forms.mjs";
import { exportSite } from "./export.mjs";
import { installExpansion } from "./expansion.mjs";
import { visitor, projectForVisitor } from "./business.mjs";
import { installMaterials, materialStats } from "./materials.mjs";
import { installProduction } from "./production.mjs";
import {installCreation} from './creation.mjs';
import {editAnimatedSvg, editRasterImage} from './image-edit.mjs';
export function createApp({ db, root, port = 5198, dataDirectory }) {
  const app = express(),
    sessions = new Map(),
    rate = new Map();
  app.disable("x-powered-by");
  app.use((req, res, next) => {
    const host = req.headers.host || "";
    if (!/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(host))
      return res.status(403).json({ error: "此工作區僅提供本機使用" });
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "same-origin");
    res.setHeader("X-Frame-Options", "SAMEORIGIN");
    res.setHeader(
      "Permissions-Policy",
      "camera=(), microphone=(), geolocation=()",
    );
    next();
  });
  app.use("/api", express.json({ limit: "30mb" }));
  app.use("/api", (_, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    next();
  });
  app.get("/api/session", (req, res) => {
    const token = randomBytes(32).toString("hex");
    sessions.set(token, Date.now());
    res.json({
      token,
      mode: "development",
      label: "本機開發工作區",
      idleSeconds: 480,
      moduleId: "website-management",
      formalBridge: false,
    });
  });
  const auth = (req, res, next) => {
    const token = req.headers["x-studio-token"];
    const last = sessions.get(token);
    if (!last || Date.now() - last > 480000) {
      sessions.delete(token);
      return res.status(401).json({ error: "工作區已鎖定，請重新整理後繼續" });
    }
    const origin = req.headers.origin;
    if (
      req.method !== "GET" &&
      origin &&
      origin !== `http://${req.headers.host}`
    )
      return res.status(403).json({ error: "不允許跨來源操作" });
    sessions.set(token, Date.now());
    next();
  };
  installExpansion(app, { db, auth, root, sessions });
  installMaterials(app, { db, auth, root });
  installProduction(app, { db, auth, root, dataDirectory });
  installCreation(app,{db,auth});
  app.get("/api/health", (_, res) =>
    res.json({
      ok: true,
      moduleId: "website-management",
      mode: "development",
      formalReady: false,
    }),
  );
  app.get("/api/project/:id", auth, (req, res) => {
    const p = getProject(db, req.params.id);
    p ? res.json(p) : res.status(404).json({ error: "找不到專案" });
  });
  app.get('/api/projects',auth,(_req,res)=>res.json(db.prepare('SELECT id,revision,document FROM projects ORDER BY updated DESC').all().map(row=>({id:row.id,name:JSON.parse(row.document).name,revision:row.revision}))));
  app.put("/api/project/:id", auth, (req, res, next) => {
    try {
      if (req.body.project?.id !== req.params.id)
        return res.status(400).json({ error: "專案代碼不符" });
      res.json(
        saveProject(
          db,
          req.body.project,
          req.body.expectedRevision,
          req.body.label,
        ),
      );
    } catch (e) {
      next(e);
    }
  });
  app.get("/api/project/:id/revisions", auth, (req, res) =>
    res.json(
      db
        .prepare(
          "SELECT revision,label,created FROM revisions WHERE project_id=? ORDER BY revision DESC LIMIT 150",
        )
        .all(req.params.id),
    ),
  );
  app.post("/api/project/:id/restore", auth, (req, res, next) => {
    try {
      const row = db
        .prepare(
          "SELECT document FROM revisions WHERE project_id=? AND revision=?",
        )
        .get(req.params.id, req.body.revision);
      if (!row) return res.status(404).json({ error: "找不到版本" });
      const project = JSON.parse(row.document);
      res.json({
        project,
        ...saveProject(
          db,
          project,
          req.body.expectedRevision,
          "還原版本 " + req.body.revision,
        ),
      });
    } catch (e) {
      next(e);
    }
  });
  app.get("/api/assets", auth, (req, res) =>
    res.json(queryAssets(db, req.query)),
  );
  app.get("/api/assets/stats", auth, (_, res) => res.json(materialStats(db)));
  app.post("/api/assets/:id/favorite", auth, (req, res) => {
    db.prepare("UPDATE assets SET favorite=? WHERE id=?").run(
      req.body.favorite ? 1 : 0,
      req.params.id,
    );
    res.json({ ok: true });
  });
  app.post("/api/upload", auth, async (req, res, next) => {
    try {
      const { name, data, license, author, source } = req.body;
      if (
        typeof name !== "string" ||
        typeof data !== "string" ||
        !["自有素材", "依來源授權", "CC0", "CC BY 4.0", "MIT", "ISC", "OFL-1.1"].includes(
          license,
        )
      )
        return res.status(400).json({ error: "請提供有效的檔案與素材授權" });
      const match = data.match(
        /^data:(image\/(?:png|jpeg|webp|gif|svg\+xml)|video\/(?:mp4|webm)|model\/(?:gltf-binary|stl|obj)|text\/plain|application\/octet-stream);base64,([A-Za-z0-9+/=]+)$/,
      );
      if (!match)
        throw new Error("支援 PNG、JPEG、WebP、GIF、安全 SVG、MP4、WebM 與內嵌 GLB");
      let bytes = Buffer.from(match[2], "base64");
      const isVideo = match[1].startsWith("video/");
      const isModel =
        match[1] === "model/gltf-binary" || /\.(glb|obj|stl)$/i.test(name);
      if (
        (match[1] === "application/octet-stream" ||
          match[1] === "text/plain") &&
        !isModel
      )
        throw new Error("只接受 GLB、OBJ 或 STL 模型");
      if (bytes.length > (isVideo || isModel ? 20_000_000 : 12_000_000))
        throw new Error(isVideo ? "影片不得超過 20 MB" : isModel?"模型不得超過 20 MB":"圖片不得超過 12 MB");
      let extension = "webp";
      let animated = false;
      if (isModel) {
        extension = name.toLowerCase().endsWith(".obj")
          ? "obj"
          : name.toLowerCase().endsWith(".stl")
            ? "stl"
            : "glb";
        if (extension === "glb") validateGlb(bytes);
        if (
          extension === "obj" &&
          (!/^\s*(#|v\s|o\s|g\s)/m.test(bytes.toString()) ||
            /(^|\n)\s*(mtllib|call|csh)\b/i.test(bytes.toString()))
        )
          throw new Error("OBJ 不可引用外部材質或指令，建議轉為內嵌 GLB");
        if (
          extension === "stl" &&
          !(
            bytes.subarray(0, 5).toString().toLowerCase() === "solid" ||
            (bytes.length >= 84 &&
              84 + bytes.readUInt32LE(80) * 50 === bytes.length)
          )
        )
          throw new Error("STL 格式不正確");
      } else if (isVideo) {
        if (
          (match[1] === "video/mp4" &&
            bytes.subarray(4, 8).toString() !== "ftyp") ||
          (match[1] === "video/webm" &&
            bytes.subarray(0, 4).toString("hex") !== "1a45dfa3")
        )
          throw new Error("影片檔頭不正確");
        extension = match[1] === "video/mp4" ? "mp4" : "webm";
      } else if (match[1] === "image/svg+xml") {
        bytes = Buffer.from(sanitizeSvg(bytes.toString("utf8")));
        extension = "svg";
        animated=/<(?:animate|animateTransform)\b/.test(bytes.toString());
      } else {
        const info = await sharp(bytes, {
          animated: true,
          limitInputPixels: 64_000_000,
        }).metadata();
        animated = (info.pages || 1) > 1;
        const resized = sharp(bytes, {
          animated: true,
          limitInputPixels: 64_000_000,
        })
          .resize({
            width: 2560,
            height: 2560,
            fit: "inside",
            withoutEnlargement: true,
          });
        if (animated && info.format === "gif") {
          extension = "gif";
          bytes = await resized.gif().toBuffer();
        } else {
          bytes = await resized.webp({ quality: 88 }).toBuffer();
        }
      }
      const id = randomUUID(),
        path = "/library/uploads/" + id + "." + extension;
      await mkdir(resolve(root, "public/library/uploads"), { recursive: true });
      await writeFile(resolve(root, "public", "." + path), bytes);
      const a = {
        id,
        name: name.slice(0, 120),
        type: isModel
          ? "model"
          : isVideo
            ? "video"
            : animated
              ? "animated-image"
              : "image",
        meta: isModel
          ? {
              ...(extension === "glb" ? { modelSrc: path } : {}),
              embedded: true,
              format: extension,
            }
          : { countsAs: 1, animated, dynamic:animated,...(!isVideo?await createImagePreview(root,id,bytes,{svg:extension==='svg',animated}):{}),...(req.body.sourceProvider==='Flaticon'?{licenseReview:true,pendingSource:'Flaticon'}:{}) },
        category: "上傳",
        tags: name,
        path,
        license,
        source:
          typeof source === "string" && /^https?:\/\/[^<>\s]+$/.test(source)
            ? source.slice(0, 1000)
            : "本機上傳",
        author: String(author || "工作區使用者").slice(0, 120),
        sha256: createHash("sha256").update(bytes).digest("hex"),
      };
      putAsset(db, a);
      res.json(a);
    } catch (e) {
      e.status = 400;
      next(e);
    }
  });
  app.post("/api/image-crop", auth, async (req, res, next) => {
    try {
      const {sourcePath, crop, name} = req.body;
      if (!assetPath(sourcePath) || !/^\.(png|jpe?g|webp|gif|svg)$/i.test(extname(sourcePath))) {
        throw new Error("請選擇素材庫中的圖片");
      }
      const library = await realpath(resolve(root, "public/library"));
      const source = await realpath(resolve(root, "public", "." + sourcePath));
      if (!source.startsWith(library + sep)) throw new Error("圖片不在本機素材庫");
      const original = db.prepare("SELECT * FROM assets WHERE path=?").get(sourcePath);
      const meta = original ? JSON.parse(original.meta) : {};
      if (meta.licenseReview) throw new Error("請先完成原圖的授權資料");
      const input = await readFile(source);
      const metadata = await sharp(input, {limitInputPixels:64_000_000}).metadata();
      const {width, height, left, top} = crop || {};
      if (![width, height, left, top].every(Number.isInteger) || width < 1 || height < 1 || left < 0 || top < 0
        || left + width > metadata.width || top + height > (metadata.pageHeight || metadata.height)) {
        throw new Error("裁切範圍超出圖片");
      }
      const svg = metadata.format === "svg";
      const animated = (metadata.pages || 1) > 1 || (svg && /<(?:animate|animateTransform)\b/.test(input.toString()));
      const options = {crop:{left,top,width,height},width};
      const bytes = svg ? await editAnimatedSvg(input, options) : await editRasterImage(input, options, animated);
      const id = randomUUID();
      const path = "/library/uploads/" + id + (svg ? ".svg" : ".webp");
      const asset = {
        id, path, category:"上傳", type:animated ? "animated-image" : "image",
        name:(typeof name === "string" ? name.trim() : "").slice(0, 120) || "裁切圖片",
        tags:"裁切", license:original?.license || "依來源授權",
        source:original?.source || "本機素材庫", author:original?.author || "",
        sha256:createHash("sha256").update(bytes).digest("hex"),
        meta:{countsAs:1,animated,dynamic:animated,croppedFrom:sourcePath,
          ...(meta.attribution ? {attribution:meta.attribution} : {}),
          ...(meta.attributions ? {attributions:meta.attributions} : {}),
          ...await createImagePreview(root,id,bytes,{svg,animated})},
      };
      await mkdir(resolve(root, "public/library/uploads"), {recursive:true});
      await writeFile(resolve(root, "public", "." + path), bytes);
      putAsset(db, asset);
      res.json(asset);
    } catch (error) {
      error.status = 400;
      next(error);
    }
  });
  app.get("/api/project/:id/submissions", auth, (req, res) =>
    res.json(
      db
        .prepare(
          "SELECT * FROM submissions WHERE project_id=? ORDER BY created DESC LIMIT 1000",
        )
        .all(req.params.id)
        .map((row) => ({
          ...row,
          extra: JSON.parse(
            db
              .prepare("SELECT document FROM studio_form_responses WHERE id=?")
              .get(row.id)?.document || "{}",
          ),
        })),
    ),
  );
  app.post("/api/submissions/:id/archive", auth, (req, res) => {
    db.prepare("UPDATE submissions SET archived=? WHERE id=?").run(
      req.body.archived ? 1 : 0,
      req.params.id,
    );
    res.json({ ok: true });
  });
  app.post("/api/forms/:id", (req, res, next) => {
    try {
      const current = getProject(db, req.params.id);
      if (!current) return res.status(404).json({ error: "找不到網站" });
      if (req.headers.origin !== `http://${req.headers.host}`)
        return res.status(403).json({ error: "不允許跨來源送出" });
      const key = req.socket.remoteAddress;
      const hits = (rate.get(key) || []).filter((t) => Date.now() - t < 60000);
      if (hits.length >= 5)
        return res.status(429).json({ error: "送出次數過多，請稍後再試" });
      hits.push(Date.now());
      rate.set(key, hits);
      const data = validateSubmission(req.body);
      const project = projectForVisitor(current.project, visitor(db, req));
      let form = req.body.formId ? findNode(project, req.body.formId) : null;
      if (req.body.formId && form?.type !== "form")
        throw new Error("找不到可送出的表單");
      if (!form) {
        const page = project.pages.find((p) => p.slug === req.body.page);
        if (page)
          walk(page.nodes, (n) => {
            if (!form && n.type === "form") form = n;
          });
      }
      const extra = formValues(form?.props.fields || [], req.body),
        id = randomUUID();
      db.exec("BEGIN IMMEDIATE");
      try {
        db.prepare("INSERT INTO submissions VALUES(?,?,?,?,?,?,?,?,0)").run(
          id,
          req.params.id,
          String(req.body.page || "").slice(0, 120),
          data.name,
          data.email,
          data.company,
          data.message,
          new Date().toISOString(),
        );
        db.prepare("INSERT INTO studio_form_responses VALUES(?,?,?)").run(
          id,
          form?.id || "",
          JSON.stringify(extra),
        );
        db.exec("COMMIT");
      } catch (e) {
        db.exec("ROLLBACK");
        throw e;
      }
      res.json({ ok: true });
    } catch (e) {
      e.status = 400;
      next(e);
    }
  });
  app.get("/api/project/:id/analytics", auth, (req, res) =>
    res.json(
      db
        .prepare(
          "SELECT * FROM views WHERE project_id=? ORDER BY day DESC LIMIT 100",
        )
        .all(req.params.id),
    ),
  );
  app.post("/api/view/:id", (req, res) => {
    if (getProject(db, req.params.id)) {
      const page = String(req.body.page || "").slice(0, 120);
      db.prepare(
        "INSERT INTO views VALUES(?,?,?,1) ON CONFLICT(day,project_id,page) DO UPDATE SET count=count+1",
      ).run(new Date().toISOString().slice(0, 10), req.params.id, page);
    }
    res.json({ ok: true });
  });
  app.post("/api/project/:id/publish", auth, (req, res) => {
    const current = getProject(db, req.params.id);
    if (!current) return res.status(404).json({ error: "找不到專案" });
    if (current.revision !== req.body.expectedRevision)
      return res.status(409).json({ error: "請先儲存最新草稿" });
    const id = randomBytes(6).toString("hex"),
      created = new Date().toISOString();
    db.prepare("INSERT INTO publications VALUES(?,?,?,?,?)").run(
      id,
      req.params.id,
      current.revision,
      JSON.stringify(current.project),
      created,
    );
    res.json({
      id,
      url: "/published/" + id + "/",
      created,
      revision: current.revision,
      issues: auditProject(current.project),
    });
  });
  app.get("/api/project/:id/publications", auth, (req, res) =>
    res.json(
      db
        .prepare(
          "SELECT id,revision,created FROM publications WHERE project_id=? ORDER BY created DESC",
        )
        .all(req.params.id),
    ),
  );
  app.get("/api/project/:id/export", auth, async (req, res, next) => {
    try {
      const current = getProject(db, req.params.id);
      if (!current) return res.status(404).json({ error: "找不到專案" });
      const zip = await exportSite(current.project, root, db);
      res.setHeader(
        "Content-Disposition",
        'attachment; filename="'+req.params.id.replace(/[^a-zA-Z0-9_-]/g,'')+'-website.zip"',
      );
      res.type("application/zip").send(Buffer.from(zip));
    } catch (e) {
      next(e);
    }
  });
  app.get("/api/site/:id", (req, res) => {
    const current = getProject(db, req.params.id);
    current
      ? res.json({
          ...current,
          project: projectForVisitor(current.project, visitor(db, req)),
        })
      : res.status(404).json({ error: "找不到網站" });
  });
  app.get("/api/published/:id", (req, res) => {
    const row = db
      .prepare("SELECT document,revision FROM publications WHERE id=?")
      .get(req.params.id);
    row
      ? res.json({
          project: projectForVisitor(
            JSON.parse(row.document),
            visitor(db, req),
          ),
          revision: row.revision,
        })
      : res.status(404).json({ error: "找不到已發布版本" });
  });
  app.use(
    "/library",
    express.static(resolve(root, "public/library"), {
      fallthrough: false,
      immutable: true,
      maxAge: "1d",
      setHeaders: (res, path) => {
        if (path.endsWith(".svg"))
          res.setHeader(
            "Content-Security-Policy",
            "default-src 'none'; style-src 'unsafe-inline'; sandbox",
          );
      },
    }),
  );
  app.use("/platform", express.static(resolve(root, "public/platform")));
  app.use("/api", (req, res) => res.status(404).json({ error: "找不到操作" }));
  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    res.status(err.status || 500).json({
      error: err.status ? err.message : "操作未完成，請查看本機伺服器紀錄",
    });
    if (!err.status) console.error(err.message);
  });
  return app;
}
