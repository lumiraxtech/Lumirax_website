import {extraBlocks} from "./expansion-seed.mjs";
import { uid, clone, remapNode, MOTION_PRESETS } from "./core.mjs";
export function node(type, name, props = {}, style = {}, children = []) {
  return { id: uid(), type, name, props, style, children };
}
const motion = (preset = "rise", trigger = "entrance") => ({
  preset,
  trigger,
  duration: 900,
  delay: 0,
  start: 10,
  end: 85,
  strength: 1,
  easing: "smooth",
});
const text = (value, style = {}) =>
  node(
    "text",
    "段落",
    { text: value },
    { fontSize: 18, lineHeight: 1.8, ...style },
  );
const heading = (value, level = 2, style = {}) =>
  node(
    "heading",
    value.slice(0, 22),
    { text: value, level },
    {
      fontSize: level === 1 ? 80 : 48,
      lineHeight: 1.14,
      fontWeight: 600,
      letterSpacing: "-0.04em",
      ...style,
    },
  );
const button = (label, href) => node("button", label, { text: label, href });
const title = (kicker, title, desc) => [
  text(kicker, { fontSize: 12, letterSpacing: ".16em", color: "#699493" }),
  heading(title),
  ...(desc ? [text(desc, { color: "#7a828c", maxWidth: 640 })] : []),
];
const section = (name, children, style = {}) =>
  node("section", name, {}, { padding: "100px 6%", ...style }, children);
