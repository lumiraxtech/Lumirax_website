export const productOperations = [
  ["rotate", "產品旋轉"],
  ["orbit", "鏡頭環繞"],
  ["explode", "零件分解"],
  ["explode-assemble", "分解後回組"],
  ["assemble", "零件組合"],
  ["sequence", "依序分解"],
  ["operate", "指定零件運作"],
];
export function productionPlan(prompt = "", options = {}) {
  if (typeof prompt !== "string" || prompt.length > 8000)
    throw new Error("描述需為 8000 字以內的文字");
  let operation = "rotate";
  if (/環繞|orbit|鏡頭繞/i.test(prompt)) operation = "orbit";
  if (/分解|explode|爆炸圖/i.test(prompt))
    operation = /回組|組回|復原|assemble/i.test(prompt)
      ? "explode-assemble"
      : /依序|逐一/.test(prompt)
        ? "sequence"
        : "explode";
  else if (/組合|組裝|assemble/i.test(prompt)) operation = "assemble";
  if (/運作|往復|活塞|齒輪|operate/i.test(prompt)) operation = "operate";
  const match = prompt.match(/(\d+(?:\.\d+)?)\s*(?:秒|seconds?|s\b)/i),
    distance = prompt.match(/(?:距離|distance)\s*[:：]?\s*(\d+(?:\.\d+)?)/i),
    degrees = prompt.match(/(\d+(?:\.\d+)?)\s*(?:度|°|degrees?)/i);
  const result = {
    operation,
    duration: match ? +match[1] : 4,
    distance: distance ? +distance[1] : 0.8,
    turns: degrees ? +degrees[1] / 360 : 1,
    fps: 24,
    width: 960,
    height: 540,
    axis: "radial",
    motionAxis: "z",
    angle: 360,
    translation: /往復|活塞/.test(prompt) ? 0.5 : 0,
    background: "#edf1f3",
    ...options,
  };
  if (!productOperations.some(([id]) => id === result.operation))
    throw new Error("不支援的產品動畫動作");
  for (const [key, min, max] of [
    ["duration", 0.25, 30],
    ["distance", 0, 4],
    ["turns", 0.05, 5],
    ["fps", 4, 30],
    ["width", 160, 1920],
    ["height", 90, 1920],
    ["angle", -1440, 1440],
    ["translation", 0, 3],
  ])
    if (!Number.isFinite(result[key]) || result[key] < min || result[key] > max)
      throw new Error("動畫參數超出範圍：" + key);
  if (
    result.width % 2 ||
    result.height % 2 ||
    !Number.isInteger(result.fps) ||
    result.width * result.height > 2_073_600
  )
    throw new Error("影片尺寸或影格率不正確");
  if (
    !["radial", "x", "y", "z"].includes(result.axis) ||
    !["x", "y", "z"].includes(result.motionAxis) ||
    !/^#[0-9a-f]{6}$/i.test(result.background)
  )
    throw new Error("動畫方向或背景不正確");
  if (
    result.parts !== undefined &&
    (!Array.isArray(result.parts) ||
      result.parts.length > 300 ||
      result.parts.some(
        (p) =>
          !p ||
          typeof p.id !== "string" ||
          p.id.length > 200 ||
          (p.translation !== undefined &&
            (!Number.isFinite(p.translation) || Math.abs(p.translation) > 3)) ||
          (p.enabled !== undefined && typeof p.enabled !== "boolean") ||
          (p.selected !== undefined && typeof p.selected !== "boolean") ||
          (p.direction &&
            (!Array.isArray(p.direction) ||
              p.direction.length !== 3 ||
              p.direction.some(
                (v) => !Number.isFinite(v) || Math.abs(v) > 10,
              ))) ||
          (p.rotationAxis && !["x", "y", "z"].includes(p.rotationAxis)) ||
          (p.angle !== undefined &&
            (!Number.isFinite(p.angle) || Math.abs(p.angle) > 1440)) ||
          (p.distanceScale !== undefined &&
            (!Number.isFinite(p.distanceScale) ||
              Math.abs(p.distanceScale) > 4)),
      ))
  )
    throw new Error("零件動作參數不正確");
  return result;
}
export function mediaPlan(prompt = "", options = {}) {
  if (typeof prompt !== "string" || prompt.length > 8000)
    throw new Error("描述需為 8000 字以內的文字");
  const duration = prompt.match(/(\d+(?:\.\d+)?)\s*秒/),
    motion = /縮小|zoom out/i.test(prompt)
      ? "zoom-out"
      : /向左|左移|pan left/i.test(prompt)
        ? "pan-left"
        : /向右|右移|pan right/i.test(prompt)
          ? "pan-right"
          : /靜止|固定鏡頭|still/i.test(prompt)
            ? "still"
            : "zoom-in";
  const result = {
    duration: duration ? +duration[1] : 4,
    width: 960,
    height: 540,
    fps: 24,
    motion,
    start: 0,
    speed: 1,
    brightness: 0,
    contrast: 1,
    saturation: 1,
    reverse: false,
    mute: true,
    caption: "",
    ...options,
  };
  for (const [key, min, max] of [
    ["duration", 0.25, 30],
    ["width", 160, 1920],
    ["height", 90, 1920],
    ["fps", 4, 30],
    ["start", 0, 36000],
    ["speed", 0.25, 4],
    ["brightness", -0.5, 0.5],
    ["contrast", 0.2, 3],
    ["saturation", 0, 3],
  ])
    if (!Number.isFinite(result[key]) || result[key] < min || result[key] > max)
      throw new Error("媒體參數不正確：" + key);
  if (
    result.width % 2 ||
    result.height % 2 ||
    result.width * result.height > 2_073_600 ||
    !Number.isInteger(result.fps) ||
    !["zoom-in", "zoom-out", "pan-left", "pan-right", "still"].includes(
      result.motion,
    ) ||
    typeof result.caption !== "string" ||
    result.caption.length > 500 ||
    typeof result.reverse !== "boolean" ||
    typeof result.mute !== "boolean"
  )
    throw new Error("影片尺寸、文字或鏡頭不正確");
  return result;
}
export function webGenerationBrief({ kind, prompt, references = [] }) {
  return [
    "請直接產生" +
      (kind === "video"
        ? "影片"
        : kind === "animated-image"
          ? "動態圖片／GIF"
          : "圖片") +
      "，不要只提供教學。",
    prompt,
    "參考素材：" + (references.map((a) => a.name).join("、") || "僅文字描述"),
    "保留參考產品的外觀與可見細節。不得把猜測的內部結構或運作方式當作實際工程資料。",
    "請保持原創，不複製第三方品牌、商標或既有範本的獨特內容。完成後下載原始結果，返回官網工作台匯入；保留生成來源資訊。",
  ].join("\n\n");
}
