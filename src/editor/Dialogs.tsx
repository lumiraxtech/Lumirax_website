import { templatePage } from "../shared/design.mjs";
import { useEffect, useRef, useState } from "react";
import {NavigationEditor} from './NavigationEditor';
import {FooterLayoutEditor} from './FooterLayoutEditor';
import {LUMIRAX_COMPANY_CONTACT,updateLumiraxContact} from '../shared/lumirax-contact.mjs';
import {lumiraxFooterSettings,type LumiraxFooterSettings} from '../shared/lumirax-footer';
import {assetPath,safeLink,validateNavigation} from '../shared/core.mjs';
import {
  X,
  Search,
  Star,
  Upload,
  ArrowUpRight,
  Plus,
  Trash2,
  Download,
  Check,
  Globe,
  AlertCircle,
  Inbox,
  History,
  FileCheck,
  Copy,
} from "lucide-react";
import type { Asset, Project, Page } from "../shared/types";
import { auditProject, uid } from "../shared/core.mjs";
import {
  Field,
  Input,
  TextArea,
  Select,
  Toggle,
  NumberField,
  JsonField,
} from "./Fields";
type Api = (path: string, options?: RequestInit) => Promise<any>;
const dialogStack:HTMLDivElement[]=[];
export function Dialog({
  title,
  subtitle,
  close,
  children,
  wide = false,
}: {
  title: string;
  subtitle?: string;
  close: () => void;
  children: React.ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const old = document.activeElement as HTMLElement;
    const current=ref.current!;dialogStack.push(current);
    ref.current?.focus();
    const key = (e: KeyboardEvent) => {
      if(dialogStack.at(-1)!==current)return;
      if (e.key === "Escape") close();
      if (e.key === "Tab") {
        const focusable = ref.current?.querySelectorAll<HTMLElement>(
          'button,a,input,select,textarea,[tabindex="0"]',
        );
        if (!focusable?.length) return;
        const first = focusable[0],
          last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", key);
    return () => {
      const at=dialogStack.indexOf(current);if(at>=0)dialogStack.splice(at,1);
      old?.focus();
      document.removeEventListener("keydown", key);
    };
  }, []);
  return (
    <div
      className="dialog-backdrop"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div
        className={"dialog " + (wide ? "dialog-wide" : "")}
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
      >
        <header>
          <div>
            <h2>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button
            className="icon-button"
            aria-label="關閉對話框"
            onClick={close}
          >
            <X size={18} />
          </button>
        </header>
        {children}
      </div>
    </div>
  );
}
export function AssetDialog({
  api,
  close,
  choose,
  initialType = "",
}: {
  api: Api;
  close: () => void;
  choose: (a: Asset) => void;
  initialType?: string;
}) {
  const [q, setQ] = useState(""),
    [type, setType] = useState(initialType),
    [favorite, setFavorite] = useState(false),
    [offset, setOffset] = useState(0),
    [data, setData] = useState<{ items: Asset[]; total: number }>({
      items: [],
      total: 0,
    }),
    [detail, setDetail] = useState<Asset | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [license, setLicense] = useState("自有素材"),
    [author, setAuthor] = useState(""),
    [source, setSource] = useState("");
  const seq = useRef(0),
    file = useRef<HTMLInputElement>(null);
  async function load() {
    const id = ++seq.current;
    try {
      const result = await api(
        "/assets?" +
          new URLSearchParams({
            q,
            type,
            favorite: favorite ? "1" : "",
            offset: String(offset),
            limit: "60",
          }),
      );
      if (id === seq.current) setData(result);
    } catch (e) {
      setError((e as Error).message);
    }
  }
  useEffect(() => {
    const timer = setTimeout(load, 180);
    return () => clearTimeout(timer);
  }, [q, type, favorite, offset]);
  async function upload(files: FileList | null) {
    if (!files) return;
    setBusy(true);
    try {
      for (const f of Array.from(files).slice(0, 36)) {
        if (
          f.size >
          (f.type.startsWith("video/") || f.name.toLowerCase().endsWith(".glb")
            ? 20_000_000
            : 4_000_000)
        )
          throw new Error(f.name + " 超過大小限制");
        if (
          license === "CC BY 4.0" &&
          (!author.trim() || !/^https?:\/\//.test(source))
        )
          throw new Error("CC BY 素材請填寫作者及原始來源網址");
        const data = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = reject;
          reader.readAsDataURL(f);
        });
        await api("/upload", {
          method: "POST",
          body: JSON.stringify({
            name: f.name,
            data,
            license,
            author: author || "工作區使用者",
            source,
          }),
        });
      }
      setType("image");
      setQ("");
      setOffset(0);
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog
      title="素材資料庫"
      subtitle="每一份素材，都保留來源與授權。"
      close={close}
      wide
    >
      <div className="asset-toolbar">
        <label className="search-box">
          <Search size={15} />
          <input
            aria-label="搜尋素材"
            placeholder="搜尋圖示、背景、區塊…"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setOffset(0);
            }}
          />
        </label>
        <button
          className={"small-button " + (favorite ? "active" : "")}
          onClick={() => {
            setFavorite(!favorite);
            setOffset(0);
          }}
        >
          <Star size={14} />
          收藏
        </button>
        <select
          aria-label="上傳素材授權"
          value={license}
          onChange={(e) => setLicense(e.target.value)}
        >
          {["自有素材", "CC0", "CC BY 4.0", "MIT", "ISC", "OFL-1.1"].map(
            (v) => (
              <option key={v}>{v}</option>
            ),
          )}
        </select>
        <input
          className="attribution-input"
          aria-label="素材作者"
          value={author}
          onChange={(e) => setAuthor(e.target.value)}
          placeholder="素材作者"
        />
        <input
          className="attribution-input"
          aria-label="素材原始來源網址"
          value={source}
          onChange={(e) => setSource(e.target.value)}
          placeholder="原始來源網址"
        />
        <button
          className="small-button"
          disabled={busy}
          onClick={() => file.current?.click()}
        >
          <Upload size={14} />
          {busy ? "匯入中…" : "上傳素材"}
        </button>
        <input
          ref={file}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/svg+xml,video/mp4,video/webm,.glb,model/gltf-binary"
          multiple
          hidden
          onChange={(e) => upload(e.target.files)}
        />
      </div>
      <div className="asset-body">
        <nav className="asset-categories">
          {[
            ["", "全部素材"],
            ["icon", "圖示"],
            ["image", "背景與圖片"],
            ["block", "區塊版型"],
            ["motion", "動畫預設"],
            ["frame", "影格序列"],
            ["video", "影片"],
            ["model", "三維模型"],
            ["hdri", "攝影棚光源"],
            ["font", "字型"],
          ].map(([id, name]) => (
            <button
              key={id}
              className={type === id ? "active" : ""}
              onClick={() => {
                setType(id);
                setOffset(0);
              }}
            >
              {name}
            </button>
          ))}
          <div className="asset-license-note">
            授權隨輸出套件保留。
            <br />
            上傳前請確認擁有使用權。
            <br />
            <a href="https://polyhaven.com" target="_blank" rel="noreferrer">
              Powered by Poly Haven ↗
            </a>
          </div>
        </nav>
        <div className="asset-results">
          {error && <p className="error-banner">{error}</p>}
          <div className="asset-count">
            <span>{data.total.toLocaleString()} 份素材</span>
            <span>
              {Math.min(offset + 1, data.total)}–
              {Math.min(offset + 60, data.total)}
            </span>
          </div>
          <div
            className={
              "asset-grid " + (type === "icon" ? "asset-grid-icons" : "")
            }
          >
            {data.items.map((a) => (
              <div
                key={a.id}
                className={
                  "asset-card " + (detail?.id === a.id ? "active" : "")
                }
              >
                <button className="asset-main" onClick={() => setDetail(a)}>
                  <div className={"asset-preview asset-" + a.type}>
                    {["icon", "image", "frame"].includes(a.type) ? (
                      <img src={a.path} alt={a.name} loading="lazy" />
                    ) : a.type === "hdri" ? (
                      <div className="hdri-orb" />
                    ) : a.type === "video" ? (
                      <span className="motion-preview">▷</span>
                    ) : a.type === "model" ? (
                      <span className="motion-preview">◇</span>
                    ) : a.type === "font" ? (
                      <span className="font-preview">Ag 字</span>
                    ) : a.type === "motion" ? (
                      <span className="motion-preview">↗</span>
                    ) : (
                      <div className="block-preview">
                        <i />
                        <i />
                        <i />
                      </div>
                    )}
                  </div>
                  <span>{a.name}</span>
                  <small>
                    {a.category} · {a.license}
                  </small>
                </button>
                <button
                  className={"asset-star " + (a.favorite ? "starred" : "")}
                  aria-label={(a.favorite ? "取消收藏 " : "收藏 ") + a.name}
                  onClick={async () => {
                    await api("/assets/" + a.id + "/favorite", {
                      method: "POST",
                      body: JSON.stringify({ favorite: !a.favorite }),
                    });
                    load();
                  }}
                >
                  <Star size={13} fill={a.favorite ? "currentColor" : "none"} />
                </button>
              </div>
            ))}
          </div>
          <div className="pagination">
            <button
              disabled={offset === 0}
              onClick={() => setOffset(Math.max(0, offset - 60))}
            >
              上一頁
            </button>
            <span>
              {Math.floor(offset / 60) + 1} /{" "}
              {Math.max(1, Math.ceil(data.total / 60))}
            </span>
            <button
              disabled={offset + 60 >= data.total}
              onClick={() => setOffset(offset + 60)}
            >
              下一頁
            </button>
          </div>
        </div>
        {detail && (
          <aside className="asset-detail">
            <h3>{detail.name}</h3>
            <span className="tiny-badge">{detail.license}</span>
            <dl>
              <dt>來源</dt>
              <dd>
                {detail.source.startsWith("http") ? (
                  <a href={detail.source} target="_blank" rel="noreferrer">
                    官方來源 ↗
                  </a>
                ) : (
                  detail.source
                )}
              </dd>
              <dt>作者</dt>
              <dd>{detail.author}</dd>
              <dt>SHA-256</dt>
              <dd className="hash">{detail.sha256}</dd>
            </dl>
            <button className="primary-button" onClick={() => choose(detail)}>
              使用此素材
              <Plus size={15} />
            </button>
            <p className="muted">
              圖示與圖片可放入畫布；區塊、動態及光源會套用至相應元素。
            </p>
          </aside>
        )}
      </div>
    </Dialog>
  );
}
export function CmsDialog({
  project,
  change,
  close,
}: {
  project: Project;
  change: (fn: (p: Project) => void) => void;
  close: () => void;
}) {
  const [collection, setCollection] = useState(
      Object.keys(project.collections)[0],
    ),
    [selected, setSelected] = useState(""),
    [newName, setNewName] = useState(""),
    [field, setField] = useState("");
  const c = project.collections[collection],
    item = c?.items.find((x) => x.id === selected);
  return (
    <Dialog
      title="內容管理"
      subtitle="集合內容直接連動網站卡片，並可由頁面建立詳細介紹。"
      close={close}
      wide
    >
      <div className="cms-layout">
        <aside>
          <span className="property-title">內容集合</span>
          {Object.entries(project.collections).map(([id, c]) => (
            <button
              className={id === collection ? "active" : ""}
              key={id}
              onClick={() => {
                setCollection(id);
                setSelected("");
              }}
            >
              {c.name}
              <span>{c.items.length}</span>
            </button>
          ))}
          <Input label="新集合名稱" value={newName} onChange={setNewName} />
          <button
            className="small-button"
            disabled={!newName.trim()}
            onClick={() => {
              const id = uid("collection");
              change((p) => {
                p.collections[id] = {
                  name: newName,
                  fields: ["title", "slug", "description"],
                  items: [],
                };
              });
              setCollection(id);
              setNewName("");
            }}
          >
            新增集合
          </button>
        </aside>
        <div className="cms-list">
          <div className="section-toolbar">
            <h3>{c?.name}</h3>
            <button
              className="small-button"
              onClick={() => {
                const id = uid("item");
                change((p) => {
                  p.collections[collection].items.push({
                    id,
                    title: "新內容",
                    slug: "new-" + id.slice(-6),
                    description: "",
                  });
                });
                setSelected(id);
              }}
            >
              <Plus size={13} />
              新增內容
            </button>
          </div>
          {c?.items.map((it) => (
            <button
              className={"cms-row " + (it.id === selected ? "active" : "")}
              key={it.id}
              onClick={() => setSelected(it.id)}
            >
              <strong>{it.title || "未命名"}</strong>
              <small>{it.category || it.slug}</small>
              <ArrowUpRight size={13} />
            </button>
          ))}
          <div className="cms-schema">
            <span className="property-title">欄位</span>
            <div className="schema-tags">
              {c?.fields.map((f) => (
                <span key={f}>{f}</span>
              ))}
            </div>
            <Input label="新增欄位（英文）" value={field} onChange={setField} />
            <button
              className="small-button"
              disabled={
                !/^[a-z][a-zA-Z0-9_]{0,40}$/.test(field) ||
                c?.fields.includes(field)
              }
              onClick={() => {
                change((p) => {
                  p.collections[collection].fields.push(field);
                });
                setField("");
              }}
            >
              加入欄位
            </button>
          </div>
        </div>
        <div className="cms-editor">
          {item ? (
            <>
              <div className="section-toolbar">
                <span className="property-title">編輯內容</span>
                <button
                  className="icon-button danger"
                  aria-label="刪除內容"
                  onClick={() => {
                    change((p) => {
                      p.collections[collection].items = p.collections[
                        collection
                      ].items.filter((it) => it.id !== selected);
                    });
                    setSelected("");
                  }}
                >
                  <Trash2 size={14} />
                </button>
              </div>
              {c.fields.map((f) =>
                ["body", "description"].includes(f) ? (
                  <TextArea
                    key={f}
                    label={f}
                    value={item[f]}
                    onChange={(v) =>
                      change((p) => {
                        p.collections[collection].items.find(
                          (it) => it.id === selected,
                        )![f] = v;
                      })
                    }
                  />
                ) : (
                  <Input
                    key={f}
                    label={f}
                    value={item[f]}
                    onChange={(v) =>
                      change((p) => {
                        p.collections[collection].items.find(
                          (it) => it.id === selected,
                        )![f] = v;
                      })
                    }
                  />
                ),
              )}
              <button
                className="small-button"
                onClick={() =>
                  change((p) => {
                    if (p.pages.some((page) => page.slug === item.slug)) return;
                    p.pages.push(templatePage(p, collection, item));
                  })
                }
              >
                建立同網址的介紹頁
              </button>
              <p className="muted">
                新建立的介紹頁使用資料繫結；集合內容更新會連動標題與內文，版面可在畫布中調整。
              </p>
            </>
          ) : (
            <div className="empty-state">選取一筆內容，或新增內容。</div>
          )}
        </div>
      </div>
    </Dialog>
  );
}
type ProjectFields = { project: Project; change: (fn: (p: Project) => void) => void };

