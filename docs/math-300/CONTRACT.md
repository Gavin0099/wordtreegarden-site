# MATH-300 第一輪資料合約（schema 1，凍結於 2026-12-25）

規格來源：Issue #152。本文件是各工作線的共同介面；改欄位前先改這裡。

## 檔案與負責範圍

| 檔案（`edu-hub/site/`） | 內容 | 工作線 |
|---|---|---|
| `math-curriculum.js` | 131 碼索引，純資料 | A |
| `math-engine.js` | 亂數、組卷、檢查、學生版資料 | B |
| `math-templates.js` | 原創題目與評分 | C |
| `math-layout.js`、`math-exam.js`、`math-exam.css`、`math-exam.html` | 版面與操作 | D |
| `tests/math_oracle.mjs` | 獨立求解，不得 import 引擎的計算或 template | E |

全部是 ES module、不連網、不寫入儲存空間、不送出考卷內容。

## 範本

```
{ id:'T02-a1', version:1, family:'T02', grade:1, unit:'g1-addsub', kind:'basic'|'applied'|'literacy',
  curriculumCodes:[...], prerequisiteCodes:[...], evidence:'看得到的能力',
  build(rng) -> { context:string|null, figure:Figure|null, items:Item[] } }
```

`rng`：`int(min,max)`（含兩端）、`pick(array)`、`shuffle(array)`（回傳新陣列）、`sample(array,n)`。

`MATH_UNITS`：`[{id, grade, name, codes:[...]}]`。使用者勾選「已學單元」；範本的 `curriculumCodes` 與 `prerequisiteCodes` 必須全部包含在所選單元的 `codes` 聯集內才能使用。

## Item

```
{ prompt, figure?:Figure, response:Response, answer:Answer, points,
  rubric:[{points, desc}], solution:[string], accepts:string, mistake:string, work:'none'|'small'|'large' }
```

`rubric` 配分合計等於 `points`。基礎與應用每題 10 分；素養題組每題組 3 小題、每小題 5 分，
小題彼此獨立，單元模式只取前 2 小題。

Response：
- `{type:'number', unit:string, equation?:true}`：填一個數；`equation` 表示要留列式的地方。
- `{type:'vertical', op:'+'|'-', a, b}`：直式計算，留格子。
- `{type:'compare', left, right}`：中間填 ＞、＜ 或 ＝（只限二年級）。
- `{type:'choice', options:[string], multi:boolean, explain?:true}`：圈選；`explain` 加一行說明理由。
- `{type:'order', count:number}`：依序填 `count` 個數。
- `{type:'coins', coins:[number], explain?:false}`：在印出的硬幣上圈選。

Answer：
- `{kind:'number', value}`
- `{kind:'compare', value:'>'|'<'|'='}`
- `{kind:'choice', indexes:[number]}`：從 0 起，遞增；`multi` 時要全部圈出。
- `{kind:'order', values:[number]}`
- `{kind:'coinsum', target, example:[number], differentFromPrevious?:true}`：任何總和等於 `target` 的子集合都對；
  `differentFromPrevious` 表示必須和前一小題的圈法不同（各面額枚數不同）。

## Figure（只由資料畫圖，不含答案文字）

- `{type:'blocks', hundreds, tens, ones}`：位值積木。
- `{type:'coins', coins:[number]}`：1、5、10、50、100、500、1000。100 以上畫成紙鈔。
- `{type:'coinsets', sets:[{label, coins}]}`
- `{type:'rows', rows:[{label, count}], unit}`：每列畫 `count` 個圖示，不印出數字。
- `{type:'groups', groups, each}`：`groups` 圈，每圈 `each` 個點。
- `{type:'array', rows, cols}`：行列排列的點。
- `{type:'prices', items:[{name, price}]}`：價目牌，價格單位是元。
- `{type:'plans', plans:[{label, text}]}`：方案卡。

圖的替代文字只說明圖的種類，不得說出數量或答案。

## 組卷

`generateMathExam({grade, mode, units}, seed)` 回傳凍結（deep freeze）的 exam：

```
{ schema:1, engineVersion:'math-r1.0', examId, seed, config:{grade, mode, units(排序後), difficulty:'standard'},
  title, totalPoints:100, mix:{basic, applied, literacy},
  blocks:[{ blockId, templateId, templateVersion, family, unit, kind, curriculumCodes, performanceCodes, evidence,
            context, figure, items:[{ id:'q1', number:1, ...Item }] }] }
```

- `seed`：8 位小寫十六進位字串。同 `config`＋`seed` 的結果必須逐字相同。
- 題號跨題組連續。順序：基礎、應用、素養。
- `mode:'unit'`：基礎 6 題 60 分、應用 3 題 30 分、素養 1 題組（前 2 小題）10 分，共 11 小題。
- `mode:'mixed'`：基礎 4 題 40 分、應用 3 題 30 分、素養 2 個不同範本題組（各 3 小題）30 分，共 13 小題。
- 所選單元輪流取題；同一範本在一卷最多 2 次，且可見內容不得相同；素養範本最多 1 次。
- 不足時丟出 `MathExamError`，`code` 為 `BAD_CONFIG`、`BAD_SEED`、`NO_UNITS`、`NOT_ENOUGH`（`missing:{kind, needUnits:[...]}`），不得少題或湊題。
- `checkMathExam(exam)`：回傳問題清單；引擎產出前必須為空。
- `studentView(exam)`：只留 `context, figure, prompt, response, points, number, id, work` 與卷首資料；
  不得含 `answer`、`solution`、`rubric`、`accepts`、`mistake`、`evidence`、`seed`。學生卷只能用這份資料畫。

## 年級界線（教育部附件原文核對，2026-12-25）

一年級：數不超過 100；加減只用 1–10 與 1–10 的加法及反向減法，可含 0；不出未知數、不出兩步驟、不用 ＞＜ 符號；錢幣限 1、5、10、50、100 元。
二年級：數不超過 1000；加法最多二次進位、減法最多一次退位；兩步驟限加減、加乘、減乘，不併式、不連乘；不列除式、不用「除」這個字；未知數可用 □。
