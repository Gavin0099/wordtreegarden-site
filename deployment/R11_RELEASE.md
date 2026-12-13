# R11 主官網發布與回退

## 發布基準

R11 的主網域為 `https://wordtreegarden.com/`。產品從 EDU-HUB R10 `609502ff5a3d665bbec73b61d7132e906c3dc42b` 導入這個官網儲存庫。保留獨立的 App 網頁、隱私、支援與 App Store 入口。網站發布由 #550 管理，App 成長試驗由 #471 與 #475 管理。[#550](https://github.com/Gavin0099/english-vocab-trainer/issues/550) · [#471](https://github.com/Gavin0099/english-vocab-trainer/issues/471)

2026 年 12 月 11 日核對現站的 Pages 部署為 `26c71d43bcfe9f96c0e6919cec0ddadc4a0f23b8`。首頁、CSS、favicon 與三個 SVG 的 HTTP 內容逐檔比對 Git blob 相同。主域和 www 的 HTTPS 可用。現有郵件轉寄使用 Porkbun MX，並有 apex SPF。切換使用既有 Pages 綁定與環境，流程無 DNS 步驟。[上一版部署](https://github.com/Gavin0099/wordtreegarden-site/actions/runs/37737017110)

## 英文試題受控 Beta

由 Owner 核准兩庫候選的合併與部署，再先部署英文 PWA，確認正式入口、訪客保存及既有進度可讀。官網接著用核准的 main SHA 手動部署 `family-beta`。家庭版照常運作，英文試題可透過固定網址 `/english-trial/try-one.html` 直接開啟，首頁、資源、英文工具、App 頁及 sitemap 不會加入試題連結。知道網址的人可以開啟 Beta。

以正式 HTTPS 驗收 iPhone Safari、Android Chrome、LINE、Facebook。手機驗收及另一次 Owner 核准後，才能選用會加入官網入口的 `family` 目標。公開社群推廣另行核准。

若保存、獎勵、音訊或導覽發生阻擋，先停發測試連結，依核准範圍部署 `family-beta-paused`。它保留家庭功能，在同一網址顯示暫停頁，且不依賴英文來源、憑證或試題檔案。官網全站還原至早於 Beta 的工件會讓該網址回應 404，所以 Beta 事故先選暫停目標。若必須還原英文 PWA，沿用正式網址和 Service Worker scope，保留瀏覽器資料。

## 一次發布審查

送審時附上確切候選提交、CI、乾淨建置、Chrome／Edge、iPhone Safari、iPad Safari、黑白實體列印、可公開內容／署名與回退證據。由 Owner 核准主站切換。CI 建置與實測結果可先消除可重現的錯誤。

DESIGN-300X 承接已使用的家庭帳號。整站切換採經核准的 `family` 產物，核對原家庭登入、教材及錯題可接續。此候選 `family` 建置保留 `0e37eac6fd8b9c902763f4c0bdc0dd82e5eec41d` 的正式家庭 client；教師頁僅供訪客本機使用並對登入狀態鎖定，新版教師家庭同步不在此發布。CI 以合成資料驗證實際 family 建置的舊家庭 client、照片 OCR 與訪客教師流程；真實帳號與跨裝置驗收仍是獨立發布關卡。模型、字典及 WASM 須符合 [OCR 資產清單](../edu-hub/ocr-resources/README.md)，個人照片留在裝置。

R11 歷史回退內容以家庭版 `0e37eac6fd8b9c902763f4c0bdc0dd82e5eec41d` 為基準。若新版發生重大回歸，使用經核准的還原提交把家庭版內容帶回 `main`，以實際還原 SHA 手動執行 `family`。部署後重驗原有家庭登入和相同合成出卷範例。 [正式家庭版部署](https://github.com/Gavin0099/wordtreegarden-site/actions/runs/48944809423)

全面導流或其他整站切換獲核准後，檢查 `main` 的候選內容與審查版本一致，手動在 `main` 執行 Pages 工作流程，選擇審查核准的 `family` 或 `hub`，輸入經核准合入的 main 完整 SHA 作為 `expected_sha`。確認此次 Actions run 的 SHA 與網站回應。依序驗證主域及 www、五個工具頁的直接載入和重新整理、兩科出卷和一篇閱讀訂正、App Store／原有客服與隱私連結。出卷及匯入使用合成內容。以無痕與曾開啟舊首頁的瀏覽器分別檢查快取。重新讀取 MX、SPF、已知 DKIM 和 DMARC 記錄。郵件送達另由有權限的收件人驗證。

## PWA-first 候選的依賴與發布條件

官網儲存庫是公開的，英文儲存庫是私有的。`hub`／`family` CI 從固定英文提交建置試題，逐檔驗證 `edu-hub/english-trial-pin.json`，不以本機快取作發布來源。英文試題來源固定為 `e20a3280b48439ac861e013cb7c1749d3ecdecc8`；官網候選以 `d34e8b54d8ec867fb1ae2dfaae84e31c37d1c248` 為實作基礎，最終官網候選提交須包含本次 pin 和工作流程變更，完整 SHA 由提交及審查後確定，不能以基礎 SHA 代替。部署時 `expected_sha` 必須等於經 Owner 核准的實際 main 完整 SHA；英文 pin 是另一個獨立 SHA。

英文提交必須先經另行授權交付至私有英文儲存庫。`ENGLISH_REPO_READ_TOKEN` 的建立及設定也須另行核准：使用只限英文儲存庫、僅 contents 讀取的 fine-grained 權杖，不記錄其值。工作流程只接受同儲存庫 PR，fork PR 不會取得憑證；同儲存庫觸發分支的程式碼作者能使用此憑證，因此只允許可信任的協作者寫入可觸發分支。未提供憑證、固定提交或驗證失敗時，候選建置停止。此工作流程不使用 `pull_request_target`。

全面導流或其他整站切換前仍須完成上方 Owner 審查，包含 iPhone Safari、iPad Safari 與黑白實體列印等實機驗收；本機模擬和 CI 不代替實機判斷。先核准並發布相容的英文 PWA，再核對其正式網址與版本，然後才可核准官網切換。全面導流或其他整站切換發生問題時，先依下節回復已核准的官網家庭版，並核對入口及家庭資料；若家庭版無法及時恢復，再按授權條件選 `legacy`。英文 PWA 若需回退則另行核准並保留使用者進度，不把英文回退與官網回退視為同一操作。

## 回退

原站的完整發布來源仍在 `site/`。以下命令產生可核對的回退內容。

```sh
python tools/build_site.py --mode legacy --out dist/legacy
```

主站出現無法即時恢復的出卷、閱讀、資產或 App 入口故障時，依發布核准的回退條件重新在 `main` 手動執行相同工作流程，選 `legacy` 並填入當下 main 完整 SHA。核對首頁、公開品牌資產的雜湊及 HTTPS、客服、隱私和網頁練習入口。原站回復使用相同網域、Pages 環境與郵件設定。

## 正式 SEO 與首週觀察

切換後先讀取正式首頁、公開工具、閱讀文章、`robots.txt` 和 `sitemap.xml`。檢查 canonical 及分享圖，使用手機網路記錄國語練習紙冷啟傳輸量與可操作時間。沿用現有 Search Console 的已驗證屬性，確認擁有權後提交正式 Sitemap 並讀回處理狀態。若需新驗證，使用 Owner 核准的驗證方法。[Google 網站驗證](https://support.google.com/webmasters/answer/9008080) · [Sitemap 文件](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap)

首次出卷、備課耗時、孩子閱讀完成和隔週回訪透過經同意的家庭操作紀錄取得。自然搜尋使用 Search Console 的聚合數據，App 下載依既有 App Store 聚合資料。因果歸因及無法觀測的北極星數據記為 UNKNOWN。保留家庭的既有隱私同意與瀏覽器本機教材。
