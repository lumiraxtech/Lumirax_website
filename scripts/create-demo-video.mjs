import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import sharp from "sharp";
import ffmpeg from "ffmpeg-static";
import {
  openDatabase,
  putAsset,
  getProject,
  saveProject,
} from "../server/db.mjs";
import { node } from "../src/shared/seed.mjs";
const folder = resolve("qa/video-source"),
  target = resolve("public/library/original/product-exploration.mp4");
await mkdir(folder, { recursive: true });
for (let i = 0; i < 36; i++)
  await sharp(
    await readFile(
      resolve(
        "public/library/original/frames/product-" +
          String(i).padStart(2, "0") +
          ".svg",
      ),
    ),
  )
    .resize(1000, 660)
    .png()
    .toFile(resolve(folder, "frame-" + String(i).padStart(2, "0") + ".png"));
await new Promise((done, reject) => {
  const proc = spawn(
    ffmpeg,
    [
      "-y",
      "-framerate",
      "6",
      "-i",
      resolve(folder, "frame-%02d.png"),
      "-vf",
      "fps=30",
      "-c:v",
      "libx264",
      "-preset",
      "medium",
      "-crf",
      "19",
      "-pix_fmt",
      "yuv420p",
      "-movflags",
      "+faststart",
      "-g",
      "1",
      target,
    ],
    { windowsHide: true, stdio: ["ignore", "ignore", "pipe"] },
  );
  let error = "";
  proc.stderr.on("data", (d) => (error += d.toString()));
  proc.on("error", reject);
  proc.on("close", (code) =>
    code === 0 ? done() : reject(new Error(error.slice(-2000))),
  );
});
const bytes = await readFile(target),
  db = openDatabase();
putAsset(db, {
  id: "original-demo-video",
  name: "產品結構探索 · 原創影片",
  type: "video",
  category: "原創動態",
  tags: "產品 分解 影片 滾動 同步",
  path: "/library/original/product-exploration.mp4",
  license: "CC0",
  source: "本專案原創幾何影格編製",
  author: "ORBITA demonstration studio",
  sha256: createHash("sha256").update(bytes).digest("hex"),
  meta: { duration: 6, width: 1000, height: 660, allKeyframes: true },
});
const current = getProject(db),
  p = current.project,
  showcase = p.pages.find((p) => p.slug === "showcase");
if (showcase && !showcase.nodes.some((n) => n.name === "更多媒體效果")) {
  showcase.nodes.splice(
    showcase.nodes.length - 1,
    0,
    node("section", "更多媒體效果", {}, { padding: "80px 6%" }, [
      node(
        "heading",
        "原創素材展示",
        { text: "從素材，到完整敘事。", level: 2 },
        { fontSize: 48 },
      ),
      node(
        "text",
        "媒體說明",
        {
          text: "可重用的原創背景、逐格產品影片與軟體內容集合，都可以加入自己的頁面。",
        },
        { fontSize: 16 },
      ),
      node(
        "grid",
        "背景圖案",
        {},
        { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24 },
        [
          node(
            "image",
            "原創同心軌道",
            {
              src: "/library/original/orbit-grid.svg",
              alt: "深綠色同心軌道原創圖案",
            },
            { borderRadius: 16 },
          ),
          node(
            "image",
            "原創流動曲線",
            {
              src: "/library/original/pattern-24.svg",
              alt: "原創波形幾何圖案",
            },
            { borderRadius: 16 },
          ),
        ],
      ),
      node("video", "原創產品影片", {
        src: "/library/original/product-exploration.mp4",
        poster: "/library/original/frames/product-18.svg",
        controls: true,
        autoplay: false,
        scrollScrub: false,
        height: 500,
      }),
      node("collection", "軟體內容集合", {
        collection: "software",
        limit: 6,
        layout: "cards",
        sort: "original",
      }),
    ]),
  );
  saveProject(db, p, current.revision, "補齊原創影片、圖片與軟體集合示範");
}
console.log(
  JSON.stringify({
    video: target,
    bytes: bytes.length,
    revision: getProject(db).revision,
  }),
);
db.close();
