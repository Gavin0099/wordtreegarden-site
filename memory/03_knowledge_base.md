# Knowledge Base

## Gotchas

- Record troubleshooting notes, anti-patterns, and fixes here.

### 安裝提示印進英文情境短文考卷

- status: CANDIDATE / UNREVIEWED
- root_cause: pwa-install.js 把提示插進 main，考卷列印樣式沒有隱藏它
- fix: 在 pwa-install.js 集中加入三種提示的列印隱藏規則
- fix_commit: 78ba669
- test_evidence: 本機 Chrome：fix98_print_hints、en_tw07_story_exam_ui、d3b_site_pwa exit 0；換回舊 pwa-install.js 時新測試失敗。NOT CLAIMED：iPhone Safari 真機

### 登入較慢時誤報家庭帳號載入失敗

- status: CANDIDATE / UNREVIEWED
- root_cause: family-bootstrap.js 的 15 秒逾時永久設定 loadFailed，晚到的登入結果沒有恢復路徑
- fix: 分開 loadPending 與 loadFailed，登入完成後由事件自動恢復；身分未確認時仍拒絕讀寫
- fix_commit: b435e10
- test_evidence: 本機 Chrome：r11ux_family_load_timeout、family_browser、r12b、sync06、funnel07、dashboard、recovery、tool_scope_unit exit 0；換回舊 bootstrap 時新測試失敗。NOT CLAIMED：正式站真實慢速登入

### 英文考卷加圖後在較寬字型下變成兩頁

- status: CANDIDATE / UNREVIEWED
- root_cause: 加圖後高年級兩篇學生卷約 273mm，貼齊 A4 可印高度；CI 的 Linux 字型較寬，多一行就換頁
- fix: 收緊列印行距與段落間距，字級 12pt 與圖寬 50mm 不變；測試要求學生卷高度不超過 263mm
- fix_commit: c561eca
- test_evidence: 本機 Chrome 五種字型六篇皆一頁（最高 258mm）；en_tw07_story_exam_ui exit 0；舊版建置時新檢查失敗。NOT CLAIMED：iPhone 與實體印表機

### 數學考卷的比較題在較寬字型下超出半欄

- status: CANDIDATE / UNREVIEWED
- root_cause: 雙欄只檢查圖的寬度，比較題（公尺公分 ○ 公分）不換行；CI 的 Linux 字型較寬就超出
- fix: 比較題、答案列、選項列放不下半欄時改成整欄；測試加 --wide 模擬較寬字型
- fix_commit: 319718d
- test_evidence: 本機 Chrome --wide：舊版二年級單元失敗，修正後一到四年級單元與整卷通過。NOT CLAIMED：真機字型

### 數學題用到還沒教的概念，且部分答案位置固定

- status: CANDIDATE / UNREVIEWED
- root_cause: 檢查只看數字上限與答案對錯，沒有對照各出版社的單元先後，也沒有看正確選項的分布
- fix: 改 41 種題型；新增 tests/math_content.mjs（38 個概念的教學順序、選擇題答案分布），property 測試加上「拿掉圖就不能作答」
- fix_commit: b038cdc
- test_evidence: math_content 0 問題；math_property 370,800 題 PASS；盲審 566 小題。NOT CLAIMED：教師審題

### 手機列印加頁首頁尾時一頁變兩張

- status: CANDIDATE / UNREVIEWED
- root_cause: 每頁固定 297mm，手機縮小並保留頁首頁尾時放不下
- fix: 列印時頁高改為 285.5mm，內容區不變
- fix_commit: b038cdc
- test_evidence: math_exam_e2e phones：舊版 4 頁變 8 張而失敗，修正後 4 張。NOT CLAIMED：真的 iPhone

### 國語短文為了放生字而硬湊句子，且部分注音標錯

