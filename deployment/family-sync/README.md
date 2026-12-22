# 字樹學習園地家庭同步預覽

這份候選以原國語 Supabase 專案和 Google PKCE 帳號為基礎。登入後需在我的練習桌選擇孩子並啟用同步。已登入但尚未啟用時仍使用訪客資料。照片匯入和原英文 App 各自留在原服務。

## 本機建置與驗收

先用 `python tools/build_site.py --out <新目錄>` 產生一般訪客版。另複製一份，於複本執行 `node tools/build_chinese_account_preview.mjs <複本目錄> --family-sync`。建置只接受原國語的 `SUPABASE_URL` 與瀏覽器可公開的 `SUPABASE_PUBLISHABLE_KEY`。資料庫服務角色金鑰和 Google 秘密存於供應商。身份連結依既有配置 `ALLOW_GOOGLE_LINK` 開啟，並保留既有使用者 ID。訪客版無家庭同步模組、回呼及供應商設定。受限資源頁顯示登入或訪客狀態。備用舊國字頁有返回字樹學習園地帳號連結，繼續維持本機列印模式。複本應使用不同的來源網址，並由外層存取控制限制發布對象。回呼固定為同一來源的 `/account/sync.html`。禁止以公開 robots 規則取代存取控制。

`python tests/r11ux_family_browser.py --directory <訪客版目錄> --receipt <外部收據.json>` 在兩個 Chrome profile 攔截本機測試的 OAuth 與新版 RPC 請求。供應商和資料 API 是受控測試替身。SQL 驗收另直接使用 PostgreSQL。

### 隔離演練與草稿重送

將 PostgreSQL 的 `initdb`、`postgres`、`pg_isready`、`psql`、`pg_ctl` 放進 PATH。`--source` 指向可唯讀取得提交 `8cfa9aec450e2a9290386214dda2f406b792a052` 的國語 repo，`--receipt` 放在系統暫存目錄。以下為 PowerShell 範例。

```powershell
python -B -X utf8 tests/r11ux_family_postgres.py --source 'E:\BackUp\Git_EE\chinese-writing-practice' --receipt "$env:TEMP/sync-05-postgres.json"
```

演練在暫存叢集的 loopback 上執行，結束後停止本次啟動的程序並清理叢集。先套用固定的來源 migrations 與 `20261212` 並寫入舊格式 Snapshot，再用 `20261222` 重送舊版拒絕的請求，沿用 mutation ID 和預期修訂版，逐值讀回。演練也覆蓋英文 100／101 字元、slug 80／81 字元、300／301 篇、非法 slug、跨家庭與孩子隔離，以及角色對驗證函式的執行限制。收據列出七項檢查和兩份 migration 的 SHA-256，雜湊以 `git show HEAD:<路徑>` 輸出的原始位元組計算。

演練直接執行 `20261222` 檔尾的 Rollback SQL。回退後，已存 Snapshot 和修訂版仍能逐值讀回，舊格式也能繼續存。包含超過 48 字元的英文項目（目前或上一份教材），或出現原 12 篇以外閱讀 slug 的 Snapshot，後續儲存會被回退後的驗證器以 `invalid_hub_learning` 拒絕。重新套用兩次 migration 後，再以同一請求成功存入這些內容。

使用以合成公開設定建置的 Family 產物執行瀏覽器測試。它在 Chrome 中實際操作英文聽寫與 Family 同步，並以受控回應替代 SDK 和 RPC。下例的 `$familyBuild` 指向系統暫存目錄中的 Family 產物。

```powershell
python -B -X utf8 tests/r11ux_family_resend_browser.py --directory "$familyBuild" --channel chrome --receipt "$env:TEMP/sync-05-browser.json"
```

測試將瀏覽器時間推進 61 秒，驗證 HTTP 400 後 IndexedDB 草稿仍在，也沒有計時器重送。連線重新載入時，資料、mutation ID 和預期修訂版須一致。收到成功確認並讀回後才清除草稿。若另一裝置已更新修訂版，重新載入會進入衝突，備份可讀出本機草稿和更新後的雲端內容。Pages 的 PR 檢查使用 Chromium 執行同一份測試。

## 家庭資料與來源

