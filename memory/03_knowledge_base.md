# Knowledge Base

## Gotchas

- Record troubleshooting notes, anti-patterns, and fixes here.

### 安裝提示印進英文情境短文考卷

- status: CANDIDATE / UNREVIEWED
- root_cause: pwa-install.js 把提示插進 main，考卷列印樣式沒有隱藏它
- fix: 在 pwa-install.js 集中加入三種提示的列印隱藏規則
- fix_commit: 78ba669
- test_evidence: 本機 Chrome：fix98_print_hints、en_tw07_story_exam_ui、d3b_site_pwa exit 0；換回舊 pwa-install.js 時新測試失敗。NOT CLAIMED：iPhone Safari 真機

### 登入較慢時誤報家庭帳號載入失敗

- status: CANDIDATE / UNREVIEWED
- root_cause: family-bootstrap.js 的 15 秒逾時永久設定 loadFailed，晚到的登入結果沒有恢復路徑
- fix: 分開 loadPending 與 loadFailed，登入完成後由事件自動恢復；身分未確認時仍拒絕讀寫
- fix_commit: b435e10
- test_evidence: 本機 Chrome：r11ux_family_load_timeout、family_browser、r12b、sync06、funnel07、dashboard、recovery、tool_scope_unit exit 0；換回舊 bootstrap 時新測試失敗。NOT CLAIMED：正式站真實慢速登入
