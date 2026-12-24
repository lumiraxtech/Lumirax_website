import { useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Trash2,
  Eye,
  EyeOff,
  Lock,
  Unlock,
  ImagePlus,
  Plus,
  Scissors,
} from "lucide-react";
import type { StudioNode, Project, ComparisonTableData } from "../shared/types";
import { assetPath, MOTION_PRESETS, sampleMotion } from "../shared/core.mjs";
import { responsiveStyle } from "../shared/design.mjs";
import { formFields } from "../shared/forms.mjs";
import {youtubeVideoId} from '../shared/external-video.mjs';
import {
  Input,
  NumberField,
  Select,
  Toggle,
  TextArea,
  JsonField,
  Field,
} from "./Fields";
type Props = {
  node: StudioNode | null;
  project: Project;
  breakpoint: string;
  viewport: number;
  update: (fn: (n: StudioNode) => void) => void;
  freeTextFrame: { width: number; height: number } | null;
  resizeFreeText: (axis: "width" | "height", value: number) => void;
  remove: () => void;
  duplicate: () => void;
  move: (delta: number) => void;
  pickAsset: (field?: string, itemIndex?: number) => void;
  cropImage: () => void;
  makeComponent: () => void;
};

function ComparisonFields({table,onChange}: {table:ComparisonTableData; onChange:(table:ComparisonTableData)=>void}) {
  return <>
    <Input label="表格名稱" value={table.label} onChange={label=>onChange({...table,label})} />
    {table.emptyMessage !== undefined && (
      <Input label="無資料時的提示" value={table.emptyMessage} onChange={emptyMessage=>onChange({...table,emptyMessage})} />
    )}
    {table.columns.map((column,index)=>(
      <Input key={index} label={`第 ${index + 1} 欄標題`} value={column} onChange={value=>{
        const columns=[...table.columns];
        columns[index]=value;
        onChange({...table,columns});
      }} />
    ))}
    {table.rows.map((row,index)=>(
      <details key={index} className="inspector-group">
        <summary>{row[0] || `第 ${index + 1} 列`}</summary>
        {table.columns.map((column,cell)=>(
          <TextArea key={cell} label={column || `第 ${cell + 1} 欄`} value={row[cell]} onChange={value=>{
            const rows=[...table.rows];
            rows[index]=[...row];
            rows[index][cell]=value;
            onChange({...table,rows});
          }} />
        ))}
        {table.emptyMessage !== undefined && (
          <button type="button" className="small-button" onClick={()=>onChange({...table,rows:table.rows.filter((_,rowIndex)=>rowIndex!==index)})}>
            <Trash2 size={14} /> 移除這列
          </button>
        )}
      </details>
    ))}
    {table.emptyMessage !== undefined && (
      <button type="button" className="small-button" onClick={()=>onChange({...table,rows:[...table.rows,table.columns.map(()=>"")]})}>
        <Plus size={14} /> 新增資料列
      </button>
    )}
  </>;
}

