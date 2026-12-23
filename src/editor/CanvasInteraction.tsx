import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  frameValue,
  materialCompatibility,
  parentOf,
  snapFrame,
  containers,
  lockedAncestor,
} from "../shared/canvas-design.mjs";
import { walk } from "../shared/core.mjs";
import { enclosingBounds, nearestSpacing, spacingBetween } from "./canvas-distance.mjs";
import { CanvasDistance, type DistanceReading } from "./CanvasDistance";
import "./canvas-interaction.css";
const post = (data: any) =>
  parent.postMessage({ source: "website-canvas", ...data }, location.origin);
const nodeSelector = "[data-node-id]";
const editableSelector = "input,textarea,select,[contenteditable=true]";
const element = (id: string) =>
  document.querySelector<HTMLElement>(`[data-node-id="${CSS.escape(id)}"]`);

function hoverTarget(source: HTMLElement, x: number, y: number) {
  const first = document.elementsFromPoint(x,y)
    .map(el => el.closest<HTMLElement>(nodeSelector)).find(Boolean);
  if (!first || source.contains(first)) return null;
  const parentNode = source.parentElement?.closest(nodeSelector);
  for (let node: HTMLElement | null = first; node && !node.contains(source); node = node.parentElement?.closest<HTMLElement>(nodeSelector) || null) {
    if (node.parentElement?.closest(nodeSelector) === parentNode) return node;
  }
  return first.contains(source) ? null : first;
}

