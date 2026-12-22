import { formFields } from "./forms.mjs";
export const NODE_TYPES = [
  "component",
  "store",
  "member-area",
  "booking",
  "newsletter",
  "site-search",
  "embed",
  "gallery",
  "section",
  "grid",
  "heading",
  "text",
  "button",
  "image",
  "icon",
  "carousel",
  "particles",
  "product",
  "scroll-product",
  "sequence",
  "video",
  "collection",
  "stats",
  "marquee",
  "accordion",
  "tabs",
  "form",
  "spacer",
];
export const BREAKPOINTS = { desktop: 1440, tablet: 820, mobile: 390 };
/** @type {any[]} */
export const MOTION_PRESETS = [
  ["none", "無動畫", 0, 0, 1, 1],
  ["rise", "向上淡入", 0, 56, 0.96, 0],
  ["fade", "柔和淡入", 0, 0, 1, 0],
  ["left", "從左進入", -90, 0, 1, 0],
  ["right", "從右進入", 90, 0, 1, 0],
  ["zoom", "縮放進入", 0, 0, 0.7, 0],
  ["drift", "緩慢漂移", 0, 32, 1, 1],
  ["rotate", "旋轉展開", 0, 30, 0.86, 0],
  ["blur", "清晰呈現", 0, 0, 1, 0],
  ["parallax", "視差位移", 0, 120, 1, 1],
  ["shrink", "縮小聚焦", 0, 0, 1.18, 0],
  ["reveal", "短距揭幕", 0, 22, 1, 0],
].map(([id, name, x, y, scale, opacity]) => ({
  id,
  name,
  from: {
    x,
    y,
    scale,
    opacity,
    rotate: id === "rotate" ? -12 : 0,
    blur: id === "blur" ? 18 : 0,
  },
  to: { x: 0, y: 0, scale: 1, opacity: 1, rotate: 0, blur: 0 },
}));
export const uid = (prefix = "n") =>
  `${prefix}-${globalThis.crypto.randomUUID().slice(0, 12)}`;
