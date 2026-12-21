import { useEffect, useState } from "react";
import { Dialog } from "./Dialogs";
import {
  Input,
  NumberField,
  Toggle,
  TextArea,
  Select,
  JsonField,
} from "./Fields";
const currency = (n: number) =>
  new Intl.NumberFormat("zh-TW", { style: "currency", currency: "TWD" }).format(
    n / 100,
  );
const date = (v: string) =>
  new Date(v).toLocaleString("zh-TW", { timeZone: "Asia/Taipei" });
const localInput = (v: string) =>
  new Date(v)
    .toLocaleString("sv-SE", { timeZone: "Asia/Taipei" })
    .replace(" ", "T")
    .slice(0, 16);
export function BusinessDialog({
  api,
  download,
  close,
}: {
  api: any;
  download: any;
  close: () => void;
}) {
  const [tab, setTab] = useState("catalog"),
    [data, setData] = useState<any>(null),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [draft, setDraft] = useState<any>(null),
    [subject, setSubject] = useState("ORBITA 最新消息"),
    [body, setBody] = useState("向你分享新的產品與活動。"),
    [email, setEmail] = useState(""),
    [memberName, setMemberName] = useState(""),
    [password, setPassword] = useState("");
  async function load() {
    try {
      setData(await api("/business"));
    } catch (e) {
      setError((e as Error).message);
    }
  }
  useEffect(() => {
    load();
  }, []);
  async function run(action: () => Promise<any>, message = "已儲存") {
    try {
      setError("");
      await action();
      await load();
      setNotice(message);
    } catch (e) {
      setError((e as Error).message);
    }
  }
  const saveDraft = () =>
    run(() =>
      api(
        "/business/" +
          (tab === "catalog" ? "catalog" : "slots") +
          "/" +
          draft.id,
        { method: "PUT", body: JSON.stringify(draft) },
      ),
    );
  return (
    <Dialog
      title="商務與網站訪客"
      subtitle="本機沙盒：訂單、會員、預約及郵件預覽共用真實的本機資料流程。"
      close={close}
      wide
    >
      <div className="advanced-nav">
        {[
          ["catalog", "商品"],
          ["orders", "訂單"],
          ["members", "訪客會員"],
          ["slots", "預約與課程"],
          ["bookings", "預約紀錄"],
          ["newsletter", "電子報"],
          ["outbox", "寄送預覽"],
          ["commerce", "費用規則"],
          ["services", "服務介面"],
        ].map(([id, label]) => (
          <button
            key={id}
            className={tab === id ? "active" : ""}
            onClick={() => {
              setTab(id);
              load();
              setDraft(null);
              setNotice("");
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="dialog-content">
        {error && (
          <p className="error-banner" role="alert">
            {error}
          </p>
        )}
        {notice && (
          <p className="operation-note" role="status">
            {notice}
          </p>
        )}
        {!data ? (
          <p>載入中…</p>
        ) : (
          <>
            {["catalog", "slots"].includes(tab) && (
              <>
                <div className="section-toolbar">
                  <h3>{tab === "catalog" ? "商品目錄" : "場次與可預約時段"}</h3>
                  <button
                    className="small-button"
                    onClick={() => {
                      const id = crypto.randomUUID();
                      setDraft(
                        tab === "catalog"
                          ? {
                              id,
                              title: "新商品",
                              description: "",
                              price: 100000,
                              stock: 10,
                              variants: ["標準版"],
                              digital: false,
                              model: "edge",
                            }
                          : {
                              id,
                              title: "新場次",
                              start: new Date(
                                Date.now() + 86400000,
                              ).toISOString(),
                              end: new Date(
                                Date.now() + 90000000,
                              ).toISOString(),
                              capacity: 4,
                              kind: "appointment",
                            },
                      );
                    }}
                  >
                    新增{tab === "catalog" ? "商品" : "場次"}
                  </button>
                </div>
                <div className="business-grid">
                  <div>
                    {data[tab].map((x: any) => (
                      <button
                        key={x.id}
                        className="cms-row"
                        onClick={() => setDraft({ ...x })}
                      >
                        <strong>{x.title}</strong>
                        <small>
                          {tab === "catalog"
                            ? currency(x.price) + " · 庫存 " + x.stock
                            : date(x.start) + " · " + x.capacity + " 人"}
                        </small>
                      </button>
                    ))}
                  </div>
                  <div className="business-card">
                    {draft ? (
                      <>
                        <Input
                          label="名稱"
                          value={draft.title}
                          onChange={(title) => setDraft({ ...draft, title })}
                        />
                        {tab === "catalog" ? (
                          <>
                            <TextArea
                              label="說明"
                              value={draft.description}
                              onChange={(description) =>
                                setDraft({ ...draft, description })
                              }
                            />
                            <div className="field-grid">
                              <NumberField
                                label="價格 NT$"
                                value={draft.price / 100}
                                min={0}
                                onChange={(n) =>
                                  setDraft({
                                    ...draft,
                                    price: Math.round(n * 100),
                                  })
                                }
                              />
                              <NumberField
                                label="庫存"
                                value={draft.stock}
                                min={0}
                                onChange={(stock) =>
                                  setDraft({ ...draft, stock })
                                }
                              />
                            </div>
                            <Input
                              label="規格（逗號分隔）"
                              value={draft.variants.join(",")}
                              onChange={(v) =>
                                setDraft({
                                  ...draft,
                                  variants: v
                                    .split(",")
                                    .map((x) => x.trim())
                                    .filter(Boolean),
                                })
                              }
                            />
                            <Select
                              label="產品視覺"
                              value={draft.model || "edge"}
                              options={["edge", "sensor", "controller"]}
                              onChange={(model) =>
                                setDraft({ ...draft, model })
                              }
                            />
                            <Toggle
                              label="數位商品（免運費）"
                              value={draft.digital}
                              onChange={(digital) =>
                                setDraft({ ...draft, digital })
                              }
                            />
                            <Select
                              label="訂閱權益"
                              value={draft.tier || ""}
                              options={[
                                ["", "無"],
                                ["pro", "Pro 沙盒訂閱"],
                              ]}
                              onChange={(tier) => setDraft({ ...draft, tier })}
                            />
                          </>
                        ) : (
                          <>
                            <Input
                              label="開始時間（台北）"
                              type="datetime-local"
                              value={localInput(draft.start)}
                              onChange={(v) => {
                                if (v)
                                  setDraft({
                                    ...draft,
                                    start: new Date(
                                      v + ":00+08:00",
                                    ).toISOString(),
                                  });
                              }}
                            />
                            <Input
                              label="結束時間（台北）"
                              type="datetime-local"
                              value={localInput(draft.end)}
                              onChange={(v) => {
                                if (v)
                                  setDraft({
                                    ...draft,
                                    end: new Date(
                                      v + ":00+08:00",
                                    ).toISOString(),
                                  });
                              }}
                            />
                            <NumberField
                              label="名額"
                              value={draft.capacity}
                              min={1}
                              max={500}
                              onChange={(capacity) =>
                                setDraft({ ...draft, capacity })
                              }
                            />
                            <Select
                              label="類型"
                              value={draft.kind}
                              options={[
                                ["appointment", "展示預約"],
                                ["course", "課程"],
                                ["event", "活動票券"],
                              ]}
                              onChange={(kind) => setDraft({ ...draft, kind })}
                            />
                          </>
                        )}
                        <button className="primary-button" onClick={saveDraft}>
                          儲存{tab === "catalog" ? "商品" : "場次"}
                        </button>
                      </>
                    ) : (
                      <p className="muted">選取一筆資料，或新增資料。</p>
                    )}
                  </div>
                </div>
              </>
            )}
            {tab === "orders" && (
              <div className="business-table-wrap">
                <table className="business-table">
                  <thead>
                    <tr>
                      <th>訂單／訪客</th>
                      <th>內容</th>
                      <th>金額</th>
                      <th>沙盒狀態</th>
                      <th>操作</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.orders.map((o: any) => (
                      <tr key={o.id}>
                        <td>
                          {o.reference}
                          <small className="muted">{o.email}</small>
                        </td>
                        <td>
                          {o.items.map((i: any) => (
                            <div key={i.id + i.variant}>
                              {i.title} × {i.quantity}
                            </div>
                          ))}
                        </td>
                        <td>{currency(o.total)}</td>
                        <td>
                          {
                            (
                              {
                                pending: "待模擬付款",
                                sandbox_paid: "沙盒已付款",
                                fulfilled: "已模擬交付",
                                cancelled: "已取消",
                                refunded: "沙盒已退款",
                              } as any
                            )[o.status]
                          }
                        </td>
                        <td>
                          <div className="row-buttons">
                            {(o.status === "pending"
                              ? ["sandbox_paid", "cancelled"]
                              : ["sandbox_paid", "fulfilled"].includes(o.status)
                                ? [
                                    ...(o.status === "sandbox_paid"
                                      ? ["fulfilled"]
                                      : []),
                                    "refunded",
                                  ]
                                : []
                            ).map((status) => (
                              <button
                                key={status}
                                onClick={() =>
                                  run(
                                    () =>
                                      api("/orders/" + o.id + "/status", {
                                        method: "POST",
                                        body: JSON.stringify({ status }),
                                      }),
                                    "訂單狀態已更新；未發生實際款項交易",
                                  )
                                }
                              >
                                {
                                  (
                                    {
                                      sandbox_paid: "模擬付款",
                                      cancelled: "取消",
                                      fulfilled: "模擬交付",
                                      refunded: "模擬退款",
                                    } as any
                                  )[status]
                                }
                              </button>
                            ))}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {!data.orders.length && (
                  <p className="empty-state">
                    請先至示範官網的商店完成沙盒結帳。
                  </p>
                )}
              </div>
            )}
            {tab === "members" && (
              <>
                <p className="operation-note">
                  這裡的帳號僅供示範網站訪客使用，與母系統員工登入分開。
                </p>
                <div className="business-grid">
                  <div className="business-card">
                    <h3>建立沙盒訪客</h3>
                    <Input
                      label="訪客姓名"
                      value={memberName}
                      onChange={setMemberName}
                    />
                    <Input
                      label="電子郵件"
                      type="email"
                      value={email}
                      onChange={setEmail}
                    />
                    <Input
                      label="訪客密碼（至少 10 字）"
                      type="password"
                      value={password}
                      onChange={setPassword}
                      autoComplete="new-password"
                    />
                    <button
                      className="primary-button"
                      onClick={() =>
                        run(
                          () =>
                            api("/visitors/register", {
                              method: "POST",
                              body: JSON.stringify({
                                name: memberName,
                                email,
                                password,
                              }),
                            }),
                          "已建立網站訪客，可以在示範官網登入",
                        )
                      }
                    >
                      建立訪客
                    </button>
                  </div>
                  <div>
                    {data.members.map((m: any) => (
                      <div className="business-card" key={m.id}>
                        <strong>{m.name}</strong>
                        <p>{m.email}</p>
                        <small>
                          權益：{m.tier === "pro" ? "Pro 沙盒訂閱" : "一般訪客"}
                        </small>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
            {tab === "bookings" && (
              <div className="business-table-wrap">
                <table className="business-table">
                  <thead>
                    <tr>
                      <th>票券</th>
                      <th>場次／台北時間</th>
                      <th>訪客</th>
                      <th>狀態</th>
                      <th>操作</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.bookings.map((b: any) => (
                      <tr key={b.id}>
                        <td>{b.reference}</td>
                        <td>
                          {b.title}
                          <div className="muted">{date(b.start)}</div>
                        </td>
                        <td>
                          {b.name}
                          <div className="muted">{b.email}</div>
                        </td>
                        <td>
                          {b.status === "confirmed" ? "已確認" : "已取消"}
                        </td>
                        <td>
                          <a
                            className="small-button"
                            href={"/api/booking/" + b.id + "/calendar"}
                            download="orbita-booking.ics"
                          >
                            行事曆
                          </a>
                          {b.status === "confirmed" && (
                            <button
                              className="small-button"
                              onClick={() =>
                                run(
                                  () =>
                                    api("/bookings/" + b.id + "/cancel", {
                                      method: "POST",
                                      body: "{}",
                                    }),
                                  "已取消，名額已釋出",
                                )
                              }
                            >
                              取消預約
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {tab === "newsletter" && (
              <div className="business-grid">
                <div className="business-card">
                  <h3>建立電子報預覽</h3>
                  <Input label="主旨" value={subject} onChange={setSubject} />
                  <TextArea
                    label="內容"
                    value={body}
                    onChange={setBody}
                    rows={8}
                  />
                  <button
                    className="primary-button"
                    onClick={() =>
                      run(async () => {
                        const r = await api("/campaigns", {
                          method: "POST",
                          body: JSON.stringify({ subject, body }),
                        });
                        setNotice(
                          "已為 " + r.queued + " 位已確認訂閱者建立沙盒郵件",
                        );
                      }, "電子報已建立於寄送預覽")
                    }
                  >
                    建立沙盒寄送預覽
                  </button>
                </div>
                <div>
                  <h3>訂閱名單</h3>
                  {data.subscribers.map((s: any) => (
                    <div className="record-row" key={s.email}>
                      <span>{s.email}</span>
                      <span>
                        {
                          (
                            {
                              pending: "待確認",
                              subscribed: "已確認",
                              unsubscribed: "已退訂",
                            } as any
                          )[s.status]
                        }
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {tab === "outbox" && (
              <>
                {data.outbox.map((m: any) => (
                  <details className="business-card" key={m.id}>
                    <summary>
                      {m.subject} · {m.recipient}
                    </summary>
                    <p className="muted">
                      本機預覽，未對外寄送 · {date(m.created)}
                    </p>
                    <pre
                      style={{
                        whiteSpace: "pre-wrap",
                        overflowWrap: "anywhere",
                      }}
                    >
                      {m.body}
                    </pre>
                    <div className="row-buttons">
                      <button
                        onClick={async () => {
                          const blob = await download(
                            "/outbox/" + m.id + ".eml",
                          );
                          const a = document.createElement("a"),
                            url = URL.createObjectURL(blob);
                          a.href = url;
                          a.download = "orbita-message.eml";
                          a.click();
                          setTimeout(() => URL.revokeObjectURL(url), 3000);
                        }}
                      >
                        下載 EML
                      </button>
                      {m.kind === "confirmation" && (
                        <button
                          onClick={() =>
                            run(
                              () =>
                                api(
                                  "/visitors/newsletter/confirm?token=" +
                                    m.body.split("token=")[1].trim(),
                                ),
                              "訂閱已確認，可建立電子報預覽",
                            )
                          }
                        >
                          在沙盒確認訂閱
                        </button>
                      )}
                    </div>
                  </details>
                ))}
                {!data.outbox.length && (
                  <p className="empty-state">
                    請先在示範網站訂閱電子報，或建立電子報預覽。
                  </p>
                )}
              </>
            )}
            {tab === "commerce" && (
              <div className="business-card">
                <h3>沙盒費用與優惠</h3>
                <NumberField
                  label="示範稅率 %（人工設定）"
                  value={data.commerce.taxBps / 100}
                  min={0}
                  max={100}
                  step={0.1}
                  onChange={(n) =>
                    setData({
                      ...data,
                      commerce: {
                        ...data.commerce,
                        taxBps: Math.round(n * 100),
                      },
                    })
                  }
                />
                <NumberField
                  label="運費 NT$"
                  value={data.commerce.shipping / 100}
                  min={0}
                  onChange={(n) =>
                    setData({
                      ...data,
                      commerce: {
                        ...data.commerce,
                        shipping: Math.round(n * 100),
                      },
                    })
                  }
                />
                <NumberField
                  label="免運門檻 NT$"
                  value={data.commerce.freeShipping / 100}
                  min={0}
                  onChange={(n) =>
                    setData({
                      ...data,
                      commerce: {
                        ...data.commerce,
                        freeShipping: Math.round(n * 100),
                      },
                    })
                  }
                />
                <JsonField
                  label="優惠碼（code／percent）"
                  value={data.commerce.coupons}
                  onApply={(coupons) =>
                    setData({
                      ...data,
                      commerce: { ...data.commerce, coupons },
                    })
                  }
                />
                <button
                  className="primary-button"
                  onClick={() =>
                    run(() =>
                      api("/business/commerce/default", {
                        method: "PUT",
                        body: JSON.stringify(data.commerce),
                      }),
                    )
                  }
                >
                  儲存費用規則
                </button>
              </div>
            )}
            {tab === "services" && (
              <>
                <p className="operation-note">
                  正式服務尚未指定。以下選項保存介接意圖；本輪的金流、寄送、主機及翻譯皆維持本機沙盒。
                </p>
                <div className="business-grid">
                  {[
                    ["paymentProvider", "金流服務", ["sandbox", "stripe"]],
                    ["mailProvider", "寄信服務", ["outbox", "smtp"]],
                    ["translationProvider", "翻譯服務", ["manual", "http"]],
                  ].map(([key, label, options]) => (
                    <div className="business-card" key={String(key)}>
                      <Select
                        label={String(label)}
                        value={
                          data.services[String(key)] || (options as string[])[0]
                        }
                        options={options as string[]}
                        onChange={(v) =>
                          setData({
                            ...data,
                            services: { ...data.services, [String(key)]: v },
                          })
                        }
                      />
                      <p className="muted">
                        {key === "paymentProvider"
                          ? "正式接入須提供商家與 webhook 設定；目前不收款。"
                          : key === "mailProvider"
                            ? "正式接入須設定 SMTP／寄件驗證；目前只產生本機 EML。"
                            : "可設定翻譯提供者；目前使用人工語系內容。"}
                      </p>
                    </div>
                  ))}
                  <div className="business-card">
                    <Input
                      label="預計公開網域"
                      value={data.services.domain || ""}
                      onChange={(domain) =>
                        setData({
                          ...data,
                          services: { ...data.services, domain },
                        })
                      }
                    />
                    <p className="muted">尚未部署、變更 DNS 或申請憑證。</p>
                  </div>
                </div>
                <button
                  className="primary-button"
                  onClick={() =>
                    run(() =>
                      api("/business/services/default", {
                        method: "PUT",
                        body: JSON.stringify(data.services),
                      }),
                    )
                  }
                >
                  儲存服務選項
                </button>
              </>
            )}
          </>
        )}
      </div>
    </Dialog>
  );
}
