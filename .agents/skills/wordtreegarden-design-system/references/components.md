# 共用元件

| 情境 | 已有實作 |
| --- | --- |
| 路由及頁面外殼 | [pages.py](../../../../edu-hub/site/pages.py) 中的 `shell_header`、`SHELL_FOOTER`，含跳至主要內容與目前頁。 |
| 首頁與常用入口 | [site.js](../../../../edu-hub/site/site.js) 中的 `.home-tasks`。連結直接到現行可開啟的工具路由。 |
| 選課與表單 | [lesson-picker.js](../../../../edu-hub/site/lesson-picker.js)、[exam.html](../../../../edu-hub/site/exam.html) 和既有工具表單。各欄位需要可理解的名稱。 |
| 兒童閱讀 | [reading-library.html](../../../../edu-hub/site/reading-library.html)、[reading.html](../../../../edu-hub/site/reading.html)。優先保留原文章、選項、提示與返回焦點。 |
| 工作台與連線狀態 | [site.js](../../../../edu-hub/site/site.js) 的工作台、教材與同步呈現。沿用穩定的 ID、狀態及儲存入口。 |
| 列印 | [print-system.css](../../../../edu-hub/site/print-system.css) 與各工具的列印選擇、A4 及預覽。 |

導覽用 `a`，提交、切換與展開用 `button`。主要操作使用已存在的 `.primary` 或同頁主要按鈕。每個步驟清楚標示一個主要操作。新資源頁示例可在[樣式小例](../assets/resource-card.html)檢視。它連到既有功能。

範例是可直接放入本機 hub 建置的 HTML，已引用必要的 `/site.css`、`/unified.css` 並使用 `.wrap`。`.home-task-grid` 放置任務卡片，`.wtg-card` 提供共用卡片樣式。

建立新卷走 `/tools/chinese-exam/`。回訪要重印時，先進 `/teacher/vocabulary.html`，從「歷史考卷」打開目前家庭或訪客已有的考卷。考卷詳細頁的 ID 由詞庫產生。空白詞庫顯示準備教材的入口；已登入但未確認家庭時沿用現有鎖定提示。
