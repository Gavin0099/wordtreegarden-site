# EN-TW07 國小生活溝通句型候選規格

本批為參考 108 課綱生活溝通目標的站方候選教材，不代表官方句型清單或已通過教材審查。以孩子可使用的生活情境呈現陳述、詢問與簡單回應，年級為教學建議而非入學門檻：低年級以短句與具體事物為主；中年級加入簡單提問、請求與情境；高年級逐步加入理由、經驗或較長的溝通句。實際難度仍須教師或獨立 Reviewer 審閱。

遵循 `deployment/EN-TW01-english-curriculum-rights.md`：以既有 basic-300 詞目與生活主題作基礎，句子、翻譯、骨架與情境獨立撰寫，不搬用出版社課文、題目或第三方專屬編排；`sourcePolicy` 固定為 `moe-108-clean-room`。常用短句可能與其他自然語句偶然相同，候選狀態不代表法律認證。

12 個 `topicGroup` 使用既有字庫的名稱，每組五句。每句 `targetWords` 為句中實際使用的 1 至 3 個 basic-300 詞目，並非限制其他字詞必須全在字庫；詞目採字庫原形，未來若使用屈折變化需明確處理對應。`id` 是穩定的 kebab-case 識別碼，內容修訂不得任意重新編號。

介面為 CommonJS 與瀏覽器 `window.EnglishSentencePacks`，匯出 `sentencePacks`（句子陣列）、`topics`（`{id,name}` 陣列）、`filterSentencePacks({topicGroup, gradeBand})`（精確比對，省略條件表示不限）及 `toText(sentences)`（每行 `英文 | 中文`，無尾隨換行）。現有單字工具的輸入語意與句子不同，接入前需由消費端明確選句、確認格式與適用性；本批不修改既有工具或出卷引擎。
