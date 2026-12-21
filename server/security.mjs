import { DOMParser, XMLSerializer } from "@xmldom/xmldom";
import { resolve, sep } from "node:path";
export function validateGlb(bytes) {
  if (
    bytes.length < 20 ||
    bytes.readUInt32LE(0) !== 0x46546c67 ||
    bytes.readUInt32LE(4) !== 2 ||
    bytes.readUInt32LE(8) !== bytes.length
  )
    throw new Error("GLB 檔頭或長度不正確");
  const length = bytes.readUInt32LE(12);
  if (bytes.readUInt32LE(16) !== 0x4e4f534a || 20 + length > bytes.length)
    throw new Error("GLB JSON 區塊不正確");
  let json;
  try {
    json = JSON.parse(
      bytes
        .subarray(20, 20 + length)
        .toString("utf8")
        .trim(),
    );
  } catch {
    throw new Error("GLB JSON 無法讀取");
  }
  if (!Array.isArray(json.meshes) || !json.meshes.length)
    throw new Error("GLB 未包含可顯示模型");
  if (
    (json.extensionsRequired || []).some((v) =>
      [
        "KHR_draco_mesh_compression",
        "EXT_meshopt_compression",
        "KHR_texture_basisu",
      ].includes(v),
    )
  )
    throw new Error("請先輸出未壓縮且內嵌貼圖的 GLB");
  const scan = (value) => {
    if (!value || typeof value !== "object") return;
    for (const [key, v] of Object.entries(value)) {
      if (
        key === "uri" &&
        (typeof v !== "string" ||
          !/^data:(image\/(png|jpeg|webp)|application\/octet-stream);base64,[A-Za-z0-9+/=]+$/.test(
            v,
          ))
      )
        throw new Error("GLB 不得參照外部檔案或網路資源");
      if (typeof v === "object") scan(v);
    }
  };
  scan(json);
  return { meshes: json.meshes.length, embedded: true };
}
export function confinedPath(root, path) {
  const base = resolve(root),
    target = resolve(base, "." + path);
  if (target !== base && !target.startsWith(base + sep))
    throw new Error("路徑超出素材目錄");
  return target;
}
export function sanitizeSvg(input) {
  if (input.length > 2_000_000 || /<!DOCTYPE|<!ENTITY/i.test(input))
    throw new Error("不支援此 SVG 格式");
  let malformed = false;
  const doc = new DOMParser({
    onError: () => {
      malformed = true;
    },
  }).parseFromString(input, "image/svg+xml");
  if (malformed || doc.documentElement?.localName !== "svg")
    throw new Error("SVG 結構不正確");
  const tags = new Set([
    "svg",
    "g",
    "path",
    "rect",
    "circle",
    "ellipse",
    "line",
    "polyline",
    "polygon",
    "defs",
    "linearGradient",
    "radialGradient",
    "stop",
    "clipPath",
    "mask",
    "title",
    "desc",
    "text",
    "tspan",
    "use",
    "animate",
    "animateTransform",
  ]);
  const attrs = new Set([
    "xmlns",
    "viewBox",
    "width",
    "height",
    "x",
    "y",
    "x1",
    "y1",
    "x2",
    "y2",
    "cx",
    "cy",
    "r",
    "rx",
    "ry",
    "d",
    "points",
    "fill",
    "stroke",
    "stroke-width",
    "stroke-linecap",
    "stroke-linejoin",
    "fill-rule",
    "clip-rule",
    "opacity",
    "fill-opacity",
    "stroke-opacity",
    "transform",
    "id",
    "offset",
    "stop-color",
    "stop-opacity",
    "gradientUnits",
    "gradientTransform",
    "clip-path",
    "mask",
    "font-size",
    "font-family",
    "font-weight",
    "text-anchor",
    "href",
    "attributeName","attributeType","type","from","to","by","values","dur","begin","repeatCount","keyTimes","keySplines","calcMode","additive","accumulate","stroke-dasharray","stroke-dashoffset",
  ]);
  let animations=0;
  function visit(el) {
    if (!tags.has(el.localName))
      throw new Error(`SVG 含不允許的元素：${el.localName}`);
    if(['animate','animateTransform'].includes(el.localName)){
      if(++animations>48)throw new Error('SVG 動畫數量過多');
      const name=el.getAttribute('attributeName'),transform=el.localName==='animateTransform';
      const numeric=['x','y','x1','x2','y1','y2','cx','cy','r','rx','ry','width','height','opacity','fill-opacity','stroke-opacity','stroke-width','stroke-dashoffset'];
      if(transform?(name!=='transform'||!['translate','scale','rotate','skewX','skewY'].includes(el.getAttribute('type'))):!['fill','stroke',...numeric].includes(name))throw new Error('SVG 動畫只能調整顏色、幾何或透明度');
      const time=(value,min,max)=>{if(!/^\d+(?:\.\d+)?(?:ms|s)$/.test(value))return false;const seconds=parseFloat(value)/(value.endsWith('ms')?1000:1);return seconds>=min&&seconds<=max;};
      if(!time(el.getAttribute('dur'),0.1,60)||(el.hasAttribute('begin')&&!time(el.getAttribute('begin'),0,60)))throw new Error('SVG 動畫時間不正確');
      if(el.hasAttribute('repeatCount')&&!/^(?:indefinite|[1-9]\d{0,2})$/.test(el.getAttribute('repeatCount')))throw new Error('SVG 動畫次數不正確');
      for(const key of ['from','to','by','values'])if(el.hasAttribute(key)){
        const value=el.getAttribute(key);const paint=!transform&&['fill','stroke'].includes(name);
        if(paint?!value.split(';').every(v=>/^(?:#[a-f0-9]{3,8}|none|currentColor)$/i.test(v.trim())):!value||value.length>10000||!/^[0-9+.,;\s%eE-]+$/.test(value))throw new Error('SVG 動畫值不正確');
      }
      if(el.hasAttribute('keyTimes')){const values=el.getAttribute('keyTimes').split(';').map(Number);if(values.some((v,i)=>!Number.isFinite(v)||v<0||v>1||(i>0&&v<values[i-1])))throw new Error('SVG 動畫時間點不正確');}
      if(el.hasAttribute('calcMode')&&!['linear','discrete','paced','spline'].includes(el.getAttribute('calcMode')))throw new Error('SVG 動畫插值不正確');
    }
    for (const a of Array.from(el.attributes || [])) {
      if (a.name === "xmlns" && a.value === "http://www.w3.org/2000/svg")
        continue;
      if (
        !attrs.has(a.name) ||
        /[<>]|javascript:|data:|https?:|expression\s*\(/i.test(a.value) ||
        /url\s*\((?!#[\w-]+\))/i.test(a.value) ||
        (a.name === "href" && !/^#[\w-]+$/.test(a.value))
      )
        throw new Error("SVG 含外部資源或不允許的屬性");
    }
    for (const child of Array.from(el.childNodes))
      if (child.nodeType === 1) visit(child);
  }
  visit(doc.documentElement);
  return new XMLSerializer().serializeToString(doc);
}
export function validateSubmission(body) {
  const data = {};
  for (const [key, max] of [
    ["name", 120],
    ["email", 254],
    ["company", 180],
    ["message", 5000],
  ]) {
    if (typeof body[key] !== "string" || body[key].length > max)
      throw new Error("表單欄位格式不正確");
    data[key] = body[key].trim();
  }
  if (
    !data.name ||
    !data.message ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)
  )
    throw new Error("請填寫姓名、有效電子郵件與需求內容");
  if (body.website) throw new Error("無法處理這次送出");
  return data;
}
