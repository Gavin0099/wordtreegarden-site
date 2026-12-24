# GE-R2｜既有國語入口的搜尋意圖對照

2026-12-24，依 [Issue #24 遞補池規格](https://github.com/Gavin0099/wordtreegarden-site/issues/24#issuecomment-8017275612) 與 [GE-00 基線](GE-00-baseline-inventory.md) 核對。以下詞組是待驗證的需求假設。實際查詢、曝光與排名仍待 Search Console 證據。

## 已覆蓋項目與待觀察需求

| 假設需求與例詞 | 既有入口 | 現有對應 | 判斷與缺口 |
|---|---|---|---|
| 品牌「字樹花園」「字樹花園國語考卷」「字樹花園國字練習紙」 | 首頁 `/`、兩個工具頁 | 首頁說明列出兩個工具並提供直接入口。 | `no-action`。品牌查詢的實際曝光、點擊及到達頁 `UNKNOWN`。 |
| 非品牌「國小生字簿列印」「國字練習紙」 | `/tools/chinese-worksheet/` | 標題包含國字練習紙與生字簿，說明包含筆順、注音、自訂生字及列印／PDF。 | `no-action`。現有文案覆蓋製作生字簿的需求假設。 |
| 非品牌「國小國語考卷產生器」 | `/tools/chinese-exam/` | 現有標題吻合，說明與 FAQ 涵蓋課本版本、國字注音填空、自訂詞語及家長答案。 | `no-action`。現有文案覆蓋自訂出卷的需求假設。 |
| 非品牌「注音練習學習單」 | 依寫字或填空需求，對照兩個工具頁 | 練習紙提供筆順與注音，考卷提供注音填空，資源頁 SEO 使用「國小國語學習單」。 | `UNKNOWN`。若查詢者要的是現成可直接下載的學習單，產生器可能與預期有落差。待實際 query／landing 資料，以及可取得的使用者回饋確認。 |

## 頁面與 sitemap 核對

`chinese-worksheet.html` 和 `chinese-exam.html` 在此 checkout 沒有對應的平面原始檔。首頁與練習紙共用 [index.html](../../edu-hub/site/index.html)，考卷使用 [exam.html](../../edu-hub/site/exam.html)。標題、meta description 及 FAQ 由 [pages.py](../../edu-hub/site/pages.py) 填入，工具頁輸出至 `tools/<name>/index.html`。來源及產物均以離線建置核對。 [建置程式](../../tools/build_site.py)

| 頁面 | 實際 `<title>` | meta description 與 FAQ |
|---|---|---|
| 首頁 | 字樹花園｜國語、英文與閱讀練習 | 說明列出免費國小工具、閱讀資源、列印／PDF 及免登入。首頁沒有工具 FAQ。 |
| 國字練習紙 | 免費國字練習紙產生器｜國小生字簿・筆順注音 | 說明列出康軒、南一、翰林一到六年級課次、自訂生字及列印／PDF。FAQ 共 6 題，包含生字簿、筆順注音、本週生字。 |
| 國語考卷 | 國小國語考卷產生器｜國字注音練習 | 說明列出相同課本版本、可自訂詞語、三類填空及家長答案。FAQ 共 6 題，包含課次出題、國字與注音、自訂詞語。 |

- `no-action`。#134 更新練習紙標題、兩頁說明及 FAQ，保留原有考卷標題。「學習單」也已用於資源頁 SEO。離線 Hub 產物中，兩個工具都含對應畫面的 `FAQPage` JSON-LD。 [PR #134](https://github.com/Gavin0099/wordtreegarden-site/pull/134)
- `no-action`。#130 的 72/72 sitemap 與 15 個 `noindex` 既有收據已對照。本次離線 Hub 產物再次確認 sitemap 的 72 個唯一 URL 完整涵蓋 72 個可索引 HTML，包含兩個工具頁，15 個 `noindex` 頁均排除。 [PR #130](https://github.com/Gavin0099/wordtreegarden-site/pull/130)

## Search Console 唯讀後續

**2026-12-24 已唯讀查驗。** sitemap 於 12/15 提交，Google 12/20 最後讀取，當時 31 頁；站上現有 72 頁。已編入索引 32 頁，未編入 12 頁（`noindex` 10、替代網頁 2）。國語考卷、國字練習紙、英文聽寫、拼字、單字卡五個主要工具頁都已收錄。非品牌查詢有曝光但幾乎沒有點擊。建議 Owner 重新提交 sitemap。查詢與到達頁的逐列對照仍待 Owner 取得後再填。

### 查驗前的紀錄（已被上段取代）

當時狀態為 `UNKNOWN / WAIT_OWNER`。[PLAN](../../PLAN.md) 記錄 2026-12-20 Google 讀到 31 頁。這是歷史讀取紀錄，72 則是 sitemap 內的 URL 數。現行索引數及兩個工具 URL 的索引狀態當時須由 Owner 查驗，不能據此判定有 41 頁未索引。

Owner 可先查看 sitemap 最近讀取時間、已發現頁面數與兩個 URL 的索引狀態，再使用搜尋成效的「查詢 × 頁面」對照上表。以相同期間與裝置條件分開看品牌、非品牌曝光和點擊，保留擷取日期及篩選條件。資料不足維持 `UNKNOWN`。只有觀察到持續的查詢與到達頁錯配，且現有頁面確實無法滿足該意圖，才提出後續修改候選。未獲 Owner 核准不得重新提交 sitemap、請求建立索引或做其他 GSC 寫入。
