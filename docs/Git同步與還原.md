# Git同步與還原

指定儲存庫：`git@github.com:lumiraxtech/Lumirax_website.git`，分支`main`。

每次完成網站設計或系統修改及必要驗證後，同步本輪成果。設計網站時發現操作不順、功能失常或流程問題，應一併修正系統並驗證，再一起提交。母系統入口仍準備中、權限預設關閉；推送原始碼不會公開發布官網或提升正式前端。

## 日常同步

先檢視修改、完成適當的程式及實際操作檢查，再執行：

```powershell
npm run git:sync -- --message "說明本次網站與系統修改"
```

工具先fetch，遠端有未整合修改就停止，不覆蓋遠端；然後讀取本機網站與素材，匯出內容快照、維護LFS清單、加入變更、檢查常見憑證、提交並正常推送，最後核對遠端main與本機提交相同。無變更不建立空提交。不要把不相關的使用者修改混入；不使用force push。這是完成修改後的交付流程，沒有設定背景監看器提交未完成的工作。

首次本機使用專案範圍的Git身分`lumiraxtech <lumiraxtech@users.noreply.github.com>`，沒有修改全域Git設定。SSH利用既有本機金鑰正常驗證，私鑰不讀出或上傳。GitHub主機公鑰依[官方說明](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/githubs-ssh-key-fingerprints)核對並保存在本機maintenance/git，未停用主機驗證。新電腦請依官方流程建立自己的SSH信任與存取權。

## 版本管理內容

- 原始碼、測試、依賴鎖定檔、操作文件、啟動入口。
- `public/`全部現有素材與授權檔。單檔至少1MiB的素材及壓縮素材索引由Git LFS保存；其餘一般Git保存。`.gitattributes`由匯出工具維護，保留檔案原始位元組。
- `content/projects/`目前各官網可編輯設計；`manifest.json`記錄來源草稿版本與SHA。
- `content/assets.json.gz`素材欄位、標籤及來源；`material-state.json`保留回收／隱藏狀態；`files.json`記錄全部public檔案SHA與大小。

本機資料庫、登入狀態、帳號、收件、訂單、統計、生成佇列、QA副本、維護證據、下載快取、node_modules、dist及歷次輸出不提交，全部仍留在原機；maintenance根目錄的兩支原始碼工具仍納入。Git快照保存目前設計，不是原機全部資料或編輯歷史的備份。已驗證且大小／修改時間／建立變更時間皆不變的素材，日常匯出重用本機雜湊快取；還原新工作區仍逐檔重新核對。

## 在新電腦clone與還原

需要Git、Git LFS與符合本專案要求的Node.js版本；需要該儲存庫存取權。

```powershell
git clone git@github.com:lumiraxtech/Lumirax_website.git
cd Lumirax_website
git lfs install --local
git lfs pull
npm ci
npm run content:restore
$env:STUDIO_CANDIDATE='1'
npm run build
npm start
```

在全新clone中，還原會核對快照與全部素材SHA，建立新的`.studio-data/studio.sqlite`，各網站以版本1起始；原始版本號在manifest中保留。帳號、收件及歷史不移轉。若已有目的資料庫，工具會拒絕，絕不覆蓋。

在原機只做隔離檢查時，可指定全新專案內目錄：

```powershell
npm run content:restore -- --target qa/git-restore-check
```

大型素材總量約4GiB，clone時需預留容量並完成LFS下載。若LFS配額或存取失敗，保留本機檔案並回報原因，不自行開啟付費或調整計費設定。
