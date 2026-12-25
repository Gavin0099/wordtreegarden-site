# 每日成長簡報操作手冊
本工具只讀取彙總資料，產生供 owner 審核的草稿。
不會發文，也不會呼叫外部寫入 API。
每日日期代表簡報日期；資料截止前一天。
預設日期採台灣 UTC+8 當天，排程每天重新計算。
七日數字是最近七個完整日，不是 D7 cohort。
無法取得的欄位是 null 或 WAIT_DATA，不代表零。
## 事前準備
使用 PowerShell，在專案根目錄執行。
需要 Python 3，離線模式只用標準函式庫。
GA4 live 另需 Google Analytics Data API SDK。
```powershell
python -m pip install google-analytics-data
```
將簡報放在版本庫以外的私人資料夾。
不要提交簡報、API 回應、憑證或 fixture 中的真實資料。
本工具拒絕把 live 簡報寫進任何 Git 版本庫。
離線 fixture 只能使用合成資料。
預設版本庫內只接受 Git 忽略的 temp 目錄。
`--allow-in-repo` 僅放寬合成資料的目錄限制。
產品、建置目錄與 .git 仍被禁止。
## 三組環境與權限
Facebook 使用具 Page 讀取權限的 token 與 Page ID。
請由 owner 在安全的本機環境設定，勿貼在 issue 或聊天室。
```powershell
$env:FB_ACCESS_TOKEN = '<OWNER_TOKEN>'
$env:FB_PAGE_ID = '<PAGE_ID>'
```
也可使用 `META_ACCESS_TOKEN` 作為備援名稱。
Threads 需要 owner 授權的 token 與使用者 ID。
```powershell
$env:THREADS_ACCESS_TOKEN = '<OWNER_TOKEN>'
$env:THREADS_USER_ID = '<USER_ID>'
```
可選 `THREADS_TOPIC_QUERIES` 只接受以逗號分隔的固定主題：
`國小國字,國小英文,親子閱讀`。搜尋不提供時顯示未知。
GA4 使用具有目標 property 讀取權限的服務帳戶。
```powershell
$env:GOOGLE_APPLICATION_CREDENTIALS = 'C:\private\ga4-service-account.json'
$env:GA4_PROPERTY_ID = '<PROPERTY_ID>'
```
權限、token 到期與 API 版本由 owner 管理。
排程工作不保證繼承目前視窗的暫時環境變數。
請在執行排程的 Windows 帳號安全設定環境，並限制檔案 ACL。
不要將密鑰放進排程命令列或儲存庫。
## 第一次執行
先以無 fixture 的合成模式確認檔案可產生：
```powershell
python tools/growth_daily_brief.py --date 2026-12-25 --mode offline --out-dir "$env:LOCALAPPDATA\WordtreeGarden\daily-briefs" --stdout
```
合成 fixture JSON 僅接受文件程式定義的數值和固定分類。
如 `{"facebook":{"followers":10},"ga4":{"tool_generate_7d":2}}`。
這些數字永遠標示 SYNTHETIC，不代表真實成效。
完成憑證與權限設定後由 owner 執行：
```powershell
python tools/growth_daily_brief.py --mode live --out-dir "$env:LOCALAPPDATA\WordtreeGarden\daily-briefs" --stdout
```
輸出包含同一天的 `daily-brief-YYYY-MM-DD.md` 與 `.json`。
`WAIT_OWNER_CREDENTIALS` 表示未設定必需憑證。
`WAIT_OWNER_AUTH` 表示需要 owner 授權或重新授權。
`MISSING_DEPENDENCY` 表示需安裝上述 GA4 SDK。
`API_ERROR` 保留為未知；遠端錯誤與原始內容不輸出。
Facebook 點擊、觀看若 API 不提供則維持 null。
Facebook 點擊與觀看是七日內發布貼文的 lifetime 快照，不是七日內發生數。
追蹤者、貼文互動與 Threads 關鍵字皆為查詢當下快照。
## 排程與審核
先檢視命令；預設不建立排程：

```powershell
python tools/setup_daily_schedule.py --dry-run
python tools/setup_daily_schedule.py --status
```

owner 確認帳號、環境及權限後自行執行：

```powershell
python tools/setup_daily_schedule.py --apply
python tools/setup_daily_schedule.py --remove
```

任務名稱為 `WordtreeGarden-GrowthDailyBrief`，每日 08:00。
輸出預設存放於 `%LOCALAPPDATA%\WordtreeGarden\daily-briefs`。
Windows 工作排程器需有該帳號建立與執行工作權限。
2026-12-25 至 12-31 大型社團 HOLD；之後仍需 owner 核准。
週三、週日 20:30 為建議，先確認社團規則與時區。
所有候選內容和連結均為 WAIT_OWNER_APPROVAL。

