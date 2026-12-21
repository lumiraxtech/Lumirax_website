import{readFile,writeFile}from'node:fs/promises';import{DatabaseSync}from'node:sqlite';import{materialStats}from'../server/materials.mjs';import{folderCatalog}from'../src/shared/material-folders.mjs';
const record='maintenance/records/20261216_產業素材重整',db=new DatabaseSync('.studio-data/studio.sqlite',{readOnly:true}),assets=db.prepare('SELECT a.* FROM assets a LEFT JOIN material_asset_state s ON s.asset_id=a.id WHERE s.deleted_at IS NULL AND COALESCE(s.hidden,0)=0').all().map(a=>({...a,meta:JSON.parse(a.meta)})),project=JSON.parse(db.prepare("SELECT document FROM projects WHERE id='orbita'").get().document),stats=materialStats(db);
const groups={},extraTemplates=assets.filter(a=>a.type==='template'&&a.id.startsWith('gemini-site-')).length;for(const type of ['template','block','image','video','motion','surface','icon','hdri','font'])groups[type]=folderCatalog(assets,type);
const state={checked:new Date().toISOString(),version:'0.5.0',revision:db.prepare("SELECT revision FROM projects WHERE id='orbita'").get().revision,pages:project.pages.length,stats,groups,webAutomatic:false,videoLimit:'Gemini：I can create more videos as soon as your limit resets.',desktopVerification:'待使用者手動啟動；自動核准審查拒絕啟動（blocked by policy）'};db.close();await writeFile(record+'/delivery-state.json',JSON.stringify(state,null,2));
const table=(type,split=true)=>'| 資料夾 | '+(split?'靜態 | 動態':'獨立成品')+' |\n| --- | '+(split?'---: | ---:':'---:')+' |\n'+groups[type].filter(g=>g.unique>0||g.target).map(g=>'| '+g.name+' | '+(split?g.static+' | '+g.dynamic:g.unique)+' |').join('\n');
const text=`# 產業素材與工作台驗收 0.5.0

本機工作台已更新；母系統入口保持準備中、權限預設關閉。此版沒有正式 SSO、收款、寄信、公開網站或子系統正式發布。更新時間：${state.checked}。

## 操作與介面

- PPT 式自由設計區可移動、縮放、旋轉、多選、吸附及對齊；原有流式響應布局保留。
- 左側持續顯示素材庫，資料夾、搜尋、靜態／動態篩選、點選預覽及拖放套用。相容位置亮起、不相容物件變暗；套用按鈕同樣檢查相容性。預覽可放入畫布，尚未套用時隱藏原物件的屬性面板。
- 圖片與動態圖片合併；影片與影格動畫合併；字體分中文、英文。原始 36 影格只以一段序列計數，檔案與引用路徑保留。
- 圖片、影片、模型各有獨立生成、編輯及作品畫面。Gemini 採已登入網頁協作，結果必須實際匯入才能完成任務；沒有自動 API 連線。Blender 可分析三維零件與渲染，不能由單張渲染圖可靠還原隱藏機構。
- 深／淺色、兩份母系統標誌、字體、四種字級及七種閱讀縮放依母系統現行契約；偏好目前僅存本機。1100px、深色、特大字及 125% 閱讀縮放已測；390px 示範頁無水平溢出。大字窄視窗改以帶提示的圖示工具列與單欄素材卡片。

## 已入庫與尚待補足

目前 ${stats.total.toLocaleString('en-US')} 份可見素材，另有 ${stats.internal} 份內部影格索引保留。計數依完整成品去重；材質貼圖、字型子集、縮圖、靜止海報及動畫影格不另算素材。資料夾統計由實際本機資料庫讀取。

新增 300 張六產業背景原圖（每類 50）、397 件 Gemini SVG 圖示、305 件動態效果、400 套 PBR 材質、300 組 HDRI、${12+extraTemplates} 套四頁產業範本及 722 件布局。布局只收通過安全與結構檢查的結果；來源輸出、語法修正及被拒絕項目另有紀錄。結構檢查不能取代逐件藝術品質驗收，不能將數量通過等同全部風格要求已完成。

整站範本有既有 32 套、新增 12 套六產業範本及另外 ${extraTemplates} 套 Gemini 四頁設計，合計 ${assets.filter(a=>a.type==='template').length} 套。六產業提供靜態／動態配對；新增藝術方向包含明亮工程型錄、都市石幕建築、展演媒體、生醫科研、競技測試與產地餐桌。範本內可切換頁面預覽，依產業與美術方向瀏覽，套用預設追加頁面。

### 區塊布局（目標每類靜態 50、動態 50）

${table('block')}

### 圖片（目標六產業各靜態 50、動態 50）

${table('image')}

Gemini 原生新 GIF 為 640×360、30 影格、3 秒，保留實際規格，不放大後當成新素材。300 張靜態原圖已做 SHA、尺寸、256 位元感知雜湊與六產業總覽覆核，沒有雜湊重複或距離 ≤4 的近似配對；這不代表能自動判定所有風格相似性。

### 動畫影片（目標六產業各 100 支獨立成品）

${table('video',false)}

影片未達標。Gemini 明示「I can create more videos as soon as your limit resets.」，沒有提供重設日期；不繞過額度、不拆影格、不以照片平移、合輯重複片段或同物件轉動填補配額。兩支新增設備影片為晶圓掃描與天車搬運，各 10 秒；合輯重複前 10 秒未重複計入。

### 圖示（目標各類靜態 50、動態 50）

${table('icon')}

既有圖示保留，新增黑白與彩色動態 SVG；只動相關零件，保留 SMIL。預覽提供播放／靜止切換、靜止海報與減少動態相容。來源／作者未明的 Flaticon 項目需補齊後才能套用。

### 動態效果、光澤材質、環境光（目標每資料夾 100）

${table('motion',false)}

${table('surface',false)}

${table('hdri',false)}

動態效果按路徑正規化去重，不把改速度、位移量或方向當成新設計。PBR 每套一筆，包含 Color、NormalGL、Roughness 及選配 Metalness；三維模型缺 UV 時只在記憶體中建立盒狀投影，原 GLB 不改寫。HDRI 為實際 1K HDR 檔，已完整解碼檢查；所有來源及雜湊保留。

### 字體

${table('font',false)}

字體家族與字重／子集分開管理，不以子集充數；實際字型與授權隨使用內容匯出。

## 編輯、匯出與資料保留

完整測試 81 項通過，型別檢查與候選建置通過。實際 HTTP 圖片編輯把 GIF 裁切、旋轉為 180×320，仍保留 30 影格、3 秒及原始延遲；SVG 編輯保留局部動畫。影格序列可在獨立影片編輯畫面播放、剪輯並另存一段影片；混合 SVG／點陣來源及非法路徑有實際 FFmpeg 回歸測試，來源保持不變。原有 36 影格序列亦已實測輸出一段 6 秒影片，未拆分計數。匯出驗證包含 1205 個檔案、11 張使用中的 PBR 貼圖及 3 組 HDRI。材質拖到文字不改草稿，拖到產品可套用，復原可還原。

本輪 Gemini 四頁設計的 24 個頁面於 390px 寬度檢查無水平溢出；互動分頁、例外摺疊與預覽表單阻止寫入已實測。初稿同款雙欄首頁被退回，Gemini 另作建築全幅檔案、展演海報拼貼、科研流程、硬體聯絡表及季節菜單，原稿與改稿均保留。

主工作台目前 ${project.pages.length} 頁、草稿版本 ${state.revision}。原有 23 頁保持，追加「素材與自由設計」：實際設備影像、兩段設備影片、探針 GIF、三種材質與環境光、自由構圖及循環／懸停／點擊示範。舊資產、歷史版本、收件、發布快照、偏好及所有沙盒資料列保留；8,386 個既有引用檔案的內容雜湊核對通過。沒有複製 QA 資料庫到主庫。

核對紀錄：本目錄對應的 maintenance/records/20261216_產業素材重整/local-promotion.json、http-verification.json、material-integrity.json、photo-visual-audit.json、block-import.json、delivery-state.json；完整測試在 .logs/industry-full-tests-latest.log。每次本機提升都另存資料庫及舊程式備份。

## Gemini 下載核對

Gemini 下載位置已核對為 C:/Users/home/Downloads：三個影片檔中兩個檔案完全相同；20 秒合輯的前 10 秒也與單支影片重複，只收兩段不同的 10 秒設備動畫。正常下載的 JPEG／GIF 保留於下載資料夾並另存專案副本；較早透過剪貼簿匯出的 PNG 只在專案 public/library/generated，因此不能說全部生成素材都在下載資料夾。核對表為 gemini-downloads-audit.json，下載收據為 photo-download-receipts.json 及 gif-download-receipt.json。

## Flaticon 瀏覽與自動匯入

使用「啟動素材瀏覽工作台.ps1」開啟 Electron 桌面工作台，在左側選「從 Flaticon 匯入」。遠端頁面採隔離 partition，無 Node／本機 preload，僅開放 Flaticon／Freepik 與必要 Google 登入導向；帳號由使用者在網頁操作，不讀取 Chrome 憑證。下載 PNG／SVG／GIF／WebP 後匯入素材庫並保留來源／作者；未知作者會阻止套用。一般瀏覽器頁面不能監看其他網站的下載，畫面會清楚說明。

自動核准審查拒絕啟動桌面工作台，回報理由僅為「blocked by policy」。未改用其他工具重試；已請使用者手動開啟。瀏覽、登入與實際下載自動匯入尚待桌面端驗收，不能宣稱已完成。

## 研究與素材來源

18 家上市企業的公開內容研究及 Gemini 美術規劃涵蓋 AECOM／Skanska／Obayashi、NVIDIA／ASML／TSMC、Sony／Kadokawa／誠品、Siemens Healthineers／Philips／Medtronic、ROG／MSI／Corsair、Starbucks／McDonald's／王品。此為公開內容與設計原理研究，沒有完整操作其內部系統或逐項逆向全部效果。六產業新範本已實際檢查首頁與多頁預覽。

原圖、SVG、動態及布局來自 Gemini 網頁協作的原創描述，保留下載收據與對話來源；沒有將付費範本截圖重製後冒稱自有素材。開源原始材質：[ambientCG CC0](https://docs.ambientcg.com/license/)、[Poly Haven CC0](https://polyhaven.com/license)。其他圖示／字體依各自授權與本機 metadata 保留來源。
`;
await writeFile('docs/產業素材與工作台驗收_0.5.0.md',text);console.log(JSON.stringify({visible:stats.total,pages:project.pages.length,revision:state.revision,report:'docs/產業素材與工作台驗收_0.5.0.md'}));
