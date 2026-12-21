import express from "express";
import { resolve } from "node:path";
const app = express();
app.use(
  express.static(resolve("exports/site-preview"), { fallthrough: false }),
);
app.listen(5197, "127.0.0.1", () =>
  console.log("匯出網站獨立驗證 http://127.0.0.1:5197"),
);
