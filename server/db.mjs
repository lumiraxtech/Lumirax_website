import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { createSeed } from "../src/shared/seed.mjs";
import { expandDemo } from "../src/shared/expansion-seed.mjs";
import { validateProject } from "../src/shared/core.mjs";
import {
  materialFolder,
  materialDynamic,
  groupMaterialDesigns,
  materialDesignKey,
} from "../src/shared/material-folders.mjs";
const materialSnapshots=new WeakMap();
export function materialRows(db){
 const stamp=db.prepare('PRAGMA data_version').get().data_version+':'+db.prepare('SELECT total_changes() n').get().n;
 const previous=materialSnapshots.get(db);
 if(previous?.stamp===stamp)return previous.rows;
 const rows=db.prepare('SELECT a.*,s.deleted_at,COALESCE(s.hidden,0) hidden FROM assets a LEFT JOIN material_asset_state s ON s.asset_id=a.id').all()
  .map(a=>Object.freeze({...a,meta:JSON.parse(a.meta||'{}')}));
 materialSnapshots.set(db,{stamp,rows});return rows;
}
export function openDatabase(file = resolve(".studio-data/studio.sqlite")) {
  if (file !== ":memory:") mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;
 CREATE TABLE IF NOT EXISTS projects(id TEXT PRIMARY KEY, revision INTEGER NOT NULL, document TEXT NOT NULL, updated TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS revisions(id INTEGER PRIMARY KEY AUTOINCREMENT,project_id TEXT NOT NULL, revision INTEGER NOT NULL, document TEXT NOT NULL,label TEXT NOT NULL,created TEXT NOT NULL,UNIQUE(project_id,revision));
 CREATE TABLE IF NOT EXISTS publications(id TEXT PRIMARY KEY,project_id TEXT NOT NULL,revision INTEGER NOT NULL,document TEXT NOT NULL,created TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS assets(id TEXT PRIMARY KEY,name TEXT NOT NULL,type TEXT NOT NULL,category TEXT NOT NULL,tags TEXT NOT NULL,path TEXT NOT NULL,license TEXT NOT NULL,source TEXT NOT NULL,author TEXT NOT NULL,sha256 TEXT NOT NULL,favorite INTEGER DEFAULT 0,meta TEXT DEFAULT '{}');
 CREATE TABLE IF NOT EXISTS submissions(id TEXT PRIMARY KEY,project_id TEXT NOT NULL,page TEXT NOT NULL,name TEXT NOT NULL,email TEXT NOT NULL,company TEXT NOT NULL,message TEXT NOT NULL,created TEXT NOT NULL,archived INTEGER DEFAULT 0);
 CREATE TABLE IF NOT EXISTS views(day TEXT NOT NULL,project_id TEXT NOT NULL,page TEXT NOT NULL,count INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(day,project_id,page));
 CREATE TABLE IF NOT EXISTS material_asset_state(asset_id TEXT PRIMARY KEY,deleted_at TEXT,hidden INTEGER NOT NULL DEFAULT 0,parent_id TEXT,updated TEXT);
 CREATE TABLE IF NOT EXISTS material_asset_history(id INTEGER PRIMARY KEY AUTOINCREMENT,asset_id TEXT NOT NULL,snapshot TEXT NOT NULL,action TEXT NOT NULL,created TEXT NOT NULL);
 `);
  return db;
}
export function seedDatabase(db) {
  if (!db.prepare("SELECT id FROM projects LIMIT 1").get()) {
    const project = expandDemo(createSeed()).project;
    saveProject(db, project, 0, "建立 ORBITA 示範");
  }
}
export function getProject(db, id = "orbita") {
  const row = db.prepare("SELECT * FROM projects WHERE id=?").get(id);
  return row
    ? {
        project: JSON.parse(row.document),
        revision: row.revision,
        updated: row.updated,
      }
    : null;
}
export function saveProject(db, project, expectedRevision, label = "儲存草稿") {
  const errors = validateProject(project);
  if (errors.length) {
    const e = new Error(errors.join("；"));
    e.status = 400;
    throw e;
  }
  db.exec("BEGIN IMMEDIATE");
  try {
    const current = db
      .prepare("SELECT revision FROM projects WHERE id=?")
      .get(project.id);
    if ((current?.revision || 0) !== expectedRevision) {
      const e = new Error(
        "此專案已在其他視窗更新。請重新載入最新版本，或匯出目前的草稿後再合併。",
      );
      e.status = 409;
      throw e;
    }
    const revision = expectedRevision + 1,
      updated = new Date().toISOString(),
      document = JSON.stringify(project);
    db.prepare(
      "INSERT INTO projects VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET revision=excluded.revision,document=excluded.document,updated=excluded.updated",
    ).run(project.id, revision, document, updated);
    db.prepare(
      "INSERT INTO revisions(project_id,revision,document,label,created) VALUES(?,?,?,?,?)",
    ).run(project.id, revision, document, String(label).slice(0, 100), updated);
    db.exec("COMMIT");
    return { revision, updated };
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
export function putAsset(db, a) {
  db.prepare(
    `INSERT INTO assets(id,name,type,category,tags,path,license,source,author,sha256,meta) VALUES(?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,path=excluded.path,sha256=excluded.sha256,meta=excluded.meta`,
  ).run(
    a.id,
    a.name,
    a.type,
    a.category,
    a.tags || "",
    a.path,
    a.license,
    a.source,
    a.author,
    a.sha256,
    JSON.stringify(a.meta || {}),
  );
}
export function queryAssets(
  db,
  {
    q = "",
    type = "",
    category = "",
    favorite = "",
    trash = "",
    industry = "",
    style = "",
    mine = "",
    folder = "",
    dynamics = "",
    offset = 0,
    limit = 60,
  } = {},
) {
  const clauses = [
      trash === "1"
        ? "s.deleted_at IS NOT NULL"
        : "s.deleted_at IS NULL AND COALESCE(s.hidden,0)=0",
    ],
    params = [];
  if (q) {
    const aliases = {
      電話: "phone",
      郵件: "mail",
      信箱: "mail",
      公司: "building",
      搜尋: "search",
      設定: "settings",
      購物車: "cart",
      人員: "user",
      手機: "mobile",
      工業: "factory",
      立方體: "cube",
      地圖: "map",
      下載: "download",
      連結: "link",
      箭頭: "arrow",
      播放: "play",
      暫停: "pause",
      文件: "file",
      相機: "camera",
      時間: "clock",
      日曆: "calendar",
      購物: "shopping",
      產品: "box",
    };
    const terms = [
      String(q).slice(0, 100),
      ...Object.entries(aliases)
        .filter(([key]) => q.includes(key))
        .map(([, value]) => value),
    ];
    clauses.push(
      "(" +
        terms.map(() => "(a.name LIKE ? OR a.tags LIKE ?)").join(" OR ") +
        ")",
    );
    for (const term of terms) params.push("%" + term + "%", "%" + term + "%");
  }
  if (type) {
    const groupTypes =
      type === "image"
        ? ["image", "animated-image", "frame"]
        : type === "video"
          ? ["video", "sequence"]
          : [type];
    clauses.push("a.type IN (" + groupTypes.map(() => "?").join(",") + ")");
    params.push(...groupTypes);
  }
  if (category) {
    clauses.push("a.category=?");
    params.push(category);
  }
  if (favorite === "1") clauses.push("favorite=1");
  if (mine === "1")
    clauses.push(
      "(a.category IN ('上傳','我的範本','我的生成與編輯') OR json_extract(a.meta,'$.custom')=1 OR a.path LIKE '/library/uploads/%' OR json_type(a.meta,'$.productionJob')='text')",
    );
  if (industry) {
    clauses.push("json_extract(a.meta,'$.industry')=?");
    params.push(industry);
  }
  if (style) {
    clauses.push("a.meta LIKE ?");
    params.push("%" + style + "%");
  }
  const where = clauses.length ? " WHERE " + clauses.join(" AND ") : "";
  {
    const snapshots=new Map(materialRows(db).map(a=>[a.id,a]));
    const rows = db
      .prepare(
        "SELECT a.id FROM assets a LEFT JOIN material_asset_state s ON s.asset_id=a.id" +
          where +
          " ORDER BY favorite DESC,name",
      )
      .all(...params)
      .map((a) => snapshots.get(a.id))
      .filter(
        (a) =>
          (!folder || materialFolder(a) === folder) &&
          (!dynamics || materialDynamic(a) === (dynamics === "dynamic")),
      );
    const designs=trash==='1'?rows:groupMaterialDesigns(rows);
    designs.sort(
      (a, b) =>
        Number(!!b.meta?.productionEvidence) -
        Number(!!a.meta?.productionEvidence),
    );
    return {
      items: designs.slice(
        Math.max(0, +offset || 0),
        Math.max(0, +offset || 0) + Math.min(120, Math.max(1, +limit || 60)),
      ),
      total: designs.length,
      versionTotal:rows.length,
    };
  }
}
export function getMaterialDesignVariants(db,asset){
 const key=materialDesignKey(asset);
 return materialRows(db).filter(a=>a.type===asset.type&&!a.deleted_at&&!a.hidden&&materialDesignKey(a)===key)
  .sort((a,b)=>Number(materialDynamic(a))-Number(materialDynamic(b))||a.id.localeCompare(b.id))
  .map(a=>({id:a.id,name:a.name,dynamic:materialDynamic(a)}));
}
