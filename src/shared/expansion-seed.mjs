import { uid, remapNode, walk, clone } from "./core.mjs";
const node = (type, name, props = {}, style = {}, children = []) => ({
  id: uid(),
  type,
  name,
  props,
  style,
  children,
});
const title = (text, level = 2) =>
  node("heading", text, { text, level }, { fontSize: level === 1 ? 64 : 40 });
const text = (value) =>
  node("text", "說明", { text: value }, { fontSize: 17, lineHeight: 1.8 });
const section = (name, children) =>
  node("section", name, {}, { padding: "80px 6%" }, children);
export function extraBlocks() {
  return [
    {
      id: "store",
      name: "沙盒商店",
      category: "互動",
      node: node("store", "沙盒商店"),
    },
    {
      id: "member-area",
      name: "網站訪客會員",
      category: "互動",
      node: node("member-area", "網站訪客會員"),
    },
    {
      id: "booking",
      name: "預約課程與票券",
      category: "互動",
      node: node("booking", "預約課程與票券"),
    },
    {
      id: "newsletter",
      name: "電子報訂閱",
      category: "互動",
      node: node("newsletter", "電子報訂閱"),
    },
    {
      id: "site-search",
      name: "全站搜尋",
      category: "互動",
      node: node("site-search", "全站搜尋"),
    },
    {
      id: "gallery",
      name: "圖片燈箱",
      category: "媒體",
      node: node("gallery", "圖片燈箱", {
        images: [
          { src: "/library/original/orbit-grid.svg", alt: "原創軌道" },
          { src: "/library/original/pattern-24.svg", alt: "原創波形" },
          { src: "/library/original/pattern-40.svg", alt: "原創幾何" },
        ],
      }),
    },
    {
      id: "embed",
      name: "隔離互動程式",
      category: "互動",
      node: node("embed", "隔離互動程式", {
        height: 380,
        html: "<style>body{margin:0;background:#102731;color:#d8f2e8;font:16px Arial;display:grid;place-items:center;min-height:360px}button{background:#b2e2cd;border:0;border-radius:30px;padding:15px 24px;cursor:pointer}#orb{width:90px;height:90px;border:1px solid #8fcbba;border-radius:50%;display:grid;place-items:center;margin:25px;transition:transform .6s}</style><main><div id=\"orb\">ORBITA</div><button onclick=\"document.getElementById('orb').style.transform='rotate(180deg) scale(1.2)'\">旋轉原創圖形</button></main>",
      }),
    },
  ];
}
export function expandDemo(project) {
  const p = clone(project),
    added = [];
  const add = (name, slug, nodes, extra = {}) => {
    if (p.pages.some((pg) => pg.slug === slug)) return;
    p.pages.push({
      id: uid("page"),
      name,
      slug,
      locale: "zh-Hant",
      seo: {
        title: name + "｜" + p.brand,
        description: "ORBITA 晶序科技的本機沙盒示範功能。",
      },
      nodes,
      ...extra,
    });
    added.push(slug);
  };
  add("線上商店", "shop", [
    section("商店主標", [
      text("ORBITA SANDBOX STORE"),
      title("把下一個想法，帶回現場。", 1),
      text("體驗商品規格、購物車、優惠與沙盒結帳；此示範不會收款。"),
    ]),
    node("store", "設備與軟體商店"),
  ]);
  add("預約與課程", "booking", [
    section("預約主標", [
      text("EXPERIENCE ORBITA"),
      title("讓技術，成為親身體驗。", 1),
      text("預約設備展示、報名軟體課程，並取得本機票券與行事曆。"),
    ]),
    node("booking", "設備展示與課程預約"),
  ]);
  add("訪客中心", "members", [
    section("訪客主標", [
      text("MEMBER SPACE"),
      title("為每一次探索，留下一個位置。", 1),
    ]),
    node("member-area", "網站訪客帳號"),
    section("電子報", [node("newsletter", "電子報訂閱")]),
  ]);
  add(
    "訪客資源",
    "member-resources",
    [
      section("會員資源主標", [
        text("MEMBERS ONLY"),
        title("更多細節，從這裡展開。", 1),
        text("這段內容只會在網站訪客登入後由伺服器提供。"),
        title("EDGE X1 安裝與配置指南"),
        text(
          "ORBITA-MEMBER-RESOURCE-2026：這是用於驗證會員內容遮蔽的虛構技術資料。",
        ),
      ]),
    ],
    { access: "members" },
  );
  add(
    "Pro 專區",
    "pro-resources",
    [
      section("Pro資源主標", [
        text("FLOW PRO"),
        title("讓流程，持續前進。", 1),
        text(
          "ORBITA-PRO-RESOURCE-2026：Pro 沙盒訂閱專屬範例。先以登入訪客購買 FLOW Pro，再於工作台模擬付款以取得權益。",
        ),
      ]),
    ],
    { access: "pro" },
  );
  const home = p.pages.find((pg) => pg.slug === "");
  add(
    "Home · English",
    "en-home",
    [
      section("English introduction", [
        text("PRECISION, IN EVERY DIMENSION"),
        title("Make the next\npossibility real.", 1),
        text(
          "Original industrial computing, optical sensing and modular control. This fictional company demonstrates a complete local website studio.",
        ),
      ]),
      node("collection", "Hardware collection", {
        collection: "products",
        limit: 3,
        layout: "cards",
        sort: "original",
      }),
      node("newsletter", "Newsletter"),
    ],
    { locale: "en", translationOf: home?.id },
  );
  for (const [collection, c] of Object.entries(p.collections))
    for (const item of c.items) {
      const page = p.pages.find((pg) => pg.slug === item.slug);
      if (!page || page.binding) continue;
      page.binding = { collection, itemId: item.id };
      walk(page.nodes, (n) => {
        for (const field of ["title", "description", "body"])
          if (item[field] && n.props.text === item[field])
            n.bindings = { ...n.bindings, text: field };
      });
    }
  p.settings.navigation ??= [
    { label: "設備產品", href: "/equipment" },
    { label: "軟體平台", href: "/software" },
    { label: "新聞中心", href: "/news" },
    { label: "關於晶序", href: "/about" },
  ];
  for (const [label, href] of [
    ["商店", "/shop"],
    ["預約", "/booking"],
    ["訪客中心", "/members"],
  ])
    if (!p.settings.navigation.some((n) => n.href === href))
      p.settings.navigation.push({ label, href });
  p.settings.breakpoints ??= [
    { id: "laptop", name: "筆記型電腦", width: 1200 },
  ];
  p.settings.redirects ??= [
    { from: "products-old", to: "/equipment", status: 301 },
  ];
  let c = p.components.find((c) => c.name === "共用聯絡按鈕");
  if (!c) {
    c = node(
      "button",
      "共用聯絡按鈕",
      { text: "與我們聊聊", href: "/contact" },
      {
        background: "#25489c",
        color: "#ffffff",
        padding: 10,
        borderRadius: 30,
      },
    );
    p.components.push(c);
  }
  p.settings.componentVariants ??= {};
  p.settings.componentVariants[c.id] ??= [
    {
      id: "teal",
      name: "青綠變體",
      style: { background: "#19645d", color: "#ffffff" },
      props: { text: "探索更多應用" },
    },
  ];
  const lab = p.pages.find((pg) => pg.slug === "showcase");
  if (lab && !lab.nodes.some((n) => n.name === "完整設計與商務測試")) {
    const synced = node("component", "同步按鈕實例", {
        componentId: c.id,
        variant: "",
        overrides: {},
      }),
      variant = node("component", "元件變體實例", {
        componentId: c.id,
        variant: "teal",
        overrides: {},
      });
    const motion = section("多段關鍵影格", [
      title("讓動態，擁有更多層次。"),
      text("此卡片有四個關鍵影格，包含位移、縮放與旋轉。"),
    ]);
    motion.style = { ...motion.style, background: "#e2edf2", borderRadius: 18 };
    motion.motion = {
      trigger: "scroll",
      preset: "rise",
      duration: 1200,
      delay: 0,
      start: 5,
      end: 95,
      strength: 1,
      easing: "linear",
      keyframes: [
        { offset: 0, x: -60, y: 40, scale: 0.9, opacity: 0, rotate: -4 },
        { offset: 0.35, x: 20, y: -10, scale: 1.03, opacity: 1, rotate: 2 },
        { offset: 0.7, x: -10, y: 5, scale: 1, opacity: 1, rotate: -1 },
        { offset: 1, x: 0, y: 0, scale: 1, opacity: 1, rotate: 0 },
      ],
    };
    lab.nodes.push(
      section("完整設計與商務測試", [
        title("讓每一種功能，都可以被測試。"),
        text(
          "從同步元件、資料繫結、語系、擴充套件到網站訪客與商務流程，在同一個工作台實際操作。",
        ),
        synced,
        variant,
        motion,
        ...extraBlocks()
          .filter((b) =>
            ["gallery", "embed", "site-search", "newsletter"].includes(b.id),
          )
          .map((b) => remapNode(b.node)),
        node("button", "沙盒商店連結", { text: "前往商店測試", href: "/shop" }),
        node("button", "預約測試連結", {
          text: "預約展示與課程",
          href: "/booking",
        }),
        node("button", "會員測試連結", {
          text: "登入訪客與檢查權益",
          href: "/members",
        }),
      ]),
    );
  }
  if (home && !home.nodes.some((n) => n.name === "網站體驗入口"))
    home.nodes.push(
      section("網站體驗入口", [
        text("EXPLORE THE ORBITA EXPERIENCE"),
        title("從探索，到實際體驗。"),
        node(
          "grid",
          "互動功能入口",
          {},
          { display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 24 },
          [
            node("button", "商店入口", {
              text: "選購設備與軟體",
              href: "/shop",
            }),
            node("button", "預約入口", {
              text: "預約展示與課程",
              href: "/booking",
            }),
            node("button", "會員入口", {
              text: "訪客與資源中心",
              href: "/members",
            }),
          ],
        ),
        node("newsletter", "首頁電子報訂閱"),
      ]),
    );
  if (lab && !lab.nodes.some((n) => n.name === "原創 GLB 互動展示"))
    lab.nodes.push(
      section("原創 GLB 互動展示", [
        text("ORIGINAL GLB MODEL"),
        title("把自己的模型，帶進網站。"),
        text("此模型由本專案原創幾何產生；匯入 GLB 後可搭配旋轉與分解展示。"),
        node("product", "模組工作站 GLB", {
          modelSrc: "/library/original/modular-station.glb",
          height: 460,
          rotate: true,
          explode: 0.25,
        }),
      ]),
    );
  if (lab)
    walk(lab.nodes, (n) => {
      if (n.type === "form" && n.props.fields === undefined)
        n.props.fields = [
          {
            name: "field_interest",
            label: "感興趣的項目",
            type: "select",
            required: true,
            options: ["設備整合", "軟體平台", "產品展示"],
          },
          {
            name: "field_quantity",
            label: "預估設備數量",
            type: "number",
            required: false,
          },
          {
            name: "field_updates",
            label: "希望收到此需求的後續資訊",
            type: "checkbox",
            required: false,
          },
        ];
    });
  return { project: p, added };
}
