# 國小國語文課綱逐碼對照

盤點日期：2026-12-26。基準：main `e3d782b`（官網），加上未公開的成語練習單候選。Issue #161 CH-01。

來源：教育部《十二年國民基本教育課程綱要 國民中小學暨普通型高級中等學校 語文領域—國語文》（107 年 1 月）。讀取的是 Issue #161 附的教育單位轉載 PDF（56 頁，SHA-256 `423375583d8c560052853fee74fb807ffc1d0f132981ad973faaba5dc4509871`，2026-12-26 讀取）。國教院目錄頁列有同一份文件，但沒有直接的檔案網址，所以沒有逐位元比對。

「內容」是自己寫的簡短說明，不是課綱原文。

## 狀態怎麼判

| 狀態 | 意思 |
|---|---|
| VERIFIED | 能用紙本練的部分已有功能，而且有自動測試。不代表孩子已經學會 |
| PARTIAL | 只碰到一部分，缺什麼寫在最後一欄 |
| PLANNED | 已寫進既有計畫，還沒做 |
| GAP | 沒有對應功能 |
| NOT_PAPER_ASSESSABLE | 要看現場、習慣或情意，紙本題目評不出來 |

## 統計

共 212 碼：學習表現 106、學習內容 106。只計第一到第三學習階段（一到六年級），已去除重複，流水號沒有缺號。

| 類別 | 碼數 | VERIFIED | PARTIAL | PLANNED | GAP | NOT_PAPER_ASSESSABLE |
|---|---:|---:|---:|---:|---:|---:|
| 1 聆聽 | 11 | 0 | 0 | 0 | 8 | 3 |
| 2 口語表達 | 15 | 0 | 1 | 0 | 6 | 8 |
| 3 標音符號與運用 | 6 | 1 | 3 | 0 | 1 | 1 |
| 4 識字與寫字 | 19 | 1 | 7 | 0 | 7 | 4 |
| 5 閱讀 | 33 | 4 | 11 | 1 | 9 | 8 |
| 6 寫作 | 22 | 0 | 0 | 0 | 18 | 4 |
| Aa 標音符號 | 6 | 0 | 6 | 0 | 0 | 0 |
| Ab 字詞 | 28 | 0 | 16 | 0 | 9 | 3 |
| Ac 句段 | 11 | 0 | 0 | 0 | 11 | 0 |
| Ad 篇章 | 10 | 0 | 4 | 0 | 6 | 0 |
| Ba 記敘文本 | 4 | 0 | 1 | 0 | 3 | 0 |
| Bb 抒情文本 | 15 | 0 | 3 | 0 | 12 | 0 |
| Bc 說明文本 | 7 | 2 | 2 | 2 | 1 | 0 |
| Bd 議論文本 | 3 | 0 | 0 | 0 | 3 | 0 |
| Be 應用文本 | 9 | 0 | 1 | 0 | 8 | 0 |
| Ca 物質文化 | 4 | 0 | 4 | 0 | 0 | 0 |
| Cb 社群文化 | 6 | 0 | 6 | 0 | 0 | 0 |
| Cc 精神文化 | 3 | 0 | 0 | 0 | 3 | 0 |
| 合計 | 212 | 8 | 65 | 3 | 105 | 31 |

這些數字只說明「有沒有練習」，不要換算成課綱達成率。

## 看出來的重點

1. **寫作幾乎是空的。** 國語沒有任何寫作練習，22 個寫作代碼沒有一個有功能。
2. **句段完全沒有。** 標點、句型、複句 11 個代碼都是缺口。
3. **識字缺「看懂字」。** 筆順、注音、填空都成熟，但沒有部首、部件、形近字、詞類、量詞。
4. **多音字不能算孩子會。** 現在是系統把注音標對，沒有讓孩子判斷。
5. **閱讀缺文體和摘要。** 沒有抒情文、議論文、童詩，也沒有大意與主旨題。這部分照既有閱讀計畫做。
6. **聆聽與口語**需要朗讀或現場活動，紙本只能做提綱與紀錄單。

下一步的規格見 `next-skills-spec.md`。

## 1 聆聽

| 代碼 | 內容 | 狀態 | 現有功能與測試 | 建議或原因 |
|---|---|---|---|---|
| 1-Ⅰ-1 | 專心聽、尊重說話的人 | NOT_PAPER_ASSESSABLE | — | 課堂與家庭行為，紙本看不出來 |
| 1-Ⅰ-2 | 聽不同媒材後說出內容 | GAP | — | 家長朗讀表＋聽後問答單 |
| 1-Ⅰ-3 | 聽懂話語、詩歌、故事並有合適反應 | GAP | — | 聽故事選圖或選答；表情動作無法紙本評量 |
| 1-Ⅱ-1 | 讓對方把意見說完 | NOT_PAPER_ASSESSABLE | — | 互動行為 |
| 1-Ⅱ-2 | 能聽不同媒材 | GAP | — | 需要音檔或朗讀稿 |
| 1-Ⅱ-3 | 聽詩歌、戲劇後說重點 | GAP | — | 家長朗讀稿＋重點摘記 |
| 1-Ⅱ-4 | 聽出是否切題、主要內容與情感 | GAP | — | 短對話聽後判斷 |
| 1-Ⅲ-1 | 聽發言並簡要記錄 | GAP | — | 聽寫重點筆記格 |
| 1-Ⅲ-2 | 從語氣聽出情意並回應 | GAP | — | 需要音檔，純文字無法呈現語氣 |
| 1-Ⅲ-3 | 判斷聽到的是事實還是意見 | GAP | — | 朗讀稿＋事實意見分類 |
| 1-Ⅲ-4 | 用科技幫助聆聽 | NOT_PAPER_ASSESSABLE | — | 操作過程 |

