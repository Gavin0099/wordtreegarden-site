# Tech Stack

## Repo Facts

- 靜態教育網站：原始碼在 `edu-hub/site/`（HTML、CSS、原生 JS 模組）與 `site/`（legacy）。
- 建置：`python tools/build_site.py --out <dir> --mode hub|legacy`，檢查：`python tools/check_site_build.py <hub> <legacy>`。
- 發布：`.github/workflows/pages.yml`，PR 只跑 CI；正式發布用 `workflow_dispatch`，需選 target（hub、family、family-beta、family-beta-paused、legacy）並指定 `expected_sha`。
- Family 帳號與同步：`edu-hub/chinese-account/`（`account.mjs`、`family-sync.mjs`），資料庫遷移在 `deployment/family-sync/`。
- 測試：`tests/*.mjs` 用 `node --test`；`tests/*.py` 多為 Playwright Chromium 測試，參數為建置輸出目錄與 `chromium`。依賴見 `requirements-test.txt`。
- PWA：`edu-hub/site/sw.js`、`pwa-install.js`。
- 內容 Skill：`.agents/skills/wordtreegarden-*`（設計系統、情境考卷、閱讀內容、閱讀插畫、英文內容）。
- AI Governance：framework submodule 在 `additional/ai-governance-framework`（1.3.0，pin 記在 `governance/framework.lock.json`）。CI 的 checkout 不抓 submodule，網站建置不依賴它。
- 紙本適性學習（2026-12-27）：原型放 `prototypes/math-loop/`，只引用公開出題引擎，不進網站建置；批改只存在記憶體。沒有改 Family、同步或錯題儲存，正式儲存前須先由 owner 確認資料契約。
