import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import {
  ArrowUpRight,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Menu,
  X,
  Plus,
  Minus,
  Check,
  Play,
  Pause,
} from "lucide-react";
import type { Project, Page, StudioNode } from "../shared/types";
import { safeStyle, safeLink, assetPath, clamp } from "../shared/core.mjs";
import { frameValue } from "../shared/canvas-design.mjs";
import { ThreeScene } from "./ThreeScene";
import {surfaceData} from '../shared/surface.mjs';
import { useMotion, useReducedMotion, useScrollProgress } from "./motion";
import "./site.css";
import "./free-layout.css";
import "./surfaces.css";
import "./business.css";
import './lumirax.css';
import {LumiraxHeader,LumiraxFooter} from './LumiraxChrome';
import {YouTubeVideo} from './YouTubeVideo';
import {ScrollPrincipleVideo} from './ScrollPrincipleVideo';
import { ComparisonTable } from "./ComparisonTable";
import { HorizontalCarousel } from "./HorizontalCarousel";
import { resolveNode, responsiveStyle } from "../shared/design.mjs";
import {
  Store,
  MemberArea,
  Booking,
  Newsletter,
  SiteSearch,
  SandboxEmbed,
  Gallery,
} from "./Business";
type Context = {
  project: Project;
  page: Page;
  design: boolean;
  scrub: number | null;
  selected: string;
  exported: boolean;
  preview: boolean;
  base: string;
  select?: (id: string, additive?: boolean) => void;
  freeScale?: number;
  locked?: boolean;
  edit?: (id: string, text: string) => void;
  editorViewState?: {get:(key:string)=>number|undefined;set:(key:string,value:number)=>void};
};
function href(ctx: Context, path: string) {
  const safe = safeLink(path);
  if(assetPath(safe))return safe;
  if (safe.startsWith("/")) {
    const parts = safe.match(/^([^?#]*)(.*)$/)!;
    return ctx.exported
      ? "./" + (parts[1].slice(1) || "index") + ".html" + parts[2]
      : ctx.base + safe;
  }
  return safe;
}
function ControlledImage({src, poster, alt, style}: {
  src: string;
  poster: string;
  alt: string;
  style: CSSProperties;
}) {
  const reducedMotion = useReducedMotion();
  const [playing, setPlaying] = useState<boolean | null>(null);
  const animated = playing ?? !reducedMotion;
  return <div className="controlled-image">
    <img className="site-image" src={animated ? src : poster} alt={alt} style={style} loading="lazy" />
    <button type="button" onClick={() => setPlaying(!animated)}>
      {animated ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
      {animated ? '顯示靜態圖' : '播放動畫'}
    </button>
  </div>;
}
function Editable({
  n,
  ctx,
  as = "p",
}: {
  n: StudioNode;
  ctx: Context;
  as?: string;
}) {
  const Tag = as as any;
  const [editing, setEditing] = useState(false);
  return (
    <Tag
      className="node-copy"
      contentEditable={editing}
      suppressContentEditableWarning
      onDoubleClick={(e: React.MouseEvent) => {
        if (ctx.design && !n.locked) {
          e.stopPropagation();
          setEditing(true);
          (e.currentTarget as HTMLElement).focus();
        }
      }}
      onBlur={(e: React.FocusEvent<HTMLElement>) => {
        if (editing) {
          ctx.edit?.(n.id, e.currentTarget.innerText);
          setEditing(false);
        }
      }}
      onKeyDown={(e: React.KeyboardEvent) => {
        if (editing) e.stopPropagation();
      }}
    >
      {n.props.text}
    </Tag>
  );
}
function PhotoMarquee({ slides, duration, running, staticLayout }: {
  slides: Array<{ image: string; imageAlt?: string; imageStaticPoster?: string; title?: string }>;
  duration: number;
  running: boolean;
  staticLayout: boolean;
}) {
  function group(duplicate = false) {
    return (
      <div className="photo-marquee-group" aria-hidden={duplicate || undefined}>
        {slides.map((slide, i) => (
          <figure key={i}>
            <picture>
              {assetPath(slide.imageStaticPoster) && <source media="(prefers-reduced-motion: reduce)" srcSet={assetPath(slide.imageStaticPoster)} />}
              <img
                src={assetPath(slide.image)}
                alt={duplicate ? "" : slide.imageAlt || slide.title || `第 ${i + 1} 張照片`}
                loading={!duplicate && i < 4 ? "eager" : "lazy"}
                decoding="async"
              />
            </picture>
            {slide.title && <figcaption>{slide.title}</figcaption>}
          </figure>
        ))}
      </div>
    );
  }
  return (
    <div className="photo-marquee" data-static={staticLayout || undefined}>
      <div
        className="photo-marquee-track"
        data-running={running || undefined}
        style={{ animationDuration: `${duration}ms` }}
      >
        {group()}
        {!staticLayout && group(true)}
      </div>
    </div>
  );
}
function Carousel({ n, ctx }: { n: StudioNode; ctx: Context }) {
  const p = n.props,
    photoOnly = p.photoOnly === true,
    allSlides = p.slides || [],
    slides = photoOnly && !ctx.design
      ? allSlides.filter((slide: any) => assetPath(slide.image))
      : allSlides,
    [localIndex, setLocalIndex] = useState(0),
    [paused, setPause] = useState(false),
    [hovered, setHovered] = useState(false),
    [photoInView, setPhotoInView] = useState(false);
  const photoSection = useRef<HTMLElement>(null);
  const marquee = photoOnly && p.photoMarquee && !ctx.design && slides.length > 1;
  const viewKey=[ctx.project.id,ctx.page.id,n.id].join('/');
  const index=Math.min(Math.max(0,ctx.editorViewState?.get(viewKey)??localIndex),Math.max(0,slides.length-1));
  const indexRef=useRef(index);
  indexRef.current=index;
  function setIndex(value:number|((index:number)=>number)){
    const next=typeof value==='function'?value(indexRef.current):value;
    indexRef.current=next;
    ctx.editorViewState?.set(viewKey,next);setLocalIndex(next);
  }
  const reduced = useReducedMotion();
  useEffect(() => {
    if (!photoOnly || ctx.design || !p.autoplay || !photoSection.current) return;
    if (typeof IntersectionObserver === "undefined") {
      setPhotoInView(true);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => setPhotoInView(entry.isIntersecting));
    observer.observe(photoSection.current);
    return () => observer.disconnect();
  }, [photoOnly, ctx.design, p.autoplay]);
  useEffect(() => {
    if (
      ctx.design ||
      reduced ||
      paused ||
      hovered ||
      marquee ||
      (photoOnly && !photoInView) ||
      !p.autoplay ||
      slides.length < 2
    )
      return;
    const timer = setInterval(
      () => setIndex((i) => (i + 1) % slides.length),
      Math.max(2000, p.interval || 6000),
    );
    return () => clearInterval(timer);
  }, [
    ctx.design,
    reduced,
    paused,
    hovered,
    marquee,
    photoOnly,
    photoInView,
    p.autoplay,
    p.interval,
    slides.length,
  ]);
  const s = slides[index % Math.max(1, slides.length)];
  if (marquee) {
    const staticLayout = reduced || !p.autoplay;
    return (
      <section ref={photoSection} className="photo-carousel" aria-label={p.label || "照片跑馬燈"}>
        <PhotoMarquee
          slides={slides}
          duration={slides.length * Math.max(2000, p.interval || 6000)}
          running={photoInView && !paused && !staticLayout}
          staticLayout={staticLayout}
        />
        {!staticLayout && p.showPause !== false && (
          <div className="slide-controls">
            <button type="button" aria-label={paused ? "播放照片跑馬燈" : "暫停照片跑馬燈"} onClick={() => setPause(!paused)}>
              {paused ? <Play size={16} /> : <Pause size={16} />}
            </button>
          </div>
        )}
      </section>
    );
  }
  if (photoOnly) {
    const photo = assetPath(s?.image);
    const caption = s?.title;
    return (
      <section
        ref={photoSection}
        className="photo-carousel"
        data-material-item-index={ctx.design ? index : undefined}
        aria-roledescription="輪播"
        aria-label={p.label || "照片輪播"}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onFocus={(event) => {
          if (event.target.matches(":focus-visible") && !event.currentTarget.contains(event.relatedTarget)) setPause(true);
        }}
      >
        <div aria-live={p.autoplay && !paused && !reduced && !ctx.design ? "off" : "polite"}>
          {photo ? (
            <figure>
              <picture>
                {assetPath(s.imageStaticPoster) && <source media="(prefers-reduced-motion: reduce)" srcSet={assetPath(s.imageStaticPoster)} />}
                <img src={photo} alt={s.imageAlt || caption || `第 ${index + 1} 張照片`} loading="lazy" decoding="async" style={{ objectFit: s.imageFit === "cover" ? "cover" : "contain" }} />
              </picture>
              {caption && <figcaption>{caption}</figcaption>}
            </figure>
          ) : (
            <div className="empty-media">
              {ctx.design ? "將圖片拖到此處，或在屬性面板新增照片。" : p.emptyText || "照片將陸續更新。"}
            </div>
          )}
        </div>
        {slides.length > 1 && (
          <div className="slide-controls">
            {!ctx.design && p.autoplay && !reduced && (
              <button type="button" aria-label={paused ? "播放照片輪播" : "暫停照片輪播"} onClick={() => setPause(!paused)}>
                {paused ? <Play size={16} /> : <Pause size={16} />}
              </button>
            )}
            <button type="button" aria-label="上一張照片" onClick={() => setIndex((index - 1 + slides.length) % slides.length)}>
              <ChevronLeft size={19} />
            </button>
            <span aria-label={`第 ${index + 1} 張，共 ${slides.length} 張`}>{index + 1} / {slides.length}</span>
            <button type="button" aria-label="下一張照片" onClick={() => setIndex((index + 1) % slides.length)}>
              <ChevronRight size={19} />
            </button>
          </div>
        )}
      </section>
    );
  }
  const SlideHeading=p.headingLevel===3?'h3':p.headingLevel===2?'h2':'h1';
  if (!s) return <div className="empty-media">請新增輪播內容</div>;
  const image = assetPath(s.image);
  const imageLayout = p.layoutRole === "home-hero" && image && (s.imageLayout === "split" || s.imageLayout === "side-cover")
    ? s.imageLayout
    : undefined;
  const imageFit = imageLayout === "split" || (!imageLayout && s.imageFit === "contain") ? "contain" : "cover";
  return (
    <section
      className={`hero hero-${s.tone || "light"} transition-${p.transition || "fade"}`}
      data-material-item-index={index % Math.max(1,slides.length)}
      data-slide-image-fit={imageLayout !== "side-cover" && s.imageFit === "contain" ? "contain" : undefined}
      data-photo-overlay={!imageLayout && s.photoOverlay || undefined}
      data-slide-image-layout={imageLayout}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      aria-roledescription="輪播"
      aria-label={p.label||'產品焦點'}
    >
      {image?<div className="hero-visual hero-image-visual" key={'image'+index+image}><picture>{assetPath(s.imageStaticPoster)&&<source media="(prefers-reduced-motion: reduce)" srcSet={assetPath(s.imageStaticPoster)}/>}<img className="hero-image" src={image} alt={s.imageAlt||s.title||'輪播圖片'} style={{objectFit:imageFit}}/></picture></div>:<div className="hero-visual" key={"model" + index}>
        <div className="hero-orbit" />
        <ThreeScene
          model={s.model}
          rotate={!ctx.design}
          reduced={reduced}
          paused={ctx.design}
        />
        <span className="model-mark">
          {s.model === "sensor"
            ? "VISION / S3"
            : s.model === "controller"
              ? "CONTROL / M8"
              : "EDGE / X1"}
        </span>
      </div>}
      <div className="hero-copy" key={"copy" + index}>
        <span className="eyebrow">{s.eyebrow}</span>
        <SlideHeading>{s.title}</SlideHeading>
        <p>{s.description}</p>
        {!s.hideButton && <a className="site-button" href={href(ctx, s.href || "/equipment")}>
          {s.button || "了解更多"}
          <ArrowUpRight size={17} />
        </a>}
      </div>
      <div className="hero-bottom">
        <span className="hero-caption">{p.caption||'PRECISION. IN EVERY DIMENSION.'}</span>
        <div className="slide-controls">
          <span className="slide-current">
            0{index + 1}
            <i>/ 0{slides.length}</i>
          </span>
          <button
            aria-label="上一張輪播"
            onClick={() =>
              setIndex((index - 1 + slides.length) % slides.length)
            }
          >
            <ChevronLeft size={17} />
          </button>
          <div className="slide-dots">
            {slides.map((s: any, i: number) => (
              <button
                key={i}
                aria-label={`前往第 ${i + 1} 張`}
                aria-current={index === i}
                onClick={() => setIndex(i)}
              />
            ))}
          </div>
          <button
            aria-label="下一張輪播"
            onClick={() => setIndex((index + 1) % slides.length)}
          >
            <ChevronRight size={17} />
          </button>
          {(p.autoplay||p.layoutRole!=='industry-scenes')&&<button
            aria-label={paused ? "播放輪播" : "暫停輪播"}
            aria-pressed={paused}
            onClick={() => setPause(!paused)}
          >
            {paused ? <Play size={13} /> : <Pause size={13} />}
          </button>}
        </div>
      </div>
    </section>
  );
}
function AnimatedProduct({ n, design }: { n: StudioNode; design: boolean }) {
  const reduced = useReducedMotion();
  const [ready,setReady] = useState(false);
  const [mode,setMode] = useState<"auto"|"playing"|"paused"|"assembled"|"exploded">("auto");
  const playing = !design && (mode === "playing" || (mode === "auto" && !reduced && n.props.autoplay !== false));
  const pose = design || mode === "exploded" ? 0.5 : mode === "assembled" ? 0 : undefined;
  return (
    <div className="animated-product">
      <div className="animated-product-view">
        <ThreeScene
          modelSrc={n.props.modelSrc}
          modelPoster={n.props.modelPoster}
          modelLabel={n.props.title || n.name}
          environment={n.props.environment}
          animateModel
          modelPose={pose}
          onAnimationReady={setReady}
          paused={!playing}
          interactive={!design && ready}
        />
      </div>
      {!design && ready && (
        <div className="animated-product-controls" role="group" aria-label="3D 組件動畫控制">
          <button type="button" aria-pressed={mode === "assembled"} onClick={() => setMode("assembled")}>完整組裝</button>
          <button type="button" onClick={() => setMode(playing ? "paused" : "playing")}>
            {playing ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
            {playing ? "暫停動畫" : "播放動畫"}
          </button>
          <button type="button" aria-pressed={mode === "exploded"} onClick={() => setMode("exploded")}>分解展示</button>
        </div>
      )}
    </div>
  );
}

function ScrollProduct({ n, ctx }: { n: StudioNode; ctx: Context }) {
  const ref = useRef<HTMLDivElement>(null),
    reduced = useReducedMotion(),
    p = useScrollProgress(ref, ctx.design, ctx.scrub),
    manual = useRef(false);
  const [step, setStep] = useState<number | null>(null);
  const [scanPaused, setScanPaused] = useState(false);
  useEffect(() => {
    if (!manual.current) setStep(null);
  }, [p]);
  const progress = reduced ? (step ?? 0.6) : (step ?? p);
  const inspection = n.props.model === "material-inspection" && !assetPath(n.props.modelSrc).endsWith(".glb");
  return (
    <section
      ref={ref}
      className={"scroll-product " + (n.props.dark ? "scene-dark" : "") + (inspection ? " inspection-scene" : "")}
      style={{
        height: reduced || ctx.design ? "auto" : n.props.height || 2200,
      }}
    >
      <div className="product-sticky">
        <div className="scene-heading">
          <span className="eyebrow">{n.props.eyebrow||'ENGINEERING, LAYER BY LAYER'}</span>
          <h2>{n.props.title}</h2>
          <p>{n.props.description}</p>
        </div>
        <div className="scroll-scene">
          <ThreeScene
            model={n.props.model}
            modelSrc={n.props.modelSrc}
            modelPoster={n.props.modelPoster}
            modelFallbackVideo={n.props.modelFallbackVideo}
            progress={progress}
            explode={n.props.explode ?? 0.45}
            color={n.props.color}
            environment={n.props.environment}
            reduced={reduced}
            pbr={surfaceData(n.props.pbr)}
            paused={ctx.design || (inspection && scanPaused)}
            interactive={!ctx.design&&ctx.project.settings.siteIdentity==='lumirax'}
          />
          <div
            className="scene-annotation annotation-one"
            style={{ opacity: clamp(progress * 4) }}
          >
            <span>01</span>{n.props.annotations?.[0]||'一體式散熱結構'}
          </div>
          <div
            className="scene-annotation annotation-two"
            style={{ opacity: clamp((progress - 0.25) * 4) }}
          >
            <span>02</span>{n.props.annotations?.[1]||'精密核心模組'}
          </div>
          <div
            className="scene-annotation annotation-three"
            style={{ opacity: clamp((progress - 0.5) * 4) }}
          >
            <span>03</span>{n.props.annotations?.[2]||'開放連接介面'}
          </div>
        </div>
        <div className="scene-progress">
          <span>{inspection ? "捲動或拖曳切換視角" : "向下探索產品結構"}</span>
          <div>
            <i style={{ width: progress * 100 + "%" }} />
          </div>
          <span>
            {String(Math.round(progress * 100)).padStart(2, "0")} / 100
          </span>
          {inspection && !reduced && !ctx.design && (
            <button
              className="scan-playback"
              type="button"
              aria-label={scanPaused ? "播放掃描波" : "暫停掃描波"}
              onClick={() => setScanPaused(paused => !paused)}
            >
              {scanPaused ? <Play size={15} /> : <Pause size={15} />}
            </button>
          )}
        </div>
        {reduced && (
          <div className="scene-steps">
            {(inspection ? ["檢測準備", "入射與回波", "異常位置"] : ["完整組裝", "核心結構", "分解展示"]).map((s, i) => (
              <button
                key={s}
                onClick={() => {
                  manual.current = true;
                  setStep(i / 2);
                }}
              >
                {s}
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
function Sequence({ n, ctx }: { n: StudioNode; ctx: Context }) {
  const ref = useRef<HTMLDivElement>(null),
    reduced = useReducedMotion(),
    p = useScrollProgress(ref, ctx.design, ctx.scrub),
    frames = (n.props.frames || []).map(assetPath).filter(Boolean);
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (!reduced) setIndex(Math.round(p * (frames.length - 1)));
  }, [p, frames.length, reduced]);
  useEffect(() => {
    for (const i of [index - 1, index + 1])
      if (frames[i]) {
        const image = new Image();
        image.src = frames[i];
      }
  }, [index, frames.join()]);
  return (
    <div
      ref={ref}
      className="sequence-section"
      style={{
        height:
          ctx.design || reduced ? n.props.height : (n.props.height || 540) * 2,
      }}
    >
      <div
        className="sequence-sticky"
        style={{ height: n.props.height || 540 }}
      >
        {frames.length ? (
          <img
            src={frames[index] || frames[0]}
            alt={`原創產品影格 ${index + 1} / ${frames.length}`}
            style={{ objectFit: n.props.fit || "contain" }}
          />
        ) : (
          <div className="empty-media">選取多張圖片，建立滾動影格序列</div>
        )}
        <div className="sequence-control">
          <label>
            影格{" "}
            <input
              aria-label="影格位置"
              type="range"
              min="0"
              max={Math.max(0, frames.length - 1)}
              value={Math.max(0, index)}
              onChange={(e) => setIndex(+e.target.value)}
            />
          </label>
          <span>
            {index + 1} / {frames.length}
          </span>
        </div>
      </div>
    </div>
  );
}
function Video({ n, ctx }: { n: StudioNode; ctx: Context }) {
  const ref = useRef<HTMLDivElement>(null),
    video = useRef<HTMLVideoElement>(null),
    p = useScrollProgress(ref, ctx.design, ctx.scrub);
  const reduced = useReducedMotion();
  useEffect(() => {
    if (
      n.props.scrollScrub &&
      video.current?.duration &&
      Number.isFinite(video.current.duration) &&
      !reduced
    ) {
      video.current.currentTime = p * video.current.duration;
    }
  }, [p, n.props.scrollScrub, reduced]);
  const src = assetPath(n.props.src);
  return (
    <div
      ref={ref}
      className="video-node"
      style={{
        height:
          n.props.scrollScrub && !ctx.design && !reduced
            ? (n.props.height || 460) * 3
            : n.props.height || 460,
      }}
    >
      <div
        className={n.props.scrollScrub ? "video-sticky" : ""}
        style={{ height: n.props.height || 460 }}
      >
        {src ? (
          <video
            ref={video}
            src={src}
            poster={assetPath(n.props.poster)}
            aria-label={n.props.title || n.name}
            controls={n.props.controls}
            style={n.props.fit === "contain"
              ? { objectFit: "contain", background: "#0b192d" }
              : n.props.fit === "cover" ? { objectFit: "cover" } : undefined}
            autoPlay={n.props.autoplay && !ctx.design && !reduced}
            muted
            playsInline
            onLoadedMetadata={() => {
              if (n.props.scrollScrub && video.current && !reduced)
                video.current.currentTime = p * video.current.duration;
            }}
            loop={!n.props.scrollScrub && (n.props.loop ?? true)}
          />
        ) : (
          <div className="empty-media">
            <Play size={32} />
            <span>請先選擇影片素材</span>
          </div>
        )}
      </div>
    </div>
  );
}
function Collection({ n, ctx }: { n: StudioNode; ctx: Context }) {
  const collection = ctx.project.collections[n.props.collection],
    items = collection?.items || [],
    [category, setCategory] = useState("全部");
  const categories = [
    "全部",
    ...new Set(items.map((i) => i.category).filter(Boolean)),
  ];
  let list = items.filter(
    (item) =>
      (!n.props.filter || String(item.category).includes(n.props.filter)) &&
      (category === "全部" || item.category === category),
  );
  if (n.props.sort === "date")
    list = [...list].sort((a, b) =>
      String(b.date || "").localeCompare(String(a.date || "")),
    );
  if (n.props.sort === "title")
    list = [...list].sort((a, b) => a.title.localeCompare(b.title));
  list = list.slice(0, n.props.limit || 12);
  return (
    <div className="collection">
      {items.length > 3 && (
        <div className="collection-filter">
          {categories.map((c) => (
            <button
              key={c}
              className={c === category ? "active" : ""}
              onClick={() => setCategory(c)}
            >
              {c}
            </button>
          ))}
        </div>
      )}
      <div
        className={
          "collection-grid " +
          (n.props.layout === "list" ? "collection-list" : "")
        }
      >
        {list.map((item) => (
          <a
            className="product-card"
            key={item.id}
            href={href(ctx, "/" + item.slug)}
          >
            <div className="card-visual">
              {item.model ? (
                <ThreeScene model={item.model} paused={ctx.design} reduced />
              ) : (
                <div className="software-art">
                  <span>{String(item.title).split(" ")[0]}</span>
                  <div className="dashboard-bars">
                    {[40, 65, 35, 80, 55, 90, 70].map((h, i) => (
                      <i key={i} style={{ height: h + "%" }} />
                    ))}
                  </div>
                </div>
              )}
              <span className="card-arrow">
                <ArrowUpRight size={17} />
              </span>
            </div>
            <div className="card-copy">
              <small>
                {item.category || "SOFTWARE"}
                {item.date ? " / " + item.date : ""}
              </small>
              <h3>{item.title}</h3>
              <p>{item.description}</p>
              {item.spec && <span className="card-spec">{item.spec}</span>}
            </div>
          </a>
        ))}
      </div>
      {!list.length && <div className="empty-media">此集合尚無內容</div>}
    </div>
  );
}
function Stats({ n, ctx }: { n: StudioNode; ctx: Context }) {
  const ref = useRef<HTMLDivElement>(null),
    [count, set] = useState(1),
    reduced = useReducedMotion();
  useEffect(() => {
    if (ctx.design || reduced) return;
    let raf = 0;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      const start = performance.now();
      const tick = (t: number) => {
        const p = clamp((t - start) / 1400);
        set(1 - Math.pow(1 - p, 3));
        if (p < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
      io.disconnect();
    });
    if (ref.current) io.observe(ref.current);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [ctx.design, reduced]);
  return (
    <div className="stats-grid" ref={ref}>
      {(n.props.items || []).map((s: any, i: number) => (
        <div key={i}>
          <strong>
            {Number.isInteger(s.value)
              ? Math.round(s.value * count)
              : (s.value * count).toFixed(1)}
            <em>{s.suffix}</em>
          </strong>
          <span>{s.label}</span>
        </div>
      ))}
    </div>
  );
}
function Accordion({ n }: { n: StudioNode }) {
  return (
    <div className="accordion">
      {(n.props.items || []).map((s: any, i: number) => (
        <details key={i} open={n.props.expanded===true?true:undefined}>
          <summary>
            {s.title}
            <Plus size={18} />
          </summary>
          <p>{s.body}</p>
        </details>
      ))}
    </div>
  );
}
function Tabs({ n }: { n: StudioNode }) {
  const [index, set] = useState(0),
    items = n.props.items || [],
    buttons = useRef<Array<HTMLButtonElement | null>>([]);
  return (
    <div className={'site-tabs'+(n.props.presentation==='content'?' content-tabs':'')}>
      {n.props.title&&<h3>{n.props.title}</h3>}
      <div role="tablist" aria-label={n.props.title || undefined}>
        {items.map((s: any, i: number) => (
          <button
            key={i}
            role="tab"
            ref={el => { buttons.current[i] = el; }}
            tabIndex={i === index ? 0 : -1}
            id={n.id + "tab" + i}
            aria-selected={i === index}
            aria-controls={n.id + "panel"}
            onClick={() => set(i)}
            onKeyDown={e => {
              if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
              e.preventDefault();
              const next = e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1
                : (i + (e.key === 'ArrowRight' ? 1 : -1) + items.length) % items.length;
              set(next);
              buttons.current[next]?.focus();
            }}
          >
            {s.title}
          </button>
        ))}
      </div>
      <div
        role="tabpanel"
        tabIndex={0}
        id={n.id + "panel"}
        aria-labelledby={n.id + "tab" + index}
      >
        {n.props.presentation!=='content'&&<div className="dashboard-demo">
          <div className="dash-side">
            <i />
            <i />
            <i />
            <i />
          </div>
          <div className="dash-main">
            <small>ORBITA / {items[index]?.title}</small>
            <div className="dash-metrics">
              <strong>
                128<em>Connected</em>
              </strong>
              <strong>
                99.9<em>System health</em>
              </strong>
              <strong>
                24.8<em>Current load</em>
              </strong>
            </div>
            <div className="dashboard-bars">
              {[40, 65, 35, 80, 55, 90, 70, 80, 60, 92, 75, 88].map((h, i) => (
                <i key={i} style={{ height: h + "%" }} />
              ))}
            </div>
          </div>
        </div>
        }
        <div className="tab-description">
          <h3>{items[index]?.title}</h3>
          <p>{items[index]?.body}</p>
        </div>
      </div>
    </div>
  );
}
function ContactForm({ n, ctx }: { n: StudioNode; ctx: Context }) {
  const [status, set] = useState(""),
    [busy, setBusy] = useState(false);
  async function submit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (ctx.design) return;
    if(ctx.preview){set('預覽模式不會送出資料。套用後可測試表單。');return;}
    if (ctx.exported) {
      set("靜態網站尚未設定表單接收服務，內容尚未送出。");
      return;
    }
    setBusy(true);
    const form = e.currentTarget,
      data = Object.fromEntries(new FormData(form));
    try {
      const r = await fetch("/api/forms/" + ctx.project.id, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, page: ctx.page.slug, formId: n.id }),
      });
      const result = await r.json();
      if (!r.ok) throw new Error(result.error);
      set(n.props.success || "已儲存至此工作區");
      form.reset();
    } catch (e) {
      set((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="site-form" onSubmit={submit}>
      <h3>{n.props.title}</h3>
      <div className="form-row">
        <label>
          姓名
          <input
            name="name"
            required
            maxLength={120}
            autoComplete="name"
            placeholder="如何稱呼你"
          />
        </label>
        <label>
          電子郵件
          <input
            name="email"
            type="email"
            required
            maxLength={254}
            autoComplete="email"
            placeholder="name@company.com"
          />
        </label>
      </div>
      <label>
        公司
        <input
          name="company"
          maxLength={180}
          autoComplete="organization"
          placeholder="公司或團隊名稱"
        />
      </label>
      <label>
        需求內容
        <textarea
          name="message"
          required
          maxLength={5000}
          rows={4}
          placeholder="簡單說明你的計畫與需求"
        />
      </label>
      {(n.props.fields || []).map((field: any) => (
        <label
          key={field.name}
          className={field.type === "checkbox" ? "form-consent" : ""}
        >
          {field.type !== "checkbox" && field.label}
          {field.type === "textarea" ? (
            <textarea
              name={field.name}
              required={field.required}
              maxLength={2000}
              rows={3}
            />
          ) : field.type === "select" ? (
            <select name={field.name} required={field.required} defaultValue="">
              <option value="">請選擇</option>
              {field.options.map((option: string) => (
                <option key={option}>{option}</option>
              ))}
            </select>
          ) : (
            <input
              name={field.name}
              type={field.type}
              required={field.required}
              maxLength={2000}
            />
          )}
          {field.type === "checkbox" && field.label}
        </label>
      ))}
      <label className="form-honey" aria-hidden="true">
        網站
        <input name="website" tabIndex={-1} autoComplete="off" />
      </label>
      <label className="form-consent">
        <input type="checkbox" required />
        我了解這是示範網站，資料僅儲存在此本機工作區。
      </label>
      <button className="site-button" disabled={busy || ctx.design}>
        {busy ? "送出中…" : n.props.button || "送出需求"}
        <ArrowUpRight size={17} />
      </button>
      <p role="status">{status}</p>
    </form>
  );
}
function FreeLayout({
  n,
  render,
}: {
  n: StudioNode;
  render: (scale: number) => ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null),
    [width, setWidth] = useState(n.props.designWidth || 1200);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) =>
      setWidth(entry.contentRect.width),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const scale = width / Math.max(100, n.props.designWidth || 1200);
  return (
    <div
      ref={ref}
      className="free-layout-content"
      data-design-width={n.props.designWidth || 1200}
      style={{
        position: "relative",
        height: (n.props.freeHeight || 600) * scale,
        minHeight: 80,
      }}
    >
      {render(scale)}
    </div>
  );
}
function NodeView({ n, ctx }: { n: StudioNode; ctx: Context }) {
  const isInstance = n.type === "component",
    instanceId = n.id,
    locked = n.locked || ctx.locked;
  n = resolveNode(n, ctx.project, ctx.page) as StudioNode;
  if (locked) n = { ...n, locked: true };
  const ref = useMotion(n.motion, ctx.design, ctx.scrub,
      ctx.project.settings.siteIdentity === 'lumirax' && n.props.layoutRole === 'intro-image' && n.motion?.preset === 'parallax' && n.motion.trigger === 'scroll'),
    [width, setWidth] = useState(innerWidth);
  useEffect(() => {
    const resize = () => setWidth(innerWidth);
    addEventListener("resize", resize);
    return () => removeEventListener("resize", resize);
  }, []);
  if (n.hidden) return null;
  const baseStyle = safeStyle(n.style);
  const defaults: Record<string, string | number> = {};
  const isTextOnlyIntro =
    ctx.project.settings.siteIdentity === "lumirax" &&
    n.props.layoutRole === "intro" &&
    !n.children.some(child => child.props.layoutRole === "intro-image" && !child.hidden);
  if (width < 1000 && n.type === "grid")
    defaults.gridTemplateColumns = "1fr 1fr";
  if (width < 600) {
    if (n.type === "grid") defaults.gridTemplateColumns = "1fr";
    if (n.type === "section" && !isTextOnlyIntro) defaults.padding = "65px 7%";
    if (n.type === "heading")
      defaults.fontSize = Math.min(
        Number(baseStyle.fontSize) || 36,
        n.props.level === 1 ? 46 : 36,
      );
    if (n.type === "text")
      defaults.fontSize = Math.min(Number(baseStyle.fontSize) || 15, 15);
  }
  const style = {
    ...baseStyle,
    ...defaults,
    ...Object.fromEntries(
      [
        { id: "tablet", width: 1000 },
        { id: "mobile", width: 600 },
        ...(ctx.project.settings.breakpoints || []),
      ]
        .filter((b: any) => width < b.width)
        .sort((a: any, b: any) => b.width - a.width)
        .flatMap((b: any) => Object.entries(safeStyle(n.responsive?.[b.id]))),
    ),
  } as CSSProperties;
  const free = ctx.freeScale === undefined ? null : frameValue(n.props.frame);
  if (free) {
    Object.assign(style, {
      position: "absolute",
      left: free.x * ctx.freeScale!,
      top: free.y * ctx.freeScale!,
      width: free.width * ctx.freeScale!,
      height: free.height * ctx.freeScale!,
      margin: 0,
      marginTop: 0,
      marginBottom: 0,
      rotate: free.rotation + "deg",
    });
    if (typeof style.fontSize === "number") style.fontSize *= ctx.freeScale!;
  } else if (n.type === "heading" || n.type === "text") {
    const width = typeof style.width === "number" ? `${style.width}px` : style.width;
    if (width && /^\d+(\.\d+)?px$/.test(width)) style.width = `min(100%, ${width})`;
  }
  const horizontalCarousel = n.type === "grid" && n.props.horizontalCarousel === true
    && n.props.layout !== "free" && n.children.filter(child => !child.hidden).length > 1;
  if (horizontalCarousel) style.display = "block";
  if (n.props.layout === "free")
    Object.assign(style, { padding: 0, height: "auto", display: "block" });
  const pbr=surfaceData(n.props.pbr);
  const backgroundImage=assetPath(n.props.backgroundStaticPoster)&&useReducedMotionValue()?assetPath(n.props.backgroundStaticPoster):assetPath(n.props.backgroundImage);
  if(pbr&&['section','grid','button'].includes(n.type))Object.assign(style,{backgroundImage:`url("${pbr.colorMap}")`,backgroundSize:'cover',backgroundPosition:'center'});
  const children = (
    childCtx: Context = {
      ...ctx,
      freeScale: undefined,
      locked: ctx.locked || n.locked,
    },
  ) =>
    n.children.map((child) => (
      <NodeView
        n={child}
        ctx={
          isInstance
            ? {
                ...childCtx,
                select: (_id, additive) => ctx.select?.(instanceId, additive),
                edit: undefined,
              }
            : childCtx
        }
        key={child.id}
      />
    ));
  let content: ReactNode;
  switch (n.type) {
    case "store":
      content = <Store design={ctx.design||ctx.preview} exported={ctx.exported} />;
      break;
    case "member-area":
      content = <MemberArea design={ctx.design||ctx.preview} exported={ctx.exported} />;
      break;
    case "booking":
      content = <Booking design={ctx.design||ctx.preview} exported={ctx.exported} />;
      break;
    case "newsletter":
      content = <Newsletter design={ctx.design||ctx.preview} exported={ctx.exported} />;
      break;
    case "site-search":
      content = (
        <SiteSearch
          project={ctx.project}
          base={ctx.base}
          exported={ctx.exported||ctx.preview}
          standalone
        />
      );
      break;
    case "embed":
      content = (
        <SandboxEmbed
          html={n.props.html || ""}
          height={n.props.height || 350}
        />
      );
      break;
    case "gallery":
      content = (
        <Gallery
          images={(n.props.images || []).map((i: any) => ({
            ...i,
            src: assetPath(i.src),
          }))}
        />
      );
      break;
    case "heading":
      content = (
        <Editable
          n={n}
          ctx={ctx}
          as={"h" + Math.max(1, Math.min(6, n.props.level || 2))}
        />
      );
      break;
    case "text":
      content = <Editable n={n} ctx={ctx} />;
      break;
    case "button":
      content = (
        <a
          className="site-button"
          style={Object.fromEntries(
            Object.entries(style).filter(([key]) =>
              [
                "color",
                "background",
                "backgroundColor",
                "backgroundImage",
                "backgroundSize",
                "backgroundPosition",
                "padding",
                "border",
                "borderRadius",
                "fontSize",
                "fontWeight",
                "boxShadow",
              ].includes(key),
            ),
          )}
          href={href(ctx, n.props.href)}
          target={n.props.newTab ? "_blank" : undefined}
          rel={n.props.newTab ? "noopener noreferrer" : undefined}
        >
          {n.props.text}
          <ArrowUpRight size={17} />
          {assetPath(n.props.iconSrc) && (
            <picture style={{display:'contents'}}>
            {assetPath(n.props.iconStaticPoster)&&<source media="(prefers-reduced-motion: reduce)" srcSet={assetPath(n.props.iconStaticPoster)}/>}
            <img
              className="button-material-icon"
              src={assetPath(n.props.iconSrc)}
              alt=""
            />
            </picture>
          )}
        </a>
      );
      break;
    case "section":
    case "grid":
      content = n.props.layoutRole === "comparison-table" && n.props.table ? (
          <ComparisonTable {...n.props.table} />
        ) : n.props.layout === "free" ? (
          <FreeLayout
            n={n}
            render={(scale) =>
              children({
                ...ctx,
                freeScale: scale,
                locked: ctx.locked || n.locked,
              })
            }
          />
        ) : horizontalCarousel ? (
          <HorizontalCarousel label={n.name} editing={ctx.design}>{children()}</HorizontalCarousel>
        ) : (
          children()
        );
      break;
    case "image": {
      const src = assetPath(n.props.src);
      const poster = assetPath(n.props.staticPoster);
      const imageStyle: CSSProperties = {
        height: style.height ? "100%" : undefined,
        objectFit: style.objectFit || "cover",
        borderRadius: "inherit",
      };
      content = n.props.animationControls && poster && src && !ctx.design ? (
        <ControlledImage key={src} src={src} poster={poster} alt={n.props.alt || ""} style={imageStyle} />
      ) : (
        <picture style={{display:'contents'}}>
        {poster&&<source media="(prefers-reduced-motion: reduce)" srcSet={poster}/>}
        <img
          className="site-image"
          style={imageStyle}
          src={src}
          alt={n.props.alt || ""}
          loading="lazy"
        />
        </picture>
      );
      break;
    }
    case "icon":
      content = (
        <picture style={{display:'contents'}}>
        {assetPath(n.props.staticPoster)&&<source media="(prefers-reduced-motion: reduce)" srcSet={assetPath(n.props.staticPoster)}/>}
        <img
          className="site-icon"
          src={assetPath(n.props.src)}
          alt={n.props.alt || ""}
          width={n.props.size || 32}
          height={n.props.size || 32}
        />
        </picture>
      );
      break;
    case "carousel":
      content = <Carousel n={n} ctx={ctx} />;
      break;
    case "particles":
      content = (
        <section
          className="particle-block"
          style={{ height: n.props.height || 580 }}
        >
          <ThreeScene
            particles
            count={width < 600 ? Math.min(1200, n.props.count) : n.props.count}
            color={n.props.color}
            speed={n.props.speed}
            paused={ctx.design}
            reduced={useReducedMotionValue()}
          />
          <div className="particle-copy">
            <span className="eyebrow">{n.props.subtitle}</span>
            <h2>{n.props.title}</h2>
            <p>{n.props.description}</p>
            <span className="particle-label">
              <i /> FLOW FIELD / LIVE
            </span>
          </div>
        </section>
      );
      break;
    case "product":
      content = n.props.animateModel ? <AnimatedProduct key={n.props.modelSrc} n={n} design={ctx.design} /> : (
        <div className="product-view" style={{ height: n.props.height || 440 }}>
          <ThreeScene
            model={n.props.model}
            modelSrc={n.props.modelSrc}
            color={n.props.color}
            rotate={n.props.rotate}
            explode={n.props.explode}
            paused={ctx.design}
            environment={n.props.environment}
            pbr={pbr}
          />
        </div>
      );
      break;
    case "scroll-product":
      content = <ScrollProduct n={n} ctx={ctx} />;
      break;
    case "sequence":
      content = <Sequence n={n} ctx={ctx} />;
      break;
    case "video":
      content = n.props.provider==='youtube'?<YouTubeVideo node={n} design={ctx.design}/>:n.props.layoutRole==='principle-video'&&n.props.scrollScrub?<ScrollPrincipleVideo node={n} design={ctx.design} scrub={ctx.scrub}/>:<Video n={n} ctx={ctx} />;
      break;
    case "collection":
      content = <Collection n={n} ctx={ctx} />;
      break;
    case "stats":
      content = <Stats n={n} ctx={ctx} />;
      break;
    case "marquee":
      content = (
        <div
          className="marquee"
          style={
            { "--marquee-time": (n.props.speed || 35) + "s" } as CSSProperties
          }
        >
          <div>
            {Array.from({ length: 4 }, (_, i) => (
              <span key={i}>{n.props.text} </span>
            ))}
          </div>
        </div>
      );
      break;
    case "accordion":
      content = <Accordion n={n} />;
      break;
    case "tabs":
      content = <Tabs n={n} />;
      break;
    case "form":
      content = <ContactForm n={n} ctx={ctx} />;
      break;
    case "spacer":
      content = <div style={{ height: n.props.height || 64 }} />;
      break;
    default:
      content = null;
  }
  const areaLink = !ctx.design && (n.type === "section" || n.type === "grid")
    ? safeLink(n.props.href)
    : "#";
  return (
    <div
      ref={ref}
      data-node-id={n.id}
      data-area-link={areaLink !== "#" ? "true" : undefined}
      data-lx={ctx.project.settings.siteIdentity==='lumirax'?n.props.layoutRole:undefined}
      id={typeof n.props.anchor==='string'&&/^[a-z][a-z0-9-]*$/.test(n.props.anchor)?n.props.anchor:undefined}
      data-node-type={n.type}
      data-image-tone={n.type==='image'&&n.props.imageTone==='light'?'light':undefined}
      data-image-fit={n.type === "image" && style.objectFit === "contain" ? "contain" : undefined}
      data-scroll-scrub={n.type==='video'&&n.props.scrollScrub?'true':undefined}
      data-editor-type={isInstance ? "component" : n.type}
      data-free-child={free ? "true" : undefined}
      data-free-region={n.props.layout === "free" ? "true" : undefined}
      data-surface={
        [
          "glass",
          "frost",
          "chrome",
          "gold",
          "gloss",
          "neon",
          "satin",
          "mesh",
        ].includes(n.props.surface)
          ? n.props.surface
          : undefined
      }
      data-selected={ctx.design && ctx.selected === n.id ? "true" : undefined}
      className={"site-node node-" + n.type + (n.locked ? " node-locked" : "")}
      style={{
        ...Object.fromEntries(
          Object.entries(style).filter(
            ([key]) =>
              n.type !== "button" ||
              ![
                "color",
                "background",
                "backgroundColor",
                "padding",
                "border",
                "borderRadius",
                "boxShadow",
              ].includes(key),
          ),
        ),
        ...(!pbr&&backgroundImage
          ? {
              backgroundImage: `url("${backgroundImage}")`,
              backgroundSize: "cover",
              backgroundPosition: "center",
            }
          : {}),
      }}
      onClick={(e) => {
        if (ctx.design) {
          e.stopPropagation();
          if ((e.target as HTMLElement).closest("a")) e.preventDefault();
          ctx.select?.(n.id, e.shiftKey || e.ctrlKey || e.metaKey);
        }
      }}
    >
      {areaLink !== "#" && (
        <a
          className="site-area-link"
          href={href(ctx, areaLink)}
          aria-label={n.name.trim() || "開啟連結"}
          target={n.props.newTab ? "_blank" : undefined}
          rel={n.props.newTab ? "noopener noreferrer" : undefined}
        />
      )}
      {content}
      {ctx.design && ctx.selected === n.id && (
        <span className="selection-label">{n.name}</span>
      )}
    </div>
  );
}
// Keep media preference read outside conditional hooks.
function useReducedMotionValue() {
  return matchMedia("(prefers-reduced-motion: reduce)").matches;
}
export function Site({
  project,
  page,
  design = false,
  scrub = null,
  selected = "",
  exported = false,
  preview = false,
  base = '/preview/'+project.id,
  select,
  edit,
  editFooter,
  reorderFooter,
  editorViewState,
}: {
  project: Project;
  page: Page;
  design?: boolean;
  scrub?: number | null;
  selected?: string;
  exported?: boolean;
  preview?: boolean;
  base?: string;
  select?: Context["select"];
  edit?: Context["edit"];
  editFooter?: () => void;
  reorderFooter?: React.ComponentProps<typeof LumiraxFooter>['onReorder'];
  editorViewState?: Context["editorViewState"];
}) {
  const [menu, setMenu] = useState(false);
  useEffect(() => {
    const links: HTMLLinkElement[] = [];
    for (const path of project.settings.fontCss || []) {
      const safe = assetPath(path);
      if (!safe.endsWith(".css")) continue;
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = exported ? "." + safe : safe;
      document.head.appendChild(link);
      links.push(link);
    }
    return () => links.forEach((link) => link.remove());
  }, [JSON.stringify(project.settings.fontCss), exported]);
  useEffect(() => {
    setMenu(false);
  }, [page.id]);
  const ctx: Context = {
    project,
    page,
    design,
    scrub,
    selected,
    exported,
    preview,
    base,
    select,
    edit,
    editorViewState,
  };
  useEffect(() => {
    document.title = page.seo.title;
    document.documentElement.lang =
      page.locale || project.settings.locale || "zh-Hant";
    let tag = document.querySelector('meta[name="description"]');
    if (!tag) {
      tag = document.createElement("meta");
      tag.setAttribute("name", "description");
      document.head.appendChild(tag);
    }
    tag.setAttribute("content", page.seo.description);
    if (!design && !exported && !preview)
      fetch("/api/view/" + project.id, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ page: page.slug }),
      }).catch(() => {});
  }, [page.id, design, exported, preview]);
  return (
    <div
      className={"site " + (design ? "site-design " : "")+(project.settings.siteIdentity==='lumirax'?'site-lumirax':'')}
      style={
        {
          "--accent": project.theme.accent,
          "--site-dark": project.theme.dark,
          "--site-bg": project.theme.background,
          "--site-font": project.theme.font,
          "--site-radius": project.theme.radius + "px",
        } as CSSProperties
      }
    >
      <a className="skip-link" href="#main-content">
        跳至主要內容
      </a>
      {project.settings.siteIdentity==='lumirax'?<LumiraxHeader project={project} page={page} link={path=>href(ctx,path)}/>:<header className="site-header">
        <a className="brand" href={href(ctx, "/")}>
          <span className="brand-symbol">◒</span>
          {project.brand}
          <small>{project.tagline}</small>
        </a>
        <nav className={menu ? "open" : ""} aria-label="主選單">
          {(
            project.settings.navigation || [
              { label: "設備產品", href: "/equipment" },
              { label: "軟體平台", href: "/software" },
              { label: "新聞中心", href: "/news" },
              { label: "關於晶序", href: "/about" },
            ]
          ).map((item: any, i: number) => (
            <a
              key={i}
              href={href(ctx, item.href)}
              aria-current={"/" + page.slug === item.href ? "page" : undefined}
            >
              {item.label}
            </a>
          ))}
          <a href={href(ctx, "/contact")} className="nav-contact">
            聯絡我們
            <ArrowUpRight size={14} />
          </a>
        </nav>
        {project.pages
          .filter(
            (p) =>
              p.id !== page.id &&
              (p.translationOf === (page.translationOf || page.id) ||
                p.id === page.translationOf),
          )
          .map((p) => (
            <a
              className="site-language"
              key={p.id}
              href={href(ctx, "/" + p.slug)}
              hrefLang={p.locale}
            >
              {p.locale?.startsWith("en") ? "EN" : "中文"}
            </a>
          ))}
        <SiteSearch project={project} base={base} exported={exported||preview} />
        <button
          className="menu-toggle"
          aria-label={menu ? "關閉選單" : "開啟選單"}
          aria-expanded={menu}
          onClick={() => setMenu(!menu)}
        >
          {menu ? <X /> : <Menu />}
        </button>
      </header>}
      <main id="main-content">
        {page.accessDenied ? (
          <MemberArea design={design||preview} exported={exported} />
        ) : (
          page.nodes.map((n) => <NodeView n={n} ctx={ctx} key={n.id} />)
        )}
      </main>
      {project.settings.siteIdentity==='lumirax'?<LumiraxFooter key={page.id} project={project} link={path=>href(ctx,path)} onEdit={design ? editFooter : undefined} onReorder={design ? reorderFooter : undefined}/>:<footer className="site-footer">
        {(project.settings.materialAttributions || []).map((a: any) => (
          <p key={a.url} className="material-attribution">
            圖示：
            <a href={safeLink(a.url)} target="_blank" rel="noopener noreferrer">
              {a.author} / {a.provider || "來源"}
            </a>
          </p>
        ))}
        <div className="footer-top">
          <a className="brand" href={href(ctx, "/")}>
            {project.brand}
            <small>{project.tagline}</small>
          </a>
          <p>
            {project.settings.footerText || "Precision, in every dimension."}
          </p>
          <a href={href(ctx, "/contact")}>
            一起開始
            <ArrowUpRight size={17} />
          </a>
        </div>
        <div className="footer-bottom">
          <span>© 2026 {project.brand}. 虛構品牌示範網站。</span>
          <div>
            {project.pages.some(p=>p.slug==='showcase')&&<a href={href(ctx, "/showcase")}>效果實驗室</a>}
            <a
              href="https://polyhaven.com"
              target="_blank"
              rel="noopener noreferrer"
            >
              Powered by Poly Haven
            </a>
            <a
              href={
                exported
                  ? "./licenses.json"
                  : "/library/licenses/original-CC0.txt"
              }
            >
              素材授權
            </a>
          </div>
        </div>
      </footer>}
    </div>
  );
}
