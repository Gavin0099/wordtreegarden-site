# GA4 唯讀週報

本工具離線讀取合成或私人**彙總** JSON，不需要憑證，不呼叫 API，不接收或輸出使用者明細。私人輸入和私人輸出留在授權的私人位置，勿提交 Git。公開輸出使用 `--public-safe`，不顯示維度自由文字、原始人數或事件量；群組代號由完整維度產生，可連接同組漏斗和 D7，不是匿名化保證。僅顯示 facebook/group、facebook/social 或 other，來源不同不可合計。預設門檻 20，分母、分子及其差任一低於門檻即標 `INSUFFICIENT_SAMPLE`，公開不顯示比例；門檻可提高，仍可能有跨報表差分揭露風險，發布前須人工檢查。

```text
python tools/growth_weekly_report.py --input private.json --format markdown --public-safe
python tools/growth_weekly_report.py --input private.json --format json --public-safe
python -m unittest tests/test_growth_weekly_report.py -v
```

輸出 UTF-8；相同輸入與選項產生相同位元組。兩種格式都列期間、部署、口徑、分子分母規則、狀態和 UNKNOWN。合成範例見 `tests/fixtures/growth_weekly_report_fixtures.json`。`public_minimum` 整數至少 20；`complete_through` 表示資料確認完整且該日結束，不是執行日期。`mixed_version_days` 列出已知混版日。污染的跨日彙總整筆排除，不能自行拆數；測試 campaign `202612_ga4_verify` 排除。缺欄位、零分母、資料不全不視作零。重複相同完整維度、類型、期間和返回條件的列一律拒絕。日期缺失列為 UNKNOWN；非法期間、衝突數值及重複資料拒絕整份輸入。

每列 `dimensions` 必須包含 `campaign`、`session_source`、`session_medium`、`content`、`landing`、`device`。`scope` 固定 `first_touch_session_dimensions`：這些 session 維度均指首次觸及當次 session，`device_scope` 固定 `first_touch`。若工具無法證明，勿填此聲明；標 UNKNOWN。`ordered_funnel_users` 的 `identity` 為 `ga4_reporting_identity`，`sequence` 為 `closed_ordered`，`deduplicated_period` 為 `full_period`；`users` 的 entry、tool、generate 為同一完整期間、完整維度的封閉有序漏斗各階段去重人數。只接受報表期間自首個乾淨日起至結束日的整段，且截至日資料完整。每日或不同裝置去重數不能相加冒充整期人數。`event_totals` 不構成漏斗。

此漏斗固定為既有手機首次訪客探索：`entry` 是 `first_visit`，`tool` 是符合既有工具路徑的 `page_view`，`generate` 是其後 `tool_generate`；須沿用同一使用者區隔、封閉順序與既有探索條件。這不是 #136 的 `tool_start`／`lesson_apply` 多分支報表；新分支須另行探索，不能以此代稱。

`d7_cohort` 的 `identity` 為 `ga4_device_based`；start、end 均為首次日期，`return_condition` 為主要 `page_view` 或另列輔助 `any_event`，`cohort_users` 為 Day 0、`return_users` 為 Day 7 符合條件人數，`coverage_complete` 必須為 true。第 7 個曆日結束且資料完整才計。每個首次日獨立列出；跨日期加總須先證明同口徑、完整覆蓋及同一裝置識別與同母體下首次日期 cohort 互斥，或由來源提供正確整體結果，否則 UNKNOWN。符合條件時分子及分母分別相加，本工具不自動合計。漏斗與 cohort 身分設定不同，不可將其數值直接比較。GA4 時區為 `Asia/Taipei`。2026-12-24 事件報表已看到 `tool_start`、`lesson_apply`、`generate_blocked`、`tool_generate` 入帳；穩定切換時間仍 UNKNOWN。

#136 的 Run #51484954340 建立於 2026-12-24T01:43:22Z，SHA `4d7bc1a3`，Pages 於 2026-12-24T02:06:08Z 回報部署成功。12/24 排除，完整日暫從 12/25 起算；12/23 是前次部署。新事件不可與部署前比較，不重填既有基線。

`feature_baseline_sha` 記 #136 的 `4d7bc1a3`，`serving_deployment_sha` 記實際服務版本；#137 後續 Run [#51501000437](https://github.com/Gavin0099/wordtreegarden-site/actions/runs/51501000437) 對應 `d5e1f32c`，Pages deployment `8811044278` 於 `2026-12-24T03:53:20Z` 成功。這不證明實際流量穩定切換。fixture 的穩定切換與服務區間終點為合成假設，不能當 live 證據。

