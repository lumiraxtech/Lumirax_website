import test from "node:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { createApp } from "../server/app.mjs";
import {
  openDatabase,
  seedDatabase,
  getProject,
  saveProject,
} from "../server/db.mjs";
import { expandDemo } from "../src/shared/expansion-seed.mjs";
import { clone } from "../src/shared/core.mjs";
import { parseCsv, exportCsv } from "../src/shared/importers.mjs";
import { importWordPress } from "../server/wordpress.mjs";
import { validateGlb } from "../server/security.mjs";
import { formFields, formValues } from "../src/shared/forms.mjs";
import { exportSite } from "../server/export.mjs";
import { unzipSync, strFromU8 } from "fflate";
import {
  instance,
  detachComponent,
  responsiveStyle,
} from "../src/shared/design.mjs";
const wxr =
  '<?xml version="1.0"?><rss xmlns:wp="http://wordpress.org/export/1.2/" xmlns:content="http://purl.org/rss/1.0/modules/content/"><channel><item><title>測試消息</title><wp:post_type>post</wp:post_type><wp:post_name>local-news</wp:post_name><content:encoded><![CDATA[<p>正文</p><script>alert(1)</script><img src="https://example.test/private.jpg">]]></content:encoded></item></channel></rss>';
test("CSV 正確處理引號換行、避免公式執行、追加時重配代碼", () => {
  const result = parseCsv('id,title,body\r\nold,"測試,標題","第一行\n第二行"');
  assert.notEqual(result.items[0].id, "old");
  assert.equal(result.items[0].body, "第一行\n第二行");
  assert.equal(result.items[0].title, "測試,標題");
  assert.match(
    exportCsv({
      fields: ["title"],
      items: [{ id: "a", title: "=HYPERLINK(1)" }],
    }),
    /'=HYPERLINK/,
  );
  assert.throws(() => parseCsv("title,title\na,b"), /唯一/);
  assert.throws(() => parseCsv("title,body\na"), /數量/);
});
test("WXR 只讀文章內容，不執行腳本、不匯入外部素材、不接受 XML 實體", () => {
  const data = importWordPress(wxr);
  assert.equal(data.items[0].title, "測試消息");
  assert.equal(data.items[0].body, "正文");
  assert.throws(
    () =>
      importWordPress('<!DOCTYPE rss [<!ENTITY x SYSTEM "file:///x">]>' + wxr),
    /實體/,
  );
});
test("刪除主元件會保留實例樣式與獨立內容，窄斷點優先", () => {
  const p = expandDemo(getSeed()).project,
    c = p.components[0],
    n = instance(c);
  n.props.variant = "teal";
  p.pages[0].nodes.push(n);
  detachComponent(p, c.id);
  assert.ok(!p.components.some((x) => x.id === c.id));
  assert.notEqual(p.pages[0].nodes.at(-1).type, "component");
  assert.equal(p.pages[0].nodes.at(-1).style.background, "#19645d");
  assert.equal(
    responsiveStyle(
      {
        style: { color: "black" },
        responsive: {
          laptop: { color: "blue" },
          tablet: { color: "green" },
          mobile: { color: "red" },
        },
      },
      p,
      390,
    ).color,
    "red",
  );
});
test("自訂表單拒絕未知類型、重複欄位及非法選項與數字", () => {
  const fields = [
    {
      name: "field_type",
      label: "類型",
      type: "select",
      required: true,
      options: ["設備", "軟體"],
    },
    { name: "field_number", label: "數量", type: "number" },
  ];
  assert.equal(
    formValues(fields, { field_type: "設備", field_number: "5" }).field_number
      .value,
    "5",
  );
  assert.throws(() => formValues(fields, { field_type: "其他" }), /選項/);
  assert.throws(
    () => formValues(fields, { field_type: "設備", field_number: "abc" }),
    /數值/,
  );
  assert.throws(() => formFields([...fields, fields[0]]), /唯一/);
  assert.throws(
    () => formFields([{ name: "field_file", label: "檔案", type: "file" }]),
    /支援/,
  );
});
function getSeed() {
  const db = openDatabase(":memory:");
  seedDatabase(db);
  const p = getProject(db).project;
  db.close();
  return p;
}
test("GLB 檔頭、長度、外部資源與壓縮擴充驗證", async () => {
  const bytes = await readFile("public/library/original/modular-station.glb");
  assert.ok(validateGlb(bytes).meshes > 0);
  const wrong = Buffer.from(bytes);
  wrong.writeUInt32LE(2, 8);
  assert.throws(() => validateGlb(wrong), /檔頭或長度/);
  const payload = (json) => {
    let data = Buffer.from(JSON.stringify(json));
    data = Buffer.concat([data, Buffer.alloc((4 - (data.length % 4)) % 4, 32)]);
    const out = Buffer.alloc(20 + data.length);
    out.writeUInt32LE(0x46546c67, 0);
    out.writeUInt32LE(2, 4);
    out.writeUInt32LE(out.length, 8);
    out.writeUInt32LE(data.length, 12);
    out.writeUInt32LE(0x4e4f534a, 16);
    data.copy(out, 20);
    return out;
  };
  assert.throws(
    () =>
      validateGlb(
        payload({
          meshes: [{}],
          buffers: [{ uri: "https://example.test/model.bin" }],
        }),
      ),
    /外部/,
  );
  assert.throws(
    () =>
      validateGlb(
        payload({
          meshes: [{}],
          extensionsRequired: ["KHR_draco_mesh_compression"],
        }),
      ),
    /未壓縮/,
  );
});

