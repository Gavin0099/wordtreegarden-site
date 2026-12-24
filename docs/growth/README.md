# 字樹花園 Growth 文件

本目錄整理字樹花園的品牌成長策略候選與來源索引。它不授權對外操作。若本目錄經 Site PR 非作者 QA 並由 Owner 授權合併，這份 README 即為品牌 Growth 文件唯一權威入口。Site #24 的 WTG-GROWTH-ENGINE-10H 是本輪 Growth Engine 工作索引。社群實際執行、草稿與發布證據仍由 trainer #551 保管。

## 文件入口

| 文件 | 用途 |
|---|---|
| [GE-00 基線盤點](GE-00-baseline-inventory.md) | 固定 Site／Trainer 基線、部署與未知狀態、重複工作排除、責任與 owner-only 項目 |
| [品牌成長策略](brand-growth-strategy.md) | 候選品牌漏斗、內容支柱對照、事實／歷史觀察／決策／假設及發布 Gate |
| [Growth Agent Skill](../../.agents/skills/wordtreegarden-growth/SKILL.md) | GE-02：可供 Codex／Muse 使用的 Growth Skill、狀態機契約與合成 dry-run 收據 |
| [GA4 唯讀量測與決策報表](ga4-readonly-reporting.md) | GE-03 + GE-R1：Google Analytics MCP／Data API 唯讀評估、D7 口徑統一與週報 CLI 說明 |
| [社群增長實驗機制](social-experiments/README.md) | GE-05：4 組配對 draft-vs-draft 實驗設計、Run Sheet 與離線演練評估器 |
| [實用教育內容工作樣本](content-packets/README.md) | GE-06：國語主方案與英文備選方案（Day 1 Reel → Day 3/4 多圖接力）及交接 manifest |
| [非品牌搜尋需求對照](GE-R2-search-intent-audit.md) | GE-R2（遞補）：兩核心工具頁之品牌／非品牌搜尋意圖核對與 no-action 邊界 |
| [部署與量測只讀對帳](GE-R4-deployment-measurement-reconcile.md) | GE-R4（遞補）：#130–#136 合併／部署／量測現況對帳與可重現來源歸因手順 |

## 權威來源與作業契約

- [Site Issue #24｜WTG-GROWTH-ENGINE-10H](https://github.com/Gavin0099/wordtreegarden-site/issues/24) 是 Site 的品牌策略、漏斗、UTM、實驗與 Growth Skill 工作索引。每輪依 issue 中經 Owner 確認的最新留言與固定 commit 核對，不把舊留言當目前狀態。
- [Trainer Issue #551｜MUSE-SOC](https://github.com/Gavin0099/english-vocab-trainer/issues/551) 是唯一社群執行紀錄，保留 A/B/C、FB/TH、REEL ID、草稿、成品、逐篇核准、發布證據及 D1/D7/D28。私人 repo 需相應權限。
- Trainer 歷史策略固定來源為 [`social-growth-strategy.md` at `e9d44fa5`](https://github.com/Gavin0099/english-vocab-trainer/blob/e9d44fa5b1b806213491bece4d22014ff226a880/docs/growth/social-growth-strategy.md)。私人 repo 需相應權限。若無權限，使用此 SHA 作引用，不複製其私人活動記錄。
- [Trainer Issue #471](https://github.com/Gavin0099/english-vocab-trainer/issues/471) 繼續管理 App、ASO、故事與產品成長。
- [Site Issue #115](https://github.com/Gavin0099/wordtreegarden-site/pull/115) 所交付的 [Design System Skill](../../.agents/skills/wordtreegarden-design-system/SKILL.md) 與 [社群圖卡規範](../../.agents/skills/wordtreegarden-design-system/references/social-cards.md) 是現有視覺依據。圖卡規範不是另一套品牌系統。
- [量測字典](../plans/GROW-MEASURE-dictionary.md) 定義事件、屬性及解讀界線。[前後比較模板](../measurement/before-after-template.md) 定義手機漏斗與 D7 的查詢方法。
- [UTM registry](../../edu-hub/utm-links.json) 是合法來源、媒介、campaign 與 route key 的登記位置。campaign 發布前登記，值只用小寫 ASCII、數字及底線，不放學校、教師、孩子、家庭、課次或教材識別。
- [國字工具與教材來源 repo](https://github.com/Gavin0099/chinese-writing-practice) 管國字工具及其教材來源，不在此建立第二套行銷工具。
- Site #15 與 [#84](https://github.com/Gavin0099/wordtreegarden-site/issues/84) 仍各自管理總發布與可靠性專項。

## 權威遷移順序

目前本目錄內容屬候選，尚未因文件建立而成為生效的品牌規格。只有 Site PR 經非作者 QA、Owner 授權合併至 main 後，Site 規格才在該 merge event 成為 canonical。該 event 必須明確記錄 supersede Trainer 舊策略的時間與來源。Trainer 舊文件隨後由獨立 PR 改為短 pointer，保留固定歷史來源與歷史核准紀錄，不刪除、不搬移私人素材，也不改 #551 的社群操作權責。

遷移期間的唯一策略權威是固定 SHA 的 Trainer 舊策略來源。本目錄是候選稿。Site merge 後唯一策略權威轉為 Site main 的新規格。Trainer 舊檔只作歷史及 pointer 過渡，不再與 Site 並列為現行策略。#551 在兩階段都維持唯一的社群執行與發布證據權威。

### 回退

若 Site PR 尚未合併，撤回候選即可，Trainer 舊策略與 #551 不變。若合併後需回退，Site main 在回切 event 前仍是唯一 canonical。先以獨立 Trainer PR 還原保留原始歷史內容的完整策略，並明確標記 `STANDBY`，不能宣稱其已生效。接著 Owner 授權一個 Site main revert／correction merge event。只有該單一 Site merge event 才切回 Trainer：同一記錄須列出被回復的 Trainer SHA 與生效條件，Site 文件標為已回退的歷史版本。若 Site 回退 merge 未發生，Site 仍是 canonical，Trainer `STANDBY` 不能被當作現行策略。兩 repo 無法原子合併，因此中間狀態標示遷移／回退中，pointer 不可指向不存在或自我循環的文件，且兩側 SHA 與權威時間須可核對。

## 邊界與公開資料

首頁維持凍結，閱讀擴充、PWA 新活動及第二波大型社團推廣維持暫緩。Site／Trainer 與 Issue 的分工以 #24、#551、#471 為準。部署 workflow 已成功，GA4 入帳、自訂維度和實際切換日仍為 UNKNOWN。詳見 GE-00。

公開 repo 僅可放方法、合成樣本及經核准比例，不放真實樣本數、原始 GA4／Meta 事件、兒童個資、私人素材或 OAuth/token。PREPARE / PUBLISH HOLD 持續有效。發布、排程、留言、私訊、廣告、GA4／GSC 寫入、部署或合併均須遵守現有 Owner gate。