私人輸入須依 fixture 提供實際核驗的 `ga4_property_timezone`（IANA 名稱）及 `deployment_receipt`：`serving_sha` 須與服務 SHA 完全一致；`baseline_ancestor_verified`、`stable_cutover_verified`、`serving_interval_end_verified` 為 true，`status` 為 success，`run_id`、`pages_deployment_id` 為數字字串，並提供 UTC `pages_success_at`、`stable_cutover_at`、`serving_interval_end`。終點是已核驗的同版本服務區間之排除邊界，不能以未發生的未來時間假設沒有替換。操作人須在外部查證收據、SHA 祖先關係、時區、穩定切換、期間內沒有其他版本及結束邊界；離線程式只檢查結構與時序，不能核實聲明。首次完整日以實際資源時區換算穩定切換：本地午夜切換可從當日算，否則從次日算。整日必須落在收據區間內；成熟 D7 從首次日到第七日結束都須涵蓋，期間任何混版日均排除。未成熟 D7 仍標 IMMATURE。缺少或不符的收據、時區或切換給 `DEPLOYMENT_EVIDENCE_UNKNOWN`；未受覆蓋期間給 `DEPLOYMENT_COVERAGE_UNKNOWN`，舊格式不能推定有效。

同組同首次日的 page_view 與 any_event 兩列 Day 0 人數必須相同，且前者 Day 7 人數不得大於後者；違反時包含 `--public-safe` 在內皆拒絕並回傳 `D7_COHORT_INCONSISTENT`，不輸出人數。

常見狀態代碼：`EVENT_TOTALS_NOT_FUNNEL` 表示事件總量無法證明有序使用者漏斗；`MIXED_VERSION_DAY` 表示彙總期間含混版日；`SOURCE_SCOPE_UNKNOWN` 表示來源或識別口徑不符；`D7_PRIMARY_MISSING` 表示缺主要 page_view cohort；`IMMATURE` 表示第七天未完成；`ZERO_DENOMINATOR` 表示分母為零；`INSUFFICIENT_SAMPLE` 表示樣本不足；`DUPLICATE_RECORD` 表示相同粒度重複，整份拒絕。

## 唯讀取得方式及限制

2026-12-24 協調者已唯讀核對 GA4。現有 repo 沒有 GA adapter，本輪不安裝 SDK、不啟動授權、不進行 GA 寫入。[Google Analytics MCP](https://github.com/googleanalytics/google-analytics-mcp) 使用 `https://www.googleapis.com/auth/analytics.readonly`；不可啟用 `--allow-write`，設定 `ANALYTICS_MCP_ALLOW_WRITE=false`，OAuth/token 不入 Git，也不要求貼出。由獲授權者在私人環境核對可用性。

## 從 GA4 畫面填一份私人輸入

複製 `tests/fixtures/growth_weekly_report_fixtures.json` 到私人位置。`period_start`、`period_end` 是報表期間，`complete_through` 是 GA4 已確認完整的最後日期；`ga4_property_timezone` 填資源設定的 `Asia/Taipei`。部署收據各欄取自 Pages 執行紀錄和實際服務區間的外部查證，不能由 GA4 推定；未知時不可假填已驗證。

在漏斗探索設定封閉有序步驟，填 `ordered_funnel_users` 的 `start`、`end`、`users.entry`、`users.tool`、`users.generate`。`dimensions` 的 `campaign`、`session_source`、`session_medium`、`content`、`landing`、`device` 分別對應活動、工作階段來源、媒介、廣告內容、到達網頁和裝置類別。細分一次只能放一個維度；固定來源、活動、頁面及裝置等組合時，用篩選器逐組查，不可加總每日去重人數。

同類群探索可取得符合定義的每日 `d7_cohort`：填相同六個 `dimensions`、首次日 `start` 和 `end`、`cohort_users`、第七日 `return_users`、`return_condition`；只有完整覆蓋才填 `coverage_complete: true`。`scope`、`device_scope`、`identity`、`sequence`、`deduplicated_period` 僅在畫面與設定能證明相應口徑時依 fixture 填寫。無法取得或證明的欄位維持 UNKNOWN，不能虛填或當零；工具部分必填欄位無法直接接受 UNKNOWN，該組應省略並另記原因。

改版前基線（12/21～12/22）在部署區間之前，不是本工具輸入；使用 `docs/measurement/before-after-template.md`。

[Data API runReport](https://developers.google.com/analytics/devguides/reporting/data/v1/rest/v1beta/properties/runReport) 提供聚合，事件總量不能代替去重序列；[runFunnelReport](https://developers.google.com/analytics/devguides/reporting/data/v1/rest/v1alpha/properties/runFunnelReport) 可查序列，仍須實測完整維度、區隔和資料品質，MCP 對應 `run_report`、`run_funnel_report`。無法回答時使用 [GA4 漏斗探索](https://support.google.com/analytics/answer/9327974) 或 UNKNOWN。[CohortSpec](https://developers.google.com/analytics/devguides/reporting/data/v1/rest/v1beta/CohortSpec) 的 firstSessionDate 和 cohortActiveUsers/cohortTotalUsers 比值本身不能證明 Day 7 `page_view` 返回，須以 [同類群探索](https://support.google.com/analytics/answer/9670133) 等方法確認。[API schema](https://developers.google.com/analytics/devguides/reporting/data/v1/api-schema) 的 `sessionManualAdContent` 來自 `utm_content`；其他維度可用性及首次觸及 session 綁定必須實證。
