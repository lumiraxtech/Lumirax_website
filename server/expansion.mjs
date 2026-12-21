import { randomUUID, randomBytes } from "node:crypto";
import { getProject, saveProject } from "./db.mjs";
import {
  initBusiness,
  seedBusiness,
  settings,
  putSettings,
  listSettings,
  quote,
  checkout,
  transitionOrder,
  registerMember,
  loginMember,
  visitor,
  projectForVisitor,
  book,
  cancelBooking,
  calendar,
  subscribe,
  confirmSubscription,
  queueCampaign,
  digest,
} from "./business.mjs";
import { platformPreferences } from "../src/shared/platform.mjs";
import { importWordPress } from "./wordpress.mjs";
import {
  mergeDocuments,
  validateExtension,
  publicSearch,
  validateRedirects,
} from "../src/shared/design.mjs";
const parse = (row) => (row ? JSON.parse(row.document) : null);
const fail = (message, status = 400) => {
  const e = new Error(message);
  e.status = status;
  throw e;
};
export function installExpansion(app, { db, auth, root, sessions }) {
  initBusiness(db);
  if (getProject(db)) seedBusiness(db);
  const listeners = new Set();
  const attempts = new Map();
  const visitorRate = (req, res, next) => {
    const now = Date.now(),
      key = req.ip + ":" + req.path;
    for (const [id, entry] of attempts)
      if (entry.until < now) attempts.delete(id);
    const entry = attempts.get(key) || { count: 0, until: now + 600000 };
    entry.count++;
    attempts.set(key, entry);
    if (entry.count > 30)
      return res
        .status(429)
        .set("Retry-After", "600")
        .json({ error: "操作過於頻繁，請稍後再試" });
    next();
  };
  const emit = (data) => {
    for (const client of listeners)
      client.res.write("data: " + JSON.stringify(data) + "\n\n");
  };
  const origin = (req, res, next) =>
    req.headers.origin === `http://${req.headers.host}`
      ? next()
      : res.status(403).json({ error: "不允許跨來源操作" });
  app.use((req, res, next) => {
    res.on("finish", () => {
      if (
        res.statusCode < 300 &&
        ["PUT", "POST"].includes(req.method) &&
        /\/api\/project\/[a-zA-Z0-9_-]+(?:\/(?:restore|merge))?$/.test(req.path)
      )
        {const projectId=req.path.split('/')[3];emit({ type: 'revision',projectId, revision: getProject(db,projectId)?.revision });}
    });
    next();
  });
  app.get("/api/preferences", auth, (req, res) =>
    res.json(
      platformPreferences(
        parse(
          db
            .prepare(
              "SELECT document FROM studio_preferences WHERE id='development'",
            )
            .get(),
        ) || {},
      ),
    ),
  );
  app.post("/api/import/wordpress", auth, (req, res, next) => {
    try {
      res.json(importWordPress(req.body.xml));
    } catch (e) {
      e.status = 400;
      next(e);
    }
  });
  app.put("/api/preferences", auth, (req, res) => {
    const prefs = platformPreferences(req.body);
    db.prepare(
      "INSERT INTO studio_preferences VALUES('development',?) ON CONFLICT(id) DO UPDATE SET document=excluded.document",
    ).run(JSON.stringify(prefs));
    res.json(prefs);
  });
  app.get("/api/collaboration/events", auth, (req, res) => {
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders();
    const client = { res, token: req.headers["x-studio-token"] };
    listeners.add(client);
    res.write(
      "data: " +
        JSON.stringify({ type: "ready", revision: getProject(db)?.revision }) +
        "\n\n",
    );
    const timer = setInterval(() => {
      const last = sessions.get(client.token);
      if (!last || Date.now() - last > 480000) {
        res.end();
        return;
      }
      res.write(": heartbeat\n\n");
    }, 15000);
    req.on("close", () => {
      clearInterval(timer);
      listeners.delete(client);
    });
  });
  app.post("/api/collaboration/presence", auth, (req, res) => {
    emit({
      type: "presence",
      projectId:req.headers['x-studio-project']||'orbita',
      actor: String(req.body.actor || "設計視窗").slice(0, 50),
      nodeId: String(req.body.nodeId || "").slice(0, 80),
      at: Date.now(),
    });
    res.json({ ok: true });
  });
  app.post("/api/project/:id/merge", auth, (req, res, next) => {
    try {
      const row = db
          .prepare(
            "SELECT document FROM revisions WHERE project_id=? AND revision=?",
          )
          .get(req.params.id, req.body.baseRevision),
        remote = getProject(db, req.params.id);
      if (!row || !remote) fail("找不到合併基準", 404);
      const result = mergeDocuments(
        parse(row),
        req.body.project,
        remote.project,
      );
      if (result.conflicts.length)
        return res.status(409).json({
          error: "同一欄位有不同修改，請保留草稿後處理衝突",
          conflicts: result.conflicts,
        });
      res.json({
        project: result.project,
        ...saveProject(db, result.project, remote.revision, "合併其他視窗變更"),
      });
    } catch (e) {
      next(e);
    }
  });
  app.get("/api/comments", auth, (req, res) =>
    res.json(
      db
        .prepare(
          "SELECT * FROM studio_comments WHERE project_id=? ORDER BY created DESC",
        )
        .all(req.headers['x-studio-project']||'orbita'),
    ),
  );
  app.post("/api/comments", auth, (req, res) => {
    if (
      typeof req.body.body !== "string" ||
      !req.body.body.trim() ||
      req.body.body.length > 3000
    )
      return res.status(400).json({ error: "留言須為 1–3000 字" });
    db.prepare("INSERT INTO studio_comments VALUES(?,?,?,?,?,?,0,?)").run(
      randomUUID(),
      req.headers['x-studio-project']||'orbita',
      String(req.body.pageId || "").slice(0, 80),
      String(req.body.nodeId || "").slice(0, 80),
      req.body.body.trim(),
      String(req.body.actor || "設計視窗").slice(0, 60),
      new Date().toISOString(),
    );
    emit({ type: "comments",projectId:req.headers['x-studio-project']||'orbita' });
    res.json({ ok: true });
  });
  app.post("/api/comments/:id/resolve", auth, (req, res) => {
    db.prepare("UPDATE studio_comments SET resolved=? WHERE id=? AND project_id=?").run(
      req.body.resolved ? 1 : 0,
      req.params.id,
      req.headers['x-studio-project']||'orbita',
    );
    res.json({ ok: true });
  });
  app.get("/api/branches", auth, (req, res) =>
    res.json(
      db
        .prepare(
          "SELECT id,base_revision,name,created FROM studio_branches WHERE project_id=? ORDER BY created DESC",
        )
        .all(req.headers['x-studio-project']||'orbita'),
    ),
  );
  app.post("/api/branches", auth, (req, res) => {
    const current = getProject(db,req.headers['x-studio-project']||'orbita'),
      id = randomUUID();
    db.prepare("INSERT INTO studio_branches VALUES(?,?,?,?,?,?)").run(
      id,
      current.project.id,
      current.revision,
      String(req.body.name || "設計分支").slice(0, 100),
      JSON.stringify(current.project),
      new Date().toISOString(),
    );
    res.json({ id });
  });
  app.post("/api/branches/:id/apply", auth, (req, res, next) => {
    try {
      const row = db
        .prepare("SELECT * FROM studio_branches WHERE id=?")
        .get(req.params.id);
      if (!row) fail("找不到分支", 404);
      if(row.project_id!==(req.headers['x-studio-project']||'orbita'))fail('分支屬於另一個網站',403);
      const current = getProject(db,row.project_id);
      if (current.revision !== req.body.expectedRevision)
        fail("草稿已更新，請重新載入", 409);
      const project = parse(row);
      res.json({
        project,
        ...saveProject(db, project, current.revision, "切換分支 " + row.name),
      });
    } catch (e) {
      next(e);
    }
  });
  app.get("/api/extensions", auth, (req, res) =>
    res.json(
      db
        .prepare("SELECT * FROM studio_extensions")
        .all()
        .map((r) => ({ ...parse(r), enabled: !!r.enabled })),
    ),
  );
  app.post("/api/extensions", auth, (req, res) => {
    const errors = validateExtension(req.body, getProject(db).project);
    if (errors.length)
      return res.status(400).json({ error: errors.join("；") });
    db.prepare(
      "INSERT INTO studio_extensions VALUES(?,?,1) ON CONFLICT(id) DO UPDATE SET document=excluded.document",
    ).run(req.body.id, JSON.stringify(req.body));
    res.json({ ok: true });
  });
  app.post("/api/extensions/:id/toggle", auth, (req, res) => {
    db.prepare("UPDATE studio_extensions SET enabled=? WHERE id=?").run(
      req.body.enabled ? 1 : 0,
      req.params.id,
    );
    res.json({ ok: true });
  });
  app.get("/api/business", auth, (req, res) =>
    res.json({
      catalog: listSettings(db, "catalog"),
      commerce: settings(db, "commerce"),
      slots: listSettings(db, "slots"),
      services: settings(db, "services") || {
        payments: "sandbox",
        mail: "outbox",
        hosting: "manual",
        translation: "manual",
      },
      orders: db
        .prepare("SELECT document FROM studio_orders ORDER BY created DESC")
        .all()
        .map(parse),
      bookings: db
        .prepare("SELECT document FROM studio_bookings")
        .all()
        .map(parse),
      members: db
        .prepare("SELECT id,email,name,tier,created FROM studio_members")
        .all(),
      subscribers: db
        .prepare("SELECT email,status,document FROM studio_subscribers")
        .all()
        .map((r) => ({ ...parse(r), status: r.status })),
      outbox: db
        .prepare("SELECT * FROM studio_outbox ORDER BY created DESC")
        .all(),
    }),
  );
  app.put("/api/business/:kind/:id", auth, (req, res) => {
    const { kind, id } = req.params,
      v = req.body;
    if (!v || typeof v !== "object" || Array.isArray(v))
      return res.status(400).json({ error: "設定需為物件" });
    if (!["catalog", "slots", "commerce", "services"].includes(kind))
      return res.status(400).json({ error: "不支援的資料類型" });
    if (
      kind === "catalog" &&
      (!Number.isInteger(v.price) ||
        v.price < 0 ||
        !Number.isInteger(v.stock) ||
        v.stock < 0 ||
        !Array.isArray(v.variants) ||
        !v.variants.length ||
        v.variants.length > 50 ||
        v.variants.some(
          (s) => typeof s !== "string" || !s.trim() || s.length > 100,
        ) ||
        new Set(v.variants).size !== v.variants.length ||
        typeof v.title !== "string" ||
        !v.title.trim() ||
        v.title.length > 200 ||
        v.price > 1_000_000_000 ||
        v.stock > 1_000_000 ||
        typeof v.digital !== "boolean" ||
        !["", "pro", undefined].includes(v.tier))
    )
      return res.status(400).json({ error: "商品價格、庫存或規格不正確" });
    if (
      kind === "slots" &&
      (!Number.isFinite(Date.parse(v.start)) ||
        !Number.isFinite(Date.parse(v.end)) ||
        Date.parse(v.end) <= Date.parse(v.start) ||
        !Number.isInteger(v.capacity) ||
        v.capacity < 1 ||
        v.capacity > 500 ||
        typeof v.title !== "string" ||
        !v.title.trim() ||
        v.title.length > 200 ||
        !["appointment", "course", "event"].includes(v.kind))
    )
      return res.status(400).json({ error: "場次時間或容量不正確" });
    if (
      kind === "commerce" &&
      (!Number.isInteger(v.taxBps) ||
        v.taxBps < 0 ||
        v.taxBps > 10000 ||
        !Number.isInteger(v.shipping) ||
        v.shipping < 0 ||
        !Number.isInteger(v.freeShipping) ||
        v.freeShipping < 0 ||
        !Array.isArray(v.coupons) ||
        v.coupons.some(
          (c) =>
            typeof c.code !== "string" ||
            !Number.isFinite(c.percent) ||
            c.percent < 0 ||
            c.percent > 100,
        ))
    )
      return res.status(400).json({ error: "運費、稅率或折扣不正確" });
    if (
      kind === "services" &&
      Object.keys(v).some(
        (k) =>
          ![
            "payments",
            "mail",
            "hosting",
            "translation",
            "domain",
            "paymentProvider",
            "mailProvider",
            "translationProvider",
          ].includes(k),
      )
    )
      return res
        .status(400)
        .json({ error: "此頁只保存服務選項，不接收密碼或憑證" });
    if (
      kind === "services" &&
      Object.values(v).some(
        (value) => typeof value !== "string" || value.length > 300,
      )
    )
      return res.status(400).json({ error: "服務選項格式不正確" });
    if (
      kind === "slots" &&
      v.capacity <
        db
          .prepare(
            "SELECT count(*) n FROM studio_bookings WHERE slot_id=? AND status='confirmed'",
          )
          .get(id).n
    )
      return res.status(409).json({ error: "容量不能少於已確認的預約人數" });
    res.json(
      putSettings(db, kind, id, {
        ...v,
        ...(["slots", "catalog"].includes(kind) ? { id } : {}),
      }),
    );
  });
  app.post("/api/orders/:id/status", auth, (req, res, next) => {
    try {
      res.json(transitionOrder(db, req.params.id, req.body.status));
    } catch (e) {
      next(e);
    }
  });
  app.post("/api/bookings/:id/cancel", auth, (req, res, next) => {
    try {
      res.json(cancelBooking(db, req.params.id));
    } catch (e) {
      next(e);
    }
  });
  app.post("/api/campaigns", auth, (req, res, next) => {
    try {
      res.json(queueCampaign(db, req.body));
    } catch (e) {
      next(e);
    }
  });
  app.get("/api/outbox/:id.eml", auth, (req, res) => {
    const row = db
      .prepare("SELECT * FROM studio_outbox WHERE id=?")
      .get(req.params.id);
    if (!row) return res.sendStatus(404);
    const subject = row.subject.replace(/[\r\n]/g, " ");
    res
      .type("message/rfc822")
      .send(
        "From: sandbox@orbita.example\r\nTo: " +
          row.recipient +
          "\r\nSubject: =?UTF-8?B?" +
          Buffer.from(subject).toString("base64") +
          "?=\r\nMIME-Version: 1.0\r\nContent-Type: text/plain; charset=UTF-8\r\n\r\n" +
          row.body,
      );
  });
  app.get("/api/visitors/session", (req, res) =>
    res.json({ member: visitor(db, req) }),
  );
  app.post("/api/visitors/register", origin, visitorRate, (req, res, next) => {
    try {
      res.json(registerMember(db, req.body));
    } catch (e) {
      next(e);
    }
  });
  app.post("/api/visitors/login", origin, visitorRate, (req, res, next) => {
    try {
      const result = loginMember(db, req.body);
      res.setHeader(
        "Set-Cookie",
        "orbita_visitor=" +
          result.token +
          "; HttpOnly; SameSite=Strict; Path=/; Max-Age=480",
      );
      res.json({ member: result.member });
    } catch (e) {
      next(e);
    }
  });
  app.post("/api/visitors/logout", origin, (req, res) => {
    const token = (req.headers.cookie || "")
      .split(";")
      .map((x) => x.trim())
      .find((x) => x.startsWith("orbita_visitor="))
      ?.slice(15);
    if (token)
      db.prepare("DELETE FROM studio_visitor_sessions WHERE token_hash=?").run(
        digest(token),
      );
    res.setHeader(
      "Set-Cookie",
      "orbita_visitor=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0",
    );
    res.json({ ok: true });
  });
  app.get("/api/visitors/orders", (req, res) => {
    const member = visitor(db, req);
    if (!member) return res.status(401).json({ error: "請先登入網站訪客帳號" });
    res.json(
      db
        .prepare("SELECT document FROM studio_orders")
        .all()
        .map(parse)
        .filter((o) => o.memberId === member.id),
    );
  });
  app.get("/api/store/catalog", (req, res) =>
    res.json({
      items: listSettings(db, "catalog"),
      commerce: settings(db, "commerce"),
      sandbox: true,
    }),
  );
  app.post("/api/store/quote", origin, (req, res, next) => {
    try {
      res.json(quote(db, req.body));
    } catch (e) {
      next(e);
    }
  });
  app.post("/api/store/checkout", origin, (req, res, next) => {
    try {
      res.json(checkout(db, req.body, visitor(db, req)));
    } catch (e) {
      next(e);
    }
  });
  app.get("/api/booking/slots", (req, res) =>
    res.json(
      listSettings(db, "slots").map((s) => ({
        ...s,
        available: Math.max(
          0,
          s.capacity -
            db
              .prepare(
                "SELECT count(*) AS n FROM studio_bookings WHERE slot_id=? AND status='confirmed'",
              )
              .get(s.id).n,
        ),
      })),
    ),
  );
  app.post("/api/booking/reserve", origin, (req, res, next) => {
    try {
      res.json(book(db, req.body));
    } catch (e) {
      next(e);
    }
  });
  app.get("/api/booking/:id/calendar", (req, res) => {
    const b = parse(
      db
        .prepare("SELECT document FROM studio_bookings WHERE id=?")
        .get(req.params.id),
    );
    if (!b) return res.sendStatus(404);
    res.type("text/calendar").send(calendar(b));
  });
  app.post("/api/visitors/newsletter", origin, (req, res, next) => {
    try {
      res.json(subscribe(db, req.body));
    } catch (e) {
      next(e);
    }
  });
  app.get("/api/visitors/newsletter/confirm", (req, res, next) => {
    try {
      res.json(confirmSubscription(db, req.query.token));
    } catch (e) {
      next(e);
    }
  });
  app.post("/api/visitors/newsletter/unsubscribe", origin, (req, res) => {
    const member = visitor(db, req);
    if (!member)
      return res.status(401).json({ error: "請先登入同一電子郵件的訪客帳號" });
    db.prepare(
      "UPDATE studio_subscribers SET status='unsubscribed' WHERE email=?",
    ).run(member.email);
    res.json({ ok: true });
  });
  app.get("/api/site/:id/search", (req, res) => {
    const current = getProject(db, req.params.id);
    if (!current) return res.sendStatus(404);
    res.json(
      publicSearch(
        projectForVisitor(current.project, visitor(db, req)),
        req.query.q || "",
      ),
    );
  });
  app.use((req, res, next) => {
    if (!req.path.startsWith("/preview/orbita/")) return next();
    const slug = req.path.slice("/preview/orbita/".length),
      rules = getProject(db)?.project.settings.redirects || [];
    const rule = rules.find((r) => r.from === slug);
    if (rule && validateRedirects(rules))
      return res.redirect(rule.status, "/preview/orbita" + rule.to);
    next();
  });
  return { emit };
}
