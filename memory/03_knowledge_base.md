# Knowledge Base

## Gotchas

- Record troubleshooting notes, anti-patterns, and fixes here.

### 登入較慢時誤報家庭帳號載入失敗

- status: CANDIDATE / UNREVIEWED
- root_cause: family-bootstrap.js 的 15 秒逾時永久設定 loadFailed，晚到的登入結果沒有恢復路徑
- fix: 分開 loadPending 與 loadFailed，登入完成後由事件自動恢復；身分未確認時仍拒絕讀寫
- fix_commit: b435e10
- test_evidence: 本機 Chrome：r11ux_family_load_timeout、family_browser、r12b、sync06、funnel07、dashboard、recovery、tool_scope_unit exit 0；換回舊 bootstrap 時新測試失敗。NOT CLAIMED：正式站真實慢速登入