- status: CANDIDATE / UNREVIEWED
- root_cause: 舊檢查只看必用生字、字數與版面，沒有人審語句；注音只補了部分多音字，且沒有逐字對照上下文
- fix: 194 篇盲審，179 篇修訂到六個面向全過；多音字全部依上下文重標；CI 新增 tests/story_quality.mjs，文字或注音改過就要重審
- fix_commit: 1dd9a33
- test_evidence: story_quality、ctx01_05、涵蓋率 194 篇 3276 字、多課列印、課次流程、注音 PDF 皆通過；抽看 36 份考卷。NOT CLAIMED：教師或孩子試讀、真機與印表機

### 國語短文的同音代名詞與說話者指涉不清

- status: CANDIDATE / UNREVIEWED
- root_cause: 盲審只讀文章，看不到「它／牠」都是考格且只給注音；中間換了人物後仍用「他說」
- fix: 搖搖蝸牛改為真蝸牛用「牠」、紙蝸牛用「它」；看大象改為「曹老師說」；Skill 補兩條代名詞規則
- fix_commit: 57e4202
- test_evidence: 兩篇重新盲審與校音；story_quality、涵蓋率 194 篇 3276 字、出卷列印與課次流程測試皆 exit 0；兩課學生卷與答案卷各一頁。NOT CLAIMED：教師或孩子試讀、真機與印表機

### 內建教材缺課沒有說明

- status: CANDIDATE / UNREVIEWED
- root_cause: 115 上有 8 課因兩份來源的生字不一致，被 tools/include_115_catalog.py 的 EXCLUDED 刻意排除（PR 14）；114 下有 11 課沒有練習詞。程式沒有壞，但選課畫面只對匯入教材說明缺課
- fix: lesson-picker.js 的 missingNote 列出缺的課次與原因；沒有補造課文或生字
- fix_commit: 62be0d0
- test_evidence: tests/picker_default_year.py；用正式站教材目錄在本機核對 8 個冊別。NOT CLAIMED：缺課的生字已核對

### 數學答案卷標籤印錯，第三個答案不見

- status: CANDIDATE / UNREVIEWED
- root_cause: math-layout.js 的答案文字固定用「商、餘數」兩個標籤，沒有讀題目自己的 labels；測試只比對答案值，沒有比對印出來的字
- fix: answerText 改用題目的 labels，每個答案都印；影響正式站 c-frac-b1、c-frac-d1、c-inverse-d1、c-rule-d1、d-angle-d2、d-area-b4
- fix_commit: 2cb772b
- test_evidence: tests/math_engine_unit.mjs 新增標籤檢查，8 項通過；math_exam_e2e.py 通過。NOT CLAIMED：正式站已修好（還沒部署）

### 成語題印出要寫的字，稱謂沒標輕聲

- status: CANDIDATE / UNREVIEWED
- root_cause: 第一輪審查只查成語本身的讀音與答案；沒有檢查同一句的其他字，也沒有套用短文的稱謂輕聲規則
- fix: 改 2 則句子、7 則稱謂讀音；題庫驗證拒絕這兩種情況；60 則都補第二次全文審查
- fix_commit: c5eaf96
- test_evidence: tests/idiom_content.mjs 含反例、idiom_e2e.py 通過。NOT CLAIMED：老師已審

### 公開的一到四年級題型違反課綱備註

- status: CANDIDATE / UNREVIEWED
- root_cause: 題型只登記課綱碼，沒有把條文「備註」裡的限制寫成可檢查的規則；AI 審題看的是題目通不通，沒有逐條對照備註。
- fix: 18 種題型改寫成第 2 版；限制寫成規則，掃描所有題型。
- fix_commit: 35c1c2b85782358de4a66af893b19b2634534812
- test_evidence: `tests/math_curriculum_unit.mjs` 6 項通過，同一份規則用在修正前的題庫會列出這 18 種；`tests/math_property.mjs` 四段都 PASS；Chrome、WebKit 一到四年級考卷通過。 NOT CLAIMED：老師已審、正式站已更新

### 數學題超出課綱條文，代碼標了沒考的內容