## 2 口語表達

| 代碼 | 內容 | 狀態 | 現有功能與測試 | 建議或原因 |
|---|---|---|---|---|
| 2-Ⅰ-1 | 發音正確、把話說完整 | GAP | — | 看圖說話單，由家長對照檢核 |
| 2-Ⅰ-2 | 說出聽到的內容 | GAP | — | 故事重述提示卡 |
| 2-Ⅰ-3 | 交談時會問、會答、會分享 | NOT_PAPER_ASSESSABLE | — | 互動行為 |
| 2-Ⅱ-1 | 語音清楚、語速音量合適 | NOT_PAPER_ASSESSABLE | — | 需要現場或錄音 |
| 2-Ⅱ-2 | 用對詞語和語法說想法 | GAP | — | 說話提綱單 |
| 2-Ⅱ-3 | 說話有重點和順序 | GAP | — | 先後順序提綱 |
| 2-Ⅱ-4 | 參加討論、提出看法 | NOT_PAPER_ASSESSABLE | — | 互動行為 |
| 2-Ⅱ-5 | 溝通有禮貌、對說的話負責 | NOT_PAPER_ASSESSABLE | — | 互動行為 |
| 2-Ⅲ-1 | 觀察生活、累積說話材料 | GAP | — | 觀察紀錄單 |
| 2-Ⅲ-2 | 從聽到的內容判斷、提問、應對 | NOT_PAPER_ASSESSABLE | — | 互動行為 |
| 2-Ⅲ-3 | 靈活用詞豐富表達 | PARTIAL | 成語練習單（待教師審閱）；tests/idiom_engine.mjs、idiom_e2e.py | 成語情境題只練用詞，沒有練說話 |
| 2-Ⅲ-4 | 用語調、表情、肢體輔助 | NOT_PAPER_ASSESSABLE | — | 需要現場 |
| 2-Ⅲ-5 | 掌握說話主題、細節、結構 | GAP | — | 演說提綱單 |
| 2-Ⅲ-6 | 用科技幫助表達 | NOT_PAPER_ASSESSABLE | — | 操作過程 |
| 2-Ⅲ-7 | 尊重不同意見 | NOT_PAPER_ASSESSABLE | — | 互動行為 |

## 3 標音符號與運用

| 代碼 | 內容 | 狀態 | 現有功能與測試 | 建議或原因 |
|---|---|---|---|---|
| 3-Ⅰ-1 | 認念、拼讀、書寫注音 | PARTIAL | /tools/chinese-exam/；tests/cat300_synthetic.py、retest_exam_e2e.py | 有寫注音題；沒有單獨的聲韻、拼讀練習 |
| 3-Ⅰ-2 | 用注音幫助認字，也用國字鞏固注音 | VERIFIED | /tools/chinese-exam/；tests/cat300_synthetic.py、retest_exam_e2e.py | 國字與注音互填 |
| 3-Ⅰ-3 | 用注音記錄想法 | GAP | — | 注音日記格 |
| 3-Ⅰ-4 | 讀注音讀物 | PARTIAL | /tools/chinese-exam/ 本課原創短文；tests/story_quality.mjs、wave4_ctx07_e2e.py | 短文考卷全文有注音；60 篇閱讀文章沒有 |
| 3-Ⅱ-1 | 用注音理解生字新詞 | PARTIAL | /tools/chinese-exam/；tests/cat300_synthetic.py、retest_exam_e2e.py | 有注音填國字；沒有詞義 |
| 3-Ⅱ-2 | 用注音查資料 | NOT_PAPER_ASSESSABLE | — | 查找過程；可做查字典步驟單 |

## 4 識字與寫字

