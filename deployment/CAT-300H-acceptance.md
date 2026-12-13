# CAT-300H 家長任務驗收

2026-12-13　狀態 PARTIAL。保留 #13 的家長自備能力。CI 曾驗證能自行匯入，也驗證空瀏覽器沒有字表。這兩個結果可以同時成立，卻不能證明新訪客可直接按課出卷。以下是官網 consumer 的回歸案例，尚無證據判定共用框架有程式缺陷。

## 四項執行規則

1. **Authorization Persistence**　依站方 2026-12-13 指示，已核准同一範圍在 wordtreegarden.com 上架，包含康軒、南一、翰林 115 上已核實的 194 課、國字練習紙和國語考卷。站方已再次指定直接部署此範圍。第三方權利證據另行追蹤，未確認前維持 PARTIAL。不擴張至其他學期、權利轉讓、付費、改資料庫或帳號權限。不得藉此把縮減的交付當作核准目標。
2. **Goal Preservation**　全新瀏覽器無帳號、匯入、下載、貼字或初始設定。家長選版本、年級、學期、課次，直接帶入習寫及認讀字。兩個工具分別完成預覽。須核對三版一至六年級共 18 組，康軒 64、南一 67、翰林 63，排除 8 筆未解歧異。總數相同不代表課次及內容相同。
3. **Blocker Recovery**　未滿足原始條件時維持 PARTIAL 或 BLOCKED。記錄阻塞、影響、解除依據及仍可進行的工作。見[逐欄查核](CAT-300-rights.md)。若日後有適用依據，按其範圍決定公開管道與顯名，更新暫時檢查空目錄的測試，保留故障及自備教材回歸。不得把私有測試輸出帶進公開建置。
4. **Outcome Verification**　以正式站逐課內容、兩種輸出及真機驗收為準。CI、PR、上架、合成樣本、私人測試、真機模擬或使用者自行匯入均不足以關閉任務。若一個入口失敗，仍須測另一個。記錄正式部署 SHA、來源版本及權利、完整課次及字種比對、實體手機與列印結果。Google 真人跨裝置需另記，不能從受控瀏覽器推論。

## 可重現檢查

- family 版在自備教材及帳號回歸後執行 `python tools/include_115_catalog.py <family>` 和 `python tests/cat300_release.py --directory <family> --channel chromium`。驗證原檔與逐課比對雜湊、18 組選單及三版抽樣出卷。部署後在乾淨環境用 `--url https://wordtreegarden.com` 取代 `--directory <family>`。這兩次檢查皆不預先寫入瀏覽器資料。

- CI 跑 `python tests/cat300_receipt_contract.py`，拒絕匯入、缺工具、缺視窗、部分覆蓋、非正式網址與合成證據。另跑 `python tests/cat300_synthetic.py <built-site> chromium`，用人工小樣本測兩個工具的內建資料通道。這是實作回歸。
- 本機隔離驗證用 `python tests/cat300_private.py --source <private-dir> --directory <built-site> --tool exam --receipt <outside-path>`，另以 `--tool worksheet` 測練習紙。只允許本機回環，在測試瀏覽器記憶體內提供最小欄位，逐課比對分類及輸出。不寫出實際字表，不能當作線上驗收。
- 獨立執行 `python tests/cat300_fresh_browser.py --url https://wordtreegarden.com --receipt <path>`。不攔截、不預填，兩工具各自以 375、1366 像素開全新 Chrome。任一路徑失敗回傳非零，報表只記彙總。`--directory` 僅供本機診斷。即使瀏覽器檢查全過，仍保留精確教材內容、權利、部署及實體裝置的獨立檢核。
