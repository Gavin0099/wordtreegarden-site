# 首次列印後，家長會再來嗎？

2027-01-01（台北）｜#24 主表，#141 搜尋，#19 入口。觀察窗 2026-12-21 至 12-31。

## D01　發布前搜尋基線

[Pages 作業](https://github.com/Gavin0099/wordtreegarden-site/actions/runs/52492532244) 7fd1c1ab 成功。#198 已進 de34cbf3。HTTP GET [正式站 sitemap](https://wordtreegarden.com/sitemap.xml) 有 74 個網址，robots.txt 宣告同一份 sitemap，通用 Disallow 為空。另讀下表八頁的 FAQPage，與本機 Hub 比對。表中為題數及將 FAQPage 陣列以 Python json.dumps(sort_keys=True) 序列化後的 SHA-256 前 12 碼。

| 路徑 | 正式站 | main |
|---|---|---|
| /reading/library/ | 0 · 4f53cda18c2b | 3 · 31a28bfa3a82 |
| /tools/chinese-exam/ | 6 · 22095a96bc76 | 10 · 75202cd914c0 |
| /tools/chinese-idioms/ | 7 · 5f8d63192032 | 8 · f6c40413448c |
| /tools/chinese-worksheet/ | 6 · 5b04034408b1 | 7 · dc5b5db5f815 |
| /tools/math-exam/ | 7 · 7eb873d51e7b | 9 · 74bc19d6ebbe |
| /tools/english-dictation/ | 5 · 72e1a54933f5 | 5 · 72e1a54933f5 |
| /tools/english-flashcards/ | 4 · 96605d54f03c | 4 · 96605d54f03c |
| /tools/english-spelling/ | 4 · 81feba8d767a | 4 · 81feba8d767a |

五頁有差，合計 39 → 50 題。發布後重取再量曝光。本機 Chromium 通過 funnel01_discovery_audit（含答案及年級反例）、wavee_seo_discovery、measure_release_report、grow_e01_measure、launch_l02_ga4。公開頁與 sitemap 74/74 相符。測量測試攔截請求。

[12/28 紀錄](2026-12-28-parent-tasks.md) 顯示 GSC 12/27 已讀取 74 頁，當時「國語考卷」「注音考卷」有曝光無點擊。最新 GSC 個別 URL 索引、非品牌曝光／點擊與 Bing Webmaster 均 BLOCKED，未取得站長報表。清單筆數無法證明收錄。

[18 題原句](../../edu-hub/FUNNEL-01-discovery-checklist.md)抽 #4、11、15、16，各以 Codex Web 搜尋一次，地區未知。四題回傳摘要皆無本站名稱或連結，本站描述正確性無資料；首筆來源依序為 wumetax.com、nlpi.edu.tw、techmarks.com、deding.com.tw。另查 site:wordtreegarden.com 無結果。搜尋摘要無法換算 AI 回答引用率。

| 原句題號 | ChatGPT | Gemini | Perplexity | Google AI |
|---|---|---|---|---|
| 4 自訂國語考卷 | BLOCKED | BLOCKED | BLOCKED | BLOCKED |
| 11 低年級閱讀 | BLOCKED | BLOCKED | BLOCKED | BLOCKED |
| 15 高年級數學 | BLOCKED | BLOCKED | BLOCKED | BLOCKED |
| 16 注音成語 | BLOCKED | BLOCKED | BLOCKED | BLOCKED |

缺少各產品獨立新對話的可核驗結果。各格提及、來源及正確性均未知。部署並確認收錄後按原表逐題記日期、地區、產品、模型、搜尋設定、原答和連結，逐句核對授權與功能。每月每題一次。

## D02　漏斗與回訪

未取得分期 GA4 探索匯出，Drive 檔名搜尋亦無對應資料。四段結果皆 BLOCKED。12/25～27 曾觀察到空內容阻擋偏多，三天的事件數對判斷流失原因為 INSUFFICIENT。

| 轉換 | 分母與分子（同一封閉序列去重使用者） |
|---|---|
| 造訪 → 工具 | 公開入口 page_view → 目標工具 page_view，直接抵達工具另分群 |
| 工具 → 成功 | 到工具者 → 同工具 tool_generate |
| 成功 → 列印意圖 | 成功者 → 同工具 print_request，分 print_dialog 與 mobile_pdf，實印未知 |
| 首訪 → D7 | 每日首訪者 → 第七個曆日再有 page_view 者；any_event 另列 |

按 [既有週報](ga4-readonly-reporting.md)固定首次來源、裝置與台北日界，排除測試流量。以 12/31 為完整截止日的上限，12/21～24 首訪分別對應 12/28～31，12/25～31 尚未成熟。GitHub Pages 12/21～29 每日都有成功 dispatch，其中 12/29 有 [7df9f959](https://github.com/Gavin0099/wordtreegarden-site/actions/runs/52434344531) 和 7fd1c1ab。兩次日誌均為 family-beta。其餘日期須調閱實際目標與切換收據，排除混版日；四個早期群組全跨 12/27～28 更新，不歸因於單一版。12/30～31 可另取穩定窗口，先核實服務區間與報表完整日。若 12/30 為首個乾淨日，其 D7 至少待 1/6 結束。現有週報只算至 generate，列印另取有序探索，禁止以總事件相除。公開彙總沿用各格與差額至少 20 的限制。

## D03　實驗順序

1. 先在國語工具測「尚未選課時顯示下一步」。比較到達工具後成功產生的比例，檢查 empty 阻擋與列印意圖。分直接到達與首頁導入，若成功率增加但列印率下降，先檢查是否產生不合用的預設卷。
2. 計算專卷驗收後測印後提示「同範圍再練一張」。以同來源、裝置的成熟 D7 為主，列印意圖作輔助。目前數學共用 tool_generate，無法回推專卷使用者。先用自願紙本回訪試點，避免蒐集孩子與題目資料。
3. #198 上線並重新收錄後，對五個變更頁與三個英文參照頁各比前後 14 個完整日的非品牌曝光、點擊和 CTR，按查詢與頁面拆分；排除品牌中英文與混版日，標記寒假及科目差異。樣本不足延長觀察。