function LumiraxContactFields({project,change}:ProjectFields) {
  const contact = {...LUMIRAX_COMPANY_CONTACT,...project.settings.companyContact};
  const fields = [
    ['address','公司地址'],['phone','連絡電話'],['email','聯絡信箱'],['businessHours','營業時間'],['taxId','統一編號'],
  ] as const;
  return <>
    {fields.map(([key,label])=><Input key={key} label={label} value={contact[key]} maxLength={300}
      onChange={value=>change(p=>updateLumiraxContact(p,{[key]:value}))}/>)}
    <p className="muted">地址與營業時間會同步更新聯絡相關頁面。</p>
  </>;
}

function LumiraxFooterFields({project,change}:ProjectFields) {
  const footer = lumiraxFooterSettings(project);
  const changeFooter = <K extends keyof LumiraxFooterSettings,>(key:K,value:LumiraxFooterSettings[K]) => change(p=>{
    p.settings.lumiraxFooter = {...p.settings.lumiraxFooter,[key]:value};
  });
  const invalidAction = !!footer.actionHref.trim() && safeLink(footer.actionHref.trim()) === '#';
  const invalidPrivacy = !!footer.privacyHref.trim() && safeLink(footer.privacyHref.trim()) === '#';
  return <>
    <p className="muted">這裡的變更會套用至全站頁尾。標語、按鈕文字或底部說明留空即可隱藏。</p>
    <Input label="頁尾中文標語" value={footer.title} maxLength={180} onChange={v=>changeFooter('title',v)}/>
    <Input label="頁尾英文標語" value={footer.english} maxLength={360} onChange={v=>changeFooter('english',v)}/>
    <div className="field-grid">
      <Input label="頁尾按鈕文字" value={footer.actionLabel} maxLength={60} onChange={v=>changeFooter('actionLabel',v)}/>
      <Input label="頁尾按鈕連結" value={footer.actionHref} maxLength={500} placeholder="/inquiry" aria-invalid={invalidAction || undefined} onChange={v=>changeFooter('actionHref',v)}/>
    </div>
    <Input label="頁尾標誌圖片路徑（留空沿用網站標誌）" value={footer.logo} maxLength={500}
      placeholder="/library/…" aria-invalid={!!footer.logo.trim() && !assetPath(footer.logo.trim()) || undefined} onChange={v=>changeFooter('logo',v)}/>
    <h3>聯絡資訊</h3>
    <LumiraxContactFields project={project} change={change}/>
    <h3>底部資訊</h3>
    <div className="field-grid">
      <Input label="版權署名" value={footer.legalName} maxLength={120} onChange={v=>changeFooter('legalName',v)}/>
      <Input label="頁尾底部說明" value={footer.notice} maxLength={180} onChange={v=>changeFooter('notice',v)}/>
      <Input label="隱私連結文字" value={footer.privacyLabel} maxLength={60} onChange={v=>changeFooter('privacyLabel',v)}/>
      <Input label="隱私連結網址" value={footer.privacyHref} maxLength={500} placeholder="/policy-privacy" aria-invalid={invalidPrivacy || undefined} onChange={v=>changeFooter('privacyHref',v)}/>
    </div>
    {(invalidAction || invalidPrivacy) && <p className="muted">連結請輸入站內路徑（如 /inquiry）或完整網址。</p>}
    <Toggle label="顯示頁尾導覽連結" value={footer.showNavigation} onChange={v=>changeFooter('showNavigation',v)}/>
    <p className="muted">可在「全站」分頁編輯主選單和頁尾共用的連結。</p>
  </>;
}