- status: CANDIDATE / UNREVIEWED
- root_cause: 題型沿用主題的課綱碼，驗收只數代碼有沒有題目，沒有對照條文；三、四年級的 boundaryNotes 全是空的，一、二年級有寫但沒有測試在擋
- fix: 改 17 種題型、改標 8 個主題的代碼，S-3-4 與 N-4-3 改成未涵蓋；新增 tests/math_limits_unit.mjs
- fix_commit: 4216af7
- test_evidence: math_limits_unit 每種 1,000 組、8 條規則都有反例；獨立求解 19,000 組一致。NOT CLAIMED：其他條文都有測試、老師已審、正式站已更新

### 固定抽樣測不到低機率的錯誤數字

- status: CANDIDATE / UNREVIEWED
- root_cause: math_property.mjs 每種固定抽 400 組，d-volume-b5 的負積木數（約 0.24%）和 b-calc3-b3 的 1002（約 0.12%）剛好沒抽到
- fix: 縮小兩種題型的數字範圍；另用 5,000 組掃過 927 種，沒有再發現負數、超限或重複選項
- fix_commit: 4216af7
- test_evidence: 5,000 組掃描是單次執行，沒有加進 CI。改 MATH_ENGINE_VERSION 會改變所有抽樣，也會讓五、六年級的審查雜湊失效，所以沒有改

### 只憑一條課綱條文就判定題目超綱

- status: CANDIDATE / UNREVIEWED
- root_cause: 只看 N-2-7「十十乘法」就把二年級十幾的乘法全部移除，沒有對照 N-2-6 的連加算式，也沒有先查三家的課程計畫；翰林、南一二年級下學期其實有教。
- fix: 新增只給這兩家的 b-teen 9 種；課綱規則改成十幾只乘 2 或 3，並測試康軒的考卷不會出現。判定超綱前，先查相鄰條文與三家的課程計畫。
- fix_commit: 16659ea
- test_evidence: tests/math_limits_unit.mjs、math_property、math_content 通過；9 種各 1,000 組獨立求解一致。NOT CLAIMED：老師已審、課本已核對

### 取代注音只看詞語，會覆蓋家長沒比對過的注音

- status: CANDIDATE / UNREVIEWED
- root_cause: commitSave 的取代同意只帶詞語文字；別的分頁先改過注音，或同一批有同詞兩種注音時，會覆蓋沒有同意的版本。合併前由獨立審查發現，沒有上線
- fix: 同意改為「詞語＋原注音＋新注音」，在鎖內再比對；不符就整批不寫並要求重新核對
- fix_commit: 14b13dfb8bc9876c1dd7f8e9317c5abb6bcdb3b7
- test_evidence: tests/lesson_words_unit.mjs「取代只限家長比對過的兩個注音」

### 用 position 排注音會打亂 PDF 文字順序

- status: CANDIDATE / UNREVIEWED
- root_cause: 有 position 的元素最後才繪製，Chrome 產生的 PDF 會把所有注音排到文字最後；畫面看不出來
- fix: 聲調改用 grid 欄位放置，不用絕對定位
- fix_commit: 14b13dfb8bc9876c1dd7f8e9317c5abb6bcdb3b7
- test_evidence: tests/pdf_acceptance_pack.py 的 exam 三種題型

### 照片一般文字辨識讀不到詞，是找字的版面判斷錯，不是模型錯

- status: CANDIDATE / UNREVIEWED
- root_cause: findTextRegions 用固定間距合併筆畫，會判錯橫直方向、把同一列兩個詞接成一個、照片斜 3 度以上就失敗、把注音當成國字，並丟掉「一」。模型收到錯的裁切，合成清楚照片只讀對 4.2%
- fix: 先估字的大小，去掉格線與紙邊，轉正，再依字距分詞；字數與讀出的字數不同時標示未完成。模型與圈選模式不變
- fix_commit: 8a553080
- test_evidence: tests/photo_layout_unit.mjs 12 項、tests/photo_practice_words.py（舊程式會失敗）。NOT CLAIMED：真實手寫與真實紙本照片的正確率

### 忙碌時測試伺服器會拒絕連線，看起來像草稿不見

