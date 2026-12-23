# 字樹花園量測字典與 GA4 探索設定

## 事件字典

欄位以下表為準。網站量測一律使用公開頁面路徑。GA4 的 `page_location` 由網站來源、該路徑及通過白名單的 UTM 組成。外部來源只保留網站來源（origin）。閱讀文章網址原本就含 slug，閱讀操作事件的屬性不另傳 slug、篇名、答案、個別對錯、題號、提示使用或孩子與家庭資料。

| GA4 事件 | 觸發時點 | 網站提供的事件屬性 | 代表什麼 | 不代表什麼 |
| --- | --- | --- | --- | --- |
| `page_view`（網站內部為 `pageview`） | 符合量測條件的公開頁載入時 | `route`、`page_location`、`page_referrer`。合法的 `utm_source`、`utm_medium`、`utm_campaign`、`utm_content` 隨 `page_location` 傳送 | 某頁被開啟及當時可用的來源資訊 | 已閱讀、出卷或完成練習 |
| `tool_generate` | 成功產生練習紙、國語考卷、英文聽寫／拼字／字卡。英文情境短文考卷須手動選篇，或篩選後實際換到另一份可用考卷 | `tool`，選填 `source`。國語一鍵複習或錯題本出卷為 `review`。英文情境短文考卷為 `tool=en_story_exam`，省略 `source` | 可用的教材預覽已產生 | 純載入英文情境短文考卷的預設預覽、只切換家長解答、列印或完成教材 |
| `print_request` | 可列印時按下列印，包含英文情境短文的學生卷及附家長解答模式 | `tool`、`method`（可省略，現有使用點送 `print_dialog` 或 `mobile_pdf`） | 使用者發起列印或手機 PDF 操作 | 印表機成功出紙、PDF 已保留、印了幾份或是否包含解答 |
| `pdf_saved` | 國字練習紙的 PDF 下載流程回報已交給瀏覽器下載 | `tool` | 下載流程回報成功 | 檔案已寫入磁碟、已開啟或已列印 |
| `reading_start` | 此次頁面載入後，第一次手動選擇答案 | 選填 `band`（`low`／`middle`／`high`） | 有人開始操作題組 | 讀完文章、答對，或開始了一個可跨頁識別的作答回合 |
| `reading_complete` | 此次頁面載入後，手動確認答案而第一次讓四題全數答對。接續未完成進度後仍可觸發。若接續時四題已完成，這次載入不再計完成 | 選填 `band`（`low`／`middle`／`high`） | 題組到達完成狀態 | 第一次就答對、未看提示或學習成效 |
| `share_click` | 分享操作得到結果 | `route`、`outcome`（`native`、`copied`、`manual`、`cancelled`） | 分享介面回報的操作狀態 | 貼文已發出或有人由外站回訪 |
| `app_click` | 點 App Store、英文試用或英文 App 連結，或從英文情境短文考卷點網站的 App 介紹頁 | `target`（`ios_app`、`english_trial`、`english_app`、`app_page`），程式傳 `from` 路由 | 有人點該目的地 | 到站、下載、安裝或登入 |
| `family_cta_click` | 從可量測頁點帳號入口 | `from` | 有人點入口 | 新增家庭、完成登入或同步 |
| `pwa_install` | 瀏覽器回報安裝提示已接受、已關閉，或觸發 `appinstalled` | `outcome`（`accepted`、`dismissed`、`installed`） | 該次瀏覽器狀態。接受與安裝回報可能來自同一次操作 | iOS App 安裝數或所有瀏覽器的總安裝量 |

- `route`、`from` 取自 [UTM 路由表](../../edu-hub/utm-links.json)。英文情境短文考卷是 `english_story_exam`。
- `tool` 可用 `zh_worksheet`、`zh_exam`、`en_dictation`、`en_spelling`、`en_cards`、`en_story_exam`、`reading`。`source` 可用 `textbook`、`custom`、`example`、`photo`、`review`、`context`。屬性省略時保留缺值。
- 閱讀事件每次頁面載入各最多一次。接續未完成進度時，若最後一個答案先前已選、這次只按確認，可能只有完成事件。
- DNT、GPC、有儲存的統計 opt-out 或無法讀取該設定，都不會轉送 GA4。私有及 Family 頁面不在量測範圍。授權致謝頁維持不量測。

## 四份探索的共同設定

