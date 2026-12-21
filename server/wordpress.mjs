import { DOMParser } from "@xmldom/xmldom";
import { uid } from "../src/shared/core.mjs";
export function importWordPress(xml) {
  if (
    typeof xml !== "string" ||
    xml.length > 4_000_000 ||
    /<!DOCTYPE|<!ENTITY/i.test(xml)
  )
    throw new Error("WXR 檔案過大或包含不支援的實體");
  let invalid = false;
  const doc = new DOMParser({
    onError: () => {
      invalid = true;
    },
  }).parseFromString(xml, "application/xml");
  if (invalid || doc.documentElement.nodeName !== "rss")
    throw new Error("請選擇 WordPress WXR 匯出檔");
  const text = (el, tag) =>
    el.getElementsByTagName(tag)?.[0]?.textContent || "";
  const nodes = Array.from(doc.getElementsByTagName("item")).filter((el) =>
    ["post", "page"].includes(text(el, "wp:post_type")),
  );
  if (!nodes.length || nodes.length > 1000)
    throw new Error("WXR 需有 1–1000 篇文章或頁面");
  return {
    name: "WordPress 匯入",
    fields: ["title", "slug", "description", "body", "date", "category"],
    items: nodes.map((el, i) => {
      const raw = text(el, "content:encoded");
      const plain = raw
        .replace(/<script[\s\S]*?<\/script>/gi, "")
        .replace(/<style[\s\S]*?<\/style>/gi, "")
        .replace(/<[^>]*>/g, " ")
        .replace(/&nbsp;/g, " ")
        .replace(/\s+/g, " ")
        .trim();
      const slug = text(el, "wp:post_name");
      return {
        id: uid("wp"),
        title: text(el, "title").slice(0, 300),
        slug: /^[a-z0-9-]+$/.test(slug) ? slug : "wp-post-" + (i + 1),
        description: (text(el, "excerpt:encoded") || plain).slice(0, 250),
        body: plain,
        date: text(el, "wp:post_date").slice(0, 10),
        category: text(el, "category"),
      };
    }),
  };
}
