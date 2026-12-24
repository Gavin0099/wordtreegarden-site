# LIVE-01：GA4 Explore 唯讀匯出接力

狀態：**真實 live BLOCKED / WAIT_OWNER**。本機 `GOOGLE_APPLICATION_CREDENTIALS=False` 已查；合成測試不是實際報表或營運 PASS。不要求 token，勿將憑證、實際人數或私人匯出提交 Git。此工具不連線、不修改 GA4。請有權限的操作人員以唯讀方式匯出 Explore CSV，將私人檔保存在 repo 外；需要提供的最小項目是查詢設定、維度口徑證據、完整日、部署收據及 UI 三個獨立核對數值。

## 來源和界線

本工具接受 Explore 匯出中每組三列的 Step / Active users 長表，也接受明確且無損整理的表。CSV 支援 UTF-8 BOM 和標題之前的 `#` 前言；JSON 指同一份匯出經人工保存為 JSON 陣列，不宣稱 Google 原生匯出 JSON。欄位映射及步驟名稱必須逐一寫在私人 metadata；不得合併日數或加總多個去重人數。數值欄限 `Active users`，若來源本地化，必須由操作人員核實並保留原始匯出和證據後無損更名；例：已核實原列 `步驟,活躍使用者` / `1. entry,200`，只將表頭改為 `Step,Active users`，保留數值和列原樣。事件名稱或事件計數表頭會被拒絕，不能把 Event count 映射為使用者。缺欄或空值標為 UNKNOWN，不產生該組比例。