- status: CANDIDATE / UNREVIEWED
- root_cause: ThreadingHTTPServer 預設只排 5 個連線。12 個分頁同時開時，Windows 拒絕部分模組檔，頁面沒有啟動，測試以為草稿遺失。不是產品缺陷
- fix: 身分測試的伺服器把 request_queue_size 設為 128，並直接報出沒送到的檔案；沒有加長等待時間
- fix_commit: 0ecb59b91e70acc6b12c8fbf0aae77fa71523d5a
- test_evidence: 同時開 60 頁，佇列 5 時 36 頁缺檔、21 頁沒有草稿，其中檔案齊全卻沒有草稿的是 0 頁；佇列 128 時都是 0。tests/retest_identity_gate_e2e.py 17/17

### 每次部署後，拍照辨識的模型都要重新下載

- status: CANDIDATE / UNREVIEWED
- root_cause: GitHub Pages 每次部署都換掉檔案的日期與 ETag，瀏覽器快取的 28 MB 模型因此失效；內容其實相同
- fix: 兩個大檔依 SHA-256 存在 Cache Storage，每次下載都核對內容，存不進去時照常辨識；不存照片
- fix_commit: 9b81b7acf6b366ba0ffa3d8e292a31db100fae57
- test_evidence: tests/photo_practice_words.py 的 model_kept，Chrome 與 WebKit 通過。NOT CLAIMED：iPhone 實機

### 選課程式漏載一次，Safari 要重新整理才救得回來

- status: CANDIDATE / UNREVIEWED
- root_cause: WebKit 和較舊的 Chromium（148）會記住載入失敗的模組，同一頁再 import 不會重新請求；畫面卻寫「可重新選課」。新版 Chrome（158）會重試，但舊訊息沒有清掉
- fix: 說明和「重新整理頁面」按鈕放在選課區，選課載入後一起消失；已輸入的字保留。國字練習紙已修，國語考卷另行處理
- fix_commit: 70bbd3a3928f0350389a1c1616517096e351e496
- test_evidence: tests/worksheet_picker_reload.py，Chrome、WebKit 新版通過、舊版失敗。NOT CLAIMED：iPhone 實機

### 並行測試時檔案隨機缺漏，是連接埠用光

- status: CANDIDATE / UNREVIEWED
- root_cause: 測試伺服器用 HTTP/1.0，每個檔案開一條新連線。並行時連接埠用光（ERR_ADDRESS_IN_USE、ERR_NO_BUFFER_SPACE），頁面少了程式檔
- fix: QuietHandler 改用 HTTP/1.1，重複使用連線；沒有加長等待時間
- fix_commit: 70bbd3a3928f0350389a1c1616517096e351e496
- test_evidence: tests/r11p_lesson_flow.py 並行，舊伺服器 9 次失敗 4 次且都有缺檔；修正後 8 次全過、沒有缺檔。其他自帶伺服器的測試沒有改

### 選了課次沒按帶入，產生考卷卻說沒有內容

- status: CANDIDATE / UNREVIEWED
- root_cause: 產生考卷只讀詞語欄，不看選課區已勾選但還沒帶入的課次
- fix: 產生時先帶入勾選的課次再出卷；詞語欄有家長自己的內容時先問；等待中換孩子、換帳號或改內容就不出卷
- fix_commit: 630d79b00b50564b04ff1fa7aadd51e5b7e5bf4e
- test_evidence: tests/exam_apply_selected_lesson.py 在 Chrome、WebKit 390 px 十項通過，舊程式除「沒有選課」外九項失敗。NOT CLAIMED：這是 GA4「產生被擋下」的主因、真機、正式站已更新

### 選課元件載入失敗一次，Safari 與較舊的 Chrome 再按也不會恢復

- status: CANDIDATE / UNREVIEWED
- root_cause: WebKit 與較舊的 Chromium（CI 用的 148）不會重新請求載入失敗的 module，要重新整理頁面；新版 Chrome 會恢復，但舊訊息留在畫面上
- fix: 失敗訊息加「重新整理頁面」按鈕，選課元件載入後清掉舊訊息；已輸入的詞語會由草稿還原
- fix_commit: 630d79b00b50564b04ff1fa7aadd51e5b7e5bf4e
- test_evidence: tests/exam_apply_selected_lesson.py 第 10 項，lesson-picker.js 與 learningData.js 各一次。NOT CLAIMED：練習紙頁（另一條分支處理）

