# PLAN.md
<!-- governance-baseline: overridable -->
<!-- baseline_version: 1.0.0 -->

> **最後更新**: 2026-12-21
> **Owner**: Gavin0099
> **Freshness**: Sprint (7d)

---

## Current Phase

- [x] Phase G0 : AI Governance F-7 完全導入（`codex/governance-f7-adoption`）。已完成：PR #68（framework 1.3.0 submodule）、PR #69（Goal-Level Authorization）。
- [ ] Phase R1 : 發布收斂（進行中；正式站 family-beta = main `bd2ec79`，Run 50701741687）。六條工作線同步收斂；哪個發布候選先符合所有適用 Gate，就先提交 owner 核准。

## Active Sprint

- [x] G0：submodule、adopt、F-7、repo 專屬 AGENTS／PLAN／contract、readiness 驗證（PR #68、#69 已合併）
- [ ] L01：Issue／PLAN 進度對帳（2026-12-21，各 Issue 已留對帳留言；本 PR）

## Backlog

依 Issue #15 派工統整（2026-12-20）排序；狀態為 2026-12-21 L01 對帳結果：

- [ ] P0 B｜PUB-02 公開 Hub 候選（PR #61，draft）：目前與 main 衝突（merge-base `596cbd5`），需重新整合最新 main 後 CI 重跑。擋點：真機 iPhone Safari、教材授權、正式 origin 與回退。
- [x] P0 A｜W7-INT Family 安全整合：PR #60、#62 已合併並上線（`bd2ec79`）。剩 W7-GATE 的真人 Google 帳號與 iPhone 私人列印驗收（owner）。
- [ ] P0 C｜FUNNEL-00C 教材授權：PR #70 已上線 `/credits/` 與 `NOTICE`（只做事實署名）；`CAT-300-rights.md` 仍為 PARTIAL，待 owner 裁決。
- [ ] P1 D｜REL-04 真機驗收：依 Issue #64 在最新正式站驗 PDF、OCR、PWA、LINE 分享（owner 手機）。PR #72 修正 WebKit 生字格空白、第一下點擊與 44px，目前只有自動化證據。
- [ ] 營運 P0 E｜FUNNEL-05 量測與歸因：PR #71 已上線事件分派器（不送出資料）、分享 UTM、`/q/` QR。剩傳送端串接，以及同步更新 `/privacy/` 與 CSP（需 owner 核准）；國字練習紙頁尾尚未改用 `/q/w/`。
- [ ] P1 F｜FUNNEL-01 SEO 與 Google AI Overview：PR #73 已上線（結構化資料、FAQ、圖片減重、sitemap lastmod）。剩 GSC 重新提交與索引核對、Bing（owner）。不阻擋發布。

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

- PR #61（公開 Hub）與 main 衝突，B 線需重新整合才能進入發布候選。
- 真機 iPhone Safari 列印與 PDF 只能由 owner 驗收，Chromium 結果不能代替。
- 共用程式若多個 agent 同時修改會互相覆蓋；同一時間只允許一個整合者。
