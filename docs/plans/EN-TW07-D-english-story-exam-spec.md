# EN-TW07-D 國小英文情境短文考卷

## 產品定位

家長依主題和年段選擇一篇生活短文，產生一份包含單字、句型和閱讀理解的練習卷。短文、題目、翻譯與解析由字樹花園獨立編寫，供台灣國小學生使用。本教材非出版社課本、課次配套或官方考題。

詞彙取自 `english-word-packs.js` 中 `stage: 'basic-300'` 的站方選詞。這 300 字以 108 課綱英語文領域的國小基本字彙目標為依據。每篇選四個同主題詞目，短文可使用理解情境所需的其他常用詞。填空沿用 `english-sentence-packs.js` 既有 60 句生活句型的同主題骨架，並以 `sentencePackId` 保留來源。教材來源規範見 [EN-TW01](../../deployment/EN-TW01-english-curriculum-rights.md)。

`topicGroup` 沿用字包與句包的 12 個名稱。食物與水果、動物、家庭與人物、學校與文具、顏色與形狀、數字與時間、衣物與配件、天氣與季節、交通工具、居家與場所、動作與運動、情緒與感受。

| 年段 | 閱讀目標 | 首批主題 |
| --- | --- | --- |
| `低年級`（一至二年級） | 用短句描述熟悉的人事物，從一個線索找答案 | 食物與水果、動物 |
| `中年級`（三至四年級） | 讀懂事件順序或簡單原因，連結前後句 | 學校與文具、天氣與季節 |
| `高年級`（五至六年級） | 結合多句線索，理解人物選擇與結果 | 家庭與人物、動作與運動 |

年段為選材建議，可依孩子的英文程度調整。每篇英文句子及對應的繁體中文譯句各至多 100 個字元，含標點與空格。

## 考卷與資料契約

每篇含穩定的 kebab-case `id`、`title`、`titleZh`、`topicGroup`、`gradeBand`、`sourcePolicy: 'moe-108-clean-room'`、`targetWords` 及依閱讀順序排列的 `storySentences`（`{ en, zh }`）。四個 `targetWords` 採字包詞目，均在短文中出現。

| 題型 | 題數 | 欄位與作答方式 |
| --- | --- | --- |
| Part A Vocabulary | 4 | `zh` 提示中翻英。`answer` 為四個目標詞之一，每個詞出題一次。 |
| Part B Fill in the blanks | 3 | `pattern` 沿用 `sentencePackId` 所指的句型骨架，每題一個 `___`，並提供 `zh` 全句提示以限定答案。填入 `answer` 後形成完整英文句。 |
| Part C Reading Comprehension | 3 | `question` 為英文題幹。`options` 為三個不同的英文選項，依原順序呈現。`correctIndex` 以 0 起算，家長版提供 `answerZh` 與引用本文線索的 `explanationZh`。 |

`english-story-packs.js` 透過 `window.EnglishStoryPacks` 與 Node CommonJS 提供同一套 API，可單獨載入。

- `storyPacks` 提供原始教材。`filterStoryPacks({ topicGroup, gradeBand } = {})` 用精確值組合篩選，省略條件表示不限，無符合資料時回傳 `[]`。選到尚無短文的主題和年段時，出卷介面應提示改選。
- `toWorksheetData(id)` 依短文 ID 回傳全新的資料物件，含卷首欄位 `id`、`title`、`titleZh`、`topicGroup`、`gradeBand`。未知 ID 拋出 `RangeError`。
- `student` 提供英文 `storySentences` 字串陣列、`partA` 的 `{ zh }`、`partB` 的 `{ pattern, zh }`、`partC` 的 `{ question, options }`，足以獨立渲染學生卷。
- `parent` 提供 `storySentences` 的 `{ en, zh }`、`partA` 與 `partB` 的 `{ answer }`、`partC` 的 `{ correctIndex, answer, answerZh, explanationZh }`。各 Part 的題號依陣列順序從 1 起算。選項照原順序對應 A、B、C。

## 紙本與 A4 PDF 接入

後續的紙本列印與 PDF 共用 `toWorksheetData(id)` 及同一套列印模板，以 A4 直式（210 × 297 mm）排版。卷首印出篇名、主題、建議年段，並留姓名與日期欄。Part A、B 保留手寫空間，Part C 的題幹和三個選項在同頁呈現。允許按自然段落換頁，字級和留白須適合手寫作答。

預設僅列印 `student`。家長選擇附答案時，`parent` 版面另起一頁，保留相同篇名與題號，並印出對應選項、繁體中文答案、解析及短文譯文。接入時需確認預覽、紙本與 PDF 的題序一致，中文及英文可列印，頁面無裁切，學生卷不含答案欄位或全文翻譯。桌面 Chromium 與 iPhone Safari 真機列印／PDF 的驗收屬後續接入工作。

本階段交付規格、六篇候選教材、資料轉換與自動測試。閱讀理解題的獨立盲解及教學適切性審閱待發布前完成。
