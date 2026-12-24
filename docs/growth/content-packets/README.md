# 社群教育內容交接候選

本目錄是 #24 GE-06 的草稿交接，不是發布素材或發布授權。社群執行、貼文 ID、素材、逐篇核准及成效紀錄仍由 [trainer #551](https://github.com/Gavin0099/english-vocab-trainer/issues/551) 與 Muse 持有；本地 packet ID 不是貼文 ID。依 [#551 收據](https://github.com/Gavin0099/english-vocab-trainer/issues/551#issuecomment-7990468556)，03A 從已發布國語 Remotion 工程抽模板、03B 以英文反向驗證，05A 為英文、05B 為閱讀；REEL-07 仍依原紀錄。沿用原 ownership，不重拍國語 V3，不另排同一支英文影片。既有原工程、最終影片、音訊及授權目前未在此交接中驗證：UNKNOWN。由 Muse 核對實際版本與權利後使用，不得把本稿當現成影片。

Day 1 Reel 引出一個可執行的小步驟；Day 3/4 多圖以清單或方法提供獨立價值，每張可單獨理解，不原樣重貼影片。依 [既有社群圖卡規範](../../../.agents/skills/wordtreegarden-design-system/references/social-cards.md) 製作，先查真實素材與權利；本目錄不含成品、私人素材或真實數據。

**PREPARE / PUBLISH HOLD** 逐篇流程：

1. Muse 對照 #551 核對原始素材、權利與版本，備妥該篇圖卡、文案、連結版位、首則留言及回覆草稿，記下 QA 和待確認項。
2. Owner 逐篇核准指定版本和對外動作。發文、排程、首則留言、置頂與逐則回覆各依對應核准。只要內容、素材或版位改動，將有變更的部分退回審閱。
3. Muse 依核准範圍執行並在 #551 紀錄實際發布時間、貼文 ID 和完整 UTM。D1／D7／D28 到期後，依既有權限讀取量測。草稿連結只作離線驗證。

- [國語複習清單主方案](packet-01-zh-exam-review.md)
- [英文每日複習備選方案](packet-02-en-daily-review.md)
- [交接 manifest](packet-manifest.json)

**發文連結一律由 `tools/utm_registry.py build` 產生。** #551 舊格式 `utm_medium=organic_social`、`utm_campaign=wtg_parent_pilot01` 會被網站濾掉，不要再使用。內容代碼只能用小寫英文、數字與底線，`b-en-20261223` 這類連字號也會被濾掉。

離線核對：`python -m unittest tests/test_content_packets.py -v`。候選 URL 由 `python tools/utm_registry.py build --dry-run --path <路徑> --source facebook --medium social --campaign <活動> --content <內容>` 生成；由執行者在發布前重新確認 registry 與目標頁。測試不代替教育、權利、視覺、真機或 Owner 審查。
