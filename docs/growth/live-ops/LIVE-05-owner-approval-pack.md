# LIVE-05｜Owner 一次審閱與發布交接

狀態：**APPROVAL_REQUIRED；發布 HOLD**。本包是第一組粉專配對草稿，沒有排程或發布。工作項 `fb004_zh_exam_review`；[packet-01](../content-packets/packet-01-zh-exam-review.md) SHA-256：`660a2333fc1489b31a84a62a8f1007b4295c55a1fbef61f0345566e5cdae6b96`。內容或素材版本變更後須重新核對並取得對應核准。

## 共同條件與素材

這組比較主文連結與首則留言連結。兩臂使用同一粉專、素材、內文、CTA、落地頁與等長觀察窗。沿用週三／週日 20:30 的節奏，這一組建議選相鄰兩週同為週三，讓相近內容間隔一週。**提議時段**為 2027-01-06（三）20:30 `fb004_body`、2027-01-13（三）20:30 `fb004_comment`，皆為 Asia/Taipei，實際排程待核准。沿用直達國字練習紙的落地設定。2026-12-31（含）以前大型社團曝光維持 HOLD。 [配對 run sheet](../social-experiments/paired-run-sheets.md)

兩臂相隔一週，觸及與使用量可能受不同週次的時間效應及同一受眾的重複曝光影響。配對結果定位為**探索性方向比較（非隨機 A/B 因果推論）**。

