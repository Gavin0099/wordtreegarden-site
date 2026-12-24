# 成長工作狀態契約

## 權責與實際工作

[Site #24](https://github.com/Gavin0099/wordtreegarden-site/issues/24) 是品牌策略、漏斗、實驗及 Skill 的工作索引；[Trainer #551](https://github.com/Gavin0099/english-vocab-trainer/issues/551) 是社群執行、逐篇核准、實際發布證據和 D1／D7／D28 的紀錄權威；[Trainer #471](https://github.com/Gavin0099/english-vocab-trainer/issues/471) 管 App、ASO、故事與產品成長。依 [Growth 入口](../../../../docs/growth/README.md)核對策略遷移狀態；候選文件不自動成為現行權威。私人 repo 無權限時保留 UNKNOWN，不複製私人紀錄。

流程為 `research → brief → review → prepare → approve → external_publish_ready → receipt → D1 → D7 → D28 → decision`。研究須確認真實家長需求、目前產品能力與素材權利；簡報與審查保留來源、假設及未知。PREPARE / PUBLISH HOLD 持續適用。Owner 對特定項目、版本與動作的明確核准，以及適用操作的獨立權限，各自核對；逐篇發布、排程、留言或回覆不能由草稿、模擬狀態或其他動作的批准推定。所有外部動作遵循現有對應 gate。

`receipt` 要有可核實的實際發布時間與證據識別，預定時間不算發布證據。D1、D7、D28 分別從實際發布時間起經過至少 1、7、28 天；decision 不早於 28 天，並考量量測來源是否可用、觀察完整和比較口徑。缺資料、量測拒絕、報表延遲或未成熟不能當成零；經確認的零才是零。無法比較或資料不足須標 UNKNOWN／INCONCLUSIVE，不宣稱因果或學習成效。真實紀錄留在適用的私人權限邊界。

## 離線模擬的精確範圍

`tools/growth_skill_runner.py` 是記憶體中的合成狀態機，並非平台整合、持久化記錄、真實授權驗證或發布。呼叫端必須在其信任邊界外先驗證 authority；runner 只檢查 `verified: true` 和 item、revision、action 是否相符，不能自行驗證真偽。三種動作 `approve`、`external_publish_ready`、`receipt` 各需匹配的 authority；模擬 receipt 額外檢查帶時區、非未來的 `published_at` 及格式有效的 `evidence_id`，不驗證證據實際存在。

輸入採封閉 schema，拒絕額外欄位和不合型別的值，不回顯遭拒內容；這不是通用提示注入或個資偵測器。研究僅接受三個皆為 true 的布林欄位。量測值型別不是整數或浮點數（包括布林值）回 `UNTRUSTED_OR_PII`；通過輸入及成熟度檢查後，缺值、非有限、負值或超過 10^18 回 `MEASUREMENT_MISSING`，零有效。成熟度不足回 `NOT_MATURE`，其餘步驟必須按順序。

`stop` 暫停推進，`resume` 解除暫停，兩者不改變完成歷程。未停止時 `skip` 是無狀態變更的 no-op，不會跳過必要步驟；停止中 `skip` 回 blocked `STOPPED`。已完成步驟無額外輸入的重播回 `ALREADY_COMPLETED`；帶非空 payload、authority 或 now 的重播回 `REPLAY_INPUT_REJECTED`，但輸入驗證先於控制與重播。狀態只存在該次程序記憶體中，重啟不會恢復；真實作業須從 #551 及可驗證的外部證據確認狀態，避免重複動作。
