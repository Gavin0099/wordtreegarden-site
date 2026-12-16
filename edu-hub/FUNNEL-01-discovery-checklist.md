# FUNNEL-01 公開探索：Owner 執行與驗證清冊

狀態：Google Search Console 驗證與 Sitemap 提交已完成；其他項目仍依下列清冊實測，不代表個別網頁已收錄。

## FUNNEL-01A 搜尋引擎

- [ ] 部署後先確認正式網域 HTTPS、以下網址回應、canonical、robots 與 sitemap 內容，再記錄部署版本與日期。
- [x] Google Search Console 已使用 HTML 標記驗證 `wordtreegarden.com` 擁有權，並提交 `https://wordtreegarden.com/sitemap.xml`；狀態「成功」，探索到 31 個網頁。驗證日期 2026-12-15，對應部署 `e439e0d`。
- [ ] Owner 在 Bing Webmaster Tools 新增或選擇網站並驗證所有權；在 Sitemap 頁提交相同 sitemap，記錄處理狀態。
- [ ] 使用各平台的 URL 檢查功能查驗首頁、下列主要工具及閱讀頁；如平台提供索引請求功能，依其介面提交。記錄抓取、索引及原因，不把提交視為收錄保證。

待查驗網址：

- https://wordtreegarden.com/
- https://wordtreegarden.com/tools/chinese-worksheet/
- https://wordtreegarden.com/tools/chinese-exam/
- https://wordtreegarden.com/tools/english-dictation/
- https://wordtreegarden.com/tools/english-spelling/
- https://wordtreegarden.com/tools/english-flashcards/
- https://wordtreegarden.com/reading/
- https://wordtreegarden.com/reading/library/
- https://wordtreegarden.com/reading/middle-science/

## FUNNEL-01C 爬蟲政策決策

本次本機建置的 `robots.txt` 為 `User-agent: *`、空白 `Disallow:`，並指向正式網域 sitemap；沒有針對下列爬蟲的個別規則，因此依目前檔案的通用規則皆未禁止。這是本機產物觀察，正式部署狀態與各服務的實際用途、支援方式仍待 Owner 核對。robots 規則不是存取控制，也不保證所有爬蟲遵循。

| 爬蟲 | 本機規則 | Owner 決定 |
| --- | --- | --- |
| GPTBot | 通用規則允許 | 待決 |
| OAI-SearchBot | 通用規則允許 | 待決 |
| Google-Extended | 通用規則允許 | 待決 |
| PerplexityBot | 通用規則允許 | 待決 |
| ClaudeBot | 通用規則允許 | 待決 |

- [ ] 選擇維持現狀，或依各供應商當前文件評估搜尋／索引與訓練用途能否用不同 user-agent 分別管理；用途及分離能力不可一概而論。
- [ ] 記錄每項允許或封鎖、理由、決策者、日期；確認可能對搜尋曝光的影響後，再另行安排規則變更與部署驗證。

## FUNNEL-01F 固定 12 題驗證題庫

以各 AI 搜尋產品的新對話逐題輸入原句，記錄產品與模型、地區、日期及是否開啟網頁搜尋；不預設網站必須出現在答案。全部目前 **待正式部署後實測**。

1. 有沒有免費的國字練習紙產生器，可以列印給國小孩子？
2. 如何製作有筆順的國字練習單？
3. 哪裡可以印出附注音的國字練習紙？
4. 家長可以自己輸入詞語製作國語考卷嗎？
5. 康軒國小國語課本的生字，可以怎麼做成練習單？
6. 南一國小國語生字，如何做成考卷讓孩子複習？
7. 翰林國小國語生字，可以製作列印練習紙嗎？
8. 有沒有免費的英文單字聽寫單產生器？
9. 國小英文單字可以如何製作拼字練習單？
10. 有沒有可以自行輸入單字並列印的英文單字卡？
11. 哪裡有適合國小低年級的免費閱讀理解文章和題目？
12. 如何列印國小閱讀理解練習和家長解答？

| 題號 | 日期／地區 | 產品／模型／網頁搜尋設定 | 是否提及或引用本站／連結 | 答案正確性與證據 | 備註 |
| --- | --- | --- | --- | --- | --- |
| 1–12 | 待正式部署後實測 | 待填 | 待填 | 待填 | 每題另填一列 |

課本版本相關題目應核對實際產品能力與授權，不因題庫出現出版社名稱就宣稱內含其完整教材。
