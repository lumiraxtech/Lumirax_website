import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import { createServer } from "vite";
import { openDatabase, seedDatabase } from "./db.mjs";
import { createApp } from "./app.mjs";
const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
if (process.env.STUDIO_MODE && process.env.STUDIO_MODE !== "development")
  throw new Error(
    "正式母系統 bridge 尚未接入；正式模式拒絕啟動，不能退回本機開發身分。",
  );
const port = Number(process.env.STUDIO_PORT || 5198);
const dataDirectory = resolve(
  root,
  process.env.STUDIO_DATA_DIR || ".studio-data",
);
if (
  !dataDirectory.startsWith(root + "\\") &&
  !dataDirectory.startsWith(root + "/")
)
  throw new Error("開發資料目錄必須位於本專案內");
const db = openDatabase(resolve(dataDirectory, "studio.sqlite"));
seedDatabase(db);
const app = createApp({ db, root, port, dataDirectory });
if (process.argv.includes("--built")) {
  const buildFolder =
    process.env.STUDIO_CANDIDATE === "1"
      ? "dist/candidate/editor"
      : "dist/editor";
  app.use(express.static(resolve(root, buildFolder)));
  app.get(/.*/, (_, res) =>
    res.sendFile(resolve(root, buildFolder, "index.html")),
  );
} else {
  const vite = await createServer({
    root,
    server: { middlewareMode: true, hmr: { port: 5199, host: "127.0.0.1" } },
    appType: "spa",
  });
  app.use(vite.middlewares);
}
const server = app.listen(port, "127.0.0.1", () =>
  console.log(
    `官網管理本機工作區 http://127.0.0.1:${port}（獨立開發資料，母系統入口保持準備中）`,
  ),
);
process.on("SIGINT", () =>
  server.close(() => {
    db.close();
    process.exit(0);
  }),
);
