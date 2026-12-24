# CYCLE-04｜GEG-01 跨 Session 接力契約

工作項固定為 `geg01_brand_intro`，registry 對應 `geg01/home`。目前可交接固定成品索引與待確認事項，發布維持 HOLD。每次接力均使用 GEG-01 的私人狀態檔、版次及私人 #551 證據，與 `fb004_zh_exam_review` 各自獨立。 [GEG-01 成品與發布 Gate](CYCLE-02-03-geg01-release-gate.md) · [Trainer #551（私人台帳）](https://github.com/Gavin0099/english-vocab-trainer/issues/551)

## Session A｜保存唯一私人狀態

1. 使用 #140 整合候選或已合併版的既有 CLI，記下使用的程式 SHA。先回查私人 #551 的 GEG-01 工作項、狀態檔與收據。如已有狀態檔，先讀回對帳；如已有發布收據，只讀回，不重送。
2. 選用一份固定的私人發布清冊作為 `--artifact`，綁定正文版本、成品 commit、四圖順序及 SHA-256，並記錄縮圖對照與候選 URL。清冊本身的 SHA-256 為 CLI 的 `revision_sha256`。無既有檔案時，以 `init --state <私人狀態檔> --item-id geg01_brand_intro --artifact <私人發布清冊>` 建立唯一狀態檔。
3. 用 `inspect` 記錄實際版本、進度與等待原因。權利未確認時停在初始化後，因 `research` 的 CLI 輸入同時代表需求、產品能力與權利已成立。待證據齊備才透過 `--evidence-ref` 指向已核對的 #551 私人證據代號。檔案鎖、原子寫入及 `STATE_BUSY` 沿用既有 CLI，僅讓一個 Session 寫入同一狀態檔。 [既有接力流程與欄位](LIVE-03-cross-session-handoff.md) · [Handoff CLI](../../../tools/growth_handoff.py)

## Session B｜獨立讀回

1. 由新的 Codex CLI Session 對同一狀態檔執行 `inspect --state <私人狀態檔> --artifact <私人發布清冊>`。比對工作項、清冊 SHA-256、`artifact_comparison`、`completed`、`prior_steps_do_not_repeat`、`owner_authorization`、`receipt_recorded`、`next_ready` 與 `stop_reason`，再回查 #551 的權利、社規、核准與收據。
2. 素材或版本不符時暫停，先對帳再更新版次與核准。缺權利或社規時維持兩項既有發布阻擋。CLI 初始的 `APPROVAL_REQUIRED` 只表示該版尚無已驗證核准。Session B 回報下一步與阻擋原因，維持唯讀。
3. 統整者保存 CLI 讀回證據，並由有權限的查核方獨立核對兩份原生 transcript，以確認兩個 Session 各自建立與執行的來源。原生獨立性無法確認時記 `UNKNOWN`。Session ID、私人路徑及原生履歷保存在私人證據中，公開文件僅填可公開的查核結論。

取得具體核准並實際發文後，由 Owner／Muse 在私人 #551 記錄唯一發布收據，含真實 permalink、實際 URL／UTM、帶時區的發布時間、圖卡版次與核准證據。透過既有可信驗證流程對帳；若發現既有收據或 `RECEIPT_ALREADY_EXISTS`，沿用既有紀錄。D1／D7／D28 從實際發布時間起算。候選 URL 或排程皆不可登記為實際發布。

## GEG-01 跨 Session 接力收據（2026-12-24；原生 transcript 獨立性 UNKNOWN）

本次將「正式 GEG-01 Gate 狀態」與「CLI 流程演練」分開記錄；所有原生 Session ID 與狀態檔均留存於本機授權私人證據，不提交進公開 Git（與 `fb004_zh_exam_review` 隔離）：

### 1. 本輪正式 GEG-01 Gate 證據（依第 9 行停在 `init`）
- 因第 02 張公開使用權利仍為 `BLOCKED / WAIT_OWNER_RIGHTS`、GEG Taiwan 社規仍為 `BLOCKED / WAIT_OWNER_GROUP_RULES`，正式 GEG-01 私有工作項（`geg01_brand_intro`）不得推進 `research`（`rights=True` 尚未成立），唯讀讀回維持於 `init` 後狀態（`completed: []`、`receipt_recorded: false`、`PREPARE / PUBLISH HOLD`），待 Owner 於私人 #551 確認權利與社規後才推進。

### 2. CLI 跨 Session 流程演練（驗證讀回、排他鎖與未核准攔截，非權利成立證明）
以兩個 Codex CLI Session（Session A 寫入、Session B 不預告前序步驟盲接恢復）對隔離演練檔實跑 [Handoff CLI](../../../tools/growth_handoff.py)，綁定 [CYCLE-02-03-geg01-release-gate.md](CYCLE-02-03-geg01-release-gate.md)（SHA-256 `4a87cd5a19650e1b5452193d2cd61d71a412295d5e2282a8ec00835f0d9bf9f7`）：

| 證據 | 結果 |
| --- | --- |
| Session A 演練建立 | `Session A` 初始化隔離演練項並推進至 `prepare`，停於 `stop_reason: APPROVAL_REQUIRED`、`pending_step: approve`（原生 Session ID 留私人紀錄）。 |
| Session B 盲接讀回 | `Session B` 執行 `inspect`（exit `0`）讀回 `artifact_comparison: MATCH`、`prior_steps_do_not_repeat: ["research", "brief", "review", "prepare"]`、`stop_reason: APPROVAL_REQUIRED`、`pending_step: approve`、`receipt_recorded: false`（原生 Session ID 留私人紀錄）。 |
| Session B 真實 CLI 攔截與防重送 | 直接執行 CLI `advance`：`external_publish_ready` 回傳 exit `1`（`blocked / OUT_OF_ORDER`）、`approve` 回傳 exit `1`（`blocked / APPROVAL_REQUIRED`）、重送 `prepare` 回傳 exit `0`（`ok / ALREADY_COMPLETED`）。所有操作前後狀態檔與綁定檔 SHA-256 均未變動。 |
| 原生 transcript 的 Session 獨立性 | `UNKNOWN`（原生 transcript 留於本機平台紀錄，待有權限查核方獨立核對）。 |
