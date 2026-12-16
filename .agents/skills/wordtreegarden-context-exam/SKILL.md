---
name: wordtreegarden-context-exam
description: 依指定國小生字與詞語撰寫字樹花園國語文章情境練習原創短文，並遵守 CTX-01～07 契約。
---

# 文章情境練習原創短文生成與審查（CTX-02）

## 核心邊界（不可違反）

- **AI 只負責依指定生字／詞語創作純文字原創文章**；生字出現位置掃描、多音字候選提示、挖空題型、答案核定、直式方格排版及輸出全部由程式與家長人工確認完成（見 `edu-hub/site/context-exam-contract.js`）。
- 嚴禁由 AI 決定挖空題目、直接把模型猜出的注音當作正確答案、輸出 HTML 排版或宣稱這是 PIRLS 閱讀素養評量；僅預建經人工校對的示範樣文可附校對後注音。
- 嚴禁改寫或複製任何出版社課文、習作或受版權保護的作品；所有樣文須為原創且明確標記 `source: "original-sample"`。

## 年段與語文規範

沿用 `wordtreegarden-reading-content` 的臺灣國小繁體中文、兒童適切性與自然生活用語規範（不使用簡體、不鼓勵兒童獨自從事危險行為、避免刻板印象）：

| 年段 (`gradeBand`) | 建議字數（不含標點） | 句長與敘事風格 |
| --- | --- | --- |
| `low`（一至二年級） | 60–140 字 | 短句為主、明確時間與生活情境、具體名詞與動作 |
| `middle`（三至四年級） | 120–240 字 | 2–3 段、具因果或觀察過程、適度融入複合詞與多音字 |
| `high`（五至六年級） | 180–360 字 | 3–4 段、自然敘事或生活科普、可跨頁長文測試分頁 |

## 目標生字覆蓋與多音字規則

1. 盡量讓所有指定的目標生字／詞語自然融入上下文，不硬湊無意義句子；若有字詞無法自然融入，須誠實回報缺漏，不強行塞入不合年段的生硬詞。
2. 每個 `target` 必須對應文章中真實存在的 `paragraphs[paragraphIndex].slice(start, start + length) === text`，且同一段落內不可重疊。
3. **多音字強制標註**：凡包含多音字（如「長 ㄓㄤˇ／ㄔㄤˊ」、「重 ㄓㄨㄥˋ／ㄔㄨㄥˊ」、「行 ㄒㄧㄥˊ／ㄏㄤˊ」等），必須依實際上下文明確填入 `readings` 陣列，且同字在不同位置可指定不同讀音；注音格式須符合臺灣教育部標準（輕聲點 `˙` 在前，二三四聲 `ˊˇˋ` 在後）。

## 必填資料契約（CTX-01）

每篇原創示範文章收錄於 `edu-hub/site/context-exam-samples.js`，須通過 `validateContextExamSpec(spec)` 驗證：

- `version`: `1`
- `id`: 唯一小寫 kebab-case 字串
- `title`: 文章標題（純文字）
- `gradeBand`: `"low" | "middle" | "high"`
- `source`: `"original-sample"`（使用者貼上則為 `"user-pasted"`）
- `paragraphs`: 非空純文字字串陣列（絕不內嵌 HTML 標籤）
- `targets`: 非空陣列，每筆含 `{ id, paragraphIndex, start, length, text, readings, promptType }`

## 審查清單

- 確認每篇樣文皆通過 `node --test tests/ctx01_05_unit.mjs` 與 `tests/ctx05_vertical_layout.py`。
- 逐字核對多音字讀音與前後文語意一致；不將未經核准的逐課課文或外部文章庫納入正式清冊。
- 私人文章與草稿絕不進入 `sitemap.xml`、`llms.txt` 或公開快取。
