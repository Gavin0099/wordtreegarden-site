# 社群配對實驗：待核准草稿

本輪比較四組 draft-vs-draft，屬方向性觀察，**不是隨機 A/B，不能推論因果**。唯一操作差異是同一主文含外鏈（body），或主文不含外鏈、相同 CTA 的連結放第一則留言（comment）。可以置頂才置頂；逐篇記錄平台是否支援、留言及置頂相對發布時間。維持同一主題、素材、格式、受眾、landing 與可比時段。同一組排相鄰兩週同一星期、20:30 Asia/Taipei；跨組可預先交錯先後，維持已核准週三／日頻率，不增加篇數。時間漂移、素材差異、其他推廣、留言缺失或改動均標污染，不比較。

**PREPARE / PUBLISH HOLD**：每篇貼文、首則留言、置頂、回覆及排程均須 Owner 對各動作逐篇明確核准。不可互動誘餌、假留言或假讚。程式只檢查代表性語句及來源聲明，仍須人工審核全部文案、素材、留言及來源。私人原始數字留私人表；本 repo 僅有合成樣例。

## 觀察與決策

每篇從實際發布時間起計 `[發布時間, 發布時間 + N×24小時)`，分別為 D1、D7、D28；兩臂各自以自己的精確起訖取相同長度的 Meta 和 GA4 數據。**較晚發布者成熟後**才能比較；資料尚未完整入帳為 UNKNOWN，不當成零。國語 Reel 若確認 12/23 發布，D7 是 12/30 同時段；先核對實際時間。粉專與 group campaign 分開，不能合併。Meta views 與 unique reach 是不同指標，不得互換。

預先設定的演練門檻，**不是業務標準**：每臂每窗至少 100 unique reach 與 20 sessions，來源完整且可比，才能比較每千 unique reach 的有效使用。D1 僅檢查資料品質，D7 是中期訊號；最終決策不早於 D28。四組 D28 全部可比、至少三組同方向且沒有反向，才列下一輪候選；平手可存在。否則 INCONCLUSIVE，保留頻率並檢查資料品質；不得因單篇增加頻率。遇到污染、來源缺失、零分母或低樣本就停止該窗推論，待合格資料後再評估，禁止補造。

有效使用指同 UTM、同觀察窗內，每個 session 至多計一次成功 `tool_generate` 或 `reading_complete`。需要具備適當資料範圍和去重能力的既有探索／授權報表；不能以一般 GA4 事件總數冒充，做不到填 UNKNOWN。sessions 及有效使用的分子分母須同口徑；有效使用率 = 有效使用 / sessions，製作成本及每有效使用成本另報幣別與工時或金額，零分母不計算。參見 [唯讀 GA4 操作](../ga4-readonly-reporting.md)。

## 另一個未執行設計

[R3-D](https://github.com/Gavin0099/wordtreegarden-site/issues/24#issuecomment-8000520193) 的 direct-tool vs homepage 另立單變因：固定連結位置、內容、來源、受眾與時段，只變 landing；預先定義分支結果、最低樣本與停止規則，再經核准。它不與本輪混用，也尚未執行。

## 離線操作

見 [四組執行表](paired-run-sheets.md)。以下不連後台、不發送流量；`PASS` 只表示結構驗證通過，不是成長結果：

```powershell
python tools/social_experiment_evaluator.py --dry-run --format markdown
python tools/social_experiment_evaluator.py --input tests/fixtures/social_experiment_fixtures.json --format json
python -m unittest tests/test_social_experiment_evaluator.py -v
```

JSON 使用具時區的 `as_of`，不讀系統時鐘；相同 input、as_of 和 format 產生相同 UTF-8 位元組。每組兩臂 `windows` 的 D1/D7/D28 可分別輸入 `start`、`end`、`source_complete`、`reach_metric`（核對為 `unique_reach`）、`event`（`tool_generate` 或 `reading_complete`）、`deduplication`（確認後為 `one_success_per_session`）及 `metrics`。`metrics` 可用鍵為 `unique_reach`、`views`、`non_follower_reach`、`shares`、`saves`、`watch_time`、`sessions`、`valid_uses`、`cost`；可選指標可為 null，未知不可寫成零。`watch_time` 以秒、`cost` 以製作分鐘計；金額與幣別留私人表。連結各以 `body_url` / `first_comment_url` 表示，未使用位置為 null；首則留言可加簡短說明文案，但僅能含一條對應候選 UTM 連結，禁止第二條連結與互動誘餌。`actual_url` 是實際貼出的外連 UTM URL，未知填 `UNKNOWN`，無法進入可比結果；Facebook 貼文 permalink 留在私人執行表作佐證。`contamination` 只有確認無污染時填 false。工具輸出無法證明來源真實性、平台數據權限、內容權利或 Owner 核准。
