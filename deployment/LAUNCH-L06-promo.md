# LAUNCH-L06 第一波推廣貼文（修訂版，2026-12-21）

> 狀態：定稿草案，**尚未張貼**。由站長確認後自行張貼；本檔不代表已經發出。
> 連結的 UTM 值都登記在 `edu-hub/utm-links.json` 的 `campaigns`，並由 `tests/grow_e01_measure.py` 檢查格式。

## 修訂重點（相對於第一版草稿）

| 問題 | 修改 |
|---|---|
| 貼文 C「我們家的做法」像是虛構的使用經驗 | 改成建議做法：「可以試試這個順序」，不聲稱自家實際使用 |
| B、C 和 LINE 版用「分享一個…」，讀起來像第三方推薦 | 全部改成站方第一人稱「我們做的…」，一看就知道是製作者分享 |
| 範例詞「朋友」的「友」常讀輕聲、「風箏」的「箏」字典標輕聲，容易引發注音爭議 | 改用沒有輕聲爭議的「老師」「蜜蜂」 |
| 照片辨識可能拍進聯絡簿上的孩子姓名 | FAQ 與檢查清單加上「只拍生字那一塊」的提醒（辨識在瀏覽器內完成，不上傳） |
| GA4 段落寫「尚未上線」、事件名稱是 `pageview` | 更新為已上線；GA4 內事件名稱是 `page_view`；加上停止統計開關說明 |
| 三個新 `utm_campaign` 未登記 | 已加入 `utm-links.json` 的 `campaigns` |

## 1. 連結一覽

| 貼文 | utm_campaign | FB 社團（facebook / group） | LINE 群組（line / social） |
|---|---|---|---|
| A 練習紙 | `202701_lesson_worksheet` | 練習紙 | 練習紙 |
| B 注音考卷 | `202701_zhuyin_exam` | 考卷 | 考卷 |
| C 聽寫複習 | `202701_dictation_review` | 考卷＋練習紙 | 考卷 |

國語工具連結一律以 `openExternalBrowser=1` 開頭（LINE 會改用預設瀏覽器開啟，列印和存 PDF 比較穩定）。

---

## 2. 三篇貼文

### 貼文 A：照孩子課本的課次出生字練習紙

**FB 社團版**

> 孩子每週帶回來的生字，常常跟坊間練習本的順序對不上，想找一份「剛好是這一課」的練習紙不太容易。
>
> 所以我們做了一個免費的國字練習紙工具，放在「字樹花園」網站上。可以從課本教材選年級和課次帶入生字（課次清單是我們依康軒、南一、翰林課本自行整理的，不是出版社官方提供，請以孩子手上的課本為準），也可以直接輸入聯絡簿上的本週生字。
>
> 每個字會有注音和逐筆筆順，多音字可以逐字改讀音。先看預覽，確認沒問題再用 A4 列印，或在列印視窗存成 PDF。不用登入、不用付費。
>
> 有需要的家長可以試試看，用起來有不順手的地方也歡迎留言告訴我們。
>
> https://wordtreegarden.com/tools/chinese-worksheet/?openExternalBrowser=1&utm_source=facebook&utm_medium=group&utm_campaign=202701_lesson_worksheet&utm_content=chinese_worksheet

**LINE 群組版**

> 分享我們做的免費國字練習紙工具：可以選課本課次或輸入本週生字，有注音和筆順，預覽後印 A4，不用登入。
> https://wordtreegarden.com/tools/chinese-worksheet/?openExternalBrowser=1&utm_source=line&utm_medium=social&utm_campaign=202701_lesson_worksheet&utm_content=chinese_worksheet

---

### 貼文 B：注音容易混淆（ㄣ／ㄥ、ㄓ／ㄗ）

**FB 社團版**

> 陪孩子寫作業時常看到：「森林」寫成ㄙㄥ、「蜜蜂」寫成ㄈㄣ，或是ㄓ和ㄗ、ㄕ和ㄙ分不清楚。口頭提醒幾次之後，還是需要多看、多寫幾遍。
>
> 我們在「字樹花園」網站做了一個免費的國語考卷工具：自己輸入詞語和注音，選「注音填空（看國字寫注音）」，就能把孩子容易搞混的詞集中出成一張小考卷。家長答案另外一頁，孩子的考卷上不會有答案，方便對照批改。
>
> 輸入的詞語只留在這個頁面，不用登入、不用付費。一次放 10 到 15 個詞就好，寫完再挑錯的重做一次。
>
> https://wordtreegarden.com/tools/chinese-exam/?openExternalBrowser=1&utm_source=facebook&utm_medium=group&utm_campaign=202701_zhuyin_exam&utm_content=chinese_exam