| 代碼 | 內容 | 狀態 | 現有功能與測試 | 建議或原因 |
|---|---|---|---|---|
| 4-Ⅰ-1 | 認一千字、會用七百字 | PARTIAL | /tools/chinese-worksheet/；tests/zh_print_p0.py、zh_pdf_glyph_ink.py | 逐課生字練習；沒有累計字量檢核 |
| 4-Ⅰ-2 | 用部件、部首、造字原理認字 | GAP | — | P0：部首分類、部件組字（CH-05 規格） |
| 4-Ⅰ-3 | 學查字典 | GAP | — | 部首、筆畫、注音查法步驟單 |
| 4-Ⅰ-4 | 書寫姿勢與整潔習慣 | NOT_PAPER_ASSESSABLE | — | 行為習慣 |
| 4-Ⅰ-5 | 筆畫、筆順、寫正確工整 | VERIFIED | /tools/chinese-worksheet/；tests/zh_print_p0.py、zh_pdf_glyph_ink.py | 筆順練習紙；工整與否由家長看 |
| 4-Ⅰ-6 | 感受寫字的功能與樂趣 | NOT_PAPER_ASSESSABLE | — | 情意 |
| 4-Ⅱ-1 | 認一千八百字、會用一千二百字 | PARTIAL | /tools/chinese-worksheet/；tests/zh_print_p0.py、zh_pdf_glyph_ink.py | 逐課生字練習；沒有累計字量檢核 |
| 4-Ⅱ-2 | 用共同部件擴充識字 | GAP | — | P0：同部件字族（CH-05 規格） |
| 4-Ⅱ-3 | 查字辭典並分辨字詞義 | GAP | — | 字典片段選義題，需自編條目 |
| 4-Ⅱ-4 | 分辨形近、音近字 | GAP | — | P0：形近、音近字選填（CH-05 規格） |
| 4-Ⅱ-5 | 從字義推詞義 | PARTIAL | 成語練習單（待教師審閱）；tests/idiom_engine.mjs、idiom_e2e.py | 成語意思題有一部分；一般詞語沒有 |
| 4-Ⅱ-6 | 硬筆字的偏旁與結構 | PARTIAL | /tools/chinese-worksheet/；tests/zh_print_p0.py、zh_pdf_glyph_ink.py | 有描寫格；沒有結構教學 |
| 4-Ⅱ-7 | 硬筆為主、毛筆為輔 | NOT_PAPER_ASSESSABLE | — | 毛筆書寫 |
| 4-Ⅱ-8 | 書法名家故事 | GAP | — | 可放進閱讀文章 |
| 4-Ⅲ-1 | 認二千七百字、會用二千二百字 | PARTIAL | /tools/chinese-worksheet/；tests/zh_print_p0.py、zh_pdf_glyph_ink.py | 逐課生字練習；沒有累計字量檢核 |
| 4-Ⅲ-2 | 從部件了解字音與字義 | GAP | — | P0：聲符、形符推測（CH-05 規格） |
| 4-Ⅲ-3 | 用字辭典、成語辭典擴充詞彙 | PARTIAL | 成語練習單（待教師審閱）；tests/idiom_engine.mjs、idiom_e2e.py | 有成語詞義與情境；沒有查辭典的過程 |
| 4-Ⅲ-4 | 精熟硬筆字結構 | PARTIAL | /tools/chinese-worksheet/；tests/zh_print_p0.py、zh_pdf_glyph_ink.py | 有描寫格；沒有結構教學 |
| 4-Ⅲ-5 | 硬筆為主、毛筆為輔的楷書 | NOT_PAPER_ASSESSABLE | — | 毛筆書寫 |

## 5 閱讀