- 國語練習紙和英文教材同步使用者於該孩子工作區輸入且明確保留的內容。現有的選項、上一份、重練勾選一併保存。透過課次匯入路徑取得的國語資料留在訪客本機環境。
- 原創閱讀以課文 ID、內容版本及作答狀態保存。家長可先預覽，再選擇帶入有手動輸入來源註記的國語、英文，以及訪客原創閱讀進度。孩子已有同科教材或同篇文章時會保留現有資料。手動檔案匯入、已知課次來源、舊版未標來源教材及來源不明的上一份會略過。這些資料可以在訪客瀏覽器繼續使用。
- 啟用的孩子以登入、原家庭 ID 及原孩子 ID 綁定。另一個分頁或同來源裝置可選同一孩子。每個孩子獨立存放，頁面顯示代號。擁有者可明確新增未具名的第二個孩子，各孩子獨立選用。資料庫 policies 與 RPC 皆檢查帳號所有權。
- 明確儲存會先寫到 IndexedDB，離線未傳的草稿仍屬同一帳號和孩子。同步以預期版本保存，重送已有結果的操作可獲同樣的版本。若同時有兩份修改，保留雲端和本機的資料，家長可依預覽選擇。登出或換帳號後畫面和私有資料入口清除。登出前會檢查所有孩子的待傳與衝突。仍有未同步的資料時，可回到各孩子同步或下載備份，再決定是否明確捨棄。確認後同來源其他分頁立即停止讀寫，並清除登出身分的所有孩子快取與草稿。瀏覽器系統管理者仍可能讀取登入期間保留的原始資料。離線重開需要選定孩子的有效既有登入、原本分頁與可供應頁面的環境。可在無法載入 SDK 時讀取這份本機資料，恢復連線並再次查驗帳號及孩子權限之後才送出待同步資料。網頁未內建整站離線快取。
- 孩子的課次偏好只保存出版社代號、學年度、年級、學期與數字課次。若另一部裝置沒有相同的自備教材，會顯示偏好及匯入提示。教材、課名、字表、檔名及來源清單一律留在瀏覽器。
- 可匯出所選孩子的已確認、未送出與衝突雲端版本。匯出檔案未加密，需由家長保管。家庭匯出涵蓋學習園地的國語與英文練習教材、重練、閱讀及課次偏好。舊國語詞庫、個人詞庫管理、原英文 App、其他孩子或登入資料在各自服務維護。從檔案還原時先確認同一孩子與選定檔案版本，再預覽能補的資料及現有資料重複數。確認後只補空缺，現有資料保留，並經同一個離線佇列與版本核對。帳號刪除走原服務受理入口。
- 原國語帳號經線上確認後，可在家庭設定選擇原主要孩子，按「查看原國語教材」讀取班級詞庫、詞、考卷、教學進度及習寫紀錄的筆數，並下載原格式備份。這項操作沿用舊系統的唯讀備份 RPC。教材停留在目前分頁記憶體，切換孩子、帳號或登出即清除，下載需由家長主動操作。

## 正式站 Beta 建置與回退

GitHub Actions repository variable `SUPABASE_PUBLISHABLE_KEY` 設為原國語專案的瀏覽器公開金鑰，正式建置固定使用 `https://ejsjuyrpoqybpombxwsx.supabase.co`。執行 Pages workflow 時選 `target=family`，`expected_sha` 填核准發布的 main 完整 commit SHA；未設定或格式錯誤會使建置失敗。PR 使用合成公開設定測試，沒有發布權限。family 產物保留公開頁的搜尋索引、canonical、sitemap 和 robots；帳號及練習桌為 noindex。以同一個 workflow 選 `target=hub` 並指定目前 main 的完整 SHA，可立即回退至訪客版；也可依既有核准程序重新發布原 main `182c033` 的產物。回退網站不會撤銷資料庫變更。

本機正式產物以訪客版複本執行 `node tools/build_chinese_account_preview.mjs <複本目錄> --family-production`，並提供上述 URL 與公開金鑰。`python tests/r11ux_family_production.py <訪客版目錄> <正式產物目錄>` 檢查公開 metadata 與 CSP；`python tests/r11ux_family_browser.py --directory <正式產物目錄> --built-family --receipt <外部收據.json>` 對實際產物進行受控供應商測試，並不證明真實 Google 或資料庫服務驗收。

## 正式環境增量

正式服務需先由擁有者核對原專案狀態、既有 identities、舊 SQL schema 版本、回呼 allowlist 及備份。另取得明確的 migration 核准才可套用 `20261212000000_hub_learning_v1.sql`。使用附加資料表及既有的家庭和孩子主鍵，且舊國語的備份版本、字詞庫、考卷、作答記錄與原 RPC 維持原契約。已存在的原家庭不會複製或更換 ID。家長第一次啟用時可依既有表建立尚無的原家庭或第一個孩子。試用需另以可撤回的測試帳號跨實體裝置核對登入、資料復原與隔離。此候選未執行正式資料庫、託管或帳號操作。

正式檢核依序包含以下決定。

1. 在既有專案以唯讀方式核對五份來源 migration 已實際套用、預期的舊家庭及主要孩子資料仍可讀，並留存受控的回復點。
2. 擁有者明確核准已審查的增量 SQL 雜湊後，才在原專案套用。僅開放既有身分的受限 HTTPS 預覽，核對精確回呼及公開金鑰。校驗 SQL grants、RLS 及舊備份／複習記錄回歸。
3. 兩個許可範圍內的合成試用帳號及兩部裝置完成 Google 登入、同一孩子跨裝置接續、不同帳號及孩子隔離、離線再送、衝突和備份還原。若有異常，先關閉受限預覽並保存待確認資料，資料庫回復另由擁有者核准。

### Family Snapshot v1 驗證相容性更新

在 `20261212000000_hub_learning_v1.sql` 之後套用 `20261222000000_hub_learning_v1_contract_sync.sql`。英文每項上限由 48 提高至 100 字元，適用於目前與上一份教材，避免內建長句使 `hub_save_child_v1` 以 `invalid_hub_learning` 拒絕整份 Snapshot。

閱讀進度接受最長 80 字元的小寫英數 kebab-case slug，每份 Snapshot 最多 300 篇。所有閱讀文章都可由家長保留到已啟用同步的孩子；訪客進度保留在瀏覽器，可由家長預覽後帶入。孩子先前只存在同一瀏覽器與身分範圍的進度可接續，家長主動保留後才同步。家庭備份還原依完整閱讀目錄驗證，沿用 v1 資料格式、國語驗證、既有 Snapshot 與權限。

正式套用前依 migration 檔尾步驟核對現況、備份、執行契約測試並以隔離的 PostgreSQL 演練。由擁有者核准 SQL 雜湊後才可套用。若需回退，另行執行檔尾的 Rollback SQL。已儲存的 Snapshot 會保留，但含有超過 48 字元的英文項目或原 12 篇以外的閱讀 slug 時，後續儲存可能遭拒，回退前須先保全這些資料。