function entrance(n, preset = "rise") {
  n.motion = motion(preset);
  return n;
}
export function blockTemplates() {
  return [
    {
      id: "hero",
      name: "全幅輪播",
      category: "首屏",
      node: node("carousel", "產品輪播", {
        autoplay: true,
        interval: 6000,
        transition: "fade",
        slides: [
          {
            eyebrow: "DESIGNED FOR WHAT’S NEXT",
            title: "讓想像，\n成為下一個可能。",
            description: "以精準的運算與感知，連結真實世界。",
            button: "探索設備",
            href: "/equipment",
            model: "edge",
            tone: "light",
          },
          {
            eyebrow: "VISION WITHOUT LIMITS",
            title: "看見細節。\n掌握全貌。",
            description: "原創光學感測平台，為精密製程而生。",
            button: "認識光學設備",
            href: "/vision-s3",
            model: "sensor",
            tone: "dark",
          },
          {
            eyebrow: "A MODULAR FUTURE",
            title: "自由組合。\n從容擴展。",
            description: "將每一個控制節點，轉化為系統的優勢。",
            button: "查看模組",
            href: "/equipment",
            model: "controller",
            tone: "light",
          },
        ],
      }),
    },
    {
      id: "particles",
      name: "粒子流場",
      category: "動態",
      node: node("particles", "粒子動態背景", {
        title: "從資料，到洞見。",
        subtitle: "ORBITA FLOW ENGINE",
        description: "讓分散的資料流，在同一個平台交會。",
        count: 3000,
        speed: 0.4,
        color: "#5ed7dc",
        height: 580,
      }),
    },
    {
      id: "scroll-product",
      name: "滾動產品敘事",
      category: "動態",
      node: node("scroll-product", "產品旋轉與分解", {
        title: "每一層，都有力量。",
        description: "從散熱結構、運算核心到連接介面，向下探索產品細節。",
        model: "edge",
        explode: 0.45,
        rotation: 145,
        height: 2200,
        color: "#bfc7cc",
        dark: false,
      }),
    },
    {
      id: "product",
      name: "互動產品模型",
      category: "媒體",
      node: node("product", "三維產品展示", {
        model: "sensor",
        rotate: true,
        explode: 0.1,
        height: 440,
        color: "#b8c0cc",
      }),
    },
    {
      id: "heading",
      name: "標題",
      category: "基本",
      node: heading("在這裡寫下標題", 2),
    },
    {
      id: "text",
      name: "段落",
      category: "基本",
      node: text(
        "從一個清楚的想法開始。選取這段文字，直接在畫布或內容面板中修改。",
      ),
    },
    {
      id: "button",
      name: "按鈕",
      category: "基本",
      node: button("了解更多", "/contact"),
    },
    {
      id: "grid",
      name: "雙欄容器",
      category: "版面",
      node: node(
        "grid",
        "雙欄版面",
        {},
        {
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: 32,
          padding: 48,
        },
        [
          heading("清楚的層次。"),
          text("使用網格、間距與響應式設定，建立適合各種螢幕的版面。"),
        ],
      ),
    },
    {
      id: "section",
      name: "空白區段",
      category: "版面",
      node: section("新區段", [heading("新的一個章節。")]),
    },
    {
      id: "features",
      name: "特色卡片",
      category: "區段",
      node: section("產品特色", [
        ...title("BUILT WITH PURPOSE", "把複雜，交給系統。"),
        node(
          "grid",
          "三欄特色",
          {},
          { display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 28 },
          ["精準感知", "即時運算", "穩定控制"].map((t, i) =>
            section(
              t,
              [
                node("icon", "圖示", {
                  src:
                    "/library/icons/lucide/" +
                    ["scan-line", "cpu", "layers"][i] +
                    ".svg",
                }),
                heading(t, 3, { fontSize: 26 }),
                text(
                  [
                    "讀取真實環境的每一個細節。",
                    "在最接近現場的地方做出決策。",
                    "讓設備、流程與人員緊密協作。",
                  ][i],
                  { fontSize: 16 },
                ),
              ],
              { padding: 32, background: "#f4f6f7", borderRadius: 18 },
            ),
          ),
        ),
      ]),
    },
    {
      id: "collection",
      name: "內容集合",
      category: "內容",
      node: node("collection", "設備集合", {
        collection: "products",
        limit: 6,
        layout: "cards",
        filter: "",
        sort: "original",
      }),
    },
    {
      id: "stats",
      name: "數據計數",
      category: "區段",
      node: node("stats", "關鍵數據", {
        items: [
          { value: 24, suffix: "/7", label: "全天候穩定運作" },
          { value: 12, suffix: " ms", label: "示範回應時間" },
          { value: 99.9, suffix: "%", label: "設計可靠度目標" },
          { value: 6, suffix: "", label: "模組化介面" },
        ],
      }),
    },
    {
      id: "marquee",
      name: "連續字帶",
      category: "動態",
      node: node("marquee", "連續字帶", {
        text: "PRECISION  /  INTELLIGENCE  /  CONNECTION  /",
        speed: 35,
      }),
    },
    {
      id: "accordion",
      name: "常見問題",
      category: "互動",
      node: node("accordion", "常見問題", {
        items: [
          {
            title: "可以依照需求搭配模組嗎？",
            body: "此示範平台以模組化設計為核心，可編輯問題與回答內容。",
          },
          {
            title: "如何安排產品展示？",
            body: "請透過聯絡頁面留下需求，表單資料會儲存在本機工作區。",
          },
          {
            title: "這是實際販售的產品嗎？",
            body: "ORBITA 晶序科技與本網站所有產品、規格及新聞均為虛構示範。",
          },
        ],
      }),
    },
    {
      id: "tabs",
      name: "分頁內容",
      category: "互動",
      node: node("tabs", "應用分頁", {
        items: [
          {
            title: "智慧製造",
            body: "整合感測、邊緣分析與現場控制，建立可觀測的製造流程。",
          },
          {
            title: "視覺檢測",
            body: "透過光學與運算協作，探索表面、尺寸與結構資訊。",
          },
          {
            title: "能源管理",
            body: "集中呈現設備狀態與使用趨勢，協助規劃維護與能耗。",
          },
        ],
      }),
    },
    {
      id: "form",
      name: "聯絡表單",
      category: "互動",
      node: node("form", "聯絡表單", {
        title: "聊聊你的下一個計畫。",
        button: "送出需求",
        success: "已收到需求，內容已儲存於此工作區。",
      }),
    },
    {
      id: "image",
      name: "圖片",
      category: "媒體",
      node: node(
        "image",
        "圖片",
        { src: "/library/original/orbit-grid.svg", alt: "原創幾何軌道圖案" },
        { width: "100%", borderRadius: 16 },
      ),
    },
    {
      id: "video",
      name: "影片",
      category: "媒體",
      node: node("video", "影片", {
        src: "",
        poster: "",
        controls: true,
        autoplay: false,
        scrollScrub: false,
        height: 460,
      }),
    },
    {
      id: "sequence",
      name: "影格序列",
      category: "動態",
      node: node("sequence", "滾動影格序列", {
        frames: [],
        height: 600,
        scrub: true,
        fit: "contain",
      }),
    },
    {
      id: "spacer",
      name: "間隔",
      category: "基本",
      node: node("spacer", "間隔", { height: 64 }),
    },
    {
      id: "cta",
      name: "聯絡行動區",
      category: "區段",
      node: section(
        "下一步",
        [
          ...title(
            "LET’S BUILD THE NEXT",
            "讓下一步，從這裡開始。",
            "從設備選型到軟體整合，一起探索更合適的可能。",
          ),
          button("與我們聯絡", "/contact"),
        ],
        { background: "#14272a", color: "#f7fbfa" },
      ),
    },
    {
      id: "pricing",
      name: "方案比較",
      category: "區段",
      node: section("軟體方案", [
        ...title("FLEXIBLE BY DESIGN", "適合每個階段的工具。"),
        node(
          "grid",
          "方案網格",
          {},
          { display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 24 },
          ["Explore", "Connect", "Enterprise"].map((t, i) =>
            section(
              t,
              [
                text("ORBITA " + t, { fontSize: 14 }),
                heading(["探索版", "連接版", "企業版"][i], 3, { fontSize: 30 }),
                text(
                  [
                    "單一設備與基礎儀表板",
                    "多設備管理與事件分析",
                    "專屬整合與部署規劃",
                  ][i],
                  { fontSize: 16 },
                ),
                button("洽詢方案", "/contact"),
              ],
              { padding: 32, border: "1px solid #dce2e4", borderRadius: 16 },
            ),
          ),
        ),
      ]),
    },
    {
      id: "testimonials",
      name: "引言",
      category: "區段",
      node: section(
        "設計理念",
        [
          text("“好的科技，讓人更專注於重要的事。”", {
            fontSize: 42,
            lineHeight: 1.4,
            maxWidth: 860,
          }),
          text("ORBITA 設計團隊 · 虛構示範", {
            fontSize: 14,
            color: "#7a828c",
          }),
        ],
        { background: "#e8eeec" },
      ),
    },
    ...extraBlocks(),
  ];
}
export function createSeed() {
  const blocks = blockTemplates();
  const take = (id) => remapNode(blocks.find((b) => b.id === id).node);
  const page = (name, slug, nodes) => ({
    id: uid("page"),
    name,
    slug,
    nodes,
    locale: "zh-Hant",
    seo: {
      title: `${name}｜ORBITA 晶序科技`,
      description:
        "以精準運算、光學感測與模組化控制，連結真實世界。虛構科技公司示範網站。",
    },
  });
  const products = [
    {
      id: "edge-x1",
      slug: "edge-x1",
      title: "EDGE X1",
      category: "邊緣運算",
      description: "將即時決策，帶到每一個現場。",
      model: "edge",
      spec: "16 核心處理器 · 無風扇散熱 · 6 組工業連接",
      body: "緊湊機身整合運算、儲存與工業介面。原創散熱結構將熱源分離，專注長時間穩定運作。",
      tag: "EDGE COMPUTING",
    },
    {
      id: "vision-s3",
      slug: "vision-s3",
      title: "VISION S3",
      category: "光學感測",
      description: "看見超越表面的資訊。",
      model: "sensor",
      spec: "雙光學視窗 · 深度感測 · 模組化安裝",
      body: "多維光學感知結合邊緣分析，協助探索尺寸、結構與細微差異。",
      tag: "OPTICAL SENSING",
    },
    {
      id: "control-m8",
      slug: "control-m8",
      title: "CONTROL M8",
      category: "模組控制",
      description: "讓每一個節點，有序協作。",
      model: "controller",
      spec: "8 路模組 · 可擴充 I/O · 即時控制",
      body: "可重組的工業控制架構，支援不同場域的配置與擴展。",
      tag: "MODULAR CONTROL",
    },
    {
      id: "edge-nano",
      slug: "edge-nano",
      title: "EDGE NANO",
      category: "邊緣運算",
      description: "更小體積，同樣從容。",
      model: "edge",
      spec: "精巧鋁殼 · 低功耗 · 遠端管理",
      body: "為分散式設備而設計的精巧運算節點。",
      tag: "COMPACT COMPUTING",
    },
    {
      id: "vision-line",
      slug: "vision-line",
      title: "VISION LINE",
      category: "光學感測",
      description: "每一次掃描，都是新的視角。",
      model: "sensor",
      spec: "線型感測 · 高速同步 · 精準觸發",
      body: "以一致的光學設計與同步介面，串起連續的製程資訊。",
      tag: "LINE SCANNING",
    },
    {
      id: "control-io",
      slug: "control-io",
      title: "CONNECT I/O",
      category: "模組控制",
      description: "為現場建立可靠的連結。",
      model: "controller",
      spec: "隔離式 I/O · 狀態指示 · 快速配置",
      body: "以清楚的介面與模組化結構，縮短設備連接與維護流程。",
      tag: "INDUSTRIAL CONNECTIVITY",
    },
  ];
  const news = [
    {
      id: "n1",
      slug: "designing-the-edge",
      title: "從現場出發，重新思考邊緣運算。",
      category: "產品觀點",
      date: "2026-12-01",
      description: "一台工業電腦的設計，始於對每個細節的理解。",
      body: "在 ORBITA，我們從熱流、結構與連接方式重新開始。EDGE X1 的原創結構將運算核心與外殼整合，讓設備成為系統的一部分。本文為虛構品牌示範新聞。",
      model: "edge",
    },
    {
      id: "n2",
      slug: "vision-platform",
      title: "VISION S3：精準感知的新視角。",
      category: "新品資訊",
      date: "2026-11-18",
      description: "光學、結構與運算的協作，帶來更多可能。",
      body: "以雙光學視窗與可擴充介面為基礎，探索更靈活的檢測場景。產品與規格均為示範。",
      model: "sensor",
    },
    {
      id: "n3",
      slug: "flow-software",
      title: "讓資料自由流動，讓決策更清楚。",
      category: "軟體更新",
      date: "2026-11-05",
      description: "FLOW Studio 將設備管理與資料視覺化放在同一個工作空間。",
      body: "新的視覺化流程工作區，協助團隊整理事件、指標與自動化規則。此消息為虛構內容。",
      model: "controller",
    },
  ];
  const home = page("首頁", "", [
    take("hero"),
    section("設備概覽", [
      ...title(
        "ENGINEERED FOR THE REAL WORLD",
        "精準，從每個細節開始。",
        "連結感測、運算與控制，打造清晰而可靠的工業系統。",
      ),
      node("collection", "精選設備", {
        collection: "products",
        limit: 3,
        layout: "cards",
        filter: "",
        sort: "original",
      }),
    ]),
    take("particles"),
    take("scroll-product"),
    section(
      "軟體平台",
      [
        ...title(
          "ONE PLATFORM. EVERY POSSIBILITY.",
          "把複雜留給軟體。\n把洞見留給你。",
          "FLOW Studio 讓設備狀態、即時資料與流程分析，在同一個介面自然銜接。",
        ),
        node("tabs", "軟體應用", {
          items: [
            {
              title: "設備總覽",
              body: "即時狀態、警示與連接資訊，在清楚的儀表板中一覽無遺。",
            },
            {
              title: "流程分析",
              body: "連結資料節點與規則，觀察每個流程的變化。",
            },
            {
              title: "團隊協作",
              body: "以專案整理設備與工作項目，為每個角色提供明確的視角。",
            },
          ],
        }),
        button("探索軟體", "/software"),
      ],
      { background: "#edf1f2" },
    ),
    take("stats"),
    section("最新消息", [
      ...title("INSIDE ORBITA", "正在發生的下一步。"),
      node("collection", "新聞集合", {
        collection: "news",
        limit: 3,
        layout: "cards",
        sort: "date",
      }),
    ]),
    take("cta"),
  ]);
  const equipment = page("設備產品", "equipment", [
    section("設備主標", [
      ...title(
        "HARDWARE, WITH PURPOSE",
        "為現場而設計。",
        "六款原創工業設備，串起從感知到決策的每一步。",
      ),
    ]),
    node(
      "collection",
      "全系列設備",
      {
        collection: "products",
        limit: 20,
        layout: "cards",
        filter: "",
        sort: "original",
      },
      { padding: "0 6% 100px" },
    ),
    take("features"),
    take("cta"),
  ]);
  equipment.nodes[0].children.find((n) => n.type === "heading").props.level = 1;
  const software = page("軟體平台", "software", [
    take("particles"),
    section("軟體介紹", [
      heading("一個平台，\n看見完整系統。", 1),
      text("ORBITA FLOW Studio / LENS Analytics / LINK Manager"),
      take("tabs"),
    ]),
    take("pricing"),
    take("accordion"),
    take("cta"),
  ]);
  const about = page("關於晶序", "about", [
    section("關於主標", [
      text("ABOUT ORBITA", { fontSize: 12, letterSpacing: ".2em" }),
      heading("讓科技，\n更接近真實。", 1),
      text(
        "我們是一個虛構的跨領域工程團隊。以工業設計、光學與軟體，探索更清楚、更可靠的系統。",
        { maxWidth: 640 },
      ),
    ]),
    take("testimonials"),
    take("stats"),
    take("features"),
    take("cta"),
  ]);
  const contact = page("聯絡我們", "contact", [
    section("聯絡主標", [
      text("LET’S CONNECT", { fontSize: 12, letterSpacing: ".2em" }),
      heading("下一個計畫，\n一起開始。", 1),
    ]),
    section(
      "聯絡資訊",
      [
        node(
          "grid",
          "聯絡雙欄",
          {},
          { display: "grid", gridTemplateColumns: "1fr 1.4fr", gap: 70 },
          [
            section(
              "公司資訊",
              [
                heading("ORBITA 晶序科技", 3, { fontSize: 24 }),
                text("台灣・新竹（虛構示範地址）"),
                text("hello@orbita.example"),
                text("+886 3 555 0100"),
                text("週一至週五 09:00–18:00", { fontSize: 14 }),
              ],
              { padding: 0 },
            ),
            take("form"),
          ],
        ),
      ],
      { paddingTop: 0 },
    ),
    take("accordion"),
  ]);
  const newsroom = page("新聞中心", "news", [
    section("新聞主標", [
      text("JOURNAL", { fontSize: 12, letterSpacing: ".2em" }),
      heading("新的想法。\n持續發生。", 1),
    ]),
    node(
      "collection",
      "全部新聞",
      { collection: "news", limit: 20, layout: "cards", sort: "date" },
      { padding: "0 6% 100px" },
    ),
  ]);
  const showcase = page("效果實驗室", "showcase", [
    section("效果主標", [
      text("MOTION LAB", { fontSize: 12, letterSpacing: ".2em" }),
      heading("設計，可以被感受。", 1),
      text(
        "切換裝置、拖動時間軸，探索不同效果。所有動畫尊重系統的減少動態偏好。",
      ),
    ]),
    take("marquee"),
    take("scroll-product"),
    section("動態卡片", [
      heading("同一個節奏。不同的表達。"),
      node(
        "grid",
        "動畫預設網格",
        {},
        { display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 24 },
        MOTION_PRESETS.slice(1).map((p) => {
          const n = section(
            p.name,
            [
              text(p.id.toUpperCase(), { fontSize: 12 }),
              heading(p.name, 3, { fontSize: 28 }),
              text("選取此區塊，調整觸發方式、範圍與關鍵影格。", {
                fontSize: 14,
              }),
            ],
            { background: "#edf1f2", padding: 28, borderRadius: 16 },
          );
          n.motion = motion(p.id, "scroll");
          return n;
        }),
      ),
    ]),
    take("particles"),
    take("tabs"),
    take("accordion"),
    take("stats"),
    section("影格展示", [
      heading("逐格，呈現細節。"),
      text("這組影格由原創幾何場景生成。向下滾動即可逐格檢視。"),
      node("sequence", "原創幾何影格", {
        frames: Array.from(
          { length: 36 },
          (_, i) =>
            `/library/original/frames/product-${String(i).padStart(2, "0")}.svg`,
        ),
        height: 540,
        scrub: true,
      }),
    ]),
    take("form"),
  ]);
  const pages = [home, equipment, software, newsroom, about, contact, showcase];
  for (const product of products)
    pages.push(
      page(product.title, product.slug, [
        section("產品介紹", [
          text(product.tag, { fontSize: 12, letterSpacing: ".18em" }),
          heading(product.title, 1),
          text(product.description),
          text(product.spec, { fontSize: 14, color: "#738080" }),
        ]),
        node("scroll-product", "產品探索", {
          title: product.description,
          description: product.body,
          model: product.model,
          rotation: 145,
          explode: 0.45,
          height: 1800,
          dark: product.model === "sensor",
        }),
        take("tabs"),
        take("cta"),
      ]),
    );
  for (const article of news)
    pages.push(
      page(article.title, article.slug, [
        section("新聞內文", [
          text(article.category + " / " + article.date, { fontSize: 13 }),
          heading(article.title, 1, { fontSize: 64 }),
          text(article.description, { fontSize: 24 }),
          node("product", "新聞視覺", {
            model: article.model,
            height: 420,
            rotate: true,
          }),
          text(article.body, { maxWidth: 760 }),
        ]),
        take("cta"),
      ]),
    );
  walkPages(pages);
  return {
    id: "orbita",
    schemaVersion: 1,
    name: "ORBITA 官方網站",
    brand: "ORBITA",
    tagline: "晶序科技",
    theme: {
      accent: "#387c78",
      dark: "#11191c",
      background: "#fafbfa",
      font: "Inter Variable, Noto Sans TC Variable, sans-serif",
      radius: 16,
    },
    pages,
    collections: {
      products: {
        name: "設備產品",
        fields: [
          "title",
          "slug",
          "category",
          "description",
          "spec",
          "body",
          "model",
          "tag",
        ],
        items: products,
      },
      news: {
        name: "新聞",
        fields: [
          "title",
          "slug",
          "category",
          "description",
          "body",
          "date",
          "model",
        ],
        items: news,
      },
      software: {
        name: "軟體產品",
        fields: ["title", "slug", "description", "body"],
        items: [
          {
            id: "flow",
            title: "FLOW Studio",
            slug: "software",
            description: "設備與流程視覺化工作台",
            body: "將分散的設備資訊整合成清楚的工作空間。",
          },
          {
            id: "lens",
            title: "LENS Analytics",
            slug: "software",
            description: "光學分析與檢測工具",
            body: "整理影像、事件與量測資訊。",
          },
          {
            id: "link",
            title: "LINK Manager",
            slug: "software",
            description: "連線與版本管理平台",
            body: "集中管理設備連接、配置與版本。",
          },
        ],
      },
    },
    components: [],
    settings: {
      siteUrl: "https://orbita.example",
      locale: "zh-Hant",
      contactEmail: "hello@orbita.example",
    },
  };
}
function walkPages(pages) {
  function go(nodes) {
    for (const n of nodes) {
      if (["heading", "text"].includes(n.type) && !n.motion)
        n.motion = motion("rise");
      go(n.children || []);
    }
  }
  for (const p of pages) go(p.nodes);
}