### 剛開頁就檢查「資料已清掉」會偶發失敗

- status: CANDIDATE / UNREVIEWED
- root_cause: 頁面要等程式啟動後才取走轉帶資料；輸入欄在那之前本來就是空的，所以等「輸入欄是空的」等於沒有等。線上檢查較慢時，斷言先跑就失敗。不是產品缺陷
- fix: 先等暫存資料被取走，再確認輸入欄仍是空的
- fix_commit: 與本條同一個 commit（tests/r11p_lesson_flow.py、tests/r12b_transfer_e2e.py）
- test_evidence: 延遲載入時，頁面隨後都會清掉資料且沒有帶入內容；修正後課程流程 4 次、轉帶 4 次並行全過

### 數學答案卷反例可能沒有替換到答案

- status: CANDIDATE / UNREVIEWED
- root_cause: 答案卷配對測試固定把第一題答案改成 0。隨機考卷的首題也可能是 0，導致反例實際上沒有變更答案。
- fix: 以和配對檢查相同的 NFKC 及空白規則讀取原答案。原答案為 0 時改成 1，其餘改成 0，再驗證錯置答案確實被拒絕。
- fix_commit: fed678395ca1a46be821f18c93d9cb6a606bf63e
- test_evidence: GitHub Actions #51983704532 記錄首輪失敗。本機 Chrome 以種子 `0000005d` 重現，更新後攔截錯置答案並保留正常配對。`tests/math_exam_e2e.py` 的一年級 `papers` 組通過。

### 題型標了課綱代碼，內容卻超出或沒考到條文

- status: CANDIDATE / UNREVIEWED
- root_cause: R4、R5 只核對課綱代碼與短標題，沒有拿題目對照領綱的條目說明和備註；R5 把國教院課程手冊勘誤頁當成課綱來源，審查者也拿不到原文，所以「通過」不含這一項
- fix: 對照 law.moe.gov.tw GL001788 原文，撤下 7 種、改 19 種、R5 草稿 24 種全改寫、新寫 11 種；備註裡可計算的限制寫成測試
- fix_commit: 80e8b85
- test_evidence: tests/math_g56_candidates.mjs 166 項（含引擎）通過；149 種 × 1,000 組獨立求解一致；A4 Chromium、WebKit 通過。NOT CLAIMED：老師已審、孩子做過、可以公開

### 一課裡有兩個字讀音相同，國字考卷整張出不來

- status: CANDIDATE / UNREVIEWED
- root_cause: 國字題只印注音，兩個同音單字的題目長得一樣、答案不同，出卷前的檢查就擋下整張。三家 194 課裡有 38 課如此
- fix: 只把撞音的單字換成含這個字的詞語，其他題與詞語欄不動。詞語與注音來自專用詞表 homophone-phrases.js，需要時才載入。通用詞庫不夠用：同一學期會撞音的 598 字，有 489 字找不到讀音確定的詞
- fix_commit: 69dc9954bdaf49ab1a58ebde4575e32164db1ac6
- test_evidence: tests/exam_homophone_unit.mjs、tests/exam_homophone_phrases.py（Chrome、WebKit）；194 課重跑，38 課中 37 課可出卷，其餘 156 課不變。「它、牠」同課仍會擋下。NOT CLAIMED：教師審閱、真機、紙本、正式站

### 同音詞表下載中改了內容，再按「產生考卷」沒有反應

- status: CANDIDATE / UNREVIEWED
- root_cause: 等詞表時會記下一個進行中的出卷要求，按鈕看到它就直接略過。家長改過內容後，舊要求已經作廢，卻還擋著新的一次；慢速網路才會遇到，PR 190 的 CI 因此失敗
- fix: 出卷要求記下當時的編輯版本；內容改過就放掉舊要求，照新內容出卷
- fix_commit: 660db546537b8ad77336ae3bf34c762b3f2ae41e
- test_evidence: tests/exam_homophone_phrases.py 扣住詞表回應後改內容再按一次，舊版失敗、新版在 Chrome 與 WebKit 通過