| 代碼 | 內容 | 狀態 | 現有功能與測試 | 建議或原因 |
|---|---|---|---|---|
| 5-Ⅰ-1 | 用合適速度正確朗讀 | NOT_PAPER_ASSESSABLE | — | 需要現場；短文可當朗讀材料 |
| 5-Ⅰ-2 | 認識常用標點 | GAP | — | P0：標點認識與填入（CH-05 規格） |
| 5-Ⅰ-3 | 讀懂適合年段的文章 | VERIFIED | /reading/library/ 60 篇；tests/wavec_reading_content.mjs、read_tw07_library_filters.py | 低年級文章與理解題 |
| 5-Ⅰ-4 | 了解文章的重要訊息 | VERIFIED | /reading/library/ 60 篇；tests/wavec_reading_content.mjs、read_tw07_library_filters.py | 提取訊息與推論題 |
| 5-Ⅰ-5 | 認識簡單記敘、抒情、應用文 | PARTIAL | /reading/library/ 60 篇；tests/wavec_reading_content.mjs、read_tw07_library_filters.py | 有故事與生活資訊；沒有教特徵 |
| 5-Ⅰ-6 | 用圖像、故事結構幫助理解 | PARTIAL | /reading/library/ 60 篇；tests/wavec_reading_content.mjs、read_tw07_library_filters.py | 有插圖；沒有故事結構圖 |
| 5-Ⅰ-7 | 簡單預測、推論、找因果 | PARTIAL | /reading/library/ 60 篇；tests/wavec_reading_content.mjs、read_tw07_library_filters.py | 有推論題；沒有預測題 |
| 5-Ⅰ-8 | 認識圖書館功能 | GAP | — | 可放進閱讀文章 |
| 5-Ⅰ-9 | 喜愛閱讀並分享心得 | NOT_PAPER_ASSESSABLE | — | 情意與互動 |
| 5-Ⅱ-1 | 朗讀有抑揚頓挫 | NOT_PAPER_ASSESSABLE | — | 需要現場 |
| 5-Ⅱ-2 | 理解各種標點用法 | GAP | — | P0：標點選填（CH-05 規格） |
| 5-Ⅱ-3 | 讀懂適合年段的文章 | VERIFIED | /reading/library/ 60 篇；tests/wavec_reading_content.mjs、read_tw07_library_filters.py | 中年級文章與理解題 |
| 5-Ⅱ-4 | 掌握句子、段落意義 | PARTIAL | /reading/library/ 60 篇；tests/wavec_reading_content.mjs、read_tw07_library_filters.py | 理解題有涉及；沒有段意題 |
| 5-Ⅱ-5 | 認識記敘、抒情、說明、應用文特徵 | PARTIAL | /reading/library/ 60 篇；tests/wavec_reading_content.mjs、read_tw07_library_filters.py | 有故事、科學、生活資訊；沒有教特徵，沒有抒情文 |
| 5-Ⅱ-6 | 用摘要策略找大意 | GAP | — | P1：分段大意、刪去細節 |
| 5-Ⅱ-7 | 找出支持觀點的理由 | PARTIAL | /reading/library/ 60 篇；tests/wavec_reading_content.mjs、read_tw07_library_filters.py | 題目附原文證據；孩子不必自己找 |
| 5-Ⅱ-8 | 預測、推論、提問 | PARTIAL | /reading/library/ 60 篇；tests/wavec_reading_content.mjs、read_tw07_library_filters.py | 有推論；沒有預測與自我提問 |
| 5-Ⅱ-9 | 察覺理解情況、調整策略 | NOT_PAPER_ASSESSABLE | — | 內在歷程；可用自我檢核表輔助 |
| 5-Ⅱ-10 | 大量閱讀的樂趣 | NOT_PAPER_ASSESSABLE | — | 情意 |
| 5-Ⅱ-11 | 讀多元文本認識議題 | PARTIAL | /reading/library/ 60 篇；tests/wavec_reading_content.mjs、read_tw07_library_filters.py | 有環境、文化等主題；文體不夠多元 |
| 5-Ⅱ-12 | 參加閱讀社群 | NOT_PAPER_ASSESSABLE | — | 社群活動 |
| 5-Ⅲ-1 | 流暢朗讀各類文章 | NOT_PAPER_ASSESSABLE | — | 需要現場 |
| 5-Ⅲ-2 | 標點的用法與表達效果 | GAP | — | P0：標點效果比較（CH-05 規格） |
| 5-Ⅲ-3 | 讀懂適合年段的文章 | VERIFIED | /reading/library/ 60 篇；tests/wavec_reading_content.mjs、read_tw07_library_filters.py | 高年級文章與理解題 |
| 5-Ⅲ-4 | 分清事實與主觀判斷 | GAP | — | P1：事實意見分類，閱讀計畫已列觀點比較 |
| 5-Ⅲ-5 | 認識議論文特徵 | GAP | — | 目前沒有議論文 |
| 5-Ⅲ-6 | 熟練摘要 | GAP | — | P1：全文摘要 |
| 5-Ⅲ-7 | 結合經驗評述文章 | PARTIAL | /reading/library/ 60 篇；tests/wavec_reading_content.mjs、read_tw07_library_filters.py | 有評估題，但都是選擇題 |
| 5-Ⅲ-8 | 推論隱含因果或觀點 | PARTIAL | /reading/library/ 60 篇；tests/wavec_reading_content.mjs、read_tw07_library_filters.py | 有推論題 |
| 5-Ⅲ-9 | 依目的換閱讀策略 | GAP | — | 同文不同任務單 |
| 5-Ⅲ-10 | 主動找閱讀材料 | NOT_PAPER_ASSESSABLE | — | 自主行為 |
| 5-Ⅲ-11 | 從多元文本辨識議題 | PARTIAL | /reading/library/ 60 篇；tests/wavec_reading_content.mjs、read_tw07_library_filters.py | 有議題文章；沒有雙文本 |
| 5-Ⅲ-12 | 用圖書館與網路蒐集、判讀資料 | PLANNED | /reading/library/ 60 篇；tests/wavec_reading_content.mjs、read_tw07_library_filters.py | 閱讀計畫 Phase 2 的圖表與雙文本 |

## 6 寫作

