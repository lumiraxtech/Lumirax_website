import {
  clone,
  remapNode,
  uid,
  validateProject,
  walk,
  safeLink,
} from "./core.mjs";
export function resolveNode(node, project, page, depth = 0) {
  if (depth > 16)
    return {
      ...node,
      type: "text",
      props: { text: "元件巢狀層級超出限制" },
      children: [],
    };
  let n = node;
  if (node.type === "component") {
    let base = project.components.find((c) => c.id === node.props.componentId);
    if (!base)
      return {
        ...node,
        type: "text",
        props: { text: "區塊主元件不存在" },
        children: [],
      };
    if (base.type === "component")
      base = resolveNode(base, project, page, depth + 1);
    const v = (project.settings.componentVariants?.[base.id] || []).find(
      (v) => v.id === node.props.variant,
    );
    n = {
      ...clone(base),
      id: node.id,
      name: node.name,
      style: { ...base.style, ...v?.style, ...node.style },
      props: { ...base.props, ...v?.props, ...node.props.overrides },
      motion: node.motion || base.motion,
    };
    walk(n.children, (c) => {
      c.id = node.id + "__" + c.id;
    });
  }
  const record =
    page.binding &&
    project.collections[page.binding.collection]?.items.find(
      (i) => i.id === page.binding.itemId,
    );
  if (record && n.bindings) {
    n = { ...n, props: { ...n.props } };
    for (const [prop, field] of Object.entries(n.bindings))
      if (record[field] !== undefined) n.props[prop] = record[field];
  }
  const localized =
    n.props.translations?.[page.locale || project.settings.locale];
  if (localized) n = { ...n, props: { ...n.props, ...localized } };
  return n;
}
export function responsiveStyle(node, project, width) {
  let result = { ...node.style };
  const points = [
    { id: "tablet", width: 1000 },
    { id: "mobile", width: 600 },
    ...(project.settings.breakpoints || []),
  ].sort((a, b) => b.width - a.width);
  for (const point of points)
    if (width < point.width)
      Object.assign(result, node.responsive?.[point.id] || {});
  return result;
}
export function instance(component) {
  return {
    id: uid(),
    name: component.name + " · 實例",
    type: "component",
    props: { componentId: component.id, variant: "", overrides: {} },
    style: {},
    children: [],
  };
}
export function detachComponent(project, componentId) {
  const detach = (nodes) => {
    for (let i = 0; i < nodes.length; i++) {
      if (
        nodes[i].type === "component" &&
        nodes[i].props.componentId === componentId
      ) {
        nodes[i] = resolveNode(nodes[i], project, {
          locale: project.settings.locale,
        });
      }
      detach(nodes[i].children || []);
    }
  };
  for (const page of project.pages) detach(page.nodes);
  project.components = project.components.map((component) => {
    if (component.id === componentId) return component;
    const nodes = [component];
    detach(nodes);
    return nodes[0];
  });
  project.components = project.components.filter((c) => c.id !== componentId);
  if (project.settings.componentVariants)
    delete project.settings.componentVariants[componentId];
}
/** @returns {any} */
export function templatePage(project, collection, item) {
  const itemId = item.id;
  return {
    id: uid("page"),
    name: item.title,
    slug: item.slug,
    locale: project.settings.locale,
    binding: { collection, itemId },
    seo: {
      title: item.title + "｜" + project.brand,
      description: item.description || "",
    },
    nodes: [
      {
        id: uid(),
        type: "section",
        name: "動態介紹頁",
        props: {},
        style: { padding: "80px 6%" },
        children: [
          {
            id: uid(),
            type: "heading",
            name: "集合標題",
            props: { text: item.title, level: 1 },
            bindings: { text: "title" },
            style: { fontSize: 64 },
            children: [],
          },
          {
            id: uid(),
            type: "text",
            name: "集合說明",
            props: { text: item.description || "" },
            bindings: { text: "description" },
            style: { fontSize: 22 },
            children: [],
          },
          {
            id: uid(),
            type: "text",
            name: "集合內文",
            props: { text: item.body || "" },
            bindings: { text: "body" },
            style: { fontSize: 18, maxWidth: 850 },
            children: [],
          },
        ],
      },
    ],
  };
}
function equal(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}
export function mergeDocuments(base, local, remote) {
  const conflicts = [];
  function merge(b, l, r, path) {
    if (equal(l, b)) return clone(r);
    if (equal(r, b) || equal(l, r)) return clone(l);
    if (
      l &&
      r &&
      typeof l === "object" &&
      typeof r === "object" &&
      !Array.isArray(l) &&
      !Array.isArray(r)
    ) {
      const out = {};
      for (const key of new Set([
        ...Object.keys(b || {}),
        ...Object.keys(l),
        ...Object.keys(r),
      ])) {
        const bv = b?.[key],
          lv = l[key],
          rv = r[key];
        if (lv === undefined && rv === undefined) continue;
        if (lv === undefined) {
          if (equal(rv, bv)) continue;
          conflicts.push(path + "." + key);
          continue;
        }
        if (rv === undefined) {
          if (equal(lv, bv)) continue;
          conflicts.push(path + "." + key);
          continue;
        }
        out[key] = merge(bv, lv, rv, path + "." + key);
      }
      return out;
    }
    if (
      Array.isArray(l) &&
      Array.isArray(r) &&
      [...l, ...r].every(
        (n) => n && typeof n === "object" && typeof n.id === "string",
      )
    ) {
      const bm = new Map((Array.isArray(b) ? b : []).map((n) => [n.id, n])),
        lm = new Map(l.map((n) => [n.id, n])),
        rm = new Map(r.map((n) => [n.id, n]));
      const oldOrder = (Array.isArray(b) ? b : []).map((n) => n.id),
        lo = l.map((n) => n.id),
        ro = r.map((n) => n.id);
      let order = equal(lo, oldOrder)
        ? ro
        : equal(ro, oldOrder) || equal(lo, ro)
          ? lo
          : null;
      if (!order) {
        const retained = oldOrder.filter((id) => lm.has(id) && rm.has(id));
        if (
          equal(
            lo.filter((id) => bm.has(id)),
            retained,
          ) &&
          equal(
            ro.filter((id) => bm.has(id)),
            retained,
          )
        )
          order = [...new Set([...lo, ...ro])];
        else {
          conflicts.push(path + ".順序");
          order = lo;
        }
      }
      const out = [];
      for (const id of new Set([...order, ...lm.keys(), ...rm.keys()])) {
        const bv = bm.get(id),
          lv = lm.get(id),
          rv = rm.get(id);
        if (!lv && !rv) continue;
        if (!lv) {
          if (!bv) out.push(clone(rv));
          else if (!equal(rv, bv)) conflicts.push(path + "." + id);
          continue;
        }
        if (!rv) {
          if (!bv) out.push(clone(lv));
          else if (!equal(lv, bv)) conflicts.push(path + "." + id);
          continue;
        }
        out.push(merge(bv, lv, rv, path + "." + id));
      }
      return out;
    }
    conflicts.push(path);
    return clone(l);
  }
  const project = merge(base, local, remote, "project");
  return { project, conflicts: [...new Set(conflicts)] };
}
export function validateExtension(manifest, project) {
  if (
    !manifest ||
    !/^[a-z][a-z0-9-]{2,60}$/.test(manifest.id) ||
    typeof manifest.name !== "string" ||
    !manifest.name.trim() || manifest.name.length>100 ||
    !Array.isArray(manifest.blocks) ||
    !manifest.blocks.length || manifest.blocks.some(b=>!b||typeof b!=="object"||typeof b.type!=="string") ||
    manifest.blocks.length > 30 ||
    !["MIT", "ISC", "CC0", "自有素材"].includes(manifest.license)
  )
    return ["擴充套件格式或授權不正確"];
  if ((manifest.permissions || []).length)
    return ["此版擴充套件不授予網路、檔案或帳號權限"];
  const p = clone(project);
  p.pages = [
    {
      id: "extension-validation",
      name: "套件檢查",
      slug: "",
      seo: { title: "", description: "" },
      nodes: manifest.blocks.map(remapNode),
    },
  ];
  p.components = [];
  return validateProject(p);
}
export function publicSearch(project, q) {
  const query = String(q).trim().toLowerCase().slice(0, 120);
  if (!query) return [];
  const rows = [];
  for (const page of project.pages) {
    if (page.accessDenied || page.seo.noindex) continue;
    const parts = [];
    const collect=(nodes,depth=0)=>{if(depth>20)return;for(const source of nodes){
      const n=resolveNode(source,project,page);if(n.hidden)continue;
      for (const key of ["text", "title", "description"])
        if (typeof n.props[key] === "string") parts.push(n.props[key]);
      for(const slide of n.props.slides||[])for(const key of ['title','description'])if(typeof slide[key]==='string')parts.push(slide[key]);
      collect(n.children||[],depth+1);
    }};collect(page.nodes);
    const body = parts.join(" ");
    if ((page.name + " " + body).toLowerCase().includes(query))
      rows.push({
        title: page.name,
        href: "/" + page.slug,
        snippet: body.slice(
          Math.max(0, body.toLowerCase().indexOf(query) - 35),
          Math.max(0, body.toLowerCase().indexOf(query) - 35) + 140,
        ),
      });
  }
  return rows.slice(0, 40);
}
export function validateRedirects(rows) {
  if (!Array.isArray(rows) || rows.length > 100) return false;
  const map = new Map();
  for (const row of rows) {
    if (
      !/^[a-z0-9-]+$/.test(row.from) ||
      !/^\/[a-z0-9-]*$/.test(row.to) ||
      ![301, 302].includes(row.status)
    )
      return false;
    if (map.has(row.from)) return false;
    map.set(row.from, row.to.slice(1));
  }
  for (const start of map.keys()) {
    const seen = new Set();
    let path = start;
    while (map.has(path)) {
      if (seen.has(path)) return false;
      seen.add(path);
      path = map.get(path);
    }
  }
  return true;
}