### 五、六年級數學考卷同一種題重複出現

- status: CANDIDATE / UNREVIEWED
- root_cause: 選題先看哪個主題出得少，沒看題型有沒有用過；同一種題型又允許用 4 次。資料題每冊只有 1～4 種題型，四題可能全是同一種
- fix: 高年級先出沒用過的題型，每張最多 2 次；不足的題數依序補到應用、基礎、推理、資料題，總數湊不滿才放寬到 3 或 4 次
- fix_commit: d53ed50b34a72d8b6af558438225f0d64d35ba43
- test_evidence: tests/math_upper_unit.mjs 新測試在舊版失敗、新版通過；20 題整學期考卷 480 份，最多重複次數由 4 降為 2；單一單元可出題數沒有變少

### 給家長的「常見錯誤」寫出正確答案

- status: CANDIDATE / UNREVIEWED
- root_cause: 說明文字固定寫 1/k，總量是 1 時正確答案剛好也是 1/k；另一種題型把變數名稱 k 直接印出來。原本的檢查只比對答案，沒有拿說明和答案比對
- fix: 總量是 1 時改寫成被除數與除數弄反；k 改印實際數字。測試會比對說明裡的數值與答案，並找出多餘的英文字母
- fix_commit: d53ed50b34a72d8b6af558438225f0d64d35ba43
- test_evidence: tests/math_upper_unit.mjs；兩種題型的 154 與 230 種不同題目逐一驗算，沒有問題

### 登入後開班級詞庫，訊息叫人重試，但重試永遠不會成功

- status: CANDIDATE / UNREVIEWED
- root_cause: 班級詞庫只給訪客用，正式站沒有替它接上家庭帳號；登入標記存在就會鎖定。鎖定、儲存被封鎖、載入失敗三種情況共用同一句「確認連線與孩子後重試」
- fix: 三種情況分開寫明原因與做法，入口在登入時先說明；鎖定規則不變。Google 登入做到一半放棄也會留下標記，這時帳號頁沒有登出鈕，訊息改請使用者先登入一次再登出
- fix_commit: c258f2b4a384aedba2eccaf1155abb1d9cc9be94
- test_evidence: tests/teacher_lock_message.py 舊版失敗、新版在 Chrome 與 WebKit 通過。NOT CLAIMED：登入後可以使用班級詞庫、真實帳號與正式站驗證

### 改了題庫，數學考卷編號卻沒有變

- status: CANDIDATE / UNREVIEWED
- root_cause: 編號只由種子、設定與引擎版本算出，和題目內容無關。改題型或改抽題方式而沒有改版本，同一個編號就代表兩份不同的考卷
- fix: 編號改由考卷上的題目、圖、配分與答案算出，檢查時會重算比對；改說明文字不會換編號。出題結果不變
- fix_commit: 4e8475c90507d4b37bcbe93c8e32a1e546fe701f
- test_evidence: 前後兩版的五、六年級同編號 240 份有 218 份題目不同；修正後 5760 份考卷除編號外與舊引擎相同，樣本內沒有編號相撞。NOT CLAIMED：編號只有 32 位元，不能保證永不相撞；網站沒有用編號找回考卷的功能

### 離線批改原型切換年級後仍能操作原卷

- status: CANDIDATE / UNREVIEWED
- root_cause: 年級選擇只更新可選單元，原卷及草稿仍留在操作區
- fix: 切年級前確認未存批改，取消時復原年級，確認後清空原卷並依年級篩選卷單
- fix_commit: f959a05eaf60dbf0ba236886f52d2763e8f1a995
- test_evidence: tests/math_loop_e2e.py 在 Chromium、WebKit 各三種寬度通過，重開已放棄草稿的原卷仍未批改。僅限離線原型
