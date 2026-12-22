# Knowledge Base

## Gotchas

- Record troubleshooting notes, anti-patterns, and fixes here.

### 安裝提示印進英文情境短文考卷

- status: CANDIDATE / UNREVIEWED
- root_cause: pwa-install.js 把提示插進 main，考卷列印樣式沒有隱藏它
- fix: 在 pwa-install.js 集中加入三種提示的列印隱藏規則
- fix_commit: 78ba669
- test_evidence: 本機 Chrome：fix98_print_hints、en_tw07_story_exam_ui、d3b_site_pwa exit 0；換回舊 pwa-install.js 時新測試失敗。NOT CLAIMED：iPhone Safari 真機
