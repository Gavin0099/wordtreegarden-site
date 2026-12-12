# 字樹花園 · 字樹學習園地

這是 [wordtreegarden.com](https://wordtreegarden.com/) 的官網儲存庫。R11 以 EDU-HUB R10 `609502ff5a3d665bbec73b61d7132e906c3dc42b` 為產品基準，提供國語生字簿和考卷、英文聽寫和拼字、英文單字卡、12 篇低年級閱讀，以及可備份與接續教材的工作台。既有字樹花園 App 介紹在 `/app/`。

## 建置 R11 候選

從乾淨 checkout 執行下列指令。建置本身使用 Python 3.11 以上標準函式庫。使用新的輸出目錄。

```sh
python tools/build_site.py --out dist/hub --mode hub
python -m http.server 8886 --bind 127.0.0.1 --directory dist/hub
```

開啟[本機官網候選](http://127.0.0.1:8886/)。本機原型與正式網域各自使用瀏覽器儲存。要搬移訪客教材，可在原網址的「帳號 → 教材管理與備份」下載檔案，再到新網址預覽並確認匯入。個人單字本可沿用每行一詞或片語的貼上格式。

英文免登入試題需先由英文專案產生 portable-trial build，再以明確目錄加入網站候選。以下路徑是本機範例，輸出需使用新的目錄。

```sh
python tools/build_site.py --out dist/hub-trial --mode hub --english-trial-dir <portable-trial-dir>
python -m unittest discover -s tests -p test_english_trial_packaging.py
```

加入試題後，首頁、學習資源、英文工具及 App 介紹頁提供 `/english-trial/try-one.html`。首頁與資源頁另有回訪英文學習的連結。英文的正式進度保留在英文 PWA 的瀏覽器空間，試題不攜帶作答與學習資料。測試跨站連結時可指定 `--english-app-url https://localhost:43132/english-vocab-trainer/`，正式建置預設連結至現行英文 PWA。建置檢查試題 HTML 的資產、錄音和其中宣告的英文學習網址，網址與官網回訪目的地一致才會輸出，並保留試題輸出完整相對路徑。正式託管仍須核對實際網址上的 service worker 範圍。

R11 網站來源位於 `edu-hub/site/`，國語匯出沿用 `edu-hub/chinese-runtime/` 的已固定核心和署名，來源摘要記在 `edu-hub/r10-source.json`。Actions 建置結果才是 Pages 的上傳內容。正式切換使用現有 `github-pages` 環境的手動工作流程。[發布與回退手冊](deployment/R11_RELEASE.md)

在有 Chrome 或 Edge 的電腦可重跑實際出卷、教材備份與閱讀。靜態產物檢查使用同次建置的兩個目錄。

```sh
python tools/build_site.py --out dist/legacy --mode legacy
python tools/check_site_build.py dist/hub dist/legacy
python -m pip install -r requirements-test.txt
python tests/r11_acceptance.py --directory dist/hub --channel chrome --receipt artifacts/r11-chrome.json
python tests/r11_acceptance.py --directory dist/hub --channel msedge --receipt artifacts/r11-edge.json
```

## R11UX 功能整合候選版

首頁從國語、英文、閱讀三個任務進入。完整工具列在 `/resources/`。「我的練習桌」在 `/workbench/`。家長可接續已保存的教材、勾選紙本上需要重練的項目，或回到上次保留的閱讀進度。訪客可直接出卷，資料留在目前的瀏覽器。手動備份在 `/account/#backup`。

一般建置提供自備課次匯入、校音、出卷和設定備份。課次銜接沿用 PR #4 的 `f5da2e0`，公開建置的出版社字表為空。持有原始資料的維護者可用下方命令在自己的電腦驗收。私有來源和收據都應放在網站目錄外。

受限家庭預覽沿用 PR #5 的 `9e9a034`、原國語 Google 登入及 Supabase 家庭與孩子識別。啟用後，練習桌可依孩子接續已保留的教材與閱讀，呈現待同步或需要選擇的兩個版本。訪客教材需要家長確認才會帶入。正式環境的資料庫變更與真實帳號跨裝置驗收各有獨立紀錄。[家庭同步建置與資料範圍](deployment/family-sync/README.md) · [產品工單 #550](https://github.com/Gavin0099/english-vocab-trainer/issues/550)

使用上方的 hub 建置即可驗收。收據存到網站目錄之外。

```sh
python tests/r11ux_navigation.py --directory dist/hub --channel chrome --receipt artifacts/r11ux-navigation.json
python tests/r11ux_learning.py --directory dist/hub --channel chrome --receipt artifacts/r11ux-learning.json
python tests/r11p_curriculum.py --directory dist/hub --channel chrome --receipt artifacts/r11ux-curriculum.json
python tests/r11p_google.py --directory dist/hub --channel chrome --receipt artifacts/r11ux-google-synthetic.json
python tests/r11ux_family_browser.py --directory dist/hub --channel chrome --receipt ../r11ux-checks/family-browser.json
python tests/r11ux_family_legacy.py --directory dist/hub --channel chrome --receipt ../r11ux-checks/legacy-read.json
python tests/r11ux_family_postgres.py --source <原國語專案目錄> --receipt ../r11ux-checks/family-postgres.json
python tests/r11ux_private_curriculum.py --source <本機受限課綱來源目錄> --directory dist/hub --receipt ../r11ux-checks/private-curriculum.json
```

## R11P 功能對等

[清單](edu-hub/feature-parity.json)固定盤點用的國字、英文及官網提交。每列包含原入口、實作與資料模型、官網入口、發布處置及可追溯的驗證。現行公開 R11 Beta 與候選的備用國字頁分開記錄。英文保留項目的驗收涵蓋官網對外連結，個別 App／Web 任務需在原系統確認。

PR 的 CI 檢查既有功能 ID、公開路徑及驗收項目是否仍保留。公開版的 CI 會產出含瀏覽器及功能處置的驗證檔。此檢查涵蓋 GitHub Pages 的實際建置內容。iPad、實體黑白列印及帳號／家庭資料驗證各沿用對應驗收項目。

以下指令可沿用同次建置與瀏覽器驗證檔。可另外以 `--source-checkout zh <國字專案位置>` 和 `--source-checkout en <英文專案位置>` 核對固定版原始檔。國字執行時沿用 R10 快照及 SHA-256，清單也記錄與本次盤點的國字 main 不同的檔案。

```sh
python tools/check_feature_parity.py dist/hub artifacts/r11-chrome.json --base-ref origin/main --report artifacts/feature-parity.json
```

## 原官網基準

字樹花園的獨立靜態介紹頁，建立於 2026-10-08。網站內容位於 `site/`，使用 GitHub Pages 發布。

[開啟介紹頁](https://wordtreegarden.com/)

使用 `Gavin0099/wordtreegarden-site` 作為獨立公開儲存庫。本資料夾位於現有專案旁邊，不會被現有練習網站的部署流程載入。

### 原站本機預覽

```powershell
Set-Location E:\BackUp\Git_EE\wordtreegarden-site
python -m http.server 8765 --bind 127.0.0.1 --directory site
```

開啟 `http://127.0.0.1:8765/`。頁面為 HTML/CSS 靜態頁，不需安裝套件或建置；FAQ 使用瀏覽器原生 details，沒有登入、追蹤程式或表單。

### 原站結構

- `site/`：唯一發布內容。含介紹頁、樣式與品牌素材。
- `.github/workflows/pages.yml`：GitHub Pages 的既有發布工作流程。R11 可選擇建置新版或重新部署原站。
- `SETUP.md`：購買、網域驗證、DNS、HTTPS、轉寄與驗收步驟。
- `deployment/CNAME`：未啟用的網域名稱備稿。這個 Actions 發布方式以 Pages 設定中的 Custom domain 為準，CNAME 檔不能取代該設定。
- `deployment/dns-records.csv`：本次網站 DNS 設定參照表；不包含既有郵件與憑證記錄，不可用它整批取代 DNS。
- `artifacts/`：本機驗證與截圖，不包含在 Pages 上傳範圍。

### 原站發行時的驗證

1. 本頁聯絡信箱為 `hello@wordtreegarden.com`，免費轉寄至 `reiko0099@gmail.com`。使用者於 2026-10-08 回報測試信已在 Gmail 垃圾信箱收到，兩個 mailto 連結已更新。
2. 網域已在 GitHub 個人帳號驗證，並綁定此獨立儲存庫；已開啟 Enforce HTTPS。
3. canonical 與 `og:url` 使用 `https://wordtreegarden.com/`。網站 DNS 使用根網域 ALIAS 與 `www` CNAME，均指向 `gavin0099.github.io`。
4. 沒有放置尚未確認的 App Store 或 TestFlight 下載連結。取得有效的公開連結並確認可用後再補。
5. 練習示意已明確標註，沒有將概念圖稱為 App 截圖。iOS 和網頁版的差異也已說明。
6. 隱私與支援直接連到既有網址，不改 App Store 上的既有連結。

### 原站素材與文案來源

品牌方向參考 `english-vocab-trainer/DESIGN.md`，年齡與起點參考該專案 README；聯絡與訪客資料說明參考已上線的支援頁。

`site/assets/tree.svg`、`sprout.svg`、`apple.svg` 和 `favicon.png` 複製自相鄰 `english-vocab-trainer/public/` 的既有品牌素材。SVG 的 JSX 屬性拼法已在複本改成標準 SVG 屬性，供靜態圖片渲染；來源檔未修改。

本頁沒有宣稱學習成效、正式程度認證、考試通過率或 App Store 上架狀態。