| 代碼 | 內容 | 狀態 | 現有功能與測試 | 建議或原因 |
|---|---|---|---|---|
| 6-Ⅰ-1 | 寫作時會用常用標點 | GAP | — | P0：句子加標點（CH-05 規格） |
| 6-Ⅰ-2 | 閱讀與觀察累積材料 | NOT_PAPER_ASSESSABLE | — | 累積過程；可做觀察單 |
| 6-Ⅰ-3 | 寫完整句子和有主題的段落 | GAP | — | P0：完整句、擴句（CH-05 規格） |
| 6-Ⅰ-4 | 仿寫、接寫 | GAP | — | P0：句型仿寫（CH-05 規格） |
| 6-Ⅰ-5 | 修改錯句 | GAP | — | 改錯句，每句只放一個錯 |
| 6-Ⅰ-6 | 寫作興趣 | NOT_PAPER_ASSESSABLE | — | 情意 |
| 6-Ⅱ-1 | 寫作時會用各種標點 | GAP | — | P0：句子加標點（CH-05 規格） |
| 6-Ⅱ-2 | 感受力、想像力 | GAP | — | 開放題，需家長 rubric |
| 6-Ⅱ-3 | 審題、立意、選材、組織 | GAP | — | 寫作構思單 |
| 6-Ⅱ-4 | 寫記敘、應用、說明作品 | GAP | — | 開放寫作 |
| 6-Ⅱ-5 | 仿寫童詩 | GAP | — | 開放寫作，範例須原創 |
| 6-Ⅱ-6 | 改寫、縮寫、擴寫 | GAP | — | P1：擴句與縮句先做 |
| 6-Ⅱ-7 | 找錯並修改 | GAP | — | 改錯句 |
| 6-Ⅱ-8 | 寫作習慣 | NOT_PAPER_ASSESSABLE | — | 習慣 |
| 6-Ⅲ-1 | 使用適切標點 | GAP | — | P0：標點效果比較（CH-05 規格） |
| 6-Ⅲ-2 | 思考力、聯想力 | GAP | — | 開放題 |
| 6-Ⅲ-3 | 依步驟寫出段落分明的作品 | GAP | — | 多段寫作 |
| 6-Ⅲ-4 | 創作童詩與故事 | GAP | — | 開放寫作 |
| 6-Ⅲ-5 | 寫說明與議論 | GAP | — | 開放寫作 |
| 6-Ⅲ-6 | 練習各種寫作技巧 | GAP | — | 分技巧練習 |
| 6-Ⅲ-7 | 修改潤飾 | GAP | — | 草稿修改單 |
| 6-Ⅲ-8 | 合適的寫作態度 | NOT_PAPER_ASSESSABLE | — | 情意 |

## Aa 標音符號

| 代碼 | 內容 | 狀態 | 現有功能與測試 | 建議或原因 |
|---|---|---|---|---|
| Aa-Ⅰ-1 | 聲符、韻符、介符的發音與寫法 | PARTIAL | /tools/chinese-exam/；tests/cat300_synthetic.py、retest_exam_e2e.py | 只有整字注音，沒有分項練習；發音無法紙本評量 |
| Aa-Ⅰ-2 | 聲調與標注 | PARTIAL | /tools/chinese-exam/；tests/cat300_synthetic.py、retest_exam_e2e.py | 寫注音時會標；沒有單獨練聲調 |
| Aa-Ⅰ-3 | 二拼、三拼的拼讀書寫 | PARTIAL | /tools/chinese-exam/；tests/cat300_synthetic.py、retest_exam_e2e.py | 寫注音有涉及 |
| Aa-Ⅰ-4 | 結合韻 | PARTIAL | /tools/chinese-exam/；tests/cat300_synthetic.py、retest_exam_e2e.py | 寫注音有涉及 |
| Aa-Ⅰ-5 | 有注音的各類文章 | PARTIAL | /tools/chinese-exam/ 本課原創短文；tests/story_quality.mjs、wave4_ctx07_e2e.py | 只有短文考卷全文注音 |
| Aa-Ⅱ-1 | 有注音的各類文章 | PARTIAL | /tools/chinese-exam/ 本課原創短文；tests/story_quality.mjs、wave4_ctx07_e2e.py | 只有短文考卷全文注音 |

## Ab 字詞

