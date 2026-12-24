# CYCLE-01 / CYCLE-05｜GA4 對帳與 GEG-01 量測

截至 2026-12-24（Asia/Taipei），**CYCLE-01 BLOCKED / WAIT_OWNER**。本機檢查結果為 `GOOGLE_APPLICATION_CREDENTIALS=False`，真實週報仍待授權的私人匯出。CYCLE-05 成效證據為 **INSUFFICIENT**。GEG-01 未發布，維持 **WAIT_PUBLISH**，L2／L3 尚未成立。GEG-01 與 FB-004 各自保留核准、素材、UTM 和量測收據。

## 唯一 Owner 請求

請有 GA4 唯讀權限的 Owner，以私人管道提供 **2026-12-21–23 Asia/Taipei 已完整日**的 Explore CSV、查詢設定及同報表同窗的三個 UI 核對值：sessions、`tool_start` 事件數、`tool_generate` 事件數，後兩者各自標明事件口徑並分列。請附報表身份、篩選、完整度、時區與排除 `202612_ga4_verify` 的證據；私人保存原檔 hash、擷取時間與設定。若取不到某項，標 UNKNOWN，勿填零。無須提供 token、憑證、個資或原始人數到公開 repo。

12/21–23 在 #136 `4d7bc1a3` 部署前，僅供營運對帳或歷史方向，不能視為新版本合格漏斗。12/24 才觀察到新事件入帳，先前事件可用性與口徑若無證據為 UNKNOWN，不以零或 `page_view` 代替。工具要求部署後完整日和實際服務區間證據；此窗不符合覆蓋，會得到 `DEPLOYMENT_EVIDENCE_UNKNOWN` 或 `DEPLOYMENT_COVERAGE_UNKNOWN`，不能產生合格漏斗結論。12/24 混版日排除，12/25–31 產品完整日窗尚未結束。原規則及部署條件見 [GA4 唯讀週報](../ga4-readonly-reporting.md)。

## 私人重播與證據界線

遵照 [LIVE-01 匯出和 metadata 指引](LIVE-01-ga4-live-intake.md)：合法 funnel 匯出須為同組、同期間的 Explore Step / Active users，且有閉合有序 `first_visit` → 工具頁 `page_view` → `tool_generate`、first-touch session dimensions／device、全期去重、實際查詢篩選與部署覆蓋證據。metadata 須記真實查詢、欄位與步驟映射、完整日、時區及可核驗部署收據；無證據不可聲明已核實。缺 ordered、first-touch、cohort 或 coverage 證據一律 UNKNOWN；不能以事件總量或合成資料替代。必要結構無法合法填寫時，不執行該組並記錄原因。

以下在 repo 根目錄執行，路徑均指 repo 外的授權私人檔；僅在來源及 metadata 合法可用時執行，核實部署後完整窗可重用。`--cross-check` 是可選項，僅有額外同組 funnel UI 證據時加入 `--cross-check C:/private/funnel-ui.json`；它僅接受單組 funnel 的 `entry`、`tool`、`generate` Active users，cohort 則是 `cohort_users`、`return_users`。上述三個營運值必須另在私人環境按同報表同窗同口徑核對，不能改名塞入此選項。跨組加總去重人數不可假設成立。

```powershell
python -B tools/ga4_export_adapter.py --input C:/private/explore.csv --metadata C:/private/meta.json --format csv --output C:/private/engine-NEW.json
if ($LASTEXITCODE -eq 0) { python -B tools/growth_weekly_report.py --input C:/private/engine-NEW.json --format markdown --public-safe }
```

每次使用未存在的新輸出檔名，adapter 以 exclusive create 禁止覆寫；若 adapter 失敗，不執行週報，避免讀到舊輸出。

私人留存映射、核對及缺值原因；公開結果僅在人工檢查差分揭露後使用 `--public-safe`，不公開原始人數。缺 band／via／reason 的設定與證據維持待 Owner 處理，不由本工作寫 GA4。

## 歷史回饋與到期條件

[LIVE-06 既有觀察](LIVE-06-real-feedback-decision.md)記錄 REEL-02 於 2026-12-23 發布，確切時間及 permalink 為 `UNKNOWN`。舊 UTM 在 `measure.js` 僅保留 `facebook` 與 `reel02`，不可回補活動歸因。D7 目標日為 **2026-12-30**，須等到實際發布的同一時刻且資料齊全才算成熟。英文貼文無 UTM，過去的點擊無法回補活動歸因。2027/01/01 後可用 12/21–22 與 12/28–29 的同星期完整日作方向參考，七日基線仍缺。只比較口徑一致的指標，部署前的新事件可用性仍待核實。既有 `CHANGE` 決策是後續連結採 registry `build` 與 `audit-url`。成效仍為 `INSUFFICIENT`。

## GEG-01 發布後查詢清單

GEG-01 使用 `facebook/group/202701_geg_paper/home`，registry 的 `geg01/home` 為 draft、實際貼文 URL UNKNOWN；不是 FB-004。實際發布後才由私人唯一台帳記錄真實 permalink、含時區發布時間、實際 URL、核准與收據，並以該時間動態計算 +1、+7、+28 天，資料齊全才執行各期查詢；未發布不預填日期。

| 期別 | 到期條件 | 狀態 |
|---|---|---|
| D1 | 實際發布時間 +1 天、資料齊 | WAIT_PUBLISH |
| D7 | 實際發布時間 +7 天、資料齊 | WAIT_PUBLISH |
| D28 | 實際發布時間 +28 天、資料齊 | WAIT_PUBLISH |

每期重新核對：

1. 以實際發布時間至本期到期時間為目標區間，記下 GA4 時區、實際查詢起訖、資料完整度及部署覆蓋，並排除測試流量。若介面僅支援按日查詢，記下首尾日與目標時段的差異，僅在完整且同口徑時比較。缺項標 `UNKNOWN`。
2. 同期查 Session campaign=`202701_geg_paper`、Session source=`facebook`、Session medium=`group`、Session manual ad content=`home`、Landing page=`/` 的 sessions；在同一 campaign session 區隔查實際 `tool_start`、`tool_generate`、`print_request`、`reading_complete`，分列可得事件與口徑。若介面不能支持該篩選或區隔則標 UNKNOWN；僅來源證明相同母體與連續使用者和分母時才呈現轉換率。
3. 私下記錄可取得的教師質性回饋及其來源；GA4 user 不能識別為教師，`print_request` 不能證明實體出紙。
4. D1 檢查連結、落地及歸因；D7 看有效使用與可比性；D28 綜合使用及回饋。資料缺失為 UNKNOWN，樣本不足為 INCONCLUSIVE，不提前結案 L3。

相關狀態與成熟規則沿用 [LIVE-06](LIVE-06-real-feedback-decision.md) 及 [GA4 唯讀週報](../ga4-readonly-reporting.md)。
