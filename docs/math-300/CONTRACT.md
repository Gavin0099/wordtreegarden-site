# MATH-300 第二輪資料合約（schema 2，2026-12-26 加三、四年級）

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
| `math-questions-3-number.js` | 三年級數與計算：c-n10000、c-line、c-add4、c-mul1、c-div1、c-div2、c-twostep |
| `math-questions-3-part.js` | 三年級分數、小數、關係、資料：c-frac、c-fracadd、c-dec、c-inverse、c-rule、c-table |
| `math-questions-3-measure.js` | 三年級量與圖形：c-mm、c-angle、c-area、c-ml、c-kg、c-circle、c-time |
| `math-questions-4-number.js` | 四年級數與計算：d-big、d-mul、d-div、d-muldiv、d-mix、d-twostep、d-simple、d-round |
| `math-questions-4-part.js` | 四年級分數、小數、規律、統計：d-frac、d-fracadd、d-eqfrac、d-dec2、d-decmul、d-pattern、d-chart |
| `math-questions-4-shape.js` | 四年級量與圖形：d-angle、d-tri、d-quad、d-area、d-volume、d-km、d-time |
| `math-figures-upper.js` | 三、四年級的圖 |
| `math-templates.js` | 匯集題目 |
| `math-engine.js` | 亂數、組卷、配分、檢查、學生版資料 |
| `math-draw.js`、`math-layout.js`、`math-exam.{js,css,html}` | 繪圖、版面、操作 |
| `tests/math_oracle/*.mjs` | 獨立求解，只讀學生看得到的資料；不得 import 題目檔或引擎 |
| `tests/math_oracle/upper/<主題>.mjs` | 三、四年級每個主題一個求解檔 |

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
- 三、四年級：`fraction {form:'fraction'|'mixed', unit}` → `fraction {whole?, numerator, denominator}`（`fracItem`；不約分，分母用題目給的）；`decimal {unit}` → `decimal {value:'3.5'}`（`decimalItem`，值一律用 `dec()` 產生的文字）；`numbers {units, labels:['商','餘數']}`（`divItem`）；`vertical` 可用 `+ - × ÷`，`a`、`b` 可以是小數文字，`÷` 的答案是 `numbers [商, 餘數]`
- 分數在文字裡寫成 `F(3,4)`＝`[3/4]`、`F(3,4,1)`＝`[1 3/4]`，考卷會畫成上下的分數。題目、選項、表格、想法都可以用
- `draw {}` → `draw {example}`：畫圖題，`rubric` 要寫清楚怎樣算對

`work`：`none`、`small`、`large`，決定留白。

## 圖

圖是純資料 `{type, ...}`，由對應檔案的 `FIGURES[type](figure, {el, svg, repeat})` 畫成節點，`FIGURE_NAMES[type]` 是替代文字（不得含數量或答案）。黑白列印要清楚，不能只靠顏色分辨；雙欄時圖寬不超過 78 mm，整欄不超過 170 mm。
已有（在 `math-layout.js`）：`blocks {hundreds,tens,ones}`、`coins {coins}`、`coinsets {sets:[{label,coins}]}`、`rows {rows:[{label,count}],unit}`、`groups {groups,each}`、`array {rows,cols}`、`prices {items:[{name,price}]}`、`plans {plans:[{label,text}]}`、`table {head:[...], rows:[[...]]}`。
圖的比例要真的正確：長度、角度、鐘面指針、面積格子都要和答案一致。尺和線段用實際毫米。

