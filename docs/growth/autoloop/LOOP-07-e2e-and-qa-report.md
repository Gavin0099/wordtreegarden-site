# LOOP-07 端對端驗證與 QA

2026-12-26，`WTG-GROWTH-AUTOLOOP-10H`（R7-R3）第二波。[固定基線](LOOP-00-baseline-and-upstream-audit.md)

## A0–A4 驗收狀態

| 驗收 | 本輪狀態 | 完成驗收仍需 |
| --- | --- | --- |
| A0 ENGINE | **離線合成端對端通過**。CLI 產出 JSON／Markdown，已覆蓋日期、額度、雜湊與目的地負向案例。 | 本波固定版本的 CI 與獨立審查。#167 的成功 CI 適用於其自身版本。 |
| A1 LIVE | **`BLOCKED`**。12/26 Receipt 證實 hosted 執行及私有 metadata 交接。FB／Threads `AUTH_ERROR`，GA4 `WAIT_OWNER_CREDENTIALS`。 | 同一時間窗分渠道真讀與對帳，Threads 搜尋權限另列。[#551 Receipt](https://github.com/Gavin0099/english-vocab-trainer/issues/551#issuecomment-8088748684) |
| A2 CONTENT | **合成通過，實際內容待審**。動態題材、FB／Threads 分稿、候選 UTM 及 Threads `no_link` 已驗。 | 可讀的雲端真簡報、實證題材、實際渠道完稿、可審圖卡與獨立 QA。 |
| A3 CLOUD DAILY | **待 Owner 與三個自然日**。已驗證本機同日額度與交接。 | 核准後按台北時間 07:45 資料、08:15 審閱安排三日 canary，逐日核對觸發、去重、故障恢復、收據及可信額度。 |
| A4 FEEDBACK | **`INSUFFICIENT`**。合成資料已驗證同 cohort 與樣本不足分支。 | 待成熟的實際 D1／D7／D28 觀測，再評估下一輪的一個可追溯調整。 |

## 本機驗證

```powershell
python -m unittest tests/test_growth_autoloop.py tests/test_growth_daily_ops.py tests/test_growth_cloud_runner.py -v
git diff --check
git status -sb
```

- 115 項測試通過，包含用合成 JSON 實跑 CLI 並讀回兩份審閱包。
- 合成圖卡權利待確認，Reel 回 `WAIT_EVIDENCE`，成效樣本不足回 `INSUFFICIENT`。輸出保留零值及未知值的區別。
- 缺簡報內容、雜湊不符或交接日期過期時回 `WAIT_HANDOFF`。SHA-256 對照原始 UTF-8 Markdown，權限與來源依私有通道核對。
- 額度要求同日 `verified_api` 與有效分鐘數，含 5 分鐘保留額度。未驗證、過期、數值無效或超預算時回 `WAIT_OWNER_QUOTA`。
- 費用目標為 155 min／月，hosted 設計上限為 10 min timeout。本輪新增現金支出 **US$0**。
- 啟用 schedule、寫入私有台帳和對外發文均須 Owner 核准。審閱包固定 `publish_performed: false`、`write_api_called: false`。

## 本機 CLI 輸入

```powershell
python tools/growth_autoloop.py --date 2026-12-26 --input <json> --out-dir <private-dir>
```

- `candidates` 提供題材，`recent_14d_keys` 排除近期題材。`drafts_by_topic` 以 `topic_key` 對應 `fb_body`、`threads_body` 及選填的 `utm_campaign`、`utm_content`、`route_key`。缺文案時顯示 `NOT_READY`。
- `card_asset` 提供規格、重用、雜湊及權利 metadata。`reel_proposal` 可提供分鏡文字、預估 credits、證據與核准欄位。
- `outcome_records` 提供成效紀錄，`cohort` 可指定平台、類型、版位及成熟度。預設 Facebook／post／feed／D28。
- `sources_status` 及 `aggregate_signals` 可提供摘要；也可配對 `handoff_packet` 與 `brief_md_text`。摘要欄位採 allowlist，缺測量值使用 `null`。
- `quota` 可提供 `quota_source`、`verified_date` 與 `used_minutes`，呼叫端負責查證來源。離線 CLI 只呈報額度狀態。
- 結果命名為 `autoloop-owner-pack-YYYY-MM-DD.json` 及 `.md`。正式資料放私有目的地。repo 內演練須同時使用 `synthetic: true` 與 `--allow-in-repo`，由操作者確保自由文字與數字皆為合成資料。

## Owner 待辦

1. 核准合併 Site PR #167，固定合併後版本再做 FB／Threads／GA4 hosted 真讀對帳。[PR #167](https://github.com/Gavin0099/wordtreegarden-site/pull/167)
2. 核准私有 #551 最小聚合交接的寫入欄位與保留期限，再核准三日限時 canary 的啟用及停用條件。[#551 接力](https://github.com/Gavin0099/english-vocab-trainer/issues/551#issuecomment-8092477597)
3. 補 GA4 唯讀憑證，以同一時間窗在 hosted 環境對照 GA4 UI。憑證透過授權的 secrets 管道提供。
4. 確認 GEG-01 素材權利、版本及社團規則，逐篇逐版確認後再走既有發布流程。

三日 canary 與成熟成效須等待各自的觀察窗，之後依實際收據更新 A3／A4。