兩臂使用 LIVE-04 已交付的同一組 1080 × 1350 PNG，固定 A → B → C 順序及下列替代文字。成品版本、素材權利與檢查結果可回查 LIVE-04 收據。[成品清冊](LIVE-04-ready-assets-qa.md#成品清冊) · [逐張 QA](LIVE-04-ready-assets-qa.md#逐張-qa) · [發布交接](LIVE-04-ready-assets-qa.md#發布交接) · [社群圖卡規範](../../../.agents/skills/wordtreegarden-design-system/references/social-cards.md) · [Issue #24 R5 收據](https://github.com/Gavin0099/wordtreegarden-site/issues/24#issuecomment-8022410696) · [#551 交接紀錄](https://github.com/Gavin0099/english-vocab-trainer/issues/551#issuecomment-8022442376)

| 順序 | PNG 檔名 | SHA-256 | 替代文字 |
| --- | --- | --- | --- |
| A | `01-pick-a-small-group.png` | `aa54d56b91d7fccf205bb21b167125e55001ace8aad94d15498cd287ab09e28b` | 期末先挑一小組生字。請孩子先念一次、再寫一次。念不準的做記號，寫不出的留下來練習。 |
| B | `02-stroke-order.png` | `552aea8b06e971bb4d96bae5c9b5fe68fb2863f7b7dd52d095c91c88fa64f094` | 同一組字分開練讀音和字形。看「火山」，念出「火」並對照 ㄏㄨㄛˇ。聽到「山林」的「林」，先寫，再看筆順。 |
| C | `03-review-tomorrow.png` | `eabbb15a288ef00c9dd4d42ae7661d5e3e8e6a11c2fa1b0eb9c09736f81b310c` | 隔天再測昨天卡住的字。孩子卷依序是「火山、山林」兩題注音填空，完成後用家長答案核對。 |

同一 Owner 審閱版次包含上列三張成品、順序、替代文字、權利與 QA 收據，以及本包正文、候選 URL、首則留言及 FAQ。packet SHA-256 用於核對文案來源，PNG 則以上表逐檔雜湊為準。LIVE-04 的 390px QA 採 Chromium 驗證，真機、LINE 與實體紙本仍待驗證。

兩條候選網址已在 [LIVE-02](LIVE-02-utm-attribution-closure.md) 以 registry 和原始 `measure.js` 對帳；這只證明離線參數保留，不證明發布或 GA4 入帳。

## A｜`fb004_body` 主文完整稿

```text
快期末了，孩子有些生字念得出來、寫不出來，該先練哪幾個？

我會先挑一小組，請孩子念一次、寫一次。念不準的做個記號，寫不熟的留下來看筆順。隔天只回頭練卡住的字，複習清單就短很多。

想把那幾個字排成一張紙，可以用字樹花園的國字練習紙。免費，做練習紙免登入。
https://wordtreegarden.com/tools/chinese-worksheet/?openExternalBrowser=1&utm_source=facebook&utm_medium=social&utm_campaign=202701_fb004_candidate&utm_content=fb004_body

#國語複習 #國字練習
```

此臂不加首則留言。

## B｜`fb004_comment` 主文完整稿

```text
快期末了，孩子有些生字念得出來、寫不出來，該先練哪幾個？

我會先挑一小組，請孩子念一次、寫一次。念不準的做個記號，寫不熟的留下來看筆順。隔天只回頭練卡住的字，複習清單就短很多。

想把那幾個字排成一張紙，可以用字樹花園的國字練習紙。免費，做練習紙免登入。

#國語複習 #國字練習
```

首則留言僅有以下一條網址；不加其他文字或連結，且須獨立核准：

```text
https://wordtreegarden.com/tools/chinese-worksheet/?openExternalBrowser=1&utm_source=facebook&utm_medium=social&utm_campaign=202701_fb004_candidate&utm_content=fb004_comment
```

## FAQ 回覆草稿｜每則回覆獨立核准

- 問：一定要選課，或一定要登入嗎？答：可以選「自訂生字」，輸入這次想練的字。做練習紙和自訂國語考卷都免費、免登入。
- 問：想考注音，要怎麼做？答：打開國語考卷的「字詞練習」，選「自訂生字」。輸入詞語及每字注音，題目類型選「注音填空」，先看孩子卷再用家長答案核對。
- 問：手機可以先存 PDF 嗎？答：國字練習紙產生後有「下載 PDF」，國語考卷可從「列印 / 存成 PDF」開啟裝置的列印功能。如果在 LINE 裡打不開，可以嘗試用手機的外部瀏覽器開啟。

## 一次審閱清單

- [ ] 核對工作項、packet SHA、實際素材 revision/hash、權利與 QA；任何 UNKNOWN 均維持 HOLD。
- [ ] 核准 A 的確切版本、粉專、日期時間及發布動作。如要排程，另核准 A 的排程動作。
- [ ] 核准 B 的確切版本、粉專、日期時間及發布動作。如要排程，另核准 B 的排程動作。
- [ ] 獨立核准 B 的首則留言和預計上線時差。配對觀察窗採不置頂，觀察窗外如需置頂再另行核准。
- [ ] 各 FAQ 的實際回覆分別核准；無核准不回覆。
- [ ] 每個動作回查 Owner、版本、工作項、時間和授權證據。單篇核准不授權另一臂、廣告或社團。

現在為 `APPROVAL_REQUIRED`；所有適用核准與素材 Gate 均成立且確認發布時刻尚未到，才可記 `WAIT_SCHEDULE`。到時仍須回查核准及平台權限。

## Muse 實際交接與防重

1. 每臂使用自己的 item ID 與唯一私人狀態檔。先查 [#551 發布台帳](https://github.com/Gavin0099/english-vocab-trainer/issues/551)、粉專平台狀態和該臂核准，再依 [LIVE-03](LIVE-03-cross-session-handoff.md) 執行 `python tools/growth_handoff.py inspect --state <私人狀態檔>`。任一處已顯示有發布或既有收據時，只讀回對帳。證據互有出入時維持 HOLD，釐清前不得重送。
2. 在核准時段，由 Muse 依現有流程執行當臂的已核准動作，或讀回 Owner 自行發布的貼文。從平台取實際 live permalink、URL 與 UTM、連結位置、含時區的實際發布時間、平台狀態、素材 revision 和核准證據。B 另讀回首則留言時間、相對發布時差及置頂狀態。排程成功或缺 live 證據時維持待查。
3. 由 Muse 寫入或補齊該臂的**唯一 #551 發布收據**。中斷後先按已見 permalink 與工作項對帳，沿用既有收據。再由既有可信 verifier 核對 item、revision、action 及 #551 證據，用 `growth_handoff.py` 登記 `receipt` 的 `evidence_id` 和 `published_at` 並重讀 `inspect`。既有收據或 `RECEIPT_ALREADY_EXISTS` 只讀回。版本不符須重新核對與核准。由該收據的實際時間建立 D1／D7／D28 到期日。