三、四年級的圖（`math-figures-upper.js`，單位毫米，比例都要真的正確）：
- `numberline {ticks, labels:[{at,text}], marks:[{at,text}], width?}`：`at` 是第幾格；`marks` 是箭頭和代號
- `fractionbars`／`fractioncircles {items:[{label, wholes, of, shaded}]}`；`hundred {items:[{label, shaded}]}` 百格圖
- `mmruler {from, to, items:[{label, from, to}]}`：尺的頭尾是公分，物品頭尾是毫米；實際大小
- `angles {items:[{label, degrees, turn?, arm?}]}`；`protractor {from, to}`：兩邊的方向，從右邊逆時針的度數
- `polygons {items:[{label, points, sides:[{at,text,inside?}], ticks:[[at,條數]], right:[頂點], angles:[{at,text}]}]}`：`at` 邊是頂點 at 到 at+1
- `lines {items:[{label, width, height, lines:[{from,to,name,dx,dy}], right:[[x,y,方向]]}]}`；`circles {items:[{label, r, lines:[{kind, angle, to?, name?}], center?, text?}]}`
- `beakers {items:[{label, max, step, major, amount}]}`（毫升）；`scales {items:[{label, max, step, major, value}]}`（公克）
- `barchart`／`linechart {title, unit, step, max, start?, items:[{label, value}]}`；`value:null` 留給孩子畫
- `route {places, sizes, texts}`；`tape {rows:[{label, parts:[{size, text, shade?}]}]}`；`tilepattern {items:[{label, cells, half?, dark?, size?}]}`；`half` 是只畫半格（三角形）的位置
- 也可用既有的 `cubes {items:[{label, cells:[[x,y,z]]}]}`、`clock`、`clocks`、`array`、`table`、`prices`、`plans`、`blocks`

## 範圍界線

- 每個主題的數不得超過 `math-topics.js` 的 `limit`（含過程中的數與選項）；年份、價錢另有註明者除外。
### 一、二年級
- 一年級：不出未知數（□）、不出兩步驟、不用 ＞＜；`a-split` 不用 ＋－ 符號；`a-add10`、`a-sub10` 的和與被減數不超過 10；`a-add18`、`a-sub18` 是 1–10 加 1–10 與反向；`a-calc2` 以橫式出題，二位數加二位數不進位、二位數加一位數可進位，減法不退位，60 以內；長度不用公分；時間只有整點與半點。
- 二年級上：二位數加法最多進位一次，減法被減數小於 100、最多退位一次。二年級下：三位數加法最多進位二次、減法最多退位一次。
- 乘法只到 10 × 10（N-2-7）；`b-teen` 例外：11–19 只乘 2 或 3，用連加就能算（N-2-6），不用直式，只給翰林和南一；不用減法驗算加法（R-2-4）；日期不問間隔幾天、滿幾年（N-2-14）。
- 兩步驟不寫併式、不連乘。分裝與平分不列除式、不用「除」。分數只有單位分數，分母以 2、4、8 為主，可到 12。容量、重量、面積只做直接、間接與個別單位比較，不用公升、公克、平方公分。
- 上學期主題不得用到下學期才教的概念。乘法主題只用該主題的乘數或被乘數。
- 用臺灣國小用語與繁體中文，一句話不超過 30 字；人名用 `KIDS`，不用「他／她」。情境不得假設家庭狀況或消費能力。

