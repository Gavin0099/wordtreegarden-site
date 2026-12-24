# GE-00｜Growth Engine 基線盤點

日期：2026-12-24。這份盤點對應 [Site #24](https://github.com/Gavin0099/wordtreegarden-site/issues/24) 的 WTG-GROWTH-ENGINE-10H Wave 1。私人素材與實際人數不納入本文件。

## 固定基線與部署狀態

| 範圍 | 基線 | 可確認狀態 | 不可推論 |
|---|---|---|---|
| Site | main `e07f9057478e7865499b37ff1a595d299b5c362e` | 已合併 #138，固定 AFG 版本見下列紀錄 | `main` 的 HEAD 無法單獨證明正式站版本 |
| 前次正式部署 | `workflow_dispatch` [Run #51484954340](https://github.com/Gavin0099/wordtreegarden-site/actions/runs/51484954340)，建立於 `2026-12-24T01:43:22Z`，`headSha` 為 `4d7bc1a30242a873676f43993469562e07e5f3a0` | `conclusion: success`，build 與 deploy 均成功。`github-pages` 於 `2026-12-24T02:06:08Z` 回報部署成功。 [環境部署紀錄](https://api.github.com/repos/Gavin0099/wordtreegarden-site/deployments/8809233531/statuses) | 實際穩定 cutover 仍待確認；後續正式版本為 `d5e1f32c` |
| Site 前一產品基線 | `4d7bc1a30242a873676f43993469562e07e5f3a0` | #129–#136 已合併，前次 deployment head SHA 與此一致 | merge、部署成功與 GA4 收件是不同狀態 |
| Trainer | main `5f3c6354ec0301f969e0dc82627e60f9b8282622` | 由提供的 cutoff 與本機 `origin/main` 固定 | 與 site main 分屬不同 repo。trainer GitHub REST 本次無法讀取 |
| Trainer 策略來源 | `english-vocab-trainer/docs/growth/social-growth-strategy.md`，固定來源 SHA `e9d44fa5b1b806213491bece4d22014ff226a880`，最後編輯 2026-12-16 16:42:59+08 | 作為歷史決策與策略起點 | Site 候選尚未因此成為 canonical。trainer 舊檔目前也未遷成 pointer |
| #138 | pinned AFG `9d708a577c4100fa2092e06e5d1fd2a75e7141bd` | 本輪治理參照版本 | 不代表產品驗收或部署狀態 |

2026-12-21 已登記 `target`、`tool`、`source`、`outcome`、`method`、`route`、`from`；登記前事件不回填。`band`、`via`、`reason` 未登記。2026-12-24 事件報表已看到 `tool_start`、`lesson_apply`、`generate_blocked`、`tool_generate` 入帳。GA4 自 2026-12-21 起才有資料。部署已成功，實際 cutover 尚待核對。新事件只從實際部署後第一個完整資料日分析，不回補部署前或混合版本日。

[PLAN](../../PLAN.md) 的開工快照曾把 #129–#136 全列在 CANDIDATE。以本次固定 main 與 deployment receipt 對帳後，八項均已 MERGED。不能把舊快照當目前待合併狀態。#129 的文件候選仍未採用，與其 PR 已合併分開記錄。

## 已合併交付與可重用資產

| 項目 | 既有基線／權威位置 | 本輪處理界線 |
|---|---|---|
| #129 | 閱讀題第六輪候選文件，未採用，不影響線上題目 | 不登記成 live question，不重做 |
| #130 | sitemap／noindex、事件隱私驗證與前後比較模板 | 72/72 sitemap 與 15 個 noindex 檢查已交付。不重做 SEO 或 sitemap |
| #131 | 切換孩子時拒絕舊「傳到電腦」確認卡。接受連結後記為上次。忽略未來日期紀錄 | 沿用已合併交付。不據此宣稱偶發失敗根因已確定 |
| #132 | 國字練習紙聲調避開格線、PDF 驗收包與真機清單 | Owner 真機驗收仍未完成 |
| #133 | 工具頁延後載入未使用的閱讀與情境短文資料，離線閱讀保留 | 沿用已交付，不另做同樣修正 |
| #134 | 標題和說明補「生字簿」「學習單」及可選課本版本 | 不重做搜尋詞與文案 |
| #135 | 帶入教材中斷不再靜默失敗。載入中換孩子會重新開啟選課區 | PR #135 固定 commit `47ad4f26` 記錄 `tests/lesson_transfer_race.py` 48/48 與 17/17 針對性情境。不據此宣稱偶發失敗根因已確定 |
| #136 | `tool_start(via)`、`lesson_apply(outcome)`、`generate_blocked(reason)`，沿用 `tool_generate` | 390px 12 個情境與 4 個 mutation。沿用字典和模板，不另造漏斗或追蹤事件 |
| #115 PR | `.agents/skills/wordtreegarden-design-system/SKILL.md` 與 `references/social-cards.md` | Site 既有品牌／圖卡規範。不建立第二套品牌 Skill |

Site 目前五個 Skill 是 `wordtreegarden-context-exam`、`wordtreegarden-design-system`、`wordtreegarden-english-content`、`wordtreegarden-reading-art`、`wordtreegarden-reading-content`。本輪不新建第六個成長 Skill。後續已授權 slice 先評估擴充既有能力。

可重用的針對性測試包括 `tests/funnel_steps.py`、`tests/measure_release_report.py`、`tests/grow_e01_measure.py`、`tests/pdf_acceptance_pack.py`、`tests/lesson_handoff_link.py`、`tests/lesson_transfer_race.py`。依修改範圍選用，這些測試不代替 GA4 入帳、真機 PDF／LINE／iPhone 或教材權利驗收。

## GitHub 開啟中的 Draft PR

以下為 2026-12-24 當時查核紀錄；#137 後已合併。狀態只作去重與依賴提示，不等於核准、合併或部署。

| PR | Draft 主題 | 此文件的界線 |
|---|---|---|
| [#137](https://github.com/Gavin0099/wordtreegarden-site/pull/137) | 載入後即選出題方式時保留草稿與傳到電腦 | 產品修正，非 Growth Engine 工作 |
| [#96](https://github.com/Gavin0099/wordtreegarden-site/pull/96) | The Red Hat 共用繪本試產 | 權利未知，維持不公開 |
| [#75](https://github.com/Gavin0099/wordtreegarden-site/pull/75) | PLAN #60–#73 進度對帳 | 不借用較舊 PLAN 狀態 |
| [#61](https://github.com/Gavin0099/wordtreegarden-site/pull/61) | PUB-02 pinned public Hub candidate | 獨立發布工作，需既有 Gate |
| [#9](https://github.com/Gavin0099/wordtreegarden-site/pull/9) | DESIGN-300X redesign / Mission 4 | 不納入本輪品牌成長改版 |
| [#5](https://github.com/Gavin0099/wordtreegarden-site/pull/5) | R11P-3 國語 Supabase Google 登入預覽 | 不納入本輪 |
| [#4](https://github.com/Gavin0099/wordtreegarden-site/pull/4) | R11P-1 出版社選課查字出卷 | 不納入本輪，教材權利仍受 Gate 管理 |

其他需保留的工作項目包括 PLAN 中 #84、英文 trainer #612，以及 #471 與 #551 既有工作。依據各自 issue 與權責追蹤，不把它們改寫成新的 Growth Engine 派工。

## Growth Engine 工作基礎

- 入口索引是 [Growth 文件目錄](README.md)。策略候選為 [品牌成長策略](brand-growth-strategy.md)。
- 量測沿用 [GA4 事件字典與探索設定](../plans/GROW-MEASURE-dictionary.md)、[前後比較模板](../measurement/before-after-template.md) 與 [UTM registry](../../edu-hub/utm-links.json)。
- 視覺沿用 [設計系統 Skill](../../.agents/skills/wordtreegarden-design-system/SKILL.md) 及 [社群圖卡規範](../../.agents/skills/wordtreegarden-design-system/references/social-cards.md)。
- 網站量測由 [`measure.js`](../../edu-hub/site/measure.js) 實作。base main `e07f9057` 的 registry 未列入 `reel01`、`reel02` 與 `202701_xiaoyi_brand`；本候選 registry 保留 `reel02`，並列出歷史 `reel01` 與家長社團 campaign `202701_xiaoyi_brand`，三者實際 URL 均為 `UNKNOWN`。`reel01` 未指定 campaign 或參數；家長社團僅作歷史 campaign，未推測來源、媒介與落地頁。[#24 R3](https://github.com/Gavin0099/wordtreegarden-site/issues/24#issuecomment-8000520193) 記載家長社團 campaign；#551 交接回報 `reel02` 已發布。
- **2026-12-24 查看公開貼文。** `reel02` 直達國字練習紙，但使用 `utm_medium=organic_social` 與 `utm_campaign=wtg_parent_pilot01`。網站只接受已核准的媒介，以及 `YYYYMM_` 開頭的活動代碼，所以送到 GA4 時這兩項會被移除，只剩 `utm_source=facebook` 與 `utm_content=reel02`。英文貼文連到首頁，沒有帶任何代碼，無法歸因。registry 只收符合規則的網址，因此兩者的 `actual_url` 維持 `UNKNOWN`，不補登不合規的值。

## Ownership 邊界

| 歸屬 | 主責 | 交接邊界 |
|---|---|---|
| Site #24 | 國語、英文、閱讀與 iOS 導流共用的品牌規格、網站 SEO／漏斗、UTM、實驗契約與 Growth Skill | 發布及網站可靠性各由 Site #15、#84 管理 |
| Trainer #551 | 唯一社群執行紀錄，保留 A/B/C、FB/TH、REEL-03、REEL-03A、REEL-03B、REEL-05、REEL-05A、REEL-05B、REEL-07 及各項草稿、成品、逐篇核准、實際發布證據、回覆與 D1/D7/D28 | 既有 ID、發文與素材權責留在 #551，沿用既有 Reel 與 Remotion 原工程 |
| Trainer #471 | App、ASO、故事、產品成長與外部推廣准入 | Site 連到對應產品入口 |
| `chinese-writing-practice` | 國字工具與教材來源 | 素材公開需符合既有教材權利 Gate |
| Muse | 依 #551 準備文案、素材、Reel 與逐篇發布資料 | 對外操作依個別 Owner 核准執行並回填 #551 |
| Codex | Site 文件與工程候選、量測契約、可審查證據 | 引用 Muse 與 #551 的既有交付及版本。提案、工程驗證與發布授權各自留存 |

## Owner-only 與未知清單

- GA4 未登記 `band`、`via`、`reason`。
- 實際 cutover 與可用分析起日：部署 job 成功不代表完成切換。需確認第一個完整資料日。
- Site 真機 PDF、LINE 及 iPhone 驗收尚待 owner。英文 Facebook 實際貼文完整 URL 尚未確認。
- The Red Hat 與其他教材公開權利尚未確認。
- 每一篇社群文案、圖卡、留言、排程及外部操作均需各自取得 Owner 明確核准。
- #551 Reel 最終 MP4、commit 與音訊 QA 若無固定來源收據，視為 UNKNOWN。不得重拍或推定已通過。

## 本輪停做清單與安全界線

- 不建新 #136 漏斗、不重做 #134 SEO、不開第二個追蹤 backend，不重寫已有正確 UTM 白名單。
- 首頁凍結。閱讀擴充、PWA 新活動及第二波大型社團推廣暫緩。既有社團運作不因本輪改動。
- 不新建 #115 或 V3 Reel，不改歷史 UTM，不把 trainer 私人素材搬入 site。
- 不提交真實使用者數、原始事件、兒童姓名、答案、生字、照片、家庭 ID、課次、URL query 或 OAuth/token。
- 不做發布、排程、留言、私訊、廣告、GA4／GSC 寫入、合併或部署。PREPARE / PUBLISH HOLD 持續有效。