GA4 Explore 常見的一次單一 breakdown 維度，其他維度須用固定篩選分組；可在 `fixed_dimensions` 放已核實值，且 `fixed_dimensions_verified: true`、`query.filters.fixed_dimensions` 必須完全一致，同一維度不能同時映射欄位。只有設定及證據確實支持 first-touch 時才可填以下口徑；單靠欄名、空白或標題無法證明。若原始畫面不能提供所需的 first-touch session dimensions、first-touch device、全期去重及 closed ordered 序列，保留 UNKNOWN，勿自行賦予證據。`runReport` / event totals 不是 closed ordered funnel，不能轉成 first-touch D7；本轉接器不接收這些作為 funnel，也不推算 cohort。可用的資料仍須核對適用期間與部署覆蓋，否則輸出 UNKNOWN。Google [Explore](https://support.google.com/analytics/answer/7579450?hl=en-EN)、[funnel](https://support.google.com/analytics/answer/9327974?hl=en-NE)、[cohort](https://support.google.com/analytics/answer/9670133?hl=en) 和 [Data API](https://developers.google.com/analytics/devguides/reporting/data/v1/basics) 說明各自的限制；MCP 的 funnel 為獨立 v1alpha 能力，並非一般 runReport。

SHA256 指紋材料為 `query`、`columns`、`steps`、`fixed_dimensions`、`fixed_dimensions_verified`、`scope`、`device_scope`、`sequence`、`deduplicated_period`、`cohort_definition`、`ga4_property_timezone` 所組成的物件，以 UTF-8、排序鍵、無空白的 JSON 序列化；`query` 應包含 property、period_start、period_end、filters、report_identity、report_type 及其他實際查詢設定。CSV 前言若有 `# Start date: YYYYMMDD` / `# End date: YYYYMMDD` 會與設定對帳。`expected_sha256` 可比對預先保存的指紋；指紋只證明設定文字一致，不證明 GA4 真實性或匯出檔內容。私人留存原檔 hash、匯出時間及 UI 證據。測試 campaign `202612_ga4_verify` 必須於查詢排除，工具另行排除該 campaign 的列。

範例 metadata（數值、收據皆為合成示意，切勿視為真實部署證據）：

```json
{
  "query": {"property":"synthetic", "period_start":"2026-12-25", "period_end":"2026-12-31", "filters":{"exclude_campaign":"202612_ga4_verify"}, "report_identity":"ga4_reporting_identity", "report_type":"explore_closed_ordered_funnel", "timezone":"Asia/Taipei", "funnel_definition":{"entry_event":"first_visit", "tool_event":"page_view", "tool_page_path_regex":"^/tools/(chinese-worksheet|chinese-exam|english-dictation|english-spelling|english-flashcards|english-story-exam)/$", "generate_event":"tool_generate"}},
  "columns":{"campaign":"Campaign", "session_source":"Source", "session_medium":"Medium", "content":"Content", "landing":"Landing", "device":"Device", "step":"Step", "active_users":"Active users"},
  "steps":{"entry":"1. entry", "tool":"2. tool", "generate":"3. generate"},
  "scope":"first_touch_session_dimensions", "device_scope":"first_touch", "sequence":"closed_ordered", "deduplicated_period":"full_period",
  "complete_through":"2026-12-31", "ga4_property_timezone":"Asia/Taipei", "feature_baseline_sha":"4d7bc1a3", "serving_deployment_sha":"aaaaaaaa",
  "deployment_receipt":{"serving_sha":"aaaaaaaa", "baseline_ancestor_verified":true, "status":"success", "run_id":"1", "pages_deployment_id":"2", "pages_success_at":"2026-12-24T03:53:20Z", "stable_cutover_at":"2026-12-24T04:00:00Z", "stable_cutover_verified":true, "serving_interval_end":"2027-01-09T00:00:00Z", "serving_interval_end_verified":true}
}
```

在 Explore 漏斗設定依序核實第一步事件 `first_visit`、第二步事件 `page_view` 加上範例中的頁面路徑 regex、第三步事件 `tool_generate`，再將實際設定填入 `query.funnel_definition`。缺少此固定定義或任何一步不符時保留 UNKNOWN；此聲明本身不是 UI 來源證據。`public_minimum` 可在 metadata 設定高於預設 20 的門檻，會原樣交由引擎驗證及執行。

例如先從 UI 獨立記錄同一組三個值 `{"entry":200,"tool":100,"generate":50}` 為私人 `ui.json`；僅單組可交叉核對，避免誤把多組加總。三值與匯出不一致時只回傳各欄 MATCH/MISMATCH、非零退出，不輸出報表，也不覆寫輸出檔。匯出、metadata 和 UI 值應保存在私人路徑：

```text
python -B tools/ga4_export_adapter.py --input PRIVATE.csv --metadata PRIVATE-meta.json --format csv --cross-check PRIVATE-ui.json --output PRIVATE-engine.json
python -B tools/ga4_export_adapter.py --input PRIVATE.csv --metadata PRIVATE-meta.json --format csv --cross-check PRIVATE-ui.json --public-safe
```

私人結果可直接交給引擎：`python -B tools/growth_weekly_report.py --input PRIVATE-engine.json --format markdown --public-safe`。`--public-safe` 僅顯示引擎核准的比例、狀態與核對狀態；維持既有 20 的樣本門檻，勿跨報表差分揭露人數。不得把 stdout 的私人結果或輸入重導到公開 repo。核對 UI 時確認維度、身份、日期、完整度、去重、部署收據及 timezone 符合；工具只驗證操作人員填寫的結構，無法獨立查證收據或語意。

## D7 同類群

僅匯入操作人員核實過的 Explore cohort 表，每組一列，保留六維度、ISO 格式首次取得日期欄及 `Day 0 active users`、`Day 7 active users` 整數欄，分別映射為 `acquisition_date`、`cohort_users`、`return_users`。日期必須與 cohort 日一致。`query.report_type` 設 `explore_cohort`、`report_identity` 設 `ga4_device_based`；`period_start` 與 `period_end` 均為取得日，另給實際擷取範圍 `extract_start` / `extract_end`，前言日期會與擷取範圍對帳。metadata 的 `cohort_definition` 須記 `acquisition: first_touch`、`granularity: daily`、`calculation: standard`、`identity: ga4_device_based`、`return_condition: page_view`（或另列 `any_event`）以及經核實的 `coverage_complete: true`。這些值是操作人員聲明而非自動認證。擷取範圍未達第七天時，即使另稱完整也不可成熟；Day 7 空白可保留 IMMATURE，成熟但缺值則 UNKNOWN。D7 的 `--cross-check` 比對兩個欄位，不代替 funnel 的三值對照。

12/21–22 僅兩天，不是七天基線；12/24 混版排除；12/25–31 才是完整日觀察窗，待資料齊全後讀取。12/25 cohort 的 D7 要到 2027/01/01 結束且資料齊全才成熟。

## Owner-only 待處理

- 在 GA4 設定或確認事件範圍自訂維度 `band`、`via`、`reason`，對應同名事件參數。
- 在 Search Console 確認並重新提交 `sitemap.xml`；上述操作需 Owner 進行，本工具不代為寫入。
