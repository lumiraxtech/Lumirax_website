import {ArrowDown, ArrowUp} from "lucide-react";
import type {Project} from "../shared/types";
import {defaultFooterLayout, footerSections, lumiraxFooterSettings, type FooterLayout} from "../shared/lumirax-footer";
import {LumiraxFooter} from "../site/LumiraxChrome";
import {NumberField, Select} from "./Fields";

type Props = {
  project: Project;
  change: (update: (project: Project) => void) => void;
};

export function FooterLayoutEditor({project, change}: Props) {
  const {layout} = lumiraxFooterSettings(project);
  const updateLayout = (patch: Partial<FooterLayout>) => change(draft => {
    const {layout: current} = lumiraxFooterSettings(draft);
    draft.settings.lumiraxFooter = {...draft.settings.lumiraxFooter, layout: {...current, ...patch}};
  });
  const move = (index: number, offset: number) => {
    const order = [...layout.order];
    const [section] = order.splice(index, 1);
    order.splice(index + offset, 0, section);
    updateLayout({order});
  };
  const hasCustomLayout = JSON.stringify(layout) !== JSON.stringify(defaultFooterLayout);

  return <div className="footer-layout-editor">
    <section aria-label="頁尾排版設定">
      <h3>區塊順序</h3>
      <ol className="footer-layout-order">
        {layout.order.map((section, index) => (
          <li key={section}>
            <span>{footerSections[section]}</span>
            <button type="button" className="small-button" aria-label={`上移${footerSections[section]}`}
              disabled={index === 0} onClick={() => move(index, -1)}><ArrowUp size={15}/></button>
            <button type="button" className="small-button" aria-label={`下移${footerSections[section]}`}
              disabled={index === layout.order.length - 1} onClick={() => move(index, 1)}><ArrowDown size={15}/></button>
          </li>
        ))}
      </ol>
      <Select label="對齊" value={layout.alignment}
        options={[["default", "原版配置"], ["start", "靠左"], ["center", "置中"], ["end", "靠右"]]}
        onChange={value => updateLayout({alignment: value as FooterLayout["alignment"]})}/>
      <Select label="標誌與聯絡資訊" value={layout.contactArrangement}
        options={[["stacked", "上下排列"], ["side-by-side", "寬度足夠時並排"]]}
        onChange={value => updateLayout({contactArrangement: value as FooterLayout["contactArrangement"]})}/>
      <Select label="頁尾留白與間距" value={layout.spacing}
        options={[["default", "原版配置"], ["compact", "緊湊"], ["spacious", "寬敞"]]}
        onChange={value => updateLayout({spacing: value as FooterLayout["spacing"]})}/>
      <NumberField label="標誌寬度（px）" min={80} max={320} value={layout.logoWidth}
        onChange={logoWidth => updateLayout({logoWidth})}/>
      <button type="button" className="small-button" disabled={!hasCustomLayout}
        onClick={() => updateLayout(defaultFooterLayout)}>還原預設排版</button>
    </section>
    <section aria-label="頁尾即時預覽">
      <h3>即時預覽</h3>
      <div className="site-lumirax footer-layout-preview" inert>
        <LumiraxFooter project={project} link={path => path}/>
      </div>
    </section>
  </div>;
}
