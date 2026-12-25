# MATH-300 第二輪資料合約（schema 2，2026-12-25）

規格來源：Issue #152。各工作線的共同介面；改欄位前先改這裡。

## 原則

1. 題目屬於「主題」（topic），不屬於出版社。出版社只是單元順序對照表；換學年度或加年級時只改資料。
2. 出版社只取單元編號、單元名稱與教學範圍。題目、圖、版面全部原創，不看也不改寫課本、習作或考卷題目。
3. 學生卷只能用 `studentView()` 的資料畫，不得含答案。
4. 不連網、不存檔、不送出考卷內容。頁面有內容安全政策：不可用 inline style、eval。

## 檔案（`edu-hub/site/`）

| 檔案 | 內容 |
|---|---|
| `math-topics.js` | 主題、年級、課綱碼、數字上限 |
| `math-textbooks.js` | 三家出版社 115 學年度的單元對照 |
| `math-kit.js` | 出題共用工具 |
| `math-questions-1.js` | 一年級數與計算：a-n10、a-n30、a-n50、a-n100、a-order、a-split、a-add10、a-sub10、a-add18、a-sub18、a-calc2、a-money |
| `math-questions-2.js` | 二年級數與計算：b-n200、b-n1000、b-calc2、b-calc3、b-inverse、b-two-addsub、b-mul2548、b-mul3679、b-mul10、b-two-mul |
| `math-questions-measure.js`、`math-figures-measure.js` | 量與時間：a-len、a-len2、a-clock、a-calendar、b-cm、b-metre、b-time、b-date、b-area、b-capacity、b-weight |
| `math-questions-shape.js`、`math-figures-shape.js` | 圖形、分類、平分、分數：a-shape、a-figure、a-sort、b-shape、b-solid、b-share、b-fraction |
| `math-templates.js` | 匯集題目 |
| `math-engine.js` | 亂數、組卷、配分、檢查、學生版資料 |
| `math-draw.js`、`math-layout.js`、`math-exam.{js,css,html}` | 繪圖、版面、操作 |
| `tests/math_oracle/*.mjs` | 獨立求解，只讀學生看得到的資料；不得 import 題目檔或引擎 |

## 題目範本

`template(id, topic, kind, evidence, build, codes?)`；`build(rng)` 回傳 `only(item)`、`pictured(figure, item)` 或 `group(context, figure, items)`（2–3 小題，**每小題不靠前一小題就能作答**，因為組卷可能只取前面幾題）。
`rng`：`int(min,max)`（含兩端）、`pick(array)`、`shuffle(array)`、`sample(array,n)`。只能用 `rng`，不可用 `Math.random`、日期。

`id`：`<topic>-<b|a|d|r><序號>`，例如 `b-cm-d1`。

每個主題至少要有 basic 3、applied 2、data 2、reason 2 個範本；每個範本要有 12 種以上看起來不同的題目（真的做不到時至少 4 種，並在註解說明）。

| kind | 意思 |
|---|---|
| basic | 概念與計算。不需要情境 |
| applied | 真實的生活情境，要決定怎麼算 |
| data | 從圖、表、月曆、尺、鐘面等**找出需要的資料**再回答；要有用不到的資料或需要判讀。只把數字換個地方放不算 |
| reason | 推理：檢查別人的說法、找出錯誤、符合多個條件、倒推、比較方案、說明理由 |

不可以把「12＋8」改寫成買水果就當成 data 或 reason。

item 一律用 `math-kit.js` 的函式產生；`rubric` 以 10 分寫，引擎會依題數換算，所以 `accepts`、`mistake`、`solution` **不可寫出分數**。
`solution` 是字串陣列（簡短想法與算式）；`mistake` 是孩子真的會犯的錯；`accepts` 說明其他也算對的寫法。

