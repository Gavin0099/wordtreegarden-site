# LIVE-04｜國語期末複習圖卡交付與 QA

**READY_FOR_OWNER／PUBLISH HOLD**。三張 4:5 PNG 可作為獨立多圖貼文素材，依 A → B → C 交付。成品、可編輯的內嵌資產 HTML 與 `manifest.json` 位於本機 `scratch/live04_cards/`，其中 `.qa-390/` 存放審查用縮圖。發布核准以這批 PNG 的 SHA-256、指定文案和連結版次為準。[Issue #24 R5](https://github.com/Gavin0099/wordtreegarden-site/issues/24#issuecomment-8022410696) · [#551 接力與核准紀錄](https://github.com/Gavin0099/english-vocab-trainer/issues/551#issuecomment-8022442376)

## 成品清冊

| 圖卡 | PNG 檔名 | 像素 | Bytes | SHA-256 |
| --- | --- | ---: | ---: | --- |
| A｜先挑一小組 | `01-pick-a-small-group.png` | 1080 × 1350 | 439,765 | `aa54d56b91d7fccf205bb21b167125e55001ace8aad94d15498cd287ab09e28b` |
| B｜筆順只看卡住的字 | `02-stroke-order.png` | 1080 × 1350 | 113,026 | `552aea8b06e971bb4d96bae5c9b5fe68fb2863f7b7dd52d095c91c88fa64f094` |
| C｜隔天再自測 | `03-review-tomorrow.png` | 1080 × 1350 | 86,326 | `eabbb15a288ef00c9dd4d42ae7661d5e3e8e6a11c2fa1b0eb9c09736f81b310c` |

## 逐張 QA

| 圖卡 | 原尺寸與 390px 縮圖 | 繁中、注音與教材對照 | 素材權利與內容 |
| --- | --- | --- | --- |
| A | PASS。標題、科目及讀音／字形兩個步驟清楚，書本與兩位人物完整。 | PASS。繁中逐字核對。此卡無注音或筆順圖。 | PASS。採站方原創首頁插畫與品牌圖標，文字沿用內容包的複習方法。 |
| B | PASS。標題、兩列讀寫方法、自訂詞語及注音聲調可辨。 | PASS。「火山」的「火」為 `ㄏㄨㄛˇ`，「山林」的「林」為 `ㄌㄧㄣˊ`。第二列請孩子先寫再核對國字練習紙的筆順。此卡無筆順圖。 | PASS。兩列標示「教學示意」，使用內容包自訂詞語與站方圖標。 |
| C | PASS。「學生卷節選」、題序、字上注音空格及對答案提醒可辨。 | PASS。實際學生卷的兩題皆為「寫注音」，依序「火山、山林」。重排後保留四個字上空格，學生卷無解答。 | PASS。使用自訂詞語實際出卷的節選與站方圖標。 |

- **共用版型**　三張實讀 PNG 均為 1080 × 1350。內容與頁尾文字左右安全邊界 64px。原始 `brand-mark.svg` 保持 74 × 74，依規範置於 x=62、y=42。右上「國小國語」，底色 `#f8f5eb`，森林綠主標 `#173c34`，深綠頁尾 `#245348` 自 y=1259 起，右側為 `wordtreegarden.com`。逐張抽查 PNG 在 x=0、y=1258 與 1259 的色帶切換。
- **390px 可讀性**　Chromium 以 390px 等比畫布逐項量測，三張無溢位或出界，主標等效 27.44px，實際使用 Noto Serif TC Bold。本次逐張查看原 PNG 及實際縮放至 390px 的預覽，科目、主標與主要步驟均可讀，無缺字、裁切或重疊。`manifest.json` 保留匯出當時的自動量測，本表記錄其後完成的視覺檢查。
- **內容檢查**　0 假按鈕、0 互動誘餌、0 未授權出版社課文或課次資料、0 兒童個資。免費與免登入說法限於國字練習紙及國語考卷的製作流程。
- **工具證據**　以 commit `471ce9aaebf755879c22b35e967c87ea4640a0f5` 的本機 Hub，在匿名 Chromium 390px 視窗確認兩工具說明均明示「免費、免登入」。國字練習紙輸入「火山林」且顯示注音，產生一頁預覽，列印與下載 PDF 選項均可用。國語考卷的「字詞練習」→「自訂生字」輸入下列兩行，選「注音填空」並確認孩子卷的題序、空格與家長卷獨立顯示。圖 C 將兩道孩子卷題目重排供手機閱讀。真機、LINE 和實體紙本本輪未驗。[國字練習紙](https://wordtreegarden.com/tools/chinese-worksheet/) · [國語考卷](https://wordtreegarden.com/tools/chinese-exam/)

```text
火山 ㄏㄨㄛˇ ㄕㄢ
山林 ㄕㄢ ㄌㄧㄣˊ
```

| 來源 | SHA-256 |
| --- | --- |
| [國語內容包](../content-packets/packet-01-zh-exam-review.md) | `660a2333fc1489b31a84a62a8f1007b4295c55a1fbef61f0345566e5cdae6b96` |
| [社群圖卡設計規格](../../../.agents/skills/wordtreegarden-design-system/references/social-cards.md) | `7b48204d2bb7d48907f5e36d8ba5757cb2476cfaec418b656cb4230bfa23770c` |
| [原始品牌圖標](../../../edu-hub/site/assets/brand-mark.svg) | `2a75987989a2849cea570135c0d898151d8366a484edeaac7f254573bff61660` |
| [原創首頁插畫](../../../edu-hub/site/assets/garden-hero.webp) | `549867129b2afe2ed967d9a5f060576c2b4843e24152cbbfa59c39423f0599a1` |

圖標與插畫沿用站方原始檔，來源及權利範圍依專案清冊。教材範圍限上列自訂示例。[站方素材清冊](../../../.agents/skills/wordtreegarden-design-system/references/assets-manifest.json) · [教材權利紀錄](../../../deployment/CAT-300-rights.md)

## 重現

在 repo 根目錄執行。此批使用 Python 3.13.5、Playwright 與 Chrome `158.0.8127.108`。正式匯出使用空輸出目錄，保留既有成品。HTML 的固定版面、品牌圖標和插畫均可離線重現，PNG 位元一致性以同版本瀏覽器和字型環境核對。

```powershell
python tools/export_social_cards.py --dry-run
python tools/export_social_cards.py --out "<空的本機輸出目錄>"
python -m unittest tests/test_export_social_cards.py -v
```

10 項測試全數通過，包含離線 HTML 規格、原始圖標、無假按鈕／互動誘餌、`--dry-run` 無寫入及決定性、既有輸出保護，以及實際匯出三張 PNG 的尺寸與清冊核對。另在同一環境重跑匯出，三張 PNG 的 SHA-256 均與本收據相同，三個 HTML 檔的 SHA-256 也與 `--dry-run` 一致。

在本次修改前後以相同建置設定核對按路徑排序的逐檔 SHA-256 清單。Hub 345 個檔案的清單雜湊均為 `b4c007e38711dbf3424d6ea1040bbd51a331298682811794b41a56424cd02787`，Legacy 7 個檔案均為 `c9224739a31c0043d485c4f20764b3394cff7fca3254127a4a39771d8b1f1822`。

## 發布交接

- **圖卡 A 替代文字**　期末先挑一小組生字。請孩子先念一次、再寫一次。念不準的做記號，寫不出的留下來練習。
- **圖卡 B 替代文字**　同一組字分開練讀音和字形。看「火山」，念出「火」並對照 ㄏㄨㄛˇ。聽到「山林」的「林」，先寫，再看筆順。
- **圖卡 C 替代文字**　隔天再測昨天卡住的字。孩子卷依序是「火山、山林」兩題注音填空，完成後用家長答案核對。

主文、首則留言與兩條候選 UTM 沿用 `fb004_body`／`fb004_comment`。兩版都使用本批圖卡及同一套替代文字。交 Owner 逐篇核准後依 #551 流程操作。[內容包 §4–5](../content-packets/packet-01-zh-exam-review.md#4-貼文文案與候選-utm) · [候選連結驗證](LIVE-02-utm-attribution-closure.md)

**既有 Reel（V3／REEL-03／05）｜UNKNOWN / 禁止發布直到權利確認**。本輪缺可核對的最終影片檔、對應版本／雜湊及音訊使用授權收據，重拍 0 支。歷史 Reel 的已發回報保留原紀錄。這次送審素材為上列三張靜態 PNG。[V3 與 REEL-03／05 接力](https://github.com/Gavin0099/english-vocab-trainer/issues/551#issuecomment-7990468556) · [#551 待補權利證據](https://github.com/Gavin0099/english-vocab-trainer/issues/551#issuecomment-8022185780)
