import { readFile, writeFile, mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { createHash } from "node:crypto";
import {
  siteTemplates,
  surfacePresets,
} from "../src/shared/site-templates.mjs";
const root = resolve("."),
  fonts = JSON.parse(
    await readFile("public/library/fonts/families/catalog.json", "utf8"),
  );
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
await mkdir("public/library/templates", { recursive: true });
const assets = [...fonts],
  source = "https://gemini.google.com/app/7ad57691fbf8ae9e";
for (const [id, path, type, name] of [
  [
    'gemini-landscape','/library/generated/gemini-landscape.jpeg','image','湖畔清晨 · 原創旅宿攝影'
  ],[
    'gemini-coffee','/library/generated/gemini-coffee.jpeg','image','日常咖啡 · 原創品牌攝影'
  ],[
    "gemini-architecture",
    "/library/generated/gemini-architecture.jpeg",
    "image",
    "晨光住宅 · 原創建築攝影",
  ],
  [
    "gemini-architecture-gif",
    "/library/generated/gemini-architecture.gif",
    "animated-image",
    "晨光住宅 · 完整動態橫幅",
  ],
]) {
  const bytes = await readFile(resolve(root, "public", "." + path));
  assets.push({
    id,
    name,
    type,
    category: "Gemini 原創協作",
    tags: name+' 原創 產業 攝影 橫幅',
    path,
    license: "自有素材",
    source,
    author: "本案原創描述 · Gemini 生成",
    sha256: hash(bytes),
    meta: {
      origin: "Gemini 網頁協作",
      countsAs: 1,
      prompt:id==='gemini-coffee'?'原創極簡咖啡店，手工陶杯手沖咖啡、木桌、咖啡豆與亞麻布，柔焦木質格柵和陽光，奶油白、咖啡棕、鼠尾草綠。左側自然留白，16:9。':id==='gemini-landscape'?'原創山間清晨湖畔草坡，青綠山巒、晨霧、柔和陽光，右側簡潔木質小屋與步道，左側湖面天空留白，16:9。':'原創現代清水混凝土住宅，16:9 暖色晨光建築攝影，右側建築、左側文字留白。動畫以原圖生成 GIF。',
      generated: "2026-12-16",
      referenceIds: [],
    },
  });
}
for (const t of siteTemplates({
  fonts,
  photos: { architecture: "/library/generated/gemini-architecture.jpeg",coffee:'/library/generated/gemini-coffee.jpeg',landscape:'/library/generated/gemini-landscape.jpeg' },
})) {
  const [dark, accent, light] = t.colors;
  const bars = Array.from(
    { length: 5 },
    (_, i) =>
      `<rect x="${30 + i * 25}" y="20" width="16" height="3" fill="${light}" opacity=".65"/>`,
  ).join("");
  const visual =
    t.layout === "technical"
      ? `<rect x="205" y="55" width="125" height="115" rx="8" fill="${accent}"/><path d="m240 90 35-15 25 35-35 15z" fill="${dark}"/>`
      : `<rect x="205" y="55" width="125" height="115" rx="${t.layout === "bento" ? 20 : 2}" fill="${accent}"/><path d="m205 155 45-55 35 25 45-45v90H205z" fill="${dark}" opacity=".5"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="260" viewBox="0 0 360 260"><rect width="360" height="260" fill="${light}"/><rect width="360" height="38" fill="${dark}"/>${bars}<rect x="25" y="67" width="110" height="8" fill="${dark}"/><rect x="25" y="88" width="145" height="12" fill="${dark}"/><rect x="25" y="110" width="125" height="12" fill="${dark}"/><rect x="25" y="140" width="72" height="20" rx="4" fill="${dark}"/>${visual}${[25, 132, 239].map((x, i) => `<rect x="${x}" y="194" width="96" height="43" rx="${t.layout === "bento" ? 12 : 2}" fill="${i === 1 ? accent : dark}" opacity=".7"/>`).join("")}</svg>`;
  const path = "/library/templates/" + t.id + ".svg";
  await writeFile(resolve(root, "public", "." + path), svg);
  assets.push({
    id: t.id,
    name: t.name,
    type: "template",
    category: t.industry,
    tags: [t.industry, ...t.styles, "整站 多頁 範本 模板"].join(" "),
    path,
    license: "本專案原創",
    source: "本專案原創布局；六套建站工具公開目錄及 Canva 操作流程研究",
    author: "官網管理設計工作台",
    sha256: hash(JSON.stringify(t.project)),
    meta: {
      ...t,
      project: t.project,
      pageCount: t.project.pages.length,
      countsAs: 1,
    },
  });
}
for (const s of surfacePresets)
  assets.push({
    id: "surface-" + s.id,
    name: s.name,
    type: "surface",
    category: s.category,
    tags: s.name + " 光澤 材質 表面 效果",
    path: "",
    license: "本專案原創",
    source: "原創 CSS 材質效果",
    author: "官網管理設計工作台",
    sha256: hash(JSON.stringify(s)),
    meta: s,
  });
await writeFile(
  "public/library/material-catalog.json",
  JSON.stringify(assets, null, 2),
);
console.log(
  JSON.stringify({
    fonts: fonts.length,
    templates: 32,
    surfaces: surfacePresets.length,
    generated: 4,
    total: assets.length,
  }),
);
