import { useEffect, useState, useRef } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { App } from "./editor/App";
import { Site } from "./site/Site";
import type { Project } from "./shared/types";
import { MaterialPreview } from "./editor/MaterialPreview";
import { CanvasInteraction } from "./editor/CanvasInteraction";
function Canvas() {
  const [state, set] = useState<any>(null),
    [error, setError] = useState("");
  const currentState = useRef<any>(state),
    scrollPositions = useRef(new Map<string, number>());
  currentState.current = state;
  const [viewItems]=useState(()=>{
    let entries:Array<[string,number]>=[];
    try{const parsed=JSON.parse(sessionStorage.getItem('website-studio:canvas-items')||'[]');if(Array.isArray(parsed))entries=parsed.filter(e=>Array.isArray(e)&&typeof e[0]==='string'&&e[0].length<400&&Number.isInteger(e[1])&&e[1]>=0&&e[1]<1000).slice(-1000);}catch{}
    const values=new Map(entries);
    return {get:(key:string)=>values.get(key),set:(key:string,value:number)=>{values.set(key,value);try{sessionStorage.setItem('website-studio:canvas-items',JSON.stringify([...values].slice(-1000)));}catch{}}};
  });
  useEffect(() => {
    let sequence = -1;
    const handler = (e: MessageEvent) => {
      if (
        e.source !== parent ||
        e.origin !== location.origin ||
        e.data?.source !== "website-studio"
      )
        return;
      if (e.data.type === "state" && e.data.sequence >= sequence) {
        sequence = e.data.sequence;
        set(e.data);
      }
      if (e.data.type === "material-drag") {
        flushSync(() => set((s: any) =>
          s
            ? {
                ...s,
                dragAsset: e.data.asset,
                dragId: e.data.dragId,
                placeMode: e.data.placeMode,
              }
            : s,
        ));
      }
      if (
        e.data.type === "scroll" &&
        typeof e.data.id === "string" &&
        /^[a-zA-Z0-9_-]+$/.test(e.data.id)
      )
        document
          .querySelector(`[data-node-id="${e.data.id}"]`)
          ?.scrollIntoView({ block: "center", behavior: "smooth" });
    };
    const navigate = (event: MouseEvent) => {
      if (currentState.current?.dragAsset) {
        event.preventDefault();
        return;
      }
      const target = event.target as Element;
      if (currentState.current?.design && target.closest?.("[data-editable-footer]")) return;
      const anchor = target.closest?.("a");
      if (!anchor) return;
      const url = new URL(anchor.href, location.href);
      const prefix = '/preview/'+(currentState.current?.project?.id||'orbita');
      if (
        url.origin === location.origin &&
        (url.pathname === prefix || url.pathname.startsWith(prefix + "/"))
      ) {
        event.preventDefault();
        event.stopPropagation();
        parent.postMessage(
          {
            source: "website-canvas",
            type: "navigate",
            slug: url.pathname.slice(prefix.length).replace(/^\/|\/$/g, ""),
          },
          location.origin,
        );
      } else if (
        url.pathname !== location.pathname ||
        url.origin !== location.origin
      ) {
        event.preventDefault();
        window.open(url.href, "_blank", "noopener,noreferrer");
      }
    };
    addEventListener("message", handler);
    document.addEventListener("click", navigate, true);
    let lastActivity = 0;
    const activity = () => {
      if (Date.now() - lastActivity > 5000) {
        lastActivity = Date.now();
        parent.postMessage(
          { source: "website-canvas", type: "activity" },
          location.origin,
        );
      }
    };
    for (const name of ["pointerdown", "keydown", "wheel"])
      document.addEventListener(name, activity, { passive: true });
    parent.postMessage(
      { source: "website-canvas", type: "ready" },
      location.origin,
    );
    return () => {
      removeEventListener("message", handler);
      document.removeEventListener("click", navigate, true);
      for (const name of ["pointerdown", "keydown", "wheel"])
        document.removeEventListener(name, activity);
    };
  }, []);
  useEffect(() => {
    const id = state?.pageId;
    window.scrollTo(0, scrollPositions.current.get(id) || 0);
    return () => {
      scrollPositions.current.set(id, scrollY);
    };
  }, [state?.pageId]);
  if (!state)
    return (
      <div style={{ padding: 60, fontFamily: "sans-serif", color: "#81918c" }}>
        正在準備畫布…
      </div>
    );
  const page =
    state.project.pages.find((p: any) => p.id === state.pageId) ||
    state.project.pages[0];
  return (
    <>
      <Site
        editorViewState={viewItems}
        project={state.project}
        page={page}
        design={state.design}
        scrub={state.scrub}
        selected={state.selected}
        select={(id, additive) =>
          parent.postMessage(
            { source: "website-canvas", type: "select", id, additive },
            location.origin,
          )
        }
        edit={(id, text) =>
          parent.postMessage(
            { source: "website-canvas", type: "edit", id, text },
            location.origin,
          )
        }
        editFooter={state.design && !state.dragAsset ? () =>
          parent.postMessage({source: "website-canvas", type: "edit-footer", pageId: page.id}, location.origin)
        : undefined}
        reorderFooter={state.design && !state.dragAsset && state.footerEditable ? (order, previous) =>
          parent.postMessage({source: "website-canvas", type: "reorder-footer", pageId: page.id, order, previous}, location.origin)
        : undefined}
      />
      <CanvasInteraction state={state} />
    </>
  );
}
function Preview() {
  const [project, set] = useState<Project | null>(null),
    [error, setError] = useState("");
  const parts = location.pathname.split("/").filter(Boolean),
    published = parts[0] === "published",
    id = parts[1] || "orbita",
    slug = parts.slice(2).join("/");
  useEffect(() => {
    fetch(published ? "/api/published/" + id : "/api/site/" + id)
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw new Error(data.error);
        set(data.project);
        let robots=document.querySelector('meta[name="robots"]');if(!robots){robots=document.createElement('meta');robots.setAttribute('name','robots');document.head.appendChild(robots);}robots.setAttribute('content','noindex,nofollow');
      })
      .catch((e) => setError(e.message));
  }, []);
  if (!project)
    return (
      <p style={{ padding: 40, fontFamily: "sans-serif" }}>
        {error || "正在載入網站…"}
      </p>
    );
  const page = project.pages.find((p) => p.slug === slug);
  if (!page)
    return (
      <div style={{ padding: 80, fontFamily: "sans-serif" }}>
        <h1>找不到此頁面</h1>
        <a href={"/" + parts.slice(0, 2).join("/") + "/"}>回首頁</a>
      </div>
    );
  return (
    <Site
      project={project}
      page={page}
      base={"/" + parts.slice(0, 2).join("/")}
    />
  );
}
const path = location.pathname;
createRoot(document.getElementById("root")!).render(
  path === "/material-preview" ? (
    <MaterialPreview />
  ) : path.startsWith("/canvas/") ? (
    <Canvas />
  ) : path.startsWith("/preview/") || path.startsWith("/published/") ? (
    <Preview />
  ) : (
    <App />
  ),
);
