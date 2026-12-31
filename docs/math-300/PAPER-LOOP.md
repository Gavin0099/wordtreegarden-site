# 紙本批改與再測：離線原型規格

EDU-NEXT-10H-R7、EDU-NEXT-24H-R10，Issue #15、#152。**這是離線原型，不在正式站，不存檔、不連網。** 只用合成的家庭與孩子。程式在 `prototypes/math-loop/` 與 `prototypes/practice-desk/`，建站程式不會收進去。

一份考卷 → 家長逐題批改 → 列出要複習的能力 → 用同單元的新題出再測卷 → 再批改 → 更新狀態。

## 試點單元

### 三年級

三年級「兩步驟的計算」（主題 `c-twostep`，課綱 N-3-7）。只開放單元裡只有這個主題的版本：南一三下第 4 單元、翰林三下第 5 單元。康軒三下第 7 單元同時含「乘除互逆」，還沒有建立對應，所以拒絕。

領綱 N-3-7：「解題：兩步驟應用問題（加減與除、連乘）。連乘、加與除、減與除之應用解題。不含併式。」備註：「乘除混合、連除在四年級（N-4-3）。」

| 能力 | 題型 | 先要會 |
| --- | --- | --- |
| `chain` 連乘兩步 | b1、a1 | — |
| `share` 先合起來或扣掉，再平均分 | b2、b3、a2、a3、r1 | — |
| `table` 從表格選出需要的數，再分兩步算 | d1、d2 | `share` |
| `back` 從分配結果倒推原來的數量 | r2 | `share` |

`r3`（比較兩個除法）仍會出現在考卷，但它只有兩個一步驟除法，不屬於 N-3-7，所以不用來判斷能力。

單元外的先備：四位數以內的加減 `c-add4`（N-3-2）、乘以一位數 `c-mul1`（N-3-3）、除以一位數 `c-div2`（N-3-5）。三個版本都在這個單元之前教過，測試會檢查順序。

### 四年級

四上第 8 單元，三家都開放（主題 `d-mix`、`d-twostep`，課綱 N-4-3、R-4-1）。

| 能力 | 題型 | 先要會 |
| --- | --- | --- |
| `total` 先求總數再分 | `d-twostep` b1、a1、r3 | `chain` |
| `unit` 先求一份再求幾份 | `d-twostep` b3、a3 | `share` |
| `twice` 連除 | `d-twostep` b2、a2、a4、r1 | `share` |
| `pick` 從表中選數再分兩步 | `d-twostep` d1、d2 | `table`、`unit`、`twice` |
| `order` 寫成一個算式、運算順序 | `d-mix` b1～b5、r1、r2；`d-twostep` r2 | — |
| `mixed` 併式的應用題 | `d-mix` a1、a2、d1 | `share`、`order` |

先備順序跨年級，正式定義以 `skills.mjs` 為準。全部是固定規則，沒有使用 AI 模型。

### 建議清單

`suggest(scope, grade)` 只根據答錯的題列出建議，每一條都附依據題號：

- `retest`：有答錯，換新題再測。
- `check`：同一種能力錯 2 題以上，而它的先備能力還沒有紀錄，先確認。
- `first`：同上，但先備能力也在待複習，先練這個。

先備能力排在它後面的能力之前。訊息只說「錯了幾題、哪個還沒確認」，不說原因。

## 今日計畫與週報

`prototypes/practice-desk/`，只用合成資料，不存檔。輸入是國語錯題、數學批改紀錄與閱讀完成紀錄的現有格式，不另立資料格式。

- 今日計畫：國語錯詞、數學再測、閱讀一篇。每項附依據；家長能選少、一般、多，也能取消任一項。數學考卷固定 10 題，份量改變的是一次練幾種能力。
- 週報：最近七個台北日。數學的對錯算在**批改那天**；沒批改的只列題數，不算對也不算錯，整週都沒批改就寫「尚未評估」。對錯合計不到 10 題不算答對率。
- 讀不到的科目寫「讀不到」，不當成零。

## 批改

每題只有四種記號：`right` 對、`wrong` 錯、`partial` 部分對或說明待確認、`unmarked` 還沒批改。只有 `right` 和 `wrong` 是證據；`partial` 與 `unmarked` 不算對也不算錯。

## 能力狀態

依考卷建立的先後，只看每一題**第一次批成對或錯**的那一次。同一題重印或重做不算新證據；上次沒批改的題，後來批改了仍算。

