import { createSeed, node } from "./seed.mjs";
import { uid, clone, walk, validateProject } from "./core.mjs";
const h = (text, level = 2, style = {}) =>
  ({...node(
    "heading",
    text,
    { text, level },
    {
      fontSize: level === 1 ? 68 : 38,
      lineHeight: 1.15,
      fontWeight: 500,
      ...style,
    },
  ),responsive:{mobile:{fontSize:level===1?42:30}}});
const t = (text, style = {}) =>
  node(
    "text",
    text.slice(0, 28),
    { text },
    { fontSize: 17, lineHeight: 1.8, ...style },
  );
const b = (text, href = "/discover") => node("button", text, { text, href });
const s = (name, children, style = {}) =>
  node("section", name, {}, { padding: "80px 6%", ...style }, children);
const g = (name, children, columns = 2, style = {}) => ({
  ...node(
    "grid",
    name,
    {},
    {
      display: "grid",
      gridTemplateColumns: `repeat(${columns},minmax(0,1fr))`,
      gap: 28,
      ...style,
    },
    children,
  ),
  responsive: { mobile: { gridTemplateColumns: "1fr" } },
});
const photo = (i, height = 460, style = {}) => ({
  ...node(
    "image",
    "原創產業攝影",
    {
      src: `/library/generated/gemini-industry-0${i}.png`,
      alt: [
        "科技運算機架",
        "木構公共展覽館",
        "凸版印刷工作室",
        "精密科學實驗室",
        "透明鍵帽機械鍵盤",
        "炭火烤蔬菜",
      ][i - 1],
    },
    { width: "100%", height, objectFit: "cover", ...style },
  ),
  responsive: { mobile: { height: 280 } },
});
const eyebrow = (value) => t(value, { fontSize: 12, letterSpacing: ".16em" });
const card = (title, body, style = {}) =>
  s(title, [h(title, 3, { fontSize: 27 }), t(body)], { padding: 28, ...style });
