import { readFile, writeFile, mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { createHash } from "node:crypto";
import { openDatabase } from "../server/db.mjs";
const db = openDatabase(),
  rows = db
    .prepare("SELECT id,path,sha256,license,source FROM assets WHERE path<>''")
    .all(),
  errors = [];
for (const a of rows) {
  try {
    const bytes = await readFile(resolve("public", "." + a.path));
    if (createHash("sha256").update(bytes).digest("hex") !== a.sha256)
      errors.push(a.id + " 雜湊不符");
    if (!a.license || !a.source) errors.push(a.id + " 缺少來源");
  } catch {
    errors.push(a.id + " 檔案遺失");
  }
}
const result = {
  checked: rows.length,
  errors,
  total: db.prepare("SELECT count(*) AS n FROM assets").get().n,
  groups: db
    .prepare("SELECT type,count(*) AS count FROM assets GROUP BY type")
    .all(),
};
await mkdir("maintenance/records/20261216_功能驗證", { recursive: true });
await writeFile(
  "maintenance/records/20261216_功能驗證/素材完整性.json",
  JSON.stringify(result, null, 2),
);
console.log(JSON.stringify(result, null, 2));
db.close();
if (errors.length) process.exitCode = 1;
