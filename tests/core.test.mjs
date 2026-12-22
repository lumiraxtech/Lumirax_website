import test from "node:test";
import assert from "node:assert/strict";
import { createSeed, blockTemplates } from "../src/shared/seed.mjs";
import {
  validateProject,
  clone,
  walk,
  remapNode,
  moveNode,
  sampleMotion,
  safeStyle,
  safeLink,
  assetPath,
  auditProject,
  MOTION_PRESETS,
} from "../src/shared/core.mjs";
import {
  openDatabase,
  saveProject,
  getProject,
  seedDatabase,
} from "../server/db.mjs";
import {
  sanitizeSvg,
  validateSubmission,
  confinedPath,
} from "../server/security.mjs";
test("完整示範資料與每一個區塊通過結構驗證，頁面及圖層代碼唯一", () => {
  const p = createSeed();
  assert.deepEqual(validateProject(p), []);
  assert.equal(p.pages.length, 16);
  assert.equal(p.collections.products.items.length, 6);
  const ids = [];
  for (const pg of p.pages) walk(pg.nodes, (n) => ids.push(n.id));
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(blockTemplates().length, 30);
});
test("巢狀拖曳不允許容器移入自己的後代，合法跨容器移動保留整棵結構", () => {
  const p = createSeed(),
    page = p.pages[0],
    container = page.nodes[1],
    child = container.children[0];
  const before = JSON.stringify(page);
  assert.equal(moveNode(page, container.id, child.id, "inside"), false);
  assert.equal(JSON.stringify(page), before);
  const source = page.nodes[2];
  assert.equal(moveNode(page, source.id, container.id, "inside"), true);
  assert.equal(container.children.at(-1).id, source.id);
  assert.deepEqual(validateProject(p), []);
});
test("複製區塊會重新配發所有子圖層代碼，原物件保持不變", () => {
  const source = createSeed().pages[0].nodes[1],
    copy = remapNode(source),
    a = [],
    b = [];
  walk([source], (n) => a.push(n.id));
  walk([copy], (n) => b.push(n.id));
  assert.equal(a.length, b.length);
  assert.ok(a.every((id) => !b.includes(id)));
});
test("所有動態預設共用單一數值合成，端點、緩動、強度及減少動態一致", () => {
  for (const preset of MOTION_PRESETS) {
    const m = {
      preset: preset.id,
      trigger: "scroll",
      strength: 1,
      easing: "linear",
    };
    assert.deepEqual(sampleMotion(m, 0), preset.from);
    assert.deepEqual(sampleMotion(m, 1), preset.to);
    assert.deepEqual(sampleMotion(m, -9), preset.from);
    assert.deepEqual(sampleMotion(m, 99), preset.to);
    assert.deepEqual(sampleMotion(m, 0.3, true), preset.to);
  }
  const keyframes = [
    { x: 0, y: 10, rotate: 0, scale: 1, opacity: 0, blur: 8 },
    { x: 100, y: 30, rotate: 60, scale: 2, opacity: 1, blur: 0 },
  ];
  assert.equal(
    sampleMotion(
      { preset: "fade", trigger: "scroll", keyframes, easing: "linear" },
      0.5,
    ).x,
    50,
  );
  assert.equal(
    sampleMotion({ preset: "fade", trigger: "scroll", strength: 0 }, 0).opacity,
    1,
  );
});
test("樣式、連結及素材路徑拒絕可執行內容與外部協定路徑", () => {
  assert.equal(safeLink("/"), "/");
  assert.equal(safeLink("/equipment"), "/equipment");
  assert.equal(safeLink("javascript:alert(1)"), "#");
  assert.equal(safeLink("//evil.test"), "#");
  assert.deepEqual(
    safeStyle({
      color: "#fff",
      background: "url(https://evil.test)",
      fontSize: 40,
      transform: "rotate(2deg)",
    }),
    { color: "#fff", fontSize: 40 },
  );
  assert.equal(assetPath("/library/../secret"), "");
  assert.equal(assetPath("https://evil.test/img"), "");
});
test("無效匯入、重複網址、不支援的圖層、物件文字與缺少樣式設定被攔截", () => {
  for (const mutate of [
    (p) => {
      p.pages[1].slug = p.pages[0].slug;
    },
    (p) => {
      p.pages[0].nodes[0].type = "script";
    },
    (p) => {
      p.pages[0].nodes[0].props.title = { bad: true };
    },
    (p) => {
      delete p.theme;
    },
    (p) => {
      p.pages[0].nodes[0].children = {};
    },
    (p) => {
      p.collections.products.items[0].title = { unsafe: true };
    },
  ]) {
    const p = createSeed();
    mutate(p);
    assert.ok(validateProject(p).length);
  }
});
test("版本寫入以交易及預期版本保護，衝突不覆蓋文件或新增版本", () => {
  const db = openDatabase(":memory:");
  seedDatabase(db);
  const a = getProject(db),
    b = clone(a.project);
  b.brand = "NEW";
  assert.equal(saveProject(db, b, 1).revision, 2);
  assert.throws(
    () => saveProject(db, a.project, 1),
    (e) => e.status === 409,
  );
  assert.equal(getProject(db).project.brand, "NEW");
  assert.equal(db.prepare("SELECT count(*) AS n FROM revisions").get().n, 2);
  const old = JSON.parse(
    db.prepare("SELECT document FROM revisions WHERE revision=1").get()
      .document,
  );
  assert.equal(saveProject(db, old, 2, "還原").revision, 3);
  assert.equal(getProject(db).project.brand, "ORBITA");
  db.close();
});
test("SVG 允許合法向量與內部漸層，拒絕腳本、事件、外部資源及實體", () => {
  const valid =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><defs><linearGradient id="g"><stop stop-color="#fff"/></linearGradient></defs><rect width="20" height="20" fill="url(#g)"/></svg>';
  assert.match(sanitizeSvg(valid), /linearGradient/);
  for (const payload of [
    '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
    '<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>',
    '<svg xmlns="http://www.w3.org/2000/svg"><use href="https://evil.test/x"/></svg>',
    '<!DOCTYPE svg [<!ENTITY x SYSTEM "file:///secret">]><svg/>',
  ])
    assert.throws(() => sanitizeSvg(payload));
  assert.throws(() => confinedPath("D:/safe", "/../other"));
});
test("表單會驗證必填、電子郵件、長度及蜜罐", () => {
  const valid = {
    name: "測試訪客",
    email: "qa@example.test",
    company: "虛構測試",
    message: "想了解示範設備",
    website: "",
  };
  assert.equal(validateSubmission(valid).name, "測試訪客");
  for (const body of [
    { ...valid, email: "bad" },
    { ...valid, message: "" },
    { ...valid, name: "x".repeat(121) },
    { ...valid, website: "bot" },
  ])
    assert.throws(() => validateSubmission(body));
});
test("品質檢查找出缺少圖片替代文字及未設定連結", () => {
  const p = createSeed();
  p.pages[0].nodes.push({
    id: "image-test",
    name: "未設定圖片",
    type: "image",
    props: { src: "/library/original/orbit-grid.svg" },
    style: {},
    children: [],
  });
  assert.ok(auditProject(p).some((i) => i.text.includes("替代文字")));
});
test("品質檢查能辨識整區連結的無效網址和不存在的頁面", () => {
  const p = createSeed();
  p.pages[0].nodes.push({
    id: "linked-card",
    name: "產品卡",
    type: "section",
    props: {},
    style: {},
    children: [],
  });
  const card = p.pages[0].nodes.at(-1);
  assert.equal(auditProject(p).some((i) => i.text.includes("整區連結")), false);

  card.props.href = "/missing-product";
  assert.ok(auditProject(p).some((i) => i.text.includes("不存在的頁面：/missing-product")));

  card.props.href = "javascript:alert(1)";
  assert.ok(auditProject(p).some((i) => i.text === "「產品卡」的整區連結無效"));
});
