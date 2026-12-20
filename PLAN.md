# PLAN.md
<!-- governance-baseline: overridable -->
<!-- baseline_version: 1.0.0 -->

> **最後更新**: 2026-12-20
> **Owner**: Gavin0099
> **Freshness**: Sprint (7d)

---

## Current Phase

- [ ] Phase G0 : AI Governance F-7 完全導入（`codex/governance-f7-adoption`）。完成前其他工作線只做唯讀調查，不開實作 PR。
- [ ] Phase R1 : 發布收斂。六條工作線同步收斂；哪個發布候選先符合所有適用 Gate，就先提交 owner 核准。

## Active Sprint

- [ ] G0：submodule、adopt、F-7、repo 專屬 AGENTS／PLAN／contract、readiness 驗證，開 PR 等 owner 核准（Issue #15）

## Backlog

依 Issue #15 派工統整（2026-12-20）排序：

- P0 B｜PUB-02 公開 Hub 候選（PR #61，CI 綠）：rebase 到含 governance 的 main，CI 重跑。擋點：真機 iPhone Safari、教材授權、正式 origin 與回退。
- P0 A｜W7-INT Family 安全整合（PR #60 → PR #62）：先解 #60 衝突與 CI 失敗、取得第三輪審查結果，再讓 #62 rebase。
- P0 C｜FUNNEL-00C 教材授權：列出教材來源與授權狀態，未授權者從公開候選排除（owner）。
- P1 D｜REL-04 真機驗收：依 Issue #64 在最新正式站驗 PDF、OCR、PWA、LINE 分享（owner 手機）。
- 營運 P0 E｜FUNNEL-05 量測與歸因：先出設計，A／B 合併後再實作。
- P1 F｜FUNNEL-01 SEO 與 Google AI Overview：不阻擋發布，排最後。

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

- PR #62 疊在 PR #60 上；#60 目前有衝突且 CI 失敗，A 線被擋。
- 真機 iPhone Safari 列印與 PDF 只能由 owner 驗收，Chromium 結果不能代替。
- 共用程式若多個 agent 同時修改會互相覆蓋；同一時間只允許一個整合者。
