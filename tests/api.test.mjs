import test from "node:test";
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { createApp } from "../server/app.mjs";
import { openDatabase, seedDatabase, getProject } from "../server/db.mjs";
import { clone } from "../src/shared/core.mjs";
import { unzipSync, strFromU8 } from "fflate";
import { request as httpRequest } from "node:http";
test("隔離 HTTP 流程：授權、跨來源、CAS、表單、不可變發布與輸出", async (t) => {
  const db = openDatabase(":memory:");
  seedDatabase(db);
  const root = resolve("."),
    app = createApp({ db, root });
  const server = app.listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  const base = "http://127.0.0.1:" + server.address().port;
  let token = "";
  const request = (path, method = "GET", body, extra = {}) =>
    fetch(base + "/api" + path, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { "X-Studio-Token": token } : {}),
        ...(method !== "GET" ? { Origin: base } : {}),
        ...extra,
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  try {
    await t.test("未登入不得讀取管理草稿，Host 與來源限制有效", async () => {
      assert.equal((await request("/project/orbita")).status, 401);
      const status = await new Promise((done, reject) => {
        const req = httpRequest(
          base + "/api/health",
          { headers: { Host: "external.example" } },
          (res) => {
            res.resume();
            done(res.statusCode);
          },
        );
        req.on("error", reject);
        req.end();
      });
      assert.equal(status, 403);
      token = (await (await request("/session")).json()).token;
      assert.equal((await request("/project/orbita")).status, 200);
      const p = getProject(db).project;
      assert.equal(
        (
          await request(
            "/project/orbita",
            "PUT",
            { project: p, expectedRevision: 1 },
            { Origin: "https://external.example" },
          )
        ).status,
        403,
      );
    });
    await t.test("過期寫入回傳 409，還原建立新版本", async () => {
      const p = clone(getProject(db).project);
      p.brand = "ORBITA TEST";
      const saved = await (
        await request("/project/orbita", "PUT", {
          project: p,
          expectedRevision: 1,
        })
      ).json();
      assert.equal(saved.revision, 2);
      assert.equal(
        (
          await request("/project/orbita", "PUT", {
            project: p,
            expectedRevision: 1,
          })
        ).status,
        409,
      );
      const restored = await (
        await request("/project/orbita/restore", "POST", {
          revision: 1,
          expectedRevision: 2,
        })
      ).json();
      assert.equal(restored.revision, 3);
      assert.equal(restored.project.brand, "ORBITA");
    });
    await t.test("表單真實儲存，封存可逆，惡意輸入不寫入", async () => {
      const valid = {
        name: "驗收訪客",
        email: "test@example.test",
        company: "測試公司",
        message: "隔離 API 表單驗證",
        page: "contact",
      };
      assert.equal((await request("/forms/orbita", "POST", valid)).status, 200);
      assert.equal(
        (await request("/forms/orbita", "POST", { ...valid, email: "invalid" }))
          .status,
        400,
      );
      const rows = await (await request("/project/orbita/submissions")).json();
      assert.equal(rows.length, 1);
      assert.equal(rows[0].message, valid.message);
      await request("/submissions/" + rows[0].id + "/archive", "POST", {
        archived: true,
      });
      assert.equal(
        db.prepare("SELECT archived FROM submissions").get().archived,
        1,
      );
      await request("/submissions/" + rows[0].id + "/archive", "POST", {
        archived: false,
      });
      assert.equal(
        db.prepare("SELECT archived FROM submissions").get().archived,
        0,
      );
    });
    await t.test("SVG 惡意上傳被拒絕，版本與其他資料保持", async () => {
      const payload = {
        name: "bad.svg",
        license: "自有素材",
        data:
          "data:image/svg+xml;base64," +
          Buffer.from(
            '<svg xmlns="http://www.w3.org/2000/svg" onload="bad()"/>',
          ).toString("base64"),
      };
      assert.equal((await request("/upload", "POST", payload)).status, 400);
      assert.equal(db.prepare("SELECT count(*) AS n FROM assets").get().n, 0);
      assert.equal(getProject(db).revision, 3);
    });
    await t.test("發布快照不受後續草稿修改影響", async () => {
      const pub = await (
        await request("/project/orbita/publish", "POST", {
          expectedRevision: 3,
        })
      ).json();
      assert.ok(pub.url.startsWith("/published/"));
      const p = clone(getProject(db).project);
      p.brand = "CHANGED";
      await request("/project/orbita", "PUT", {
        project: p,
        expectedRevision: 3,
      });
      const published = await (await request("/published/" + pub.id)).json();
      assert.equal(published.project.brand, "ORBITA");
      assert.equal(getProject(db).project.brand, "CHANGED");
    });
    await t.test(
      "ZIP 包含各頁、共用程式、預設 HDRI、影格、離線字型與授權；文字安全轉義",
      async () => {
        const p = clone(getProject(db).project);
        p.brand = "</script><img src=x>";
        await request("/project/orbita", "PUT", {
          project: p,
          expectedRevision: 4,
        });
        const r = await request("/project/orbita/export");
        assert.equal(r.status, 200);
        const files = unzipSync(new Uint8Array(await r.arrayBuffer()));
        for (const file of [
          "index.html",
          "equipment.html",
          "contact.html",
          "showcase.html",
          "site.js",
          "site.css",
          "project.json",
          "sitemap.xml",
          "robots.txt",
          "licenses/lucide.txt",
          "licenses/tabler.txt",
          "library/hdri/studio_small_03.hdr",
          "library/original/frames/product-35.svg",
          "library/fonts/inter.css",
        ])
          assert.ok(files[file], file);
        const html = strFromU8(files["index.html"]);
        assert.ok(!html.includes('"brand":"</script>'));
        assert.ok(html.includes("\\u003c/script>"));
        assert.ok(strFromU8(files["site.css"]).length < 100000);
        assert.ok(strFromU8(files["README.txt"]).includes("未設定接收服務"));
      },
    );
  } finally {
    await new Promise((r) => server.close(r));
    db.close();
  }
});