1. 確認選用字樹花園網站的 GA4 資源與網站資料串流。在「管理 → 資源詳細資料」核對報表時區。這份設定以 `Asia/Taipei`（UTC+8）為目標。若資源目前使用其他時區，先記錄實際值，以下報表期間及 D1／D7 以實際資源時區的日界計算。正式屬性時區與報表識別設定 **UNKNOWN**。 [Google 資源設定](https://support.google.com/analytics/answer/9304776)
2. 在「探索」匯入 `Event name`、`Device category` 與所用區隔維度。若 `route`、`tool`、`source`、`band`、`from`、`target` 尚未登錄，可在「管理 → 自訂定義 → 建立自訂維度」建立事件範圍維度，事件參數填原名。建立後依官方說明預留 24–48 小時，並確認欄位有值才解讀報表。正式屬性的登錄狀態、事件是否入帳與上線首日 **UNKNOWN**。 [Google 事件範圍自訂維度](https://support.google.com/analytics/answer/14239696)
3. 前三份用自訂日期選最近 28 個完整日（截至昨天），起日不得早於各步驟有資料的第一個完整日。若比較活動，保留一個全站對照頁籤，另複製一頁套用工作階段區隔，以 `Session campaign`（如需可加 `Session source`、`Session medium`）比對站方已登記的活動與管道。未列名的活動標 **UNKNOWN**。量測事件資料依網站政策只保留 2 個月，探索範圍維持在保留期內。 [Google 流量來源範圍](https://support.google.com/analytics/answer/11080067) [Google 區隔建立工具](https://support.google.com/analytics/answer/9304353) [Google 資料保留](https://support.google.com/analytics/answer/7667196)
4. 前三份皆使用封閉漏斗，各步選「間接接續」，上限 30 分鐘，以容納中間操作。依資源的報表識別口徑計同一 GA4 使用者，期間內同一使用者只計第一條符合順序的漏斗路徑。30 分鐘是步驟間隔設定，不能拿來判斷工作階段是否相同。裝置拆分用 `Device category`，歸到使用者進入漏斗時的裝置。**GA4 使用者不等於家庭**。多人可共用瀏覽器，一人也可能使用不同裝置或清除 Cookie。網站事件沒有傳送家庭識別碼。 [Google 漏斗探索](https://support.google.com/analytics/answer/9327974) [Google 報表識別](https://support.google.com/analytics/answer/10976610)

### 1. 紙本教材漏斗

1. 「探索 → 漏斗探索」，選共同期間、活動區隔與裝置拆分。每種工具複製一個頁籤，避免把一種教材的出卷配到另一種教材的列印。
2. 依序加三步。以英文情境短文考卷為例，`page_view` 且 `route=english_story_exam` → `tool_generate` 且 `tool=en_story_exam` → `print_request` 且 `tool=en_story_exam`。國語考卷用 `chinese_exam`／`zh_exam`。要看複習卷，在出卷步加 `source=review`。
3. 國字練習紙用 `chinese_worksheet`／`zh_worksheet`。各開「列印請求」與「PDF 下載」兩頁，後者第三步用 `pdf_saved`。閱讀列印沒有出卷事件，可獨立看公開閱讀頁 `page_view` → `print_request` 且 `tool=reading`。
4. 直接列印預設英文情境短文考卷的人沒有出卷事件。需要計入這類列印時，另看兩步的 `page_view` → `print_request`。 [Google 漏斗探索](https://support.google.com/analytics/answer/9327974)

### 2. 線上閱讀漏斗

1. 「探索 → 漏斗探索」，選共同期間、活動區隔與裝置拆分。
2. 設 `page_view` 且 `route` 為 `reading_article` 或 `reading` → `reading_start` → `reading_complete`。要看教材年段時，複製頁籤，在第二、三步加入相同 `band` 條件。
3. 數值表示同一 GA4 使用者依序出現這些事件。一人可讀多篇，因此跨篇的事件也可能湊成序列。接續時只有完成事件的人不計入三步漏斗，可另看 `reading_complete` 的事件計數。 [Google 漏斗探索](https://support.google.com/analytics/answer/9327974)

### 3. App 導流

1. 「探索 → 漏斗探索」，選共同期間、活動區隔與裝置拆分。
2. 英文情境短文考卷頁設定 `page_view` 且 `route=english_story_exam` → `app_click` 且 `from=english_story_exam`、`target=app_page` → `page_view` 且 `route=app`。
3. 看 App 介紹頁對外導流時，另開頁籤用 `page_view` 且 `route=app` → `app_click` 且 `from=app`，分別以 `target=ios_app`、`english_trial`、`english_app` 建頁。只以實際出現的連結與事件解讀。商店下載、跨站到達和 App 留存 **UNKNOWN**。 [Google 漏斗探索](https://support.google.com/analytics/answer/9327974)

### 4. D1／D7 同類群組

1. 「探索 → 範本庫 → 同類群組探索」。用最近 35 個完整日（截至昨天），只讀起始日至少再經過七個已結束日的列。若要求新量測上線後的群組，再將起日往後調到上線後第一個完整日。依資源時區切日。
2. 「同類群組納入條件」選 `First touch`，「返回條件」在其他事件選 `page_view`，「粒度」選每日，「計算方式」選標準，「值」選 `Active users`。依序看 Day 0、Day 1、Day 7。要報百分比，以同列 Day 1 或 Day 7 的人數除以 Day 0。D7 表示第七個曆日回訪，期間可以有未回訪的日子。
3. 活動比較以使用者區隔比對已登記的 `First user campaign`，保留全站群組作對照。這樣的區隔描述首次取得來源，讓之後從其他來源回訪的人仍可計入。若資源上該區隔與所選設定無法搭配，活動別結果標 **UNKNOWN**。
4. 「拆分」用 `Device category` 看取得時的桌機、手機、平板。此探索依裝置資料識別回訪，GA4 同類群組不使用 User-ID。GA4 回訪也無法判斷是否為同一位孩子或家庭。 [Google 同類群組探索](https://support.google.com/analytics/answer/9670133) [Google 流量來源範圍](https://support.google.com/analytics/answer/11080067)
