# 首頁 vs 直達工具頁：候選實驗

狀態：**PREPARE / PUBLISH HOLD**。尚未登記或啟用，發布須逐項取得 Owner 核准。

同一篇貼文、同題材、同素材、同版位、同來源與受眾，只改落地頁：A 首頁 `/`；B 同一工具頁 `/tools/chinese-exam/`。維持可比時段與既有發布頻率。各臂的 UTM 測量標籤不同；候選為 `utm_source=facebook`、`utm_medium=social`、`utm_campaign=202701_landing_candidate`，`utm_content` 分別為 `landing_home`、`landing_tool`。發布前登記 registry、核對實際 URL；目前 `actual_url: UNKNOWN`，不修改 registry。

主要指標：連結點擊到 `tool_generate` 的轉換率，需同口徑去重及可證明的連結點擊分母。次要指標：sessions、每 session 至多一次的有效使用率、unique reach、每千 unique reach 的有效使用、製作成本。來源不可比或無法取得同口徑數據時標 UNKNOWN，不以事件總數替代。

沿用既有規則：每臂每窗至少 100 unique reach 和 20 sessions；各臂從實際發布起計 D1、D7、D28，較晚者成熟且資料完整後才比較。D1 檢查品質，D7 為中期訊號，最終決策不早於 D28。未達門檻、零分母、資料缺失或污染時停止該窗推論，標 UNKNOWN 或 INCONCLUSIVE。

不同時段、演算法分發、受眾、其他推廣、流量與素材變動均可能混淆；記錄並排除不可比組合。這是方向性觀察，不是隨機 A/B，不能推論因果。