參考：
- https://developers.facebook.com/docs/graph-api/overview/
- https://developers.facebook.com/docs/graph-api/reference/v2.0/page
- https://developers.facebook.com/docs/graph-api/reference/pagepost
- https://developers.google.com/analytics/devguides/reporting/data/v1/api-schema

## 雲端優先：私人執行範本（未啟用）
`CLOUD-RUNNER-TEMPLATE.yml` 經 owner 審查後，才複製至 `Gavin0099/english-vocab-trainer` 私有庫的 `.github/workflows/`；範本不會自行建立 workflow 或排程。手動執行預設 offline，先以合成 fixture 驗證。owner 必須配置 `GROWTH_REVIEWED_PUBLIC_SHA` 為已審查的公開來源完整 40 位 commit SHA；範本不預填未來版本。僅在 owner 啟用私有庫變數 `GROWTH_RECEIPT_OPT_IN=true` 時，live 才會在私人 #551 寫入固定日期標記及完整、已遮罩的中繼資料 Markdown receipt，並依 GitHub Actions bot 身分查找。相同台灣日期已有 OK 就跳過；PARTIAL、BLOCKED 或 WAIT_OWNER_QUOTA 會更新同一則，offline 不寫 issue。並行工作由 workflow concurrency 序列化；人工刪改標記或其他 workflow 不受此機制保護。

Live 前須 owner 在該次手動輸入最新當月已用分鐘與確認；排程若啟用，只接受 `GROWTH_QUOTA_VERIFIED_DATE` 為當天台灣日期、`GROWTH_QUOTA_USED_MINUTES` 為當月最新已用分鐘的 owner 更新紀錄。未知、過期、負數或預算不足均在來源請求前停止。這是估算保護，並非 GitHub 的硬性計費上限；其他工作及排隊時間可能造成差異。預算預設 155 分鐘，每次預留 5 分鐘；目標 5 分鐘，工作 timeout 10 分鐘。31 × 5 × US$0.006 = US$0.93，實際帳單依 GitHub 計費為準。runner 所記時間只涵蓋本地執行，不含雲端 checkout 和其他工作開銷。

US$0.006／分鐘是此規劃採用的假設費率，並非報價或帳單；實際費率、免費額度和計費條件請在採用時核對 [GitHub Actions 計費文件](https://docs.github.com/en/billing/concepts/product-billing/github-actions)。

排程 `45 23 * * *`（台灣 07:45）維持註解，直到真實憑證驗證、連續三個自然日及 owner 核准均完成。禁止把憑證、簡報或原始資料上傳為 artifact 或貼入 issue。`RUNNER_TEMP` 為暫存，job 結束即消失；#551 只保存中繼資料 receipt，並非保存簡報。私人持久輸出及排程失效時，可使用上述 Windows 工作排程器作人工／除錯備援。

GA4 在採用時還需 owner 審查並配置：在私有 workflow 安裝 `google-analytics-data`，將具該 property 唯讀權限的服務帳戶 JSON 透過私有 Actions secret 提供，在 runner 私人暫存目錄以權限 0600 寫成檔案，設定 `GOOGLE_APPLICATION_CREDENTIALS` 指向該檔並設定 `GA4_PROPERTY_ID`。不得將 JSON 放進指令參數、log、版本庫或 artifact；工作結束後刪除該暫存檔。範本尚未實作這個憑證佈署步驟；未配置時 GA4 維持等待，不能宣稱已驗證。

本機範例：
```powershell
python tools/growth_cloud_runner.py --mode offline --date 2026-12-25 --out-dir "$env:LOCALAPPDATA\WordtreeGarden\cloud-briefs"
```
Live 必須額外提供 `--quota-verified --used-minutes-this-month <非負整數>`。同日期已完成 OK 時回傳既有 receipt 並標示 `dedup_skipped`；`--force-rerun` 仍須通過額度門檻。若中斷遺留 `.growth-日期.lock`，先確認沒有執行中工作，才能手動移除。JSON receipt 最後寫入作為完成標記；其證據雜湊對應已遮罩的最終簡報檔案。狀態 OK / PARTIAL / BLOCKED 表示三來源完整、部分可用或無可用來源；不代表 owner 已批准發布。

額度不足的強制重跑不會覆蓋同日期既有 OK receipt；該次阻擋狀態只輸出至終端。PARTIAL／BLOCKED runner 回傳 2，額度阻擋回傳 3，workflow 因此顯示失敗以供檢查；成功寫入後，receipt 可在私人 issue 檢視。