export const clone = (value) => JSON.parse(JSON.stringify(value));
export function walk(nodes, fn, parent = null) {
  for (const n of nodes) {
    fn(n, parent);
    walk(n.children || [], fn, n);
  }
}
/** @returns {any} */
export function findNode(project, id) {
  let result;
  for (const p of project.pages)
    walk(p.nodes, (n) => {
      if (n.id === id) result = n;
    });
  return result;
}
export function remapNode(node) {
  const out = clone(node);
  walk([out], (n) => {
    n.id = uid();
  });
  return out;
}
export function removeNode(nodes, id) {
  const i = nodes.findIndex((n) => n.id === id);
  if (i >= 0) return nodes.splice(i, 1)[0];
  for (const n of nodes) {
    const r = removeNode(n.children || [], id);
    if (r) return r;
  }
}
export function moveNode(page, id, targetId, position = "before") {
  if (id === targetId) return false;
  let source;
  walk(page.nodes, (n) => {
    if (n.id === id) source = n;
  });
  if (!source) return false;
  let cyclic = false;
  walk([source], (n) => {
    if (n.id === targetId) cyclic = true;
  });
  if (cyclic) return false;
  let target, parent;
  walk(page.nodes, (n, p) => {
    if (n.id === targetId) {
      target = n;
      parent = p;
    }
  });
  if (!target) return false;
  if (position === "inside" && !["section", "grid"].includes(target.type))
    return false;
  removeNode(page.nodes, id);
  if (position === "inside") target.children.push(source);
  else {
    const list = parent ? parent.children : page.nodes;
    list.splice(
      list.findIndex((n) => n.id === targetId) + (position === "after" ? 1 : 0),
      0,
      source,
    );
  }
  return true;
}
const SAFE_STYLE = new Set([
  "display",
  "gridTemplateColumns",
  "gap",
  "padding",
  "paddingTop",
  "paddingBottom",
  "paddingLeft",
  "paddingRight",
  "margin",
  "marginTop",
  "marginBottom",
  "width",
  "maxWidth",
  "maxHeight",
  "minWidth",
  "gridTemplateRows",
  "gridColumn",
  "gridRow",
  "gridAutoRows",
  "justifyItems",
  "alignSelf",
  "justifySelf",
  "flexWrap",
  "objectPosition",
  "minHeight",
  "height",
  "fontSize",
  "fontFamily",
  "boxShadow",
  "fontWeight",
  "lineHeight",
  "letterSpacing",
  "textAlign",
  "color",
  "background",
  "borderRadius",
  "border",
  "opacity",
  "alignItems",
  "justifyContent",
  "flexDirection",
  "overflow",
  "position",
  "aspectRatio",
  "objectFit",
]);
export function safeStyle(style = {}) {
  return Object.fromEntries(
    Object.entries(style).filter(
      ([k, v]) =>
        SAFE_STYLE.has(k) &&
        (typeof v === "number" ||
          (typeof v === "string" &&
            v.length < 500 &&
            !/[<>;]|url\s*\(|expression\s*\(/i.test(v))),
    ),
  );
}
export function safeLink(value = "") {
  return typeof value === "string" &&
    /^(https?:\/\/|mailto:|tel:|#|\/(?:[^/]|$))/.test(value) &&
    !/[<>\u0000-\u001f]/.test(value)
    ? value
    : "#";
}
export function assetPath(value = "") {
  return typeof value === "string" &&
    /^\/library\/[a-zA-Z0-9_./-]+$/.test(value) &&
    !value.includes("..")
    ? value
    : "";
}
export function validateNavigation(items){
 const validLink=x=>x&&typeof x.label==='string'&&x.label.trim().length>0&&x.label.length<=120&&typeof x.href==='string'&&safeLink(x.href)===x.href;
 if(!Array.isArray(items)||items.length>100||items.some(item=>!validLink(item)||item.groups!==undefined&&(!Array.isArray(item.groups)||item.groups.length>24||item.groups.some(g=>!g||typeof g.label!=='string'||g.label.length>120||(g.href!==undefined&&safeLink(g.href)!==g.href)||(g.image!==undefined&&g.image!==''&&!assetPath(g.image))||!Array.isArray(g.items)||g.items.length>100||g.items.some(c=>!validLink(c)||c.description!==undefined&&typeof c.description!=='string')))))throw new Error('主選單需要有效的名稱、頁面連結與分類項目');
 return items;
}
export function validateProject(p) {
  const errors = [];
  if (
    !p ||
    p.schemaVersion !== 1 ||
    !Array.isArray(p.pages) ||
    p.pages.length < 1 ||
    p.pages.length > 100
  )
    return ["專案結構不正確"];
  if (typeof p.name !== "string" || p.name.length > 120)
    errors.push("專案名稱不正確");
  for (const key of ["brand", "tagline"])
    if (typeof p[key] !== "string" || p[key].length > 120)
      errors.push("品牌設定不正確");
  if (
    !p.theme ||
    !["accent", "dark", "background"].every(
      (k) =>
        typeof p.theme[k] === "string" && /^#[a-fA-F0-9]{6}$/.test(p.theme[k]),
    ) ||
    typeof p.theme.font !== "string" ||
    p.theme.font.length > 200
  )
    errors.push("全站樣式不正確");
  if (
    !p.settings ||
    typeof p.settings.siteUrl !== "string" ||
    !/^https?:\/\/[^<>\s]+$/.test(p.settings.siteUrl) ||
    typeof p.settings.locale !== "string"
  )
    errors.push("網站設定不正確");
  if (!Array.isArray(p.components) || p.components.length > 200)
    errors.push("可重用區塊不正確");
  if (
    !p.collections ||
    Array.isArray(p.collections) ||
    typeof p.collections !== "object"
  )
    errors.push("內容集合不正確");
  else
    for (const c of Object.values(p.collections)) {
      if (
        !c ||
        typeof c.name !== "string" ||
        !Array.isArray(c.fields) ||
        c.fields.length > 50 ||
        !c.fields.every(
          (f) => typeof f === "string" && /^[a-z][a-zA-Z0-9_]{0,40}$/.test(f),
        ) ||
        !Array.isArray(c.items) ||
        c.items.length > 10000
      ) {
        errors.push("內容集合結構不正確");
        continue;
      }
      const itemIds = new Set();
      for (const item of c.items) {
        if (
          !item ||
          typeof item.id !== "string" ||
          itemIds.has(item.id) ||
          Object.values(item).some(
            (v) => !["string", "number", "boolean"].includes(typeof v),
          )
        ) {
          errors.push("內容資料格式不正確");
          break;
        }
        itemIds.add(item.id);
      }
    }
  const ids = new Set(),
    slugs = new Set();
  let count = 0;
  function check(nodes, depth) {
    if (!Array.isArray(nodes) || depth > 12) {
      errors.push("圖層深度超出限制");
      return;
    }
    for (const n of nodes) {
      count++;
      if (!n || typeof n !== "object") {
        errors.push("無效圖層");
        continue;
      }
      if (!/^[a-zA-Z0-9_-]{1,80}$/.test(n.id) || ids.has(n.id))
        errors.push("重複或無效圖層代碼");
      ids.add(n.id);
      if (!NODE_TYPES.includes(n.type)) errors.push("不支援的圖層類型");
      if (!n.props || typeof n.props !== "object" || Array.isArray(n.props))
        errors.push("圖層內容格式不正確");
      if (n.type === "form")
        try {
          formFields(n.props?.fields || []);
        } catch (e) {
          errors.push(e.message);
        }
      if(n.props?.frame){const f=n.props.frame;if(!['x','y','width','height'].every(k=>Number.isFinite(f[k]))||f.width<12||f.height<12||f.width>20000||f.height>20000||Math.abs(f.x)>20000||Math.abs(f.y)>50000||!Number.isFinite(f.rotation??0)||Math.abs(f.rotation??0)>360)errors.push('自由排版物件尺寸或位置不正確');}
      if(n.props?.layout==='free'&&(!['section','grid'].includes(n.type)||!Number.isFinite(n.props.designWidth)||n.props.designWidth<100||n.props.designWidth>20000||!Number.isFinite(n.props.freeHeight)||n.props.freeHeight<80||n.props.freeHeight>50000))errors.push('自由排版區域不正確');
      if (typeof n.name !== "string" || n.name.length > 120)
        errors.push("圖層名稱不正確");
      if (JSON.stringify(n.props || {}).length > 150000)
        errors.push("圖層內容超出限制");
      for (const s of [n.style, ...Object.values(n.responsive || {})])
        if (s && Object.keys(s).length !== Object.keys(safeStyle(s)).length)
          errors.push("不允許的樣式");
      if (n.motion) {
        const m = n.motion;
        if (
          !["none", "entrance", "scroll", "loop", "hover", "click"].includes(
            m.trigger,
          )
        )
          errors.push("動畫觸發不正確");
        if (!MOTION_PRESETS.some((x) => x.id === m.preset))
          errors.push("動畫預設不正確");
        for (const k of ["duration", "delay", "start", "end", "strength"])
          if (
            m[k] !== undefined &&
            (!Number.isFinite(m[k]) || Math.abs(m[k]) > 10000)
          )
            errors.push("動畫參數不正確");
      }
      check(n.children || [], depth + 1);
    }
  }
  for (const page of p.pages) {
    if (
      !page ||
      typeof page.id !== "string" ||
      typeof page.name !== "string" ||
      typeof page.slug !== "string" ||
      !/^[a-z0-9-]*$/.test(page.slug) ||
      slugs.has(page.slug)
    )
      errors.push("頁面網址須唯一，僅使用小寫英文、數字及連字號");
    if (
      !page?.seo ||
      typeof page.seo.title !== "string" ||
      typeof page.seo.description !== "string"
    )
      errors.push("頁面搜尋資訊不正確");
    if (!page) continue;
    slugs.add(page.slug);
    check(page.nodes, 0);
  }
  if (Array.isArray(p.components)) check(p.components, 0);
  if (errors.length) return [...new Set(errors)];
  const definitions = new Map(p.components.map((c) => [c.id, c])),
    visiting = new Set(),
    visited = new Set();
  function componentRefs(nodes) {
    const refs = [];
    walk(nodes, (n) => {
      if (n.type === "component") refs.push(n.props.componentId);
    });
    return refs;
  }
  function visitComponent(id) {
    if (!definitions.has(id)) {
      errors.push("同步元件的主元件不存在");
      return;
    }
    if (visiting.has(id)) {
      errors.push("同步元件形成循環參照");
      return;
    }
    if (visited.has(id)) return;
    visiting.add(id);
    for (const ref of componentRefs([definitions.get(id)])) visitComponent(ref);
    visiting.delete(id);
    visited.add(id);
  }
  for (const pg of p.pages)
    for (const ref of componentRefs(pg.nodes)) visitComponent(ref);
  for (const id of definitions.keys()) visitComponent(id);
  const breakpoints = p.settings.breakpoints || [];
  if (
    !Array.isArray(breakpoints) ||
    breakpoints.length > 12 ||
    new Set(breakpoints.map((b) => b?.id)).size !== breakpoints.length ||
    breakpoints.some(
      (b) =>
        !b ||
        !/^[a-zA-Z0-9_-]{1,80}$/.test(b.id) ||
        ["desktop", "tablet", "mobile"].includes(b.id) ||
        !Number.isInteger(b.width) ||
        b.width < 320 ||
        b.width > 2560,
    )
  )
    errors.push("自訂斷點不正確");
  for (const pg of p.pages)
    if (pg.access && !["public", "members", "pro"].includes(pg.access))
      errors.push("訪客存取設定不正確");
  for (const page of p.pages)
    if (page?.nodes && Array.isArray(page.nodes))
      walk(page.nodes, (n) => {
        const props = n.props;
        if (!props || typeof props !== "object" || Array.isArray(props)) {
          errors.push("圖層內容格式不正確");
          return;
        }
        for (const key of [
          "text",
          "title",
          "description",
          "subtitle",
          "href",
          "src",
          "alt",
          "color",
          "model",
          "modelSrc",
          "html",
          "collection",
          "layout",
          "sort",
          "success",
          "button",
        ])
          if (props[key] !== undefined && typeof props[key] !== "string")
            errors.push("內容文字須為字串");
        for (const key of ["slides", "items", "frames", "images"])
          if (
            props[key] !== undefined &&
            (!Array.isArray(props[key]) || props[key].length > 200)
          )
            errors.push("清單內容格式不正確");
        if (
          Array.isArray(props.frames) &&
          props.frames.some((f) => !assetPath(f))
        )
          errors.push("影格路徑不正確");
        if (n.motion?.keyframes) {
          if (
            !Array.isArray(n.motion.keyframes) ||
            n.motion.keyframes.length < 2 ||
            n.motion.keyframes.length > 12 ||
            n.motion.keyframes.some(
              (f) =>
                !f ||
                Object.values(f).some(
                  (v) => !Number.isFinite(v) || Math.abs(v) > 10000,
                ),
            )
          )
            errors.push("關鍵影格參數不正確");
        }
      });
  if (count > 2500) errors.push("專案圖層數超出限制");
  if (JSON.stringify(p).length > 5_000_000) errors.push("專案過大");
  return [...new Set(errors)];
}
export const clamp = (n, a = 0, b = 1) => Math.min(b, Math.max(a, n));
/** @returns {{x:number,y:number,scale:number,opacity:number,rotate:number,blur:number}} */
export function sampleMotion(motion, progress, reduced = false) {
  const preset =
    MOTION_PRESETS.find((p) => p.id === motion?.preset) || MOTION_PRESETS[0];
  const custom = motion?.keyframes;
  let p = clamp(progress);
  if (reduced || !motion || motion.trigger === "none") p = 1;
  const easing = motion?.easing || "smooth";
  if (easing === "smooth") p = p * p * (3 - 2 * p);
  else if (easing === "out") p = 1 - Math.pow(1 - p, 3);
  const frames =
    custom?.length >= 2
      ? custom
          .map((f, i) => ({
            ...f,
            offset:
              typeof f.offset === "number"
                ? clamp(f.offset)
                : i / (custom.length - 1),
          }))
          .sort((a, b) => a.offset - b.offset)
      : null;
  let left = frames?.[0],
    right = frames?.[frames.length - 1];
  if (frames) {
    for (let i = 1; i < frames.length; i++)
      if (p <= frames[i].offset) {
        left = frames[i - 1];
        right = frames[i];
        break;
      }
    p = clamp((p - left.offset) / Math.max(0.0001, right.offset - left.offset));
  }
  const from = { ...preset.from, ...left },
    to = { ...preset.to, ...right };
  const strength = clamp(motion?.strength ?? 1, 0, 5);
  const o = { x: 0, y: 0, scale: 1, opacity: 1, rotate: 0, blur: 0 };
  for (const k of ["x", "y", "scale", "opacity", "rotate", "blur"]) {
    const base = k === "scale" || k === "opacity" ? 1 : 0;
    o[k] = base + (from[k] + (to[k] - from[k]) * p - base) * strength;
  }
  o.opacity = clamp(o.opacity);
  o.blur = Math.max(0, o.blur);
  return o;
}
export function auditProject(p) {
  const issues = [];
  for (const page of p.pages) {
    if (!page.seo?.title)
      issues.push({ page: page.name, level: "warning", text: "缺少搜尋標題" });
    let h1 = 0;
    walk(page.nodes, (n) => {
      if (
        (n.type === "heading" && n.props.level === 1) ||
        (n.type === "carousel" && !n.props.photoOnly && ![2, 3].includes(n.props.headingLevel) && n.props.slides?.length)
      )
        h1++;
      if (n.type === "image" && !n.props.alt)
        issues.push({
          page: page.name,
          level: "warning",
          text: `「${n.name}」缺少替代文字`,
        });
      const linkedArea = (n.type === "section" || n.type === "grid") && n.props.href;
      for (const link of [
        ...(n.type === "button" || linkedArea ? [n.props.href] : []),
        ...(n.type === "carousel" && !n.props.photoOnly
          ? (n.props.slides || []).filter((s) => !s.hideButton).map((s) => s.href)
          : []),
      ]) {
        if (
          typeof link === "string" &&
          link.startsWith("/") &&
          !link.startsWith("//")
        ) {
          const slug = link.split(/[?#]/)[0].slice(1);
          if (!p.pages.some((pg) => pg.slug === slug))
            issues.push({
              page: page.name,
              level: "warning",
              text: "連結指向不存在的頁面：" + link,
            });
        }
      }
      if ((n.type === "button" || linkedArea) && safeLink(n.props.href) === "#")
        issues.push({
          page: page.name,
          level: "warning",
          text: linkedArea ? `「${n.name}」的整區連結無效` : `「${n.name}」尚未設定連結`,
        });
      if (n.type === "sequence" && !n.props.frames?.length)
        issues.push({
          page: page.name,
          level: "warning",
          text: "影格序列尚未選擇圖片",
        });
    });
    if (h1 !== 1)
      issues.push({
        page: page.name,
        level: "warning",
        text: `建議恰有一個主標題（目前 ${h1}）`,
      });
  }
  return issues;
}
