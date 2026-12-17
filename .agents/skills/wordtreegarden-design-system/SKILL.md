---
name: wordtreegarden-design-system
description: Design, implement or review the Wordtree Garden website, including the public homepage, child reading, parent worksheet and account experiences. Use the repository’s shared CSS, route templates, original illustrations and visual regression checks.
---

# 字樹花園設計系統

先辨識這一頁的第一個任務和使用者。訪客首頁提供直接入口，家長工具以教材與預覽為中心，兒童閱讀把注意力留給文章和當下題目。共用品牌、語意色、焦點樣式與導覽。

1. 從[生產環境共用樣式](../../../edu-hub/site/unified.css)和[頁面產生器](../../../edu-hub/site/pages.py)找到已有的元件、樣式及路由。檢查目前的 DOM、列印及資料保存契約。
2. 根據[品牌規範](references/brand-guidelines.md)、[家長與兒童模式](references/parent-child-patterns.md)與[UX 減法與可用性審查準則](references/ux-audit.md)決定資訊層級，從[元件](references/components.md)選用同樣的控制項。如果需要插畫，先讀[美術方向](references/art-direction.md)和[素材清單](references/assets-manifest.json)。
3. 使用[設計參數](references/design-tokens.md)中的生產環境來源。用實際頁面和真實可達的工具入口驗收，保留鍵盤與觸控操作。
4. 按[視覺驗收](references/visual-qa.md)與[家長核心任務與可用性驗收](references/task-usability.md)重跑受影響的操作、列印及版面。只把已核對的帳號、設備、素材及部署結果列為通過。

官網的排版改動沿用既有登入、資料隔離、判分、筆順、詞庫和紙本流程。正式發布依專案授權。
