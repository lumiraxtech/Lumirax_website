import { useEffect, useRef, useState } from "react";
import type { Asset } from "../shared/types";
import {FLATICON_LOGIN_URL} from '../shared/flaticon-browser.mjs';
export function FlaticonBrowser({
  close,
  onImport,
  search,
  visible = true,
}: {
  close: () => void;
  onImport: (asset: Asset) => void;
  search: string;
  visible?: boolean;
}) {
  const host = useRef<HTMLDivElement>(null),
    bridge = (window as any).websiteStudioBrowser;
  const [status, setStatus] = useState<any>({}),
    [error, setError] = useState(""),
    [address, setAddress] = useState("https://www.flaticon.com/");
  const initialUrl = search.trim()
    ? "https://www.flaticon.com/search?word=" + encodeURIComponent(search.trim())
    : "https://www.flaticon.com/";
  const bounds = () => {
    const r = host.current?.getBoundingClientRect();
    return r ? { x: r.x, y: r.y, width: r.width, height: r.height } : null;
  };
  const navigate = async (target: string) => {
    setError("");
    try { await bridge.open(target.trim(), bounds()); }
    catch (e) { setError((e as Error).message); }
  };
  useEffect(() => {
    if (!bridge || !visible) return;
    const element = host.current!;
    const update = () => {
      const b = bounds();
      if (b) void bridge.bounds(b).catch(() => {});
    };
    const observer = new ResizeObserver(update);
    observer.observe(element);
    addEventListener("resize", update);
    void bridge
      .open(initialUrl, bounds())
      .catch((e: Error) => setError(e.message));
    const stopStatus = bridge.onStatus((next: any) => {
      setStatus(next);
      if (next.url) setAddress(next.url);
    }),
      stopImport = bridge.onImport(onImport);
    return () => {
      observer.disconnect();
      removeEventListener("resize", update);
      stopStatus();
      stopImport();
      void bridge.hide();
    };
  }, [bridge, visible]);
  return (
    <section className="flaticon-workspace">
      <header>
        <strong>Flaticon</strong>
        <button disabled={!bridge} onClick={() => void navigate("https://www.flaticon.com/")}>首頁</button>
        <button disabled={!bridge} onClick={() => void navigate(FLATICON_LOGIN_URL)} title="在工作台內開啟 Flaticon 官方登入頁">官方登入</button>
        <button
          disabled={!bridge || !status.canGoBack}
          onClick={() => bridge.back()}
        >
          上一頁
        </button>
        <button
          disabled={!bridge || !status.canGoForward}
          onClick={() => bridge.forward()}
        >
          下一頁
        </button>
        <button disabled={!bridge} onClick={() => bridge.reload()}>
          重新整理
        </button>
        <form onSubmit={e => { e.preventDefault(); void navigate(address); }}>
          <input aria-label="Flaticon 網址" value={address} onChange={e => setAddress(e.target.value)} disabled={!bridge} spellCheck={false} />
          <button disabled={!bridge} type="submit">前往</button>
        </form>
        <button onClick={close}>返回設計</button>
      </header>
      <p>登入、選擇圖示並下載，即自動加入素材庫；使用時請遵守來源授權。</p>
      {(error || status.error || status.message) && (
        <p role="status">{error || status.error || status.message}</p>
      )}
      <div ref={host} className="flaticon-browser-host">
        {!bridge && (
          <div className="flaticon-desktop-guide">
            <h2>在工作台內瀏覽與下載</h2>
            <p>
              請使用本專案的「啟動素材瀏覽工作台」開啟桌面預覽，即可在這裡登入
              Flaticon，下載後自動入庫。
            </p>
            <p>
              一般瀏覽器不允許網頁讀取其他網站的下載檔；此處不會宣稱已啟用自動匯入。
            </p>
            <a
              href={initialUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              先在瀏覽器開啟 Flaticon
            </a>
            <button onClick={close}>返回素材庫</button>
          </div>
        )}
      </div>
    </section>
  );
}
