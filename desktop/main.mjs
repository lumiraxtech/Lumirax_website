import {
  app,
  BrowserWindow,
  WebContentsView,
  ipcMain,
  session,
  shell,
} from "electron";
import { resolve, extname } from "node:path";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import {configureDesktopPaths}from'./environment.mjs';
import {attachGemini}from'./gemini.mjs';
import {scheduleDesktopStartup}from'./startup.mjs';
import {
  flaticonUrl,
  flaticonEntryUrl,
  browserBounds,
  iconDownload,
  allowedWebNavigation,
  browserDisplayUrl,
} from "./policy.mjs";
const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const url = process.env.STUDIO_DESKTOP_URL || "http://127.0.0.1:5198/";
const {data,validation,title}=configureDesktopPaths(app,root,url);
console.info('[desktop] paths configured; waiting for ready');
scheduleDesktopStartup(app, async () => {
console.info('[desktop] ready');
await mkdir(resolve(data, "downloads"), { recursive: true });
const desktopVersion=JSON.parse(await readFile(resolve(root,'package.json'),'utf8')).version;
const desktopTitle=title+' · '+desktopVersion;
const win = new BrowserWindow({
  title:desktopTitle,
  width: 1520,
  height: 960,
  minWidth: 1000,
  minHeight: 700,
  autoHideMenuBar: true,
  webPreferences: {
    preload: resolve(root, "desktop/preload.cjs"),
    nodeIntegration: false,
    contextIsolation: true,
    sandbox: true,
  },
});
console.info('[desktop] workbench window created');
win.on('page-title-updated',event=>event.preventDefault());
attachGemini({win,url,root,data});
win.webContents.setWindowOpenHandler(({ url: target }) => {
  if (/^https?:/.test(target)) void shell.openExternal(target);
  return { action: "deny" };
});
win.webContents.on("will-navigate", (e, target) => {
  if (!target.startsWith(url)) e.preventDefault();
});
const remoteSession = session.fromPartition(
  "persist:website-material-flaticon",
);
remoteSession.setPermissionRequestHandler((_, __, reply) => reply(false));
const remote = new WebContentsView({
  webPreferences: {
    session: remoteSession,
    nodeIntegration: false,
    contextIsolation: true,
    sandbox: true,
    webSecurity: true,
  },
});
let visible = false,
  sourceUrl = "",
  lastBounds,
  lastStatus = {};
const status = (extra = {}) => {
  lastStatus = { ...lastStatus, ...extra };
  if (!win.isDestroyed())
    win.webContents.send("studio-browser:status", {
      url: browserDisplayUrl(remote.webContents.getURL()),
      loading: remote.webContents.isLoading(),
      canGoBack: remote.webContents.navigationHistory.canGoBack(),
      canGoForward: remote.webContents.navigationHistory.canGoForward(),
      ...lastStatus,
    });
};
const show = () => {
  if (!visible) {
    win.contentView.addChildView(remote);
    visible = true;
  }
  if (lastBounds)
    remote.setBounds(browserBounds(lastBounds, win.getContentBounds()));
};
const hide = () => {
  if (visible) {
    win.contentView.removeChildView(remote);
    visible = false;
  }
};
const guard = (event) => {
  if (
    event.sender !== win.webContents ||
    !event.senderFrame?.url.startsWith(url)
  )
    throw new Error("不允許此來源控制素材瀏覽器");
};
ipcMain.handle("studio-browser:open", async (event, args) => {
  guard(event);
  const target = flaticonEntryUrl(args?.url);
  if (!target) throw new Error("只接受 Flaticon 網址與官方登入入口");
  lastBounds = args.bounds;
  show();
  if (remote.webContents.getURL() !== target)
    await remote.webContents.loadURL(target);
  status();
  return { ok: true };
});
ipcMain.handle("studio-browser:bounds", (event, bounds) => {
  guard(event);
  lastBounds = bounds;
  if (visible) remote.setBounds(browserBounds(bounds, win.getContentBounds()));
  return { ok: true };
});
ipcMain.handle("studio-browser:hide", (event) => {
  guard(event);
  hide();
});
for (const command of ["back", "forward", "reload"])
  ipcMain.handle("studio-browser:" + command, (event) => {
    guard(event);
    const h = remote.webContents.navigationHistory;
    if (command === "back" && h.canGoBack()) h.goBack();
    if (command === "forward" && h.canGoForward()) h.goForward();
    if (command === "reload") remote.webContents.reload();
  });
remote.webContents.on("will-navigate", (e, target) => {
  if (!allowedWebNavigation(target)) {
    e.preventDefault();
    status({ error: "請在此瀏覽 Flaticon 圖示與登入頁面。" });
  }
});
remote.webContents.on('will-redirect',(e,target)=>{if(!allowedWebNavigation(target))e.preventDefault();});
remote.webContents.setWindowOpenHandler(({ url: target }) => {
  if (allowedWebNavigation(target)) {
    const popup = new BrowserWindow({
      parent: win,
      width: 720,
      height: 820,
      autoHideMenuBar: true,
      webPreferences: {
        session: remoteSession,
        nodeIntegration: false,
        contextIsolation: true,
        sandbox: true,
      },
    });
    popup.webContents.on("will-navigate", (e, u) => {
      if (!allowedWebNavigation(u)) e.preventDefault();
    });
    popup.webContents.on('will-redirect',(e,u)=>{if(!allowedWebNavigation(u))e.preventDefault();});
    popup.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    void popup.loadURL(target);
  } else status({error:'此連結不在 Flaticon 瀏覽與登入範圍內。'});
  return { action: "deny" };
});
remote.webContents.on('did-start-loading',()=>{lastStatus={};status();});
remote.webContents.on('did-navigate',(_,target,httpResponseCode)=>{
  if(httpResponseCode===403)status({error:'Flaticon 回覆 403，網站安全篩選拒絕這次連線。可嘗試首頁；若仍拒絕，請稍後再試或聯絡網站支援。'});
});
for (const event of [
  "did-stop-loading",
  "did-navigate",
  "did-navigate-in-page",
])
  remote.webContents.on(event, () => {
    sourceUrl = flaticonUrl(remote.webContents.getURL()) || sourceUrl;
    status();
  });
remote.webContents.on("did-fail-load", (_, code, message) => {
  if (code !== -3) status({ error: "網站載入未完成：" + message });
});
remoteSession.on("will-download", async (event, item, contents) => {
  if (contents !== remote.webContents) return;
  if(!flaticonUrl(remote.webContents.getURL())){event.preventDefault();status({error:'請在Flaticon圖示頁面下載，登入頁面不自動匯入檔案。'});return;}
  const name = item.getFilename();
  if (!iconDownload(name)) {
    event.preventDefault();
    status({
      error: "自動匯入支援 PNG、SVG、GIF、WebP；壓縮包請解壓後以素材庫匯入。",
    });
    return;
  }
  const total = item.getTotalBytes();
  if (total > 12_000_000) {
    event.preventDefault();
    status({ error: "圖示超過 12 MB，未自動匯入。" });
    return;
  }
  const page = sourceUrl;
  const file = resolve(
    data,
    "downloads",
    randomUUID() + extname(name).toLowerCase(),
  );
  item.setSavePath(file);
  const attribution = remote.webContents
    .executeJavaScript(
      `(()=>{const a=document.querySelector('a[href*="/authors/"]');return {author:a?.textContent?.trim()||'',page:location.href,title:document.title};})()`,
    )
    .catch(() => ({ author: "" }));
  item.on("updated", () => {
    if (item.getReceivedBytes() > 12_000_000) item.cancel();
  });
  item.once("done", async (_, state) => {
    if (state !== "completed") {
      status({ error: "下載未完成，沒有加入素材庫。" });
      return;
    }
    try {
      const bytes = await readFile(file),
        meta = await attribution,
        mime = {
          ".png": "image/png",
          ".svg": "image/svg+xml",
          ".gif": "image/gif",
          ".webp": "image/webp",
        }[extname(file)];
      const token = (await (await fetch(url + "api/session")).json()).token;
      const call = async (path, body) => {
        const r = await fetch(url + "api" + path, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Studio-Token": token,
          },
          body: JSON.stringify(body),
        });
        const result = await r.json();
        if (!r.ok) throw new Error(result.error);
        return result;
      };
      const asset = await call("/upload", {
        name,
        sourceProvider: 'Flaticon',
        data: "data:" + mime + ";base64," + bytes.toString("base64"),
        license: "依來源授權",
      });
      const imported = await call(
        "/materials/" + asset.id + "/flaticon-source",
        {
          url: flaticonUrl(meta.page) || page || "https://www.flaticon.com/",
          author: meta.author || "作者待補",
          licenseReview: !meta.author,
          licenseNote:
            "使用者在 Flaticon 網頁下載；請依下載帳號方案授權使用並署名。",
        },
      );
      await writeFile(
        file + ".source.json",
        JSON.stringify(
          {
            source: flaticonUrl(meta.page) || page,
            author: meta.author,
            name,
            assetId: imported.id,
          },
          null,
          2,
        ),
      );
      win.webContents.send("studio-browser:import", imported);
      status({
        message: meta.author
          ? "圖示已加入左側素材庫。"
          : "圖示已加入素材庫；補上作者與授權後即可套用。",
      });
    } catch (error) {
      status({ error: "檔案已保留，匯入未完成：" + error.message });
    }
  });
});
win.on("closed", () => {
  remote.webContents.close();
  app.quit();
});
app.on("second-instance", () => {
  if (win.isMinimized()) win.restore();
  win.focus();
});
await win.loadURL(url);
win.setTitle(desktopTitle);
console.info('[desktop] workbench loaded');
});
