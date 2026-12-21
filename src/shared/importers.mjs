import { uid } from "./core.mjs";
export function parseCsv(source) {
  if (typeof source !== "string" || source.length > 2_000_000)
    throw new Error("CSV 不得超過 2 MB");
  const rows = [];
  let row = [],
    value = "",
    quoted = false;
  source = source.replace(/^\uFEFF/, "");
  for (let i = 0; i < source.length; i++) {
    const c = source[i];
    if (c === '"') {
      if (quoted && source[i + 1] === '"') {
        value += '"';
        i++;
      } else quoted = !quoted;
    } else if (c === "," && !quoted) {
      row.push(value);
      value = "";
    } else if ((c === "\n" || c === "\r") && !quoted) {
      if (c === "\r" && source[i + 1] === "\n") i++;
      row.push(value);
      if (row.some(Boolean)) rows.push(row);
      row = [];
      value = "";
    } else value += c;
  }
  if (quoted) throw new Error("CSV 引號未結束");
  row.push(value);
  if (row.some(Boolean)) rows.push(row);
  if (rows.length < 2 || rows.length > 10001)
    throw new Error("CSV 需有標題列及 1–10000 筆資料");
  const fields = rows.shift().map((s) => s.trim());
  if (
    fields.length > 50 ||
    new Set(fields).size !== fields.length ||
    fields.some((f) => !/^[a-z][a-zA-Z0-9_]{0,40}$/.test(f))
  )
    throw new Error("欄位名稱需唯一，並使用英文、數字及底線");
  if (rows.some((r) => r.length !== fields.length))
    throw new Error("CSV 每列的欄位數量須一致");
  return {
    fields,
    items: rows.map((row) =>
      Object.fromEntries([
        ["id", uid("item")],
        ...fields
          .filter((f) => f !== "id")
          .map((f) => [f, row[fields.indexOf(f)]]),
      ]),
    ),
  };
}
export function exportCsv(collection) {
  const fields = ["id", ...collection.fields.filter((f) => f !== "id")],
    escape = (v) =>
      '"' +
      String(v ?? "")
        .replace(/^[=+\-@\t\r]/, "'$&")
        .replaceAll('"', '""') +
      '"';
  return (
    "\uFEFF" +
    [
      fields,
      ...collection.items.map((item) => fields.map((f) => item[f] ?? "")),
    ]
      .map((row) => row.map(escape).join(","))
      .join("\r\n")
  );
}
