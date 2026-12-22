import test from "node:test";
import assert from "node:assert/strict";
import { readFile, mkdir, copyFile, mkdtemp } from "node:fs/promises";
import { resolve } from "node:path";
import { createHash } from "node:crypto";
import {
  openDatabase,
  seedDatabase,
  putAsset,
  getProject,
  queryAssets,
} from "../server/db.mjs";
import {
  migrateMaterialGroups,
  materialStats,
  trashMaterial,
  updateMaterial,
  getMaterial,
} from "../server/materials.mjs";
import {
  siteTemplates,
  applySiteTemplate,
} from "../src/shared/site-templates.mjs";
import { validateProject, walk } from "../src/shared/core.mjs";
import { productionPlan, mediaPlan } from "../src/shared/production.mjs";
import { createApp } from "../server/app.mjs";
import sharp from "sharp";
import { exportSite } from "../server/export.mjs";
import { unzipSync } from "fflate";
import { resolveNode, responsiveStyle } from "../src/shared/design.mjs";
test("編輯已套用整站後更新範本，CMS 網址回寫原始頁面且保存舊版本", async () => {
  const db = openDatabase(":memory:");
  seedDatabase(db);
  const source = siteTemplates()[0].project;
  source.collections.entries = {
    name: "作品",
    fields: ["title", "slug"],
    items: [{ id: "entry", title: "方案", slug: "discover" }],
  };
  source.pages[0].nodes.push({
    id: "collection-fixture",
    type: "collection",
    name: "作品清單",
    props: { collection: "entries" },
    style: {},
    children: [],
  });
  putAsset(db, {
    id: "fixture-template",
    name: "自訂範本",
    type: "template",
    category: "我的範本",
    tags: "測試",
    path: "",
    license: "自有素材",
    source: "測試",
    author: "測試",
    sha256: "test",
    meta: { project: source, pageCount: 4 },
  });
  const server = createApp({ db, root: resolve(".") }).listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  const base = "http://127.0.0.1:" + server.address().port,
    token = (await (await fetch(base + "/api/session")).json()).token;
  const call = async (path, method, body) => {
    const r = await fetch(base + "/api" + path, {
      method,
      headers: { "Content-Type": "application/json", "X-Studio-Token": token },
      body: JSON.stringify(body),
    });
    const data = await r.json();
    assert.equal(r.status, 200, JSON.stringify(data));
    return data;
  };
  try {
    const original = getProject(db),
      applied = applySiteTemplate(original.project, {
        ...source,
        materialId: "fixture-template",
      });
    applied.pages[0].nodes[0].name = "已編輯主視覺";
    const saved = await call("/project/orbita", "PUT", {
      project: applied.project,
      expectedRevision: original.revision,
    });
    const updated = await call(
      "/materials/fixture-template/update-template",
      "POST",
      { expectedRevision: saved.revision },
    );
    assert.equal(updated.meta.project.pages[0].nodes[0].name, "已編輯主視覺");
    const collectionNode = updated.meta.project.pages[0].nodes.find(
      (n) => n.type === "collection",
    );
    assert.equal(
      updated.meta.project.collections[collectionNode.props.collection].items[0]
        .slug,
      "discover",
    );
    assert.equal(
      db.prepare("SELECT count(*) n FROM material_asset_history").get().n,
      1,
    );
    assert.deepEqual(validateProject(updated.meta.project), []);
    assert.deepEqual(
      getProject(db).project.pages.slice(0, original.project.pages.length),
      original.project.pages,
    );
  } finally {
    await new Promise((r) => server.close(r));
    db.close();
  }
});
test("自訂整站範本重寫語系、CMS 網址、元件變體及有衝突的斷點", () => {
  const db = openDatabase(":memory:");
  seedDatabase(db);
  const base = getProject(db).project,
    source = siteTemplates()[0].project;
  source.settings.breakpoints = [
    { id: "conflicting", name: "自訂", width: 1100 },
  ];
  base.settings.breakpoints.push({
    id: "conflicting",
    name: "既有",
    width: 900,
  });
  source.collections.entries = {
    name: "內容",
    fields: ["title", "slug"],
    items: [{ id: "entry", title: "綁定內容", slug: "discover" }],
  };
  source.components = [
    {
      id: "fixture",
      name: "主元件",
      type: "heading",
      props: { text: "預設", level: 2 },
      style: {},
      children: [],
    },
  ];
  source.settings.componentVariants = {
    fixture: [
      {
        id: "highlight",
        name: "醒目",
        style: { color: "#00aa44" },
        props: { text: "醒目內容" },
      },
    ],
  };
  source.pages[0].binding = { collection: "entries", itemId: "entry" };
  source.pages[0].nodes.unshift(
    {
      id: "fixture-instance",
      type: "component",
      name: "實例",
      props: { componentId: "fixture", variant: "highlight" },
      style: {},
      responsive: { conflicting: { padding: 27 } },
      children: [],
    },
    {
      id: "bound-heading",
      type: "heading",
      name: "綁定標題",
      props: { text: "原始", level: 2 },
      bindings: { text: "title" },
      style: {},
      children: [],
    },
  );
  source.pages[1].translationOf = source.pages[0].id;
  const result = applySiteTemplate(base, source),
    page = result.pages[0],
    component = page.nodes[0],
    collection = result.project.collections[page.binding.collection];
  assert.equal(result.pages[1].translationOf, page.id);
  assert.equal(collection.items[0].slug, result.pages[1].slug);
  assert.equal(
    resolveNode(component, result.project, page).props.text,
    "醒目內容",
  );
  assert.equal(
    resolveNode(page.nodes[1], result.project, page).props.text,
    "綁定內容",
  );
  assert.equal(responsiveStyle(component, result.project, 1000).padding, 27);
  assert.equal(
    base.settings.breakpoints.find((b) => b.id === "conflicting").width,
    900,
  );
  assert.deepEqual(validateProject(result.project), []);
  db.close();
});
test("套用範本保留 CMS、同步元件與變體，單頁套用不產生斷裂的範本連結", () => {
  const db = openDatabase(":memory:");
  seedDatabase(db);
  const original = getProject(db).project,
    source = structuredClone(original);
  source.materialId = "custom";
  const applied = applySiteTemplate(original, source);
  assert.deepEqual(validateProject(applied.project), []);
  const template = siteTemplates()[0].project,
    single = applySiteTemplate(original, template, {
      mode: "page",
      pageId: original.pages[0].id,
    });
  assert.equal(single.project.pages.length, original.pages.length);
  assert.deepEqual(single.project.pages.slice(1), original.pages.slice(1));
  walk(single.project.pages[0].nodes, (n) => {
    if (n.props.href?.startsWith("/"))
      assert.ok(
        single.project.pages.some((p) => "/" + p.slug === n.props.href),
      );
  });
  db.close();
});
test("靜態匯出包含使用中的字型檔與授權，不打包其他 44 套家族", async () => {
  const db = openDatabase(":memory:");
  seedDatabase(db);
  const p = getProject(db).project,
    fonts = JSON.parse(
      await readFile("public/library/fonts/families/catalog.json", "utf8"),
    ),
    selected = fonts.find((f) => f.id === "font-lxgw-wenkai-tc");
  putAsset(db, selected);
  p.settings.fontCss = [selected.path];
  p.theme.font = '"LXGW WenKai TC",sans-serif';
  const files = unzipSync(await exportSite(p, resolve("."), db));
  assert.ok(files[selected.path.slice(1)]);
  assert.ok(
    Object.keys(files).some(
      (f) =>
        f.startsWith("library/fonts/families/lxgw-wenkai-tc/") &&
        f.endsWith(".woff2"),
    ),
  );
  assert.ok(!Object.keys(files).some((f) => f.includes("/families/lora/")));
  assert.ok(files["licenses/fontsource-lxgw-wenkai-tc.txt"]);
  db.close();
});
test("素材 HTTP 管理可回復，實際 GIF 匯入維持整段，Gemini 任務必須匹配結果類型", async () => {
  const root = await mkdtemp(resolve("qa/material-api-")),
    db = openDatabase(":memory:");
  seedDatabase(db);
  const server = createApp({
    db,
    root,
    dataDirectory: resolve(root, "data"),
  }).listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  const base = "http://127.0.0.1:" + server.address().port,
    token = (await (await fetch(base + "/api/session")).json()).token;
  const req = async (path, body, method = body ? "POST" : "GET") => {
    const r = await fetch(base + "/api" + path, {
      method,
      headers: { "Content-Type": "application/json", "X-Studio-Token": token },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: r.status, data: await r.json() };
  };
  try {
    assert.equal((await fetch(base + "/api/materials")).status, 401);
    const project = getProject(db);
    assert.equal(
      (
        await req("/materials/save-design", {
          expectedRevision: 0,
          scope: "site",
        })
      ).status,
      409,
    );
    const saved = (
      await req("/materials/save-design", {
        expectedRevision: project.revision,
        scope: "block",
        pageId: project.project.pages[0].id,
        nodeId: project.project.pages[0].nodes[0].id,
        name: "我的區塊",
      })
    ).data;
    assert.equal(saved.type, "block");
    assert.ok(saved.meta.node);
    const image = (
      await req("/upload", {
        name: "圖示.png",
        data:
          "data:image/png;base64," +
          (
            await sharp({
              create: {
                width: 16,
                height: 16,
                channels: 3,
                background: "#123456",
              },
            })
              .png()
              .toBuffer()
          ).toString("base64"),
        license: "依來源授權",
      })
    ).data;
    const icon = (
      await req("/materials/" + image.id + "/flaticon-source", {
        url: "https://www.flaticon.com/free-icon/cpu_780477",
        author: "Magnific",
        licenseNote: "Free with attribution",
      })
    ).data;
    assert.equal(icon.meta.attribution.provider, "Flaticon");
    assert.equal(icon.type, "icon");
    await req("/materials/" + icon.id, { name: "重新命名" }, "PATCH");
    const info = (await req("/materials/" + icon.id)).data;
    await req("/materials/" + icon.id + "/restore-version", {
      versionId: info.versions[0].id,
    });
    assert.equal(getMaterial(db, icon.id).name, "圖示.png");
    assert.equal(getMaterial(db, icon.id).license, "Flaticon（依下載授權）");
    await req("/materials/" + icon.id + "/trash", {});
    assert.equal((await req("/materials?trash=1")).data.total, 1);
    await req("/materials/" + icon.id + "/trash", { restore: true });
    assert.ok(await readFile(resolve(root, "public", "." + icon.path)));
    const web = (
      await req("/production/jobs", {
        mode: "web",
        kind: "animated-image",
        name: "GIF",
        prompt: "建築動態",
        referenceIds: [],
      })
    ).data;
    for(const url of ['https://example.com/app/wrong','https://gemini.google.com/app','https://user:pass@gemini.google.com/app/test','https://gemini.google.com/app/test?code=secret'])
      assert.equal((await req('/production/jobs/'+web.id+'/web-session',{url})).status,400);
    const conversation='https://gemini.google.com/app/7ad57691fbf8ae9e';
    const bound=await req('/production/jobs/'+web.id+'/web-session',{url:conversation});
    assert.equal(bound.status,200);assert.equal(bound.data.webConversation,conversation);assert.equal(bound.data.status,'awaiting_web_result');
    assert.equal((await req('/production/jobs/'+web.id+'/web-session',{url:'https://gemini.google.com/app/different'})).status,400);
    assert.equal(
      (
        await req("/production/jobs/" + web.id + "/result", {
          assetId: icon.id,
        })
      ).status,
      400,
    );
    assert.equal(
      (await req("/production/jobs/" + web.id)).data.status,
      "awaiting_web_result",
    );
    const gif = (
      await req("/upload", {
        name: "建築.gif",
        data:
          "data:image/gif;base64," +
          (
            await readFile("public/library/generated/gemini-architecture.gif")
          ).toString("base64"),
        license: "自有素材",
      })
    ).data;
    assert.equal(gif.type, "animated-image");
    assert.match(gif.path, /\.gif$/);
    assert.equal((await req('/production/jobs/'+web.id+'/result',{assetId:gif.id,source:'https://gemini.google.com/app/different'})).status,400);
    const completed = await req("/production/jobs/" + web.id + "/result", {
      assetId: gif.id,
      source: "https://gemini.google.com/app/7ad57691fbf8ae9e",
    });
    assert.equal(completed.data.status, "completed");
    assert.equal((await req('/production/jobs/'+web.id+'/web-session',{url:conversation})).status,400);
    assert.equal(
      (
        await sharp(resolve(root, "public", "." + gif.path), {
          animated: true,
        }).metadata()
      ).pages,
      30,
    );
    assert.equal(
      db.prepare("SELECT count(*) n FROM assets WHERE type='frame'").get().n,
      0,
    );
    assert.deepEqual(getProject(db), project);
  } finally {
    await new Promise((r) => server.close(r));
    db.close();
  }
});
test("32 套原創四頁範本可預覽及追加，保留原頁面與關聯", () => {
  const db = openDatabase(":memory:");
  seedDatabase(db);
  const original = getProject(db).project,
    templates = siteTemplates();
  assert.equal(templates.length, 32);
  assert.equal(new Set(templates.map((t) => t.industry)).size, 16);
  assert.equal(new Set(templates.map((t) => t.layout)).size, 6);
  for (const t of templates) {
    assert.equal(t.project.pages.length, 4);
    assert.deepEqual(validateProject(t.project), []);
    const applied = applySiteTemplate(original, {
      ...t.project,
      materialId: t.id,
    });
    assert.deepEqual(
      applied.project.pages.slice(0, original.pages.length),
      original.pages,
    );
    assert.deepEqual(validateProject(applied.project), []);
    for (const p of applied.pages) {
      assert.equal(p.templateSource.assetId, t.id);
      walk(p.nodes, (n) => {
        if (
          n.props.href?.startsWith("/") &&
          !n.props.href.startsWith("/library/")
        )
          assert.ok(applied.pages.some((pg) => "/" + pg.slug === n.props.href));
      });
    }
  }
  db.close();
});
test("一段動畫只計一項，舊影格路徑與使用資料保留；回收可還原", () => {
  const db = openDatabase(":memory:");
  seedDatabase(db);
  for (let i = 0; i < 36; i++)
    putAsset(db, {
      id: "f" + i,
      name: "f" + i,
      type: "frame",
      category: "產品",
      path:
        "/library/original/frames/product-" +
        String(i).padStart(2, "0") +
        ".svg",
      license: "CC0",
      source: "原創",
      author: "本案",
      sha256: "x",
    });
  const before = getProject(db);
  migrateMaterialGroups(db);
  migrateMaterialGroups(db);
  assert.equal(db.prepare("SELECT count(*) n FROM assets").get().n, 37);
  assert.equal(materialStats(db).total, 1);
  assert.equal(materialStats(db).internal, 36);
  assert.equal(queryAssets(db).items[0].meta.frames.length, 36);
  trashMaterial(db, "sequence-original-product");
  assert.equal(queryAssets(db).total, 0);
  assert.equal(queryAssets(db, { trash: "1" }).total, 1);
  trashMaterial(db, "sequence-original-product", true);
  assert.equal(queryAssets(db).total, 1);
  updateMaterial(db, "sequence-original-product", { name: "我的序列" });
  assert.equal(getMaterial(db, "sequence-original-product").name, "我的序列");
  assert.equal(
    db.prepare("SELECT count(*) n FROM material_asset_history").get().n,
    3,
  );
  assert.deepEqual(getProject(db), before);
  db.close();
});
test("45 套字型為實際檔案，每套保留來源、授權及檔案雜湊", async () => {
  const fonts = JSON.parse(
    await readFile("public/library/fonts/families/catalog.json", "utf8"),
  );
  assert.equal(fonts.length, 45);
  for (const a of fonts) {
    assert.ok(["OFL-1.1", "Apache-2.0"].includes(a.license));
    assert.equal(
      createHash("sha256")
        .update(await readFile(resolve("public", "." + a.path)))
        .digest("hex"),
      a.sha256,
    );
    assert.ok(
      (await readFile(resolve("public", "." + a.meta.licensePath), "utf8"))
        .length > 200,
    );
    assert.ok(a.meta.files.some((f) => f.endsWith(".woff2")));
  }
  const gif = await sharp("public/library/generated/gemini-architecture.gif", {
    animated: true,
    limitInputPixels: 1000000000,
  }).metadata();
  assert.ok(gif.pages > 1);
});
test("描述與動畫參數有界限，不能接受錯誤尺寸或任意動作", () => {
  assert.equal(
    productionPlan("產品分解後回組 2 秒").operation,
    "explode-assemble",
  );
  assert.equal(productionPlan("產品環繞一圈").operation, "orbit");
  assert.throws(() => productionPlan("", { duration: 999 }));
  assert.throws(() => productionPlan("", { operation: "exec" }));
  assert.throws(() => mediaPlan("", { width: 321 }));
  assert.equal(mediaPlan("緩慢向左平移 3 秒").motion, "pan-left");
});
test("實際本機剪輯及 Blender 模型分析／分解影片，網頁協作須匯入實際結果", async () => {
  const root = await mkdtemp(resolve("qa/material-runtime-"));
  await mkdir(resolve(root, "server"));
  await copyFile(
    "server/render-product.py",
    resolve(root, "server/render-product.py"),
  );
  await mkdir(resolve(root, "public/library/original"), { recursive: true });
  await copyFile(
    "public/library/original/modular-station.glb",
    resolve(root, "public/library/original/model.glb"),
  );
  await sharp({
    create: { width: 640, height: 360, channels: 3, background: "#76bfa8" },
  })
    .png()
    .toFile(resolve(root, "public/library/original/image.png"));
  const db = openDatabase(":memory:");
  seedDatabase(db);
  for (const a of [
    {
      id: "model",
      name: "模組化產品",
      type: "model",
      path: "/library/original/model.glb",
      meta: { modelSrc: "/library/original/model.glb" },
    },
    {
      id: "photo",
      name: "圖片",
      type: "image",
      path: "/library/original/image.png",
      meta: {},
    },
  ])
    putAsset(db, {
      ...a,
      category: "測試",
      license: "CC0",
      source: "本案",
      author: "測試",
      sha256: "test",
    });
  const server = createApp({
    db,
    root,
    dataDirectory: resolve(root, "data"),
  }).listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  const base = "http://127.0.0.1:" + server.address().port,
    token = (await (await fetch(base + "/api/session")).json()).token;
  const request = async (path, body) => {
    const r = await fetch(base + "/api" + path, {
      method: body ? "POST" : "GET",
      headers: { "Content-Type": "application/json", "X-Studio-Token": token },
      body: body ? JSON.stringify(body) : undefined,
    });
    const d = await r.json();
    assert.ok(r.ok, JSON.stringify(d));
    return d;
  };
  const finish = async (job) => {
    for (let i = 0; i < 600; i++) {
      const current = await request("/production/jobs/" + job.id);
      if (["completed", "failed", "cancelled"].includes(current.status)) {
        assert.equal(current.status, "completed", current.error);
        return current;
      }
      await new Promise((r) => setTimeout(r, 200));
    }
    throw new Error("渲染未在期限內完成");
  };
  try {
    const web = await request("/production/jobs", {
      mode: "web",
      kind: "image",
      name: "原創生成",
      prompt: "原創建築",
      referenceIds: [],
    });
    assert.equal(web.status, "awaiting_web_result");
    assert.equal(web.resultId, undefined);
    const analyze = await finish(
      await request("/production/jobs", {
        mode: "local",
        kind: "analyze",
        name: "模型分析",
        prompt: "分析零件",
        referenceIds: ["model"],
        options: { width: 320, height: 180 },
      }),
    );
    assert.ok(analyze.analysis.meshCount > 1);
    const model = getMaterial(db, analyze.resultId);
    assert.ok(model.meta.modelSrc.endsWith(".glb"));
    const product = await finish(
      await request("/production/jobs", {
        mode: "local",
        kind: "product",
        name: "實際分解",
        prompt: "分解後回組",
        referenceIds: ["model"],
        options: { duration: 1, fps: 4, width: 320, height: 180 },
      }),
    );
    assert.ok(
      (
        await readFile(
          resolve(root, "public", "." + getMaterial(db, product.resultId).path),
        )
      ).length > 1000,
    );
    const clip = await finish(
      await request("/production/jobs", {
        mode: "local",
        kind: "video",
        name: "圖片動畫",
        prompt: "向右平移",
        referenceIds: ["photo"],
        options: {
          duration: 1,
          fps: 4,
          width: 320,
          height: 180,
          caption: "產品測試",
        },
      }),
    );
    assert.equal(getMaterial(db, clip.resultId).type, "video");
    const still = await finish(
      await request("/production/jobs", {
        mode: "local",
        kind: "image-edit",
        name: "圖片另存",
        prompt: "旋轉",
        referenceIds: ["photo"],
        options: { rotate: 90, width: 320 },
      }),
    );
    assert.equal(getMaterial(db, still.resultId).type, "image");
    assert.ok(getMaterial(db, "photo"));
    assert.equal(
      db.prepare("SELECT count(*) n FROM assets WHERE type='frame'").get().n,
      0,
    );
  } finally {
    await new Promise((r) => server.close(r));
    db.close();
  }
});
