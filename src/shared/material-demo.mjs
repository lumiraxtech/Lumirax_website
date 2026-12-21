import { clone, uid, validateProject } from "./core.mjs";
import { surfacePresets } from "./site-templates.mjs";
export function addMaterialDemo(project, assets) {
  const p = clone(project);
  if (p.pages.some((pg) => pg.id === "material-lab-030"))
    return { project: p, added: false };
  const get = (id) => assets.find((a) => a.id === id),
    n = (type, name, props = {}, style = {}, children = []) => ({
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
  const text = (s, style = {}) =>
      n(
        "text",
        s.slice(0, 30),
        { text: s },
        { fontSize: 17, lineHeight: 1.8, ...style },
      ),
    heading = (s, level = 2, style = {}) =>
      n(
        "heading",
        s,
        { text: s, level },
        {
          fontSize: level === 1 ? 66 : 38,
          lineHeight: 1.2,
          fontWeight: 500,
          ...style,
        },
      ),
    section = (name, children, style = {}) =>
      n("section", name, {}, { padding: "82px 6%", ...style }, children),
    grid = (name, children, columns = 2) =>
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
  const movie = (id, title) =>
    n(
      "video",
      title,
      { src: get(id)?.path, controls: true, height: 390, sourceAssetId: id },
      { borderRadius: 18 },
    );
  const photo = get("gemini-architecture"),
    gif = get("gemini-architecture-gif"),
    webp = get("demo-architecture-webp"),
    icon = get("flaticon-cpu-780477");
  const fonts = [
    "font-noto-serif-tc",
    "font-lxgw-wenkai-tc",
    "font-space-grotesk",
    "font-manrope",
  ]
    .map(get)
    .filter(Boolean);
  p.settings.fontCss = [
    ...new Set([...(p.settings.fontCss || []), ...fonts.map((f) => f.path)]),
  ];
  if (icon?.meta.attribution)
    p.settings.materialAttributions = [
      ...new Map(
        [...(p.settings.materialAttributions || []), icon.meta.attribution].map(
          (a) => [a.url, a],
        ),
      ).values(),
    ];
  const page = {
    id: "material-lab-030",
    name: "視覺與動態",
    slug: "visual-lab",
    locale: "zh-Hant",
    seo: {
      title: "視覺與動態｜ORBITA 晶序科技",
      description: "原創攝影、動態橫幅、產品分解影片、字體與光澤材質展示。",
    },
    nodes: [
      section(
        "視覺主標",
        [
          text("ORBITA / VISUAL EXPLORATIONS", {
            fontSize: 12,
            letterSpacing: ".18em",
            color: "#9ccabf",
          }),
          heading("讓每個細節，\n都有自己的節奏。", 1, {
            color: "#f0f7f7",
            maxWidth: 1000,
          }),
          text("從空間、材質到產品結構，探索靜態與動態之間的設計。", {
            color: "#bed0d7",
          }),
          n(
            "image",
            "原創建築橫幅",
            {
              src: photo.path,
              alt: "晨光中的虛構清水混凝土住宅",
              sourceAssetId: photo.id,
            },
            {
              width: "100%",
              height: 500,
              objectFit: "cover",
              borderRadius: 14,
            },
          ),
        ],
        { background: "#132d3c" },
      ),
      section("原創影像與鏡頭", [
        text("LIGHT / SPACE / MOTION", {
          fontSize: 12,
          letterSpacing: ".17em",
        }),
        heading("同一個空間，不同的觀看方式。"),
        grid("完整動態圖片", [
          section(
            "原圖動畫",
            [
              n(
                "image",
                "完整建築 GIF",
                {
                  src: gif.path,
                  alt: "Gemini 原創建築完整動畫",
                  sourceAssetId: gif.id,
                },
                { width: "100%", borderRadius: 16 },
              ),
              text("晨光住宅 · 完整 GIF", { fontSize: 14 }),
            ],
            { padding: 0 },
          ),
          section(
            "鏡頭推近",
            [
              n(
                "image",
                "動態 WebP",
                {
                  src: webp.path,
                  alt: "緩慢推近的動態建築影像",
                  sourceAssetId: webp.id,
                },
                { width: "100%", borderRadius: 16 },
              ),
              text("鏡頭推近 · 動態 WebP", { fontSize: 14 }),
            ],
            { padding: 0 },
          ),
        ]),
        movie("demo-architecture-pan", "平移鏡頭與字幕"),
      ]),
      section(
        "產品分解影片",
        [
          text("PRODUCT / EXPLODED VIEW", {
            fontSize: 12,
            letterSpacing: ".18em",
            color: "#b8dacd",
          }),
          heading("把結構，看得更清楚。", 2, { color: "#f0f6f8" }),
          text("依原創多零件三維模型渲染，呈現分解與回組。", {
            color: "#bdcdd6",
          }),
          movie("demo-product-explosion", "設備分解與回組"),
        ],
        { background: "#142e3b" },
      ),
      section("光澤與表面", [
        text("MATERIAL / FINISH", { fontSize: 12, letterSpacing: ".18em" }),
        heading("八種表面，八種光的表情。"),
        grid(
          "材質展示",
          surfacePresets.map((s) =>
            n(
              "section",
              s.name,
              { surface: s.id },
              { padding: "38px 30px", borderRadius: 16, minHeight: 190 },
              [
                heading(s.name, 3, { fontSize: 27 }),
                text(s.description, { fontSize: 14 }),
              ],
            ),
          ),
          4,
        ),
      ]),
      section("中英字體設計", [
        text("TYPE / CHARACTER", { fontSize: 12, letterSpacing: ".18em" }),
        heading("讓文字，也有自己的聲音。"),
        grid(
          "字型展示",
          fonts.map((f) =>
            section(
              f.name,
              [
                text(f.name, { fontSize: 12 }),
                heading(
                  f.meta.languages?.includes("zh")
                    ? "在日常裡，看見更多可能。"
                    : "Details make the difference.",
                  3,
                  { fontSize: 34 },
                ),
                text("精準・想像・生活 0123456789", { fontSize: 18 }),
              ],
              {
                padding: 30,
                border: "1px solid #ccd6db",
                borderRadius: 14,
                fontFamily: `"${f.meta.family}",sans-serif`,
              },
            ),
          ),
        ),
      ]),
      section("圖示與設計起點", [
        grid("圖示與範本介紹", [
          section(
            "圖示",
            [
              n("icon", "CPU 圖示", {
                src: icon.path,
                alt: "CPU 晶片圖示",
                size: 54,
                sourceAssetId: icon.id,
              }),
              heading("清楚的符號，讓操作更直覺。", 3),
              text("外部圖示保留作者、來源與下載授權。"),
            ],
            { padding: 30, background: "#e0eeeb", borderRadius: 16 },
          ),
          section(
            "整站範本",
            [
              heading("從完整設計，開始你的網站。", 3),
              text(
                "在工作台素材庫選擇產業與風格，完整預覽四個頁面，再套用與編輯。",
              ),
              n("button", "探索更多效果", {
                text: "探索更多效果",
                href: "/showcase",
              }),
            ],
            { padding: 30, border: "1px solid #ccd6db", borderRadius: 16 },
          ),
        ]),
      ]),
    ],
  };
  p.pages.push(page);
  if (
    p.settings.navigation &&
    !p.settings.navigation.some((a) => a.href === "/visual-lab")
  )
    p.settings.navigation.push({ label: "視覺與動態", href: "/visual-lab" });
  p.pages[0].nodes.push(
    section(
      "視覺與動態入口",
      [
        text("EXPLORE VISUAL POSSIBILITIES", {
          fontSize: 12,
          letterSpacing: ".18em",
        }),
        heading("影像、材質與產品動態。"),
        text("從原創攝影到產品分解，看看設計如何清楚呈現。"),
        n("button", "進入視覺與動態", {
          text: "進入視覺與動態",
          href: "/visual-lab",
        }),
      ],
      { background: "#e2eeeb" },
    ),
  );
  const errors = validateProject(p);
  if (errors.length) throw new Error(errors.join("；"));
  return { project: p, added: true };
}
