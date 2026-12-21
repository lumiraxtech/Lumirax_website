import { useEffect, useState } from "react";
import { Search, X, ShoppingBag, ArrowUpRight, Check } from "lucide-react";
import { ThreeScene } from "./ThreeScene";
import {publicSearch} from '../shared/design.mjs';
const money = (n: number) =>
  new Intl.NumberFormat("zh-TW", { style: "currency", currency: "TWD" }).format(
    n / 100,
  );
async function request(path: string, body?: any) {
  const r = await fetch("/api" + path, {
    method: body ? "POST" : "GET",
    headers: { "Content-Type": "application/json" },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const data = await r.json();
  if (!r.ok) throw new Error(data.error || "操作未完成");
  return data;
}
export function Store({
  design = false,
  exported = false,
}: {
  design?: boolean;
  exported?: boolean;
}) {
  const [catalog, setCatalog] = useState<any[]>([]),
    [cart, setCart] = useState<any[]>([]),
    [coupon, setCoupon] = useState(""),
    [quote, setQuote] = useState<any>(null),
    [error, setError] = useState(""),
    [order, setOrder] = useState<any>(null),
    [busy, setBusy] = useState(false),
    [idem, setIdem] = useState(crypto.randomUUID());
  useEffect(() => {
    if (exported) return;
    request("/store/catalog")
      .then((r) => setCatalog(r.items))
      .catch((e) => setError(e.message));
  }, [exported]);
  useEffect(() => {
    if (!cart.length) {
      setQuote(null);
      return;
    }
    let current = true;
    request("/store/quote", { items: cart, coupon })
      .then((q) => {
        if (current) {
          setQuote(q);
          setError("");
        }
      })
      .catch((e) => {
        if (current) setError(e.message);
      });
    return () => {
      current = false;
    };
  }, [JSON.stringify(cart), coupon]);
  function add(item: any, variant: string) {
    setIdem(crypto.randomUUID());
    setCart((items) => {
      const match = items.find(
        (x) => x.id === item.id && x.variant === variant,
      );
      return match
        ? items.map((x) =>
            x === match ? { ...x, quantity: x.quantity + 1 } : x,
          )
        : [...items, { id: item.id, variant, quantity: 1 }];
    });
    setOrder(null);
  }
  async function submit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (design) return;
    setBusy(true);
    try {
      const data = Object.fromEntries(new FormData(e.currentTarget));
      setOrder(
        await request("/store/checkout", {
          ...data,
          items: cart,
          coupon,
          idempotencyKey: idem,
        }),
      );
      setCart([]);
      setQuote(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  if (exported)
    return (
      <div className="site-service-note">
        此商店需要動態後端。靜態輸出保留設計，請先設定商店服務。
      </div>
    );
  return (
    <section className="site-commerce">
      <div className="sandbox-label">SANDBOX STORE · 不會實際收款</div>
      <div className="store-grid">
        {catalog.map((item) => (
          <Product
            key={item.id}
            item={item}
            add={add}
            disabled={design || busy}
          />
        ))}
      </div>
      {error && (
        <p className="site-feedback" role="alert">
          {error}
        </p>
      )}
      {order && (
        <div className="site-receipt" role="status">
          <Check />
          <h3>已建立沙盒訂單</h3>
          <p>
            {order.reference} · {money(order.total)}
          </p>
          <p>
            請在工作台「商務與訪客 →
            訂單」模擬付款、交付或退款。此流程不會扣款。
          </p>
        </div>
      )}
      {!!cart.length && (
        <div className="store-checkout">
          <div>
            <h3>購物車</h3>
            {cart.map((line, i) => {
              const item = catalog.find((p) => p.id === line.id);
              return (
                <div key={line.id + line.variant} className="cart-row">
                  <div>
                    <strong>{item?.title}</strong>
                    <small>{line.variant}</small>
                  </div>
                  <input
                    aria-label={item?.title + " 數量"}
                    type="number"
                    min={1}
                    max={99}
                    value={line.quantity}
                    onChange={(e) => {
                      setIdem(crypto.randomUUID());
                      setCart(
                        cart.map((x, j) =>
                          j === i
                            ? { ...x, quantity: Math.max(1, +e.target.value) }
                            : x,
                        ),
                      );
                    }}
                  />
                  <button
                    aria-label={"移除 " + item?.title}
                    onClick={() => {
                      setIdem(crypto.randomUUID());
                      setCart(cart.filter((_, j) => j !== i));
                    }}
                  >
                    <X size={15} />
                  </button>
                </div>
              );
            })}
            <label>
              優惠碼
              <input
                aria-label="優惠碼"
                value={coupon}
                onChange={(e) => {
                  setCoupon(e.target.value);
                  setIdem(crypto.randomUUID());
                }}
                placeholder="ORBITA10"
              />
            </label>
            {quote && (
              <div className="quote-summary">
                <span>商品 {money(quote.subtotal)}</span>
                <span>折扣 −{money(quote.discount)}</span>
                <span>
                  運費 {money(quote.shipping)} · 示範稅額 {money(quote.tax)}
                </span>
                <strong>合計 {money(quote.total)}</strong>
              </div>
            )}
          </div>
          <form className="site-form" onSubmit={submit}>
            <h3>沙盒結帳</h3>
            <label>
              姓名
              <input name="name" required maxLength={120} />
            </label>
            <label>
              電子郵件
              <input name="email" type="email" required maxLength={254} />
            </label>
            <p className="site-service-note">
              只建立本機訂單，不輸入付款卡號。
            </p>
            <button className="site-button" disabled={!quote || busy || design}>
              {busy ? "建立中…" : "建立沙盒訂單"}
              <ArrowUpRight size={16} />
            </button>
          </form>
        </div>
      )}
    </section>
  );
}
function Product({
  item,
  add,
  disabled,
}: {
  item: any;
  add: any;
  disabled: boolean;
}) {
  const [variant, set] = useState(item.variants[0]);
  return (
    <article className="store-product">
      <div className="store-visual">
        <ThreeScene model={item.model} reduced />
      </div>
      <small>
        {item.digital ? "SOFTWARE SUBSCRIPTION" : "PRECISION HARDWARE"}
      </small>
      <h3>{item.title}</h3>
      <p>{item.description}</p>
      <strong>{money(item.price)}</strong>
      <label className="store-variant">
        規格
        <select
          aria-label={item.title + " 規格"}
          value={variant}
          onChange={(e) => set(e.target.value)}
        >
          {item.variants.map((v: string) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </label>
      <button
        className="site-button"
        disabled={disabled || item.stock < 1}
        onClick={() => add(item, variant)}
      >
        {item.stock < 1 ? "暫無庫存" : "加入購物車"}
        <ShoppingBag size={14} />
      </button>
    </article>
  );
}
export function MemberArea({
  design = false,
  exported = false,
}: {
  design?: boolean;
  exported?: boolean;
}) {
  const [member, setMember] = useState<any>(null),
    [mode, setMode] = useState("login"),
    [message, setMessage] = useState(""),
    [orders, setOrders] = useState<any[]>([]);
  useEffect(() => {
    if (exported || design) return;
    request("/visitors/session")
      .then((r) => {
        setMember(r.member);
        if (r.member) request("/visitors/orders").then(setOrders);
      })
      .catch(() => {});
  }, [exported, design]);
  async function submit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (design || exported) return;
    const values = Object.fromEntries(new FormData(e.currentTarget));
    try {
      if (mode === "register") {
        await request("/visitors/register", values);
        setMessage("已建立訪客帳號，請登入。");
        setMode("login");
      } else {
        await request("/visitors/login", values);
        location.reload();
      }
    } catch (e) {
      setMessage((e as Error).message);
    }
  }
  if (exported)
    return (
      <div className="site-service-note">
        會員功能需動態後端。靜態套件不包含受保護內容。
      </div>
    );
  return (
    <div className="member-area">
      {member ? (
        <>
          <span className="eyebrow">MEMBER SPACE</span>
          <h2>你好，{member.name}。</h2>
          <p>
            {member.email} ·{" "}
            {member.tier === "pro" ? "Pro 沙盒訂閱" : "一般訪客"}
          </p>
          <button
            className="site-button"
            onClick={async () => {
              await request("/visitors/logout", {});
              location.reload();
            }}
          >
            登出訪客帳號
          </button>
          <h3>我的沙盒訂單</h3>
          {orders.map((o) => (
            <div className="cart-row" key={o.id}>
              <strong>{o.reference}</strong>
              <span>
                {money(o.total)} · {o.status}
              </span>
            </div>
          ))}
          <button
            className="text-link"
            onClick={async () => {
              await request("/visitors/newsletter/unsubscribe", {});
              setMessage("已退訂電子報。");
            }}
          >
            退訂本機電子報
          </button>
        </>
      ) : (
        <form className="site-form" onSubmit={submit}>
          <div className="member-tabs">
            <button
              type="button"
              className={mode === "login" ? "active" : ""}
              onClick={() => setMode("login")}
            >
              訪客登入
            </button>
            <button
              type="button"
              className={mode === "register" ? "active" : ""}
              onClick={() => setMode("register")}
            >
              註冊訪客
            </button>
          </div>
          {mode === "register" && (
            <label>
              姓名
              <input name="name" required maxLength={120} />
            </label>
          )}
          <label>
            電子郵件
            <input name="email" type="email" required autoComplete="username" />
          </label>
          <label>
            訪客密碼
            <input
              name="password"
              type="password"
              required
              minLength={10}
              maxLength={128}
              autoComplete={
                mode === "login" ? "current-password" : "new-password"
              }
            />
          </label>
          <p className="site-service-note">
            這是示範網站的本機訪客帳號。母系統員工請使用原有登入。
          </p>
          <button className="site-button" disabled={design}>
            {mode === "login" ? "登入訪客帳號" : "建立訪客帳號"}
            <ArrowUpRight size={16} />
          </button>
        </form>
      )}
      <p role="status" className="site-feedback">
        {message}
      </p>
    </div>
  );
}
export function Booking({
  design = false,
  exported = false,
}: {
  design?: boolean;
  exported?: boolean;
}) {
  const [slots, setSlots] = useState<any[]>([]),
    [slot, setSlot] = useState(""),
    [message, setMessage] = useState(""),
    [receipt, setReceipt] = useState<any>(null);
  const load = () => request("/booking/slots").then(setSlots);
  useEffect(() => {
    if (!exported) load().catch(() => {});
  }, [exported]);
  async function submit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    try {
      const data = Object.fromEntries(new FormData(e.currentTarget));
      const b = await request("/booking/reserve", {
        ...data,
        slotId: slot,
        idempotencyKey: crypto.randomUUID(),
      });
      setReceipt(b);
      setMessage("預約已確認，票券已建立於本機。");
      load();
    } catch (e) {
      setMessage((e as Error).message);
    }
  }
  if (exported)
    return (
      <div className="site-service-note">
        預約功能需動態後端，靜態網站尚未設定預約服務。
      </div>
    );
  return (
    <div className="booking-grid">
      <div>
        {slots.map((s) => (
          <button
            className={"booking-slot " + (slot === s.id ? "active" : "")}
            key={s.id}
            disabled={!s.available}
            onClick={() => setSlot(s.id)}
          >
            <small>
              {s.kind === "course"
                ? "COURSE"
                : s.kind === "event"
                  ? "EVENT"
                  : "APPOINTMENT"}
            </small>
            <strong>{s.title}</strong>
            <span>
              {new Date(s.start).toLocaleString("zh-TW", {
                timeZone: "Asia/Taipei",
              })}
            </span>
            <em>台北時間 · 剩餘 {s.available} 名</em>
          </button>
        ))}
      </div>
      <form className="site-form" onSubmit={submit}>
        <h3>預約設備展示或課程</h3>
        <label>
          姓名
          <input name="name" required maxLength={120} />
        </label>
        <label>
          電子郵件
          <input name="email" type="email" required />
        </label>
        <button className="site-button" disabled={!slot || design}>
          確認沙盒預約
          <ArrowUpRight size={16} />
        </button>
        <p className="site-feedback" role="status">
          {message}
        </p>
        {receipt && (
          <div className="site-receipt">
            <strong>{receipt.reference}</strong>
            <p>{receipt.title}</p>
            <a
              href={"/api/booking/" + receipt.id + "/calendar"}
              download="orbita-booking.ics"
            >
              加入行事曆 ↗
            </a>
          </div>
        )}
      </form>
    </div>
  );
}
export function Newsletter({
  design = false,
  exported = false,
}: {
  design?: boolean;
  exported?: boolean;
}) {
  const [message, set] = useState("");
  async function submit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (exported) {
      set("靜態網站尚未設定電子報服務。");
      return;
    }
    try {
      const values = Object.fromEntries(new FormData(e.currentTarget));
      const r = await request("/visitors/newsletter", {
        ...values,
        consent: values.consent === "on",
      });
      set(r.message);
    } catch (e) {
      set((e as Error).message);
    }
  }
  return (
    <form className="site-form newsletter-form" onSubmit={submit}>
      <span className="eyebrow">STAY IN THE LOOP</span>
      <h3>掌握下一個消息。</h3>
      <label>
        電子郵件
        <input
          name="email"
          type="email"
          required
          placeholder="name@company.com"
        />
      </label>
      <label className="form-consent">
        <input type="checkbox" name="consent" required />
        我同意訂閱示範電子報，可隨時退訂。
      </label>
      <button className="site-button" disabled={design}>
        訂閱沙盒電子報
        <ArrowUpRight size={16} />
      </button>
      <p className="site-feedback" role="status">
        {message}
      </p>
    </form>
  );
}
export function SiteSearch({
  project,
  base,
  exported = false,
  standalone = false,
}: {
  project: any;
  base: string;
  exported?: boolean;
  standalone?: boolean;
}) {
  const [open, setOpen] = useState(false),
    [q, setQ] = useState(""),
    [items, setItems] = useState<any[]>([]);
  useEffect(() => {
    if (!q.trim()) {
      setItems([]);
      return;
    }
    let current = true;
    const t = setTimeout(() => {
      if (exported) {
        setItems(publicSearch(project,q));
      } else
        request("/site/" + project.id + "/search?q=" + encodeURIComponent(q))
          .then((r) => {
            if (current) setItems(r);
          })
          .catch(() => {});
    }, 180);
    return () => {
      current = false;
      clearTimeout(t);
    };
  }, [q, exported]);
  return (
    <>
      <button
        className="site-search-button"
        aria-label="搜尋網站"
        onClick={() => setOpen(true)}
      >
        <Search size={17} />
        {standalone && "搜尋網站"}
      </button>
      {open && (
        <div
          className="site-search-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="搜尋網站"
        >
          <div>
            <button
              className="site-search-close"
              aria-label="關閉搜尋"
              onClick={() => setOpen(false)}
            >
              <X size={20} />
            </button>
            <h2>尋找你的下一個答案。</h2>
            <input
              aria-label="網站搜尋關鍵字"
              placeholder="搜尋設備、軟體與消息…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              autoFocus
            />
            {items.map((item, i) => (
              <a
                key={i}
                href={
                  exported
                    ? "./" + (item.href.slice(1) || "index") + ".html"
                    : base + item.href
                }
              >
                <strong>{item.title}</strong>
                <p>{item.snippet}</p>
              </a>
            ))}
            {!!q && !items.length && <p>沒有符合的公開內容。</p>}
          </div>
        </div>
      )}
    </>
  );
}
export function SandboxEmbed({
  html,
  height = 350,
}: {
  html: string;
  height?: number;
}) {
  const policy =
    "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'";
  return (
    <iframe
      className="code-sandbox"
      title="隔離互動程式區塊"
      sandbox="allow-scripts"
      referrerPolicy="no-referrer"
      style={{ height, width: "100%", border: 0 }}
      srcDoc={
        '<!doctype html><html><head><meta charset="UTF-8"><meta http-equiv="Content-Security-Policy" content="' +
        policy +
        '"></head><body>' +
        html +
        "</body></html>"
      }
    />
  );
}
export function Gallery({ images = [] }: { images: any[] }) {
  const [index, set] = useState<number | null>(null);
  return (
    <div className="site-gallery">
      {images.map((image, i) => (
        <button key={i} onClick={() => set(i)}>
          <img src={image.src} alt={image.alt || ""} loading="lazy" />
        </button>
      ))}
      {index !== null && (
        <div
          className="lightbox"
          role="dialog"
          aria-modal="true"
          aria-label="圖片檢視"
        >
          <button
            className="lightbox-close"
            aria-label="關閉圖片"
            onClick={() => set(null)}
          >
            <X />
          </button>
          <button
            aria-label="上一張圖片"
            onClick={() => set((index - 1 + images.length) % images.length)}
          >
            ←
          </button>
          <img src={images[index].src} alt={images[index].alt || ""} />
          <button
            aria-label="下一張圖片"
            onClick={() => set((index + 1) % images.length)}
          >
            →
          </button>
        </div>
      )}
    </div>
  );
}
