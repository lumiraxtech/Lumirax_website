import {
  readdir,
  readFile,
  writeFile,
  mkdir,
  copyFile,
} from "node:fs/promises";
import { resolve } from "node:path";
import { createHash } from "node:crypto";
import { openDatabase, seedDatabase, putAsset } from "../server/db.mjs";
import { MOTION_PRESETS } from "../src/shared/core.mjs";
import { blockTemplates } from "../src/shared/seed.mjs";
const root = resolve("."),
  base = resolve(root, "public/library"),
  db = openDatabase();
seedDatabase(db);
for (const dir of [
  "icons/lucide",
  "icons/tabler",
  "fonts",
  "licenses",
  "original/frames",
])
  await mkdir(resolve(base, dir), { recursive: true });
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
let imported = 0;
async function writeIfChanged(path, bytes) {
  try {
    if (hash(await readFile(path)) === hash(bytes)) return;
  } catch {}
  await writeFile(path, bytes);
}
for (const family of [
  {
    id: "lucide",
    folder: "node_modules/lucide-static/icons",
    license: "ISC",
    source: "https://lucide.dev",
    author: "Lucide Contributors",
    licenseFile: "node_modules/lucide-static/LICENSE",
  },
  {
    id: "tabler",
    folder: "node_modules/@tabler/icons/icons/outline",
    license: "MIT",
    source: "https://tabler.io/icons",
    author: "Paweł Kuna and Tabler Contributors",
    licenseFile: "node_modules/@tabler/icons/LICENSE",
  },
]) {
  await copyFile(
    resolve(root, family.licenseFile),
    resolve(base, "licenses", family.id + ".txt"),
  );
  const names = (await readdir(resolve(root, family.folder))).filter((f) =>
    f.endsWith(".svg"),
  );
  db.exec("BEGIN");
  try {
    for (const name of names) {
      const bytes = await readFile(resolve(root, family.folder, name)),
        path = `/library/icons/${family.id}/${name}`;
      await writeIfChanged(resolve(root, "public", "." + path), bytes);
      const label = name.slice(0, -4);
      putAsset(db, {
        id: family.id + "-" + label,
        name: label,
        type: "icon",
        category: family.id,
        tags: label.replaceAll("-", " "),
        path,
        license: family.license,
        source: family.source,
        author: family.author,
        sha256: hash(bytes),
      });
      imported++;
    }
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
for (const family of ["inter", "noto-sans-tc"]) {
  const folder = resolve(root, "node_modules/@fontsource-variable", family);
  const css = (await readFile(resolve(folder, "index.css"), "utf8")).replaceAll(
    "./files/",
    "./",
  );
  await writeFile(resolve(base, "fonts", family + ".css"), css);
  const names = (await readdir(resolve(folder, "files"))).filter(
    (n) => n.endsWith(".woff2") && n.includes("wght-normal"),
  );
  for (const name of names)
    await copyFile(
      resolve(folder, "files", name),
      resolve(base, "fonts", name),
    );
  await copyFile(
    resolve(folder, "LICENSE"),
    resolve(base, "licenses", family + "-OFL.txt"),
  );
  putAsset(db, {
    id: "font-" + family,
    name: family === "inter" ? "Inter Variable" : "Noto Sans TC Variable",
    type: "font",
    category: "可變字型",
    tags: "字體 字型 中文 英文",
    path: "/library/fonts/" + family + ".css",
    license: "OFL-1.1",
    source: "https://fontsource.org/fonts/" + family,
    author: family === "inter" ? "Rasmus Andersson" : "Adobe / Google",
    sha256: hash(css),
  });
}
async function original(name, svg, meta = {}) {
  const path = "/library/original/" + name + ".svg";
  await writeFile(resolve(root, "public", "." + path), svg);
  putAsset(db, {
    id: "original-" + name,
    name: meta.label || name,
    type: "image",
    category: "原創圖案",
    tags: "幾何 背景 漸層 科技 原創 " + (meta.tags || ""),
    path,
    license: "CC0",
    source: "本專案原創向量幾何",
    author: "ORBITA demonstration studio",
    sha256: hash(svg),
    meta,
  });
}
const palettes = [
  ["#132e33", "#69c7bd"],
  ["#0d172c", "#578de0"],
  ["#e4eae8", "#7b9e94"],
  ["#f1e9df", "#a98b65"],
  ["#251e36", "#ac8cce"],
  ["#20272d", "#8395a3"],
  ["#122b2c", "#b0ce74"],
  ["#eef1f5", "#7e8fa5"],
];
for (let i = 0; i < 48; i++) {
  const [bg, fg] = palettes[i % palettes.length],
    mode = Math.floor(i / 8);
  let shapes = "";
  for (let j = 0; j < 16; j++) {
    const x = 70 + j * 66;
    shapes +=
      mode === 0
        ? `<circle cx="600" cy="420" r="${30 + j * 30}" fill="none" stroke="${fg}" opacity="${0.15 + j * 0.02}"/>`
        : mode === 1
          ? `<path d="M ${x} 0 L ${x + 300} 800" stroke="${fg}" opacity=".35"/>`
          : mode === 2
            ? `<rect x="${x}" y="${60 + (j % 4) * 70}" width="44" height="${400 - j * 10}" rx="22" fill="${fg}" opacity="${0.2 + (j % 4) * 0.15}"/>`
            : mode === 3
              ? `<path d="M 0 ${100 + j * 35} Q 600 ${700 - j * 30} 1200 ${100 + j * 35}" fill="none" stroke="${fg}" opacity=".35"/>`
              : mode === 4
                ? `<circle cx="${(j % 4) * 300 + 140}" cy="${Math.floor(j / 4) * 200 + 100}" r="${25 + (j % 4) * 20}" fill="${fg}" opacity=".35"/>`
                : `<rect x="${300 + j * 8}" y="${100 + j * 8}" width="${600 - j * 16}" height="${600 - j * 16}" rx="${j * 3}" fill="none" stroke="${fg}" opacity=".4" transform="rotate(${j * 4} 600 400)"/>`;
  }
  await original(
    i === 0 ? "orbit-grid" : "pattern-" + String(i).padStart(2, "0"),
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 800"><rect width="1200" height="800" fill="${bg}"/>${shapes}</svg>`,
    {
      label:
        [
          "同心軌道",
          "斜線節奏",
          "模組韻律",
          "流動曲線",
          "圓點矩陣",
          "旋轉方格",
        ][mode] +
        " " +
        ((i % 8) + 1),
    },
  );
}
for (let i = 0; i < 36; i++) {
  const angle = (i / 35) * Math.PI * 0.82,
    dx = Math.sin(angle) * 95,
    w = 310 * Math.cos(angle * 0.65),
    explode = (i / 35) * 85;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 660"><defs><linearGradient id="metal"><stop stop-color="#cbd2d8"/><stop offset=".5" stop-color="#f2f5f6"/><stop offset="1" stop-color="#9ca9b1"/></linearGradient></defs><rect width="1000" height="660" fill="#e9eef0"/><ellipse cx="500" cy="535" rx="230" ry="20" fill="#cdd6d9"/><g transform="translate(${500 + dx} 330)"><path d="M ${-w / 2} ${-100 - explode} L ${w / 2} ${-100 - explode} L ${w / 2 + 65} ${-150 - explode} L ${-w / 2 + 65} ${-150 - explode} Z" fill="#c6d0d5"/><rect x="${-w / 2}" y="${-100 - explode}" width="${w}" height="90" fill="url(#metal)"/>${Array.from({ length: 14 }, (_, j) => `<rect x="${-w / 2 + 10 + (j * (w - 20)) / 14}" y="${-96 - explode}" width="5" height="80" fill="#87959e"/>`).join("")}<path d="M ${-w / 2} -4 L ${w / 2} -4 L ${w / 2 + 65} -54 L ${-w / 2 + 65} -54 Z" fill="#64877b"/><rect x="${-w / 2}" y="4" width="${w}" height="74" rx="5" fill="#26343e"/>${Array.from({ length: 6 }, (_, j) => `<rect x="${-w / 2 + 18 + (j * (w - 50)) / 6}" y="28" width="${Math.max(8, w / 10)}" height="26" fill="#657a84"/>`).join("")}<path d="M ${-w / 2} ${105 + explode} L ${w / 2} ${105 + explode} L ${w / 2 + 65} ${55 + explode} L ${-w / 2 + 65} ${55 + explode} Z" fill="#abb8c0"/><rect x="${-w / 2}" y="${105 + explode}" width="${w}" height="18" fill="#8c9da7"/></g></svg>`;
  await writeFile(
    resolve(
      base,
      "original/frames",
      `product-${String(i).padStart(2, "0")}.svg`,
    ),
    svg,
  );
  putAsset(db, {
    id: "original-frame-" + i,
    name: "產品分解影格 " + String(i + 1).padStart(2, "0"),
    type: "frame",
    category: "原創序列",
    tags: "產品 分解 幾何 影格",
    path: `/library/original/frames/product-${String(i).padStart(2, "0")}.svg`,
    license: "CC0",
    source: "本專案原創幾何場景",
    author: "ORBITA demonstration studio",
    sha256: hash(svg),
  });
}
for (const b of blockTemplates())
  putAsset(db, {
    id: "block-" + b.id,
    name: b.name,
    type: "block",
    category: b.category,
    tags: b.category + " 版型 區塊",
    path: "",
    license: "CC0",
    source: "本專案原創區塊",
    author: "ORBITA demonstration studio",
    sha256: hash(JSON.stringify(b.node)),
    meta: { templateId: b.id },
  });
for (const m of MOTION_PRESETS)
  putAsset(db, {
    id: "motion-" + m.id,
    name: m.name,
    type: "motion",
    category: "動畫預設",
    tags: "動畫 動態 " + m.id,
    path: "",
    license: "CC0",
    source: "本專案原創動態參數",
    author: "ORBITA demonstration studio",
    sha256: hash(JSON.stringify(m)),
    meta: m,
  });
for (const [id, name] of [
  ["edge", "EDGE 工業邊緣電腦"],
  ["sensor", "VISION 雙視窗光學感測器"],
  ["controller", "CONTROL 模組控制器"],
])
  putAsset(db, {
    id: "model-" + id,
    name,
    type: "model",
    category: "原創工業設備",
    tags: "三維 產品 模型 " + id,
    path: "",
    license: "CC0",
    source: "本專案原創程序幾何；Gemini 構圖與參數協作",
    author: "ORBITA demonstration studio",
    sha256: hash(JSON.stringify({ model: id, geometryVersion: 1 })),
    meta: { model: id, geometryVersion: 1 },
  });
await writeFile(
  resolve(base, "licenses", "original-CC0.txt"),
  "本專案原創幾何圖案、影格、動態參數與區塊以 CC0 1.0 提供。https://creativecommons.org/publicdomain/zero/1.0/\n不包含其他來源之圖示、字體及素材。\n",
);
console.log(
  JSON.stringify(
    {
      importedIcons: imported,
      total: db.prepare("SELECT count(*) AS n FROM assets").get().n,
      groups: db
        .prepare("SELECT type,count(*) AS count FROM assets GROUP BY type")
        .all(),
    },
    null,
    2,
  ),
);
db.close();