| 狀態 | 條件 |
| --- | --- |
| `unassessed` 尚未評估 | 沒有對或錯的證據 |
| `review` 待複習 | 答錯過，而且最後一份有答錯的考卷之後，新題答對還不到 2 題 |
| `retested` 再測答對 | 答錯過，最後一份有答錯的考卷之後，新題答對至少 2 題 |
| `seen` 目前都答對 | 有答對，沒有答錯 |

沒有「精熟」狀態：這個原型沒有隔日證據。改批改會重新計算，狀態可以退回。狀態只說「哪一種題要再練」，不推測粗心或原因。

## 再測卷

用現有的 `generateMathExam`，不改引擎、題數、配分和難度比例。固定 10 題，依序試原本的難度、混合、進階、挑戰，換種子找到符合條件的一份：

- 每個要練的能力至少有 1 題。
- 每一題都沒有在這個孩子之前的考卷出現過（比對題目、圖、表與選項，不比編號或種子）。
- 所有題型與版本都在對應表裡。

找不到就回報 `NOT_ENOUGH`，不放寬條件。

## 介面

`skills.mjs`

```js
export const PILOT      // {topic:'c-twostep', grade:3, code:'N-3-7', source:'https://…', units:{'nan-yi':'2-4','han-lin':'2-5'}, before:['c-add4','c-mul1','c-div2']}
export const SKILLS     // 凍結陣列 [{id, name, needs:[skillId], why}]，順序為 chain, share, table, back
export const TEMPLATE_SKILLS // 凍結物件 {templateId: {version, skill: skillId|null, why}}，11 種都要有；r3 的 skill 是 null
export function skillOf(templateId, version) // 回傳 skillId 或 null；不在表中或版本不同丟 LoopError('UNMAPPED')
export function checkSkills(skills, map) // 回傳問題字串陣列：重複編號、needs 指向不存在的能力、循環、對應到不存在的能力、沒有題型的能力、缺 why
export class LoopError extends Error // .code
```

`loop.mjs`

```js
export function createDesk({now = () => Date.now()} = {})
```

回傳的 desk 只在記憶體裡。錯誤一律丟 `LoopError`，`code` 如下。

| 方法 | 行為 |
| --- | --- |
| `signIn({account, children:[{id,name}], expiresAt})` | 開始合成登入，清掉目前選的孩子。`expiresAt` 是毫秒。不同帳號的資料互相看不到；同帳號再登入看得到原資料 |
| `signOut()` | 之後所有操作都是 `NO_SCOPE` |
| `selectChild(id)` | 回傳 `scope`（不透明物件）。不屬於這個帳號丟 `NO_CHILD`。每次切換、登入、登出都讓舊 scope 失效 |
| `start(scope, {publisher, grade=3, level='mixed', seed})` | 出第一份 10 題，存成收據，回傳收據。版本不在 `PILOT.units` 丟 `UNSUPPORTED`。同一孩子同一份考卷（同設定同種子）再叫一次，回傳原收據，不新增 |
| `papers(scope)` | 這個孩子的收據，依建立順序 |
| `exam(scope, receiptId)` | 用設定和種子重新產生考卷，和出卷當時的整份內容（題目、答案、題型與引擎版本）比對；有任何不同就丟 `STALE_VERSION`，不拿新版答案批改舊考卷。`grade` 要改批改結果前也做同樣的檢查。回傳引擎的考卷物件 |
| `grade(scope, receiptId, marks, revision)` | `marks` 是 `{題號:記號}`，題號 1～10，可以只給一部分，沒給的維持原樣。`revision` 要等於收據目前的 revision，否則：內容和目前相同就當成重送、直接回傳現況；內容不同丟 `CONFLICT`。題號或記號不合法、空物件丟 `BAD_MARK`，而且什麼都不改。成功後 revision 加 1，並在 `history` 留下修改前的整份記號。內容沒有改變時 revision 不變 |
| `status(scope, grade=3)` | `[{id, name, state, right, wrong, since, reasons}]`，依 SKILLS 順序。right／wrong 是證據題數，`since` 是最後一份有答錯的考卷之後新題答對的題數（沒有答錯過為 0），`reasons` 是 `[{receiptId, number, mark}]` |
| `retest(scope, {skills, seed, grade})` | `skills` 省略時用所有 `review` 的能力。沒有要複習的能力丟 `NOTHING_TO_REVIEW`；不認得的能力丟 `UNMAPPED`。沿用最近一份考卷的版本。找到就存成收據回傳，收據的 `targets` 是要練的能力；找不到丟 `NOT_ENOUGH`。`seed` 是 8 位十六進位的起點，同樣輸入得到同樣結果 |

所有帶 scope 的方法先檢查：沒登入或 `now() >= expiresAt` 丟 `NO_SCOPE`；scope 不是最新的那一個丟 `STALE_SCOPE`。