| 代碼 | 內容 | 狀態 | 現有功能與測試 | 建議或原因 |
|---|---|---|---|---|
| Ab-Ⅰ-1 | 一千字的形音義 | PARTIAL | /tools/chinese-worksheet/；tests/zh_print_p0.py、zh_pdf_glyph_ink.py | 形與音；沒有字義 |
| Ab-Ⅰ-2 | 七百字的使用 | PARTIAL | /tools/chinese-exam/；tests/cat300_synthetic.py、retest_exam_e2e.py | 詞語填空 |
| Ab-Ⅰ-3 | 筆畫與部件結構 | PARTIAL | /tools/chinese-worksheet/；tests/zh_print_p0.py、zh_pdf_glyph_ink.py | 有筆畫；沒有部件結構 |
| Ab-Ⅰ-4 | 部首的表義功能 | GAP | — | P0：部首分類（CH-05 規格） |
| Ab-Ⅰ-5 | 認念一千五百詞 | PARTIAL | /tools/chinese-exam/；tests/cat300_synthetic.py、retest_exam_e2e.py | 詞語與短文；沒有累計 |
| Ab-Ⅰ-6 | 使用一千詞 | PARTIAL | /tools/chinese-exam/ 本課原創短文；tests/story_quality.mjs、wave4_ctx07_e2e.py | 短文情境；沒有自己造句 |
| Ab-Ⅱ-1 | 一千八百字的形音義 | PARTIAL | /tools/chinese-worksheet/；tests/zh_print_p0.py、zh_pdf_glyph_ink.py | 形與音；沒有字義 |
| Ab-Ⅱ-2 | 一千二百字的使用 | PARTIAL | /tools/chinese-exam/；tests/cat300_synthetic.py、retest_exam_e2e.py | 詞語填空 |
| Ab-Ⅱ-3 | 部首、部件的表音表義 | GAP | — | P0：部首部件（CH-05 規格） |
| Ab-Ⅱ-4 | 多音字與多義字 | PARTIAL | /tools/chinese-exam/ 本課原創短文；tests/story_quality.mjs、wave4_ctx07_e2e.py | 注音依上下文標好，但那是系統校音，不是孩子的理解題 |
| Ab-Ⅱ-5 | 認念三千詞 | PARTIAL | /tools/chinese-exam/；tests/cat300_synthetic.py、retest_exam_e2e.py | 詞語與短文；沒有累計 |
| Ab-Ⅱ-6 | 使用二千詞 | PARTIAL | /tools/chinese-exam/ 本課原創短文；tests/story_quality.mjs、wave4_ctx07_e2e.py | 短文情境 |
| Ab-Ⅱ-7 | 構詞規則 | GAP | — | 構詞分類 |
| Ab-Ⅱ-8 | 分辨詞類 | GAP | — | P0：詞類（CH-05 規格） |
| Ab-Ⅱ-9 | 量詞 | GAP | — | P0：量詞選填（CH-05 規格） |
| Ab-Ⅱ-10 | 字辭典運用 | GAP | — | 查字典步驟單 |
| Ab-Ⅱ-11 | 筆墨紙硯 | NOT_PAPER_ASSESSABLE | — | 實作 |
| Ab-Ⅱ-12 | 楷書運筆 | NOT_PAPER_ASSESSABLE | — | 實作 |
| Ab-Ⅱ-13 | 書法名家故事 | GAP | — | 可放進閱讀文章 |
| Ab-Ⅲ-1 | 二千七百字的形音義 | PARTIAL | /tools/chinese-worksheet/；tests/zh_print_p0.py、zh_pdf_glyph_ink.py | 形與音；沒有字義 |
| Ab-Ⅲ-2 | 二千二百字的使用 | PARTIAL | /tools/chinese-exam/；tests/cat300_synthetic.py、retest_exam_e2e.py | 詞語填空 |
| Ab-Ⅲ-3 | 部首、部件的表音表義 | GAP | — | P0：部首部件（CH-05 規格） |
| Ab-Ⅲ-4 | 多音字與多義字 | PARTIAL | /tools/chinese-exam/ 本課原創短文；tests/story_quality.mjs、wave4_ctx07_e2e.py | 同 Ab-Ⅱ-4 |
| Ab-Ⅲ-5 | 認念四千五百詞 | PARTIAL | 成語練習單（待教師審閱）；tests/idiom_engine.mjs、idiom_e2e.py | 增加成語；沒有累計 |
| Ab-Ⅲ-6 | 使用三千七百詞 | PARTIAL | 成語練習單（待教師審閱）；tests/idiom_engine.mjs、idiom_e2e.py | 成語情境題；沒有自己造句 |
| Ab-Ⅲ-7 | 數位辭典 | NOT_PAPER_ASSESSABLE | — | 操作過程；可做查詢任務單 |
| Ab-Ⅲ-8 | 分辨詞類 | GAP | — | P0：詞類（CH-05 規格） |
| Ab-Ⅲ-9 | 楷書結構 | PARTIAL | /tools/chinese-worksheet/；tests/zh_print_p0.py、zh_pdf_glyph_ink.py | 有描寫格；沒有結構教學 |

## Ac 句段

| 代碼 | 內容 | 狀態 | 現有功能與測試 | 建議或原因 |
|---|---|---|---|---|
| Ac-Ⅰ-1 | 常用標點 | GAP | — | P0：標點（CH-05 規格） |
| Ac-Ⅰ-2 | 簡單句型 | GAP | — | P0：句型仿寫（CH-05 規格） |
| Ac-Ⅰ-3 | 文句語氣與意義 | GAP | — | 語氣選標點 |
| Ac-Ⅱ-1 | 各種標點用法 | GAP | — | P0：標點（CH-05 規格） |
| Ac-Ⅱ-2 | 基本句型 | GAP | — | P0：句型（CH-05 規格） |
| Ac-Ⅱ-3 | 基礎複句 | GAP | — | P1：關聯詞 |
| Ac-Ⅱ-4 | 文句語氣與意義 | GAP | — | 語氣辨識 |
| Ac-Ⅲ-1 | 標點在文章中的作用 | GAP | — | P0：標點效果（CH-05 規格） |
| Ac-Ⅲ-2 | 句型結構 | GAP | — | P0：句型（CH-05 規格） |
| Ac-Ⅲ-3 | 各種複句 | GAP | — | P1：關聯詞 |
| Ac-Ⅲ-4 | 文句的情感與意義 | GAP | — | 換句話說的語氣差別 |

## Ad 篇章

