import { projectForVisitor } from "./business.mjs";
import { readFile, readdir } from "node:fs/promises";
import { resolve } from "node:path";
import { zipSync, strToU8 } from "fflate";
import { assetPath } from "../src/shared/core.mjs";
const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
export async function exportSite(project, root, db) {
  project = projectForVisitor(project, null);
  const files = {};
  for (const file of ["site.js", "site.css"])
    try {
      files[file] = new Uint8Array(
        await readFile(
          resolve(
            root,
            process.env.STUDIO_CANDIDATE === "1"
              ? "dist/candidate/site"
              : "dist/site",
            file,
          ),
        ),
      );
    } catch {
      throw new Error("請先執行 npm run build，建立網站輸出程式");
    }
  const data = JSON.stringify(project).replace(/</g, "\\u003c");
  const source = JSON.stringify(project);
  const paths = new Set(
    [...source.matchAll(/\/library\/[a-zA-Z0-9_./-]+/g)]
      .map((m) => m[0])
      .filter(assetPath),
  );
  paths.add("/library/hdri/studio_small_03.hdr");
  for (let i = 0; i < 36; i++)
    paths.add(
      "/library/original/frames/product-" + String(i).padStart(2, "0") + ".svg",
    );
  for (const file of await readdir(resolve(root, "public/library/fonts"), {
    withFileTypes: true,
  }).catch(() => []))
    if (file.isFile()) paths.add("/library/fonts/" + file.name);
  for (const path of [...paths])
    if (path.endsWith(".css")) {
      const css = await readFile(resolve(root, "public", "." + path), "utf8");
      for (const match of css.matchAll(/url\(['"]?([^)'"\s]+)['"]?\)/g)) {
        const next = new URL(match[1], "http://local" + path).pathname;
        if (assetPath(next)) paths.add(next);
      }
    }
  const licenses = [];
  for (const path of paths) {
    try {
      files[path.slice(1)] = new Uint8Array(
        await readFile(resolve(root, "public", "." + path)),
      );
      const a = db
        .prepare(
          "SELECT name,license,source,author,sha256 FROM assets WHERE path=?",
        )
        .get(path);
      if (a) licenses.push(a);
    } catch {
      throw new Error("素材檔案遺失：" + path);
    }
  }
  for (const page of project.pages) {
    const group = page.translationOf || page.id;
    const alternatives = project.pages
      .filter(
        (p) => !p.accessDenied && (p.id === group || p.translationOf === group),
      )
      .map(
        (p) =>
          `<link rel="alternate" hreflang="${esc(p.locale || project.settings.locale)}" href="${esc(project.settings.siteUrl.replace(/\/$/, "") + "/" + p.slug)}">`,
      )
      .join("");
    const body = `<!doctype html><html lang="${esc(page.locale || project.settings.locale)}"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(page.seo.title)}</title><meta name="description" content="${esc(page.seo.description)}"><meta name="robots" content="${page.seo.noindex ? "noindex,nofollow" : "index,follow"}"><link rel="canonical" href="${esc(project.settings.siteUrl.replace(/\/$/, "") + "/" + page.slug)}"><meta property="og:title" content="${esc(page.seo.title)}"><meta property="og:description" content="${esc(page.seo.description)}"><link rel="stylesheet" href="./site.css"></head><body><div id="root"></div><script>window.__ORBITA__={project:${data},pageId:${JSON.stringify(page.id)},exported:true};</script><script src="./site.js"></script></body></html>`;
    files[(page.slug || "index") + ".html"] = strToU8(
      body.replace("</head>", alternatives + "</head>"),
    );
  }
  for (const key of Object.keys(files))
    if (key.endsWith(".html"))
      files[key] = strToU8(
        new TextDecoder()
          .decode(files[key])
          .replace(
            '<link rel="stylesheet" href="./site.css">',
            '<link rel="stylesheet" href="./library/fonts/inter.css"><link rel="stylesheet" href="./library/fonts/noto-sans-tc.css"><link rel="stylesheet" href="./site.css">',
          ),
      );
  files["project.json"] = strToU8(JSON.stringify(project, null, 2));
  files["licenses.json"] = strToU8(JSON.stringify(licenses, null, 2));
  const licensesDir = resolve(root, "public/library/licenses");
  for (const name of await readdir(licensesDir).catch(() => []))
    files["licenses/" + name] = new Uint8Array(
      await readFile(resolve(licensesDir, name)),
    );
  files["robots.txt"] = strToU8(
    "User-agent: *\nAllow: /\nSitemap: " +
      project.settings.siteUrl.replace(/\/$/, "") +
      "/sitemap.xml\n",
  );
  files["sitemap.xml"] = strToU8(
    '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
      project.pages
        .filter((p) => !p.seo.noindex && !p.accessDenied)
        .map(
          (p) =>
            "<url><loc>" +
            esc(project.settings.siteUrl.replace(/\/$/, "") + "/" + p.slug) +
            "</loc></url>",
        )
        .join("") +
      "</urlset>",
  );
  files["README.txt"] = strToU8(
    project.name+" 網站輸出\n\n以靜態網站伺服器在網站根目錄提供此資料夾。所有頁面與使用素材均已打包，無 CDN 依賴。\n此為本機設計稿，請先覆核示範內容、規格、圖片及政策。此靜態版本的聯絡表單尚未設定接收服務，不會對外寄送。\n如需收件，請另設定受控伺服器端服務；金流、網域與正式母系統 SSO 未包含在套件。\n參閱 licenses/ 與 licenses.json，保留素材授權。\n",
  );
  files["_redirects"] = strToU8(
    (project.settings.redirects || [])
      .map(
        (row) =>
          "/" +
          row.from +
          " /" +
          (row.to.slice(1) || "index") +
          ".html " +
          row.status,
      )
      .join("\n"),
  );
  for (const row of project.settings.redirects || []) {
    if (project.pages.some((p) => p.slug === row.from)) continue;
    const target = "./" + (row.to.slice(1) || "index") + ".html";
    files[row.from + ".html"] = strToU8(
      `<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=${esc(target)}"><meta name="robots" content="noindex"><title>頁面已移動</title></head><body><a href="${esc(target)}">前往新頁面</a></body></html>`,
    );
  }
  return zipSync(files, { level: 6 });
}
