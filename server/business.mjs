import {
  randomUUID,
  randomBytes,
  createHash,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
const fail = (message, status = 400) => {
  const e = new Error(message);
  e.status = status;
  throw e;
};
export const digest = (value) =>
  createHash("sha256").update(value).digest("hex");
const text = (v, max = 200) =>
  typeof v === "string" ? v.trim().slice(0, max) : "";
const email = (v) => {
  const x = text(v, 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x)) fail("請填寫有效電子郵件");
  return x;
};
const json = (row) => (row ? JSON.parse(row.document) : null);
export function initBusiness(db) {
  db.exec(`
 CREATE TABLE IF NOT EXISTS studio_preferences(id TEXT PRIMARY KEY,document TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS studio_form_responses(id TEXT PRIMARY KEY,form_id TEXT NOT NULL,document TEXT NOT NULL,FOREIGN KEY(id) REFERENCES submissions(id));
 CREATE TABLE IF NOT EXISTS studio_business(kind TEXT NOT NULL,id TEXT NOT NULL,document TEXT NOT NULL,PRIMARY KEY(kind,id));
 CREATE TABLE IF NOT EXISTS studio_orders(id TEXT PRIMARY KEY,idem TEXT UNIQUE NOT NULL,payload_hash TEXT NOT NULL,document TEXT NOT NULL,created TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS studio_members(id TEXT PRIMARY KEY,email TEXT UNIQUE NOT NULL,name TEXT NOT NULL,password_hash TEXT NOT NULL,salt TEXT NOT NULL,tier TEXT DEFAULT 'free',created TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS studio_visitor_sessions(token_hash TEXT PRIMARY KEY,member_id TEXT NOT NULL,expires INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS studio_bookings(id TEXT PRIMARY KEY,idem TEXT UNIQUE NOT NULL,payload_hash TEXT NOT NULL,slot_id TEXT NOT NULL,email TEXT NOT NULL,status TEXT NOT NULL,document TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS studio_subscribers(email TEXT PRIMARY KEY,status TEXT NOT NULL,token_hash TEXT NOT NULL,document TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS studio_outbox(id TEXT PRIMARY KEY,kind TEXT NOT NULL,recipient TEXT NOT NULL,subject TEXT NOT NULL,body TEXT NOT NULL,created TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'sandbox');
 CREATE TABLE IF NOT EXISTS studio_comments(id TEXT PRIMARY KEY,project_id TEXT NOT NULL,page_id TEXT NOT NULL,node_id TEXT NOT NULL,body TEXT NOT NULL,actor TEXT NOT NULL,resolved INTEGER NOT NULL DEFAULT 0,created TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS studio_branches(id TEXT PRIMARY KEY,project_id TEXT NOT NULL,base_revision INTEGER NOT NULL,name TEXT NOT NULL,document TEXT NOT NULL,created TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS studio_extensions(id TEXT PRIMARY KEY,document TEXT NOT NULL,enabled INTEGER NOT NULL DEFAULT 1);
 `);
}
export function settings(db, kind, id = "default") {
  return json(
    db
      .prepare("SELECT document FROM studio_business WHERE kind=? AND id=?")
      .get(kind, id),
  );
}
export function putSettings(db, kind, id, value) {
  db.prepare(
    "INSERT INTO studio_business VALUES(?,?,?) ON CONFLICT(kind,id) DO UPDATE SET document=excluded.document",
  ).run(kind, id, JSON.stringify(value));
  return value;
}
export function listSettings(db, kind) {
  return db
    .prepare("SELECT document FROM studio_business WHERE kind=? ORDER BY id")
    .all(kind)
    .map(json);
}
export function seedBusiness(db) {
  if (!settings(db, "commerce"))
    putSettings(db, "commerce", "default", {
      currency: "TWD",
      taxBps: 500,
      shipping: 15000,
      freeShipping: 5000000,
      coupons: [{ code: "ORBITA10", percent: 10 }],
      sandbox: true,
    });
  if (!listSettings(db, "catalog").length) {
    const products = JSON.parse(
      db.prepare("SELECT document FROM projects WHERE id='orbita'").get()
        .document,
    ).collections.products?.items||[];
    products.forEach((p, i) =>
      putSettings(db, "catalog", p.id, {
        id: p.id,
        title: p.title,
        description: p.description,
        model: p.model,
        price: 2990000 + i * 350000,
        stock: 20,
        variants: ["標準版", "擴充版"],
        digital: false,
      }),
    );
    putSettings(db, "catalog", "flow-pro", {
      id: "flow-pro",
      title: "FLOW Studio Pro 月訂閱",
      description: "沙盒訂閱方案，不會實際扣款。",
      price: 99000,
      stock: 9999,
      variants: ["月方案"],
      digital: true,
      tier: "pro",
      model: "controller",
    });
  }
  if (!listSettings(db, "slots").length) {
    const start = new Date();
    start.setUTCDate(start.getUTCDate() + 2);
    start.setUTCHours(2, 0, 0, 0);
    for (let i = 0; i < 8; i++) {
      const t = +start + i * 86400000;
      putSettings(db, "slots", "slot-" + i, {
        id: "slot-" + i,
        title: i % 2 ? "FLOW Studio 基礎課程" : "設備展示預約",
        start: new Date(t).toISOString(),
        end: new Date(t + 3600000).toISOString(),
        capacity: i % 2 ? 8 : 2,
        kind: i % 2 ? "course" : "appointment",
      });
    }
  }
}
export function quote(db, body) {
  const config = settings(db, "commerce");
  if (
    !Array.isArray(body.items) ||
    body.items.length < 1 ||
    body.items.length > 30
  )
    fail("購物車內容不正確");
  const seen = new Set();
  const items = body.items.map((line) => {
    const product = settings(db, "catalog", line.id);
    if (
      !product ||
      !Number.isInteger(line.quantity) ||
      line.quantity < 1 ||
      line.quantity > 99
    )
      fail("商品或數量不正確");
    const variant = text(line.variant) || product.variants[0];
    if (!product.variants.includes(variant)) fail("規格不正確");
    const key = product.id + variant;
    if (seen.has(key)) fail("購物車重複商品");
    seen.add(key);
    return {
      id: product.id,
      title: product.title,
      quantity: line.quantity,
      variant,
      price: product.price,
      digital: product.digital,
      tier: product.tier || "",
    };
  });
  const grouped = {};
  for (const line of items)
    grouped[line.id] = (grouped[line.id] || 0) + line.quantity;
  for (const [id, qty] of Object.entries(grouped))
    if (settings(db, "catalog", id).stock < qty) fail("庫存不足：" + id, 409);
  const subtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0),
    coupon = config.coupons.find(
      (c) => c.code === text(body.coupon).toUpperCase(),
    );
  if (body.coupon && !coupon) fail("優惠碼不存在");
  const discount = Math.round((subtotal * (coupon?.percent || 0)) / 100),
    shipping =
      items.every((i) => i.digital) || subtotal >= config.freeShipping
        ? 0
        : config.shipping,
    tax = Math.round(((subtotal - discount) * config.taxBps) / 10000);
  return {
    items,
    subtotal,
    discount,
    shipping,
    tax,
    total: subtotal - discount + shipping + tax,
    currency: config.currency,
    coupon: coupon?.code || "",
    sandbox: true,
  };
}
export function checkout(db, body, member = null) {
  if (!/^[\w-]{8,100}$/.test(body.idempotencyKey || ""))
    fail("缺少有效的重複送出識別碼");
  const payload = {
    items: body.items,
    coupon: text(body.coupon),
    email: email(body.email),
    name: text(body.name, 120),
    memberId: member?.id || "",
  };
  if (!payload.name) fail("請填寫訂購人姓名");
  const hash = digest(JSON.stringify(payload));
  db.exec("BEGIN IMMEDIATE");
  try {
    const existing = db
      .prepare("SELECT * FROM studio_orders WHERE idem=?")
      .get(body.idempotencyKey);
    if (existing) {
      if (existing.payload_hash !== hash) fail("此識別碼已用於不同訂單", 409);
      db.exec("COMMIT");
      return json(existing);
    }
    const cost = quote(db, body);
    for (const line of cost.items) {
      const item = settings(db, "catalog", line.id);
      item.stock -= line.quantity;
      putSettings(db, "catalog", line.id, item);
    }
    const order = {
      ...cost,
      id: randomUUID(),
      reference: "ORB-" + randomBytes(4).toString("hex").toUpperCase(),
      name: payload.name,
      email: payload.email,
      memberId: payload.memberId,
      status: "pending",
      created: new Date().toISOString(),
    };
    db.prepare("INSERT INTO studio_orders VALUES(?,?,?,?,?)").run(
      order.id,
      body.idempotencyKey,
      hash,
      JSON.stringify(order),
      order.created,
    );
    db.exec("COMMIT");
    return order;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
export function transitionOrder(db, id, status) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const order = json(
      db.prepare("SELECT document FROM studio_orders WHERE id=?").get(id),
    );
    if (!order) fail("找不到訂單", 404);
    if (order.status === status) {
      db.exec("COMMIT");
      return order;
    }
    const transitions = {
      pending: ["sandbox_paid", "cancelled"],
      sandbox_paid: ["fulfilled", "refunded"],
      fulfilled: ["refunded"],
      refunded: [],
      cancelled: [],
    };
    if (!transitions[order.status]?.includes(status))
      fail("不允許的訂單狀態變更", 409);
    if (["cancelled", "refunded"].includes(status)) {
      for (const line of order.items) {
        const item = settings(db, "catalog", line.id);
        item.stock += line.quantity;
        putSettings(db, "catalog", line.id, item);
      }
    }
    if (order.memberId && order.items.some((i) => i.tier)) {
      const otherPaid = db
        .prepare("SELECT document FROM studio_orders WHERE id<>?")
        .all(id)
        .map(json)
        .some(
          (o) =>
            o.memberId === order.memberId &&
            ["sandbox_paid", "fulfilled"].includes(o.status) &&
            o.items.some((i) => i.tier === "pro"),
        );
      const tier =
        ["sandbox_paid", "fulfilled"].includes(status) || otherPaid
          ? "pro"
          : "free";
      if (tier)
        db.prepare("UPDATE studio_members SET tier=? WHERE id=?").run(
          tier,
          order.memberId,
        );
    }
    order.status = status;
    order.updated = new Date().toISOString();
    db.prepare("UPDATE studio_orders SET document=? WHERE id=?").run(
      JSON.stringify(order),
      id,
    );
    db.exec("COMMIT");
    return order;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
export function registerMember(db, body) {
  const mail = email(body.email),
    name = text(body.name, 120),
    password = body.password;
  if (
    !name ||
    typeof password !== "string" ||
    password.length < 10 ||
    password.length > 128
  )
    fail("請填寫姓名及至少 10 字的訪客密碼");
  const salt = randomBytes(16).toString("hex"),
    hash = scryptSync(password, salt, 64).toString("hex"),
    id = randomUUID();
  try {
    db.prepare(
      "INSERT INTO studio_members(id,email,name,password_hash,salt,created) VALUES(?,?,?,?,?,?)",
    ).run(id, mail, name, hash, salt, new Date().toISOString());
  } catch (e) {
    if (String(e.message).includes("UNIQUE")) fail("此電子郵件已註冊", 409);
    throw e;
  }
  return { id, email: mail, name, tier: "free" };
}
export function loginMember(db, body) {
  if (typeof body.password !== "string" || body.password.length > 128)
    fail("電子郵件或密碼不正確", 401);
  const member = db
    .prepare("SELECT * FROM studio_members WHERE email=?")
    .get(email(body.email));
  const actual = scryptSync(
    typeof body.password === "string" ? body.password : "",
    member?.salt || "dummy",
    64,
  );
  if (
    !member ||
    !timingSafeEqual(actual, Buffer.from(member.password_hash, "hex"))
  )
    fail("電子郵件或密碼不正確", 401);
  const token = randomBytes(32).toString("hex");
  db.prepare("INSERT INTO studio_visitor_sessions VALUES(?,?,?)").run(
    digest(token),
    member.id,
    Date.now() + 480000,
  );
  return {
    token,
    member: {
      id: member.id,
      email: member.email,
      name: member.name,
      tier: member.tier,
    },
  };
}
export function visitor(db, req) {
  const token = (req.headers.cookie || "")
    .split(";")
    .map((s) => s.trim())
    .find((s) => s.startsWith("orbita_visitor="))
    ?.slice(15);
  if (!token) return null;
  const row = db
    .prepare(
      "SELECT m.id,m.email,m.name,m.tier,s.expires FROM studio_visitor_sessions s JOIN studio_members m ON m.id=s.member_id WHERE s.token_hash=?",
    )
    .get(digest(token));
  if (!row || row.expires < Date.now()) return null;
  db.prepare(
    "UPDATE studio_visitor_sessions SET expires=? WHERE token_hash=?",
  ).run(Date.now() + 480000, digest(token));
  return { id: row.id, email: row.email, name: row.name, tier: row.tier };
}
export function projectForVisitor(project, member) {
  const out = structuredClone(project);
  const deniedRecords = new Set(),
    allowedRecords = new Set();
  for (const page of out.pages) {
    const deny =
      (page.access === "members" && !member) ||
      (page.access === "pro" && member?.tier !== "pro");
    if (deny) {
      if (page.binding)
        deniedRecords.add(page.binding.collection + ":" + page.binding.itemId);
      page.nodes = [];
      page.accessDenied = true;
      page.seo = { ...page.seo, description: "" };
    } else if (page.binding)
      allowedRecords.add(page.binding.collection + ":" + page.binding.itemId);
  }
  for (const [id, collection] of Object.entries(out.collections))
    collection.items = collection.items.filter(
      (item) =>
        !deniedRecords.has(id + ":" + item.id) ||
        allowedRecords.has(id + ":" + item.id),
    );
  const needed = new Set();
  const collect = (nodes) => {
    for (const n of nodes) {
      if (n.type === "component" && typeof n.props.componentId === "string")
        needed.add(n.props.componentId);
      collect(n.children || []);
    }
  };
  for (const pg of out.pages) collect(pg.nodes);
  for (let i = 0; i < out.components.length; i++)
    for (const c of out.components) if (needed.has(c.id)) collect([c]);
  out.components = out.components.filter((c) => needed.has(c.id));
  if (out.settings.componentVariants)
    out.settings.componentVariants = Object.fromEntries(
      Object.entries(out.settings.componentVariants).filter(([id]) =>
        needed.has(id),
      ),
    );
  for (const id of out.settings.protectedCollections || [])
    if (!member && out.collections[id]) out.collections[id].items = [];
  return out;
}
export function book(db, body) {
  const mail = email(body.email),
    slot = settings(db, "slots", body.slotId);
  if (!slot || Date.parse(slot.start) < Date.now()) fail("場次已結束或不存在");
  if (!/^[\w-]{8,100}$/.test(body.idempotencyKey || "")) fail("缺少有效識別碼");
  const hash = digest(
    JSON.stringify({ slotId: slot.id, email: mail, name: text(body.name) }),
  );
  db.exec("BEGIN IMMEDIATE");
  try {
    const previous = db
      .prepare("SELECT * FROM studio_bookings WHERE idem=?")
      .get(body.idempotencyKey);
    if (previous) {
      if (previous.payload_hash !== hash) fail("識別碼已用於不同預約", 409);
      db.exec("COMMIT");
      return json(previous);
    }
    const occupied = db
      .prepare(
        "SELECT count(*) AS n FROM studio_bookings WHERE slot_id=? AND status='confirmed'",
      )
      .get(slot.id).n;
    if (occupied >= slot.capacity) fail("此場次已額滿", 409);
    const mine = db
      .prepare(
        "SELECT document FROM studio_bookings WHERE email=? AND status='confirmed'",
      )
      .all(mail)
      .map(json);
    if (
      mine.some(
        (b) =>
          Date.parse(b.start) < Date.parse(slot.end) &&
          Date.parse(b.end) > Date.parse(slot.start),
      )
    )
      fail("你已有重疊時段的預約", 409);
    const booking = {
      id: randomUUID(),
      reference: "TKT-" + randomBytes(4).toString("hex").toUpperCase(),
      slotId: slot.id,
      title: slot.title,
      start: slot.start,
      end: slot.end,
      email: mail,
      name: text(body.name),
      status: "confirmed",
      created: new Date().toISOString(),
    };
    db.prepare("INSERT INTO studio_bookings VALUES(?,?,?,?,?,?,?)").run(
      booking.id,
      body.idempotencyKey,
      hash,
      slot.id,
      mail,
      "confirmed",
      JSON.stringify(booking),
    );
    db.exec("COMMIT");
    return booking;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
export function cancelBooking(db, id) {
  const b = json(
    db.prepare("SELECT document FROM studio_bookings WHERE id=?").get(id),
  );
  if (!b) fail("找不到預約", 404);
  b.status = "cancelled";
  db.prepare(
    "UPDATE studio_bookings SET status='cancelled',document=? WHERE id=?",
  ).run(JSON.stringify(b), id);
  return b;
}
export function calendar(booking) {
  const esc = (s) =>
    String(s)
      .replace(/\\/g, "\\\\")
      .replace(/\r?\n/g, "\\n")
      .replace(/,/g, "\\,")
      .replace(/;/g, "\\;");
  const date = (v) =>
    new Date(v).toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//ORBITA//Sandbox//ZH",
    "BEGIN:VEVENT",
    "UID:" + booking.id + "@orbita.example",
    "DTSTAMP:" + date(booking.created),
    "DTSTART:" + date(booking.start),
    "DTEND:" + date(booking.end),
    "SUMMARY:" + esc(booking.title),
    "DESCRIPTION:" + esc("沙盒預約 " + booking.reference),
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}
export function subscribe(db, body) {
  if (body.consent !== true) fail("請先同意訂閱");
  const mail = email(body.email),
    token = randomBytes(24).toString("hex"),
    document = {
      email: mail,
      name: text(body.name, 120),
      consentAt: new Date().toISOString(),
      expires: Date.now() + 86400000,
    };
  db.prepare(
    "INSERT INTO studio_subscribers VALUES(?,?,?,?) ON CONFLICT(email) DO UPDATE SET status=excluded.status,token_hash=excluded.token_hash,document=excluded.document",
  ).run(mail, "pending", digest(token), JSON.stringify(document));
  const id = randomUUID(),
    confirm = "/api/visitors/newsletter/confirm?token=" + token;
  db.prepare("INSERT INTO studio_outbox VALUES(?,?,?,?,?,?,?)").run(
    id,
    "confirmation",
    mail,
    "請確認 ORBITA 沙盒訂閱",
    "此郵件只存在本機預覽，不會對外寄出。\n確認連結：" + confirm,
    new Date().toISOString(),
    "sandbox",
  );
  return {
    ok: true,
    status: "pending",
    message: "確認信已建立於本機寄送預覽，尚未對外寄出。",
  };
}
export function confirmSubscription(db, token) {
  const row = db
    .prepare("SELECT * FROM studio_subscribers WHERE token_hash=?")
    .get(digest(String(token)));
  if (!row || JSON.parse(row.document).expires < Date.now())
    fail("確認連結已失效");
  db.prepare(
    "UPDATE studio_subscribers SET status='subscribed',token_hash='' WHERE email=?",
  ).run(row.email);
  return { ok: true, status: "subscribed" };
}
export function queueCampaign(db, body) {
  const subject = text(body.subject, 180),
    content = text(body.body, 20000);
  if (!subject || !content) fail("請填寫主旨與內容");
  const people = db
    .prepare("SELECT email FROM studio_subscribers WHERE status='subscribed'")
    .all();
  for (const p of people)
    db.prepare("INSERT INTO studio_outbox VALUES(?,?,?,?,?,?,?)").run(
      randomUUID(),
      "campaign",
      p.email,
      subject,
      content + "\n\n此為本機沙盒郵件。",
      new Date().toISOString(),
      "sandbox",
    );
  return { queued: people.length, mode: "sandbox" };
}