| 代碼 | 內容 | 狀態 | 現有功能與測試 | 建議或原因 |
|---|---|---|---|---|
| Ad-Ⅰ-1 | 自然段 | PARTIAL | /reading/library/ 60 篇；tests/wavec_reading_content.mjs、read_tw07_library_filters.py | 文章有分段；沒有題目 |
| Ad-Ⅰ-2 | 大意 | GAP | — | 選出大意 |
| Ad-Ⅰ-3 | 故事、童詩 | PARTIAL | /reading/library/ 60 篇；tests/wavec_reading_content.mjs、read_tw07_library_filters.py | 有故事；沒有童詩 |
| Ad-Ⅱ-1 | 意義段 | GAP | — | 分段歸類 |
| Ad-Ⅱ-2 | 大意、主旨、簡單結構 | GAP | — | P1：主旨題 |
| Ad-Ⅱ-3 | 故事、童詩、散文 | PARTIAL | /reading/library/ 60 篇；tests/wavec_reading_content.mjs、read_tw07_library_filters.py | 有故事；沒有童詩與散文 |
| Ad-Ⅲ-1 | 意義段與結構 | GAP | — | 結構圖 |
| Ad-Ⅲ-2 | 大意、主旨、結構、寓意 | GAP | — | P1：主旨與寓意題 |
| Ad-Ⅲ-3 | 故事、童詩、散文、小說、兒童劇 | PARTIAL | /reading/library/ 60 篇；tests/wavec_reading_content.mjs、read_tw07_library_filters.py | 只有故事 |
| Ad-Ⅲ-4 | 古典詩文 | GAP | — | 可用公有領域古詩，另案規劃 |

## Ba 記敘文本

| 代碼 | 內容 | 狀態 | 現有功能與測試 | 建議或原因 |
|---|---|---|---|---|
| Ba-Ⅰ-1 | 順敘 | PARTIAL | /reading/library/ 60 篇；tests/wavec_reading_content.mjs、read_tw07_library_filters.py | 故事多為順敘；沒有排序題 |
| Ba-Ⅱ-1 | 記敘文結構 | GAP | — | 起因經過結果 |
| Ba-Ⅱ-2 | 順敘與倒敘 | GAP | — | 事件排序 |
| Ba-Ⅲ-1 | 順敘與倒敘 | GAP | — | 事件排序 |

## Bb 抒情文本

| 代碼 | 內容 | 狀態 | 現有功能與測試 | 建議或原因 |
|---|---|---|---|---|
| Bb-Ⅰ-1 | 表達自己的情感 | GAP | — | 目前沒有抒情文 |
| Bb-Ⅰ-2 | 人與人的情感 | PARTIAL | /reading/library/ 60 篇；tests/wavec_reading_content.mjs、read_tw07_library_filters.py | 故事有涉及；沒有專門題目 |
| Bb-Ⅰ-3 | 對物或自然的感受 | GAP | — | 目前沒有抒情文 |
| Bb-Ⅰ-4 | 直接抒情 | GAP | — | 目前沒有抒情文 |
| Bb-Ⅱ-1 | 表達自己的情感 | GAP | — | 目前沒有抒情文 |
| Bb-Ⅱ-2 | 人與人的情感 | PARTIAL | /reading/library/ 60 篇；tests/wavec_reading_content.mjs、read_tw07_library_filters.py | 故事有涉及 |
| Bb-Ⅱ-3 | 對物或自然的情懷 | GAP | — | 目前沒有抒情文 |
| Bb-Ⅱ-4 | 直接抒情 | GAP | — | 目前沒有抒情文 |
| Bb-Ⅱ-5 | 借事借景抒情 | GAP | — | 目前沒有抒情文 |
| Bb-Ⅱ-6 | 抒情文結構 | GAP | — | 目前沒有抒情文 |
| Bb-Ⅲ-1 | 表達自己的情感 | GAP | — | 目前沒有抒情文 |
| Bb-Ⅲ-2 | 人與人的情感 | PARTIAL | /reading/library/ 60 篇；tests/wavec_reading_content.mjs、read_tw07_library_filters.py | 故事有涉及 |
| Bb-Ⅲ-3 | 對物或自然的感悟 | GAP | — | 目前沒有抒情文 |
| Bb-Ⅲ-4 | 直接抒情 | GAP | — | 目前沒有抒情文 |
| Bb-Ⅲ-5 | 借事借景抒情 | GAP | — | 目前沒有抒情文 |

## Bc 說明文本

| 代碼 | 內容 | 狀態 | 現有功能與測試 | 建議或原因 |
|---|---|---|---|---|
| Bc-Ⅱ-1 | 客觀說明的文章 | VERIFIED | /reading/library/ 60 篇；tests/wavec_reading_content.mjs、read_tw07_library_filters.py | 科學與生活資訊類文章 |
| Bc-Ⅱ-2 | 描述、列舉、因果 | PARTIAL | /reading/library/ 60 篇；tests/wavec_reading_content.mjs、read_tw07_library_filters.py | 文章用到；沒有辨識題 |
| Bc-Ⅱ-3 | 數據、圖表輔助說明 | PLANNED | /reading/library/ 60 篇；tests/wavec_reading_content.mjs、read_tw07_library_filters.py | 閱讀計畫 Phase 2 |
| Bc-Ⅲ-1 | 客觀說明的文章 | VERIFIED | /reading/library/ 60 篇；tests/wavec_reading_content.mjs、read_tw07_library_filters.py | 科學與生活資訊類文章 |
| Bc-Ⅲ-2 | 因果、問題解決、比較 | PARTIAL | /reading/library/ 60 篇；tests/wavec_reading_content.mjs、read_tw07_library_filters.py | 文章用到；沒有辨識題 |
| Bc-Ⅲ-3 | 數據、圖表輔助說明 | PLANNED | /reading/library/ 60 篇；tests/wavec_reading_content.mjs、read_tw07_library_filters.py | 閱讀計畫 Phase 2 |
| Bc-Ⅲ-4 | 說明文結構 | GAP | — | 結構圖 |

