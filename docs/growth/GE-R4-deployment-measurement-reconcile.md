# GE-R4｜部署與量測對帳

2026-12-24，依 [Issue #24 遞補池規格](https://github.com/Gavin0099/wordtreegarden-site/issues/24#issuecomment-8017275612) 與 [GE-00 基線](GE-00-baseline-inventory.md) 對帳。#130～#136 已隨 #136 上線，後續 #137 也有 Pages 成功收據。正式 GA4 入帳與真機驗收仍為 **`UNKNOWN / WAIT_OWNER`**。

## 已知部署歷史

- #130～#136 的合併基線為 `4d7bc1a30242a873676f43993469562e07e5f3a0`。同 SHA 的 push Governance Drift 成功。 [合併 commit](https://github.com/Gavin0099/wordtreegarden-site/commit/4d7bc1a30242a873676f43993469562e07e5f3a0) · [Governance Drift #51484923514](https://github.com/Gavin0099/wordtreegarden-site/actions/runs/51484923514)
- 正式 `workflow_dispatch` Run #51484954340 建立於 `2026-12-24T01:43:22Z`，`headSha` 為 `4d7bc1a3`，`conclusion: success`，build 與 deploy 均成功。Pages deployment `8809233531` 於 `2026-12-24T02:06:08Z` 回報 `success`，於 `2026-12-24T03:53:22Z` 轉為 `inactive`。 [Actions Run](https://github.com/Gavin0099/wordtreegarden-site/actions/runs/51484954340) · [Pages 狀態](https://api.github.com/repos/Gavin0099/wordtreegarden-site/deployments/8809233531/statuses)
- `main` 隨 #138 AFG F-7 前進到 `e07f9057478e7865499b37ff1a595d299b5c362e`，本機 `main` 仍在此版本。此次 GitHub 唯讀查核顯示遠端 `main` 已前進到 #137 的 `d5e1f32c439f944d464bf82ef71aad6d8afb8af3`。同 SHA 的 `workflow_dispatch` Run #51501000437 於 `2026-12-24T03:30:43Z` 建立並成功，Pages deployment `8811044278` 於 `2026-12-24T03:53:20Z` 回報 `success`。兩部署之間 `exam.js` 有變更。實際流量的穩定切換時間與混版範圍仍為 `UNKNOWN`。 [PR #138](https://github.com/Gavin0099/wordtreegarden-site/pull/138) · [PR #137](https://github.com/Gavin0099/wordtreegarden-site/pull/137) · [後續 Actions Run](https://github.com/Gavin0099/wordtreegarden-site/actions/runs/51501000437) · [後續 Pages 狀態](https://api.github.com/repos/Gavin0099/wordtreegarden-site/deployments/8811044278/statuses)

## #130～#136 交付對帳

| 已合併項目 | 既有交付與工程證據 | 仍待核對 |
|---|---|---|
| [#130](https://github.com/Gavin0099/wordtreegarden-site/pull/130) | sitemap 72/72、15 個 `noindex`，交付事件隱私驗證與前後比較模板。 | Google 索引及 GA4 實際入帳分開查證。 |
| [#131](https://github.com/Gavin0099/wordtreegarden-site/pull/131) | 換孩子後拒絕舊的跨裝置確認卡，接受後記為上次課次，忽略未來紀錄。既有邊界測試 13/13。 | 跨裝置真機情境 `WAIT_OWNER`。 |
| [#132](https://github.com/Gavin0099/wordtreegarden-site/pull/132) | 修正注音聲調碰格線，交付 PDF 驗收包。既有自動驗收 10 份 PDF。 | iPhone／LINE、PDF 和紙本 `WAIT_OWNER`。 |
| [#133](https://github.com/Gavin0099/wordtreegarden-site/pull/133) | 情境短文按需載入，工具頁延後載入用不到的閱讀資料。既有測試涵蓋離線閱讀，部署 Run 的按需載入檢查成功。 | 實際使用表現未量測。 |
| [#134](https://github.com/Gavin0099/wordtreegarden-site/pull/134) | 非品牌詞、課本版本、頁面說明與 FAQ 已交付，詳見 [GE-R2](GE-R2-search-intent-audit.md)。 | 查詢曝光、到達頁與索引 `UNKNOWN`。 |
| [#135](https://github.com/Gavin0099/wordtreegarden-site/pull/135) | 中斷帶入有提示，載入途中換孩子重新開啟選課。既有測試矩陣 48/48、針對性情境 17/17。 | 早期偶發失敗的根因仍 `UNKNOWN`。 |
| [#136](https://github.com/Gavin0099/wordtreegarden-site/pull/136) | 新增 `tool_start(via)`、`lesson_apply(outcome)`、`generate_blocked(reason)`，沿用 `tool_generate`。既有 390px 測試 12/12、4 個故意破壞的變體均被測試偵測。 | 正式 GA4 入帳及自訂維度 `UNKNOWN / WAIT_OWNER`。 |

工程測試引用既有收據，本輪查讀 Actions 與部署狀態。 [既有驗證紀錄](../../memory/04_review_log.md)

## 可重現的離線歸因手順

本次未取得有權限的實際報表。從 repo 根目錄執行以下合成重播，兩個命令均在本機離線執行。 [UTM CLI](../../tools/utm_registry.py) · [週報 CLI](../../tools/growth_weekly_report.py) · [合成 fixture](../../tests/fixtures/growth_weekly_report_fixtures.json)

```powershell
python -B tools/utm_registry.py validate --dry-run
python -B tools/growth_weekly_report.py --input tests/fixtures/growth_weekly_report_fixtures.json --format markdown --public-safe
```

本次重播確認 registry 回傳 `status: ok` 與排除 campaign `202612_ga4_verify`。合成週報的 `facebook/group` 群組 `G001` 依序輸出 `tool_per_entry` 50%、`generate_per_tool` 50%、`generate_per_entry` 25%，以及 D7 `page_view` 30%。

1. 用 `validate --dry-run` 核對 [UTM registry](../../edu-hub/utm-links.json)，取得排除 campaign。以既有發布收據的完整 URL 核對 UTM 與 landing 路徑，不開啟追蹤連結。草稿或 `actual_url: UNKNOWN` 保留未知。`facebook/group` 和 `facebook/social` 分開對照。
2. 從已授權報表取得彙總，在私人工作表記 `campaign`、`session_source`、`session_medium`、`content`、`landing`、`device`，另記資料期間、`complete_through`、部署 SHA／時間、時區與報表身分。landing 比對採路徑，URL 查詢參數與私人報表留在授權位置。記錄可以對上、無收據和篩選口徑不符的列。
3. 若資料符合 adapter 的固定部署與來源契約，把彙總依合成 fixture 的欄位結構存至私人 JSON，以 `python -B tools/growth_weekly_report.py --input "<私人彙總 JSON 路徑>" --format markdown --public-safe` 重播。依 [GA4 唯讀週報規格](ga4-readonly-reporting.md) 對照同一 `first_touch_session_dimensions` 來源、同一報表身分、封閉順序及全期去重。一般 session 數、首次使用者來源和 `event_totals` 各自保留原口徑。D7 僅在 Day 7 完整且資料齊全時計算同一首次觸及 cohort 的 `page_view` 回訪，`any_event` 另列。缺資料、延遲、零分母及混版填 `UNKNOWN`，真實樣本數留私人位置。
4. adapter 固定接受 `4d7bc1a3` 與 `2026-12-24T02:06:08Z`，並排除 12/24。新版使用自身部署 SHA 及時間記錄。#137 也在 12/24 上線，所以 12/25 僅是暫定觀察起點，無法證明存在只跑 `4d7bc1a3` 的完整日。跨版時由獲授權者在私人唯讀報表保存版本與口徑，待確認 GA4 資源時區和穩定首個完整日後再設定 7／28 日區間。口徑不一致或切換證據不足時維持 `UNKNOWN`。 [前後比較模板](../measurement/before-after-template.md)

此手順只使用離線 CLI 和既有唯讀彙總。網站、GA4 設定與追蹤事件不變更，亦不發送測試流量。

## 待 Owner 確認

1. GA4 事件實際入帳及事件範圍自訂維度 `band`、`via`、`outcome`、`reason` 登錄和可用性：UNKNOWN。依 [事件字典](../plans/GROW-MEASURE-dictionary.md) 及前後比較模板以有權限的唯讀結果查核；登錄或其他 GA4 寫入需另行核准。
2. iPhone、LINE 內建瀏覽器外開、PDF／紙本為 `WAIT_OWNER`，結果 `UNKNOWN`。現有清單標示版本 `0008df0f`，可沿用第 4、14、17、17a、18 項手順，在實際驗收時記錄版本與 iOS／LINE 環境。桌機、CI 和合成資料僅提供工程證據。 [iPhone／LINE 真機驗收清單](../acceptance/iphone-line-checklist.md)
