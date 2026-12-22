import { Children, useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { useReducedMotion } from "./motion";

function moveCards(track: HTMLDivElement, direction: number, reduced: boolean) {
  const end = track.scrollWidth - track.clientWidth;
  const card = track.firstElementChild;
  if (!card || end <= 1) return;
  const start = track.scrollLeft;
  const wrap = direction > 0 ? start >= end - 2 : start <= 2;
  const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
  const step = card.getBoundingClientRect().width + gap;
  const index = direction > 0 ? Math.floor((start + 2) / step) : Math.ceil((start - 2) / step);
  const target = wrap ? (direction > 0 ? 0 : end) : Math.max(0, Math.min(end, (index + direction) * step));
  track.scrollTo({ left: target, behavior: reduced || wrap ? "instant" : "smooth" });
}

export function HorizontalCarousel({ label, children, editing }: { label: string; children: ReactNode; editing: boolean }) {
  const track = useRef<HTMLDivElement>(null);
  const resumeAt = useRef(0);
  const reduced = useReducedMotion();
  const [manualPause, setManualPause] = useState(false);
  const paused = editing || manualPause;
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [visible, setVisible] = useState(false);
  const [overflow, setOverflow] = useState(false);
  const [touching, setTouching] = useState(false);
  const count = Children.count(children);

  useEffect(() => {
    if (!track.current) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.2 });
    observer.observe(track.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const element = track.current;
    if (!element) return;
    const update = () => setOverflow(element.scrollWidth - element.clientWidth > 1);
    const observer = new ResizeObserver(update);
    observer.observe(element);
    update();
    return () => observer.disconnect();
  }, [count]);

  useEffect(() => {
    const element = track.current;
    if (!element || !visible || !overflow || paused || hovered || focused || reduced || touching) return;
    let frame: number;
    let previous = performance.now();
    let position = element.scrollLeft;
    function animate(now: number) {
      if (!element) return;
      const delta = Math.min(now - previous, 40);
      previous = now;
      if (Math.abs(element.scrollLeft - position) > 2) {
        position = element.scrollLeft;
        resumeAt.current = now + 1600;
      }
      if (now >= resumeAt.current) {
        const end = element.scrollWidth - element.clientWidth;
        if (end > 1) {
          position = position >= end ? 0 : Math.min(end, position + delta * 0.048);
          element.scrollLeft = position;
        }
      }
      frame = requestAnimationFrame(animate);
    }
    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [visible, overflow, paused, hovered, focused, reduced, touching]);

  function move(direction: number) {
    resumeAt.current = performance.now() + 1600;
    if (track.current) moveCards(track.current, direction, reduced);
  }

  return (
    <section className="horizontal-carousel" aria-roledescription="輪播" aria-label={label}
      onPointerEnter={event => { if (event.pointerType === "mouse") setHovered(true); }}
      onPointerLeave={() => setHovered(false)}
      onFocus={event => { if (event.target.matches(":focus-visible")) setFocused(true); }}
      onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}>
      <div className="horizontal-carousel-track" ref={track} onTouchStart={() => setTouching(true)}
        onTouchEnd={() => { setTouching(false); resumeAt.current = performance.now() + 1600; }}
        onTouchCancel={() => setTouching(false)}>
        {children}
      </div>
      {overflow && <div className="horizontal-carousel-controls" onClick={event => event.stopPropagation()}>
        <button type="button" aria-label={`上一張${label}`} onClick={() => move(-1)}><ChevronLeft size={18} /></button>
        {!reduced && <button type="button" aria-label={editing ? `${label}輪播在編輯時暫停` : `${paused ? "播放" : "暫停"}${label}輪播`}
          disabled={editing} onClick={() => setManualPause(!paused)}>
          {paused ? <Play size={16} /> : <Pause size={16} />}
        </button>}
        <button type="button" aria-label={`下一張${label}`} onClick={() => move(1)}><ChevronRight size={18} /></button>
      </div>}
    </section>
  );
}
