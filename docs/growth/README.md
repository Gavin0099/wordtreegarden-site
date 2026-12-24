# 字樹花園 Growth 文件

本目錄是字樹花園品牌成長策略的權威入口。[Site PR #139](https://github.com/Gavin0099/wordtreegarden-site/pull/139) 已於 2026-12-24 合併；Site main 自該 merge event 起為現行策略來源。Site #24 的 R6 留言是本輪唯一工程工時索引；社群實際執行、草稿與發布證據仍由 Trainer #551 保管。本目錄本身不授權對外操作。

## 文件入口

| 文件 | 用途 |
|---|---|
| [GE-00 基線盤點](GE-00-baseline-inventory.md) | 固定 Site／Trainer 基線、部署與未知狀態、重複工作排除、責任與 owner-only 項目 |
| [品牌成長策略](brand-growth-strategy.md) | 品牌漏斗、內容支柱對照、事實／歷史觀察／決策／假設及發布 Gate；舊「候選」措辭依下方合併紀錄解讀 |
| [營運作業目錄](live-ops/) | 既有量測、歸因、交接及發布 Gate 作業文件 |
| [CYCLE-06 跨 repo 收斂](live-ops/CYCLE-06-cross-repo-convergence.md) | 權威遷移、工作分工與案例隔離 |
| [Growth Agent Skill](../../.agents/skills/wordtreegarden-growth/SKILL.md) | GE-02：可供 Codex／Muse 使用的 Growth Skill、狀態機契約與合成 dry-run 收據 |
| [GA4 唯讀量測與決策報表](ga4-readonly-reporting.md) | GE-03 + GE-R1：Google Analytics MCP／Data API 唯讀評估、D7 口徑統一與週報 CLI 說明 |
| [社群增長實驗機制](social-experiments/README.md) | GE-05：4 組配對 draft-vs-draft 實驗設計、Run Sheet 與離線演練評估器 |
| [實用教育內容工作樣本](content-packets/README.md) | GE-06：國語主方案與英文備選方案（Day 1 Reel → Day 3/4 多圖接力）及交接 manifest |
| [非品牌搜尋需求對照](GE-R2-search-intent-audit.md) | GE-R2（遞補）：兩核心工具頁之品牌／非品牌搜尋意圖核對與 no-action 邊界 |
| [部署與量測只讀對帳](GE-R4-deployment-measurement-reconcile.md) | GE-R4（遞補）：#130–#136 合併／部署／量測現況對帳與可重現來源歸因手順 |

## 權威來源與作業契約

- [Site Issue #24｜WTG-GROWTH-ENGINE-10H](https://github.com/Gavin0099/wordtreegarden-site/issues/24) 是品牌策略與工程方法的工作索引；[R6 留言](https://github.com/Gavin0099/wordtreegarden-site/issues/24#issuecomment-8024527772) 是本輪唯一工時索引。每輪依最新授權與固定 commit 核對。
- [Trainer Issue #551｜MUSE-SOC](https://github.com/Gavin0099/english-vocab-trainer/issues/551) 是唯一社群執行紀錄，保留 A/B/C、FB/TH、REEL ID、草稿、成品、逐篇核准、發布證據及 D1/D7/D28。私人 repo 需相應權限。
- Trainer 歷史策略固定來源為 [`social-growth-strategy.md` at `e9d44fa5`](https://github.com/Gavin0099/english-vocab-trainer/blob/e9d44fa5b1b806213491bece4d22014ff226a880/docs/growth/social-growth-strategy.md)。私人 repo 需相應權限。若無權限，使用此 SHA 作引用，不複製其私人活動記錄。
- [Trainer Issue #471](https://github.com/Gavin0099/english-vocab-trainer/issues/471) 繼續管理 App、ASO、故事與產品成長。
- [Site Issue #115](https://github.com/Gavin0099/wordtreegarden-site/pull/115) 所交付的 [Design System Skill](../../.agents/skills/wordtreegarden-design-system/SKILL.md) 與 [社群圖卡規範](../../.agents/skills/wordtreegarden-design-system/references/social-cards.md) 是現有視覺依據。圖卡規範不是另一套品牌系統。
- [量測字典](../plans/GROW-MEASURE-dictionary.md) 定義事件、屬性及解讀界線。[前後比較模板](../measurement/before-after-template.md) 定義手機漏斗與 D7 的查詢方法。
- [UTM registry](../../edu-hub/utm-links.json) 是合法來源、媒介、campaign 與 route key 的登記位置。campaign 發布前登記，值只用小寫 ASCII、數字及底線，不放學校、教師、孩子、家庭、課次或教材識別。
- [國字工具與教材來源 repo](https://github.com/Gavin0099/chinese-writing-practice) 管國字工具及其教材來源，不在此建立第二套行銷工具。
- Site #15 與 [#84](https://github.com/Gavin0099/wordtreegarden-site/issues/84) 仍各自管理總發布與可靠性專項。

## 權威遷移順序

[PR #139](https://github.com/Gavin0099/wordtreegarden-site/pull/139) 已於 2026-12-24 合併；核對時 Site main 為 `27783b84ca34fbfc34f6aea7e2703086cff23914`。該 merge event 使 Site main 的策略取代 Trainer 舊策略成為 canonical。策略文件保留合併前的「候選」文字，權威狀態以此合併紀錄為準。

Trainer 舊檔已於 2026-12-24 15:20:04（UTC+8）透過 [Trainer PR #616](https://github.com/Gavin0099/english-vocab-trainer/pull/616) 合併至 `main`（`9b8490bb`），在舊策略檔首加上指向官網 canonical 的說明並保留原文；遷移前完整歷史策略固定保留於快照 `5fe47292e60a1bcc50e2c71b9d9fde8732809b17`（不取代上列較早的 `e9d44fa5` 參考）。#551 繼續是唯一社群執行與發布證據台帳；詳見 [CYCLE-06](live-ops/CYCLE-06-cross-repo-convergence.md)。

### 回退

若 Site PR 尚未合併，撤回候選即可，Trainer 舊策略與 #551 不變。若合併後需回退，Site main 在回切 event 前仍是唯一 canonical。先以獨立 Trainer PR 還原保留原始歷史內容的完整策略，並明確標記 `STANDBY`，不能宣稱其已生效。接著 Owner 授權一個 Site main revert／correction merge event。只有該單一 Site merge event 才切回 Trainer：同一記錄須列出被回復的 Trainer SHA 與生效條件，Site 文件標為已回退的歷史版本。若 Site 回退 merge 未發生，Site 仍是 canonical，Trainer `STANDBY` 不能被當作現行策略。兩 repo 無法原子合併，因此中間狀態標示遷移／回退中，pointer 不可指向不存在或自我循環的文件，且兩側 SHA 與權威時間須可核對。

## 邊界與公開資料

首頁維持凍結，閱讀擴充、PWA 新活動及第二波大型社團推廣維持暫緩。Site／Trainer 與 Issue 的分工以 #24、#551、#471 為準。正式站為 `d5e1f32c`；GA4 已看到三個新事件，實際穩定切換仍待確認。詳見 GE-00。

公開 repo 僅可放方法、合成樣本及經核准比例，不放真實樣本數、原始 GA4／Meta 事件、兒童個資、私人素材或 OAuth/token。PREPARE / PUBLISH HOLD 持續有效。發布、排程、留言、私訊、廣告、GA4／GSC 寫入、部署或合併均須遵守現有 Owner gate。
