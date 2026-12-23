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

export const footerSections = {
  message: "標語與行動按鈕",
  details: "公司資訊與導覽",
  legal: "版權與底部連結",
} as const;

export type FooterSection = keyof typeof footerSections;
export type FooterLayout = {
  order: FooterSection[];
  alignment: "default" | "start" | "center" | "end";
  contactArrangement: "stacked" | "side-by-side";
  spacing: "default" | "compact" | "spacious";
  logoWidth: number;
};

export const defaultFooterLayout: FooterLayout = {
  order: ["message", "details", "legal"],
  alignment: "default",
  contactArrangement: "stacked",
  spacing: "default",
  logoWidth: 210,
};

export function isFooterOrder(order: unknown): order is FooterSection[] {
  return Array.isArray(order)
    && order.length === defaultFooterLayout.order.length
    && defaultFooterLayout.order.every(section => order.includes(section));
}

export function moveFooterSection(order: FooterSection[], from: number, to: number) {
  const updated = [...order];
  const [section] = updated.splice(from, 1);
  updated.splice(to, 0, section);
  return updated;
}

export function updateFooterLayout(project: Project, patch: Partial<FooterLayout>) {
  const {layout} = lumiraxFooterSettings(project);
  project.settings.lumiraxFooter = {...project.settings.lumiraxFooter, layout: {...layout, ...patch}};
}

export function orderedFooterNavigation(project: Project) {
  const menu = (project.settings.navigation || []) as Array<{
    label: string;
    href: string;
    groups?: Array<{items: Array<{label: string; href: string}>}>;
  }>;
  const remaining = new Map(menu.filter(item => item.href !== "/").map(item => [item.href, item]));
  const saved = project.settings.lumiraxFooter?.navigationOrder;
  const ordered = [];
  if (Array.isArray(saved)) for (const href of saved) {
    const item = remaining.get(href);
    if (!item) continue;
    ordered.push(item);
    remaining.delete(href);
  }
  return [...ordered, ...remaining.values()];
}

export type LumiraxFooterSettings = typeof defaults & {
  showNavigation: boolean;
  showNavigationChildren: boolean;
  layout: FooterLayout;
};

export function lumiraxFooterSettings(project: Project): LumiraxFooterSettings {
  const saved = project.settings.lumiraxFooter;
  const result = { ...defaults };
  for (const key of Object.keys(defaults) as (keyof typeof defaults)[]) {
    if (typeof saved?.[key] === "string") result[key] = saved[key];
  }
  const layout = saved?.layout;
  const order = Array.isArray(layout?.order)
    ? defaultFooterLayout.order.filter(section => layout.order.includes(section))
    : [];
  order.sort((a, b) => layout.order.indexOf(a) - layout.order.indexOf(b));
  for (const section of defaultFooterLayout.order) {
    if (!order.includes(section)) order.push(section);
  }
  return {
    ...result,
    showNavigation: saved?.showNavigation !== false,
    showNavigationChildren: saved?.showNavigationChildren !== false,
    layout: {
      order,
      alignment: ["start", "center", "end"].includes(layout?.alignment) ? layout.alignment : "default",
      contactArrangement: layout?.contactArrangement === "side-by-side" ? "side-by-side" : "stacked",
      spacing: ["compact", "spacious"].includes(layout?.spacing) ? layout.spacing : "default",
      logoWidth: Number.isFinite(layout?.logoWidth)
        ? Math.max(80, Math.min(320, Math.round(layout.logoWidth)))
        : defaultFooterLayout.logoWidth,
    },
  };
}
