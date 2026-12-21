import { createSeed } from "./seed.mjs";
import { clone, uid, remapNode, walk, validateProject } from "./core.mjs";
const profiles = [
  [
    "forge",
    "工業製造",
    "FORGE 精準製造",
    "讓技術，穩定抵達現場。",
    "設備整合",
    "工業設備",
    "精密製造",
    "technical",
    "#113349",
    "#c2e9e0",
    "technology",
  ],
  [
    "north",
    "軟體科技",
    "NORTH 雲端平台",
    "把複雜流程，整理成清楚的下一步。",
    "軟體平台",
    "資料工作台",
    "團隊流程",
    "bento",
    "#18264e",
    "#bfc9ff",
    "technology",
  ],
  [
    "atelier",
    "建築設計",
    "ATELIER 建築事務所",
    "為光線與生活，留下空間。",
    "建築作品",
    "住宅設計",
    "商業空間",
    "editorial",
    "#3e463c",
    "#e5dfcc",
    "architecture",
  ],
  [
    "grain",
    "餐飲咖啡",
    "GRAIN 日常咖啡",
    "讓每一天，從一杯好咖啡開始。",
    "本季菜單",
    "手沖咖啡",
    "烘焙點心",
    "editorial",
    "#493d32",
    "#ead8bf",
    "coffee",
  ],
  [
    "calm",
    "健康照護",
    "CALM 生活照護",
    "把安心，放進每一個細節。",
    "服務項目",
    "健康諮詢",
    "生活照護",
    "split",
    "#255760",
    "#c8e5e7",
    "wellness",
  ],
  [
    "counsel",
    "專業顧問",
    "COUNSEL 商務顧問",
    "清楚分析，從容向前。",
    "顧問服務",
    "企業策略",
    "組織發展",
    "editorial",
    "#172e45",
    "#d9c9aa",
    "architecture",
  ],
  [
    "learn",
    "教育課程",
    "LEARN 學習工作室",
    "讓好奇，成為持續前進的力量。",
    "學習課程",
    "設計方法",
    "實作工作坊",
    "bento",
    "#26365a",
    "#ffdf8c",
    "education",
  ],
  [
    "roam",
    "旅宿觀光",
    "ROAM 山間旅宿",
    "慢下來，與風景重新相遇。",
    "旅宿體驗",
    "自然漫遊",
    "在地餐桌",
    "immersive",
    "#354a3a",
    "#dce4cf",
    "landscape",
  ],
  [
    "form",
    "美容時尚",
    "FORM 生活選物",
    "把喜歡，放進日常。",
    "本季系列",
    "日常服飾",
    "生活配件",
    "poster",
    "#552b40",
    "#f1cdd3",
    "lifestyle",
  ],
  [
    "verd",
    "綠能環境",
    "VERD 永續能源",
    "讓每一份能量，走得更遠。",
    "能源方案",
    "節能管理",
    "環境監測",
    "split",
    "#234e3d",
    "#d8eab4",
    "landscape",
  ],
  [
    "object",
    "零售電商",
    "OBJECT 生活器物",
    "好物件，陪伴長久的生活。",
    "產品系列",
    "桌上器物",
    "居家選物",
    "bento",
    "#2e3337",
    "#e5e7df",
    "lifestyle",
  ],
  [
    "pulse",
    "活動展會",
    "PULSE 創意展會",
    "讓想法，在這裡相遇。",
    "展會議程",
    "主題講座",
    "實作交流",
    "poster",
    "#25233f",
    "#e7f291",
    "event",
  ],
  [
    "frame",
    "攝影作品",
    "FRAME 影像工作室",
    "把值得留下的瞬間，看得更清楚。",
    "影像作品",
    "空間攝影",
    "品牌影像",
    "immersive",
    "#24292d",
    "#dce4e8",
    "architecture",
  ],
  [
    "common",
    "非營利組織",
    "COMMON 共好計畫",
    "把小小的行動，連成更大的改變。",
    "行動計畫",
    "社區交流",
    "環境行動",
    "split",
    "#784b31",
    "#f4dcc2",
    "landscape",
  ],
  [
    "drive",
    "汽車交通",
    "DRIVE 移動科技",
    "讓每一段移動，都值得期待。",
    "移動方案",
    "智慧交通",
    "車載整合",
    "technical",
    "#25353f",
    "#c1e5e0",
    "technology",
  ],
  [
    "ledger",
    "金融商務",
    "LEDGER 商務服務",
    "用清楚的資訊，支持穩健決策。",
    "商務服務",
    "營運分析",
    "企業管理",
    "bento",
    "#1f3a5d",
    "#cbdaf1",
    "architecture",
  ],
].map(
  ([
    id,
    industry,
    brand,
    headline,
    listTitle,
    one,
    two,
    layout,
    dark,
    accent,
    photo,
  ]) => ({
    id,
    industry,
    brand,
    headline,
    listTitle,
    one,
    two,
    layout,
    dark,
    accent,
    photo,
  }),
);
const n = (type, name, props = {}, style = {}, children = []) => ({
  id: uid(),
  type,
  name,
  props,
  style,
  children,
  ...(type === "image" && typeof style.height === "number"
    ? { responsive: { mobile: { height: Math.min(280, style.height) } } }
    : {}),
});
const text = (value, style = {}) =>
  n(
    "text",
    value.slice(0, 35),
    { text: value },
    { fontSize: 17, lineHeight: 1.8, ...style },
  );
