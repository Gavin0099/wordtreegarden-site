# PLAN.md
<!-- governance-baseline: overridable -->
<!-- baseline_version: 1.0.0 -->

> **最後更新**: 2026-12-22
> **Owner**: Gavin0099
> **Freshness**: Sprint (7d)

---

## Current Phase

- Phase G0：2026-12-20 曾以 AI Governance F-7 導入作為其他工作線的前置條件；此處不推定其最終驗證狀態。
- [ ] Phase R1：持續發布收斂；候選項目須符合適用 Gate 並取得 owner 核准，才能合併或部署。

## Active Sprint

### RELEASED

- `family-beta` HEAD `89455ca`，Run #50786944534 PASS；A01 正式站 Smoke PASS（0 pageerror）。
- PR #80：GA4 opt-out 跨分頁與讀取 fail-closed；PR #81：READ-TW02 閱讀 Roadmap 與自動品質檢查；PR #82：Facebook 粉絲團與英文學習入口。
- PR #83：首批 3 篇新閱讀文章，上線後全站 24 篇；PR #79：300 字國小英文基礎教材庫，36 包及主題／年段篩選。

### CANDIDATE / WAIT_OWNER

以下均尚未合併或部署，須分別取得 owner 核准：

- PR #85（PERF-03）：解除首屏 `<head>` 中 `family-bootstrap.js` 的同步阻塞。
- PR #86（READ-TW06-A）：閱讀擴至 30 篇，24/24 盲解 PASS。
- PR #89（READ-TW06-B）：閱讀擴至 36 篇，24/24 盲解 PASS。
- PR #87（READ-TW07）：圖書館九大主題組合篩選及舊 21 篇主題映射，獨立複審 PASS。
- PR #88（EN-TW07）：12 主題、60 句原創國小英文基礎句型資料與規格，獨立複審 PASS。
- 跨 repo `english-vocab-trainer` PR #605：PWA #560 M1（1,210 單元測試）、M4-1 未知欄位保留修補及 M2／M4 規格，獨立複審 PASS。

## Backlog

以下為 PENDING，並非已完成：

- 真機驗收：owner 在 iPhone Safari 確認列印與 PDF；Chromium 不代替真機。
- Issue #84 網站效能：PR #85 合併部署後，重跑正式站 TTFB／LCP 前後量化比對（PERF-05），並評估 Cloudflare（PERF-04）。
- 中文閱讀：補齊新增文章專屬插畫（READ-TW03-B）、建立持續批次指紋保護（READ-TW06-Q），推進 36 → 42 → 48 → 60 篇。
- 國小英文：將 60 句接入家長可操作介面與列印（EN-TW07-C1/C2）；英文情境短文考卷依主題字包生成，不誤稱出版社課本。
- 英文 PWA（#560）：M2 外部環境確認與隔離 Preview、M4-3 句子重組移植、M4-2 自然拼讀移植；不加遊戲。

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

- 2026-12-20 的 Issue #15 派工曾涵蓋 PUB-02、W7-INT、教材授權、真機驗收、量測與 SEO；當時 #62 疊在 #60 上，#60 有衝突及 CI 失敗。這是歷史狀態，不能推定目前仍被擋或已解除。
- 真機 iPhone Safari 列印與 PDF 只能由 owner 驗收，Chromium 結果不能代替。
- 共用程式若多個 agent 同時修改會互相覆蓋；同一時間只允許一個整合者。
