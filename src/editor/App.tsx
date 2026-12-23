import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import {canvasDropPoint} from '../shared/material-drag.mjs';
import {isFooterOrder, lumiraxFooterSettings, updateFooterLayout} from "../shared/lumirax-footer";
import {
  PanelsTopLeft,
  ShoppingBag,
  Layers,
  Files,
  Plus,
  Image,
  Database,
  Settings,
  HelpCircle,
  Inbox,
  History,
  BarChart3,
  Monitor,
  Tablet,
  Smartphone,
  Undo2,
  Redo2,
  Play,
  Pause,
  Eye,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  ArrowUpRight,
  Search,
  Copy,
  Trash2,
  Lock,
  EyeOff,
  Component,
  Download,
  Upload,
  Check,
  Cloud,
  Globe,
  Menu,
  X,
  MousePointer2,
  Move,
  SlidersHorizontal,
  PanelRightClose,
  PanelLeftClose,
  GripVertical,
  FileText,
  Type,
  Box,
  LayoutGrid,
  Sparkle,
  Video,
  Radio,
  Save,
  AlertTriangle,
} from "lucide-react";
import { useStudio } from "./useStudio";
import type { Project, Page, StudioNode, Asset } from "../shared/types";
import {
  uid,
  clone,
  walk,
  findNode,
  remapNode,
  removeNode,
  moveNode,
  BREAKPOINTS,
  MOTION_PRESETS,
  validateProject,
} from "../shared/core.mjs";
import { blockTemplates } from "../shared/seed.mjs";
import {motionFromMaterial} from '../shared/motion-material.mjs';
import { Inspector } from "./Inspector";
import {
  CmsDialog,
  SettingsDialog,
  RecordsDialog,
  PublishDialog,
  HelpDialog,
  Dialog,
} from "./Dialogs";
import { Input } from "./Fields";
import "./editor.css";
import {PageNavigator} from './PageNavigator';
import {
  usePlatformPreferences,
  PlatformSettings,
} from "./PlatformPreferences";
import { BusinessDialog } from "./BusinessDialog";
import { AdvancedDialog } from "./AdvancedDialog";
import { instance, detachComponent } from "../shared/design.mjs";
import { MaterialLibrary } from "./MaterialLibrary";
import { uploadMaterial } from "./ProductionStudio";
import { ImageCropDialog } from "./ImageCropDialog";
import { CreationWorkspace } from "./CreationWorkspace";
import {FlaticonBrowser} from './FlaticonBrowser';
import {
  materialDescriptor,
  setMaterialMedia,
  applyMaterialAt,
  applyFrames,
  applyFlowTextSize,
  alignFree,
  parentOf,
  convertFree,
  frameValue,
  lockedAncestor,
} from "../shared/canvas-design.mjs";
import "./intuitive-workspace.css";
import './intuitive.css';
import { applySiteTemplate } from "../shared/site-templates.mjs";
import "./platform-theme.css";
import "./compact-workspace.css";
const icons: Record<string, any> = {
  section: LayoutGrid,
  grid: LayoutGrid,
  heading: Type,
  text: FileText,
  button: MousePointer2,
  image: Image,
  icon: Box,
  carousel: PanelsTopLeft,
  particles: Radio,
  product: Box,
  "scroll-product": Box,
  sequence: Image,
  video: Video,
  collection: Database,
  stats: BarChart3,
  marquee: Type,
  accordion: Layers,
  tabs: PanelsTopLeft,
  form: Inbox,
  spacer: Move,
};
const panelNames: Record<string, string> = {
  pages: "頁面",
  layers: "圖層",
  insert: "新增元素",
  assets: "素材",
  components: "可重用區塊",
};
function download(name: string, data: Blob | string) {
  const url = URL.createObjectURL(
    typeof data === "string"
      ? new Blob([data], { type: "application/json" })
      : data,
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
export function App() {
  const studio = useStudio(),
    { project, change, save, undo, redo, api } = studio;
  const platform = usePlatformPreferences(api, !!project);
  const [pageId, setPageId] = useState(""),
    [websites,setWebsites]=useState<Array<{id:string;name:string}>>([]),
    [showWebsites,setShowWebsites]=useState(false),
    [selected, setSelected] = useState(""),
    [panel, setPanel] = useState("assets"),
    [workspace, setWorkspace] = useState("design"),
    [selectedIds, setSelectedIds] = useState<string[]>([]),
    [dragAsset, setDragAsset] = useState<Asset | null>(null),
    [placeMode,setPlaceMode]=useState(false),
    [creationAsset, setCreationAsset] = useState<Asset | null>(null),
    [libraryAsset, setLibraryAsset] = useState<Asset | null>(null),
    [cropNodeId, setCropNodeId] = useState(""),
    [flaticonBrowser,setFlaticonBrowser]=useState(false),
    [management, setManagement] = useState(false),
    [canvasPreview, setCanvasPreview] = useState<Asset | null>(null),
    [previewPageId, setPreviewPageId] = useState(""),
    [breakpoint, setBreakpoint] = useState("desktop"),
    [zoom, setZoom] = useState<number | "fit">("fit"),
    [playing, setPlaying] = useState(false),
    [scrub, setScrub] = useState<number | null>(null),
    [dialog, setDialog] = useState(""),
    [assetTarget, setAssetTarget] = useState<{ id?: string; field?: string; itemIndex?: number }>(
      {},
    ),
    [toast, setToast] = useState(""),
    [assetStats, setAssetStats] = useState<any>(null),
    [query, setQuery] = useState(""),
    [showLeft, setShowLeft] = useState(true),
    [showRight, setShowRight] = useState(()=>innerWidth>=1180),
    [showTimeline, setShowTimeline] = useState(false),
    [stageSize, setStageSize] = useState({ width: 800, height: 600 }),
    [collapsed, setCollapsed] = useState<Set<string>>(new Set()),
    [busy, setBusy] = useState(false);
  const [uploadingImages, setUploadingImages] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null),
    previewFrame = useRef<HTMLIFrameElement>(null),
    activeDrag = useRef<any>(null),
    pointerDrag = useRef<any>(null),
    copiedNode = useRef<StudioNode | null>(null),
    stage = useRef<HTMLDivElement>(null),
    revision = useRef(studio.revision),
    messageVersion = useRef(0),
    loadFile = useRef<HTMLInputElement>(null),
    imageFiles = useRef<HTMLInputElement>(null);
  revision.current = studio.revision;
  useEffect(()=>{if(studio.locked){pointerDrag.current=null;activeDrag.current=null;setDragAsset(null);setPlaceMode(false);void (window as any).websiteStudioGemini?.cancel();void (window as any).websiteStudioGemini?.hide();void (window as any).websiteStudioBrowser?.hide();}},[studio.locked]);
  const page = project?.pages.find((p) => p.id === pageId) || project?.pages[0];
  const selectedNode = project
    ? (findNode(project, selected) as StudioNode | undefined)
    : undefined;
  useEffect(() => {
    if (project && page) {
      if (!pageId) setPageId(page.id);
      if (!selected) setSelected(page.nodes[0]?.id || "");
    }
  }, [project?.id]);
  useEffect(() => {
    if (project)
      api("/assets/stats")
        .then(setAssetStats)
        .catch(() => {});
  }, [project?.id]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(""), 3500);
    return () => clearTimeout(timer);
  }, [toast]);
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const r = new ResizeObserver(([e]) =>
      setStageSize({
        width: e.contentRect.width,
        height: e.contentRect.height,
      }),
    );
    r.observe(el);
    return () => r.disconnect();
  }, [project, showLeft, showRight, showTimeline]);
  function sendState() {
    if (!project || !page) return;
    frame.current?.contentWindow?.postMessage(
      {
        source: "website-studio",
        type: "state",
        project,
        pageId: page.id,
        selected,
        selectedIds: selectedIds.includes(selected) ? selectedIds : [selected],
        breakpoint,
        dragAsset: dragAsset ? materialDescriptor(dragAsset) : null,
        dragId: activeDrag.current?.id,
        placeMode,
        design: !playing,
        footerEditable: !studio.locked,
        scrub: playing ? null : scrub,
        sequence: ++messageVersion.current,
      },
      location.origin,
    );
  }
  useEffect(sendState, [
    project,
    page?.id,
    selected,
    selectedIds,
    breakpoint,
    playing,
    scrub,
    workspace,
    studio.locked,
  ]);
  useEffect(() => {
    frame.current?.contentWindow?.postMessage(
      {
        source: "website-studio",
        type: "material-drag",
        placeMode,
        asset: dragAsset ? materialDescriptor(dragAsset) : null,
        dragId: activeDrag.current?.id,
      },
      location.origin,
    );
  }, [dragAsset,placeMode]);
  function sendCanvasPreview() {
    if (canvasPreview)
      previewFrame.current?.contentWindow?.postMessage(
        {
          source: "material-library",
          asset: canvasPreview,
          pageId: previewPageId,
          progress: playing ? null : (scrub ?? 0.5),
          playing,
          sample: "讓文字，成為設計的風景。",
        },
        location.origin,
      );
  }
  useEffect(sendCanvasPreview, [canvasPreview, previewPageId, playing, scrub]);
  useEffect(() => {
    const listener = (e: MessageEvent) => {
      if (
        e.origin === location.origin &&
        e.source === previewFrame.current?.contentWindow &&
        e.data?.source === "material-preview"
      ) {
        if (e.data.type === "ready") sendCanvasPreview();
        if (e.data.type === "page") setPreviewPageId(e.data.pageId);
        return;
      }
      if (
        e.origin !== location.origin ||
        e.source !== frame.current?.contentWindow ||
        e.data?.source !== "website-canvas"
      )
        return;
      if (e.data.type === "ready") sendState();
      if (e.data.type === "edit-footer" && e.data.pageId === page?.id && !playing && !studio.locked && project?.settings.siteIdentity === 'lumirax') {
        setDialog("footer");
      }
      if (e.data.type === "reorder-footer" && e.data.pageId === page?.id && !playing && !studio.locked
        && !activeDrag.current && project?.settings.siteIdentity === "lumirax") {
        const {order, previous} = e.data;
        const current = lumiraxFooterSettings(project).layout.order;
        if (isFooterOrder(order) && isFooterOrder(previous) && current.every((section, index) => section === previous[index])
          && current.some((section, index) => section !== order[index])) {
          change(draft => updateFooterLayout(draft, {order}));
        } else sendState();
      }
      if (e.data.type === "activity") {
        dispatchEvent(new Event("studio-activity"));
        studio.presence(selected);
      }
      if (e.data.type === "navigate" && typeof e.data.slug === "string") {
        const target = project?.pages.find((p) => p.slug === e.data.slug);
        if (target) {
          setPageId(target.id);
          setSelected(target.nodes[0]?.id || "");
          setScrub(null);
        }
      }
      if (e.data.type === "select" && typeof e.data.id === "string") {
        setSelectedIds((ids) => {
          const previous = ids.length ? ids : selected ? [selected] : [];
          const next = e.data.additive
            ? previous.includes(e.data.id)
              ? previous.filter((id) => id !== e.data.id)
              : [...previous, e.data.id]
            : [e.data.id];
          setSelected(next.at(-1) || "");
          return next;
        });
        setAssetTarget({});
      }
      if (e.data.type === "material-drop") {
        const drag = activeDrag.current;
        if (
          drag &&
          drag.id === e.data.dragId &&
          drag.asset.id === e.data.assetId &&
          e.data.pageId === page?.id
        ) {
          try {
            commitMaterial(drag.asset, e.data.target);
          } catch (error) {
            setToast((error as Error).message);
          }
          endMaterialDrag(true);
        }
      }
      if (e.data.type === "drop-rejected") setToast(e.data.message);
      if (e.data.type === "cancel-drag") endMaterialDrag(true);
      if (e.data.type === "frames" && e.data.pageId === page?.id) {
        try {
          change((p) =>
            Object.assign(p, applyFrames(p, e.data.pageId, e.data.changes)),
          );
        } catch (error) {
          setToast((error as Error).message);
        }
      }
      if (e.data.type === "flow-text-size" && e.data.pageId === page?.id) {
        try {
          change(p => Object.assign(p, applyFlowTextSize(p, e.data.pageId, e.data)));
        } catch (error) {
          setToast((error as Error).message);
        }
      }
      if (e.data.type === "free-measurement" && e.data.pageId === page?.id) {
        try {
          change((p) =>
            Object.assign(
              p,
              convertFree(p, e.data.pageId, e.data.id, e.data.measurements),
            ),
          );
          setToast("已切換自由排版，可直接拖移與縮放");
        } catch (error) {
          setToast((error as Error).message);
        }
      }
      if (e.data.type === "nudge") nudgeSelection(e.data.dx, e.data.dy);
      if (e.data.type === "command")
        canvasCommand(e.data.command, e.data.shift);
      if (
        e.data.type === "edit" &&
        typeof e.data.id === "string" &&
        typeof e.data.text === "string" &&
        e.data.text.length < 50000
      ) {
        change((p) => {
          const n = findNode(p, e.data.id) as StudioNode;
          if (n && !n.locked) n.props.text = e.data.text;
        });
      }
    };
    addEventListener("message", listener);
    return () => removeEventListener("message", listener);
  }, [
    project,
    page?.id,
    selected,
    selectedIds,
    breakpoint,
    playing,
    scrub,
    canvasPreview,
    previewPageId,
    studio.locked,
  ]);
  function commitMaterial(asset: Asset, target: any) {
    if (!project || !page) return;
    const result = applyMaterialAt(project, page.id, asset, target);
    change((p) => Object.assign(p, result.project));
    setPageId(result.pageId);
    setSelected(result.selectedId);
    setSelectedIds([result.selectedId]);
    setToast(result.message);
    setAssetTarget({});
  }
  function beginMaterialDrag(asset: Asset, e: React.DragEvent) {
    setPlaceMode(false);
    if (studio.locked) return;
    e.dataTransfer.setData("application/studio-asset", asset.id);
    e.dataTransfer.effectAllowed = "copy";
    activeDrag.current = { asset, id: crypto.randomUUID() };
    // Native desktop dragging can suspend the parent's next paint. Notify the
    // canvas during dragstart rather than waiting for a React effect to paint.
    frame.current?.contentWindow?.postMessage({
      source: "website-studio", type: "material-drag", placeMode: false,
      asset: materialDescriptor(asset), dragId: activeDrag.current.id,
    }, location.origin);
    setCanvasPreview(null);
    setPlaying(false);
    setDragAsset(asset);
  }
  function pointerMaterialStart(asset: Asset, e: React.PointerEvent) {
    if (e.button!==0 || !e.isPrimary || pointerDrag.current || studio.locked) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pointerDrag.current={asset,pointerId:e.pointerId,x:e.clientX,y:e.clientY,started:false};
  }
  function pointerMaterialMove(e: React.PointerEvent) {
    const drag=pointerDrag.current;
    if (!drag || drag.pointerId!==e.pointerId) return;
    if (!drag.started) {
      if (Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6) return;
      drag.started=true;
      activeDrag.current={asset:drag.asset,id:crypto.randomUUID()};
      setPlaceMode(false);setCanvasPreview(null);setPlaying(false);setDragAsset(drag.asset);
      frame.current?.contentWindow?.postMessage({source:'website-studio',type:'material-drag',placeMode:false,asset:materialDescriptor(drag.asset),dragId:activeDrag.current.id},location.origin);
    }
    e.preventDefault();
    sendPointerMaterial('material-hover',e);
  }
  function sendPointerMaterial(type:string,e: React.PointerEvent) {
    const drag=activeDrag.current,canvas=frame.current;
    if (!drag || !canvas || !page) return false;
    const point=canvasDropPoint(e,canvas.getBoundingClientRect(),{width:canvas.clientWidth,height:canvas.clientHeight});
    if (!point) {
      if(type==='material-hover')canvas.contentWindow?.postMessage({source:'website-studio',type:'material-hover-leave',dragId:drag.id,assetId:drag.asset.id,pageId:page.id},location.origin);
      return false;
    }
    canvas.contentWindow?.postMessage({source:'website-studio',type,dragId:drag.id,assetId:drag.asset.id,pageId:page.id,...point,altKey:e.altKey},location.origin);
    return true;
  }
  function pointerMaterialEnd(e: React.PointerEvent,cancel=false) {
    const drag=pointerDrag.current;
    if (!drag || drag.pointerId!==e.pointerId) return false;
    pointerDrag.current=null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    if (!drag.started) return false;
    e.preventDefault();
    if (!cancel && activeDrag.current) {
      if (!sendPointerMaterial('material-release',e)) {
        const hit=document.elementFromPoint(e.clientX,e.clientY);
        if (hit && stage.current?.contains(hit)) {
          try {commitMaterial(drag.asset,{zone:drag.asset.type==='template'?'page':'canvas'});} catch(error){setToast((error as Error).message);}
        }
      }
    }
    endMaterialDrag(cancel);
    return true;
  }
  function endMaterialDrag(immediate = false) {
    const previous = activeDrag.current;
    const clear = () => {
      if (activeDrag.current !== previous) return;
      activeDrag.current = null;
      setPlaceMode(false);
      setDragAsset(null);
    };
    // A child-frame drop can arrive after the source dragend. Keep the canvas
    // listeners and matching session alive together until that message arrives.
    if (immediate) clear();
    else setTimeout(clear, 500);
  }
  function nudgeSelection(dx: number, dy: number) {
    if (!project || !page) return;
    const ids = selectedIds.includes(selected) ? selectedIds : [selected];
    try {
      const changes = ids.map((id) => {
        const n = findNode(project, id) as StudioNode,
          f = frameValue(n?.props.frame);
        if (!f) throw new Error("箭頭移動適用於自由設計區中的物件");
        return {
          id,
          frame: { ...f, x: Math.max(0, f.x + dx), y: Math.max(0, f.y + dy) },
        };
      });
      change((p) => Object.assign(p, applyFrames(p, page.id, changes)));
    } catch (error) {
      setToast((error as Error).message);
    }
  }
  function canvasCommand(command: string, shift = false) {
    if (command === "s") void save();
    if (command === "z") shift ? redo() : undo();
    if (command === "y") redo();
    if (command === "d") duplicate();
    if (command === "delete") removeSelection();
    if (command === "c" && selectedNode)
      copiedNode.current = clone(selectedNode);
    if (command === "v" && copiedNode.current) {
      const copy = clone(copiedNode.current);
      if (copy.props.frame) {
        copy.props.frame.x += 24;
        copy.props.frame.y += 24;
      }
      insert(copy);
    }
  }
  function removeSelection() {
    if (!page) return;
    const ids = selectedIds.includes(selected) ? selectedIds : [selected];
    change((p) => {
      const pg = p.pages.find((pg) => pg.id === page.id)!;
      for (const id of ids) {
        const n = findNode(p, id) as StudioNode;
        if (n && !n.locked && !lockedAncestor(pg, id)) removeNode(pg.nodes, id);
      }
    });
    setSelected("");
    setSelectedIds([]);
  }
  function addFreeRegion() {
    if (!page) return;
    const n: StudioNode = {
      id: uid(),
      type: "section",
      name: "自由設計區",
      props: { layout: "free", designWidth: 1200, freeHeight: 640 },
      style: { background: "#f5f7fa", padding: 0 },
      children: [],
    };
    change((p) => p.pages.find((pg) => pg.id === page.id)!.nodes.push(n));
    setSelected(n.id);
    setSelectedIds([n.id]);
    setTimeout(
      () =>
        frame.current?.contentWindow?.postMessage(
          { source: "website-studio", type: "scroll", id: n.id },
          location.origin,
        ),
      150,
    );
  }
  const lastInserted = useRef("");
  function toggleFree() {
    if (!selectedNode || !page) return;
    if (selectedNode.props.layout === "free") {
      change((p) => {
        const n = findNode(p, selectedNode.id) as StudioNode;
        delete n.props.layout;
      });
      return;
    }
    frame.current?.contentWindow?.postMessage(
      { source: "website-studio", type: "measure-free", id: selected },
      location.origin,
    );
  }
  async function importImages(files: File[]) {
    if (!files.length || uploadingImages || studio.locked) return;
    setUploadingImages(true);
    let latest: Asset | null = null;
    let count = 0;
    const errors: string[] = [];
    try {
      for (const file of files) {
        try {
          latest = await uploadMaterial(api, file);
          count++;
        } catch (error) {
          errors.push(file.name + '：' + (error as Error).message);
        }
      }
      if (latest) {
        endMaterialDrag(true);
        setWorkspace("design");
        setAssetTarget({});
        setPanel("assets");
        setShowLeft(true);
        setLibraryAsset(latest);
        setToast(`已上傳 ${count} 張圖片，請到「我的素材」查看`);
      }
      if (errors.length) studio.setError(errors.join("\n"));
    } finally {
      setUploadingImages(false);
    }
  }
  function openCreation(asset: Asset | null, kind?: string) {
    setFlaticonBrowser(false);
    setCreationAsset(asset);
    setWorkspace(
      kind ||
        (asset?.type === "model"
          ? "model"
          : ["video","sequence"].includes(asset?.type || "")
            ? "video"
            : "image"),
    );
    setDialog("");
    void save().catch(() => {});
  }
  function selectNode(id: string) {
    setSelected(id);
    setSelectedIds([id]);
    frame.current?.contentWindow?.postMessage(
      { source: "website-studio", type: "scroll", id },
      location.origin,
    );
  }
  const update = (fn: (n: StudioNode) => void) => {
    if (!selectedNode) return;
    change((p) => {
      const n = findNode(p, selected) as StudioNode;
      if (n) fn(n);
    });
  };
  const freeTextFrame = page && selectedNode && ["heading", "text"].includes(selectedNode.type) &&
    parentOf(page, selectedNode.id)?.props.layout === "free" ? frameValue(selectedNode.props.frame) : null;
  function resizeFreeText(axis: "width" | "height", value: number) {
    if (!page || !selectedNode || !freeTextFrame) return;
    try {
      change(p => Object.assign(p, applyFrames(p, page.id, [{
        id: selectedNode.id,
        base: selectedNode.props.frame,
        frame: { ...freeTextFrame, [axis]: value },
      }])));
    } catch (error) {
      setToast((error as Error).message);
    }
  }
  function remove() {
    if (!page || !selectedNode) return;
    if (selectedNode.locked || lockedAncestor(page, selected)) {
      setToast("請先解除鎖定");
      return;
    }
    change((p) => {
      removeNode(p.pages.find((x) => x.id === page.id)!.nodes, selected);
    });
    setSelected("");
  }
  function duplicate() {
    if (!page || !selectedNode) return;
    if (selectedNode.locked || lockedAncestor(page, selected)) { setToast("請先解除鎖定"); return; }
    const copy = remapNode(selectedNode) as StudioNode;
    if (copy.props.frame) {
      copy.props.frame.x += 24;
      copy.props.frame.y += 24;
    }
    change((p) => {
      const pg = p.pages.find((x) => x.id === page.id)!;
      let parent: StudioNode | null = null;
      walk(pg.nodes, (n: StudioNode, pr: StudioNode | null) => {
        if (n.id === selected) parent = pr;
      });
      const nodes = (parent as StudioNode | null)?.children || pg.nodes;
      nodes.splice(nodes.findIndex((n) => n.id === selected) + 1, 0, copy);
    });
    setSelected(copy.id);
    setSelectedIds([copy.id]);
    setToast("已複製元素");
  }
  function move(delta: number) {
    if (!page) return;
    change((p) => {
      const pg = p.pages.find((x) => x.id === page.id)!;
      let parent: StudioNode | null = null;
      walk(pg.nodes, (n: StudioNode, pr: StudioNode | null) => {
        if (n.id === selected) parent = pr;
      });
      const list = (parent as StudioNode | null)?.children || pg.nodes;
      const index = list.findIndex((n) => n.id === selected),
        to = index + delta;
      if (index >= 0 && to >= 0 && to < list.length)
        [list[index], list[to]] = [list[to], list[index]];
    });
  }
  function insert(node: StudioNode) {
    if (!page) return;
    const copy = remapNode(node) as StudioNode;
    change((p) => {
      const selected = findNode(p, selectedNode?.id || "") as StudioNode;
      const pg = p.pages.find((x) => x.id === page.id)!;
      if (
        selected &&
        ["section", "grid"].includes(selected.type) &&
        !selected.locked
      ) {
        if (selected.props.layout === "free") {
          copy.props.frame ||= {
            x: 40,
            y: 40,
            width: copy.type === "heading" ? 520 : 360,
            height:
              copy.type === "heading" ? 100 : copy.type === "text" ? 140 : 240,
            rotation: 0,
          };
        }
        selected.children.push(copy);
      } else if (selected) {
        let parent: StudioNode | null = null;
        walk(pg.nodes, (n: StudioNode, pr: StudioNode | null) => {
          if (n.id === selected.id) parent = pr;
        });
        const list = (parent as StudioNode | null)?.children || pg.nodes;
        if ((parent as StudioNode | null)?.props.layout === "free")
          copy.props.frame ||= {
            x: (selected.props.frame?.x || 0) + 24,
            y: (selected.props.frame?.y || 0) + 24,
            width: copy.type === "heading" ? 520 : 360,
            height:
              copy.type === "heading" ? 100 : copy.type === "text" ? 140 : 240,
            rotation: 0,
          };
        list.splice(list.findIndex((n) => n.id === selected.id) + 1, 0, copy);
      } else pg.nodes.push(copy);
    });
    setSelected(copy.id);
    setSelectedIds([copy.id]);
    lastInserted.current = copy.id;
    setPanel((value) => (value === "assets" ? "assets" : "layers"));
    setToast("已加入 " + copy.name);
  }
  function pickAsset(field?: string, itemIndex?: number) {
    setAssetTarget({ id: selected, field, itemIndex });
    setWorkspace("design");
    setPanel("assets");
    setShowLeft(true);
  }
  function chooseAsset(a: Asset, options: any = {}) {
    if(a.meta?.licenseReview){setToast('請先補上此素材的作者及下載授權');return;}
    if (options.target === "selected" && assetTarget.field === "carouselImage") {
      const carousel = project && findNode(project, selected);
      if (carousel?.id !== assetTarget.id || !carousel?.props.photoOnly ||
          assetTarget.itemIndex === undefined || !carousel.props.slides?.[assetTarget.itemIndex])
        throw new Error("照片位置已變更，請重新選擇。");
      if (!["image", "animated-image", "frame"].includes(a.type))
        throw new Error("請選擇圖片素材。");
      commitMaterial(a, { nodeId: carousel.id, itemIndex: assetTarget.itemIndex });
      return;
    }
    if(a.type==='surface'&&a.meta.pbr){try{commitMaterial(a,{nodeId:selected,zone:'object'});}catch(error){setToast((error as Error).message);}return;}
    if (!project) return;
    const n = findNode(project, selected) as StudioNode | undefined;
    if(options.target==='selected'&&!assetTarget.field&&n?.type==='carousel'&&['image','animated-image','frame'].includes(a.type)){
      const wrapper=[...(frame.current?.contentDocument?.querySelectorAll<HTMLElement>('[data-node-id]')||[])].find(el=>el.dataset.nodeId===n.id),item=wrapper?.querySelector<HTMLElement>('[data-material-item-index]');
      commitMaterial(a,{nodeId:n.id,itemIndex:item?Number(item.dataset.materialItemIndex):0});return;
    }
    if (
      options.target === "selected" &&
      ["video", "sequence", "model"].includes(a.type) &&
      (!n ||
        !(
          a.type === "model" ? ["product", "scroll-product"] : [a.type]
        ).includes(n.type))
    )
      throw new Error(
        "目前元素不適用此素材；請改用「新增至目前頁面」或選取相同類型的元素",
      );
    if (a.type === "template") {
      const applied = applySiteTemplate(
        project,
        { ...a.meta.project, materialId: a.id },
        {
          mode: options.mode || "append",
          pageId: page?.id,
          brand: !!options.brand,
        },
      );
      change((p) => Object.assign(p, applied.project));
      setPageId(applied.pages[0].id);
      setSelected(applied.pages[0].nodes[0]?.id || "");
      setPanel("pages");
      setDialog("");
      setToast(
        "已套用 " + applied.pages.length + " 個範本頁面，可從畫布繼續編輯",
      );
      return;
    }
    if (a.meta.attribution || a.meta.attributions?.length) {
      change((p) => {
        p.settings.materialAttributions = [
          ...new Map(
            [
              ...(p.settings.materialAttributions || []),
              ...(a.meta.attributions || []),
              ...(a.meta.attribution ? [a.meta.attribution] : []),
            ].map((r: any) => [r.url, r]),
          ).values(),
        ];
      });
    }
    if (a.type === "surface") {
      if (!n) throw new Error("請先選取要套用的元素");
      change((p) => {
        (findNode(p, n.id) as StudioNode).props.surface = a.meta.id;
      });
    } else if (a.type === "sequence") {
      if (options.target === "selected" && n?.type === "sequence") {
        change((p) => {
          (findNode(p, n.id) as StudioNode).props.frames = a.meta.frames;
        });
      } else
        insert({
          id: uid(),
          type: "sequence",
          name: a.name,
          props: {
            frames: a.meta.frames,
            height: 500,
            fit: "contain",
            sourceAssetId: a.id,
          },
          style: {},
          children: [],
        });
    } else if (a.type === "block") {
      const b = blockTemplates().find((b) => b.id === a.meta.templateId);
      let node = clone(a.meta.node || b?.node);
      if (node) {
        const map: Record<string, string> = {};
        change((p) => {
          for (const [id, collection] of Object.entries(
            a.meta.collections || {},
          )) {
            const next = uid("collection");
            map[id] = next;
            p.collections[next] = collection as any;
          }
          p.settings.fontCss = [
            ...new Set([
              ...(p.settings.fontCss || []),
              ...(a.meta.fontCss || []),
            ]),
          ];
        });
        walk([node], (n: any) => {
          if (map[n.props.collection])
            n.props.collection = map[n.props.collection];
        });
        insert(node as StudioNode);
      }
    } else if (a.type === "motion") {
      if (!n) {
        setToast("請先選取要套用的元素");
        return;
      }
      change((p) => {
        const target = findNode(p, n.id) as StudioNode;
        target.motion = motionFromMaterial(a);
      });
      setToast("已套用動畫");
    } else if (a.type === "font") {
      change((p) => {
        const family =
          a.meta.family ||
          (a.id === "font-inter" ? "Inter Variable" : "Noto Sans TC Variable");
        const font = `"${family}", "Noto Sans TC Variable", sans-serif`;
        p.settings.fontCss = [
          ...new Set([...(p.settings.fontCss || []), a.path]),
        ];
        if (options.target === "selected" && n)
          (findNode(p, n.id) as StudioNode).style.fontFamily = font;
        else p.theme.font = font;
      });
    } else if (a.type === "hdri") {
      if (!n || !["product", "scroll-product"].includes(n.type)) {
        setToast("請先選取產品模型或滾動產品場景");
        return;
      }
      change((p) => {
        (findNode(p, n.id) as StudioNode).props.environment = a.path;
      });
    } else if (a.type === "model") {
      if (!a.meta.modelSrc && !a.meta.model)
        throw new Error("此模型需先至生成工作台分析並轉為 GLB");
      if (
        options.target === "selected" &&
        n &&
        ["product", "scroll-product"].includes(n.type)
      ) {
        change((p) => {
          if (a.meta.modelSrc)
            (findNode(p, n.id) as StudioNode).props.modelSrc = a.meta.modelSrc;
          else {
            (findNode(p, n.id) as StudioNode).props.model = a.meta.model;
            delete (findNode(p, n.id) as StudioNode).props.modelSrc;
          }
        });
      } else {
        insert({
          id: uid(),
          type: "product",
          name: a.name,
          props: {
            model: a.meta.model || "edge",
            modelSrc: a.meta.modelSrc || "",
            height: 440,
            rotate: true,
          },
          style: {},
          children: [],
        });
      }
    } else if (a.type === "video") {
      if (options.target === "selected" && n && n.type === "video") {
        change((p) => {
          setMaterialMedia((findNode(p, n.id) as StudioNode).props,'src',a);
        });
      } else {
        insert({
          id: uid(),
          type: "video",
          name: a.name,
          props: {
            src: a.path,
            height: 500,
            controls: true,
            scrollScrub: false,
          },
          style: {},
          children: [],
        });
      }
    } else if (["image", "animated-image", "icon", "frame"].includes(a.type)) {
      if (options.target === "background" && n) {
        change((p) => {
          setMaterialMedia((findNode(p,n.id)as StudioNode).props,'backgroundImage',a);
        });
      } else if (n && options.target === "selected") {
        if (
          !assetTarget.field &&
          !["image", "icon", "video", "section", "grid"].includes(n.type)
        )
          throw new Error("請選取圖片、圖示或背景容器，或改用新增至頁面");
        change((p) => {
          const target = findNode(p, n.id) as StudioNode;
          if (assetTarget.field === "frames") {
            target.props.frames ??= [];
            target.props.frames.push(a.path);
          } else {
            setMaterialMedia(target.props,assetTarget.field||(['section','grid'].includes(n.type)?'backgroundImage':'src'),a);
            if (a.type === "image") target.props.alt = a.name;
          }
        });
      } else {
        insert({
          id: uid(),
          name: a.name,
          type: a.type === "icon" ? "icon" : "image",
          props: { src: a.path, alt: a.name,staticPoster:a.meta.staticPoster },
          style: a.type === "icon" ? {} : { width: "100%", borderRadius: 16 },
          children: [],
        });
      }
    }
    setDialog("");
  }
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest('input,textarea,select,[contenteditable="true"]'))
        return;
      const modifier = e.ctrlKey || e.metaKey;
      if (workspace !== "design") return;
      if (e.key === "Escape") endMaterialDrag(true);
      if (modifier && e.key.toLowerCase() === "s") {
        e.preventDefault();
        save().catch(() => {});
      } else if (modifier && e.key.toLowerCase() === "z") {
        e.preventDefault();
        e.shiftKey ? redo() : undo();
      } else if (modifier && e.key.toLowerCase() === "y") {
        e.preventDefault();
        redo();
      } else if (modifier && e.key.toLowerCase() === "d") {
        e.preventDefault();
        duplicate();
      } else if (e.key === "Delete" && !dialog) {
        e.preventDefault();
        removeSelection();
      }
    };
    addEventListener("keydown", handler);
    return () => removeEventListener("keydown", handler);
  }, [selected, selectedIds, project, dialog, workspace]);
  async function preview() {
    setBusy(true);
    try {
      await save();
      window.open(
        "/preview/"+project!.id+"/" + (page?.slug || ""),
        "_blank",
        "noopener",
      );
    } catch (e) {
      studio.setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function exportWebsite() {
    setBusy(true);
    try {
      await save();
      download(
        project!.id+"-website.zip",
        await studio.getDownload("/project/"+project!.id+"/export"),
      );
      setToast("網站套件已匯出");
    } catch (e) {
      studio.setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function importProject(file: File | undefined) {
    if (!file) return;
    try {
      const incoming = JSON.parse(await file.text());
      incoming.id = project!.id;
      const errors = validateProject(incoming);
      if (errors.length) throw new Error(errors.join("；"));
      change((p) => {
        Object.assign(p, incoming);
      });
      setPageId(incoming.pages[0].id);
      setSelected(incoming.pages[0].nodes[0]?.id || "");
      setToast("已載入專案，可復原此次變更");
    } catch (e) {
      studio.setError((e as Error).message);
    }
  }
  if (!project || !page)
    return (
      <div className="studio loading-screen">
        <div className="studio-mark">◒</div>
        <h1>官網管理</h1>
        <p>{studio.error || studio.status}</p>
        {studio.error && (
          <button onClick={() => location.reload()}>重新載入</button>
        )}
      </div>
    );
  const viewport = (
      {
        ...BREAKPOINTS,
        ...Object.fromEntries(
          (project.settings.breakpoints || []).map((b: any) => [b.id, b.width]),
        ),
      } as Record<string, number>
    )[breakpoint],
    scale =
      zoom === "fit"
        ? Math.max(0.1, Math.min(1, (stageSize.width - 64) / viewport))
        : zoom / 100,
    frameHeight = Math.max(600, (stageSize.height - 80) / Math.max(0.1, scale));
  const tracks: StudioNode[] = [];
  walk(page.nodes, (n: StudioNode) => {
    if (n.motion && n.motion.trigger !== "none") tracks.push(n);
  });
  const displayTracks = selectedNode?.motion
    ? [selectedNode, ...tracks.filter((n) => n.id !== selected).slice(0, 3)]
    : tracks.slice(0, 4);
  return (
    <div
      data-workspace={workspace}
      data-ui-theme={platform.theme}
      data-workspace-size={
        innerWidth / platform.preferences.readingZoom < 700
          ? "narrow"
          : innerWidth / platform.preferences.readingZoom < 1100 ||
              platform.fontScale > 1.5
            ? "compact"
            : "full"
      }
      style={
        {
          "--studio-font-scale": platform.fontScale,
          "--reading-zoom": platform.preferences.readingZoom,
          "--studio-reading-zoom": platform.preferences.readingZoom,
          zoom: platform.preferences.readingZoom,
          width: 100 / platform.preferences.readingZoom + "vw",
          height: 100 / platform.preferences.readingZoom + "dvh",
        } as CSSProperties
      }
      className={
        "studio intuitive-studio " +
        (panel === "assets" ? "materials-open " : "") +
        (!showLeft ? "left-hidden " : "") +
        (!showRight||canvasPreview ? "right-hidden " : "") +
        (canvasPreview?'material-preview-active ':'')+
        (!showTimeline ? "timeline-hidden" : "")
      }
    >
      <header className="studio-header">
        <div className="studio-identity">
          <img
            className="platform-logo"
            src={"/platform/company-logo-" + platform.theme + ".svg"}
            alt="LUMiRAX 洸研科技"
          />
          <div>
            <strong>官網管理</strong>
            <span>WEB STUDIO</span>
          </div>
        </div>
        <div className="website-picker" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node|null))setShowWebsites(false);}} onKeyDown={e=>{if(e.key==='Escape')setShowWebsites(false);}}><button
          className="project-switch"
          aria-expanded={showWebsites}
          onClick={() => {setShowWebsites(!showWebsites);void api('/projects').then(setWebsites).catch(e=>studio.setError(e.message));}}
        >
          <span>{project.name}</span>
          <ChevronDown size={12} />
        </button>{showWebsites&&<div className="website-options"><strong>選擇網站</strong>{websites.map(site=><button key={site.id} aria-current={site.id===project.id?'true':undefined} onClick={()=>{void save().then(()=>{location.href='/?project='+encodeURIComponent(site.id);}).catch(e=>studio.setError(e.message));}}>{site.name}{site.id===project.id?' ✓':''}</button>)}<button onClick={()=>{setShowWebsites(false);setDialog('settings');}}>目前網站設定</button></div>}</div>
        <div className="save-state" title={studio.status}>
          <span className={studio.dirty ? "dirty-dot" : "saved-dot"} />
          <span>{studio.status}</span>
        </div>
        <div className="header-actions">
          {workspace !== "design" && (
            <button
              className="header-button"
              onClick={() => setWorkspace("design")}
            >
              ← 返回網頁設計
            </button>
          )}
          <PlatformSettings value={platform} />
          <span className="presence-badge">{studio.presenceLabel}</span>
          <span className="workspace-badge">本機工作區</span>
          <button
            className="header-button preview-button design-only"
            onClick={preview}
            disabled={busy}
          >
            <Eye size={14} />
            <span>預覽</span>
            <ArrowUpRight size={12} />
          </button>
          <button
            className="primary-button publish-button design-only"
            onClick={() => setDialog("publish")}
          >
            發布
            <ChevronDown size={13} />
          </button>
          <div className="avatar" title="隔離開發工作區">
            W
          </div>
        </div>
      </header>
      <nav className="tool-rail" aria-label="工作台工具">
        {[
          ["pages", Files, "頁面"],
          ["layers", Layers, "圖層"],
          ["insert", Plus, "新增元素"],
          ["assets", Image, "素材庫"],
          ["components", Component, "可重用區塊"],
        ].map(([id, Icon, title]) => {
          const I = Icon as any;
          return (
            <button
              key={String(id)}
              aria-label={String(title)}
              title={String(title)}
              className={panel === id ? "active" : ""}
              onClick={() => {
                setWorkspace("design");
                endMaterialDrag(true);
                if (id === "assets") {
                  setAssetTarget({});
                  setPanel("assets");
                  setShowLeft(true);
                } else {
                  setPanel(String(id));
                  setShowLeft(true);
                }
              }}
            >
              <I size={18} />
              <span>{String(title)}</span>
            </button>
          );
        })}
        <button type="button" className="studio-upload-images" title="上傳自己的圖片"
          aria-label={uploadingImages ? "圖片上傳中" : "上傳圖片"}
          disabled={uploadingImages || studio.locked} onClick={() => imageFiles.current?.click()}>
          <Upload size={18}/><span>{uploadingImages ? "上傳中…" : "上傳圖片"}</span>
        </button>
        <input ref={imageFiles} type="file" aria-label="選擇要上傳的圖片" hidden multiple
          accept=".png,.jpg,.jpeg,.webp,.gif,.svg"
          onChange={event => {
            const files = Array.from(event.currentTarget.files ?? []);
            event.currentTarget.value = "";
            void importImages(files);
          }}/>
        <div className="rail-divider" />
        {(
          [
            ["image", Image, "圖片生成"],
            ["video", Video, "影片生成"],
            ["model", Box, "模型動畫"],
          ] as const
        ).map(([id, Icon, title]) => (
          <button
            key={id}
            aria-label={title}
            title={title}
            className={workspace === id ? "active" : ""}
            onClick={() => openCreation(null, id)}
          >
            <Icon size={18} />
            <span>{title}</span>
          </button>
        ))}
        <div className="rail-divider" />
        <button
          aria-label="管理與設定"
          className={management ? "active" : ""}
          onClick={() => setManagement((v) => !v)}
        >
          <Settings size={18} />
          <span>更多管理</span>
        </button>
        {management &&
          [
            ["business", ShoppingBag, "商務與訪客"],
            ["advanced", SlidersHorizontal, "進階設計與協作"],
            ["cms", Database, "內容管理"],
            ["submissions", Inbox, "表單收件"],
            ["analytics", BarChart3, "瀏覽統計"],
            ["history", History, "版本紀錄"],
          ].map(([id, Icon, title]) => {
            const I = Icon as any;
            return (
              <button
                key={String(id)}
                aria-label={String(title)}
                title={String(title)}
                onClick={() => setDialog(String(id))}
              >
                <I size={17} />
                <span>{String(title)}</span>
              </button>
            );
          })}
        <div className="rail-bottom">
          <button
            aria-label="網站設定"
            title="網站設定"
            onClick={() => setDialog("settings")}
          >
            <Settings size={17} />
          </button>
          <button
            aria-label="操作教學"
            title="操作教學"
            onClick={() => setDialog("help")}
          >
            <HelpCircle size={17} />
          </button>
        </div>
      </nav>
      {(["image", "video", "model"] as const).map((kind) => (
        <section
          key={kind}
          className="creation-shell"
          hidden={workspace !== kind}
        >
          <CreationWorkspace
            kind={kind}
            active={workspace === kind && !studio.locked}
            sessionActive={!studio.locked}
            api={api}
            getDownload={studio.getDownload}
            seedAsset={workspace === kind ? creationAsset : null}
            onUse={(asset) => {
              setWorkspace("design");
              setPanel("assets");
              setShowLeft(true);
              setLibraryAsset(asset);
              setToast("已加入素材庫，拖到畫布即可套用：" + asset.name);
              api("/assets/stats").then(setAssetStats);
            }}
          />
        </section>
      ))}
      <aside className="left-panel">
        <div className="panel-heading">
          <span>{panelNames[panel]}</span>
          <div>
            <button
              className="icon-button"
              aria-label="收合左側面板"
              onClick={() => setShowLeft(false)}
            >
              <PanelLeftClose size={13} />
            </button>
            <button
              className="icon-button"
              aria-label="新增元素"
              onClick={() => setPanel("insert")}
            >
              <Plus size={14} />
            </button>
          </div>
        </div>
        {["layers", "insert"].includes(panel) && (
          <label className="panel-search">
            <Search size={13} />
            <input
              aria-label={panel === "layers" ? "搜尋圖層" : "搜尋區塊"}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={panel === "layers" ? "搜尋圖層…" : "搜尋區塊…"}
            />
            <kbd>⌕</kbd>
          </label>
        )}
        {panel === "assets" && (
          <MaterialLibrary
            key={assetTarget.field === "carouselImage" ? `carouselImage-${assetTarget.itemIndex}` : assetTarget.field || "browse"}
            embedded
            focusAsset={libraryAsset}
            onFlaticonBrowse={()=>{setFlaticonBrowser(true);setCanvasPreview(null);setPlaying(false);}}
            api={api}
            project={project}
            page={page}
            node={selectedNode || null}
            targetField={assetTarget.field}
            save={save}
            getDownload={studio.getDownload}
            close={() => setPanel("layers")}
            choose={chooseAsset}
            onDragStart={beginMaterialDrag}
            onPointerDragStart={pointerMaterialStart}
            onPointerDragMove={pointerMaterialMove}
            onPointerDragEnd={pointerMaterialEnd}
            onPick={asset=>{activeDrag.current={asset,id:crypto.randomUUID()};setCanvasPreview(null);setPlaying(false);setPlaceMode(true);setDragAsset(asset);setToast('點選畫布上亮起的位置，Esc 取消');}}
            onDragEnd={() => endMaterialDrag()}
            onEditAsset={(a) => openCreation(a)}
            onCanvasPreview={(a) => {
              setCanvasPreview(a);
              setPreviewPageId(a.meta.project?.pages[0]?.id || "");
              setPlaying(false);
              setScrub(null);
            }}
            initialType={
              assetTarget.field === "environment"
                ? "hdri"
                : assetTarget.field === "modelSrc"
                  ? "model"
                  : assetTarget.field === "frames"
                    ? "sequence"
                    : assetTarget.field === "video"
                      ? "video"
                      : "image"
            }
            onChanged={() => {
              api("/assets/stats")
                .then(setAssetStats)
                .catch(() => {});
            }}
          />
        )}
        <div className="left-scroll" hidden={panel === "assets"}>
          {panel === "layers" && (
            <>
              <div className="tree-page">
                <Globe size={12} />
                <span>{page.name}</span>
                <small>BODY</small>
              </div>
              <div className="layer-tree">
                {page.nodes.map((n) => (
                  <Layer key={n.id} n={n} depth={0} />
                ))}
              </div>
              <button
                className="add-section"
                onClick={() => setPanel("insert")}
              >
                <Plus size={13} />
                新增區段
              </button>
            </>
          )}
          {panel === "pages" && (
            <>
              <div className="page-group-title">
                網站頁面<span>{project.pages.length}</span>
              </div>
              <PageNavigator pages={project.pages} current={page.id} select={pg=>{setPageId(pg.id);setSelected(pg.nodes[0]?.id||'');setScrub(null);}}/>
              <button
                className="add-section"
                onClick={() => {
                  const id = uid("page");
                  change((p) => {
                    p.pages.push({
                      id,
                      name: "新頁面",
                      slug: "page-" + id.slice(-6),
                      nodes: [],
                      seo: { title: "新頁面｜" + p.brand, description: "" },
                    });
                  });
                  setPageId(id);
                  setSelected("");
                }}
              >
                <Plus size={13} />
                新增頁面
              </button>
              <div className="page-properties">
                <Input
                  label="頁面名稱"
                  value={page.name}
                  onChange={(v) =>
                    change((p) => {
                      p.pages.find((pg) => pg.id === page.id)!.name = v;
                    })
                  }
                />
                <Input
                  label="網址 slug"
                  value={page.slug}
                  onChange={(v) => {
                    if (
                      /^[a-z0-9-]*$/.test(v) &&
                      !project.pages.some(
                        (pg) => pg.id !== page.id && pg.slug === v,
                      )
                    )
                      change((p) => {
                        p.pages.find((pg) => pg.id === page.id)!.slug = v;
                      });
                  }}
                />
                <div className="row-buttons">
                  <button
                    onClick={() => {
                      const copy = clone(page);
                      copy.id = uid("page");
                      copy.name += " 副本";
                      copy.slug =
                        (copy.slug || "home") + "-" + copy.id.slice(-4);
                      copy.nodes = copy.nodes.map(remapNode) as StudioNode[];
                      change((p) => {
                        p.pages.push(copy);
                      });
                      setPageId(copy.id);
                      setSelected(copy.nodes[0]?.id || "");
                    }}
                  >
                    <Copy size={12} />
                    複製
                  </button>
                  <button
                    disabled={project.pages.length <= 1 || page.slug === ""}
                    onClick={() => {
                      change((p) => {
                        p.pages = p.pages.filter((pg) => pg.id !== page.id);
                      });
                      setPageId(project.pages[0].id);
                      setSelected("");
                    }}
                  >
                    <Trash2 size={12} />
                    刪除
                  </button>
                </div>
                <button
                  className="small-button"
                  onClick={() => {
                    const copy = clone(page);
                    copy.id = uid("page");
                    copy.locale = "en";
                    copy.name += " · EN";
                    copy.slug =
                      (copy.slug || "home") + "-en-" + copy.id.slice(-4);
                    copy.nodes = copy.nodes.map(remapNode) as StudioNode[];
                    change((p) => {
                      p.pages.push(copy);
                    });
                    setPageId(copy.id);
                    setSelected(copy.nodes[0]?.id || "");
                    setToast("已建立英文語系副本，請編輯譯文");
                  }}
                >
                  建立英文語系副本
                </button>
              </div>
            </>
          )}
          {panel === "insert" && (
            <>
              {[
                "基本",
                "版面",
                "首屏",
                "動態",
                "媒體",
                "區段",
                "內容",
                "互動",
              ].map((category) => {
                const list = blockTemplates().filter(
                  (b) => b.category === category && b.name.includes(query),
                );
                return list.length ? (
                  <section className="insert-group" key={category}>
                    <h3>{category}</h3>
                    <div className="insert-grid">
                      {list.map((b) => {
                        const Icon = icons[b.node.type] || Box;
                        return (
                          <button
                            key={b.id}
                            onClick={() => insert(b.node as StudioNode)}
                            draggable
                            onDragStart={(e) => {
                              e.dataTransfer.setData(
                                "application/studio-block",
                                b.id,
                              );
                            }}
                          >
                            <Icon size={22} />
                            <span>{b.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                ) : null;
              })}
            </>
          )}
          {panel === "components" && (
            <>
              <div className="component-note">
                <Component size={25} />
                <p>將設計好的區段儲存為可重用區塊，再插入任何頁面。</p>
              </div>
              {project.components.map((c) => (
                <div className="component-row" key={c.id}>
                  <button onClick={() => insert(instance(c))}>
                    <Component size={14} />
                    {c.name}
                  </button>
                  <button
                    aria-label={"移除區塊 " + c.name}
                    onClick={() =>
                      change((p) => {
                        detachComponent(p, c.id);
                      })
                    }
                  >
                    <X size={12} />
                  </button>
                </div>
              ))}
              {selectedNode && (
                <button
                  className="add-section"
                  onClick={() => {
                    change((p) => {
                      p.components.push(remapNode(selectedNode) as StudioNode);
                    });
                    setToast("已儲存可重用區塊");
                  }}
                >
                  <Plus size={13} />
                  儲存選取區塊
                </button>
              )}
            </>
          )}
        </div>
        <div className="panel-footer">
          <span className="asset-total">
            {assetStats?.total.toLocaleString() || "—"} 份素材
          </span>
          <button
            onClick={() => {
              setPanel("assets");
              setShowLeft(true);
            }}
          >
            瀏覽素材庫
            <ArrowUpRight size={11} />
          </button>
        </div>
      </aside>
      <div className="canvas-toolbar">
        <div className="toolbar-left">
          <button
            className="icon-button"
            title="切換左側面板"
            aria-label="切換左側面板"
            onClick={() => setShowLeft(!showLeft)}
          >
            <PanelLeftClose size={14} />
          </button>
          <span className="toolbar-divider" />
          <button
            className="icon-button"
            aria-label="復原"
            title="復原 Ctrl+Z"
            disabled={!studio.canUndo}
            onClick={undo}
          >
            <Undo2 size={14} />
          </button>
          <button
            className="icon-button"
            aria-label="重做"
            title="重做 Ctrl+Shift+Z"
            disabled={!studio.canRedo}
            onClick={redo}
          >
            <Redo2 size={14} />
          </button>
          <span className="toolbar-divider" />
          <div className="page-crumb">
            <Globe size={12} />
            <span>{page.name}</span>
            <ChevronDown size={11} />
            <select
              aria-label="目前頁面"
              value={page.id}
              onChange={(e) => {
                const pg = project.pages.find((p) => p.id === e.target.value)!;
                setPageId(pg.id);
                setSelected(pg.nodes[0]?.id || "");
              }}
            >
              {project.pages.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <button className="quick-add-button" onClick={addFreeRegion}>
            ＋自由設計區
          </button>
          <button
            className="quick-add-button"
            onClick={() =>
              insert({
                id: uid(),
                type: "heading",
                name: "文字",
                props: { text: "在這裡輸入文字", level: 2 },
                style: { fontSize: 40 },
                children: [],
              })
            }
          >
            文字
          </button>
          {selectedNode && ["section", "grid"].includes(selectedNode.type) && (
            <button className="quick-add-button" onClick={toggleFree}>
              {selectedNode.props.layout === "free"
                ? "切回流動排版"
                : "轉為自由排版"}
            </button>
          )}
        </div>
        <div className="device-selector" role="group" aria-label="響應式裝置">
          {[
            ["desktop", Monitor, "桌面"],
            ["tablet", Tablet, "平板"],
            ["mobile", Smartphone, "手機"],
          ].map(([id, Icon, label]) => {
            const I = Icon as any;
            return (
              <button
                key={String(id)}
                className={breakpoint === id ? "active" : ""}
                aria-label={String(label)}
                title={String(label)}
                onClick={() => setBreakpoint(String(id))}
              >
                <I size={15} />
              </button>
            );
          })}
          <span>
            {viewport}
            <small>px</small>
          </span>
        </div>
        <div className="toolbar-right">
          {!!project.settings.breakpoints?.length && (
            <select
              aria-label="自訂斷點"
              value={breakpoint}
              onChange={(e) => setBreakpoint(e.target.value)}
            >
              <option value="desktop">桌面</option>
              <option value="tablet">平板</option>
              <option value="mobile">手機</option>
              {project.settings.breakpoints.map((b: any) => (
                <option key={b.id} value={b.id}>
                  {b.name} {b.width}px
                </option>
              ))}
            </select>
          )}
          <select
            aria-label="畫布縮放"
            value={zoom}
            onChange={(e) =>
              setZoom(e.target.value === "fit" ? "fit" : +e.target.value)
            }
          >
            <option value="fit">適合畫面</option>
            {[25, 50, 75, 100, 125].map((v) => (
              <option key={v} value={v}>
                {v}%
              </option>
            ))}
          </select>
          <button
            className={"icon-button " + (playing ? "active" : "")}
            title={playing ? "暫停動畫" : "播放動畫"}
            aria-label={playing ? "暫停動畫" : "播放動畫"}
            onClick={() => {
              setPlaying(!playing);
              setScrub(null);
            }}
          >
            {playing ? <Pause size={14} /> : <Play size={14} />}
          </button>
          <button
            className="icon-button"
            title="切換屬性面板"
            aria-label="切換屬性面板"
            disabled={!!canvasPreview}
            onClick={() => setShowRight(!showRight)}
          >
            <SlidersHorizontal size={14} />
          </button>
        </div>
      </div>
      <div
        className="stage"
        ref={stage}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          if (activeDrag.current) {
            e.preventDefault();
            try {
              commitMaterial(activeDrag.current.asset, {
                zone:
                  activeDrag.current.asset.type === "template"
                    ? "page"
                    : "canvas",
              });
            } catch (error) {
              setToast((error as Error).message);
            }
            endMaterialDrag(true);
            return;
          }
          const id = e.dataTransfer.getData("application/studio-block");
          const b = blockTemplates().find((b) => b.id === id);
          if (b) insert(b.node as StudioNode);
        }}
      >
        {flaticonBrowser&&<FlaticonBrowser visible={!dialog&&workspace==='design'} search={query} close={()=>setFlaticonBrowser(false)} onImport={(asset)=>{setLibraryAsset(asset);setPanel('assets');setShowLeft(true);api('/assets/stats').then(setAssetStats).catch(()=>{});setToast(asset.meta.licenseReview?'圖示已入庫，請補上作者及授權':'圖示已加入素材庫：'+asset.name);}}/>}
        {dragAsset && (
          <div
            className={
              "canvas-page-drop " +
              (dragAsset.type === "template" ? "accepts" : "")
            }
            onClick={() => { if (!placeMode || !activeDrag.current) return; try { commitMaterial(activeDrag.current.asset, {zone: activeDrag.current.asset.type === "template" ? "page" : "canvas"}); } catch(error) {setToast((error as Error).message);} endMaterialDrag(true); }}
            onDragOver={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
            onDrop={(e) => {
              e.preventDefault();
              e.stopPropagation();
              const a = activeDrag.current?.asset;
              if (a) {
                try {
                  commitMaterial(a, {
                    zone: a.type === "template" ? "page" : "canvas",
                  });
                } catch (error) {
                  setToast((error as Error).message);
                }
                endMaterialDrag(true);
              }
            }}
          >
            {dragAsset.type === "template"
              ? `放到這裡，新增完整整站範本（${dragAsset.meta.pageCount || 1} 頁）`
              : "放到空白區新增元素，或拖入畫布上亮起的位置"}
          </div>
        )}
        {selectedIds.length > 1 && (
          <div className="canvas-align-bar">
            <span>已選 {selectedIds.length} 個物件</span>
            {[
              ["left", "靠左"],
              ["center-x", "水平置中"],
              ["top", "靠上"],
              ["center-y", "垂直置中"],
              ["distribute-x", "水平分布"],
              ["distribute-y", "垂直分布"],
            ].map(([action, label]) => (
              <button
                key={action}
                onClick={() => {
                  try {
                    change((p) =>
                      Object.assign(
                        p,
                        alignFree(p, page.id, selectedIds, action),
                      ),
                    );
                  } catch (error) {
                    setToast((error as Error).message);
                  }
                }}
              >
                {label}
              </button>
            ))}
          </div>
        )}
        {canvasPreview && (
          <div className="canvas-preview-notice">
            <span>素材預覽 · {canvasPreview.name}（尚未套用）</span>
            <button onClick={() => setCanvasPreview(null)}>返回設計</button>
            {canvasPreview.type === "template" && (
              <button
                onClick={() => {
                  commitMaterial(canvasPreview, { zone: "page" });
                  setCanvasPreview(null);
                }}
              >
                新增這套整站頁面
              </button>
            )}
          </div>
        )}
        <div className="canvas-ruler">
          <span>
            {breakpoint === "desktop"
              ? "Desktop"
              : breakpoint === "tablet"
                ? "Tablet"
                : "Mobile"}
          </span>
          <span>
            {viewport} × {Math.round(frameHeight)}
          </span>
          <span>{Math.round(scale * 100)}%</span>
        </div>
        <div className="artboard-scroll">
          <div
            className="artboard-shell"
            style={{ width: viewport * scale, height: frameHeight * scale }}
          >
            <iframe
              hidden={!!canvasPreview}
              title="網頁設計畫布"
              ref={frame}
              src={"/canvas/"+project.id}
              onLoad={sendState}
              style={{
                width: viewport,
                height: frameHeight,
                transform: `scale(${scale})`,
                transformOrigin: "top left",
              }}
            />
            {canvasPreview && (
              <iframe
                title="素材畫布預覽"
                ref={previewFrame}
                src="/material-preview"
                onLoad={sendCanvasPreview}
                style={{
                  width: viewport,
                  height: frameHeight,
                  transform: `scale(${scale})`,
                  transformOrigin: "top left",
                }}
              />
            )}
          </div>
        </div>
        <div className="stage-status">
          <span>
            <MousePointer2 size={10} />
            {playing ? "互動預覽中" : "選取模式"}
          </span>
          <span>拖放素材 · 雙擊改文字 · Shift 多選 · Alt 查看間距 · 箭頭微調</span>
          <span>{selectedNode?.name || "未選取元素"}</span>
        </div>
      </div>
      <Inspector
        node={selectedNode || null}
        project={project}
        breakpoint={breakpoint}
        viewport={viewport}
        update={update}
        freeTextFrame={freeTextFrame}
        resizeFreeText={resizeFreeText}
        remove={remove}
        duplicate={duplicate}
        move={move}
        pickAsset={pickAsset}
        cropImage={() => setCropNodeId(selectedNode?.id || "")}
        makeComponent={() => {
          if (!selectedNode) return;
          change((p) => {
            p.components.push(remapNode(selectedNode) as StudioNode);
          });
          setToast("已儲存可重用區塊");
        }}
      />
      <section className="timeline">
        <header>
          <div>
            <button
              className="icon-button"
              aria-label="切換動畫時間軸"
              onClick={() => setShowTimeline(!showTimeline)}
            >
              {showTimeline ? (
                <ChevronDown size={13} />
              ) : (
                <ChevronRight size={13} />
              )}
            </button>
            <span>動態時間軸</span>
            <small>
              {selectedNode?.motion?.trigger === "scroll"
                ? "SCROLL"
                : "INTERACTION"}
            </small>
          </div>
          <div>
            <button
              className="small-button"
              onClick={() => {
                setScrub(null);
                setPlaying(false);
              }}
            >
              重設
            </button>
            <span>
              {scrub === null ? "—" : Math.round(scrub * 100) + "%"}
              <small> / 100%</small>
            </span>
            <button
              className="icon-button"
              aria-label="儲存草稿"
              title="儲存草稿"
              onClick={() => save().catch(() => {})}
            >
              <Save size={13} />
            </button>
          </div>
        </header>
        <div className="timeline-body">
          <div className="track-labels">
            <div className="track-header">元素 / 觸發</div>
            {displayTracks.map((n) => (
              <button
                className={n.id === selected ? "active" : ""}
                key={n.id}
                onClick={() => selectNode(n.id)}
              >
                <span>{n.name}</span>
                <small>{n.motion?.trigger}</small>
              </button>
            ))}
          </div>
          <div className="track-area">
            <div className="timeline-ruler">
              {[0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100].map((n) => (
                <span key={n}>{n}%</span>
              ))}
            </div>
            <input
              className="timeline-scrubber"
              aria-label="動畫預覽進度"
              type="range"
              min="0"
              max="100"
              value={scrub === null ? 100 : scrub * 100}
              onChange={(e) => {
                setPlaying(false);
                setScrub(+e.target.value / 100);
              }}
            />
            {displayTracks.map((n, i) => (
              <div
                className={"track-lane " + (n.id === selected ? "active" : "")}
                key={n.id}
              >
                <button
                  className="track-bar"
                  style={{
                    left:
                      (n.motion?.trigger === "scroll"
                        ? n.motion.start
                        : 5 + i * 3) + "%",
                    width:
                      (n.motion?.trigger === "scroll"
                        ? Math.max(5, n.motion.end - n.motion.start)
                        : 70 - i * 7) + "%",
                  }}
                  onClick={() => {
                    selectNode(n.id);
                    setScrub(0.5);
                  }}
                >
                  <i />
                  <span>
                    {
                      n.motion?.name||MOTION_PRESETS.find((m) => m.id === n.motion?.preset)
                        ?.name
                    }
                  </span>
                  <i />
                </button>
              </div>
            ))}
            {scrub !== null && (
              <div
                className="playhead"
                style={{ left: `calc(${scrub * 100}% - ${scrub * 8}px)` }}
              >
                <i />
              </div>
            )}
          </div>
        </div>
      </section>
      <footer className="studio-footer">
        <span>
          <i />
          獨立資料庫<span className="footer-separator">·</span>草稿版本{" "}
          {studio.revision}
        </span>
        <div>
          <button
            onClick={() => {
              download(project.id+"-project.json", JSON.stringify(project, null, 2));
              setToast("已下載專案備份");
            }}
          >
            專案備份
          </button>
          <button onClick={() => loadFile.current?.click()}>載入專案</button>
          <button onClick={exportWebsite} disabled={busy}>
            <Download size={11} />
            匯出網站
          </button>
          <span>官網管理 0.6.5</span>
        </div>
        <input
          ref={loadFile}
          type="file"
          accept="application/json"
          hidden
          onChange={(e) => importProject(e.target.files?.[0])}
        />
      </footer>
      {cropNodeId && selectedNode?.id === cropNodeId && selectedNode.type === "image" && !studio.locked && (
        <ImageCropDialog key={cropNodeId} node={selectedNode} api={api} close={() => setCropNodeId("")}
          apply={asset => {
            const original = selectedNode.props.src;
            update(node => {
              if (node.type !== "image" || node.props.src !== original) throw new Error("圖片已更換，請重新選擇裁切範圍");
              setMaterialMedia(node.props, "src", asset);
              node.props.sourceAssetId = asset.id;
            });
            setCropNodeId("");
            setToast("已套用裁切，原圖保留在素材庫");
          }}/>
      )}
      {studio.error && (
        <div className="workspace-error" role="alert">
          <AlertTriangle size={16} />
          <span>{studio.error}</span>
          <button
            onClick={() =>
              download(project.id+"-unsaved.json", JSON.stringify(project, null, 2))
            }
          >
            下載目前草稿
          </button>
          <button onClick={() => studio.setError("")} aria-label="關閉錯誤提示">
            <X size={14} />
          </button>
        </div>
      )}
      {toast && (
        <div className="toast" role="status">
          <Check size={15} />
          {toast}
        </div>
      )}
      {dialog === "business" && (
        <BusinessDialog
          api={api}
          download={studio.getDownload}
          close={() => setDialog("")}
        />
      )}
      {dialog === "advanced" && (
        <AdvancedDialog
          project={project}
          page={page}
          node={selectedNode || null}
          change={change}
          api={api}
          save={save}
          revision={studio.revision}
          adopt={studio.adopt}
          insert={insert}
          close={() => setDialog("")}
        />
      )}
      {dialog === "cms" && (
        <CmsDialog
          project={project}
          change={change}
          close={() => setDialog("")}
        />
      )}
      {(dialog === "settings" || dialog === "footer") && (
        <SettingsDialog
          key={dialog}
          initialTab={dialog === "footer" ? "footer" : "site"}
          project={project}
          page={page}
          change={change}
          close={() => setDialog("")}
        />
      )}
      {["submissions", "history", "analytics"].includes(dialog) && (
        <RecordsDialog
          projectId={project.id}
          kind={dialog as any}
          api={api}
          restore={studio.restore}
          close={() => setDialog("")}
        />
      )}
      {dialog === "publish" && (
        <PublishDialog
          project={project}
          api={api}
          save={save}
          revision={() => revision.current}
          close={() => setDialog("")}
        />
      )}
      {dialog === "help" && <HelpDialog close={() => setDialog("")} />}
      {studio.locked && (
        <div className="lock-overlay">
          <Lock size={32} />
          <h2>工作區已鎖定</h2>
          <p>超過 8 分鐘未操作，已清除開發工作階段。</p>
          <button
            className="primary-button"
            onClick={() =>
              download(project.id+"-unsaved.json", JSON.stringify(project, null, 2))
            }
          >
            保留目前草稿
          </button>
          <button className="small-button" onClick={() => location.reload()}>
            重新載入工作區
          </button>
        </div>
      )}
    </div>
  );
  function Layer({ n, depth }: { n: StudioNode; depth: number }) {
    const Icon = icons[n.type] || Box;
    const term = query.trim().toLowerCase();
    const hasChildren = n.children.length > 0,
      isCollapsed = !term && collapsed.has(n.id);
    const matches = (node: StudioNode): boolean =>
      node.name.toLowerCase().includes(term) || node.children.some(matches);
    if (term && !matches(n)) return null;
    return (
      <div className="layer-branch">
        <div
          className={
            "layer-row " +
            (selected === n.id ? "selected " : "") +
            (n.hidden ? "is-hidden" : "")
          }
          style={{ paddingLeft: 8 + depth * 13 }}
          draggable={!n.locked}
          onDragStart={(e) => {
            e.dataTransfer.setData("application/studio-node", n.id);
            e.stopPropagation();
          }}
          onDragOver={(e) => {
            e.preventDefault();
            e.currentTarget.classList.add("drop-target");
          }}
          onDragLeave={(e) => e.currentTarget.classList.remove("drop-target")}
          onDrop={(e) => {
            e.preventDefault();
            e.stopPropagation();
            e.currentTarget.classList.remove("drop-target");
            const id = e.dataTransfer.getData("application/studio-node"),
              block = e.dataTransfer.getData("application/studio-block");
            if (block) {
              selectNode(n.id);
              const b = blockTemplates().find((b) => b.id === block);
              if (b) insert(b.node as StudioNode);
            } else if (id) {
              change((p) => {
                moveNode(
                  p.pages.find((pg) => pg.id === page!.id)!,
                  id,
                  n.id,
                  e.shiftKey ? "inside" : "before",
                );
              });
            }
          }}
        >
          <button
            className={"tree-toggle " + (!hasChildren ? "invisible" : "")}
            aria-label={(isCollapsed ? "展開 " : "收合 ") + n.name}
            onClick={() =>
              setCollapsed((prev) => {
                const next = new Set(prev);
                next.has(n.id) ? next.delete(n.id) : next.add(n.id);
                return next;
              })
            }
          >
            {isCollapsed ? (
              <ChevronRight size={11} />
            ) : (
              <ChevronDown size={11} />
            )}
          </button>
          <button className="layer-label" onClick={() => selectNode(n.id)}>
            <Icon size={13} />
            <span>{n.name}</span>
          </button>
          {n.locked ? (
            <Lock size={10} className="layer-indicator" />
          ) : n.hidden ? (
            <EyeOff size={10} className="layer-indicator" />
          ) : n.motion && n.motion.trigger !== "none" ? (
            <span className="motion-dot" title={n.motion.trigger} />
          ) : null}
        </div>
        {!isCollapsed &&
          n.children.map((child) => (
            <Layer key={child.id} n={child} depth={depth + 1} />
          ))}
      </div>
    );
  }
}
