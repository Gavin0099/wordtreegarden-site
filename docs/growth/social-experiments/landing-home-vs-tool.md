# 首頁 vs 直達工具頁：候選實驗

狀態：**PREPARE / PUBLISH HOLD**。尚未登記或啟用，發布須逐項取得 Owner 核准。

同一篇貼文、同題材、同素材、同版位、同來源與受眾，只改落地頁：A 首頁 `/`；B 同一工具頁 `/tools/chinese-exam/`。維持可比時段與既有發布頻率。A 臂的人要多走一步才到工具，這正是要量的差異。各臂的 UTM 測量標籤不同；候選為 `utm_source=facebook`、`utm_medium=social`、`utm_campaign=202701_landing_candidate`，`utm_content` 分別為 `landing_home`、`landing_tool`。發布前登記 registry、核對實際 URL；目前 `actual_url: UNKNOWN`，不修改 registry。

**不適用現有評估工具。** `tools/social_experiment_evaluator.py` 只比較同一落地頁的主文連結與留言連結，本候選兩臂的落地頁不同，不能用它宣稱完成評估。

主要指標：同一工作階段內帶有 `tool=zh_exam` 的 `tool_generate` 工作階段 ÷ 該臂全部工作階段，每個工作階段最多計一次，兩個數字都來自 GA4（避免從首頁轉做其他工具被誤算成國語考卷成功）。連結點擊由社群平台提供，無法和站內行為逐筆配對，所以「點擊到產生」維持 UNKNOWN，不作主要指標。次要指標：sessions、每 session 至多一次的有效使用率、unique reach、每千 unique reach 的有效使用、製作成本。來源不可比或無法取得同口徑數據時標 UNKNOWN，不以事件總數替代。

### GA4 取數步驟

1. 開「探索 → 任意形式」，兩臂各自從實際發布時間起算等長的 D1／D7／D28 觀察窗，待較晚一臂成熟且資料完整後再比較。指標只放「工作階段」，不放事件計數。
2. 建立四個「工作階段區隔」，兩臂皆須同時限定 `工作階段廣告活動` = `202701_landing_candidate`、`工作階段來源 / 媒介` = `facebook / social`、各自的 `工作階段手動廣告素材`（GA4 繁中介面表示 `utm_content`）與預期到達頁（去掉查詢參數）。A 全部：加上 `landing_home` 與到達頁 `/`；A 有產生：在 A 全部條件上再加「同一工作階段內發生事件 `tool_generate` 且事件參數 `tool=zh_exam`」。B 的兩個區隔換成 `landing_tool` 與到達頁 `/tools/chinese-exam/`。無法依此口徑取數時填 UNKNOWN。
3. 每臂用「有產生」除以「全部」。工作階段是 GA4 的估算值，不要加總各日數字代替整段期間。
4. 檢查連結時，改用已排除的活動 `202612_ga4_verify`，不要自己點實驗連結，因為 GA4 事後無法可靠剔除單一工作階段。若仍有人用實驗連結測試，該窗標為污染。任一值沒有出現、區隔無法建立或報表顯示抽樣時，結果填 UNKNOWN。

沿用既有規則：每臂每窗至少 100 unique reach 和 20 sessions；各臂從實際發布起計 D1、D7、D28，較晚者成熟且資料完整後才比較。D1 檢查品質，D7 為中期訊號，最終決策不早於 D28。未達門檻、零分母、資料缺失或污染時停止該窗推論，標 UNKNOWN 或 INCONCLUSIVE。

不同時段、演算法分發、受眾、其他推廣、流量與素材變動均可能混淆；記錄並排除不可比組合。這是方向性觀察，不是隨機 A/B，不能推論因果。
