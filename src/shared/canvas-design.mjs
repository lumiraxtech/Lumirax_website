import {
  clone,
  uid,
  walk,
  findNode,
  remapNode,
  validateProject,
} from "./core.mjs";
import { blockTemplates } from "./seed.mjs";
import { applySiteTemplate } from "./site-templates.mjs";
import {surfaceData} from './surface.mjs';
import {motionFromMaterial} from './motion-material.mjs';
export const containers = ["section", "grid"];
export const textObjects = ["heading", "text", "button", "marquee"];
export function setMaterialMedia(props,field,asset){
  props[field]=asset.path;
  if(field==='src'&&asset.type==='video'){delete props.provider;delete props.youtubeUrl;}
  const posterKey={src:'staticPoster',image:'imageStaticPoster',iconSrc:'iconStaticPoster',backgroundImage:'backgroundStaticPoster'}[field];
  if(posterKey){if(asset.meta?.staticPoster)props[posterKey]=asset.meta.staticPoster;else delete props[posterKey];}
  if(field==='backgroundImage')delete props.pbr;
}
export function materialDescriptor(asset) {
  return {
    id: asset.id,
    type: asset.type,
    name: asset.name,
    licenseReady:!asset.meta?.licenseReview,
    pbr:!!asset.meta?.pbr,
    modelReady: !!(asset.meta?.modelSrc || asset.meta?.model),
    pageCount: asset.meta?.pageCount || 1,
  };
}
export function materialCompatibility(asset, node, zone = "object") {
  if (!asset) return { allowed: false, reason: "請先選取素材" };
  if(asset.meta?.licenseReview||asset.licenseReady===false)return {allowed:false,reason:'請先補上此素材的作者及下載授權'};
  if (asset.type === "model" && (asset.modelReady === false || (!asset.modelReady && !asset.meta?.modelSrc && !asset.meta?.model)))
    return { allowed: false, reason: "請先在模型動畫頁面分析此模型" };
  if (zone === "page")
    return {
      allowed: asset.type === "template",
      action: "新增整站頁面",
      reason: "整站範本請放到頁面區",
    };
  if (zone === "canvas")
    return {
      allowed: [
        "block",
        "image",
        "animated-image",
        "icon",
        "video",
        "sequence",
        "model",
        "frame",
      ].includes(asset.type),
      action: "加入頁面",
      reason: "此效果需要拖到相容物件",
    };
  if (!node) return { allowed: false, reason: "請放到區塊或相容物件" };
  if (node.locked) return { allowed: false, reason: "物件已鎖定" };
  if(zone==='append')return {allowed:node.type==='carousel'&&['image','animated-image','frame'].includes(asset.type),action:'新增輪播頁',reason:'這個位置只接受輪播圖片'};
  const container = containers.includes(node.type),
    type = asset.type;
  if (type === "template")
    return { allowed: false, reason: "整站範本請放到畫布上方的頁面區" };
  if (
    type === "model" &&
    (asset.modelReady === false ||
      (!asset.modelReady && !asset.meta?.modelSrc && !asset.meta?.model))
  )
    return { allowed: false, reason: "請先在模型動畫頁面分析此模型" };
  if (zone === "inside")
    return {
      allowed:
        container &&
        [
          "block",
          "image",
          "animated-image",
          "icon",
          "video",
          "sequence",
          "model",
          "frame",
        ].includes(type),
      action: "加入區域",
      reason: "這項素材需套用到相容物件",
    };
  if (zone === "background")
    return {
      allowed: container && ["image", "animated-image", "frame"].includes(type),
      action: "設為背景",
      reason: "背景圖片只能放到區域或區塊",
    };
  if (type === "motion")
    return {
      allowed: node.type !== "spacer",
      action: "套用動態",
      reason: "留白物件不支援此效果",
    };
  if (type === "surface")
    return {
      allowed:
        container || (asset.pbr||asset.meta?.pbr?['button','product','scroll-product'].includes(node.type):
        ["button", "image", "product", "scroll-product", "component"].includes(
          node.type,
        )),
      action: "套用光澤",
      reason: asset.pbr||asset.meta?.pbr?"請放到區塊、按鈕或產品模型":"請放到區塊、圖片、按鈕或產品",
    };
  if (type === "font")
    return {
      allowed:
        textObjects.includes(node.type) ||
        container ||
        node.type === "component",
      action: "套用字體",
      reason: "請放到文字、按鈕或文字容器",
    };
  if (type === "hdri")
    return {
      allowed: ["product", "scroll-product"].includes(node.type),
      action: "套用環境光",
      reason: "環境光只能套用到產品模型",
    };
  if (type === "block")
    return {
      allowed: container,
      action: "加入區塊",
      reason: "布局請放到區域或區塊中",
    };
  if (["image", "animated-image", "frame"].includes(type))
    return {
      allowed:
        ["image", "icon"].includes(node.type) ||
        container ||
        ["carousel", "gallery"].includes(node.type),
      action: container
        ? "加入圖片"
        : node.type==='carousel'?'替換目前輪播圖片':["gallery"].includes(node.type)
          ? "加入圖集"
          : "替換圖片",
      reason: "請放到圖片、圖集或容器",
    };
  if (type === "icon")
    return {
      allowed: ["icon", "image", "button"].includes(node.type) || container,
      action:
        node.type === "button"
          ? "套用按鈕圖示"
          : container
            ? "加入圖示"
            : "替換圖示",
      reason: "請放到圖示、圖片、按鈕或容器",
    };
  const targets = {
    video: ["video"],
    sequence: ["sequence"],
    model: ["product", "scroll-product"],
  };
  if (targets[type])
    return {
      allowed: container || targets[type].includes(node.type),
      action: container ? "加入區域" : "替換素材",
      reason: "請放到相同類型的物件或容器",
    };
  return { allowed: false, reason: "此位置不支援這項素材" };
}
/** @returns {any} */
export function parentOf(page, id) {
  let result = null;
  walk(page.nodes, (n, parent) => {
    if (n.id === id) result = parent;
  });
  return result;
}
export function lockedAncestor(page, id) {
  let parent = parentOf(page, id),
    depth = 0;
  while (parent && depth++ < 14) {
    if (parent.locked) return true;
    parent = parentOf(page, parent.id);
  }
  return false;
}
export function frameValue(value) {
  if (
    !value ||
    !["x", "y", "width", "height"].every((k) => Number.isFinite(value[k]))
  )
    return null;
  if (
    value.width < 12 ||
    value.height < 12 ||
    value.width > 20000 ||
    value.height > 20000 ||
    Math.abs(value.x) > 20000 ||
    Math.abs(value.y) > 50000 ||
    !Number.isFinite(value.rotation ?? 0) ||
    Math.abs(value.rotation ?? 0) > 360
  )
    return null;
  return {
    x: value.x,
    y: value.y,
    width: value.width,
    height: value.height,
    rotation: value.rotation || 0,
  };
}
function attribution(p, a) {
  p.settings.materialAttributions = [
    ...new Map(
      [
        ...(p.settings.materialAttributions || []),
        ...(a.meta?.attributions || []),
        ...(a.meta?.attribution ? [a.meta.attribution] : []),
      ].map((row) => [row.url, row]),
    ).values(),
  ];
}
export function materialNode(asset, p) {
  const a = asset,
    props = { sourceAssetId: a.id, ...(a.meta?.staticPoster?{staticPoster:a.meta.staticPoster}:{}) };
  let type = a.type;
  if (type === "block") {
    const b =
      a.meta.node ||
      blockTemplates().find((b) => b.id === a.meta.templateId)?.node;
    if (!b) throw new Error("此區塊沒有可編輯內容");
    const n = remapNode(b),
      map = {};
    for (const [id, c] of Object.entries(a.meta.collections || {})) {
      const next = uid("collection");
      map[id] = next;
      p.collections[next] = clone(c);
    }
    walk([n], (n) => {
      if (map[n.props.collection]) n.props.collection = map[n.props.collection];
    });
    p.settings.fontCss = [
      ...new Set([...(p.settings.fontCss || []), ...(a.meta.fontCss || [])]),
    ];
    return n;
  }
  if (["image", "animated-image", "frame"].includes(type)) {
    type = "image";
    Object.assign(props, { src: a.path, alt: a.name });
  } else if (type === "icon")
    Object.assign(props, { src: a.path, alt: a.name, size: 48 });
  else if (type === "video")
    Object.assign(props, { src: a.path, controls: true, height: 360 });
  else if (type === "sequence")
    Object.assign(props, {
      frames: a.meta.frames,
      height: 360,
      fit: "contain",
    });
  else if (type === "model") {
    type = "product";
    Object.assign(props, {
      model: a.meta.model || "edge",
      modelSrc: a.meta.modelSrc || "",
      height: 360,
      rotate: true,
    });
  } else throw new Error("這項素材需要套用到相容物件");
  return {
    id: uid(),
    name: a.name,
    type,
    props,
    style: type === "image" ? { width: "100%", borderRadius: 12 } : {},
    children: [],
  };
}
export function applyMaterialAt(
  project,
  pageId,
  asset,
  { nodeId, zone = "object", x, y, itemIndex } = {},
) {
  const page = project.pages.find((p) => p.id === pageId);
  if (!page) throw new Error("頁面已變更，請重新拖曳");
  if (zone === "page") {
    if (asset.type !== "template") throw new Error("此區域只接受整站範本");
    const result = applySiteTemplate(project, {
      ...asset.meta.project,
      materialId: asset.id,
    });
    return {
      ...result,
      selectedId: result.pages[0].nodes[0]?.id || "",
      pageId: result.pages[0].id,
      message: "已新增 " + result.pages.length + " 個範本頁面",
    };
  }
  if (zone === "canvas") {
    const check = materialCompatibility(asset, null, "canvas");
    if (!check.allowed) throw new Error(check.reason);
    const p = clone(project),
      pg = p.pages.find((pg) => pg.id === pageId),
      n = materialNode(asset, p);
    pg.nodes.push(n);
    attribution(p, asset);
    const errors = validateProject(p);
    if (errors.length) throw new Error(errors.join("；"));
    return {
      project: p,
      selectedId: n.id,
      pageId,
      message: "已加入 " + asset.name,
    };
  }
  const original = findNode({ pages: [page] }, nodeId),
    source = original
      ? { ...original, locked: original.locked || lockedAncestor(page, nodeId) }
      : null,
    check = materialCompatibility(asset, source, zone);
  if (!check.allowed) throw new Error(check.reason);
  const p = clone(project),
    pg = p.pages.find((pg) => pg.id === pageId),
    n = findNode({ pages: [pg] }, nodeId),
    type = asset.type;
  let selectedId = n.id;
  if (zone === "background") setMaterialMedia(n.props,'backgroundImage',asset);
  else if (type === "motion") n.motion=motionFromMaterial(asset);
  else if (type === "surface") {
    if(asset.meta.pbr){const data=surfaceData({...asset.meta.pbr,name:asset.name});if(!data)throw new Error('材質貼圖不完整');n.props.pbr=data;delete n.props.surface;}
    else{n.props.surface=asset.meta.id;delete n.props.pbr;}
  }
  else if (type === "font") {
    n.style.fontFamily = `"${asset.meta.family || (asset.id === "font-inter" ? "Inter Variable" : "Noto Sans TC Variable")}", "Noto Sans TC Variable",sans-serif`;
    p.settings.fontCss = [
      ...new Set([...(p.settings.fontCss || []), asset.path]),
    ];
  } else if (type === "hdri") n.props.environment = asset.path;
  else if (containers.includes(n.type)) {
    const child = materialNode(asset, p);
    if (n.props.layout === "free") {
      const width =
          type === "icon" ? 64 : Math.min(420, n.props.designWidth || 1000),
        height = type === "icon" ? 64 : type === "block" ? 240 : 260;
      child.props.frame = {
        x: Math.max(0, Math.min((n.props.designWidth || 1200) - width, x ?? 40)),
        y: Math.max(0, y ?? 40),
        width,
        height,
        rotation: 0,
      };
      if (["video", "sequence", "product"].includes(child.type))
        child.props.height = height;
      n.props.freeHeight = Math.max(
        n.props.freeHeight || 600,
        child.props.frame.y + height + 24,
      );
    }
    n.children.push(child);
    selectedId = child.id;
  } else if (["carousel", "gallery"].includes(n.type)) {
    if (n.type === "gallery")
      n.props.images = [
        ...(n.props.images || []),
        { src: asset.path, alt: asset.name },
      ];
    else {
      const slides=n.props.slides || [],index=zone==='append'?slides.length:itemIndex??0;
      if(!Number.isInteger(index)||index<0||(zone!=='append'&&index>=Math.max(1,slides.length)))throw Error('輪播頁已變更，請重新拖曳');
      const slide=slides[index] || (n.props.photoOnly
        ? { imageFit: 'contain' }
        : {title:asset.name,description:'',model:'edge',tone:'light',button:'了解更多',href:'#'});
      setMaterialMedia(slide,'image',asset);slide.imageAlt=asset.name;
      if(index===slides.length)slides.push(slide);n.props.slides=slides;
    }
  } else if (n.type === "button" && type === "icon"){
    setMaterialMedia(n.props,'iconSrc',asset);
  }
  else if (type === "model") {
    n.props.modelSrc = asset.meta.modelSrc || "";
    n.props.model = asset.meta.model || "edge";
  } else if (type === "sequence") n.props.frames = clone(asset.meta.frames);
  else {
    setMaterialMedia(n.props,'src',asset);
    n.props.alt = asset.name;
    n.props.sourceAssetId = asset.id;
  }
  attribution(p, asset);
  const errors = validateProject(p);
  if (errors.length) throw new Error(errors.join("；"));
  return {
    project: p,
    selectedId,
    pageId,
    message: check.action + "：" + asset.name,
  };
}
export function convertFree(project, pageId, id, measurements) {
  const p = clone(project),
    pg = p.pages.find((pg) => pg.id === pageId),
    n = findNode({ pages: [pg] }, id);
  if (
    !n ||
    n.locked || lockedAncestor(pg, id) ||
    !containers.includes(n.type) ||
    n.children.some((c) => c.locked)
  )
    throw new Error("請選取未鎖定的區塊或區域");
  if (n.props.layout === "free") {
    delete n.props.layout;
    return p;
  }
  if (
    !measurements ||
    !Number.isFinite(measurements.width) ||
    measurements.width < 50
  )
    throw new Error("請等待畫布載入");
  n.props.layout = "free";
  n.props.designWidth = measurements.width;
  n.props.freeHeight = Math.max(200, measurements.height || 600);
  for (const child of n.children) {
    const f = frameValue(measurements.children?.[child.id]);
    if (f) child.props.frame = f;
  }
  return p;
}
export function applyFrames(project, pageId, changes) {
  const p = clone(project),
    page = p.pages.find((pg) => pg.id === pageId);
  if (!page || !Array.isArray(changes) || changes.length > 100)
    throw new Error("編輯資料不正確");
  for (const c of changes) {
    const n = findNode({ pages: [page] }, c.id),
      parent = parentOf(page, c.id),
      frame = frameValue(c.frame);
    if (
      !n ||
      n.locked ||
      !parent ||
      parent.locked || lockedAncestor(page, c.id) ||
      parent.props.layout !== "free" ||
      !frame
    )
      throw new Error("只能移動自由區內未鎖定的物件");
    if (c.base && JSON.stringify(n.props.frame) !== JSON.stringify(c.base))
      throw new Error("物件已在其他操作中變更，請重試");
    n.props.frame = frame;
    if (["video", "sequence", "product"].includes(n.type))
      n.props.height = frame.height;
    parent.props.freeHeight = Math.max(
      parent.props.freeHeight || 600,
      frame.y + frame.height + 20,
    );
  }
  return p;
}
export function applyFlowTextSize(project, pageId, { id, breakpoint, base, size }) {
  const p = clone(project);
  const page = p.pages.find(pg => pg.id === pageId);
  const node = page && findNode({ pages: [page] }, id);
  if (!node || !["heading", "text"].includes(node.type) || node.locked || lockedAncestor(page, id)) {
    throw new Error("請選取未鎖定的文字方塊");
  }
  if (parentOf(page, id)?.props.layout === "free" && frameValue(node.props.frame)) {
    throw new Error("自由排版的文字方塊請使用自由區尺寸");
  }
  if (!["desktop", "tablet", "mobile"].includes(breakpoint) && !p.settings.breakpoints?.some(b => b.id === breakpoint)) {
    throw new Error("無法套用文字方塊尺寸，請確認目前的裝置尺寸");
  }
  const fields = Object.keys(size || {});
  if (!fields.length || (fields.includes("maxWidth") && size.maxWidth !== size.width) ||
    fields.some(key => !["width", "minHeight", "maxWidth"].includes(key) ||
    !Number.isFinite(size[key]) || size[key] < 12 || size[key] > 20000)) {
    throw new Error("文字方塊尺寸不正確");
  }
  const previous = breakpoint === "desktop" ? node.style : node.responsive?.[breakpoint];
  if (base && fields.some(key => (previous?.[key] ?? null) !== (base[key] ?? null))) {
    throw new Error("文字方塊已在其他操作中變更，請重試");
  }
  if (breakpoint === "desktop") Object.assign(node.style, size);
  else {
    node.responsive ??= {};
    node.responsive[breakpoint] = { ...previous, ...size };
  }
  return p;
}
export function snapFrame(frame, siblings = [], enabled = true) {
  const f = { ...frame },
    guides = [];
  if (!enabled) return { frame: f, guides };
  const xs = [
      0,
      ...siblings.flatMap((s) => [s.x, s.x + s.width / 2, s.x + s.width]),
    ],
    ys = [
      0,
      ...siblings.flatMap((s) => [s.y, s.y + s.height / 2, s.y + s.height]),
    ];
  for (const [key, size, targets] of [
    ["x", "width", xs],
    ["y", "height", ys],
  ]) {
    let best = 7,
      delta = 0,
      line;
    for (const pos of [f[key], f[key] + f[size] / 2, f[key] + f[size]])
      for (const target of targets) {
        const distance = target - pos;
        if (Math.abs(distance) < best) {
          best = Math.abs(distance);
          delta = distance;
          line = target;
        }
      }
    if (line !== undefined) {
      f[key] += delta;
      guides.push({ axis: key, position: line });
    } else f[key] = Math.round(f[key] / 8) * 8;
  }
  return { frame: f, guides };
}
export function alignFree(project, pageId, ids, action) {
  const pg = project.pages.find((p) => p.id === pageId),
    nodes = ids.map((id) => findNode({ pages: [pg] }, id)),
    parent = parentOf(pg, ids[0]);
  if (
    nodes.length < 2 ||
    nodes.some(
      (n) => !n || n.locked || parentOf(pg, n.id)?.id !== parent?.id,
    ) ||
    parent?.props.layout !== "free"
  )
    throw new Error("請選取同一自由區中的兩個以上物件");
  const frames = nodes.map((n) => frameValue(n.props.frame));
  if (frames.some((f) => !f)) throw new Error("請先設定物件位置");
  const minX = Math.min(...frames.map((f) => f.x)),
    maxX = Math.max(...frames.map((f) => f.x + f.width)),
    minY = Math.min(...frames.map((f) => f.y)),
    maxY = Math.max(...frames.map((f) => f.y + f.height));
  if (action === "distribute-x" || action === "distribute-y") {
    const axis = action === "distribute-x" ? "x" : "y",
      size = axis === "x" ? "width" : "height",
      sorted = nodes
        .map((n, i) => ({ n, f: frames[i] }))
        .sort((a, b) => a.f[axis] - b.f[axis]),
      start = sorted[0].f[axis],
      end = sorted.at(-1).f[axis] + sorted.at(-1).f[size],
      gap =
        (end - start - sorted.reduce((s, r) => s + r.f[size], 0)) /
        (sorted.length - 1);
    let pos = start;
    return applyFrames(
      project,
      pageId,
      sorted.map(({ n, f }) => {
        const change = { id: n.id, frame: { ...f, [axis]: pos } };
        pos += f[size] + gap;
        return change;
      }),
    );
  }
  return applyFrames(
    project,
    pageId,
    nodes.map((n, i) => {
      const f = { ...frames[i] };
      if (action === "left") f.x = minX;
      if (action === "center-x") f.x = (minX + maxX - f.width) / 2;
      if (action === "right") f.x = maxX - f.width;
      if (action === "top") f.y = minY;
      if (action === "center-y") f.y = (minY + maxY - f.height) / 2;
      if (action === "bottom") f.y = maxY - f.height;
      return { id: n.id, frame: f };
    }),
  );
}
