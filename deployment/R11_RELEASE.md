# R11 主官網發布與回退

## 發布基準

R11 的主網域為 `https://wordtreegarden.com/`。產品從 EDU-HUB R10 `609502ff5a3d665bbec73b61d7132e906c3dc42b` 導入這個官網儲存庫。保留獨立的 App 網頁、隱私、支援與 App Store 入口。網站發布由 #550 管理，App 成長試驗由 #471 與 #475 管理。[#550](https://github.com/Gavin0099/english-vocab-trainer/issues/550) · [#471](https://github.com/Gavin0099/english-vocab-trainer/issues/471)

2026 年 12 月 11 日核對現站的 Pages 部署為 `26c71d43bcfe9f96c0e6919cec0ddadc4a0f23b8`。首頁、CSS、favicon 與三個 SVG 的 HTTP 內容逐檔比對 Git blob 相同。主域和 www 的 HTTPS 可用。現有郵件轉寄使用 Porkbun MX，並有 apex SPF。切換使用既有 Pages 綁定與環境，流程無 DNS 步驟。[上一版部署](https://github.com/Gavin0099/wordtreegarden-site/actions/runs/37737017110)

## 一次發布審查

送審時附上確切候選提交、CI、乾淨建置、Chrome／Edge、iPhone Safari、iPad Safari、黑白實體列印、可公開內容／署名與回退證據。由 Owner 核准主站切換。CI 建置與實測結果可先消除可重現的錯誤。

DESIGN-300X 承接已使用的家庭帳號。整站切換採經核准的 `family` 產物，核對原家庭登入、教材及錯題可接續。此候選 `family` 建置保留 `0e37eac6fd8b9c902763f4c0bdc0dd82e5eec41d` 的正式家庭 client；教師頁僅供訪客本機使用並對登入狀態鎖定，新版教師家庭同步不在此發布。CI 以合成資料驗證實際 family 建置的舊家庭 client、照片 OCR 與訪客教師流程；真實帳號與跨裝置驗收仍是獨立發布關卡。模型、字典及 WASM 須符合 [OCR 資產清單](../edu-hub/ocr-resources/README.md)，個人照片留在裝置。

近期正式回退內容以家庭版 `0e37eac6fd8b9c902763f4c0bdc0dd82e5eec41d` 為基準。若新版發生重大回歸，使用經核准的還原提交把家庭版內容帶回 `main`，以實際還原 SHA 手動執行 `family`。部署後重驗原有家庭登入和相同合成出卷範例。 [正式家庭版部署](https://github.com/Gavin0099/wordtreegarden-site/actions/runs/48944809423)

獲核准後檢查 `main` 的候選內容與審查版本一致，手動在 `main` 執行 Pages 工作流程，選擇審查核准的 `family` 或 `hub`，輸入經核准合入的 main 完整 SHA 作為 `expected_sha`。確認此次 Actions run 的 SHA 與網站回應。依序驗證主域及 www、五個工具頁的直接載入和重新整理、兩科出卷和一篇閱讀訂正、App Store／原有客服與隱私連結。出卷及匯入使用合成內容。以無痕與曾開啟舊首頁的瀏覽器分別檢查快取。重新讀取 MX、SPF、已知 DKIM 和 DMARC 記錄。郵件送達另由有權限的收件人驗證。

## 回退

原站的完整發布來源仍在 `site/`。以下命令產生可核對的回退內容。

```sh
python tools/build_site.py --mode legacy --out dist/legacy
```

主站出現無法即時恢復的出卷、閱讀、資產或 App 入口故障時，依發布核准的回退條件重新在 `main` 手動執行相同工作流程，選 `legacy` 並填入當下 main 完整 SHA。核對首頁、公開品牌資產的雜湊及 HTTPS、客服、隱私和網頁練習入口。原站回復使用相同網域、Pages 環境與郵件設定。

## 正式 SEO 與首週觀察

切換後先讀取正式首頁、公開工具、閱讀文章、`robots.txt` 和 `sitemap.xml`。檢查 canonical 及分享圖，使用手機網路記錄國語練習紙冷啟傳輸量與可操作時間。沿用現有 Search Console 的已驗證屬性，確認擁有權後提交正式 Sitemap 並讀回處理狀態。若需新驗證，使用 Owner 核准的驗證方法。[Google 網站驗證](https://support.google.com/webmasters/answer/9008080) · [Sitemap 文件](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap)

首次出卷、備課耗時、孩子閱讀完成和隔週回訪透過經同意的家庭操作紀錄取得。自然搜尋使用 Search Console 的聚合數據，App 下載依既有 App Store 聚合資料。因果歸因及無法觀測的北極星數據記為 UNKNOWN。保留家庭的既有隱私同意與瀏覽器本機教材。
