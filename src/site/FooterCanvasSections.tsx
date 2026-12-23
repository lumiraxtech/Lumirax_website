import {useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode} from "react";
import {GripVertical} from "lucide-react";
import {footerSections, moveFooterSection, type FooterSection} from "../shared/lumirax-footer";

type Props = {
  order: FooterSection[];
  sections: Record<FooterSection, ReactNode>;
  onReorder: (order: FooterSection[], previous: FooterSection[]) => void;
};

type Drag = {
  pointerId: number;
  section: FooterSection;
  from: number;
  to: number;
  startY: number;
  y: number;
  moved: boolean;
  targets: {index: number; center: number}[];
};

export function FooterCanvasSections({order, sections, onReorder}: Props) {
  const [draft, setDraft] = useState<FooterSection[] | null>(null);
  const [active, setActive] = useState<FooterSection | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const keyboardFocus = useRef<FooterSection | null>(null);
  const drag = useRef<Drag | null>(null);
  const frame = useRef(0);
  const savedOrder = order.join(",");

  useLayoutEffect(() => {
    const target = keyboardFocus.current;
    if (!target) return;
    keyboardFocus.current = null;
    root.current?.querySelector<HTMLButtonElement>(`[data-footer-section="${target}"] .lx-footer-grip`)
      ?.focus({preventScroll: true});
  }, [draft, savedOrder]);

  useEffect(() => {
    setDraft(null);
    setActive(null);
    return () => {
      cancelAnimationFrame(frame.current);
      drag.current = null;
    };
  }, [savedOrder]);

  function updateDropPosition(session: Drag) {
    if (!root.current) return;
    const y = session.y - root.current.getBoundingClientRect().top;
    let to = session.from;
    for (const target of session.targets) {
      if (target.index < session.from && y < target.center) {
        to = target.index;
        break;
      }
      if (target.index > session.from && y > target.center) to = target.index;
    }
    if (session.to !== to) {
      session.to = to;
      setDraft(moveFooterSection(order, session.from, to));
    }
  }

  function scrollAtEdge() {
    const session = drag.current;
    if (!session?.moved) return;
    const edge = 48;
    const offset = session.y < edge ? session.y - edge : Math.max(0, session.y - (innerHeight - edge));
    if (offset) {
      window.scrollBy({top: Math.max(-18, Math.min(18, offset * 0.35)), behavior: "instant"});
      updateDropPosition(session);
    }
    frame.current = requestAnimationFrame(scrollAtEdge);
  }

  function start(event: PointerEvent<HTMLButtonElement>, section: FooterSection) {
    const container = root.current;
    if (event.button !== 0 || !container || drag.current) return;
    const containerTop = container.getBoundingClientRect().top;
    const targets = Array.from(container.querySelectorAll<HTMLElement>("[data-footer-section]"), element => {
      const bounds = element.getBoundingClientRect();
      return {index: order.indexOf(element.dataset.footerSection as FooterSection), center: bounds.top + bounds.height / 2 - containerTop};
    });
    const from = order.indexOf(section);
    container.setPointerCapture(event.pointerId);
    drag.current = {pointerId: event.pointerId, section, from, to: from, startY: event.clientY, y: event.clientY, moved: false, targets};
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    const session = drag.current;
    if (!session || event.pointerId !== session.pointerId) return;
    session.y = event.clientY;
    if (!session.moved) {
      if (Math.abs(session.y - session.startY) < 5) return;
      session.moved = true;
      setActive(session.section);
      frame.current = requestAnimationFrame(scrollAtEdge);
    }
    updateDropPosition(session);
  }

  function finish(commit: boolean) {
    const session = drag.current;
    if (!session) return;
    drag.current = null;
    cancelAnimationFrame(frame.current);
    setActive(null);
    if (root.current?.hasPointerCapture(session.pointerId)) root.current.releasePointerCapture(session.pointerId);
    if (commit && session.to !== session.from) onReorder(moveFooterSection(order, session.from, session.to), order);
    else setDraft(null);
  }

  return <div ref={root} className="lx-footer-canvas-sections" data-dragging={!!active || undefined}
    onPointerMove={move}
    onPointerUp={event => { if (event.pointerId === drag.current?.pointerId) finish(true); }}
    onPointerCancel={event => { if (event.pointerId === drag.current?.pointerId) finish(false); }}
    onLostPointerCapture={event => { if (event.pointerId === drag.current?.pointerId) finish(false); }}
  >
    {(draft ?? order).map(section => sections[section] && (
      <div key={section} className="lx-footer-canvas-section" data-footer-section={section}
        data-moving={active === section || undefined}>
        <button type="button" className="lx-footer-grip"
          title="拖曳或按上下方向鍵重新排序"
          aria-label={`移動${footerSections[section]}`}
          aria-keyshortcuts="ArrowUp ArrowDown"
          onPointerDown={event => start(event, section)}
          onKeyDown={event => {
            if (event.key === "Escape" && drag.current) {
              event.preventDefault();
              event.stopPropagation();
              finish(false);
            }
            if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
            event.preventDefault();
            event.stopPropagation();
            if (drag.current) return;
            const visible = order.filter(key => sections[key]);
            const next = visible[visible.indexOf(section) + (event.key === "ArrowUp" ? -1 : 1)];
            if (!next) return;
            const updated = moveFooterSection(order, order.indexOf(section), order.indexOf(next));
            keyboardFocus.current = section;
            setDraft(updated);
            onReorder(updated, order);
          }}
        ><GripVertical size={15}/>{footerSections[section]}</button>
        {sections[section]}
      </div>
    ))}
  </div>;
}