export function CanvasInteraction({ state }: { state: any }) {
  const [hover, setHover] = useState<any>(null),
    [textEditing, setTextEditing] = useState<string | null>(null),
    [boxes, setBoxes] = useState<any[]>([]),
    [guides, setGuides] = useState<any[]>([]),
    [distance, setDistance] = useState<DistanceReading | null>(null),
    [gesture, setGesture] = useState(false);
  const session = useRef<any>(null),
    latest = useRef(state);
  const cursor = useRef<{x:number;y:number;alt:boolean;pageId:string} | null>(null);
  latest.current = state;
  const page = state.project.pages.find((p: any) => p.id === state.pageId),
    nodes = new Map<string, any>();
  if (page)
    walk(page.nodes, (n: any) =>
      nodes.set(n.id, { ...n, locked: n.locked || lockedAncestor(page, n.id) }),
    );
  const measure = () => {
    if (session.current) return;
    const selected = latest.current.selectedIds || [latest.current.selected];
    setBoxes(
      selected.filter(Boolean).flatMap((id: string) => {
        const el = element(id),
          pg = latest.current.project.pages.find(
            (p: any) => p.id === latest.current.pageId,
          );
        if (!el) return [];
        let n: any;
        walk(pg.nodes, (node: any) => {
          if (node.id === id) n = node;
        });
        const r = el.getBoundingClientRect();
        return [
          {
            id,
            x: r.x,
            y: r.y,
            width: r.width,
            height: r.height,
            name: n?.name,
            text: n?.type === "heading" || n?.type === "text",
            free:
              !!frameValue(n?.props.frame) &&
              parentOf(pg, id)?.props.layout === "free",
            locked: !!n?.locked || lockedAncestor(pg, id),
            rotation: n?.props.frame?.rotation || 0,
          },
        ];
      }),
    );
  };
  useEffect(() => {
    let raf = 0;
    const update = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(measure);
    };
    update();
    addEventListener("scroll", update, true);
    addEventListener("resize", update);
    const observer = new ResizeObserver(update);
    observer.observe(document.body);
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener("scroll", update, true);
      removeEventListener("resize", update);
      observer.disconnect();
    };
  }, [state.project, state.selected, state.selectedIds, state.pageId]);
  useEffect(() => {
    if (!state.design || state.dragAsset || textEditing) {
      cursor.current = null;
      setDistance(null);
      return;
    }
    let frame = 0;
    const update = () => {
      frame = 0;
      if (session.current) return;
      const point = cursor.current;
      const selected = (latest.current.selectedIds || [latest.current.selected]).filter(Boolean);
      const source = point?.alt && point.pageId === latest.current.pageId && selected.length === 1
        ? element(selected[0]) : null;
      const target = source && point ? hoverTarget(source, point.x, point.y) : null;
      if (!source || !target) { setDistance(null); return; }

      const from = source.getBoundingClientRect();
      const to = target.getBoundingClientRect();
      const layout = source.closest<HTMLElement>(".free-layout-content");
      const sameLayout = layout && layout === target.closest(".free-layout-content");
      const scale = sameLayout ? layout.getBoundingClientRect().width / Number(layout.dataset.designWidth) : 1;
      const lines = spacingBetween(from, to, Number.isFinite(scale) && scale > 0 ? scale : 1);
      const overlap = lines.length ? undefined : {
        x:(Math.max(from.left,to.left)+Math.min(from.right,to.right))/2,
        y:(Math.max(from.top,to.top)+Math.min(from.bottom,to.bottom))/2,
      };
      setDistance({lines,target:to,overlap});
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    const movePointer = (event: PointerEvent) => {
      const wasMeasuring = cursor.current?.alt;
      cursor.current = {x:event.clientX,y:event.clientY,alt:event.altKey && !event.ctrlKey && !event.metaKey,pageId:latest.current.pageId};
      if (!session.current && (cursor.current.alt || wasMeasuring)) schedule();
    };
    const clear = () => {
      cursor.current = null;
      if (!session.current) setDistance(null);
    };
    const leave = (event: PointerEvent) => { if (!event.relatedTarget) clear(); };
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape") { clear(); return; }
      const point = cursor.current;
      if (event.key !== "Alt" || !point) return;
      if (event.type === "keydown" && (event.ctrlKey || event.metaKey || (event.target as Element)?.closest?.(editableSelector))) return;
      point.alt = event.type === "keydown";
      if (!session.current) {
        if (latest.current.selected) event.preventDefault();
        schedule();
      }
    };
    // Selecting a layer in the workbench can leave keyboard focus outside the canvas iframe.
    const keyboardWindows = parent === window ? [window] : [window, parent];
    for (const target of keyboardWindows) {
      target.addEventListener("keydown",key);
      target.addEventListener("keyup",key);
    }
    document.addEventListener("pointermove",movePointer,{passive:true});
    document.addEventListener("pointerout",leave);
    addEventListener("blur",clear);
    addEventListener("scroll",schedule,true);
    addEventListener("resize",schedule);
    schedule();
    return () => {
      cancelAnimationFrame(frame);
      for (const target of keyboardWindows) {
        target.removeEventListener("keydown",key);
        target.removeEventListener("keyup",key);
      }
      document.removeEventListener("pointermove",movePointer);
      document.removeEventListener("pointerout",leave);
      removeEventListener("blur",clear);
      removeEventListener("scroll",schedule,true);
      removeEventListener("resize",schedule);
    };
  }, [state.design,state.dragAsset,state.pageId,state.project,state.selected,state.selectedIds,textEditing]);
  useLayoutEffect(() => {
    const asset = state.dragAsset;
    const all = [...document.querySelectorAll<HTMLElement>("[data-node-id]")];
    for (const el of all) {
      delete el.dataset.dropState;
      delete el.dataset.dropHover;
    }
    if (!asset) {
      setHover(null);
      return;
    }
    const compatible = new Set<string>();
    for (const el of all) {
      const n = nodes.get(el.dataset.nodeId!);
      if (!n) continue;
      if (materialCompatibility(asset, n).allowed) compatible.add(n.id);
    }
    for (const el of all) {
      const n = nodes.get(el.dataset.nodeId!);
      if (!n) continue;
      const hasCompatible = [
        ...el.querySelectorAll<HTMLElement>("[data-node-id]"),
      ].some((child) => compatible.has(child.dataset.nodeId!));
      el.dataset.dropState = compatible.has(n.id)
        ? "compatible"
        : hasCompatible
          ? "context"
          : "incompatible";
    }
    const target = (event: DragEvent | MouseEvent) => {
      const special = (event.target as Element)?.closest?.<HTMLElement>(
        "[data-canvas-target]",
      );
      const ancestry = (event.target as Element)?.closest?.<HTMLElement>(
        "[data-node-id]",
      );
      let el = special ? element(special.dataset.canvasTarget!) : ancestry;
      while (el && !nodes.has(el.dataset.nodeId!))
        el = el.parentElement?.closest("[data-node-id]") || null;
      if (!el) return null;
      const n = nodes.get(el.dataset.nodeId!),
        container = containers.includes(n.type);
      let zone =
        special?.dataset.dropZone ||
        (container &&
        [
          "block",
          "image",
          "animated-image",
          "icon",
          "video",
          "model",
          "sequence",
          "frame",
        ].includes(asset.type)
          ? event.altKey &&
            ["image", "animated-image", "frame"].includes(asset.type)
            ? "background"
            : "inside"
          : "object");
      const check = materialCompatibility(asset, n, zone),
        r = el.getBoundingClientRect();
      const item=n.type==='carousel'?(event.target as Element)?.closest?.('[data-material-item-index]') || el.querySelector('[data-material-item-index]'):null;
      const inner = el.querySelector<HTMLElement>(
          ":scope > .free-layout-content",
        ),
        freeRect = inner?.getBoundingClientRect(),
        scale = freeRect ? freeRect.width / (n.props.designWidth || 1200) : 1;
      return {
        id: n.id,
        name: n.name,
        zone,
        itemIndex:item?Number((item as HTMLElement).dataset.materialItemIndex):undefined,
        carousel:n.type==='carousel'&&['image','animated-image','frame'].includes(asset.type),
        ...check,
        rect: { x: r.x, y: r.y, width: r.width, height: r.height },
        x: freeRect ? (event.clientX - freeRect.left) / scale : undefined,
        y: freeRect ? (event.clientY - freeRect.top) / scale : undefined,
        background:
          container &&
          ["image", "animated-image", "frame"].includes(asset.type),
      };
    };
    const over = (e: DragEvent | MouseEvent) => {
      e.preventDefault();
      const found = target(e);
      if ((e as DragEvent).dataTransfer)
        (e as DragEvent).dataTransfer!.dropEffect = found?.allowed
          ? "copy"
          : "none";
      setHover(found);
      for (const el of all) delete el.dataset.dropHover;
      if (found?.allowed) element(found.id)!.dataset.dropHover = "true";
      if (e.clientY < 50) window.scrollBy(0, -14);
      else if (e.clientY > innerHeight - 50) window.scrollBy(0, 14);
    };
    let dropSent = false;
    const drop = (e: DragEvent | MouseEvent) => {
      if (dropSent) return;
      e.preventDefault();
      e.stopPropagation();
      const found = target(e);
      if (found?.allowed) {
        dropSent=true;
        post({
          type: "material-drop",
          assetId: asset.id,
          dragId: state.dragId,
          target: {
            nodeId: found.id,
            zone: found.zone,
            itemIndex: found.itemIndex,
            x: found.x,
            y: found.y,
          },
          pageId: state.pageId,
        });
      } else
        post({
          type: "drop-rejected",
          message: found?.reason || "請放到亮起的相容物件或區域",
        });
      setHover(null);
    };
    // The library captures pointer movement across the scaled iframe. Hover and
    // release share the same target/compatibility path and active drag token.
    const release = (e: MessageEvent) => {
      const d=e.data;
      if (e.source!==parent || e.origin!==location.origin || d?.source!=='website-studio' || !['material-hover','material-hover-leave','material-release'].includes(d.type) || d.dragId!==state.dragId || d.assetId!==asset.id || d.pageId!==state.pageId) return;
      if(d.type==='material-hover-leave'){setHover(null);for(const el of all)delete el.dataset.dropHover;return;}
      if (![d.x,d.y].every(Number.isFinite) || d.x<0 || d.y<0 || d.x>=innerWidth || d.y>=innerHeight) return;
      const hit=document.elementFromPoint(d.x,d.y);
      if (!hit) return;
      const event={target:hit,clientX:d.x,clientY:d.y,altKey:!!d.altKey,preventDefault(){},stopPropagation(){}} as unknown as MouseEvent;
      if(d.type==='material-hover')over(event);else drop(event);
    };
    document.addEventListener("dragover", over);
    document.addEventListener("drop", drop);
    addEventListener('message',release);
    if (state.placeMode) {
      document.addEventListener("mousemove", over);
      document.addEventListener("click", drop, true);
    }
    return () => {
      document.removeEventListener("dragover", over);
      document.removeEventListener("drop", drop);
      removeEventListener('message',release);
      document.removeEventListener("mousemove", over);
      document.removeEventListener("click", drop, true);
      for (const el of all) {
        delete el.dataset.dropState;
        delete el.dataset.dropHover;
      }
    };
  }, [
    state.dragAsset,
    state.dragId,
    state.project,
    state.pageId,
    state.placeMode,
  ]);
  useEffect(() => {
    const blur = () => setTextEditing(null);
    document.addEventListener("focusout", blur);
    return () => document.removeEventListener("focusout", blur);
  }, []);
  useEffect(() => {
    const handler = (e: MessageEvent) => {
      if (
        e.source !== parent ||
        e.origin !== location.origin ||
        e.data?.source !== "website-studio" ||
        e.data.type !== "measure-free"
      )
        return;
      const el = element(e.data.id);
      if (!el) return;
      const r = el.getBoundingClientRect(),
        children: any = {};
      for (const child of [
        ...el.querySelectorAll<HTMLElement>(":scope > [data-node-id]"),
      ]) {
        const c = child.getBoundingClientRect();
        children[child.dataset.nodeId!] = {
          x: c.left - r.left,
          y: c.top - r.top,
          width: Math.max(12, c.width),
          height: Math.max(12, c.height),
          rotation: 0,
        };
      }
      post({
        type: "free-measurement",
        id: e.data.id,
        pageId: latest.current.pageId,
        measurements: { width: r.width, height: r.height, children },
      });
    };
    addEventListener("message", handler);
    return () => removeEventListener("message", handler);
  }, []);
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (
        (e.target as Element).closest(
          "input,textarea,select,[contenteditable=true]",
        )
      )
        return;
      const modifier = e.ctrlKey || e.metaKey;
      if (e.key === "Escape") {
        if (session.current) cancel();
        post({ type: "cancel-drag" });
        return;
      }
      if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) {
        e.preventDefault();
        post({
          type: "nudge",
          dx:
            (e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0) *
            (e.shiftKey ? 10 : 1),
          dy:
            (e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0) *
            (e.shiftKey ? 10 : 1),
        });
      }
      if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        post({ type: "command", command: "delete" });
      }
      if (
        modifier &&
        ["s", "z", "y", "d", "c", "v"].includes(e.key.toLowerCase())
      ) {
        e.preventDefault();
        post({
          type: "command",
          command: e.key.toLowerCase(),
          shift: e.shiftKey,
        });
      }
    };
    addEventListener("keydown", handler);
    return () => removeEventListener("keydown", handler);
  }, []);
  function cancel() {
    const s = session.current;
    if (s) {
      for (const row of s.rows) {
        row.el.style.cssText = row.style;
      }
      session.current = null;
      setGesture(false);
      setGuides([]);
      setDistance(null);
      measure();
    }
  }
  function editText(id: string) {
    cancel();
    const copy = element(id)?.querySelector<HTMLElement>(".node-copy");
    if (!copy) return;
    setTextEditing(id);
    copy.dispatchEvent(new MouseEvent("dblclick", {bubbles:true}));
    requestAnimationFrame(() => copy.focus());
  }
  function start(e: React.PointerEvent, box: any, handle = "move") {
    e.preventDefault();
    e.stopPropagation();
    if (box.locked || session.current || e.button !== 0) return;
    if (!box.free) {
      if (!box.text || !["e", "s", "se"].includes(handle)) return;
      const el = element(box.id);
      if (!el) return;
      const current = latest.current;
      const breakpoint = current.breakpoint || "desktop";
      const node = nodes.get(box.id);
      if (!node || node.locked) return;
      const dimensions = breakpoint === "desktop" ? node.style : node.responsive?.[breakpoint];
      const editing = document.activeElement as HTMLElement | null;
      if (editing?.isContentEditable) editing.blur();
      session.current = {
        flowText: true,
        rows: [{ id: box.id, el, style: el.style.cssText }],
        box,
        handle,
        breakpoint,
        pageId: current.pageId,
        base: { width: dimensions?.width ?? null, minHeight: dimensions?.minHeight ?? null, maxWidth: dimensions?.maxWidth ?? null },
        inlineMaxWidth: el.style.maxWidth,
        startX: e.clientX,
        startY: e.clientY,
        width: el.offsetWidth,
        height: el.offsetHeight,
      };
      setDistance(null);
      setGesture(true);
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }
    if (handle === "move" && e.detail === 2) { editText(box.id); return; }
    const current = latest.current,
      pg = current.project.pages.find((p: any) => p.id === current.pageId),
      selected = current.selectedIds?.includes(box.id)
        ? current.selectedIds
        : [box.id],
      rows = selected
        .map((id: string) => {
          let n: any;
          walk(pg.nodes, (node: any) => {
            if (node.id === id) n = node;
          });
          const p = parentOf(pg, id),
            el = element(id);
          return n &&
            p?.props.layout === "free" &&
            !n.locked &&
            !p.locked &&
            el &&
            frameValue(n.props.frame)
            ? {
                id,
                n,
                parent: p,
                el,
                frame: frameValue(n.props.frame),
                style: el.style.cssText,
              }
            : null;
        })
        .filter(Boolean);
    if (
      !rows.length ||
      rows.length !== selected.length ||
      rows.some((r: any) => r.parent.id !== rows[0].parent.id)
    )
      return;
    const inner = element(rows[0].parent.id)?.querySelector(
        ":scope > .free-layout-content",
      ),
      r = inner?.getBoundingClientRect();
    if (!r) return;
    const scale = r.width / (rows[0].parent.props.designWidth || 1200);
    if (!Number.isFinite(scale) || scale <= 0) return;
    const peers = handle === "move" ? [...inner!.querySelectorAll<HTMLElement>(":scope > [data-free-child]")]
      .filter(el => !rows.some((row: any) => row.el === el) && el.dataset.nodeType !== "spacer") : [];
    session.current = {
      rows,
      peers,
      startX: e.clientX,
      startY: e.clientY,
      scale,
      handle,
      additive: e.shiftKey || e.ctrlKey || e.metaKey,
      pageId: current.pageId,
      center: { x: box.x + box.width / 2, y: box.y + box.height / 2 },
      startAngle:
        (Math.atan2(
          e.clientY - (box.y + box.height / 2),
          e.clientX - (box.x + box.width / 2),
        ) *
          180) /
        Math.PI,
    };
    setDistance(null);
    setGesture(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function move(e: React.PointerEvent) {
    const s = session.current;
    if (!s) return;
    if (s.flowText) {
      const dx = e.clientX - s.startX, dy = e.clientY - s.startY;
      if (!s.size && Math.abs(dx) + Math.abs(dy) < 2) return;
      const el: HTMLElement = s.rows[0].el;
      const size: { width?: number; minHeight?: number; maxWidth?: number } = {};
      const pixels = (value: number) => Math.min(20000, Math.max(12, Math.round(value)));
      if (s.handle.includes("e")) {
        const target = pixels(s.width + dx);
        el.style.maxWidth = s.inlineMaxWidth;
        el.style.width = `min(100%, ${target}px)`;
        const limited = pixels(el.getBoundingClientRect().width);
        size.width = limited;
        if (dx > 0 && limited < target && getComputedStyle(el).maxWidth !== "none") {
          el.style.maxWidth = "none";
          const available = pixels(el.getBoundingClientRect().width);
          if (available > limited) {
            size.width = available;
            size.maxWidth = available;
            el.style.maxWidth = `${available}px`;
          } else el.style.maxWidth = s.inlineMaxWidth;
        }
      }
      if (s.handle.includes("s")) {
        size.minHeight = pixels(s.height + dy);
        el.style.minHeight = `${size.minHeight}px`;
      }
      s.size = size;
      const r = el.getBoundingClientRect();
      setBoxes([{ ...s.box, x: r.x, y: r.y, width: r.width, height: r.height }]);
      return;
    }
    const dx = (e.clientX - s.startX) / s.scale,
      dy = (e.clientY - s.startY) / s.scale;
    if (Math.abs(dx) + Math.abs(dy) < 2 && !s.rows.some((r: any) => r.next))
      return;
    let groupDelta: any = null;
    for (const row of s.rows) {
      let f = { ...row.frame };
      if (s.handle === "move") {
        if (groupDelta) {
          f.x += groupDelta.x;
          f.y += groupDelta.y;
        } else {
          f.x += dx;
          f.y += dy;
          if (e.shiftKey) {
            if (Math.abs(dx) > Math.abs(dy)) f.y = row.frame.y;
            else f.x = row.frame.x;
          }
          const siblings = row.parent.children
            .filter((n: any) => !s.rows.some((r: any) => r.id === n.id))
            .map((n: any) => frameValue(n.props.frame))
            .filter(Boolean);
          const snapped = snapFrame(
            f,
            [
              ...siblings,
              {
                x: 0,
                y: 0,
                width: row.parent.props.designWidth,
                height: row.parent.props.freeHeight,
              },
            ],
            !e.altKey,
          );
          f = snapped.frame;
          groupDelta = {
            x: Math.max(
              -Math.min(...s.rows.map((r: any) => r.frame.x)),
              f.x - row.frame.x,
            ),
            y: Math.max(
              -Math.min(...s.rows.map((r: any) => r.frame.y)),
              f.y - row.frame.y,
            ),
          };
          f.x = row.frame.x + groupDelta.x;
          f.y = row.frame.y + groupDelta.y;
          setGuides(
            snapped.guides.map((g) => ({
              axis: g.axis,
              position:
                g.position * s.scale +
                (g.axis === "x"
                  ? s.rows[0].el.parentElement.getBoundingClientRect().left
                  : s.rows[0].el.parentElement.getBoundingClientRect().top),
            })),
          );
        }
      } else if (s.handle === "rotate") {
        const angle =
          (Math.atan2(e.clientY - s.center.y, e.clientX - s.center.x) * 180) /
            Math.PI -
          s.startAngle +
          row.frame.rotation;
        f.rotation = e.shiftKey
          ? Math.round(angle / 15) * 15
          : Math.round(angle);
        f.rotation = ((f.rotation + 540) % 360) - 180;
      } else {
        if (s.handle.includes("e"))
          f.width = Math.max(24, row.frame.width + dx);
        if (s.handle.includes("s"))
          f.height = Math.max(24, row.frame.height + dy);
        if (s.handle.includes("w")) {
          f.width = Math.max(24, row.frame.width - dx);
          f.x = row.frame.x + row.frame.width - f.width;
        }
        if (s.handle.includes("n")) {
          f.height = Math.max(24, row.frame.height - dy);
          f.y = row.frame.y + row.frame.height - f.height;
        }
        if (e.shiftKey && s.handle.length === 2)
          f.height = (f.width * row.frame.height) / row.frame.width;
      }
      f.x = Math.max(0, f.x);
      f.y = Math.max(0, f.y);
      row.next = f;
      Object.assign(row.el.style, {
        left: f.x * s.scale + "px",
        top: f.y * s.scale + "px",
        width: f.width * s.scale + "px",
        height: f.height * s.scale + "px",
        rotate: f.rotation + "deg",
      });
    }
    const rectangles = s.rows.map((row: any) => row.el.getBoundingClientRect() as DOMRect);
    if (s.handle === "move") {
      const candidates = s.peers.map((el: HTMLElement) => el.getBoundingClientRect())
        .filter((rect: DOMRect) => rect.width > 0 && rect.height > 0 && rect.right > 0 && rect.bottom > 0 && rect.left < innerWidth && rect.top < innerHeight);
      const lines = nearestSpacing(enclosingBounds(rectangles), candidates, s.scale);
      setDistance(lines.length ? {lines} : null);
    }
    setBoxes(
      s.rows.map((row: any, index: number) => {
        const rect = rectangles[index];
        return {
          id: row.id,
          x: rect.x,
          y: rect.y,
          width: rect.width,
          height: rect.height,
          free: true,
          name: row.n.name,
          rotation: row.next?.rotation || 0,
        };
      }),
    );
  }
  function finish() {
    const s = session.current;
    if (!s) return;
    session.current = null;
    setGesture(false);
    setGuides([]);
    setDistance(null);
    for (const row of s.rows) row.el.style.cssText = row.style;
    if (s.flowText) {
      if (s.size) post({ type: "flow-text-size", pageId: s.pageId, id: s.rows[0].id, breakpoint: s.breakpoint, base: s.base, size: s.size });
      measure();
      return;
    }
    const changes = s.rows
      .filter((r: any) => r.next)
      .map((row: any) => ({
        id: row.id,
        base: row.n.props.frame,
        frame: row.next,
      }));
    if (changes.length) post({ type: "frames", pageId: s.pageId, changes });
    else if (s.additive)
      post({ type: "select", id: s.rows[0].id, additive: true });
    measure();
  }
  if (!state.design) return null;
  return (
    <div
      className={
        "canvas-interaction " + (state.dragAsset ? "is-material-drag" : "")
      }
      aria-label="畫布編輯控制"
    >
      {!state.dragAsset &&
        boxes.map((box) => (
          <div
            key={box.id}
            className={"canvas-object-box " + (box.free ? "can-move" : "")}
            style={{
              left: box.x,
              top: box.y,
              width: box.width,
              height: box.height,
            }}
          >
            <span className="canvas-object-label">
              {box.name}
              {box.locked ? " · 已鎖定" : box.free ? " · 拖曳移動" : ""}
            </span>
            {box.free && !box.locked && textEditing !== box.id && (
              <div
                role="button"
                tabIndex={0}
                aria-label={"移動 " + box.name}
                className="canvas-move-zone"
                onDoubleClick={() => editText(box.id)}
                onPointerDown={(e) => start(e, box)}
                onPointerMove={move}
                onPointerUp={finish}
                onPointerCancel={cancel}
                onLostPointerCapture={cancel}
              />
            )}
            {(box.free || box.text) && boxes.length === 1 && !box.locked && textEditing !== box.id && (
              <>
                {(box.free ? ["nw", "n", "ne", "e", "se", "s", "sw", "w"] : ["e", "se", "s"]).map(handle => (
                  <button
                    key={handle}
                    className={"canvas-resize " + handle + (box.free ? "" : " flow-text-resize")}
                    aria-label={box.free ? "縮放 " + handle : ({e:"調整文字方塊寬度",s:"調整文字方塊高度",se:"調整文字方塊寬度與高度"} as Record<string,string>)[handle]}
                    onPointerDown={(e) => start(e, box, handle)}
                    onPointerMove={move}
                    onPointerUp={finish}
                    onPointerCancel={cancel}
                    onLostPointerCapture={cancel}
                  />
                ))}
                {box.free && (
                  <>
                    <button
                      className="canvas-rotate"
                      aria-label="旋轉物件"
                      onPointerDown={(e) => start(e, box, "rotate")}
                      onPointerMove={move}
                      onPointerUp={finish}
                      onPointerCancel={cancel}
                      onLostPointerCapture={cancel}
                    >
                      ↻
                    </button>
                  </>
                )}
              </>
            )}
          </div>
        ))}
      {guides.map((g, i) => (
        <i
          key={i}
          className={"canvas-guide " + g.axis}
          style={g.axis === "x" ? { left: g.position } : { top: g.position }}
        />
      ))}
      {!state.dragAsset && distance && <CanvasDistance {...distance} />}
      {state.dragAsset && (
        <div className="canvas-drag-banner">
          {state.dragAsset.name} · 亮起的物件可套用，深色物件不相容
          {state.dragAsset.type === "template"
            ? "；請放到畫布上方的整站區域"
            : ""}
        </div>
      )}
      {hover && (
        <>
          <div
            className={
              "canvas-drop-outline " + (!hover.allowed ? "rejected" : "")
            }
            style={{
              left: hover.rect.x,
              top: hover.rect.y,
              width: hover.rect.width,
              height: hover.rect.height,
            }}
          />
          {hover.background && (
            <div
              className="canvas-drop-choices"
              style={{
                left: Math.max(5, hover.rect.x + 10),
                top: Math.max(45, hover.rect.y + 8),
              }}
            >
              <span data-canvas-target={hover.id} data-drop-zone="inside">
                ＋加入此區
              </span>
              <span data-canvas-target={hover.id} data-drop-zone="background">
                設為背景
              </span>
            </div>
          )}
          {hover.carousel&&<div className="canvas-drop-choices" style={{left:Math.max(5,hover.rect.x+10),top:Math.max(45,hover.rect.y+8)}}><span data-canvas-target={hover.id} data-drop-zone="object">替換目前橫幅</span><span data-canvas-target={hover.id} data-drop-zone="append">＋新增輪播頁</span></div>}
          <div
            className={
              "canvas-drop-label " + (!hover.allowed ? "rejected" : "")
            }
            style={{
              left: Math.max(5, Math.min(innerWidth - 260, hover.rect.x)),
              top: Math.max(
                65,
                Math.min(
                  innerHeight - 45,
                  hover.rect.y + hover.rect.height - 30,
                ),
              ),
            }}
          >
            {hover.allowed ? hover.action + " → " + hover.name : hover.reason}
          </div>
        </>
      )}
      {gesture && (
        <div className="canvas-gesture-hint">
          {session.current?.flowText ? (session.current.size?.maxWidth ? "調整文字方塊寬度與上限 · Esc 取消" : "調整文字方塊 · Esc 取消") : session.current?.handle === "move" ? "即時量測 · Shift 鎖定方向 · Alt 暫停吸附 · Esc 取消" : "拖曳調整 · Shift 鎖定比例／角度 · Esc 取消"}
        </div>
      )}
    </div>
  );
}