收據（凍結的複本，改它不影響內部資料）：

```js
{id, createdAt, markedAt:{1:時間,…}, examId, config, seed, engineVersion, targets:[skillId], revision, marks:{1:'unmarked',…}, history:[marks],
 items:[{number, templateId, templateVersion, skill}], student}   // student = JSON.stringify(studentView(exam))，不含答案
```

`examId` 只是短雜湊，不能當身分或防竄改證明；比對用出卷當時的整份考卷，含答案。那份內容只留在內部，不放進收據。

### EDU-NEXT-12H｜#177 與 #196 的相容性

在 `de34cbf3` 用 #177（`a87c48b6`）的三、四年級試點設定逐卷比較兩版引擎。三年級兩家、四年級三家各跑混合 10 題，種子取 1～50 並轉為八位十六進位。250 份卷的 `blocks`（含答案）逐份一致。這項比對只涵蓋試點，#192 調整的五、六年級沒有開放批改。

南一三下第 4 單元、種子 `00000001` 的卷號從 `M3-e01a0fa7` 變成 `M3-213cf170`。舊版用種子和設定編號，#196 改用出卷內容編號。即使題目相同，換號後仍會拒絕拿新版重印或批改舊卷。反過來，即使編號相同，只改解題步驟、題幹或答案也會拒絕。原型只支援當次分頁內的收據，沒有跨版本匯入舊卷的入口。

同一份卷給兩個孩子時，兩人有各自的收據。回到同一孩子重印，今日計畫與週報只計原收據。見 `tests/math_loop_unit.mjs` 與 `tests/practice_desk_unit.mjs` 的回歸案例。紙筆作答及家長實際批改仍待真人驗收。

其他錯誤：種子格式不對丟 `BAD_SEED`，找不到考卷丟 `NO_PAPER`，合成帳號格式不對丟 `BAD_ACCOUNT`，出題引擎的其他錯誤丟 `ENGINE_ERROR`。畫面對這些顯示「操作沒有完成」。

## 執行與檢查
```text
python -m http.server 8080 --bind 127.0.0.1      # 開 http://127.0.0.1:8080/prototypes/math-loop/index.html
node --test tests/math_loop_unit.mjs tests/math_loop_grade4_unit.mjs tests/practice_desk_unit.mjs
python -X utf8 tests/math_loop_e2e.py chrome|webkit
```

在 Windows 上，內建伺服器可能把 `.mjs` 送成錯的類型，畫面就沒有反應；測試程式已自己指定類型。

## 還沒做，也不能假設已經可以做
- 正式儲存、跨裝置同步、家庭與孩子身分。資料要存什麼、存多久、怎麼刪，要 owner 先決定。
- 前置能力的順序由 AI 依題型結構訂出，沒有教師確認，也沒有孩子實測。
- 「再測答對」只代表兩題新題答對，不是精熟。這個門檻同樣沒有實測依據。
- 登入過期時，還沒儲存的批改不會保留，畫面會說明。

## 要 owner 決定：批改紀錄要不要留

目前是「關掉就沒有」。三個選項，建議先做 B 的試用，不做 C：

| | A 不保存（現況） | B 只存在這台裝置 | C 家庭同步 |
|---|---|---|---|
| 家長得到什麼 | 當場批改、當場再測 | 隔天、隔週也能再測 | 換手機也看得到 |
| 會存什麼 | 無 | 種子、設定、題型與引擎版本、題號的對錯、日期、內容指紋。不存題目全文、照片、孩子姓名 | 同 B，另加家庭與孩子識別碼 |
| 保留多久 | 分頁關閉為止 | 建議 180 天，到期自動刪；最多 60 份 | 要另訂 |
| 刪除與匯出 | 不需要 | 單份刪除、全部刪除、匯出成檔案 | 另加刪除帳號時的處理 |
| 隔離 | 分頁內 | 依登入身分與孩子分開，和錯題本相同做法 | 要資料庫權限規則 |
| 要改什麼 | 無 | 一個新的本機資料格式 | 資料庫、同步、隱私說明，都要另外核准 |

不論選哪個：

- **舊考卷重現**：題庫改版後，用種子可能產生不同的題或答案。指紋不符就只顯示當時的對錯，不重印、不批改、不更新能力狀態。
- **要重印舊考卷**就得存題目全文，實測一份約 7 KB，60 份約 400 KB，而且題目有錯也會跟著留下；建議不做，請家長留 PDF。
- 儲存失敗要說失敗，畫面上的批改不能不見。
- 「再測答對」仍然只是兩題新題答對，不寫成精熟。