test("擴充 HTTP 隔離流程：偏好、跨視窗、訪客、預約、寄送與匯入", async (t) => {
  await mkdir("qa", { recursive: true });
  const root = resolve(await mkdtemp("qa/http-expansion-"));
  const db = openDatabase(":memory:");
  seedDatabase(db);
  const current = getProject(db);
  saveProject(
    db,
    expandDemo(current.project).project,
    current.revision,
    "隔離擴充",
  );
  const app = createApp({ db, root }),
    server = app.listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  const base = "http://127.0.0.1:" + server.address().port;
  const token = (await (await fetch(base + "/api/session")).json()).token;
  const request = (path, method = "GET", body, extra = {}) =>
    fetch(base + path, {
      method,
      headers: {
        "Content-Type": "application/json",
        "X-Studio-Token": token,
        ...(method !== "GET" ? { Origin: base } : {}),
        ...extra,
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
  try {
    await t.test("共用外觀偏好保存及重新讀取，不改網站內容", async () => {
      const before = JSON.stringify(getProject(db));
      const r = await request("/api/preferences", "PUT", {
        theme: "dark",
        fontSize: "large",
        readingZoom: 1.25,
      });
      assert.equal(r.status, 200);
      assert.deepEqual(await (await request("/api/preferences")).json(), {
        theme: "dark",
        fontSize: "large",
        readingZoom: 1.25,
      });
      assert.equal(JSON.stringify(getProject(db)), before);
    });
    await t.test(
      "SSE 收到版本及焦點通知，舊基準的不同欄位合併，同欄位拒絕覆蓋",
      async () => {
        const abort = new AbortController();
        const response = await fetch(base + "/api/collaboration/events", {
          headers: { "X-Studio-Token": token },
          signal: abort.signal,
        });
        const reader = response.body.getReader();
        const read = async () => {
          const part = await Promise.race([
            reader.read(),
            new Promise((_, reject) =>
              setTimeout(() => reject(new Error("SSE timeout")), 2000),
            ),
          ]);
          return new TextDecoder().decode(part.value);
        };
        try {
          assert.match(await read(), /ready/);
          const before = getProject(db),
            local = clone(before.project),
            remote = clone(before.project);
          remote.brand = "Remote";
          await request("/api/project/orbita", "PUT", {
            project: remote,
            expectedRevision: before.revision,
          });
          assert.match(await read(), /revision/);
          await request("/api/collaboration/presence", "POST", {
            actor: "隔離視窗",
            nodeId: "node",
          });
          assert.match(await read(), /presence/);
          local.tagline = "Local";
          const merged = await (
            await request("/api/project/orbita/merge", "POST", {
              project: local,
              baseRevision: before.revision,
            })
          ).json();
          assert.equal(merged.project.brand, "Remote");
          assert.equal(merged.project.tagline, "Local");
          local.brand = "Conflicting";
          assert.equal(
            (
              await request("/api/project/orbita/merge", "POST", {
                project: local,
                baseRevision: before.revision,
              })
            ).status,
            409,
          );
        } finally {
          abort.abort();
          await reader.cancel().catch(() => {});
        }
      },
    );
    await t.test("留言、分支與擴充狀態可讀寫，套用分支建立新版本", async () => {
      assert.equal(
        (
          await request("/api/comments", "POST", {
            body: "調整主標題",
            pageId: getProject(db).project.pages[0].id,
            actor: "驗收",
          })
        ).status,
        200,
      );
      const comments = await (await request("/api/comments")).json();
      assert.equal(comments.length, 1);
      await request("/api/comments/" + comments[0].id + "/resolve", "POST", {
        resolved: true,
      });
      assert.equal(
        (await (await request("/api/comments")).json())[0].resolved,
        1,
      );
      const before = getProject(db);
      assert.equal(
        (
          await request("/api/branches", "POST", {
            name: "隔離分支",
            expectedRevision: before.revision,
          })
        ).status,
        200,
      );
      const branch = (await (await request("/api/branches")).json())[0];
      const applied = await request(
        "/api/branches/" + branch.id + "/apply",
        "POST",
        { expectedRevision: getProject(db).revision },
      );
      assert.equal(applied.status, 200);
      assert.ok(getProject(db).revision > before.revision);
      const block = {
        id: "test-text-extension",
        name: "原創文字擴充",
        license: "MIT",
        permissions: [],
        blocks: [
          {
            id: "extension-node",
            name: "文字",
            type: "text",
            props: { text: "本機擴充" },
            style: {},
            children: [],
          },
        ],
      };
      assert.equal(
        (await request("/api/extensions", "POST", block)).status,
        200,
      );
      assert.ok((await (await request("/api/extensions")).json()).length === 1);
      assert.equal(
        (
          await request("/api/extensions", "POST", {
            ...block,
            id: "bad-extension",
            permissions: ["filesystem"],
          })
        ).status,
        400,
      );
    });
    await t.test(
      "訪客 cookie 只開放已授權內容；管理資料需工作台授權，登出撤銷",
      async () => {
        const anonymous = await (await request("/api/site/orbita")).json();
        assert.ok(
          !JSON.stringify(anonymous).includes("ORBITA-MEMBER-RESOURCE-2026"),
        );
        const body = {
          name: "隔離訪客",
          email: "http-member@example.test",
          password: "Local-Only-Password",
        };
        assert.equal(
          (
            await request("/api/visitors/register", "POST", body, {
              Origin: "https://foreign.test",
            })
          ).status,
          403,
        );
        assert.equal(
          (await request("/api/visitors/register", "POST", body)).status,
          200,
        );
        const login = await request("/api/visitors/login", "POST", body);
        assert.equal(login.status, 200);
        const cookie = login.headers.get("set-cookie").split(";")[0];
        assert.match(
          login.headers.get("set-cookie"),
          /HttpOnly; SameSite=Strict/,
        );
        const memberSite = await (
          await request("/api/site/orbita", "GET", undefined, {
            Cookie: cookie,
          })
        ).json();
        assert.ok(
          JSON.stringify(memberSite).includes("ORBITA-MEMBER-RESOURCE-2026"),
        );
        assert.ok(
          !JSON.stringify(memberSite).includes("ORBITA-PRO-RESOURCE-2026"),
        );
        assert.equal(
          (
            await request("/api/business", "GET", undefined, {
              "X-Studio-Token": "",
            })
          ).status,
          401,
        );
        await request("/api/visitors/logout", "POST", {}, { Cookie: cookie });
        assert.equal(
          (
            await (
              await request("/api/visitors/session", "GET", undefined, {
                Cookie: cookie,
              })
            ).json()
          ).member,
          null,
        );
      },
    );
    await t.test(
      "預約回條及行事曆、確認訂閱、本機 EML 與活動寄送",
      async () => {
        const slot = (await (await request("/api/booking/slots")).json())[0];
        const booking = await (
          await request("/api/booking/reserve", "POST", {
            slotId: slot.id,
            name: "隔離預約",
            email: "book@example.test",
            idempotencyKey: crypto.randomUUID(),
          })
        ).json();
        assert.ok(booking.reference);
        const ics = await (
          await request("/api/booking/" + booking.id + "/calendar")
        ).text();
        assert.match(ics, /BEGIN:VEVENT/);
        assert.ok(!ics.includes("book@example.test"));
        await request("/api/visitors/newsletter", "POST", {
          email: "newsletter@example.test",
          consent: true,
        });
        let business = await (await request("/api/business")).json();
        const letter = business.outbox[0];
        const confirm = letter.body.split("確認連結：")[1];
        assert.equal((await request(confirm)).status, 200);
        assert.equal(
          (
            await (
              await request("/api/campaigns", "POST", {
                subject: "消息",
                body: "沙盒測試",
              })
            ).json()
          ).queued,
          1,
        );
        const eml = await request("/api/outbox/" + letter.id + ".eml");
        assert.match(await eml.text(), /MIME-Version: 1.0/);
        assert.equal(
          eml.headers.get("content-type").split(";")[0],
          "message/rfc822",
        );
      },
    );
    await t.test(
      "GLB 真實上傳與 WXR 匯入，服務只保存選項且拒絕憑證",
      async () => {
        const bytes = await readFile(
          "public/library/original/modular-station.glb",
        );
        const uploaded = await request("/api/upload", "POST", {
          name: "測試模型.glb",
          data: "data:model/gltf-binary;base64," + bytes.toString("base64"),
          license: "CC0",
          author: "原創驗收",
          source: "隔離測試",
        });
        assert.equal(uploaded.status, 200);
        const asset = await uploaded.json();
        assert.equal(asset.type, "model");
        assert.deepEqual(
          await readFile(resolve(root, "public", "." + asset.path)),
          bytes,
        );
        assert.equal(
          (await request("/api/import/wordpress", "POST", { xml: wxr })).status,
          200,
        );
        assert.equal(
          (
            await request("/api/business/services/default", "PUT", {
              paymentProvider: "sandbox",
              mailProvider: "outbox",
              domain: "example.test",
            })
          ).status,
          200,
        );
        assert.equal(
          (
            await request("/api/business/services/default", "PUT", {
              secret: "not-allowed",
            })
          ).status,
          400,
        );
        assert.equal(
          (
            await request("/api/business/slots/invalid", "PUT", {
              start: "2026-12-18",
              end: "invalid",
              capacity: 1,
            })
          ).status,
          400,
        );
      },
    );
    await t.test(
      "自訂表單由伺服器驗證，收件保留額外欄位與既有資料",
      async () => {
        const project = getProject(db).project,
          lab = project.pages.find((p) => p.slug === "showcase");
        const form = lab.nodes.find((n) => n.type === "form");
        assert.ok(form);
        const data = {
          name: "表單驗收",
          email: "form@example.test",
          company: "虛構公司",
          message: "隔離資料",
          page: "showcase",
          formId: form.id,
        };
        assert.equal(
          (await request("/api/forms/orbita", "POST", data)).status,
          400,
        );
        assert.equal(
          db.prepare("SELECT count(*) n FROM submissions").get().n,
          0,
        );
        assert.equal(
          (
            await request("/api/forms/orbita", "POST", {
              ...data,
              field_interest: "設備整合",
              field_quantity: "3",
              field_updates: "on",
            })
          ).status,
          200,
        );
        const rows = await (
          await request("/api/project/orbita/submissions")
        ).json();
        assert.equal(rows[0].extra.field_quantity.value, "3");
        assert.equal(rows[0].extra.field_updates.value, true);
        assert.equal(rows[0].message, "隔離資料");
      },
    );
    await t.test("靜態套件移除會員資料，包含語系、重新導向與模型", async () => {
      const files = unzipSync(
          await exportSite(getProject(db).project, resolve("."), db),
        ),
        json = strFromU8(files["project.json"]);
      assert.ok(!json.includes("ORBITA-MEMBER-RESOURCE-2026"));
      assert.ok(!json.includes("ORBITA-PRO-RESOURCE-2026"));
      assert.ok(!strFromU8(files["sitemap.xml"]).includes("member-resources"));
      assert.ok(strFromU8(files["index.html"]).includes('hreflang="en"'));
      assert.match(
        strFromU8(files["_redirects"]),
        /\/products-old \/equipment.html 301/,
      );
      assert.ok(files["library/original/modular-station.glb"]);
    });
    await t.test("重新導向與站內搜尋不洩漏受保護內容", async () => {
      const redirect = await fetch(base + "/preview/orbita/products-old", {
        redirect: "manual",
      });
      assert.equal(redirect.status, 301);
      assert.equal(
        redirect.headers.get("location"),
        "/preview/orbita/equipment",
      );
      const result = await (
        await request("/api/site/orbita/search?q=ORBITA-MEMBER-RESOURCE")
      ).json();
      assert.deepEqual(result, []);
    });
  } finally {
    server.closeAllConnections();
    await new Promise((r) => server.close(r));
    db.close();
  }
});
