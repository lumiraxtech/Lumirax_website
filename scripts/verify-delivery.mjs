import { writeFile, mkdir } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { createHash } from "node:crypto";
import { unzipSync } from "fflate";
import { openDatabase, getProject } from "../server/db.mjs";
import { exportSite } from "../server/export.mjs";
import { validateProject, auditProject } from "../src/shared/core.mjs";
const root = resolve("."),
  db = openDatabase(),
  current = getProject(db),
  errors = validateProject(current.project);
if (errors.length) throw new Error(errors.join("；"));
const zip = await exportSite(current.project, root, db);
await mkdir(resolve("exports"), { recursive: true });
await writeFile(resolve("exports/ORBITA官方網站.zip"), zip);
const files = unzipSync(zip),
  folder = resolve("exports/site-preview");
for (const [name, bytes] of Object.entries(files)) {
  const target = resolve(folder, name);
  if (!target.startsWith(folder + "\\") && !target.startsWith(folder + "/"))
    throw new Error("不安全的輸出路徑");
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, bytes);
}
const checks = [];
const session = await fetch("http://127.0.0.1:5198/api/session").then((r) =>
  r.json(),
);
for (const pg of current.project.pages) {
  const r = await fetch("http://127.0.0.1:5198/preview/orbita/" + pg.slug);
  checks.push({
    page: pg.name,
    slug: pg.slug,
    status: r.status,
    html: r.headers.get("content-type")?.includes("text/html"),
  });
}
const stats = await fetch("http://127.0.0.1:5198/api/assets/stats", {
  headers: { "X-Studio-Token": session.token },
}).then((r) => r.json());
const result = {
  checkedAt: new Date().toISOString(),
  moduleId: "website-management",
  mode: "development",
  formalReady: false,
  revision: current.revision,
  pages: checks,
  assets: stats,
  zip: {
    path: resolve("exports/ORBITA官方網站.zip"),
    bytes: zip.length,
    sha256: createHash("sha256").update(zip).digest("hex"),
    files: Object.keys(files).length,
  },
  qualitySuggestions: auditProject(current.project),
  note: "此為 HTTP 與輸出檔案檢查。瀏覽器視覺與互動驗證另外記錄，不能用 HTTP 200 當作畫面通過。",
};
await mkdir("maintenance/records/20261216_功能驗證", { recursive: true });
await writeFile(
  "maintenance/records/20261216_功能驗證/交付檢查.json",
  JSON.stringify(result, null, 2),
);
console.log(JSON.stringify(result, null, 2));
db.close();
if (checks.some((c) => c.status !== 200 || !c.html)) process.exitCode = 1;
