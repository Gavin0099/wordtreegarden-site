# LIVE-06｜真實營運回饋與決策收據

本輪第一份決策收據，截至 **2026-12-24（Asia/Taipei）**。依已有的 GA4 與公開貼文唯讀查核，以及 [LIVE-02](LIVE-02-utm-attribution-closure.md) 的離線重現。歷史觀測支持修正連結流程，前瞻實驗維持 **INSUFFICIENT／WAIT_DATE**。 [#551 實際歸因查核](https://github.com/Gavin0099/english-vocab-trainer/issues/551#issuecomment-8022185780)

## 可核實觀測

- 國語 REEL-02 已於 2026-12-23 發布。確切時間、完整 URL 及 permalink 為 `UNKNOWN`。國字練習紙舊連結使用 `utm_medium=organic_social`、`utm_campaign=wtg_parent_pilot01` 及 `utm_content=reel02`。正式 `measure.js` 濾除不合規的媒介和活動，只留 `utm_source=facebook`、`utm_content=reel02`。12/23–24 GA4 報表沒有 `reel02` 列，點擊與 sessions 仍為 `UNKNOWN`，安排 12/26 初檢。
- 英文已發布貼文導向首頁、沒有 UTM，因此活動歸因 UNKNOWN。歷史貼文是否修改連結須逐篇另獲 Owner 決定，過去點擊不能補回。
- 小一社團歷史來源約四分之三先到首頁，依 #551 查核屬方向性觀測，不是首頁優於直達工具的因果證明。Owner 另提供多數人尚未使用工具的方向；本引用未獨立證實該比例或分母。
- 可用的觸及、觀看、完播、分享、收藏、連結點擊、sessions、`tool_generate`、`reading_complete`、成本及各自分母均 **UNKNOWN**。不公開原始人數、成效計數或個資；未取得的數據不填零。

## 決策

- **CHANGE｜連結規範：** 後續每篇使用 `tools/utm_registry.py build` 產生，並以 `audit-url` 稽核；禁止沿用 `organic_social`、`wtg_parent_pilot01` 或含連字號的 content code。依 [LIVE-02](LIVE-02-utm-attribution-closure.md) 保留歷史與新候選的區別，不回填歸因。
- **KEEP｜選題與節奏：** 保留期末國語生字／注音複習，以及週三／週日 20:30 逐篇核准節奏。歷史活動多先到首頁，國語候選延續同一類複習需求並直達練習紙，供下一輪查歸因。低基期和目前資料缺口不足以支持提高頻率。 [LIVE-05 審閱清單](LIVE-05-owner-approval-pack.md)
- **INSUFFICIENT／WAIT_DATE｜效果：** 歷史歸因缺漏、配對未發布且觀察窗未成熟，不能判定轉換、因果或勝出。每千觸及有效使用僅在相同可歸因窗口及可信分母成立時才計算；樣本不足仍維持 INCONCLUSIVE。

## 到期與下一次讀取

| 日期／條件 | 工作 | 狀態 |
|---|---|---|
| 2026-12-26 | 以實際舊 URL／日期重查 REEL-02 可觀測資料；缺值繼續 UNKNOWN | 待查 |
| 2026-12-30 | REEL-02 D7 目標；先核對確切發布時間已滿七天，再讀成熟窗及完整資料 | WAIT_DATE |
| 2026-12-31 | 產品 12/25–12/31 七個完整日觀察窗結束；待資料完整後讀取 | WAIT_DATE |
| 2027-01-01 | 12/25 first-touch cohort 的第七個曆日。等該日結束且 GA4 資料完整後，才讀公開 `page_view` 回訪 | WAIT_DATE |
| 每篇實際發布時間 +1 日 | D1 查實際連結、落地與可見歸因 | WAIT_PUBLISH |
| 每篇實際發布時間 +7 日 | D7 核對可比窗口、有效使用及分母 | WAIT_PUBLISH |
| 每篇實際發布時間 +28 日 | D28 回顧有效使用、觸及及製作成本 | WAIT_PUBLISH |

各新貼文由 #551 收據的實際發布日期、時間與時區起算。REEL-02 初檢按可核實的落地及日期查 Session source、Session medium、Session campaign、Session manual ad content 與 Landing page，優先找 `facebook` 與 `reel02`，保留歷史缺欄。產品觀察以 12/25–31 完整日為窗，排除 12/24 混版日及測試流量，讀數時核對實際服務版本和資料完整度。查詢來源、截至時間、可比窗口、指標與分母留在授權的私人紀錄。 [GA4 唯讀週報規則](../ga4-readonly-reporting.md)
