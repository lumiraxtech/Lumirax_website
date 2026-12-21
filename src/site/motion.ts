import { useEffect, useRef, useState } from "react";
import { sampleMotion, clamp } from "../shared/core.mjs";
import { visibleScrollProgress } from "../shared/scroll-motion.mjs";
import type { Motion } from "../shared/types";
const subscribers = new Set<(time: number) => void>();
let sharedFrame = 0;
function subscribe(fn: (time: number) => void) {
  subscribers.add(fn);
  if (!sharedFrame) {
    const run = (time: number) => {
      for (const f of subscribers) f(time);
      sharedFrame = subscribers.size ? requestAnimationFrame(run) : 0;
    };
    sharedFrame = requestAnimationFrame(run);
  }
  return () => {
    subscribers.delete(fn);
    if (!subscribers.size) {
      cancelAnimationFrame(sharedFrame);
      sharedFrame = 0;
    }
  };
}
export function useReducedMotion() {
  const [reduced, set] = useState(
    () => matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  useEffect(() => {
    const m = matchMedia("(prefers-reduced-motion: reduce)"),
      fn = () => set(m.matches);
    m.addEventListener("change", fn);
    return () => m.removeEventListener("change", fn);
  }, []);
  return reduced;
}
export function useMotion(
  motion: Motion | undefined,
  design: boolean,
  scrub: number | null,
  viewportParallax = false,
) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.removeProperty("--hero-parallax-y");
    if (!motion || motion.trigger === "none") {
      el.style.removeProperty("transform");
      el.style.removeProperty("opacity");
      el.style.removeProperty("filter");
      return;
    }
    let raf = 0,
      visible = false,
      entered = 0,
      over = false,
      clicked = false;
    let interactionFrom=0,interactionTarget=0,interactionAt=0,currentProgress=0;
    const transition=(target:number)=>{interactionFrom=currentProgress;interactionTarget=target;interactionAt=performance.now();};
    const start = performance.now();
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !entered) entered = performance.now();
    });
    io.observe(el);
    const enter = () => {
        over = true;
        if(motion.trigger==='hover')transition(1);
      },
      leave = () => {
        over = false;
        if(motion.trigger==='hover')transition(0);
      },
      click = () => {
        clicked = !clicked;
        if(motion.trigger==='click')transition(clicked?1:0);
      };
    el.addEventListener("pointerenter", enter);
    el.addEventListener("pointerleave", leave);
    el.addEventListener("click", click);
    function tick(time: number) {
      let p = 1;
      if (scrub !== null) p = scrub;
      else if (!design && !reduced) {
        // The entrance transform can move a just-visible element outside the
        // observer again. Finish its started timeline instead of freezing it
        // until the next wheel movement.
        if (!visible && !(motion!.trigger === 'entrance' && entered)) return;
        if (motion!.trigger === "scroll") {
          const r = el!.getBoundingClientRect(),
            start = innerHeight * (1 - motion!.start / 100),
            end = innerHeight * (1 - motion!.end / 100);
          p = viewportParallax
            ? visibleScrollProgress(r.top, r.height, innerHeight)
            : clamp((start - r.top) / Math.max(1, start - end));
        } else if (motion!.trigger === "entrance")
          p = entered
            ? clamp((time - entered - motion!.delay) / motion!.duration)
            : 0;
        else if (motion!.trigger === "loop")
          p =motion!.keyframes?((time-start)%Math.max(150,motion!.duration))/Math.max(150,motion!.duration):
            (Math.sin(
              ((time - start) / Math.max(150, motion!.duration)) * Math.PI * 2 -
                Math.PI / 2,
            ) +
              1) /
            2;
        else if (motion!.trigger === "hover"||motion!.trigger === "click") p =interactionFrom+(interactionTarget-interactionFrom)*clamp((time-interactionAt)/Math.max(100,motion!.duration));
      }
      currentProgress=p;
      const v = sampleMotion(motion, p, reduced);
      if (viewportParallax) {
        el!.style.removeProperty("transform");
        el!.style.setProperty("--hero-parallax-y", `${v.y}px`);
      } else el!.style.transform = `translate3d(${v.x}px,${v.y}px,0) rotate(${v.rotate}deg) scale(${v.scale})`;
      el!.style.opacity = String(v.opacity);
      el!.style.filter = v.blur ? `blur(${v.blur}px)` : "";
    }
    let stop = () => {};
    if (design || reduced || scrub !== null) tick(performance.now());
    else stop = subscribe(tick);
    return () => {
      stop();
      el.style.removeProperty("--hero-parallax-y");
      io.disconnect();
      el.removeEventListener("pointerenter", enter);
      el.removeEventListener("pointerleave", leave);
      el.removeEventListener("click", click);
    };
  }, [JSON.stringify(motion), design, scrub, reduced, viewportParallax]);
  return ref;
}
export function useScrollProgress(
  ref: React.RefObject<HTMLElement | null>,
  design = false,
  scrub: number | null = null,
) {
  const [p, set] = useState(0.2);
  useEffect(() => {
    if (scrub !== null) {
      set(scrub);
      return;
    }
    if (design) {
      set(0.22);
      return;
    }
    let raf = 0;
    const update = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        if (ref.current) {
          const r = ref.current.getBoundingClientRect();
          set(clamp(-r.top / Math.max(1, r.height - innerHeight)));
        }
      });
    };
    addEventListener("scroll", update, { passive: true });
    addEventListener("resize", update);
    update();
    return () => {
      removeEventListener("scroll", update);
      removeEventListener("resize", update);
      cancelAnimationFrame(raf);
    };
  }, [design, scrub]);
  return p;
}
