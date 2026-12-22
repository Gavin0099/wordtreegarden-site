# PLAN.md
<!-- governance-baseline: overridable -->
<!-- baseline_version: 1.0.0 -->

> **最後更新**: 2026-12-23
> **Owner**: Gavin0099
> **Freshness**: Sprint (7d)

---

## Current Phase

- Phase G0：2026-12-20 曾以 AI Governance F-7 導入作為其他工作線的前置條件；此處不推定其最終驗證狀態。
- [ ] Phase R1：持續發布收斂；候選項目須符合適用 Gate 並取得 owner 核准，才能合併或部署。

## Active Sprint

### RELEASED（2026-12-22，正式站）

- `main` `07f5b613`，部署 Run #51112408180 成功；正式站 211 個 html／js／css 檔案與該次建置一致。
- 閱讀 60 篇：PR #83、#86、#89、#92、#95、#99、#101；主題篩選 PR #87。
- 閱讀進度家庭同步涵蓋全部文章：PR #93、#100、#102（SYNC-05／06）。
- 國小英文：基礎字庫 PR #79、句型 PR #88／#91、情境短文考卷 PR #94／#98。
- 科學圖解：PR #97。效能：PR #85（PERF-03）。
- 列印時隱藏安裝提示：PR #103。登入較慢時不再永久誤報失敗：PR #104。
- GA4 opt-out 與讀取 fail-closed：PR #80；2026-12-23 在正式站確認預設送出一筆 `page_view` 且不含非白名單參數，opt-out 與 DNT 下完全不載入；GA4 後台是否收到仍由 owner 查看。
- `english-vocab-trainer`：PR #605、#606、#608、#609 已合併（句子重組狀態機、介面與今日學習入口）。

### CANDIDATE（尚未合併）

- 中文閱讀插畫 PR #105 → #108 → #109，依序疊加，覆蓋由 21/60 到 39/60；待 owner 看圖核准。
- 英文情境短文插畫 PR #107（六篇全部）；待 owner 看圖核准。
- 閱讀題修訂候選 PR #106：24 題，不看文章兩輪都答對由 22/24 降為 12/24。正式題目未改；採用前必須讓新舊版本的進度分開保存。
- The Red Hat 繪本共享 PR #96：只有內部預覽；使用權利未確認，不公開。
- 官網直接發布 PR #61：落後 `main`，需重新固定來源 commit、重建清冊與雜湊並重跑 CI。

### WAIT_OWNER

- 插畫核准（PR #105、#107、#108、#109）。
- iPhone／LINE 真機驗收：[清單](docs/acceptance/iphone-line-checklist.md)。
- The Red Hat 使用權利、公開 Hub 的教材授權。
- `english-vocab-trainer` M4-3-D2：HOLD（owner，2026-10-09），句子重組不寫入學習紀錄。

## Backlog

以下為 PENDING，並非已完成：

- Issue #84 網站效能：圖書館版面位移修正（PERF-08）在 PR #111，尚未合併；國語考卷選課區載入時仍有位移。PERF-04 Cloudflare 尚未決定，不提前關閉 #84。
- 中文閱讀：其餘 21 篇專屬插畫。文章數維持 60 篇，不再擴充。
- 閱讀題：正式採用修訂題前的版本化進度保存，以及兩輪盲測仍都答對的 12 題。
- 英文 PWA（#560）：M4-2 自然拼讀移植、M2-B1-R Firebase 外部環境確認與隔離 Preview、實體裝置驗收；不加遊戲。

## Release Gates

| Gate | 公開 Hub | Family 正式版 | 大規模推廣 |
|---|---|---|---|
| 教材授權或排除未授權教材 | 必須 | 必須 | 必須 |
| 核心功能與真機 PDF 驗收 | 必須 | 必須 | 必須 |
| 最終 CI、部署與回退驗證 | 必須 | 必須 | 必須 |
| Wave 7 安全收斂 | 獨立隔離成立可不等 | 必須 | 涉及家庭功能時必須 |
| 最低量測與流量歸因 | 可並行 | 可並行 | 必須 |
| SEO／AI Overview 曝光 | 不阻擋 | 不阻擋 | 持續觀察 |

## Decision Log

- 2026-12-20：先完成 AI Governance F-7 導入，再推進發布工作線（owner）。
- 2026-12-20：登出時不清除孩子身分的本機錯題本（owner，PR #60）。
- 2026-12-20：不再以大型 Wave 逐輪加功能；不重做已完成功能，只修最新版實際缺陷。

## Known Risks

- 2026-12-23：閱讀進度以文章 slug 為唯一位置。若直接替換題目，儲存或清除新版作答會覆寫或刪除孩子的舊紀錄（`tests/read_q_version_compat.test.mjs`，PR #106）。
- 2026-12-20 的 Issue #15 派工曾涵蓋 PUB-02、W7-INT、教材授權、真機驗收、量測與 SEO；當時 #62 疊在 #60 上，#60 有衝突及 CI 失敗。這是歷史狀態，不能推定目前仍被擋或已解除。
- 真機 iPhone Safari 列印與 PDF 只能由 owner 驗收，Chromium 結果不能代替。
- 共用程式若多個 agent 同時修改會互相覆蓋；同一時間只允許一個整合者。