export function Inspector({
  node: n,
  project,
  breakpoint,
  viewport,
  update,
  freeTextFrame,
  resizeFreeText,
  remove,
  duplicate,
  move,
  pickAsset,
  cropImage,
  makeComponent,
}: Props) {
  const [tab, setTab] = useState("content");
  if (!n)
    return (
      <aside className="inspector">
        <div className="panel-heading">屬性</div>
        <div className="inspector-empty">
          <div>↖</div>
          <strong>選取一個元素</strong>
          <p>在畫布或圖層中選取內容，開始調整設計。</p>
        </div>
      </aside>
    );
  const prop = (key: string, value: any) =>
    update((node) => {
      node.props[key] = value;
    });
  const setStyle = (key: string, value: string | number) =>
    update((node) => {
      if (breakpoint === "desktop") node.style[key] = value;
      else {
        node.responsive ??= {};
        node.responsive[breakpoint] ??= {};
        node.responsive[breakpoint][key] = value;
      }
    });
  const style = {...responsiveStyle(n, project, viewport), ...n.responsive?.[breakpoint]};
  const sizeValue = (value: string) => /^\d+(\.\d+)?$/.test(value.trim()) ? Number(value) : value;
  const setMotion = (key: string, value: any) =>
    update((node) => {
      node.motion ??= {
        preset: "rise",
        trigger: "entrance",
        duration: 900,
        delay: 0,
        start: 10,
        end: 85,
        strength: 1,
        easing: "smooth",
      };
      (node.motion as any)[key] = value;
      if(key==='preset'){delete node.motion.keyframes;delete node.motion.name;}
    });
  return (
    <aside className="inspector">
      <div className="panel-heading">
        <span>{n.type.toUpperCase()}</span>
        <span className="tiny-badge">
          {breakpoint === "desktop"
            ? "基礎"
            : breakpoint === "tablet"
              ? "平板"
              : "手機"}
        </span>
      </div>
      <div className="node-title">
        <input
          aria-label="圖層名稱"
          value={n.name}
          onChange={(e) =>
            update((node) => {
              node.name = e.target.value;
            })
          }
        />
        <div>
          <button title="複製元素" aria-label="複製元素" onClick={duplicate}>
            <Copy size={13} />
          </button>
          <button title="刪除元素" aria-label="刪除元素" onClick={remove}>
            <Trash2 size={13} />
          </button>
        </div>
      </div>
      <div className="inspector-tabs">
        {[
          ["content", "內容"],
          ["layout", "版面"],
          ["style", "樣式"],
          ["motion", "動態"],
        ].map(([id, label]) => (
          <button
            key={id}
            className={tab === id ? "active" : ""}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="inspector-scroll" key={n.id + tab}>
        {tab === "content" && (
          <>
            <div className="property-section">
              <span className="property-title">內容設定</span>
              {n.type === "component" && (
                <>
                  <Select
                    label="同步主元件"
                    value={n.props.componentId}
                    options={project.components.map((c) => [c.id, c.name])}
                    onChange={(v) => prop("componentId", v)}
                  />
                  <Select
                    label="元件變體"
                    value={n.props.variant || ""}
                    options={[
                      ["", "基礎"],
                      ...(
                        project.settings.componentVariants?.[
                          n.props.componentId
                        ] || []
                      ).map((v: any) => [v.id, v.name]),
                    ]}
                    onChange={(v) => prop("variant", v)}
                  />
                  <TextArea
                    label="實例文字覆寫"
                    value={n.props.overrides?.text || ""}
                    onChange={(text) =>
                      prop("overrides", { ...n.props.overrides, text })
                    }
                  />
                </>
              )}
              {n.type === "embed" && (
                <>
                  <TextArea
                    label="HTML / CSS / JavaScript（隔離執行）"
                    value={n.props.html || ""}
                    rows={12}
                    onChange={(v) => prop("html", v)}
                  />
                  <NumberField
                    label="區塊高度"
                    value={n.props.height || 350}
                    min={100}
                    max={1600}
                    onChange={(v) => prop("height", v)}
                  />
                  <p className="info-note">
                    程式在無母系統、檔案與網路權限的隔離框架執行。
                  </p>
                </>
              )}
              {n.type === "gallery" && (
                <JsonField
                  label="圖片清單（src／alt）"
                  value={n.props.images || []}
                  onApply={(v) => prop("images", v)}
                />
              )}
              {[
                "store",
                "member-area",
                "booking",
                "newsletter",
                "site-search",
              ].includes(n.type) && (
                <p className="info-note">
                  此區塊接到本機沙盒後端。資料在左側「商務與訪客」管理，請用預覽測試完整互動。
                </p>
              )}
              {["heading", "text", "button", "marquee"].includes(n.type) && (
                <TextArea
                  label="文字"
                  value={n.props.text}
                  onChange={(v) => prop("text", v)}
                />
              )}{" "}
              {n.props.layoutRole === "comparison-table" && n.props.table && (
                <ComparisonFields table={n.props.table} onChange={table=>prop("table",table)} />
              )}
              {n.type === "heading" && (
                <Select
                  label="標題層級"
                  value={n.props.level}
                  options={["1", "2", "3", "4", "5", "6"]}
                  onChange={(v) => prop("level", +v)}
                />
              )}{" "}
              {(n.type === "button" || n.type === "section" || n.type === "grid") && (
                <>
                  <Input
                    label={n.type === "button" ? "連結網址" : "整區連結"}
                    value={n.props.href}
                    onChange={(v) => prop("href", v)}
                    placeholder="/contact 或 https://…"
                  />
                  <Toggle
                    label="在新分頁開啟"
                    value={n.props.newTab}
                    onChange={(v) => prop("newTab", v)}
                  />
                </>
              )}
              {["image", "icon"].includes(n.type) && (
                <>
                  <button
                    className="asset-pick"
                    onClick={() => pickAsset("src")}
                  >
                    {n.props.src ? (
                      <img src={n.props.src} alt="已選素材" />
                    ) : (
                      <ImagePlus />
                    )}
                    <span>選擇素材</span>
                  </button>
                  {n.type === "image" && assetPath(n.props.src) && (
                    <button type="button" className="small-button" onClick={cropImage}>
                      <Scissors size={14}/> 裁切圖片
                    </button>
                  )}
                  <Input
                    label="素材路徑"
                    value={n.props.src}
                    onChange={(v) => prop("src", v)}
                  />
                  <Input
                    label="替代文字"
                    value={n.props.alt}
                    onChange={(v) => prop("alt", v)}
                  />
                  {n.type === "image" && (
                    <Select
                      label="圖片填滿方式"
                      value={style.objectFit || "cover"}
                      options={[
                        ["cover", "填滿圖片區域"],
                        ["contain", "顯示完整圖片"],
                        ["fill", "拉伸填滿"],
                        ["none", "維持原始尺寸"],
                        ["scale-down", "縮小以完整顯示"],
                      ]}
                      onChange={(v) => setStyle("objectFit", v)}
                    />
                  )}
                  {n.type==='image'&&project.settings.siteIdentity==='lumirax'&&n.props.layoutRole==='intro-image'&&(
                    <Select label="圖片色調" value={n.props.imageTone==='light'?'light':'original'} options={[["original","保留原色"],["light","淺霧藍"]]} onChange={v=>prop('imageTone',v)}/>
                  )}
                  {n.type === "image" && n.props.staticPoster && (
                    <Toggle label="顯示動畫播放與靜態切換" value={n.props.animationControls ?? false} onChange={v=>prop("animationControls",v)} />
                  )}
                  {n.type === "icon" && (
                    <NumberField
                      label="圖示大小"
                      value={n.props.size || 32}
                      onChange={(v) => prop("size", v)}
                      min={12}
                      max={160}
                    />
                  )}
                </>
              )}
              {["product", "scroll-product"].includes(n.type) && (
                <>
                  <button
                    className="small-button"
                    onClick={() => pickAsset("modelSrc")}
                  >
                    選擇或匯入 GLB 模型
                  </button>
                  <Input
                    label="GLB 素材路徑"
                    value={n.props.modelSrc || ""}
                    onChange={(v) => prop("modelSrc", v)}
                  />
                  {n.props.animateModel ? (
                    <>
                      <Input label="靜態預覽圖片路徑" value={n.props.modelPoster || ""} onChange={(v) => prop("modelPoster", v)} />
                      <Toggle label="開啟預覽時自動播放動畫" value={n.props.autoplay !== false} onChange={v=>prop("autoplay",v)} />
                    </>
                  ) : (
                    <>
                      <Select
                        label="原創產品模型"
                        value={n.props.model || "edge"}
                        options={[
                          ["edge", "EDGE 邊緣運算"],
                          ["sensor", "VISION 光學感測"],
                          ["controller", "CONTROL 模組控制"],
                          ...(n.type === "scroll-product" ? [["material-inspection", "亞太赫茲材料檢測"]] : []),
                        ]}
                        onChange={(v) => prop("model", v)}
                      />
                      {n.props.model === "material-inspection" && !n.props.modelSrc ? (
                        <Input label="靜態預覽圖片路徑" value={n.props.modelPoster || ""} onChange={(v) => prop("modelPoster", v)} />
                      ) : (
                        <>
                          <Input
                            label="金屬色彩"
                            value={n.props.color || "#b8c0cc"}
                            onChange={(v) => prop("color", v)}
                            type="color"
                          />
                          <NumberField
                            label="分解距離"
                            value={n.props.explode ?? 0.45}
                            step={0.05}
                            min={0}
                            max={2}
                            onChange={(v) => prop("explode", v)}
                          />
                        </>
                      )}
                    </>
                  )}
                  <button
                    className="small-button"
                    onClick={() => pickAsset("environment")}
                  >
                    選擇攝影棚光源
                  </button>
                  {n.props.environment && (
                    <small className="muted">
                      {n.props.environment.split("/").pop()}
                    </small>
                  )}
                  {n.type === "product" && !n.props.animateModel && (
                    <Toggle
                      label="緩慢旋轉"
                      value={n.props.rotate}
                      onChange={(v) => prop("rotate", v)}
                    />
                  )}
                </>
              )}
              {["scroll-product", "particles"].includes(n.type) && (
                <>
                  <Input
                    label="主標題"
                    value={n.props.title}
                    onChange={(v) => prop("title", v)}
                  />
                  <TextArea
                    label="說明文字"
                    value={n.props.description}
                    onChange={(v) => prop("description", v)}
                  />
                </>
              )}
              {n.type === "scroll-product" && (
                <>
                  <Toggle
                    label="深色場景"
                    value={n.props.dark}
                    onChange={(v) => prop("dark", v)}
                  />
                  <NumberField
                    label="滾動長度 px"
                    value={n.props.height || 2200}
                    min={1000}
                    max={6000}
                    onChange={(v) => prop("height", v)}
                  />
                </>
              )}
              {n.type === "particles" && (
                <>
                  <Input
                    label="上方標籤"
                    value={n.props.subtitle}
                    onChange={(v) => prop("subtitle", v)}
                  />
                  <Input
                    label="粒子色彩"
                    type="color"
                    value={n.props.color || "#5ed7dc"}
                    onChange={(v) => prop("color", v)}
                  />
                  <NumberField
                    label="粒子數量"
                    value={n.props.count || 3000}
                    min={500}
                    max={8000}
                    step={100}
                    onChange={(v) => prop("count", v)}
                  />
                  <NumberField
                    label="流動速度"
                    value={n.props.speed || 0.4}
                    min={0.05}
                    max={3}
                    step={0.05}
                    onChange={(v) => prop("speed", v)}
                  />
                </>
              )}
              {["product", "particles", "sequence", "video", "spacer"].includes(
                n.type,
              ) && !(n.type==='video'&&n.props.layoutRole==='principle-video'&&n.props.scrollScrub&&n.props.provider!=='youtube') && (
                <NumberField
                  label="高度 px"
                  value={n.props.height || 440}
                  min={20}
                  max={2000}
                  onChange={(v) => prop("height", v)}
                />
              )}
              {n.type === "grid" && n.props.layout !== "free" && (
                <Toggle label="自動橫向輪播" value={n.props.horizontalCarousel === true}
                  onChange={v => prop("horizontalCarousel", v)} />
              )}
              {n.type === "carousel" && (
                <>
                  <Toggle
                    label="純照片輪播"
                    value={n.props.photoOnly ?? false}
                    onChange={(v) => prop("photoOnly", v)}
                  />
                  {n.props.photoOnly && (
                    <>
                      <Input label="輪播名稱" value={n.props.label || ""} onChange={(v) => prop("label", v)} />
                      <Input label="尚未上傳照片時的文字" value={n.props.emptyText || ""} onChange={(v) => prop("emptyText", v)} />
                      <Toggle label="連續橫向播放" value={n.props.photoMarquee ?? false} onChange={(v) => prop("photoMarquee", v)} />
                      {n.props.photoMarquee && <Toggle label="顯示暫停按鈕" value={n.props.showPause !== false} onChange={v=>prop("showPause",v)}/>}
                    </>
                  )}
                  <Toggle
                    label="自動切換"
                    value={n.props.autoplay}
                    onChange={(v) => prop("autoplay", v)}
                  />
                  <NumberField
                    label={n.props.photoOnly && n.props.photoMarquee ? "每張通過時間 ms" : "切換間隔 ms"}
                    value={n.props.interval || 6000}
                    min={2000}
                    max={30000}
                    step={500}
                    onChange={(v) => prop("interval", v)}
                  />
                  {!n.props.photoOnly && <Select
                    label="過場效果"
                    value={n.props.transition || "fade"}
                    options={[
                      ["fade", "淡入"],
                      ["slide", "平移"],
                    ]}
                    onChange={(v) => prop("transition", v)}
                  />}
                  <div className="slide-editors">
                    {(n.props.slides || []).map((s: any, i: number) => (
                      <details key={i} open={i === 0}>
                        <summary>
                          {i + 1} · {n.props.photoOnly ? s.title || "照片" : s.eyebrow || "輪播"} <Chevron />
                        </summary>
                        {!n.props.photoOnly && <Input
                          label="標籤"
                          value={s.eyebrow}
                          onChange={(v) => updateSlide(i, "eyebrow", v)}
                        />}
                        <TextArea
                          label={n.props.photoOnly ? "照片說明" : "主標題"}
                          value={s.title}
                          onChange={(v) => updateSlide(i, "title", v)}
                          rows={2}
                        />
                        {n.props.photoOnly ? (
                          <button className="asset-pick" onClick={() => pickAsset("carouselImage", i)}>
                            {s.image ? <img src={s.image} alt="" /> : <ImagePlus />}
                            <span>從素材庫選擇第 {i + 1} 張照片</span>
                          </button>
                        ) : (
                          <>
                            <TextArea
                              label="說明"
                              value={s.description}
                              onChange={(v) => updateSlide(i, "description", v)}
                              rows={2}
                            />
                            <Toggle
                              label="顯示連結按鈕"
                              value={!s.hideButton}
                              onChange={(v) => updateSlide(i, "hideButton", !v)}
                            />
                            {n.props.layoutRole === "home-hero" && s.image && (
                              <>
                                <Select
                                  label="照片版面"
                                  value={s.imageLayout || "background"}
                                  options={[["background", "全幅背景"], ["split", "完整照片與文字分開"], ["side-cover", "右側滿版漸層"]]}
                                  onChange={(v) => updateSlide(i, "imageLayout", v)}
                                />
                                {s.imageLayout !== "split" && s.imageLayout !== "side-cover" && (
                                  <Toggle label="照片背景文字遮罩" value={s.photoOverlay ?? false} onChange={(v) => updateSlide(i, "photoOverlay", v)} />
                                )}
                              </>
                            )}
                            {!s.hideButton && (
                              <>
                                <Input label="按鈕文字" value={s.button} onChange={(v) => updateSlide(i, "button", v)} />
                                <Input label="按鈕連結" value={s.href} onChange={(v) => updateSlide(i, "href", v)} />
                              </>
                            )}
                            <Select
                              label="產品模型"
                              value={s.image ? "" : s.model}
                              options={[...(s.image ? [["", "目前使用圖片"]] : []), ["edge", "edge"], ["sensor", "sensor"], ["controller", "controller"]]}
                              onChange={(v) => {
                                if (v) update(node => {
                                  const slide = node.props.slides[i];
                                  slide.model = v;
                                  delete slide.image;
                                  delete slide.imageStaticPoster;
                                  delete slide.imageAlt;
                                });
                              }}
                            />
                          </>
                        )}
                        <Input label="輪播圖片" value={s.image||''} onChange={v=>update(node=>{const slide=node.props.slides[i];slide.image=v;delete slide.imageStaticPoster;})} placeholder="從左側拖入圖片即可替換"/>
                        {s.image&&<>
                          <Input label="圖片替代文字" value={s.imageAlt||''} onChange={v=>updateSlide(i,'imageAlt',v)}/>
                          {s.imageLayout !== "split" && s.imageLayout !== "side-cover" && <Select label="圖片填滿方式" value={s.imageFit||(n.props.photoOnly?'contain':'cover')} options={[["cover","填滿圖片區域"],["contain","顯示完整圖片"]]} onChange={v=>updateSlide(i,'imageFit',v)}/>}
                        </>}
                        {!n.props.photoOnly && <Select
                          label="色調"
                          value={s.tone}
                          options={[
                            ["light", "淺色"],
                            ["dark", "深色"],
                          ]}
                          onChange={(v) => updateSlide(i, "tone", v)}
                        />}
                        <div className="row-buttons">
                          <button
                            onClick={() =>
                              update((node) => {
                                if (i > 0)
                                  [
                                    node.props.slides[i - 1],
                                    node.props.slides[i],
                                  ] = [
                                    node.props.slides[i],
                                    node.props.slides[i - 1],
                                  ];
                              })
                            }
                          >
                            上移
                          </button>
                          <button
                            onClick={() =>
                              update((node) => {
                                if (node.props.photoOnly || node.props.slides.length > 1)
                                  node.props.slides.splice(i, 1);
                              })
                            }
                          >
                            刪除
                          </button>
                        </div>
                      </details>
                    ))}
                  </div>
                  <button
                    className="small-button"
                    onClick={() =>
                      update((node) => {
                        const slides = (node.props.slides ??= []);
                        slides.push(node.props.photoOnly
                          ? { title: "", imageFit: "contain" }
                          : { ...slides[0], title: "新的輪播內容" });
                      })
                    }
                  >
                    <Plus size={13} />
                    {n.props.photoOnly ? "新增照片" : "新增輪播"}
                  </button>
                </>
              )}
              {n.type === "collection" && (
                <>
                  <Select
                    label="來源集合"
                    value={n.props.collection}
                    options={Object.entries(project.collections).map(
                      ([k, c]) => [k, c.name],
                    )}
                    onChange={(v) => prop("collection", v)}
                  />
                  <Select
                    label="呈現方式"
                    value={n.props.layout || "cards"}
                    options={[
                      ["cards", "卡片網格"],
                      ["list", "列表"],
                    ]}
                    onChange={(v) => prop("layout", v)}
                  />
                  <NumberField
                    label="顯示筆數"
                    value={n.props.limit || 6}
                    min={1}
                    max={100}
                    onChange={(v) => prop("limit", v)}
                  />
                  <Input
                    label="分類篩選（空白為全部）"
                    value={n.props.filter}
                    onChange={(v) => prop("filter", v)}
                  />
                  <Select
                    label="排序"
                    value={n.props.sort || "original"}
                    options={[
                      ["original", "原始順序"],
                      ["title", "標題"],
                      ["date", "日期由新到舊"],
                    ]}
                    onChange={(v) => prop("sort", v)}
                  />
                </>
              )}
              {n.type === "sequence" && (
                <>
                  <button
                    className="small-button"
                    onClick={() => pickAsset("frames")}
                  >
                    將素材加入影格
                  </button>
                  <TextArea
                    label="影格路徑（每行一張）"
                    value={(n.props.frames || []).join("\n")}
                    onChange={(v) =>
                      prop(
                        "frames",
                        v
                          .split("\n")
                          .map((x) => x.trim())
                          .filter(Boolean),
                      )
                    }
                    rows={6}
                  />
                  <Select
                    label="圖片適應方式"
                    value={n.props.fit || "contain"}
                    options={["contain", "cover"]}
                    onChange={(v) => prop("fit", v)}
                  />
                  <small className="muted">
                    共 {n.props.frames?.length || 0} 張 ·
                    依滾動進度切換，也可用預覽滑桿檢視。
                  </small>
                </>
              )}
              {n.type === "video" && (
                <>
                  <Select label="影片來源" value={n.props.provider==='youtube'?'youtube':'local'} options={[["local","本機影片"],["youtube","YouTube"]]} onChange={v=>update(node=>{node.props.provider=v;if(v==='youtube'&&node.props.layoutRole==='principle-video')node.props.scrollScrub=false;})}/>
                  {n.props.provider==='youtube'?<>
                    <Input label="YouTube 影片網址" value={n.props.youtubeUrl||''} onChange={v=>prop('youtubeUrl',v)} placeholder="https://youtu.be/…"/>
                    <Input label="影片標題" value={n.props.title||n.name} onChange={v=>prop('title',v)}/>
                    <Input label="影片封面路徑" value={n.props.poster||''} onChange={v=>prop('poster',v)} placeholder="/library/uploads/…"/>
                    <p className="info-note">{youtubeVideoId(n.props.youtubeUrl)?'影片會在官網內播放。':'請貼上有效的 YouTube 影片網址。'}</p>
                  </>:<>
                  <button
                    className="small-button"
                    onClick={() => pickAsset("video")}
                  >
                    選擇影片素材
                  </button>
                  <Input
                    label="本機影片路徑"
                    value={n.props.src}
                    onChange={(v) => prop("src", v)}
                    placeholder="/library/uploads/…"
                  />
                  {!(n.props.layoutRole==='principle-video'&&n.props.scrollScrub)&&<><Toggle
                    label="顯示控制項"
                    value={n.props.controls}
                    onChange={(v) => prop("controls", v)}
                  />
                  <Toggle
                    label="自動播放（靜音）"
                    value={n.props.autoplay}
                    onChange={(v) => prop("autoplay", v)}
                  />
                  {!n.props.scrollScrub && <Toggle label="循環播放" value={n.props.loop ?? true} onChange={v=>prop("loop",v)}/>}
                  <Select label="影片填滿方式" value={n.props.fit || (n.props.scrollScrub ? "contain" : "cover")}
                    options={[["cover","填滿播放器"],["contain","顯示完整畫面"]]} onChange={v=>prop("fit",v)}/>
                  </>}
                  <Toggle
                    label="滾動同步影片進度"
                    value={n.props.scrollScrub}
                    onChange={(v) => prop("scrollScrub", v)}
                  />
                  {n.props.layoutRole==='principle-video'&&n.props.scrollScrub&&<NumberField label="捲動距離 px" value={n.props.scrollDistance||1600} min={800} max={6000} onChange={v=>prop('scrollDistance',v)}/>}
                  </>}
                </>
              )}
              {["stats", "accordion", "tabs"].includes(n.type) && (
                <JsonField
                  label="項目內容"
                  value={n.props.items}
                  onApply={(v) => prop("items", v)}
                />
              )}
              {n.type==='tabs'&&<><Input label="分頁標題" value={n.props.title||''} onChange={v=>prop('title',v)}/><Select label="面板呈現" value={n.props.presentation||'dashboard'} options={[["content","文字內容"],["dashboard","儀表板示意"]]} onChange={v=>prop('presentation',v)}/></>}
              {n.type === "form" && (
                <>
                  <JsonField
                    label="自訂欄位"
                    value={n.props.fields || []}
                    validate={formFields}
                    onApply={(value) => prop("fields", value)}
                  />
                  <p className="info-note">
                    欄位使用 name、label、type、required；name 以 field_
                    開頭。支援
                    text、email、number、select、checkbox、textarea；select 加上
                    options 陣列。
                  </p>
                  <Input
                    label="表單標題"
                    value={n.props.title}
                    onChange={(v) => prop("title", v)}
                  />
                  <Input
                    label="送出按鈕"
                    value={n.props.button}
                    onChange={(v) => prop("button", v)}
                  />
                  <TextArea
                    label="儲存成功訊息"
                    value={n.props.success}
                    onChange={(v) => prop("success", v)}
                  />
                  <p className="info-note">
                    預覽表單儲存至此工作區。匯出靜態網站後需另設收件服務。
                  </p>
                </>
              )}
              {n.type === "marquee" && (
                <NumberField
                  label="完整循環秒數"
                  value={n.props.speed || 35}
                  min={5}
                  max={120}
                  onChange={(v) => prop("speed", v)}
                />
              )}
              {["section", "grid"].includes(n.type) && (
                <p className="info-note">
                  在圖層面板將元素拖至這個容器，或選取此容器後新增區塊。
                </p>
              )}
            </div>
          </>
        )}
        {tab === "layout" && (
          <>
            <div className="property-section">
              <span className="property-title">尺寸與排列</span>
              <div className="field-grid">
                {freeTextFrame ? <>
                  <NumberField label="文字方塊寬度（px）" value={freeTextFrame.width} min={12} max={20000} onChange={value=>resizeFreeText("width",value)} />
                  <NumberField label="文字方塊高度（px）" value={freeTextFrame.height} min={12} max={20000} onChange={value=>resizeFreeText("height",value)} />
                </> : <>
                <Input
                  label="寬度"
                  value={style.width || "auto"}
                  onChange={(v) => setStyle("width", sizeValue(v))}
                />
                <Input
                  label="最小高度"
                  value={style.minHeight || "auto"}
                  onChange={(v) => setStyle("minHeight", sizeValue(v))}
                />
                </>}
                <Input
                  label="最大寬度"
                  value={style.maxWidth ?? ""}
                  placeholder="none"
                  onChange={(v) => setStyle("maxWidth", sizeValue(v))}
                />
                <Input
                  label="間距"
                  value={style.gap || 0}
                  onChange={(v) => setStyle("gap", /^\d+$/.test(v) ? +v : v)}
                />
              </div>
              <button type="button" className="small-button" onClick={() => setStyle("maxWidth", "none")}>
                解除最大寬度
              </button>
              <p className="info-note">解除後可在目前的裝置版面調整寬度。流動排版仍受外層容器或欄寬限制。</p>
              <Select
                label="排列方式"
                value={style.display || "block"}
                options={["block", "flex", "grid"]}
                onChange={(v) => setStyle("display", v)}
              />
              {style.display === "grid" && (
                <Input
                  label="欄位配置"
                  value={style.gridTemplateColumns || "1fr 1fr"}
                  onChange={(v) => setStyle("gridTemplateColumns", v)}
                />
              )}{" "}
              {style.display === "flex" && (
                <>
                  <Select
                    label="方向"
                    value={style.flexDirection || "row"}
                    options={["row", "column"]}
                    onChange={(v) => setStyle("flexDirection", v)}
                  />
                  <Select
                    label="對齊"
                    value={style.alignItems || "stretch"}
                    options={["stretch", "center", "start", "end"]}
                    onChange={(v) => setStyle("alignItems", v)}
                  />
                  <Select
                    label="分佈"
                    value={style.justifyContent || "start"}
                    options={["start", "center", "end", "space-between"]}
                    onChange={(v) => setStyle("justifyContent", v)}
                  />
                </>
              )}
            </div>
            <div className="property-section">
              <span className="property-title">留白</span>
              <Input
                label="內距 padding"
                value={style.padding ?? 0}
                onChange={(v) => setStyle("padding", /^\d+$/.test(v) ? +v : v)}
              />
              <Input
                label="外距 margin"
                value={style.margin ?? 0}
                onChange={(v) => setStyle("margin", /^\d+$/.test(v) ? +v : v)}
              />
              <div className="field-grid">
                {["Top", "Bottom", "Left", "Right"].map((side, i) => (
                  <Input
                    key={side}
                    label={"內距 " + ["上", "下", "左", "右"][i]}
                    value={style["padding" + side] ?? ""}
                    onChange={(v) =>
                      setStyle("padding" + side, /^\d+$/.test(v) ? +v : v)
                    }
                  />
                ))}
              </div>
              {breakpoint !== "desktop" && (
                <button
                  className="small-button"
                  onClick={() =>
                    update((node) => {
                      delete node.responsive?.[breakpoint];
                    })
                  }
                >
                  清除此斷點的覆寫
                </button>
              )}
            </div>
          </>
        )}
        {tab === "style" && (
          <>
            <div className="property-section">
              <span className="property-title">文字</span>
              <div className="field-grid">
                <NumberField
                  label="字級 px"
                  value={style.fontSize || 16}
                  min={8}
                  max={180}
                  onChange={(v) => setStyle("fontSize", v)}
                />
                <Select
                  label="字重"
                  value={String(style.fontWeight || 400)}
                  options={["300", "400", "500", "600", "700", "800"]}
                  onChange={(v) => setStyle("fontWeight", +v)}
                />
                <NumberField
                  label="行高"
                  value={style.lineHeight || 1.6}
                  min={0.8}
                  max={3}
                  step={0.05}
                  onChange={(v) => setStyle("lineHeight", v)}
                />
                <Input
                  label="字距"
                  value={style.letterSpacing || "0em"}
                  onChange={(v) => setStyle("letterSpacing", v)}
                />
              </div>
              <Select
                label="文字對齊"
                value={style.textAlign || "left"}
                options={[
                  ["left", "靠左"],
                  ["center", "置中"],
                  ["right", "靠右"],
                ]}
                onChange={(v) => setStyle("textAlign", v)}
              />
              <Input
                label="文字色彩"
                type="color"
                value={style.color || "#142126"}
                onChange={(v) => setStyle("color", v)}
              />
            </div>
            <div className="property-section">
              <span className="property-title">外觀</span>
              <Input
                label="背景色彩"
                type="color"
                value={
                  typeof style.background === "string" &&
                  style.background.startsWith("#")
                    ? style.background
                    : "#ffffff"
                }
                onChange={(v) => setStyle("background", v)}
              />
              <Input
                label="背景（支援漸層）"
                value={style.background || "transparent"}
                onChange={(v) => setStyle("background", v)}
              />
              <NumberField
                label="圓角 px"
                value={style.borderRadius || 0}
                min={0}
                max={200}
                onChange={(v) => setStyle("borderRadius", v)}
              />
              <Input
                label="邊框"
                value={style.border || "none"}
                onChange={(v) => setStyle("border", v)}
              />
              <NumberField
                label="不透明度"
                value={style.opacity ?? 1}
                min={0}
                max={1}
                step={0.05}
                onChange={(v) => setStyle("opacity", v)}
              />
            </div>
          </>
        )}
        {tab === "motion" && (
          <>
            <div className="property-section">
              <span className="property-title">動態控制</span>
              <Select
                label="觸發方式"
                value={n.motion?.trigger || "none"}
                options={[
                  ["none", "無"],
                  ["entrance", "進入畫面"],
                  ["scroll", "滾動連動"],
                  ["hover", "滑鼠懸停"],
                  ["click", "點擊切換"],
                  ["loop", "循環"],
                ]}
                onChange={(v) => setMotion("trigger", v)}
              />
              <Select
                label="效果預設"
                value={n.motion?.preset || "rise"}
                options={MOTION_PRESETS.map((p) => [p.id, p.name])}
                onChange={(v) => setMotion("preset", v)}
              />
              {n.motion?.name&&<p className="field-help">目前素材：{n.motion.name} · {n.motion.keyframes?.length||0}個關鍵點</p>}
              <div className="field-grid">
                <NumberField
                  label="持續 ms"
                  value={n.motion?.duration || 900}
                  min={100}
                  max={10000}
                  step={50}
                  onChange={(v) => setMotion("duration", v)}
                />
                <NumberField
                  label="延遲 ms"
                  value={n.motion?.delay || 0}
                  min={0}
                  max={10000}
                  step={50}
                  onChange={(v) => setMotion("delay", v)}
                />
                <NumberField
                  label="開始 %"
                  value={n.motion?.start ?? 10}
                  min={0}
                  max={95}
                  onChange={(v) => setMotion("start", v)}
                />
                <NumberField
                  label="結束 %"
                  value={n.motion?.end ?? 85}
                  min={5}
                  max={100}
                  onChange={(v) => setMotion("end", v)}
                />
              </div>
              <NumberField
                label="效果強度"
                value={n.motion?.strength ?? 1}
                min={0}
                max={5}
                step={0.1}
                onChange={(v) => setMotion("strength", v)}
              />
              <Select
                label="緩動"
                value={n.motion?.easing || "smooth"}
                options={[
                  ["smooth", "平滑"],
                  ["linear", "線性"],
                  ["out", "減速"],
                ]}
                onChange={(v) => setMotion("easing", v)}
              />
            </div>
            <div className="property-section">
              <span className="property-title">關鍵影格</span>
              {[0, 1].map((frame) => (
                <details key={frame} open={frame === 0}>
                  <summary>{frame === 0 ? "開始 · 0%" : "結束 · 100%"}</summary>
                  <div className="field-grid">
                    {["x", "y", "scale", "opacity", "rotate", "blur"].map(
                      (key) => (
                        <NumberField
                          key={key}
                          label={
                            {
                              x: "X 位移",
                              y: "Y 位移",
                              scale: "縮放",
                              opacity: "透明度",
                              rotate: "旋轉 °",
                              blur: "模糊",
                            }[key] || key
                          }
                          value={
                            n.motion?.keyframes?.at(frame === 0 ? 0 : -1)?.[
                              key
                            ] ??
                            (
                              sampleMotion(
                                { ...n.motion, strength: 1 },
                                frame,
                              ) as any
                            )[key]
                          }
                          min={
                            key === "opacity"
                              ? 0
                              : key === "scale"
                                ? 0.05
                                : -2000
                          }
                          max={
                            key === "opacity" ? 1 : key === "scale" ? 5 : 2000
                          }
                          step={["scale", "opacity"].includes(key) ? 0.05 : 1}
                          onChange={(v) => {
                            const values = Object.fromEntries(
                              [
                                "x",
                                "y",
                                "scale",
                                "opacity",
                                "rotate",
                                "blur",
                              ].map((k) => [
                                k,
                                (
                                  sampleMotion(
                                    { ...n.motion, strength: 1 },
                                    frame,
                                  ) as any
                                )[k],
                              ]),
                            );
                            update((node) => {
                              node.motion ??= {
                                preset: "rise",
                                trigger: "entrance",
                                duration: 900,
                                delay: 0,
                                start: 10,
                                end: 85,
                                strength: 1,
                                easing: "smooth",
                              };
                              node.motion.keyframes ??= [
                                {
                                  ...sampleMotion(
                                    { ...node.motion, strength: 1 },
                                    0,
                                  ),
                                },
                                {
                                  ...sampleMotion(
                                    { ...node.motion, strength: 1 },
                                    1,
                                  ),
                                },
                              ];
                              node.motion.keyframes[
                                frame === 0
                                  ? 0
                                  : node.motion.keyframes.length - 1
                              ] = {
                                ...values,
                                [key]: v,
                              };
                            });
                          }}
                        />
                      ),
                    )}
                  </div>
                </details>
              ))}
              <button
                className="small-button"
                onClick={() =>
                  update((node) => {
                    if (node.motion) delete node.motion.keyframes;
                  })
                }
              >
                還原預設影格
              </button>
              <p className="info-note">
                底部時間軸可拖曳預覽進度。所有效果會遵守「減少動態」設定。
              </p>
            </div>
          </>
        )}
        <div className="property-section">
          <span className="property-title">圖層操作</span>
          {n.props.pbr&&<><p className="info-note">目前材質：{n.props.pbr.name||'材質貼圖'}</p><button className="small-button" onClick={()=>update(node=>{delete node.props.pbr;})}>移除材質貼圖</button></>}
          <div className="row-buttons">
            <button onClick={() => move(-1)}>
              <ArrowUp size={13} />
              上移
            </button>
            <button onClick={() => move(1)}>
              <ArrowDown size={13} />
              下移
            </button>
          </div>
          <Toggle
            label="顯示圖層"
            value={!n.hidden}
            onChange={(v) =>
              update((node) => {
                node.hidden = !v;
              })
            }
          />
          <Toggle
            label="鎖定圖層"
            value={n.locked}
            onChange={(v) =>
              update((node) => {
                node.locked = v;
              })
            }
          />
          <button className="small-button" onClick={makeComponent}>
            儲存為可重用區塊
          </button>
        </div>
      </div>
    </aside>
  );
  function updateSlide(index: number, key: string, value: any) {
    update((node) => {
      node.props.slides[index][key] = value;
    });
  }
}
function Chevron() {
  return <span className="detail-chevron">⌄</span>;
}