Response → Answer：
- `number {unit, equation?}`、`vertical {op,a,b}` → `number {value}`。題目裡有「（　　）」時不另外印答案線
- `numbers {units:[...]}` → `numbers {values:[...]}`，例：幾時幾分、幾公尺幾公分
- `compare {left,right}` → `compare {value}`（left、right 可為數或算式字串；只限二年級）
- `choice {options,multi,explain?}` → `choice {indexes}`；單選恰有一個正確選項
- `order {count}` → `order {values}`
- `coins {coins}` → `coinsum {target, example}`：任何總和等於 target 的圈法都對
- `fraction {}` → `fraction {numerator:1, denominator}`
- `draw {}` → `draw {example}`：畫圖題，`rubric` 要寫清楚怎樣算對

`work`：`none`、`small`、`large`，決定留白。

## 圖

圖是純資料 `{type, ...}`，由對應檔案的 `FIGURES[type](figure, {el, svg, repeat})` 畫成節點，`FIGURE_NAMES[type]` 是替代文字（不得含數量或答案）。黑白列印要清楚，不能只靠顏色分辨；雙欄時圖寬不超過 78 mm，整欄不超過 170 mm。
已有（在 `math-layout.js`）：`blocks {hundreds,tens,ones}`、`coins {coins}`、`coinsets {sets:[{label,coins}]}`、`rows {rows:[{label,count}],unit}`、`groups {groups,each}`、`array {rows,cols}`、`prices {items:[{name,price}]}`、`plans {plans:[{label,text}]}`、`table {head:[...], rows:[[...]]}`。
圖的比例要真的正確：長度、角度、鐘面指針、面積格子都要和答案一致。尺和線段用實際毫米。

## 範圍界線

- 每個主題的數不得超過 `math-topics.js` 的 `limit`（含過程中的數與選項）；年份、價錢另有註明者除外。
- 一年級：不出未知數（□）、不出兩步驟、不用 ＞＜；`a-split` 不用 ＋－ 符號；`a-add10`、`a-sub10` 的和與被減數不超過 10；`a-add18`、`a-sub18` 是 1–10 加 1–10 與反向；`a-calc2` 以橫式出題，二位數加二位數不進位、二位數加一位數可進位，減法不退位，60 以內；長度不用公分；時間只有整點與半點。
- 二年級上：二位數加法最多進位一次，減法被減數小於 100、最多退位一次。二年級下：三位數加法最多進位二次、減法最多退位一次。
- 兩步驟不寫併式、不連乘。分裝與平分不列除式、不用「除」。分數只有單位分數，分母以 2、4、8 為主，可到 12。容量、重量、面積只做直接、間接與個別單位比較，不用公升、公克、平方公分。
- 上學期主題不得用到下學期才教的概念。乘法主題只用該主題的乘數或被乘數。
- 用臺灣國小用語與繁體中文，一句話不超過 30 字；人名用 `KIDS`，不用「他／她」。情境不得假設家庭狀況或消費能力。

## 組卷

`generateMathExam({publisher, grade, level, count, units}, seed)`。`units` 例：`['1-3','2-1']`（學期－單元序）；`level`：`easy|mixed|medium|hard`，改變的是題型比例；`count`：10、20、30、40。
混合難度的比例是 basic 4、applied 3、data 2、reason 1。滿分 100，每題分數最多差 1 分，較後面的題目分數較高。
同一範本一卷最多 4 次，畫面內容不得相同。題目不夠時丟 `NOT_ENOUGH`，`maxCount` 是可用的最多題數。其他錯誤碼：`BAD_CONFIG`、`BAD_SEED`、`NO_UNITS`。
同設定與種子的結果逐字相同。`checkMathExam()` 必須回傳空清單才會產出。

## 教材對照來源（2026-12-25 查）

115 學年度各校公開的數學課程計畫；只取單元名稱、順序與範圍。每個組合的學校見 `QA.md`。同一學期三家的範圍相近，主題的 `limit` 取三家都教過的範圍（南一二上教到 300，仍以 200 為限）。
