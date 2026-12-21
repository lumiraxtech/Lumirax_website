import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { createHash } from "node:crypto";
import { openDatabase, putAsset } from "../server/db.mjs";
const db = openDatabase(),
  folder = resolve("public/library/hdri");
await mkdir(folder, { recursive: true });
const results = [];
for (const id of [
  "studio_small_03",
  "studio_small_09",
  "studio_small_08",
  "studio_small_01",
  "studio_small_02",
  "studio_small_04",
  "studio_small_05",
  "studio_small_06",
]) {
  try {
    const response = await fetch("https://api.polyhaven.com/files/" + id, {
      headers: {
        "User-Agent":
          "ORBITA-WebsiteStudio/0.1 (local licensed asset research)",
      },
      signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) throw new Error("metadata " + response.status);
    const metadata = await response.json();
    const file = metadata.hdri?.["1k"]?.hdr;
    if (!file?.url || !/^https:\/\/dl\.polyhaven\.org\//.test(file.url))
      throw new Error("找不到官方 HDRI");
    const assetResponse = await fetch(file.url, {
      signal: AbortSignal.timeout(45000),
    });
    if (!assetResponse.ok) throw new Error("download " + assetResponse.status);
    const bytes = Buffer.from(await assetResponse.arrayBuffer());
    if (bytes.length > 12_000_000) throw new Error("檔案超出限制");
    await writeFile(resolve(folder, id + ".hdr"), bytes);
    putAsset(db, {
      id: "polyhaven-" + id,
      name: id.replaceAll("_", " "),
      type: "hdri",
      category: "攝影棚光源",
      tags: "光源 環境 HDRI 工作室",
      path: "/library/hdri/" + id + ".hdr",
      license: "CC0",
      source: "https://polyhaven.com/a/" + id,
      author: "Poly Haven",
      sha256: createHash("sha256").update(bytes).digest("hex"),
      meta: {
        width: 1024,
        credit: "Powered by Poly Haven",
        originalUrl: file.url,
        bytes: bytes.length,
      },
    });
    results.push({ id, ok: true, bytes: bytes.length });
  } catch (e) {
    results.push({ id, ok: false, error: e.message });
  }
}
await mkdir(resolve("maintenance/records/20261216_素材匯入"), {
  recursive: true,
});
await writeFile(
  resolve("maintenance/records/20261216_素材匯入/polyhaven.json"),
  JSON.stringify(
    {
      source: "https://polyhaven.com/our-api",
      license: "https://polyhaven.com/license",
      credit: "Powered by Poly Haven",
      results,
    },
    null,
    2,
  ),
);
console.log(JSON.stringify(results, null, 2));
db.close();
