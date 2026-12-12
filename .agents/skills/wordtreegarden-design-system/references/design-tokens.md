# 設計參數

生產環境以 [unified.css 中的 `--wtg-*`](../../../../edu-hub/site/unified.css) 為共用螢幕樣式來源，沿用 [site.css](../../../../edu-hub/site/site.css) 的既有預設。老師詞庫與備用練習紙保有各自的版型，調整時優先接同一色彩與焦點語意。瀏覽器以實際 CSS 值為準。

- 語意先看品牌前景、畫布、主要文字、次要文字、可互動表面、邊框、焦點與科目色。用語意變數搭配對比檢查。
- 中文長表單與頁面內文使用現有系統黑體。首頁品牌主標可用共用的襯線層級。窄螢幕保留清楚斷行。
- 用既有 `.wrap` 或工具頁容器，間距與圓角沿用最近的同角色元件。對焦點、禁用、載入、錯誤及高對比設定一起看。
- 動畫以 `prefers-reduced-motion` 相容。印刷用式保留在 [print-system.css](../../../../edu-hub/site/print-system.css)、[worksheet-print.css](../../../../edu-hub/site/worksheet-print.css) 和既有工具的 print 樣式。
