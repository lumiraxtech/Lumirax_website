import { createHash, randomUUID } from "node:crypto";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { putAsset, getProject, queryAssets,getMaterialDesignVariants,materialRows } from "./db.mjs";
import { validateProject, uid, walk, findNode } from "../src/shared/core.mjs";
import { resolveNode } from "../src/shared/design.mjs";
import {
  folderCatalog,
  folderGroups,
  materialGroup,
  groupMaterialDesigns,
} from "../src/shared/material-folders.mjs";
const decode = (row) =>
  row ? { ...row, meta: JSON.parse(row.meta || "{}") } : null;
export const getMaterial = (db, id) =>
  decode(
    db
      .prepare(
        "SELECT a.*,s.deleted_at FROM assets a LEFT JOIN material_asset_state s ON s.asset_id=a.id WHERE a.id=?",
      )
      .get(id),
  );
export function materialStats(db) {
  const assets = materialRows(db).filter(a=>!a.deleted_at&&!a.hidden);
  const designs=groupMaterialDesigns(assets),counts=new Map();
  for(const a of designs)counts.set(a.type,(counts.get(a.type)||0)+1);
  const rows=[...counts].map(([type,count])=>({type,count}));
  return {
    total: designs.length,
    versions:assets.length,
    groups: rows,
    internal: db
      .prepare("SELECT count(*) n FROM material_asset_state WHERE hidden=1")
      .get().n,
    trashed: db
      .prepare(
        "SELECT count(*) n FROM material_asset_state WHERE deleted_at IS NOT NULL",
      )
      .get().n,
  };
}
export function migrateMaterialGroups(db) {
  const frames = db
    .prepare(
      "SELECT id,path FROM assets WHERE type='frame' AND path LIKE '/library/original/frames/product-%' ORDER BY path",
    )
    .all();
  if (!frames.length) return;
  const id = "sequence-original-product",
    paths = frames.map((f) => f.path),
    now = new Date().toISOString();
  db.exec("BEGIN IMMEDIATE");
  try {
    if (!getMaterial(db, id))
      putAsset(db, {
        id,
        name: "產品角度與分解 · 完整動畫序列",
        type: "sequence",
        category: "產品動畫",
        tags: "產品 影格 序列 旋轉 分解 動畫",
        path: paths[0],
        license: "CC0",
        source: "本專案原創幾何動畫",
        author: "ORBITA demonstration studio",
        sha256: createHash("sha256")
          .update(JSON.stringify(paths))
          .digest("hex"),
        meta: {
          frames: paths,
          frameCount: paths.length,
          kind: "sequence",
          duration: 6,
          countsAs: 1,
        },
      });
    for (const f of frames)
      db.prepare(
        "INSERT INTO material_asset_state VALUES(?,NULL,1,?,?) ON CONFLICT(asset_id) DO UPDATE SET hidden=1,parent_id=excluded.parent_id",
      ).run(f.id, id, now);
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
export function materialUsage(db, asset) {
  const projects=db.prepare('SELECT document FROM projects').all().map(row=>JSON.parse(row.document));
  const paths = [asset.path, ...(Array.isArray(asset.meta.frames)?asset.meta.frames:[])].filter(Boolean),
    used = [];
  for(const project of projects){for (const page of project.pages)
    if (paths.some((path) => JSON.stringify(page.nodes).includes(path)))
      used.push({ id: page.id, name: page.name,projectId:project.id });
  if (
    asset.type === "font" &&
    JSON.stringify(project.settings.fontCss || []).includes(asset.path)
  )
    used.push({ id: "settings", name: "網站字型設定" });
  }
  return used;
}
function snapshot(db, asset, action) {
  db.prepare(
    "INSERT INTO material_asset_history(asset_id,snapshot,action,created) VALUES(?,?,?,?)",
  ).run(asset.id, JSON.stringify(asset), action, new Date().toISOString());
}
export function updateMaterial(db, id, body) {
  const asset = getMaterial(db, id);
  if (!asset) {
    const e = new Error("找不到素材");
    e.status = 404;
    throw e;
  }
  const values = {};
  if (
    body.folder !== undefined &&
    (typeof body.folder !== "string" || body.folder.length > 160)
  )
    throw new Error("資料夾名稱不正確");
  for (const key of ["name", "category", "tags"]) {
    if (body[key] !== undefined) {
      if (
        typeof body[key] !== "string" ||
        body[key].length > (key === "tags" ? 1000 : 160)
      )
        throw new Error("素材欄位格式不正確");
      values[key] = body[key].trim();
    }
  }
  if (values.name === "") throw new Error("請填寫素材名稱");
  snapshot(db, asset, "編輯素材資訊");
  const next = {
    ...asset,
    ...values,
    meta: {
      ...asset.meta,
      ...(body.folder !== undefined ? { folder: body.folder.trim() } : {}),
    },
  };
  if (!next.meta.folder) delete next.meta.folder;
  db.prepare(
    "UPDATE assets SET name=?,category=?,tags=?,meta=? WHERE id=?",
  ).run(next.name, next.category, next.tags, JSON.stringify(next.meta), id);
  return getMaterial(db, id);
}
export function trashMaterial(db, id, restore = false) {
  const asset = getMaterial(db, id);
  if (!asset) throw new Error("找不到素材");
  snapshot(db, asset, restore ? "還原素材" : "移至回收區");
  const now = new Date().toISOString();
  db.prepare(
    "INSERT INTO material_asset_state VALUES(?,?,0,NULL,?) ON CONFLICT(asset_id) DO UPDATE SET deleted_at=excluded.deleted_at,updated=excluded.updated",
  ).run(id, restore ? null : now, now);
  return { ok: true, usage: materialUsage(db, asset), filePreserved: true };
}
export function createSavedMaterial(db, body) {
  const current = getProject(db,body.projectId||'orbita');
  if (!current) throw new Error("找不到專案");
  if (body.expectedRevision !== current.revision) {
    const e = new Error("請先儲存最新草稿，再建立範本");
    e.status = 409;
    throw e;
  }
  const p = structuredClone(current.project);
  let type = "template",
    meta = {
      project: p,
      industry: String(body.industry || "我的範本"),
      styles: ["自訂"],
      pageCount: p.pages.length,
      custom: true,
    };
  if (body.scope === "page") {
    const page = p.pages.find((pg) => pg.id === body.pageId);
    if (!page) throw new Error("找不到頁面");
    p.pages = [{ ...page, slug: "" }];
    p.settings.navigation = [{ label: page.name, href: "/" }];
    meta.project = p;
    meta.pageCount = 1;
  } else if (body.scope === "block") {
    const node = findNode(p, body.nodeId),
      page = p.pages.find((pg) => pg.id === body.pageId) || p.pages[0];
    if (!node) throw new Error("請先選取元素");
    const bake = (node, depth = 0) => {
      if (depth > 16) throw new Error("區塊巢狀過深");
      const n = structuredClone(resolveNode(node, p, page));
      n.children = n.children.map((child) => bake(child, depth + 1));
      return n;
    };
    type = "block";
    meta = {
      node: bake(node),
      collections: p.collections,
      fontCss: p.settings.fontCss || [],
      attributions: p.settings.materialAttributions || [],
      custom: true,
    };
  }
  const asset = {
    id: randomUUID(),
    name: String(body.name || "我的整站範本").slice(0, 120),
    type,
    category: "我的範本",
    tags: String(body.tags || "我的 範本 自訂"),
    path: "",
    license: "自有素材",
    source: "目前工作區設計快照",
    author: "工作區使用者",
    sha256: createHash("sha256").update(JSON.stringify(p)).digest("hex"),
    meta,
  };
  putAsset(db, asset);
  return asset;
}
export function installMaterials(app, { db, auth, root }) {
  migrateMaterialGroups(db);
  app.get("/api/materials", auth, (req, res) =>
    res.json(queryAssets(db, req.query)),
  );
  app.get("/api/materials/facets", auth, (req, res) => {
    const rows = db
      .prepare("SELECT meta FROM assets WHERE type='template'")
      .all()
      .map((row) => JSON.parse(row.meta));
    res.json({
      industries: [...new Set(rows.map((m) => m.industry).filter(Boolean))],
      styles: [...new Set(rows.flatMap((m) => m.styles || []))],
      stats: materialStats(db),
    });
  });
  app.get("/api/material-folders", auth, (req, res) => {
    const assets = materialRows(db).filter(a=>!a.deleted_at&&!a.hidden);
    res.json({
      groups: Object.fromEntries(
        Object.keys(folderGroups).map((type) => [
          type,
          folderCatalog(assets, type),
        ]),
      ),
      countsAs: "設計組計數；同款靜動版本及相同檔案不重複計入，靜動可用數可能包含同一組",
    });
  });
  app.get("/api/materials/:id", auth, (req, res) => {
    const asset = getMaterial(db, req.params.id);
    asset
      ? res.json({
          ...asset,
          designVariants:getMaterialDesignVariants(db,asset),
          usage: materialUsage(db, asset),
          versions: db
            .prepare(
              "SELECT id,action,created FROM material_asset_history WHERE asset_id=? ORDER BY id DESC LIMIT 30",
            )
            .all(asset.id),
        })
      : res.status(404).json({ error: "找不到素材" });
  });
  app.patch("/api/materials/:id", auth, (req, res, next) => {
    try {
      res.json(updateMaterial(db, req.params.id, req.body));
    } catch (e) {
      e.status ||= 400;
      next(e);
    }
  });
  app.post("/api/materials/:id/trash", auth, (req, res, next) => {
    try {
      res.json(trashMaterial(db, req.params.id, req.body.restore === true));
    } catch (e) {
      e.status ||= 400;
      next(e);
    }
  });
  app.post("/api/materials/save-design", auth, (req, res, next) => {
    try {
      res.json(createSavedMaterial(db, {...req.body,projectId:req.headers['x-studio-project']||'orbita'}));
    } catch (e) {
      e.status ||= 400;
      next(e);
    }
  });
  app.post("/api/materials/:id/update-template", auth, (req, res, next) => {
    try {
      const asset = getMaterial(db, req.params.id),
        current = getProject(db,req.headers['x-studio-project']||'orbita');
      if (!asset || asset.type !== "template")
        throw new Error("請選取整站範本");
      if (req.body.expectedRevision !== current.revision) {
        const e = new Error("請先儲存最新草稿");
        e.status = 409;
        throw e;
      }
      const p = structuredClone(current.project),
        pages = p.pages.filter((pg) => pg.templateSource?.assetId === asset.id);
      if (!pages.length)
        throw new Error("目前工作區沒有這份範本的套用頁面；請先套用並編輯");
      const group = req.body.group || pages.at(-1).templateSource.group;
      p.pages = pages.filter((pg) => pg.templateSource.group === group);
      const linkMap = Object.fromEntries(
        p.pages.map((pg) => [
          "/" + pg.slug,
          "/" + pg.templateSource.originalSlug,
        ]),
      );
      p.pages.forEach((pg) => {
        pg.slug = pg.templateSource.originalSlug;
        walk(pg.nodes, (n) => {
          if (linkMap[n.props.href]) n.props.href = linkMap[n.props.href];
        });
      });
      for (const collection of Object.values(p.collections))
        for (const item of collection.items) {
          if (typeof item.slug === "string" && linkMap["/" + item.slug])
            item.slug = linkMap["/" + item.slug].slice(1);
          if (linkMap[item.href]) item.href = linkMap[item.href];
        }
      for (const component of p.components)
        walk([component], (node) => {
          if (linkMap[node.props.href])
            node.props.href = linkMap[node.props.href];
        });
      p.settings.navigation = asset.meta.project.settings.navigation;
      const errors = validateProject(p);
      if (errors.length) throw new Error(errors.join("；"));
      snapshot(db, asset, "更新範本內容");
      asset.meta.project = p;
      asset.meta.pageCount = p.pages.length;
      db.prepare("UPDATE assets SET meta=?,sha256=? WHERE id=?").run(
        JSON.stringify(asset.meta),
        createHash("sha256").update(JSON.stringify(p)).digest("hex"),
        asset.id,
      );
      res.json(getMaterial(db, asset.id));
    } catch (e) {
      e.status ||= 400;
      next(e);
    }
  });
  app.post("/api/materials/:id/restore-version", auth, (req, res, next) => {
    try {
      const asset = getMaterial(db, req.params.id),
        row = db
          .prepare(
            "SELECT snapshot FROM material_asset_history WHERE id=? AND asset_id=?",
          )
          .get(req.body.versionId, req.params.id);
      if (!asset || !row) throw new Error("找不到素材版本");
      const previous = JSON.parse(row.snapshot);
      snapshot(db, asset, "還原素材版本");
      db.prepare(
        "UPDATE assets SET name=?,category=?,tags=?,path=?,meta=?,sha256=?,license=?,source=?,author=? WHERE id=?",
      ).run(
        previous.name,
        previous.category,
        previous.tags,
        previous.path,
        JSON.stringify(previous.meta),
        previous.sha256,
        previous.license,
        previous.source,
        previous.author,
        asset.id,
      );
      res.json(getMaterial(db, asset.id));
    } catch (e) {
      e.status ||= 400;
      next(e);
    }
  });
  app.post("/api/materials/:id/flaticon-source", auth, (req, res, next) => {
    try {
      const asset = getMaterial(db, req.params.id),
        { url, author } = req.body;
      if (!asset || !["image", "animated-image", "icon"].includes(asset.type))
        throw new Error("請先匯入下載的圖示檔");
      if (
        typeof url !== "string" ||
        !/^https:\/\/(?:www\.)?flaticon\.com\/[a-zA-Z0-9_?=&%./-]+$/.test(
          url,
        ) ||
        typeof author !== "string" ||
        !author.trim()
      )
        throw new Error("請填寫 Flaticon 來源網址與作者");
      snapshot(db, asset, "保存 Flaticon 來源及署名");
      const meta = {
        ...asset.meta,
        pendingSource: undefined,
        dynamic: asset.type === "animated-image" || !!asset.meta.dynamic,
        licenseReview: req.body.licenseReview === true,
        attributionRequired: true,
        attribution: {
          author: author.slice(0, 120),
          url,
          provider: "Flaticon",
        },
        licenseNote: String(
          req.body.licenseNote || "依下載時 Flaticon 授權使用並署名",
        ).slice(0, 2000),
      };
      db.prepare(
        "UPDATE assets SET type='icon',source=?,author=?,license=?,meta=? WHERE id=?",
      ).run(
        url,
        author.slice(0, 120),
        "Flaticon（依下載授權）",
        JSON.stringify(meta),
        asset.id,
      );
      res.json(getMaterial(db, asset.id));
    } catch (e) {
      e.status ||= 400;
      next(e);
    }
  });
}
