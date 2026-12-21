export function installCreation(app, { db, auth }) {
  db.exec(
    "CREATE TABLE IF NOT EXISTS creation_drafts(kind TEXT PRIMARY KEY,revision INTEGER NOT NULL,document TEXT NOT NULL,updated TEXT NOT NULL)",
  );
  const read = (kind) => {
    const row = db
      .prepare("SELECT * FROM creation_drafts WHERE kind=?")
      .get(kind);
    return row
      ? {
          kind,
          revision: row.revision,
          draft: JSON.parse(row.document),
          updated: row.updated,
        }
      : { kind, revision: 0, draft: null };
  };
  app.get("/api/creation/drafts/:kind", auth, (req, res) =>
    ["image", "video", "model", "image-batch"].includes(req.params.kind)
      ? res.json(read(req.params.kind))
      : res.status(400).json({ error: "不支援的製作工作區" }),
  );
  app.put("/api/creation/drafts/:kind", auth, (req, res, next) => {
    try {
      const kind = req.params.kind,
        { draft, expectedRevision } = req.body;
      if (
        !["image", "video", "model", "image-batch"].includes(kind) ||
        !draft ||
        typeof draft !== "object" ||
        Array.isArray(draft) ||
        JSON.stringify(draft).length > (kind==='image-batch'?240000:80000) ||
        typeof draft.prompt !== "string" ||
        draft.prompt.length > 8000 ||
        !Array.isArray(draft.referenceIds) ||
        draft.referenceIds.length > 12 ||
        draft.referenceIds.some(
          (id) => typeof id !== "string" || id.length > 100,
        )
      )
        throw new Error("生成草稿格式不正確");
      if(kind==='image-batch'&&(!Array.isArray(draft.entries)||draft.entries.length>600||typeof draft.planId!=='string'||draft.planId.length>100||draft.entries.some(e=>!e||typeof e.sceneId!=='string'||!/^[a-z0-9-]{3,90}$/.test(e.sceneId)||typeof e.received!=='boolean'||(e.jobId!==undefined&&(typeof e.jobId!=='string'||e.jobId.length>100))||(e.assetId!==undefined&&(typeof e.assetId!=='string'||e.assetId.length>100)))||new Set(draft.entries.map(e=>e.sceneId)).size!==draft.entries.length))throw Error('批次進度格式不正確');
      const current = read(kind);
      if (expectedRevision !== current.revision)
        return res
          .status(409)
          .json({
            error:
              "另一視窗已更新此生成草稿；本頁內容已保留，請先下載描述或重新載入。",
          });
      const revision = current.revision + 1,
        updated = new Date().toISOString();
      db.prepare(
        "INSERT INTO creation_drafts VALUES(?,?,?,?) ON CONFLICT(kind) DO UPDATE SET revision=excluded.revision,document=excluded.document,updated=excluded.updated",
      ).run(kind, revision, JSON.stringify(draft), updated);
      res.json({ revision, updated });
    } catch (e) {
      e.status = 400;
      next(e);
    }
  });
}
