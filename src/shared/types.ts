export type Motion = {
  name?: string;
  preset: string;
  trigger: "none" | "entrance" | "scroll" | "loop" | "hover" | "click";
  duration: number;
  delay: number;
  start: number;
  end: number;
  strength: number;
  easing: string;
  keyframes?: Record<string, number>[];
};
export type StudioNode = {
  id: string;
  name: string;
  type: string;
  props: Record<string, any>;
  style: Record<string, string | number>;
  responsive?: Record<string, Record<string, string | number>>;
  motion?: Motion;
  bindings?:Record<string,string>;
  hidden?: boolean;
  locked?: boolean;
  children: StudioNode[];
};
export type ComparisonTableData = {
  label: string;
  columns: string[];
  rows: string[][];
  emptyMessage?: string;
};
export type Page = {
  group?:string;
  id: string;
  name: string;
  slug: string;
  nodes: StudioNode[];
  seo: { title: string; description: string; noindex?: boolean };
  locale?: string;
  access?:"public"|"members"|"pro";
  accessDenied?:boolean;
  binding?:{collection:string;itemId:string};
  translationOf?:string;
  templateSource?:{group:string;assetId:string;originalSlug:string};
};
export type Project = {
  id: string;
  schemaVersion: number;
  name: string;
  brand: string;
  tagline: string;
  theme: {
    accent: string;
    dark: string;
    background: string;
    font: string;
    radius: number;
  };
  pages: Page[];
  collections: Record<
    string,
    { name: string; fields: string[]; items: Record<string, any>[] }
  >;
  components: StudioNode[];
  settings: {
    siteUrl: string;
    locale: string;
    favicon?: string;
    [k: string]: any;
  };
};
export type Asset = {
  id: string;
  name: string;
  type: string;
  category: string;
  tags: string;
  path: string;
  license: string;
  source: string;
  author: string;
  sha256: string;
  favorite: number;
  meta: Record<string, any>;
  designName?: string;
  designVariants?: {id:string;name:string;dynamic:boolean}[];
};
