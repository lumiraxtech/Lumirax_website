import type { Project } from "./types";

const defaults = {
  title: "不拆、不接觸、無輻射，看見非金屬材料裡的智慧缺陷檢測方案",
  english: "Intelligent defect detection inside non-metallic materials using non-ionizing waves, without disassembly or contact.",
  actionLabel: "與洸研開始對話",
  actionHref: "/inquiry",
  logo: "",
  legalName: "洸研科技股份有限公司",
  notice: "本機設計預覽 · 示範內容待確認",
  privacyLabel: "隱私權條款",
  privacyHref: "/policy-privacy",
};

export type LumiraxFooterSettings = typeof defaults & { showNavigation: boolean };

export function lumiraxFooterSettings(project: Project): LumiraxFooterSettings {
  const saved = project.settings.lumiraxFooter;
  const result = { ...defaults };
  for (const key of Object.keys(defaults) as (keyof typeof defaults)[]) {
    if (typeof saved?.[key] === "string") result[key] = saved[key];
  }
  return { ...result, showNavigation: saved?.showNavigation !== false };
}