const heading = (value, level = 2, style = {}) =>
  n(
    "heading",
    value.slice(0, 35),
    { text: value, level },
    {
      fontSize: level === 1 ? 64 : 38,
      fontWeight: 500,
      lineHeight: 1.2,
      letterSpacing: "-.025em",
      ...style,
    },
  );
const button = (label, href, style = {}) =>
  n("button", label, { text: label, href }, style);
const section = (name, children, style = {}) =>
  n("section", name, {}, { padding: "82px 6%", ...style }, children);
const grid = (name, children, columns = 3) =>
  n(
    "grid",
    name,
    {},
    {
      display: "grid",
      gridTemplateColumns: `repeat(${columns},minmax(0,1fr))`,
      gap: 26,
    },
    children,
  );
const layouts = [
  "technical",
  "bento",
  "editorial",
  "split",
  "immersive",
  "poster",
];
export const templateIndustries = profiles.map((p) => p.industry);
export const templateStyles = [
  "科技精準",
  "極簡留白",
  "編輯風格",
  "沉浸視覺",
  "活力大字",
  "卡片網格",
  "溫暖質感",
  "專業商務",
];
export function siteTemplates({ photos = {}, fonts = [] } = {}) {
  return profiles.flatMap((profile, variantIndex) =>
    [0, 1].map((variant) => {
      const p = createSeed(),
        id = profile.id + (variant ? "-studio" : "-signature"),
        layout = variant
          ? layouts[(layouts.indexOf(profile.layout) + 3) % layouts.length]
          : profile.layout;
      const dark = profile.dark,
        accent = profile.accent,
        serif = ["editorial", "immersive"].includes(layout),
        light = variant ? "#f9faf8" : "#f4f2ec",
        photo =
          photos[profile.photo] ||
          `/library/original/pattern-${String(((variantIndex * 3 + variant + 1) % 47) + 1).padStart(2, "0")}.svg`;
      const chosenFont = fonts.find(
          (f) => f.id === (serif ? "font-noto-serif-tc" : "font-manrope"),
        ),
        font = chosenFont
          ? `"${chosenFont.meta.family}", "Noto Sans TC Variable", sans-serif`
          : '"Noto Sans TC Variable", sans-serif';
      p.brand = profile.brand.split(" ")[0];
      p.tagline = profile.brand.split(" ").slice(1).join(" ");
      p.name = profile.brand + " · " + (variant ? "留白工作室" : "品牌精選");
      p.components = [];
      p.collections = {};
      p.theme = {
        accent: dark,
        dark,
        background: light,
        font,
        radius: variant ? 16 : 4,
      };
      p.settings = {
        ...p.settings,
        locale: "zh-Hant",
        navigation: [
          { label: "首頁", href: "/" },
          { label: profile.listTitle, href: "/discover" },
          { label: "關於我們", href: "/story" },
          { label: "聯絡與預約", href: "/contact" },
        ],
        fontCss: chosenFont ? [chosenFont.path] : [],
        footerText: profile.brand + " · 虛構品牌整站範例",
        redirects: [],
        breakpoints: [{ id: "wide", name: "寬螢幕", width: 1280 }],
      };
      const card = (name, desc, i = 0) =>
        section(
          name,
          [
            text(String(i + 1).padStart(2, "0"), {
              fontSize: 12,
              letterSpacing: ".14em",
              color: dark,
            }),
            heading(name, 3, { fontSize: 26 }),
            text(desc, { color: "#647078" }),
            button("進一步了解", "/contact"),
          ],
          {
            padding: "30px",
            border: "1px solid #cbd3d3",
            background: i % 2 ? accent : "#ffffff",
            borderRadius: variant ? 18 : 2,
          },
        );
      const visual = n(
        "image",
        "品牌主視覺",
        { src: photo, alt: profile.brand + " 原創品牌視覺" },
        {
          width: "100%",
          height: layout === "immersive" ? 600 : 430,
          objectFit: "cover",
          borderRadius: variant ? 18 : 4,
        },
      );
      const copy = [
        text(profile.industry.toUpperCase() + " / " + p.brand, {
          fontSize: 12,
          letterSpacing: ".18em",
          color: layout === "technical" ? "#b8d8df" : dark,
        }),
        heading(profile.headline, 1, {
          fontSize: layout === "poster" ? 86 : 64,
          color: layout === "technical" ? "#f2f7f8" : dark,
        }),
        text(
          "從每一個細節出發，提供清楚、合適而值得信賴的體驗。這是可直接編輯的虛構品牌範例。",
          {
            maxWidth: 600,
            color: layout === "technical" ? "#c5d7dc" : "#687477",
          },
        ),
        button(
          "探索" + profile.listTitle,
          "/discover",
          layout === "technical" ? { background: accent, color: dark } : {},
        ),
      ];
      let hero;
      if (layout === "technical")
        hero = section(
          "深色科技主視覺",
          [
            grid(
              "主視覺雙欄",
              [
                section("品牌文字", copy, { padding: "40px 0" }),
                profile.photo === "technology"
                  ? n(
                      "product",
                      "互動產品",
                      {
                        model: variant ? "controller" : "edge",
                        rotate: true,
                        height: 500,
                      },
                      {
                        background: "linear-gradient(145deg,#183c4c,#456469)",
                        borderRadius: 14,
                      },
                    )
                  : visual,
              ],
              2,
            ),
          ],
          { background: dark, color: "#eef4f6", padding: "90px 6%" },
        );
      else if (layout === "bento")
        hero = section("卡片網格主視覺", [
          text(profile.industry + " / " + p.brand, {
            fontSize: 12,
            letterSpacing: ".17em",
          }),
          heading(profile.headline, 1, { fontSize: 68, maxWidth: 950 }),
          grid(
            "品牌卡片",
            [
              section(
                "介紹",
                [
                  text("為下一步，準備更好的工具。"),
                  button("探索方案", "/discover"),
                ],
                { padding: 32, background: accent, borderRadius: 20 },
              ),
              visual,
            ],
            2,
          ),
        ]);
      else if (layout === "editorial")
        hero = section("編輯式主視覺", [
          grid(
            "編輯雙欄",
            [section("封面文字", copy, { padding: "35px 8% 35px 0" }), visual],
            2,
          ),
          text("01 — " + profile.brand + " / STORIES & DETAILS", {
            fontSize: 11,
            letterSpacing: ".16em",
            marginTop: 28,
          }),
        ]);
      else if (layout === "immersive")
        hero = section(
          "沉浸式主視覺",
          [
            text(profile.industry + " / " + p.brand, {
              fontSize: 12,
              letterSpacing: ".2em",
            }),
            visual,
            grid(
              "主標題與引言",
              [
                heading(profile.headline, 1, { fontSize: 56 }),
                section("品牌引言", [copy[2], copy[3]], { padding: "10px 0" }),
              ],
              2,
            ),
          ],
          { padding: "40px 4% 80px" },
        );
      else if (layout === "poster")
        hero = section(
          "大字海報主視覺",
          [
            text(profile.industry + " / NEXT CHAPTER", {
              fontSize: 13,
              letterSpacing: ".2em",
            }),
            heading(profile.headline, 1, { fontSize: 84, maxWidth: 1050 }),
            grid(
              "海報內容",
              [
                visual,
                section(
                  "行動入口",
                  [
                    text("想法、細節與真實的體驗，在這裡自然相遇。"),
                    button("開始探索", "/discover"),
                    text("DESIGNED FOR EVERYDAY POSSIBILITY", {
                      fontSize: 12,
                      marginTop: 60,
                      letterSpacing: ".1em",
                    }),
                  ],
                  { padding: 35, background: "#ffffff", borderRadius: 20 },
                ),
              ],
              2,
            ),
          ],
          { background: accent },
        );
      else
        hero = section("清楚分欄主視覺", [
          grid(
            "雙欄內容",
            [section("品牌文字", copy, { padding: "25px 5% 25px 0" }), visual],
            2,
          ),
        ]);
      const services = section(profile.listTitle, [
        text("WHAT WE DO", { fontSize: 12, letterSpacing: ".17em" }),
        heading("從需求開始，找到合適的可能。"),
        grid("特色方案", [
          card(profile.one, "依照使用情境整理細節，讓選擇更簡單。", 0),
          card(profile.two, "把專業方法與實際體驗自然結合。", 1),
          card("專屬方案", "與我們討論你的計畫，從一個清楚的方向開始。", 2),
        ]),
      ]);
      const narrative = section(
        "品牌故事",
        [
          grid(
            "故事內容",
            [
              section(
                "故事文字",
                [
                  text("OUR APPROACH", {
                    fontSize: 12,
                    letterSpacing: ".18em",
                  }),
                  heading("把細節做好，讓體驗自然發生。"),
                  text(
                    "我們重視清楚的溝通、穩定的品質與長久的關係。每一個作品與服務，都從理解使用者開始。",
                  ),
                  button("認識我們", "/story"),
                ],
                { padding: "25px 0" },
              ),
              n(
                "image",
                "故事視覺",
                { src: photo, alt: profile.brand + " 品牌故事" },
                {
                  height: 360,
                  width: "100%",
                  objectFit: "cover",
                  borderRadius: variant ? 80 : 2,
                },
              ),
            ],
            2,
          ),
        ],
        { background: accent },
      );
      const cta = () =>
        section(
          "聯絡行動",
          [
            text("LET’S START A CONVERSATION", {
              fontSize: 12,
              letterSpacing: ".16em",
            }),
            heading("一起，開始下一個計畫。"),
            text("告訴我們你的想法，我們會從最合適的下一步開始。"),
            button("聯絡我們", "/contact", { background: accent, color: dark }),
          ],
          { background: dark, color: "#eef4f6" },
        );
      const makePage = (name, slug, nodes) => ({
        id: uid("page"),
        name,
        slug,
        locale: "zh-Hant",
        seo: {
          title: name + "｜" + profile.brand,
          description: profile.headline,
        },
        nodes: nodes.map((source) => {
          const node = remapNode(source);
          return { ...node, style: { ...node.style, fontFamily: font } };
        }),
      });
      p.pages = [
        makePage(
          "首頁",
          "",
          variant
            ? [hero, narrative, services, cta()]
            : [hero, services, narrative, cta()],
        ),
        makePage(profile.listTitle, "discover", [
          section("方案主標", [
            text(profile.industry + " / COLLECTION"),
            heading(profile.listTitle, 1),
            text("完整的內容與清楚的選項，讓每一次探索更有方向。"),
          ]),
          services,
          section("常見問題", [
            n("accordion", "服務問答", {
              items: [
                {
                  title: "如何選擇合適的方案？",
                  body: "告訴我們你的需求，我們會協助整理選擇。",
                },
                {
                  title: "可以安排進一步的討論嗎？",
                  body: "可以，請透過聯絡頁留下希望討論的項目。",
                },
              ],
            }),
          ]),
          cta(),
        ]),
        makePage("關於我們", "story", [
          section("品牌故事主標", [
            text("OUR STORY"),
            heading("用心，做好每一件日常的事。", 1),
            visual,
          ]),
          narrative,
          section("工作方式", [
            grid("方法", [
              card("理解需求", "先傾聽，再整理問題與目標。"),
              card("清楚執行", "以穩定的方法與透明的進度實踐想法。", 1),
              card("持續改善", "從回饋中學習，讓下一次更好。", 2),
            ]),
          ]),
          cta(),
        ]),
        makePage("聯絡與預約", "contact", [
          section("聯絡主標", [
            text("GET IN TOUCH"),
            heading("從一個想法，開始對話。", 1),
            text("這是虛構品牌範例，聯絡資料可直接改成自己的資訊。"),
          ]),
          section("聯絡資訊", [
            grid(
              "聯絡與表單",
              [
                section(
                  "聯絡內容",
                  [
                    heading(profile.brand, 3),
                    text("台北市示範路 12 號"),
                    text("hello@" + profile.id + ".example"),
                    text("週一至週五 09:00–18:00"),
                  ],
                  { padding: "15px 0" },
                ),
                n("form", "聯絡表單", {
                  title: "與我們分享你的計畫",
                  button: "送出需求",
                  success: "需求已儲存於本機工作區。",
                  fields: [
                    {
                      name: "field_interest",
                      label: "感興趣的項目",
                      type: "select",
                      required: true,
                      options: [profile.one, profile.two, "其他合作"],
                    },
                  ],
                }),
              ],
              2,
            ),
          ]),
        ]),
      ];
      const styles = [
        ["technical", "科技精準"],
        ["bento", "卡片網格"],
        ["editorial", "編輯風格"],
        ["split", "極簡留白"],
        ["immersive", "沉浸視覺"],
        ["poster", "活力大字"],
      ].find(([key]) => key === layout)[1];
      return {
        id: "site-" + id,
        name: profile.brand + " · " + (variant ? "留白工作室" : "品牌精選"),
        industry: profile.industry,
        styles: [styles, serif ? "溫暖質感" : "專業商務"],
        layout,
        colors: [dark, accent, light],
        project: p,
        description:
          profile.headline +
          " 包含首頁、" +
          profile.listTitle +
          "、品牌故事及聯絡頁，可直接套用與編輯。",
      };
    }),
  );
}
export function applySiteTemplate(
  project,
  template,
  { mode = "append", pageId = "", brand = false } = {},
) {
  const p = clone(project),
    source = clone(template),
    group = uid("template"),
    collectionMap = {},
    componentMap = {},
    breakpointMap = {};
  p.settings.breakpoints ||= [];
  for (const point of source.settings.breakpoints || []) {
    const current = p.settings.breakpoints.find((b) => b.id === point.id);
    if (!current) {
      p.settings.breakpoints.push(clone(point));
      breakpointMap[point.id] = point.id;
    } else if (current.width === point.width)
      breakpointMap[point.id] = point.id;
    else {
      const id = uid("bp");
      p.settings.breakpoints.push({ ...point, id });
      breakpointMap[point.id] = id;
    }
  }
  for (const component of source.components || []) {
    componentMap[component.id] = uid("component");
  }
  for (const component of source.components || []) {
    const copy = remapNode(component);
    copy.id = componentMap[component.id];
    p.components.push(copy);
    if (source.settings.componentVariants?.[component.id]) {
      p.settings.componentVariants ||= {};
      p.settings.componentVariants[copy.id] = clone(
        source.settings.componentVariants[component.id],
      );
    }
  }
  for (const [id, c] of Object.entries(source.collections)) {
    const next = group + "_" + id;
    collectionMap[id] = next;
    p.collections[next] = c;
  }
  const slugs = new Set(p.pages.map((pg) => pg.slug)),
    slugMap = {};
  for (const page of source.pages) {
    let slug = "sample-" + (page.slug || "home") + "-" + group.slice(-6),
      i = 2;
    while (slugs.has(slug))
      slug =
        "sample-" + (page.slug || "home") + "-" + group.slice(-6) + "-" + i++;
    slugs.add(slug);
    slugMap["/" + page.slug] = "/" + slug;
  }
  const pageIds = Object.fromEntries(
    source.pages.map((page) => [page.id, uid("page")]),
  );
  const copied = source.pages.map((page) => ({
    ...page,
    id: pageIds[page.id],
    ...(page.translationOf
      ? { translationOf: pageIds[page.translationOf] || page.translationOf }
      : {}),
    slug: slugMap["/" + page.slug].slice(1),
    templateSource: {
      group,
      assetId: template.materialId || "",
      originalSlug: page.slug,
    },
    nodes: page.nodes.map(remapNode),
  }));
  for (const pg of copied) {
    if (pg.binding && collectionMap[pg.binding.collection])
      pg.binding.collection = collectionMap[pg.binding.collection];
    walk(pg.nodes, (node) => {
      if (node.props.collection && collectionMap[node.props.collection])
        node.props.collection = collectionMap[node.props.collection];
      if (node.props.componentId && componentMap[node.props.componentId])
        node.props.componentId = componentMap[node.props.componentId];
      if (node.props.href && slugMap[node.props.href])
        node.props.href = slugMap[node.props.href];
      if (node.responsive)
        node.responsive = Object.fromEntries(
          Object.entries(node.responsive).map(([key, value]) => [
            breakpointMap[key] || key,
            value,
          ]),
        );
    });
  }
  for (const component of p.components.filter((c) =>
    Object.values(componentMap).includes(c.id),
  ))
    walk([component], (node) => {
      if (collectionMap[node.props.collection])
        node.props.collection = collectionMap[node.props.collection];
      if (componentMap[node.props.componentId])
        node.props.componentId = componentMap[node.props.componentId];
      if (slugMap[node.props.href]) node.props.href = slugMap[node.props.href];
      if (node.responsive)
        node.responsive = Object.fromEntries(
          Object.entries(node.responsive).map(([key, value]) => [
            breakpointMap[key] || key,
            value,
          ]),
        );
    });
  if (mode === "page") {
    const target = p.pages.find((pg) => pg.id === pageId);
    if (!target) throw new Error("請先選擇要套用的頁面");
    target.nodes = copied[0].nodes;
    target.templateSource = copied[0].templateSource;
    const actualLinks = {};
    for (const sourcePage of source.pages) {
      const existing =
        sourcePage === source.pages[0]
          ? target
          : p.pages.find((pg) => pg.slug === sourcePage.slug);
      actualLinks[slugMap["/" + sourcePage.slug]] = existing
        ? "/" + existing.slug
        : "#";
    }
    walk(target.nodes, (n) => {
      if (actualLinks[n.props.href]) n.props.href = actualLinks[n.props.href];
    });
    Object.keys(slugMap).forEach(
      (key) => (slugMap[key] = actualLinks[slugMap[key]]),
    );
    copied.splice(0, copied.length, target);
  } else p.pages.push(...copied);
  for (const id of Object.values(collectionMap))
    for (const item of p.collections[id].items) {
      if (typeof item.slug === "string" && slugMap["/" + item.slug])
        item.slug = slugMap["/" + item.slug].replace(/^\//, "");
      if (slugMap[item.href]) item.href = slugMap[item.href];
    }
  p.settings.fontCss = [
    ...new Set([
      ...(p.settings.fontCss || []),
      ...(source.settings.fontCss || []),
    ]),
  ];
  if (brand) {
    p.brand = source.brand;
    p.tagline = source.tagline;
    p.theme = source.theme;
    p.settings.navigation = source.settings.navigation.map((item) => ({
      ...item,
      href: slugMap[item.href] || item.href,
    }));
  }
  const errors = validateProject(p);
  if (errors.length) throw new Error(errors.join("；"));
  return { project: p, pages: copied, group };
}
export const surfacePresets = [
  {
    id: "glass",
    name: "透亮玻璃",
    category: "玻璃",
    description: "透光底色與細緻邊線。",
  },
  {
    id: "frost",
    name: "柔霧玻璃",
    category: "玻璃",
    description: "柔和霧面與低對比反光。",
  },
  {
    id: "chrome",
    name: "冷調金屬",
    category: "金屬",
    description: "冷灰階與方向性金屬光帶。",
  },
  {
    id: "gold",
    name: "香檳金屬",
    category: "金屬",
    description: "溫暖金色與柔和金屬層次。",
  },
  {
    id: "gloss",
    name: "流動亮面",
    category: "光澤",
    description: "緩慢掃過的亮面反射。",
  },
  {
    id: "neon",
    name: "霓虹邊光",
    category: "發光",
    description: "細緻的青綠邊緣光暈。",
  },
  {
    id: "satin",
    name: "細緻緞面",
    category: "光澤",
    description: "柔和斜向光感，適合低調區塊。",
  },
  {
    id: "mesh",
    name: "漸層光場",
    category: "漸層",
    description: "多層柔和漸層與緩慢的光感。",
  },
];