export function SettingsDialog({
  project,
  page,
  change,
  close,
  initialTab = "site",
}: ProjectFields & {
  page: Page;
  close: () => void;
  initialTab?: "site" | "footer";
}) {
  const isLumirax = project.settings.siteIdentity === 'lumirax';
  const [tab, setTab] = useState<string>(initialTab),
    issues = auditProject(project);
  const setPage = (key: string, value: any) =>
    change((p) => {
      (p.pages.find((x) => x.id === page.id)!.seo as any)[key] = value;
    });
  return (
    <Dialog
      title="網站設定"
      subtitle="全站樣式、頁面搜尋資訊與品質檢查。"
      close={close}
      wide={tab === "footer-layout"}
    >
      <div className="dialog-tabs">
        {[
          ["site", "全站"],
          ...(isLumirax ? [["footer", "共用頁尾"], ["footer-layout", "頁尾排版"]] : []),
          ["seo", "此頁 SEO"],
          ["audit", "品質檢查"],
          ["services", "服務狀態"],
        ].map(([id, name]) => (
          <button
            className={id === tab ? "active" : ""}
            aria-pressed={id === tab}
            key={id}
            onClick={() => setTab(id)}
          >
            {name}
          </button>
        ))}
      </div>
      <div className="dialog-content">
        {tab === "footer-layout" && <FooterLayoutEditor project={project} change={change}/>}
        {tab === "site" && (
          <>
            <Input
              label="專案名稱"
              value={project.name}
              onChange={(v) =>
                change((p) => {
                  p.name = v;
                })
              }
            />
            <div className="field-grid">
              <Input
                label="品牌名稱"
                value={project.brand}
                onChange={(v) =>
                  change((p) => {
                    p.brand = v;
                  })
                }
              />
              <Input
                label="品牌副標"
                value={project.tagline}
                onChange={(v) =>
                  change((p) => {
                    p.tagline = v;
                  })
                }
              />
            </div>
            <div className="field-grid">
              <Input
                label="品牌色"
                type="color"
                value={project.theme.accent}
                onChange={(v) =>
                  change((p) => {
                    p.theme.accent = v;
                  })
                }
              />
              <Input
                label="背景色"
                type="color"
                value={project.theme.background}
                onChange={(v) =>
                  change((p) => {
                    p.theme.background = v;
                  })
                }
              />
            </div>
            <Select
              label="全站字型"
              value={project.theme.font}
              options={[
                [
                  "Inter Variable, Noto Sans TC Variable, sans-serif",
                  "Inter + 思源黑體",
                ],
                ["Noto Sans TC Variable, sans-serif", "思源黑體"],
                ["Georgia, Noto Sans TC Variable, serif", "Georgia + 思源黑體"],
              ]}
              onChange={(v) =>
                change((p) => {
                  p.theme.font = v;
                })
              }
            />
            <Input
              label="正式網站網址（供輸出 SEO 使用）"
              value={project.settings.siteUrl}
              onChange={(v) =>
                change((p) => {
                  p.settings.siteUrl = v;
                })
              }
            />
            <Select
              label="預設語言"
              value={project.settings.locale}
              options={["zh-Hant", "en", "ja", "ko", "zh-Hans"]}
              onChange={(v) =>
                change((p) => {
                  p.settings.locale = v;
                })
              }
            />
            {!isLumirax && <Input
              label="頁尾標語"
              value={
                project.settings.footerText || "Precision, in every dimension."
              }
              onChange={(v) =>
                change((p) => {
                  p.settings.footerText = v;
                })
              }
            />}
            {isLumirax&&<>
              <Input label="網站標誌圖片路徑" value={project.settings.logo||''} onChange={v=>change(p=>{p.settings.logo=v;})}/>
              <LumiraxContactFields project={project} change={change}/>
              <NavigationEditor project={project} change={change}/>
            </>}
            <details><summary>進階導覽資料</summary>
            <JsonField
              label="主選單（label / href）"
              validate={validateNavigation}
              value={
                project.settings.navigation || [
                  { label: "設備產品", href: "/equipment" },
                  { label: "軟體平台", href: "/software" },
                  { label: "新聞中心", href: "/news" },
                  { label: "關於晶序", href: "/about" },
                ]
              }
              onApply={(v) => {
                if (
                  v.every(
                    (x: any) =>
                      typeof x.label === "string" && typeof x.href === "string",
                  )
                )
                  change((p) => {
                    p.settings.navigation = v;
                  });
              }}
            />
            </details><p className="info-note">
              這裡控制網站的視覺樣式。母系統帳號、基本設定與權限未在此建立另一份。
            </p>
          </>
        )}
        {tab === "footer" && isLumirax && <LumiraxFooterFields project={project} change={change}/>}
        {tab === "seo" && (
          <>
            <p className="muted">正在編輯：{page.name}</p>
            <Input
              label="搜尋標題"
              value={page.seo.title}
              onChange={(v) => setPage("title", v)}
            />
            <TextArea
              label="搜尋描述"
              value={page.seo.description}
              onChange={(v) => setPage("description", v)}
            />
            <Toggle
              label="不讓搜尋引擎索引此頁"
              value={page.seo.noindex}
              onChange={(v) => setPage("noindex", v)}
            />
            <Select
              label="頁面語言"
              value={page.locale || project.settings.locale}
              options={["zh-Hant", "en", "ja", "ko", "zh-Hans"]}
              onChange={(v) =>
                change((p) => {
                  p.pages.find((x) => x.id === page.id)!.locale = v;
                })
              }
            />
            <div className="seo-preview">
              <small>
                {project.settings.siteUrl}/{page.slug}
              </small>
              <h3>{page.seo.title}</h3>
              <p>{page.seo.description}</p>
            </div>
          </>
        )}
        {tab === "audit" && (
          <>
            <div className="audit-summary">
              <FileCheck size={26} />
              <div>
                <strong>{issues.length} 項建議</strong>
                <p>檢查標題結構、連結、替代文字與媒體設定。</p>
              </div>
            </div>
            {issues.map((issue: any, i: number) => (
              <div className="audit-row" key={i}>
                <AlertCircle size={14} />
                <div>
                  <strong>{issue.page}</strong>
                  <p>{issue.text}</p>
                </div>
              </div>
            ))}
          </>
        )}
        {tab === "services" && (
          <div className="service-list">
            {[
              ["本機草稿、版本、內容集合", "已啟用"],
              ["本機表單收件與瀏覽統計", "已啟用"],
              ["靜態 HTML / CSS / JS 匯出", "已啟用"],
              ["母系統正式 SSO / 功能權限", "待正式介接"],
              ["公開網域 / 主機 / TLS", "未設定"],
              ["電子報確認 / EML 寄送預覽", "本機沙盒"],
              ["商店 / 訂單 / 訪客會員 / 預約", "本機沙盒"],
              ["同步元件 / 跨視窗合併 / 留言", "已啟用"],
              ["宣告式擴充 / 隔離程式區塊", "已啟用"],
              ["正式收款 / 寄信 / 簡訊 / 翻譯", "未設定"],
            ].map(([name, status]) => (
              <div key={name}>
                <span>{name}</span>
                <small className={status === "已啟用" ? "status-on" : ""}>
                  {status}
                </small>
              </div>
            ))}
            <p className="info-note">
              本機發布產生不可變的預覽版本。它不會上傳到公網，也不會開啟母系統入口。
            </p>
          </div>
        )}
      </div>
    </Dialog>
  );
}
export function RecordsDialog({
  projectId='orbita',
  kind,
  api,
  restore,
  close,
}: {
  projectId?:string;
  kind: "submissions" | "history" | "analytics";
  api: Api;
  restore: (rev: number) => Promise<void>;
  close: () => void;
}) {
  const [rows, set] = useState<any[]>([]),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const load = () =>
    api('/project/'+projectId+'/' + (kind === "history" ? "revisions" : kind))
      .then(set)
      .catch((e) => setError(e.message));
  useEffect(() => {
    load();
  }, [kind]);
  return (
    <Dialog
      title={
        kind === "history"
          ? "版本紀錄"
          : kind === "submissions"
            ? "表單收件匣"
            : "網站瀏覽統計"
      }
      subtitle={
        kind === "history"
          ? "還原會建立新版本，保留所有既有紀錄。"
          : kind === "submissions"
            ? "僅此工作區示範網站送出的內容。"
            : "本機預覽的頁面瀏覽次數，不記錄 IP 或身分。"
      }
      close={close}
    >
      <div className="dialog-content">
        {error && <p className="error-banner">{error}</p>}
        {!rows.length && <div className="empty-state">目前沒有紀錄。</div>}
        {rows.map((r, i) => (
          <div
            key={i}
            className={"record-row " + (r.archived ? "archived" : "")}
          >
            {kind === "history" ? (
              <>
                <div>
                  <strong>
                    版本 {r.revision} · {r.label}
                  </strong>
                  <small>
                    {new Date(r.created).toLocaleString("zh-TW", {
                      timeZone: "Asia/Taipei",
                    })}
                  </small>
                </div>
                <button
                  className="small-button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      await restore(r.revision);
                      close();
                    } catch (e) {
                      setError((e as Error).message);
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  還原
                </button>
              </>
            ) : kind === "analytics" ? (
              <>
                <div>
                  <strong>/{r.page || "首頁"}</strong>
                  <small>{r.day}</small>
                </div>
                <b>{r.count}</b>
              </>
            ) : (
              <>
                <details>
                  <summary>
                    <strong>
                      {r.name} · {r.company || "未填公司"}
                    </strong>
                    <small>
                      {new Date(r.created).toLocaleString("zh-TW", {
                        timeZone: "Asia/Taipei",
                      })}
                    </small>
                  </summary>
                  <p>{r.email}</p>
                  <p className="submission-message">{r.message}</p>
                  {Object.entries(r.extra || {}).map(
                    ([key, item]: [string, any]) => (
                      <p key={key}>
                        {item.label}：
                        {typeof item.value === "boolean"
                          ? item.value
                            ? "是"
                            : "否"
                          : item.value}
                      </p>
                    ),
                  )}
                  <small>來源 /{r.page}</small>
                </details>
                <button
                  className="small-button"
                  onClick={async () => {
                    await api("/submissions/" + r.id + "/archive", {
                      method: "POST",
                      body: JSON.stringify({ archived: !r.archived }),
                    });
                    load();
                  }}
                >
                  {r.archived ? "取消封存" : "封存"}
                </button>
              </>
            )}
          </div>
        ))}
      </div>
    </Dialog>
  );
}
export function PublishDialog({
  project,
  api,
  save,
  revision,
  close,
}: {
  project: Project;
  api: Api;
  save: () => Promise<void>;
  revision: () => number;
  close: () => void;
}) {
  const [url, setUrl] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [published, setPublished] = useState<any[]>([]);
  useEffect(() => {
    api("/project/"+project.id+"/publications")
      .then(setPublished)
      .catch(() => {});
  }, []);
  async function publish() {
    setBusy(true);
    try {
      await save();
      const result = await api("/project/"+project.id+"/publish", {
        method: "POST",
        body: JSON.stringify({ expectedRevision: revision() }),
      });
      setUrl(result.url);
      setPublished([
        { id: result.id, revision: result.revision, created: result.created },
        ...published,
      ]);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog
      title="發布與匯出"
      subtitle="建立固定版本供本機驗收，或下載可自行部署的網站。"
      close={close}
    >
      <div className="dialog-content">
        <div className="publish-card">
          <Globe size={28} />
          <h3>本機發布版本</h3>
          <p>草稿持續編輯，已發布的快照保持不變。</p>
          <button className="primary-button" onClick={publish} disabled={busy}>
            {busy ? "正在建立…" : "建立本機發布版本"}
            <ArrowUpRight size={14} />
          </button>
          {url && (
            <a
              className="published-link"
              href={url}
              target="_blank"
              rel="noreferrer"
            >
              開啟發布版本
              <ArrowUpRight size={14} />
            </a>
          )}
        </div>
        {error && <p className="error-banner">{error}</p>}
        <div className="section-toolbar">
          <span className="property-title">已發布版本</span>
          <span className="muted">{published.length} 個</span>
        </div>
        {published.slice(0, 8).map((p) => (
          <a
            key={p.id}
            className="published-row"
            href={"/published/" + p.id + "/"}
            target="_blank"
            rel="noreferrer"
          >
            <span>草稿版本 {p.revision}</span>
            <small>
              {new Date(p.created).toLocaleString("zh-TW", {
                timeZone: "Asia/Taipei",
              })}
            </small>
            <ArrowUpRight size={13} />
          </a>
        ))}
        <p className="info-note">
          公開主機與網域尚未設定。母系統入口仍維持準備中與預設關閉。
        </p>
      </div>
    </Dialog>
  );
}
export function HelpDialog({ close }: { close: () => void }) {
  return (
    <Dialog title="工作台操作" close={close}>
      <div className="dialog-content help-content">
        <p>
          <b>1. 編輯頁面</b>
          <br />
          左側切換頁面，在畫布點選元素或從圖層選取。雙擊文字可直接修改；按 Tab
          或點空白完成。
        </p>
        <p>
          <b>2. 建立版面</b>
          <br />
          新增面板提供基本元素與完整區段。圖層拖曳到另一列可排序，按住 Shift
          拖到容器可放入。右側調整網格、內距、文字與色彩。
        </p>
        <p>
          <b>3. 響應式設計</b>
          <br />
          頂端切換桌面、平板與手機。桌面設定為基礎，平板與手機的屬性只覆寫該斷點。
        </p>
        <p>
          <b>4. 動態效果</b>
          <br />
          右側「動態」選擇進場、滾動、懸停、點擊或循環。調整起訖影格，拖動底部時間軸檢視。按播放在畫布試看，預覽頁可完整滾動。
        </p>
        <p>
          <b>5. 素材與內容</b>
          <br />
          素材庫支援搜尋、收藏、授權檢視及安全圖片上傳。內容集合管理設備與新聞。表單資料在收件匣，版本紀錄可還原。
        </p>
        <p>
          <b>6. 發布與輸出</b>
          <br />
          發布建立本機固定版本。匯出 ZIP
          包含網站程式、頁面、使用的素材及授權；靜態表單需要另接服務。
        </p>
        <div className="shortcut-list">
          {[
            ["Ctrl / ⌘ + S", "立即儲存"],
            ["Ctrl / ⌘ + Z", "復原"],
            ["Ctrl / ⌘ + Shift + Z", "重做"],
            ["Ctrl / ⌘ + D", "複製元素"],
            ["Delete", "刪除選取元素"],
            ["Esc", "關閉對話框"],
          ].map(([key, label]) => (
            <div key={key}>
              <kbd>{key}</kbd>
              <span>{label}</span>
            </div>
          ))}
        </div>
      </div>
    </Dialog>
  );
}