### 三年級
- 運算與選項都不超過主題的 `limit`。三年級不寫併式（一個算式只有一步，連乘也分兩步寫）、不用括號、不用「概數」「四捨五入」；估算只說「大約」，用整百或整千。
- `c-add4`：三、四位數加減，可多次進退位，和不超過 9999。`c-mul1`：二、三位數乘以一位數。`c-div1`：二位數除以一位數，商是一位數，可有餘數；先不寫長除直式，用橫式或分的情境。`c-div2`：二、三位數除以一位數的直式。
- `c-twostep`：連乘、加與除、減與除；分步列式。`c-inverse`：被乘數、乘數、被除數、除數未知與驗算。
- 分數：同分母，分母不超過 12，數與結果不超過 2，只用真分數和假分數的寫法，**不用帶分數、不約分、不提等值分數**。`c-frac` 只做認識、累加與比較，不寫加減算式；`c-fracadd` 才做加減。
- 小數：一位小數，不做乘除。毫米和公分可以對應 0.1。
- `c-angle`：直接比較角的大小、直角、比直角大或小、正方形與長方形的邊和角；**不用度數**。`c-area`：平方公分的點數、半格、切割拼湊與估測，**不用長乘寬的公式**。`c-circle`：圓心、半徑、直徑與圓規。
- `c-mm`、`c-ml`、`c-kg`：兩個單位的換算、比較、加減（複名數），不用小數表示。`c-time`：1 日 24 時、1 時 60 分、1 分 60 秒；同單位的加減與簡單換算，24 時制可用；時、分複名數加減不進位也不退位（N-3-17），跨整點與跨日留到四年級。
- `c-line`：整數數線的報讀、標示、加減；數線從 0 開始（N-3-11）。`c-table`：一維、二維表格的報讀與說明。`c-rule`：一維的圖形與數字規律。
### 四年級
- `d-big`：八位數以內的讀寫、位值、換算、比較、以「萬」為單位的加減。大數用「3 萬 4500」或 `34500`，不加逗號。`d-round`：無條件進入、無條件捨去、四捨五入到指定位數，再估算。
- `d-mul`：四位數乘以一位數、二到四位數乘以二位數。`d-div`：四位數除以一位數、二到四位數除以二位數，與除的應用。`d-muldiv`：三位數乘以三位數、除以三位數，末位是 0 的乘除。
- `d-twostep`：剛好兩步，兩步都是乘或除；整除、除數最多兩位。分步列式或併式都給分。
- `d-mix`：把兩步驟寫成一個算式，括號先算、先乘除後加減、由左往右；最多三個數。`d-simple`：用加減乘除的規律換順序簡化（連加減、連乘除、湊整百整千），不用分配律的名稱。
- 角度 0 到 360 度，5 或 1 度為單位；旋轉角說明順時針或逆時針。`d-tri`：等腰、正、直角、銳角、鈍角三角形與全等；**不用內角和 180 度**（五年級）。`d-quad`：垂直、平行，正方形、長方形、平行四邊形、菱形、梯形。
- 分數：同分母的加減與整數倍，可用帶分數與假分數，**不約分**，分母不超過 20。`d-frac` 只做互換、比較、數線；數線的分母是 5 以內或 10（N-4-8）。`d-eqfrac`：等值分數、簡單異分母（一個分母是另一個的倍數）的比較與加減、分母 10 或 100 與小數互換。
- `d-dec2`：二位小數的比較、換算、加減；數線只標一位小數（N-4-8）。`d-decmul`：一、二位小數乘以一位或二位整數。小數不做除法。
- `d-area`：正方形、長方形的周長與面積公式、複合圖形、平方公尺與平方公分。`d-volume`：以 1 立方公分積木點數，**不用體積公式**。`d-km`：公里、公尺的換算、比較、加減。`d-time`：複名數加減、跨午、跨日、兩時刻之間的時間。
- `d-pattern`：二維的圖形或數字規律、奇數偶數的加減乘；不列代數式。`d-chart`：長條圖、折線圖的報讀與畫長條圖。

## 組卷

`generateMathExam({publisher, grade, level, count, units}, seed)`。`units` 例：`['1-3','2-1']`（學期－單元序）；`level`：`easy|mixed|medium|hard`，改變的是題型比例；`count`：10、20、30、40。
混合難度的比例是 basic 4、applied 3、data 2、reason 1。滿分 100，每題分數最多差 1 分，較後面的題目分數較高。
同一範本一卷最多 4 次，畫面內容不得相同。題目不夠時丟 `NOT_ENOUGH`，`maxCount` 是可用的最多題數。其他錯誤碼：`BAD_CONFIG`、`BAD_SEED`、`NO_UNITS`。
同設定與種子的結果逐字相同。`checkMathExam()` 必須回傳空清單才會產出。

## 教材對照來源（2026-12-25 查）

115 學年度各校公開的數學課程計畫；只取單元名稱、順序與範圍。每個組合的學校見 `QA.md`。同一學期三家的範圍相近，主題的 `limit` 取三家都教過的範圍（南一二上教到 300，仍以 200 為限）。
