export function formFields(fields = []) {
  if (!Array.isArray(fields) || fields.length > 20)
    throw new Error("自訂表單最多 20 個欄位");
  const names = new Set([
    "name",
    "email",
    "company",
    "message",
    "website",
    "page",
    "formId",
  ]);
  for (const field of fields) {
    if (
      !field ||
      typeof field !== "object" ||
      !/^field_[a-z0-9_]{1,35}$/.test(field.name) ||
      names.has(field.name) ||
      typeof field.label !== "string" ||
      !field.label.trim() ||
      field.label.length > 120 ||
      !["text", "email", "number", "select", "checkbox", "textarea"].includes(
        field.type,
      )
    )
      throw new Error("欄位需有唯一 field_ 名稱、標題與支援的類型");
    if (
      field.type === "select" &&
      (!Array.isArray(field.options) ||
        !field.options.length ||
        field.options.length > 30 ||
        field.options.some(
          (s) => typeof s !== "string" || !s || s.length > 100,
        ))
    )
      throw new Error("下拉選單需有 1–30 個選項");
    names.add(field.name);
  }
  return fields;
}
export function formValues(fields, body) {
  const result = {};
  for (const field of formFields(fields)) {
    const raw = body[field.name],
      value =
        field.type === "checkbox"
          ? raw === true || raw === "on"
          : typeof raw === "string"
            ? raw.trim()
            : "";
    if (field.required && (value === "" || value === false))
      throw new Error("請填寫" + field.label);
    if (typeof value === "string" && value.length > 2000)
      throw new Error(field.label + "不得超過 2000 字");
    if (
      value &&
      field.type === "email" &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
    )
      throw new Error(field.label + "需為有效電子郵件");
    if (value && field.type === "number" && !Number.isFinite(Number(value)))
      throw new Error(field.label + "需為數值");
    if (value && field.type === "select" && !field.options.includes(value))
      throw new Error(field.label + "選項不正確");
    result[field.name] = { label: field.label, value };
  }
  return result;
}
