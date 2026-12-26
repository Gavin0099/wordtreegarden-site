# 本課原創短文：品質審查紀錄

範圍：`edu-hub/site/context-exam-lesson-stories.js` 的 194 篇網站原創短文（一到六年級上學期）。

`reviews.json` 每篇一筆：

| 欄位 | 意思 |
|---|---|
| `text`、`readings` | 審查時的標題加內文、注音的雜湊。改了任何一個字或注音，紀錄就失效 |
| `changed` | 這一輪有沒有修改 |
| `writer` | 目前版本由誰寫 |
| `reviews` | 誰審過、六個面向是否通過 |
| `rounds` | 退稿重寫幾次 |
| `found` | 初審發現的問題（原句與理由） |

六個面向：`natural` 自然度、`level` 年級適切、`story` 故事完整、`fact` 常識、`fused` 生字融合、`whole` 整體可用。標準與寫法見 `.agents/skills/wordtreegarden-context-exam/SKILL.md`。

## 這一輪怎麼審（2026-12-26）

1. 初審只看文章，不給必用生字，避免因為「有放到字」就放行。
2. 不合格的重寫。程式先檢查必用生字、字數與句長，再交給另一個工作階段盲審，沒過就再改。
3. 寫的人不能核准自己的稿：
   - `codex-writer` 寫的，由 `codex-blind-reviewer`（同一個模型，不同工作階段，看不到作者與生字）與 `claude`（不同模型）審。
   - `claude` 寫或改過的，只由 `codex-blind-reviewer` 審，`claude` 不列為審查者。
4. 定稿後才標注音。多音字由另一個工作階段依上下文逐字標，再和原有注音、教育部《重編國語辭典修訂本》對照。每個多音字都要有注音。

## 還沒有做的事

- 這些都是 AI 審查。**老師與孩子試讀還沒有做**，不能當成教師核可。
- 實體手機與印表機沒有測。

## 檢查

- `node --test tests/story_quality.mjs`：每篇都有對得上目前文字的獨立審查（CI 會跑）。
- `python -X utf8 tools/story_quality.py coverage <lesson-catalog.js>`：必用生字沒有漏。課次字表不放進 repo，所以只能在本機跑。