**LINE 群組版**

> 孩子ㄣㄥ、ㄓㄗ常搞混的話，可以用我們做的免費工具自己出「看國字寫注音」小考卷，答案另印一頁，不用登入。
> https://wordtreegarden.com/tools/chinese-exam/?openExternalBrowser=1&utm_source=line&utm_medium=social&utm_campaign=202701_zhuyin_exam&utm_content=chinese_exam

---

### 貼文 C：聽寫時忘記國字

**FB 社團版**

> 隔天要聽寫，孩子晚上複習時常常「看得懂、寫不出來」，到了要寫的時候就卡住。
>
> 可以試試這個順序：先用練習紙把這一課的生字照筆順寫過一輪，再用「看注音寫國字」的小考卷模擬一次聽寫，哪幾個字還不熟就很清楚，最後只把那幾個字再練一次。
>
> 這兩個工具都是我們在「字樹花園」網站做的，免費、不用登入：
> ・國語考卷：輸入這次聽寫的詞語和注音，選「國字填空」，答案另外一頁。
> ・國字練習紙：寫錯的字可以再做成一張練習紙，有注音和筆順。
>
> 預覽後可以印 A4，或存成 PDF 放在平板上看。
>
> 國語考卷：
> https://wordtreegarden.com/tools/chinese-exam/?openExternalBrowser=1&utm_source=facebook&utm_medium=group&utm_campaign=202701_dictation_review&utm_content=chinese_exam
>
> 國字練習紙：
> https://wordtreegarden.com/tools/chinese-worksheet/?openExternalBrowser=1&utm_source=facebook&utm_medium=group&utm_campaign=202701_dictation_review&utm_content=chinese_worksheet

**LINE 群組版**

> 聽寫前想先考一次的話，可以用我們做的免費工具，輸入這次的詞語做「看注音寫國字」小考卷，答案另印，不用登入。
> https://wordtreegarden.com/tools/chinese-exam/?openExternalBrowser=1&utm_source=line&utm_medium=social&utm_campaign=202701_dictation_review&utm_content=chinese_exam

---

## 3. 截圖清單

通則：桌機寬約 1280px、手機寬 390px；用無痕視窗或登出；畫面不可出現孩子姓名、學校、班級、帳號、Email；網址列入鏡時用不帶 UTM 的網址；不截到書籤列、其他分頁或通知。

### 貼文 A（/tools/chinese-worksheet/）

| # | 寬度 | 操作 | 要截的畫面 |
|---|---|---|---|
| A1 | 手機 | 切到「課本教材」，選一個年級和課次（課次不要當主角，避免像在宣稱官方教材） | 已帶入生字的教材選擇區 |
| A2 | 手機 | 改用自訂輸入：蘋果、學校、老師 | 生字清單＋注音確認區 |
| A3 | 桌機 | 同 A2，產生預覽 | 一整頁練習紙，看得到注音與筆順格 |
| A4 | 桌機 | 點列印 | 列印視窗，紙張 A4、目的地「另存為 PDF」 |

### 貼文 B（/tools/chinese-exam/）

```
森林 ㄙㄣ ㄌㄧㄣˊ
認真 ㄖㄣˋ ㄓㄣ
蜜蜂 ㄇㄧˋ ㄈㄥ
早上 ㄗㄠˇ ㄕㄤˋ
種子 ㄓㄨㄥˇ ㄗˇ
```

| # | 寬度 | 操作 | 要截的畫面 |
|---|---|---|---|
| B1 | 手機 | 自訂生字，貼上上面的詞語，題型選「注音填空（看國字寫注音）」 | 輸入區＋題型選項 |
| B2 | 手機 | 產生考卷，切到「孩子考卷」 | 考卷預覽（無答案） |
| B3 | 桌機 | 切到「家長答案」 | 答案頁預覽 |

### 貼文 C（考卷＋練習紙）