const serif = '"Noto Serif TC", "Microsoft JhengHei",serif';
const profiles = [
  {
    id: "silica",
    industry: "科技",
    brand: "SILICA 精密系統",
    style: "矽基微距光學",
    dark: "#0b1a2b",
    light: "#edf4f7",
    accent: "#9ee7f0",
    title: "把精準，帶到每一道製程。",
    items: ["晶圓光學量測", "邊緣運算平台", "機台資料整合"],
    desc: [
      "以可追溯的量測流程，協助工程團隊理解製程變化。",
      "在設備現場完成資料處理，連接感測與控制。",
      "從單機到產線，整理設備狀態與維護資訊。",
    ],
    photo: 1,
  },
  {
    id: "timber",
    industry: "建築",
    brand: "TIMBER 公共建築",
    style: "木構公共空間",
    dark: "#2e352e",
    light: "#f2f0e9",
    accent: "#d8c8a4",
    title: "讓空間，成為公共生活的一部分。",
    items: ["濱海木構展覽館", "城市閱讀廊道", "社區共享客廳"],
    desc: [
      "以長跨木桁架與開放玻璃界面，連接展覽、自然與人群。",
      "保留城市步行尺度，讓閱讀從室內延伸到街道。",
      "用可調整的空間回應聚會、學習與日常停留。",
    ],
    photo: 2,
  },
  {
    id: "folio",
    industry: "文創",
    brand: "FOLIO 印刷與策展",
    style: "版畫出版策展",
    dark: "#382c29",
    light: "#f5f0e4",
    accent: "#b94537",
    title: "紙上發生的事，值得被細讀。",
    items: ["城市版畫計畫", "獨立出版選集", "工作室開放日"],
    desc: [
      "從街角採集色彩與紋理，製作一系列手工凸版作品。",
      "以書籍、海報與展覽建立不同的閱讀入口。",
      "認識油墨、紙張與壓印，讓製作過程成為交流。",
    ],
    photo: 3,
  },
  {
    id: "lumen",
    industry: "醫療",
    brand: "LUMEN 智慧實驗室",
    style: "精準臨床研究",
    dark: "#173e50",
    light: "#f7fbfc",
    accent: "#a9dfdf",
    title: "讓每個檢驗步驟，都更清楚。",
    items: ["影像採集與追溯", "檢體工作流程", "研究資料工作台"],
    desc: [
      "記錄儀器、參數與影像來源，建立可重現的研究流程。",
      "把檢體交接、設備狀態與流程節點整理於同一介面。",
      "以清楚的欄位與權限，協助團隊檢視研究資料。",
    ],
    photo: 4,
  },
  {
    id: "keystone",
    industry: "電競",
    brand: "KEYSTONE 硬體工坊",
    style: "鍵盤硬體工藝",
    dark: "#17151d",
    light: "#f2eff6",
    accent: "#c2a7f5",
    title: "每一次按下，都有自己的節奏。",
    items: ["K72 模組化鍵盤", "低延遲輸入系統", "玩家配置實驗室"],
    desc: [
      "透明鍵帽、金屬底座與可更換軸體，展現細節工藝。",
      "以有線連接與清楚的設定，建立一致的操作體驗。",
      "依照遊戲類型與工作習慣，探索自己的鍵位配置。",
    ],
    photo: 5,
  },
  {
    id: "ember",
    industry: "餐飲",
    brand: "EMBER 炭火與季節",
    style: "炭火職人食材",
    dark: "#3b3025",
    light: "#f4eadc",
    accent: "#d9ad76",
    title: "一點炭火，留住季節的味道。",
    items: ["炭烤季節蔬菜", "主廚分享餐桌", "產地與食材日記"],
    desc: [
      "以簡單調味與不同火候，呈現蔬菜原有的層次。",
      "在開放式料理台旁，認識一道料理從食材到餐桌的過程。",
      "記錄每一季合作農園、食材與菜單的變化。",
    ],
    photo: 6,
  },
];
function homes(p, dynamic) {
  const content = [
    eyebrow(p.industry + " / ORIGINAL COLLECTION"),
    h(p.title, 1),
    t(p.desc[0]),
    b(p.industry === "餐飲" ? "看本季菜單" : "探索方案"),
  ];
  let hero, body;
  if (p.industry === "科技") {
    hero = s(
      "深色運算實景",
      [
        g(
          "運算現場",
          [
            s("精密系統主張", content, { padding: "60px 0", color: "#ffffff" }),
            photo(1, 620),
          ],
          2,
          { alignItems: "center", gap: 40 },
        ),
      ],
      { background: p.dark, color: "#ffffff", padding: "20px 5% 55px" },
    );
    body = [
      s("工程流程", [
        eyebrow("SIGNAL → COMPUTE → CONTROL"),
        h("從現場訊號，到可理解的決策。"),
        g(
          "系統能力",
          p.items.map((x, i) =>
            card(x, p.desc[i], {
              background: "#ffffff",
              border: "1px solid #ccdae2",
            }),
          ),
          3,
        ),
      ]),
      s("光學精密特寫", [
        g("量測設備與說明", [
          node(
            "image",
            "晶圓檢測設備",
            {
              src: "/library/generated/gemini-wafer-inspection.png",
              alt: "光學鏡筒與晶圓檢測載台",
            },
            { width: "100%", height: 430, objectFit: "cover" },
          ),
          s(
            "量測方法",
            [
              eyebrow("OPTICS / METROLOGY"),
              h("把微小變化，轉成清楚資訊。"),
              t("從照明、對焦到影像採集，每一個參數都有自己的位置。"),
              b("討論量測需求", "/contact"),
            ],
            { padding: 25 },
          ),
        ]),
      ]),
    ];
  } else if (p.industry === "建築") {
    hero = s(
      "木構空間開場",
      [
        eyebrow("PUBLIC SPACE / TIMBER / LIGHT"),
        h("空間的尺度，\n從人開始。", 1, { fontFamily: serif, fontSize: 78 }),
        photo(2, 620),
        g("作品註記", [
          t("01 / 濱海木構展覽館", { fontSize: 15 }),
          t("公共展覽 × 木構工程 × 景觀連結", {
            fontSize: 14,
            textAlign: "right",
          }),
        ]),
      ],
      { padding: "40px 4%" },
    );
    body = [
      s("建築立場", [
        g("空間與生活", [
          h("在結構之外，\n留下相遇的可能。", 2, { fontFamily: serif }),
          t(
            "我們從採光、步行動線與公共使用出發，讓每一座建築回應所在地的生活。",
          ),
        ]),
      ]),
      ...p.items.map((title, i) =>
        s(
          title,
          [
            g(
              "作品檔案",
              [
                eyebrow("PROJECT / 0" + (i + 1)),
                h(title, 3, { fontFamily: serif }),
                t(p.desc[i]),
              ],
              3,
            ),
          ],
          { border: "1px solid #cfcfc3", padding: "36px 6%" },
        ),
      ),
    ];
  } else if (p.industry === "文創") {
    hero = s(
      "版畫出版主視覺",
      [
        g(
          "出版封面",
          [
            s(
              "出版刊頭",
              [
                eyebrow("FOLIO / EDITION 01"),
                h("印下日常，\n讀出不同。", 1, {
                  fontFamily: serif,
                  fontSize: 82,
                }),
                t("版畫、獨立出版與策展實驗。"),
                b("閱讀最新計畫"),
              ],
              { padding: "20px 0" },
            ),
            photo(3, 580),
          ],
          2,
        ),
      ],
      { border: "1px solid #b94537", padding: "45px 4%" },
    );
    body = [
      s("策展目錄", [
        eyebrow("THE CURRENT EDITION"),
        g(
          "刊物目錄",
          p.items.map((title, i) =>
            card(title, p.desc[i], {
              background: i === 1 ? "#b94537" : "#f5f0e4",
              color: i === 1 ? "#ffffff" : p.dark,
              border: "1px solid #b94537",
            }),
          ),
          3,
        ),
      ]),
      s(
        "工作室手記",
        [
          h("把製作過程，也放進作品裡。", 2, { fontFamily: serif }),
          t(
            "從選紙、調墨到壓印，一張紙留下的不只是圖像，也是每一次實驗與選擇。",
          ),
          b("進入工作室", "/story"),
        ],
        { border: "1px solid #b94537" },
      ),
    ];
  } else if (p.industry === "醫療") {
    hero = s(
      "臨床研究與設備",
      [
        g(
          "研究流程",
          [
            s(
              "研究資訊",
              [
                eyebrow("LABORATORY / TRACEABILITY"),
                h(p.title, 1, { fontSize: 62 }),
                t(
                  "為研究與檢驗團隊設計的流程工具。此為虛構品牌與功能示範，無臨床診斷宣稱。",
                ),
                b("了解工作流程"),
              ],
              { padding: "30px 0" },
            ),
            photo(4, 480),
          ],
          2,
        ),
      ],
      { background: "#ffffff" },
    );
    body = [
      s("檢驗旅程", [
        eyebrow("A CLEAR PATH"),
        h("採集、檢視、交接，每一步都能追溯。"),
        g(
          "檢驗步驟",
          ["01 檢體登錄", "02 設備採集", "03 研究檢視", "04 記錄交接"].map(
            (x, i) =>
              card(
                x,
                [
                  "建立一致的檢體與批次識別。",
                  "保留影像參數及設備來源。",
                  "依授權整理影像與資料。",
                  "以清楚紀錄交接下一階段。",
                ][i],
                { background: "#e9f3f5", borderRadius: 12 },
              ),
          ),
          4,
        ),
      ]),
      s("研究支援", [
        h("從設備介面，到團隊流程。"),
        node("accordion", "研究支援問答", {
          items: p.items.map((title, i) => ({ title, body: p.desc[i] })),
        }),
      ]),
    ];
  } else if (p.industry === "電競") {
    hero = s(
      "鍵盤硬體特寫",
      [
        eyebrow("KEYSTONE / K72"),
        h("FEEL THE\nNEXT INPUT.", 1, {
          fontSize: 104,
          fontWeight: 800,
          letterSpacing: "-.055em",
        }),
        photo(5, 500),
        g(
          "硬體摘要",
          [t("72 / MODULAR KEYS"), t("HOT SWAP / ALUMINUM"), b("探索 K72")],
          3,
        ),
      ],
      { background: p.dark, color: "#ffffff", padding: "45px 4%" },
    );
    body = [
      s("硬體工藝", [
        g(
          "鍵盤結構",
          p.items.map((title, i) =>
            card(title, p.desc[i], {
              border: "1px solid #9d8bae",
              borderRadius: 0,
            }),
          ),
          3,
        ),
      ]),
      s(
        "玩家配置",
        [
          h("調整配置，找到自己的手感。"),
          node("accordion", "配置選項", {
            items: [
              {
                title: "遊戲快捷配置",
                body: "在編輯器中替換此內容，介紹自己的配置與操作方式。",
              },
              {
                title: "工作與遊戲切換",
                body: "用清楚的配置說明，讓不同情境之間的切換更直觀。",
              },
            ],
          }),
        ],
        { background: "#ddd1ef" },
      ),
    ];
  } else {
    hero = s(
      "季節料理與炭火",
      [
        g(
          "餐桌邀請",
          [
            s(
              "季節刊頭",
              [
                eyebrow("EMBER / SEASONAL TABLE"),
                h("把當季，\n端上餐桌。", 1, {
                  fontFamily: serif,
                  fontSize: 78,
                }),
                t("從產地、炭火到分享餐桌，留下食材最自然的味道。"),
                b("探索本季菜單"),
              ],
              { padding: "30px 0" },
            ),
            photo(6, 600),
          ],
          2,
        ),
      ],
      { background: p.light },
    );
    body = [
      s("本季菜單", [
        g("菜單與故事", [
          h("食材先說話，\n炭火再回應。", 2, { fontFamily: serif }),
          node("accordion", "季節菜單", {
            items: p.items.map((title, i) => ({ title, body: p.desc[i] })),
          }),
        ]),
      ]),
      s(
        "款待的方式",
        [
          eyebrow("THE SHARED TABLE"),
          h("坐下來，慢慢吃。", 2, { fontFamily: serif }),
          t(
            "開放式料理台、季節分享菜單與清楚的預約資訊，讓第一次來訪也能自在。",
          ),
          b("預約餐桌", "/contact"),
        ],
        { background: "#d9ad76" },
      ),
    ];
  }
  const nodes = [hero, ...body];
  if (dynamic) {
    let index = 0;
    walk(nodes, (n) => {
      if (["heading", "image"].includes(n.type)) {
        n.motion = {
          preset:
            p.industry === "電競"
              ? "blur"
              : n.type === "image"
                ? "parallax"
                : "rise",
          trigger: n.type === "image" ? "scroll" : "entrance",
          duration: p.industry === "醫療" ? 1100 : 800,
          delay: (index++ % 3) * 100,
          start: 10,
          end: 85,
          strength: p.industry === "餐飲" ? 0.4 : 0.7,
          easing: "smooth",
        };
      }
    });
  }
  return nodes;
}
export function industryTemplates() {
  return profiles.flatMap((p) =>
    [false, true].map((dynamic) => {
      const project = createSeed();
      project.brand = p.brand.split(" ")[0];
      project.tagline = p.brand.split(" ").slice(1).join(" ");
      project.name = p.brand + (dynamic ? " · 動態敘事" : " · 靜態精選");
      project.collections = {};
      project.components = [];
      project.theme = {
        dark: p.dark,
        accent: p.dark,
        background: p.light,
        font: ["建築", "文創", "餐飲"].includes(p.industry)
          ? serif
          : '"Noto Sans TC Variable",sans-serif',
        radius: p.industry === "醫療" ? 12 : 0,
      };
      project.settings = {
        ...project.settings,
        navigation: [
          { label: "首頁", href: "/" },
          {
            label: p.industry === "餐飲" ? "菜單與產地" : "作品與方案",
            href: "/discover",
          },
          { label: "關於我們", href: "/story" },
          { label: "聯絡與預約", href: "/contact" },
        ],
        footerText: p.brand + " · 虛構品牌原創範本",
        fontCss: ["/library/fonts/families/noto-serif-tc/family.css"],
        materialAttributions: [],
      };
      const page = (name, slug, nodes) => ({
        id: uid("page"),
        name,
        slug,
        locale:'zh-Hant',
        seo:{title:name+'｜'+p.brand,description:p.title},
        nodes: clone(nodes),
      });
      project.pages = [
        page("首頁", "", homes(p, dynamic)),
        page("作品與方案", "discover", [
          s("方案與作品", [
            eyebrow(p.industry + " / COLLECTION"),
            h(
              p.industry === "餐飲" ? "從產地到餐桌。" : "從構想到實際應用。",
              1,
            ),
            photo(p.photo, 400),
          ]),
          ...p.items.map((x, i) =>
            s(
              x,
              [
                g(
                  "詳細說明",
                  [eyebrow("0" + (i + 1)), h(x, 2), t(p.desc[i])],
                  3,
                ),
              ],
              { border: "1px solid #b8c7ca" },
            ),
          ),
        ]),
        page("關於我們", "story", [
          s("品牌故事", [
            eyebrow("OUR PRACTICE"),
            h(p.title, 1),
            t(p.desc.join(" ")),
            photo(p.photo, 450),
          ]),
          s("工作方式", [
            g(
              "工作原則",
              [
                card("理解情境", "從使用情境、環境條件與實際需求開始。"),
                card("看見細節", "以清楚的記錄、材料與流程呈現專業。"),
                card("一起完成", "持續整理回饋，讓合作有明確的下一步。"),
              ],
              3,
            ),
          ]),
        ]),
        page("聯絡與預約", "contact", [
          s("聯絡主標", [
            eyebrow("GET IN TOUCH"),
            h(
              p.industry === "餐飲"
                ? "期待與你共享餐桌。"
                : "從一次清楚的對話開始。",
              1,
            ),
          ]),
          s("聯絡內容", [
            g("地址與需求", [
              card(
                p.brand,
                "台北市示範路 16 號\nhello@" +
                  p.id +
                  ".example\n週一至週五 09:00–18:00",
              ),
              node("form", "需求表單", {
                title: "告訴我們你的需求",
                button: "儲存需求",
                success: "需求已儲存於本機示範工作區。",
              }),
            ]),
          ]),
        ]),
      ];
      for(const page of project.pages){const nav=project.settings.navigation?.find(item=>item.href==='/'+page.slug);if(nav)page.name=nav.label;}
      const errors = validateProject(project);
      if (errors.length) throw new Error(errors.join("；"));
      return {
        id: "industry-" + p.id + (dynamic ? "-dynamic" : "-static"),
        name: project.name,
        industry: p.industry,
        folder: p.industry,
        styles: [p.style],
        dynamic,
        project,
        pageCount: 4,
        cover: `/library/generated/gemini-industry-0${p.photo}.png`,
        research:
          "Gemini 產業美術協作與18家官方網站內容研究，詳見本案產業研究紀錄",
      };
    }),
  );
}
