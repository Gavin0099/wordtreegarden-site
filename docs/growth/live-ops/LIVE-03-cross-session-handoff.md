# LIVE-03 跨 Session 工作接力

[Growth Skill](../../../.agents/skills/wordtreegarden-growth/SKILL.md) 定義研究、內容準備與執行流程。 `tools/growth_handoff.py` 把 [runner](../../../tools/growth_skill_runner.py) 的已完成步驟、版本和證據代號存到私人 JSON，讓新 Session 從同一工作項接續。[Trainer #551](https://github.com/Gavin0099/english-vocab-trainer/issues/551) 管逐篇核准、社群執行、實際收據及成效。 `growth_skill_runner.py` 與 `growth_handoff.py` 絕不偽造 Owner 核准。runner 的 `--dry-run` 僅用於合成演練。

## Session A 保存進度

將 `$state` 設為授權的私人狀態檔路徑、`$artifact` 設為確切版本的素材檔路徑。以下工作項與證據代號為合成示例，實跑時使用 #551 已核對的工作項和代號。

```powershell
python tools/growth_handoff.py init --state "$state" --item-id wtg-item01 --artifact "$artifact"
python tools/growth_handoff.py advance --state "$state" --action research --evidence-ref research01
python tools/growth_handoff.py advance --state "$state" --action brief --evidence-ref brief01
python tools/growth_handoff.py inspect --state "$state"
```

`init` 計算素材 SHA-256，並以 `APPROVAL_REQUIRED` 起始。執行 `research` 前，先依 Skill 核對家長需求、產品能力與素材權利。 `--evidence-ref` 指向已核對的 #551 私人紀錄。代號採 ASCII 英數、底線與連字號，避免輸入自由文字、原始 URL、個資或憑證。素材內容只用於計算雜湊。JSON 存有素材路徑，請在授權邊界內交接。

| #551 欄位 | Handoff 對應 |
| --- | --- |
| `item_id` | 同一工作項代號。 |
| `revision_sha256` | 初始化素材的 SHA-256。 |
| `action` | 最近完成的 runner 步驟。 `completed` 依序列出完整進度。 |
| `source_evidence` | 各步驟的安全證據代號。收據步驟使用已核對的 `evidence_id`。 |
| `updated_at` | 狀態更新的 UTC 時間。實際發布時間另記於 `published_at`。 |
| `owner_authorization` | `APPROVAL_REQUIRED`、已登記且須回查原始證據的 `VERIFIED_FOR_REVISION`，或版本失配後的 `REVOKED`。 |
| `next_ready` | 此刻可接續的步驟。若有阻擋，查看 `stop_reason` 和 `pending_step`。 |

## Session B 恢復與核對

交付同一私人 JSON 的位置和 #551 工作項代號。讓新 Session 執行 `inspect --state <path>`，自行比對原素材、讀取 `prior_steps_do_not_repeat` 並判斷下一步。 `--artifact <file>` 可額外核對一份素材。 `inspect` 僅讀取。若 `advance` 偵測素材內容變動，工具會保存撤銷狀態並回報 `REVISION_MISMATCH`。即使把原始檔案放回，這份接力仍保留撤銷狀態與既有收據。若需追蹤修訂版，先在 #551 對帳原工作項與既有收據，再建立新接力記錄。

核准、平台操作權限與已發布收據須分別回查 #551 和對應平台。獲授權的既有流程可以透過 `from tools.growth_handoff import main` 呼叫 `main(argv, verify_authority=verify)`。可信回呼 `verify(item_id, revision_sha256, action, evidence_ref)` 應從獨立查核結果提供 runner 的 `verified`、`item`、`revision`、`action`，條件不足時傳回 `None`。 `external_publish_ready` 與 `receipt` 另會以 `evidence_ref=None` 回查同版 `approve`。一般 CLI 沒有可自填的核准參數。實際發布、排程、留言及回覆走既有 Owner Gate。

`--publish-receipt` 接受 JSON 字串，內容為 `evidence_id` 和含時區的實際 `published_at`。兩欄須與可信回呼獨立查核的收據完全相同。已登記收據時，工具會拒絕再次準備發布或寫入另一張收據，並回報 `RECEIPT_ALREADY_EXISTS`。本機防重以同一狀態檔為範圍，接力時應先回查 #551 既有收據。

從收據的實際發布時間起，滿 1、7、28 天才分別執行 `D1`、`D7`、`D28`。以 `--value` 傳入已確認的彙總量測值，並用 `--evidence-ref` 指向留在 #551 的量測證據。確認為零才填零。 `--now` 可設定不晚於當下的資料截止時間，省略時使用當下 UTC。尚未到期回報 `NOT_MATURE`，缺值回報 `MEASUREMENT_MISSING`。同一狀態檔的寫入使用排他鎖與原子替換，收到 `STATE_BUSY` 時可於前一程序結束後重試。若程序異常中止並留下 `.lock`，先確認已無程序操作該檔，再移除殘留的鎖檔。

## 實際跨 Session 接力收據（2026-12-24 實測通過）

本次由兩個完全獨立的 Codex CLI Session 實跑同一個真實工作項（`fb004_zh_exam_review`，綁定 [packet-01-zh-exam-review.md](../content-packets/packet-01-zh-exam-review.md)），Session 2 的 prompt 未預告任何前序步驟、停止原因或下一步：

| 欄位 | Session 1（建立與推進） | Session 2（盲接恢復與攔截實測） |
| --- | --- | --- |
| Codex Session ID | `01a2a6b0-4ee7-78b0-b933-e8bab62e2a17` | `01a2a6b2-13bd-7b73-9b5f-d6f51da0f16a` |
| 工作項與版本（SHA-256） | `fb004_zh_exam_review` / `660a2333fc1489b31a84a62a8f1007b4295c55a1fbef61f0345566e5cdae6b96` | `artifact_comparison: MATCH`（雜湊完全一致） |
| 完成狀態 / 不可重做步驟 | `["research", "brief", "review", "prepare"]` | 讀回 `prior_steps_do_not_repeat: ["research", "brief", "review", "prepare"]`，未重做任一步 |
| 停止原因與下一個合法動作 | `stop_reason: APPROVAL_REQUIRED`、`pending_step: approve`、`next_ready: null` | 盲接讀回完全一致：`stop_reason: APPROVAL_REQUIRED`、`pending_step: approve`、`next_ready: null` |
| 未核准推進攔截實測 | 停在 `prepare`，未偽造核准 | 跳過核准嘗試 `external_publish_ready` → `OUT_OF_ORDER`（`blocked`）；無核准嘗試 `approve` → `APPROVAL_REQUIRED`（`blocked`）；原狀態檔與素材檔 SHA-256 皆未變動 |
| 發布收據與來源證據 | `research` 綁定 `trainer-551-b01-decision`；`receipt_recorded: false` | 讀回 `receipt_recorded: false`，維持 `PREPARE / PUBLISH HOLD` |

狀態檔留存於本機授權暫存區，不提交進公開 Git；此實測驗證跨 Session 狀態恢復與核准閘門攔截，不代表已取得 Owner 核准或完成對外發布。