```
蘋果 ㄆㄧㄥˊ ㄍㄨㄛˇ
學校 ㄒㄩㄝˊ ㄒㄧㄠˋ
老師 ㄌㄠˇ ㄕ
```

| # | 寬度 | 操作 | 要截的畫面 |
|---|---|---|---|
| C1 | 手機 | 國語考卷，題型「國字填空（看注音寫國字）」，產生考卷 | 孩子考卷預覽 |
| C2 | 桌機 | 點「列印 / 存成 PDF」 | 列印視窗（A4） |
| C3 | 手機 | 國字練習紙，輸入「蘋、果、學、校、老、師」 | 練習紙預覽 |

---

## 4. 第一波範圍與順序

只投 2 個地方：站長本人已是成員的國小家長 FB 社團 1 個、LINE 家長群組 1 個。先不投 LINE 社群（OpenChat）和大型公開社團。

| 時間 | 貼文 | 地點 |
|---|---|---|
| 第 1 天 | A | FB 社團 |
| 第 3–4 天 | C | LINE 群組（接近週間聽寫） |
| 第 6–7 天 | B | 看前兩篇反應，FB 或 LINE 擇一 |

## 5. 7 天後在 GA4 看什麼

GA4 已上線（評估 ID `G-MDHX4CRM1E`）。在「流量開發」報表用「工作階段廣告活動」篩選三個 `utm_campaign`，再用「工作階段來源／媒介」分 facebook / line。**排除 `202612_ga4_verify`**，那是上線驗證時的測試流量。

| 指標 | GA4 事件 | 看什麼 |
|---|---|---|
| 進站 | `page_view`、工作階段 | 每篇、每個頻道帶來多少造訪 |
| 實際使用 | `tool_generate`（自訂維度「工具」「教材來源」） | 有沒有人真的產生練習紙／考卷；`tool_generate ÷ 工作階段` 是主要轉換率 |
| 列印開始 | `print_request`（「輸出方式」） | 只代表按下列印，**不代表真的印出來** |
| 存 PDF | `pdf_saved` | 選擇存檔的人數 |
| 轉傳 | `share_click` | 有沒有家長再分享 |

判讀原則：數字在個位數時只看「有沒有人走到 `tool_generate`」，不比較頻道優劣；只看彙總數字，不查個別使用者；留言與私訊回饋另外記錄。按了隱私權頁「停止統計」或開啟 DNT／GPC 的家長不會被計入，所以數字會略少於實際。

## 6. 常見問題（被問到時可以這樣回）

- **免費嗎？** 免費。
- **要登入嗎？** 不用。
- **會收集孩子的資料嗎？** 輸入的生字、考卷內容只留在這個頁面，不會傳出去。網站用 Google Analytics 統計「哪個工具被用了幾次、從哪個管道來」，不含孩子姓名、生字或錯題；不想被統計可以在隱私權頁關掉：https://wordtreegarden.com/privacy/#analytics
- **可以拍聯絡簿嗎？** 可以用照片辨識，辨識在手機瀏覽器內完成、照片不會上傳。建議只拍生字那一塊，不要拍到孩子姓名或其他內容。
- **課次是出版社提供的嗎？** 不是，是我們依課本自行整理的，請以孩子手上的課本為準。
- **你們是誰？** 我們是做這個網站的人，這是自己做、自己分享的工具。

## 7. 張貼前檢查清單

- [ ] 社團／群組規則允許分享網站連結（必要時先私訊管理員）。
- [ ] 用站方身分分享，被問到時直接說明是網站製作者。
- [ ] 每條連結在 **LINE 內建瀏覽器** 和 **FB App 內建瀏覽器** 各點過一次：能開啟、LINE 會跳到預設瀏覽器、工具可以產生預覽。
- [ ] iPhone 與 Android 各至少一台實際試過列印／存 PDF。
- [ ] 提到康軒、南一、翰林時保留「自行整理、非官方」說明，並先在工具上確認該年級／版本有資料。
- [ ] 截圖沒有孩子姓名、學校、班級、帳號或家庭資訊；注音已核對。
- [x] 三個 `utm_campaign` 已登記在 `edu-hub/utm-links.json`。
- [x] GA4 已上線，即時報表收得到 `page_view`、`tool_generate`；Google 信號與廣告個人化已關閉；隱私權頁有停止統計開關。
- [x] 文案沒有虛構的使用經驗或數字（貼文 C 已改寫）。
