# CYCLE-06｜跨 repo 權威與營運入口

2026-12-24，[PR #139](https://github.com/Gavin0099/wordtreegarden-site/pull/139) 合併至 `wordtreegarden-site` `main`，合併提交為 `27783b84ca34fbfc34f6aea7e2703086cff23914`。從該次合併起，[Growth 入口 `docs/growth/README.md`](../README.md)與[品牌策略 `docs/growth/brand-growth-strategy.md`](../brand-growth-strategy.md)共同構成唯一的品牌成長策略權威（canonical）。策略檔中合併前的「候選」措辭依此合併紀錄解讀。

`english-vocab-trainer` `main` 在 `5fe47292e60a1bcc50e2c71b9d9fde8732809b17` 的 [`docs/growth/social-growth-strategy.md`](https://github.com/Gavin0099/english-vocab-trainer/blob/5fe47292e60a1bcc50e2c71b9d9fde8732809b17/docs/growth/social-growth-strategy.md) 仍是 2026-12-16 已審閱的完整舊策略，尚未改為 pointer。歷史和私人資料保留原處。讀取此快照需要 Trainer repo 權限。`e9d44fa5` 是較早的歷史參考。

後續在取得 Trainer 檔案 ownership 後，另建獨立最小 pointer PR；審查與合併遵守 Owner gate。建議指向文字如下，並保留固定歷史來源、原有歷史核准與私人資料：

> 現行品牌成長策略自 Site PR #139 合併後以 [Site Growth 入口](https://github.com/Gavin0099/wordtreegarden-site/blob/main/docs/growth/README.md)及[品牌策略](https://github.com/Gavin0099/wordtreegarden-site/blob/main/docs/growth/brand-growth-strategy.md)為準。原策略全文保留於 [Trainer 歷史版本 `5fe47292`](https://github.com/Gavin0099/english-vocab-trainer/blob/5fe47292e60a1bcc50e2c71b9d9fde8732809b17/docs/growth/social-growth-strategy.md)。[Trainer #551](https://github.com/Gavin0099/english-vocab-trainer/issues/551) 是唯一私人社群執行台帳。[Trainer #471](https://github.com/Gavin0099/english-vocab-trainer/issues/471) 管理 App、ASO、故事及產品成長。

這是待提議內容，並非已提交或合併的 Trainer 變更。回退順序以[權威入口的回退段落](../README.md#回退)為準。

## 工作分工

| 入口 | 職責與界線 |
|---|---|
| [Site #24 R6](https://github.com/Gavin0099/wordtreegarden-site/issues/24#issuecomment-8024527772) | 本輪唯一 10h 工程工時索引；Site 負責品牌策略及工程方法，不接管私人社群執行台帳。 |
| [Trainer #551](https://github.com/Gavin0099/english-vocab-trainer/issues/551) | 唯一私人社群執行台帳，保管草稿、素材、權利、逐篇核准、實際發布收據及成熟觀察；不另計一套 R6 工時。 |
| [Trainer #471](https://github.com/Gavin0099/english-vocab-trainer/issues/471) | App、ASO、故事及產品成長；不取代 #551 的社群台帳。 |
| [chinese-writing-practice](https://github.com/Gavin0099/chinese-writing-practice) | 國字工具及教材來源的專案責任；不在此另造行銷工具。 |

## 三個案例各自對帳

| 案例 | 管道與落地 | UTM／素材 | 收據與 Gate |
|---|---|---|---|
| GEG-01 | 教師社團；品牌首頁 `/` | `facebook/group/202701_geg_paper/home`；四張圖的最終版與權利資料留在 #551 私有範圍。舊 `202701_geg_teacher` 不使用。 | registry 是 draft，`actual_url=UNKNOWN`；候選網址保留參數不等於 GA4 入帳或發布。權利、當前社規、版本與 Owner 逐篇核准仍需核對；12/25–12/31 大型社團推廣 HOLD。 |
| FB-004 | 粉專；國字練習紙工具頁 | `facebook/social/202701_fb004_candidate`，兩臂 `fb004_body`、`fb004_comment`；三張圖，主文與首留言位置比較。見 [LIVE-02](LIVE-02-utm-attribution-closure.md) 與 [LIVE-05](LIVE-05-owner-approval-pack.md)。 | 候選連結的離線檢查不證明 GA4 入帳或發布；各臂、首留言及任何排程各自核准，實際收據由 #551 保存。 |
| REEL-02 | 2026-12-23 已發布的國語 Reel；國字練習紙工具頁 | 歷史 `facebook/organic_social/wtg_parent_pilot01/reel02`；舊 medium 和 campaign 被量測過濾，只保留 source 與 content。 | 實際完整 URL、確切發布時間及 permalink 為 `UNKNOWN`。歷史點擊和歸因不能補回。D7 須確認已滿七天及資料完整。見 [LIVE-06](LIVE-06-real-feedback-decision.md)。 |

GEG-01 候選網址沿用 [UTM registry](../../../edu-hub/utm-links.json) 的 `geg01/home` 登記。[GEG-01 候選連結](https://wordtreegarden.com/?utm_source=facebook&utm_medium=group&utm_campaign=202701_geg_paper&utm_content=home)

英文已發貼文無 UTM，活動歸因亦為 UNKNOWN。三案例的素材、工時、核准、收據、UTM 和效果不得交叉挪用；缺資料不填零，也不追溯補造歸因。實際發布後才以真實收據時間建立各自 D1／D7／D28。

## 下一步

- **Codex：** 依 #24 R6 繼續已授權工程；取得 Trainer ownership 後準備獨立最小 pointer PR，保留歷史並依 Owner gate 審查合併。引用既有證據，不重做素材或工具。
- **Muse／Owner：** 在 #551 核對 GEG 的最終版本、權利與社規，並於允許時段針對具體版本和動作逐篇決定；實際發布後才記錄唯一收據。FB-004 另行審閱，兩案不互相授權。

公開文件只保留非敏感索引與方法；私人素材、原始量測、家庭資料及憑證留在適用的私人範圍。本文件不授權發布、排程、部署、GA4／GSC 寫入或合併。
