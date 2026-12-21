import { parseCsv, exportCsv } from "../shared/importers.mjs";
import {demoExtension} from '../shared/demo-extension.mjs';
import { useEffect, useState } from "react";
import { Dialog } from "./Dialogs";
import {
  Input,
  NumberField,
  Select,
  TextArea,
  JsonField,
  Toggle,
} from "./Fields";
import { uid, clone, findNode, remapNode, walk } from "../shared/core.mjs";
import {
  instance,
  templatePage,
  validateRedirects,
} from "../shared/design.mjs";
import type { Project, Page, StudioNode } from "../shared/types";
export function AdvancedDialog({
  project,
  page,
  node,
  change,
  api,
  save,
  revision,
  adopt,
  insert,
  close,
}: {
  project: Project;
  page: Page;
  node: StudioNode | null;
  change: any;
  api: any;
  save: any;
  revision: number;
  adopt: any;
  insert: any;
  close: () => void;
}) {
  const [tab, setTab] = useState("responsive"),
    [comments, setComments] = useState<any[]>([]),
    [branches, setBranches] = useState<any[]>([]),
    [extensions, setExtensions] = useState<any[]>([]),
    [body, setBody] = useState(""),
    [name, setName] = useState("新設計分支"),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [code, setCode] = useState(""),
    [componentId, setComponent] = useState(project.components[0]?.id || "");
  const component = project.components.find((c) => c.id === componentId);
  async function refresh() {
    setComments(await api("/comments"));
    setBranches(await api("/branches"));
    setExtensions(await api("/extensions"));
  }
  useEffect(() => {
    refresh().catch((e) => setError(e.message));
  }, []);
  async function run(fn: () => Promise<any>, message = "已完成") {
    try {
      await fn();
      await refresh();
      setNotice(message);
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  }
  const updateNode = (fn: any) => {
    if (!node) return;
    change((p: Project) => {
      const current = findNode(p, node.id);
      if (current) fn(current);
    });
  };
  const [importText, setImportText] = useState(""),
    [targetCollection, setTargetCollection] = useState(
      Object.keys(project.collections)[0] || "",
    ),
    [importType, setImportType] = useState("csv");
  return (
    <Dialog
      title="進階設計與協作"
      subtitle="斷點、同步元件、資料繫結、語系、多段動畫、擴充套件與設計分支。"
      close={close}
      wide
    >
      <div className="advanced-nav">
        {[
          ["responsive", "斷點"],
          ["components", "同步元件"],
          ["content", "資料與語系"],
          ["motion", "多段動畫"],
          ["extensions", "擴充套件"],
          ["collaboration", "留言與分支"],
        ].map(([id, label]) => (
          <button
            key={id}
            className={id === tab ? "active" : ""}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="dialog-content">
        {error && <p className="error-banner">{error}</p>}
        {notice && (
          <p className="operation-note" role="status">
            {notice}
          </p>
        )}
        {tab === "responsive" && (
          <>
            <p className="operation-note">
              基礎為桌面。自訂斷點以下會套用該斷點的樣式，再由更小的斷點覆寫。
            </p>
            {(project.settings.breakpoints || []).map((b: any, i: number) => (
              <div className="field-grid business-card" key={b.id}>
                <Input
                  label="斷點名稱"
                  value={b.name}
                  onChange={(v) =>
                    change((p: Project) => {
                      p.settings.breakpoints[i].name = v;
                    })
                  }
                />
                <NumberField
                  label="寬度 px"
                  value={b.width}
                  min={320}
                  max={2560}
                  onChange={(v) =>
                    change((p: Project) => {
                      p.settings.breakpoints[i].width = v;
                    })
                  }
                />
              </div>
            ))}
            <button
              className="small-button"
              onClick={() =>
                change((p: Project) => {
                  p.settings.breakpoints ??= [];
                  p.settings.breakpoints.push({
                    id: uid("bp"),
                    name: "自訂斷點",
                    width: 1100,
                  });
                })
              }
            >
              新增斷點
            </button>
          </>
        )}
        {tab === "components" && (
          <div className="business-grid">
            <div>
              <Select
                label="主元件"
                value={componentId}
                options={project.components.map((c) => [c.id, c.name])}
                onChange={setComponent}
              />
              {!component && (
                <p className="muted">
                  先在圖層選取元素，按「儲存為可重用區塊」。
                </p>
              )}
              {component && (
                <>
                  <Input
                    label="元件名稱"
                    value={component.name}
                    onChange={(v) =>
                      change((p: Project) => {
                        p.components.find((c) => c.id === componentId)!.name =
                          v;
                      })
                    }
                  />
                  <Input
                    label="主元件背景"
                    type="color"
                    value={String(component.style.background || "#25489c")}
                    onChange={(v) =>
                      change((p: Project) => {
                        p.components.find(
                          (c) => c.id === componentId,
                        )!.style.background = v;
                      })
                    }
                  />
                  <TextArea
                    label="主元件文字（文字或按鈕元件）"
                    value={component.props.text || ""}
                    onChange={(v) =>
                      change((p: Project) => {
                        p.components.find(
                          (c) => c.id === componentId,
                        )!.props.text = v;
                      })
                    }
                  />
                  <button
                    className="primary-button"
                    onClick={() => {
                      insert(instance(component));
                      close();
                    }}
                  >
                    插入同步實例
                  </button>
                  <p className="info-note">
                    主元件更新會連動所有實例；實例可以另外指定變體與文字覆寫。
                  </p>
                </>
              )}
            </div>
            <div>
              {component && (
                <>
                  <h3>變體</h3>
                  {(
                    project.settings.componentVariants?.[componentId] || []
                  ).map((v: any, i: number) => (
                    <div className="business-card" key={v.id}>
                      <Input
                        label="變體名稱"
                        value={v.name}
                        onChange={(name) =>
                          change((p: Project) => {
                            p.settings.componentVariants[componentId][i].name =
                              name;
                          })
                        }
                      />
                      <Input
                        label="變體背景"
                        type="color"
                        value={v.style.background || "#14272a"}
                        onChange={(background) =>
                          change((p: Project) => {
                            p.settings.componentVariants[componentId][
                              i
                            ].style.background = background;
                          })
                        }
                      />
                    </div>
                  ))}
                  <button
                    className="small-button"
                    onClick={() =>
                      change((p: Project) => {
                        p.settings.componentVariants ??= {};
                        p.settings.componentVariants[componentId] ??= [];
                        p.settings.componentVariants[componentId].push({
                          id: uid("variant"),
                          name: "深色變體",
                          style: { background: "#14272a", color: "#ffffff" },
                          props: {},
                        });
                      })
                    }
                  >
                    新增變體
                  </button>
                </>
              )}
            </div>
          </div>
        )}
        {tab === "content" && (
          <>
            <div className="business-grid">
              <div className="business-card">
                <h3>目前頁面</h3>
                <Select
                  label="訪客存取"
                  value={(page as any).access || "public"}
                  options={[
                    ["public", "所有訪客"],
                    ["members", "登入訪客"],
                    ["pro", "Pro 沙盒訂閱"],
                  ]}
                  onChange={(v) =>
                    change((p: Project) => {
                      (p.pages.find((pg) => pg.id === page.id) as any).access =
                        v;
                    })
                  }
                />
                <Select
                  label="頁面資料集合"
                  value={(page as any).binding?.collection || ""}
                  options={[
                    ["", "不繫結"],
                    ...Object.entries(project.collections).map(
                      ([id, c]) => [id, c.name] as [string, string],
                    ),
                  ]}
                  onChange={(v) =>
                    change((p: Project) => {
                      (p.pages.find((pg) => pg.id === page.id) as any).binding =
                        v
                          ? {
                              collection: v,
                              itemId: p.collections[v].items[0]?.id,
                            }
                          : undefined;
                    })
                  }
                />
                {(page as any).binding && (
                  <Select
                    label="繫結資料"
                    value={(page as any).binding.itemId}
                    options={
                      project.collections[
                        (page as any).binding.collection
                      ]?.items.map((i) => [i.id, i.title]) || []
                    }
                    onChange={(v) =>
                      change((p: Project) => {
                        (
                          p.pages.find((pg) => pg.id === page.id) as any
                        ).binding.itemId = v;
                      })
                    }
                  />
                )}
                {node && (
                  <Input
                    label="選取元素文字欄位繫結"
                    value={(node as any).bindings?.text || ""}
                    onChange={(v) =>
                      updateNode((n: any) => {
                        n.bindings = v ? { ...n.bindings, text: v } : {};
                      })
                    }
                  />
                )}
              </div>
              <div className="business-card">
                <h3>目前頁面語系內容</h3>
                <Select
                  label="頁面語言"
                  value={page.locale || "zh-Hant"}
                  options={["zh-Hant", "en", "ja", "ko", "zh-Hans"]}
                  onChange={(v) =>
                    change((p: Project) => {
                      p.pages.find((pg) => pg.id === page.id)!.locale = v;
                    })
                  }
                />
                {node && (
                  <TextArea
                    label="目前元素的英文文字"
                    value={node.props.translations?.en?.text || ""}
                    onChange={(v) =>
                      updateNode((n: any) => {
                        n.props.translations ??= {};
                        n.props.translations.en = {
                          ...n.props.translations.en,
                          text: v,
                        };
                      })
                    }
                  />
                )}
                <button
                  className="small-button"
                  onClick={() =>
                    change((p: Project) => {
                      const copy = clone(page);
                      copy.id = uid("page");
                      copy.name += " · English";
                      copy.slug =
                        "en-" + (page.slug || "home") + "-" + copy.id.slice(-4);
                      copy.locale = "en";
                      (copy as any).translationOf = page.id;
                      copy.nodes = copy.nodes.map(remapNode);
                      p.pages.push(copy);
                    })
                  }
                >
                  建立有語系關聯的英文頁面
                </button>
              </div>
            </div>
            <div className="business-card">
              <h3>集合匯入與匯出</h3>
              <Select
                label="目標集合"
                value={targetCollection}
                options={Object.entries(project.collections).map(([id, c]) => [
                  id,
                  c.name,
                ])}
                onChange={setTargetCollection}
              />
              <Select
                label="匯入格式"
                value={importType}
                options={[
                  ["csv", "CSV"],
                  ["wordpress", "WordPress WXR"],
                ]}
                onChange={setImportType}
              />
              <TextArea
                label="匯入內容"
                value={importText}
                onChange={setImportText}
                rows={7}
              />
              <button
                className="primary-button"
                onClick={() =>
                  run(async () => {
                    const imported =
                      importType === "csv"
                        ? parseCsv(importText)
                        : await api("/import/wordpress", {
                            method: "POST",
                            body: JSON.stringify({ xml: importText }),
                          });
                    change((p: Project) => {
                      const c = p.collections[targetCollection];
                      if (!c) throw new Error("找不到目標集合");
                      c.fields = [
                        ...new Set([...c.fields, ...imported.fields]),
                      ];
                      c.items.push(...imported.items);
                    });
                  }, "已追加匯入內容，原資料保留")
                }
              >
                追加匯入
              </button>
              <button
                className="small-button"
                onClick={() => {
                  const blob = new Blob(
                      [exportCsv(project.collections[targetCollection])],
                      { type: "text/csv;charset=utf-8" },
                    ),
                    url = URL.createObjectURL(blob),
                    a = document.createElement("a");
                  a.href = url;
                  a.download = targetCollection + ".csv";
                  a.click();
                  setTimeout(() => URL.revokeObjectURL(url), 3000);
                }}
              >
                匯出集合 CSV
              </button>
            </div>
            <h3 style={{ margin: "24px 0 15px" }}>網址重新導向</h3>
            <JsonField
              label="重新導向（from／to／status）"
              value={project.settings.redirects || []}
              onApply={(rows) => {
                if (!validateRedirects(rows)) {
                  setError("網址規則不正確、重複或形成循環");
                  return;
                }
                change((p: Project) => {
                  p.settings.redirects = rows;
                });
              }}
            />
          </>
        )}
        {tab === "motion" &&
          (!node ? (
            <p>請先選取一個具有動畫的元素。</p>
          ) : (
            <>
              <p className="operation-note">
                目前元素：{node.name}。影格依
                offset（0–1）排序；位移、縮放、透明度與旋轉共用同一個動畫控制器。
              </p>
              {(node.motion?.keyframes || []).map((f: any, i: number) => (
                <div className="business-card" key={i}>
                  <div className="field-grid">
                    {[
                      ["offset", "進度 0–1"],
                      ["x", "X 位移"],
                      ["y", "Y 位移"],
                      ["scale", "縮放"],
                      ["opacity", "透明度"],
                      ["rotate", "旋轉 °"],
                    ].map(([key, label]) => (
                      <NumberField
                        key={key}
                        label={label}
                        value={
                          f[key] ?? (["scale", "opacity"].includes(key) ? 1 : 0)
                        }
                        step={
                          ["offset", "scale", "opacity"].includes(key)
                            ? 0.05
                            : 1
                        }
                        min={
                          key === "offset" || key === "opacity" ? 0 : undefined
                        }
                        max={
                          key === "offset" || key === "opacity" ? 1 : undefined
                        }
                        onChange={(v) =>
                          updateNode((n: any) => {
                            n.motion.keyframes[i][key] = v;
                          })
                        }
                      />
                    ))}
                  </div>
                  {node.motion!.keyframes!.length > 2 && (
                    <button
                      className="small-button"
                      onClick={() =>
                        updateNode((n: any) => n.motion.keyframes.splice(i, 1))
                      }
                    >
                      移除此影格
                    </button>
                  )}
                </div>
              ))}
              <button
                className="primary-button"
                onClick={() =>
                  updateNode((n: any) => {
                    n.motion ??= {
                      preset: "rise",
                      trigger: "scroll",
                      duration: 900,
                      delay: 0,
                      start: 10,
                      end: 85,
                      strength: 1,
                      easing: "smooth",
                    };
                    n.motion.keyframes ??= [
                      {
                        offset: 0,
                        x: 0,
                        y: 50,
                        scale: 0.9,
                        opacity: 0,
                        rotate: 0,
                      },
                      {
                        offset: 1,
                        x: 0,
                        y: 0,
                        scale: 1,
                        opacity: 1,
                        rotate: 0,
                      },
                    ];
                    if (n.motion.keyframes.length < 12)
                      n.motion.keyframes.splice(
                        n.motion.keyframes.length - 1,
                        0,
                        {
                          offset: 0.5,
                          x: 0,
                          y: -25,
                          scale: 1.08,
                          opacity: 1,
                          rotate: 4,
                        },
                      );
                  })
                }
              >
                加入中段影格
              </button>
            </>
          ))}
        {tab === "extensions" && (
          <>
            <p className="operation-note">
              擴充套件採可檢查的區塊 JSON。自訂 HTML／CSS／JavaScript
              請使用隔離程式區塊；不授予母系統、檔案及網路權限。
            </p>
            <TextArea
              label="套件 JSON"
              value={code}
              onChange={setCode}
              rows={8}
            />
            <button className="small-button" onClick={()=>setCode(JSON.stringify(demoExtension,null,2))}>載入原創範例</button>
            <button
              className="primary-button"
              onClick={() =>
                run(async () => {
                  await api("/extensions", {
                    method: "POST",
                    body: JSON.stringify(JSON.parse(code)),
                  });
                }, "套件已安裝")
              }
            >
              檢查並安裝套件
            </button>
            {extensions.map((e) => (
              <div className="business-card" key={e.id}>
                <h3>
                  {e.name} · {e.version}
                </h3>
                <p>{e.description}</p>
                <Toggle
                  label="啟用套件"
                  value={e.enabled}
                  onChange={(enabled) =>
                    run(() =>
                      api("/extensions/" + e.id + "/toggle", {
                        method: "POST",
                        body: JSON.stringify({ enabled }),
                      }),
                    )
                  }
                />
                {e.enabled &&
                  e.blocks.map((b: any, i: number) => (
                    <button
                      className="small-button"
                      key={i}
                      onClick={() => {
                        insert(b);
                        close();
                      }}
                    >
                      插入 {b.name}
                    </button>
                  ))}
              </div>
            ))}
          </>
        )}
        {tab === "collaboration" && (
          <div className="business-grid">
            <div>
              <h3>頁面留言</h3>
              <TextArea label="留言內容" value={body} onChange={setBody} />
              <button
                className="primary-button"
                onClick={() =>
                  run(
                    () =>
                      api("/comments", {
                        method: "POST",
                        body: JSON.stringify({
                          body,
                          pageId: page.id,
                          nodeId: node?.id || "",
                          actor: "本機設計視窗",
                        }),
                      }),
                    "留言已新增",
                  )
                }
              >
                新增留言
              </button>
              {comments
                .filter((c) => c.page_id === page.id)
                .map((c) => (
                  <div className="business-card" key={c.id}>
                    <p>{c.body}</p>
                    <small>
                      {c.actor} · {c.resolved ? "已處理" : "待處理"}
                    </small>
                    <button
                      className="small-button"
                      onClick={() =>
                        run(() =>
                          api("/comments/" + c.id + "/resolve", {
                            method: "POST",
                            body: JSON.stringify({ resolved: !c.resolved }),
                          }),
                        )
                      }
                    >
                      {c.resolved ? "重新開啟" : "標示已處理"}
                    </button>
                  </div>
                ))}
            </div>
            <div>
              <h3>設計分支</h3>
              <Input label="分支名稱" value={name} onChange={setName} />
              <button
                className="primary-button"
                onClick={() =>
                  run(async () => {
                    await save();
                    await api("/branches", {
                      method: "POST",
                      body: JSON.stringify({ name }),
                    });
                  }, "分支已保存，不會覆蓋目前草稿")
                }
              >
                儲存目前設計為分支
              </button>
              {branches.map((b) => (
                <div className="record-row" key={b.id}>
                  <span>
                    {b.name} · v{b.base_revision}
                  </span>
                  <button
                    className="small-button"
                    onClick={() =>
                      run(async () => {
                        await save();
                        const current = await api("/project/"+project.id);
                        adopt(
                          await api("/branches/" + b.id + "/apply", {
                            method: "POST",
                            body: JSON.stringify({
                              expectedRevision: current.revision,
                            }),
                          }),
                        );
                      }, "已切換分支，原草稿仍可從版本紀錄還原")
                    }
                  >
                    套用分支
                  </button>
                </div>
              ))}
              <p className="info-note">
                其他視窗的已儲存變更會即時通知。不同欄位可三方合併；同欄位衝突會攔截，保留目前草稿。
              </p>
            </div>
          </div>
        )}
      </div>
    </Dialog>
  );
}