## Bd 議論文本

| 代碼 | 內容 | 狀態 | 現有功能與測試 | 建議或原因 |
|---|---|---|---|---|
| Bd-Ⅲ-1 | 用事實、理論當論據 | GAP | — | 目前沒有議論文 |
| Bd-Ⅲ-2 | 舉例、正證、反證 | GAP | — | 目前沒有議論文 |
| Bd-Ⅲ-3 | 議論文結構 | GAP | — | 目前沒有議論文 |

## Be 應用文本

| 代碼 | 內容 | 狀態 | 現有功能與測試 | 建議或原因 |
|---|---|---|---|---|
| Be-Ⅰ-1 | 自我介紹、日記 | GAP | — | 格式範例與填寫單 |
| Be-Ⅰ-2 | 書信、卡片 | GAP | — | 格式範例與填寫單 |
| Be-Ⅱ-1 | 日記、海報 | GAP | — | 格式範例與填寫單 |
| Be-Ⅱ-2 | 書信、卡片、便條、啟事 | GAP | — | 格式範例與填寫單 |
| Be-Ⅱ-3 | 心得報告 | GAP | — | 心得架構單 |
| Be-Ⅱ-4 | 應用文結構 | GAP | — | 格式辨識 |
| Be-Ⅲ-1 | 說明書、廣告、標語、公約 | PARTIAL | /reading/library/ 60 篇；tests/wavec_reading_content.mjs、read_tw07_library_filters.py | 有生活資訊文；沒有寫作 |
| Be-Ⅲ-2 | 通知、電子郵件、便條 | GAP | — | 格式範例與填寫單 |
| Be-Ⅲ-3 | 簡報、讀書報告、演講稿 | GAP | — | 架構單 |

## Ca 物質文化

| 代碼 | 內容 | 狀態 | 現有功能與測試 | 建議或原因 |
|---|---|---|---|---|
| Ca-Ⅰ-1 | 日常生活的文化 | PARTIAL | /reading/library/ 60 篇；tests/wavec_reading_content.mjs、read_tw07_library_filters.py | 生活主題文章 |
| Ca-Ⅱ-1 | 飲食、服飾、交通、古蹟 | PARTIAL | /reading/library/ 60 篇；tests/wavec_reading_content.mjs、read_tw07_library_filters.py | 臺灣文化主題文章，沒有涵蓋全部 |
| Ca-Ⅲ-1 | 再加建築形式 | PARTIAL | /reading/library/ 60 篇；tests/wavec_reading_content.mjs、read_tw07_library_filters.py | 臺灣文化主題文章，沒有涵蓋全部 |
| Ca-Ⅲ-2 | 科技與環境發展 | PARTIAL | /reading/library/ 60 篇；tests/wavec_reading_content.mjs、read_tw07_library_filters.py | 科學、環境主題文章 |

## Cb 社群文化

| 代碼 | 內容 | 狀態 | 現有功能與測試 | 建議或原因 |
|---|---|---|---|---|
| Cb-Ⅰ-1 | 親屬、倫理、習俗 | PARTIAL | /reading/library/ 60 篇；tests/wavec_reading_content.mjs、read_tw07_library_filters.py | 品格與文化主題文章 |
| Cb-Ⅰ-2 | 個人與家庭、鄉里 | PARTIAL | /reading/library/ 60 篇；tests/wavec_reading_content.mjs、read_tw07_library_filters.py | 校園與生活故事 |
| Cb-Ⅱ-1 | 親屬、倫理、習俗 | PARTIAL | /reading/library/ 60 篇；tests/wavec_reading_content.mjs、read_tw07_library_filters.py | 品格與文化主題文章 |
| Cb-Ⅱ-2 | 個人與家庭、鄉里、國族 | PARTIAL | /reading/library/ 60 篇；tests/wavec_reading_content.mjs、read_tw07_library_filters.py | 沒有國族相關文章的專門盤點 |
| Cb-Ⅲ-1 | 再加典章制度 | PARTIAL | /reading/library/ 60 篇；tests/wavec_reading_content.mjs、read_tw07_library_filters.py | 沒有典章制度文章的專門盤點 |
| Cb-Ⅲ-2 | 個人與各種社群 | PARTIAL | /reading/library/ 60 篇；tests/wavec_reading_content.mjs、read_tw07_library_filters.py | 沒有國族相關文章的專門盤點 |

## Cc 精神文化

| 代碼 | 內容 | 狀態 | 現有功能與測試 | 建議或原因 |
|---|---|---|---|---|
| Cc-Ⅰ-1 | 藝術、信仰、思想的文化 | GAP | — | 目前沒有專門文章；宗教題材需另審 |
| Cc-Ⅱ-1 | 藝術、信仰、思想的文化 | GAP | — | 目前沒有專門文章；宗教題材需另審 |
| Cc-Ⅲ-1 | 藝術、信仰、思想的文化 | GAP | — | 目前沒有專門文章；宗教題材需另審 |
