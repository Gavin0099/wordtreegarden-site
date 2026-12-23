# STORY-SHARE-01～05 共用繪本契約

## 來源與資產盤點

固定來源為 `Gavin0099/english-vocab-trainer` 本機 `origin/main` 提交 `ae5d4973438446dd8508d935444b233b66fd589e`。指定 App 工作樹當時的 HEAD `b7b882495ffbd172873932c879bc8aabdec37e6d` 尚無閱讀器來源；試產以暫存唯讀來源副本的 HEAD 指到固定提交。App 的 iOS 出版路線依原排程，權利待核的試產資料留在網站原始碼的內部審查範圍。

`ios/App/App/Domain/ConnectedReadingContent.swift` 定義資源載入、標點與空格的組合方式，以及 `StorybookPages.editions` 的版本、原文指紋、圖集和分頁。完整正文在下列 `docs/product/phonics/` 資源。詞數以 App token 數計，標點和標題不計。前三篇新開閱讀選 v2，未完 v1 依原版本續讀。圖集索引從 0 起，依左上、右上、左下、右下排列。

| 篇名與 App ID | 正文版本、段／句／詞 | 四格圖集及段落對應；封面 | 已有 App 理解題 |
| --- | --- | --- | --- |
| Run, Sam!（一起跑）`run-sam` | `one-six-texts-v1.json` 與 `one-six-texts-v2.json` 均 3／3／6，三句文字相同，App 內容指紋依版本區分 | `storyboard-run-sam-20261006`；v1/v2 `[0,1,2]`，封面 `3` | v2 `r23-c01`、`r23-c02`；v1 無 |
| Chip and the Fish（魚藏好了）`chip-fish` | 同上兩份資源，v1 3／3／7，v2 3／3／8。v2 首句改為 `Chip sat.`、末句改為 `Chip had fish.` | `storyboard-chip-fish-20261006`；v1 `[0,2,1]`、v2 `[1,2,3]`，封面 `0` | v2 `r23-c03`、`r23-c04`；v1 無 |
| Cake for Ben（一起吃蛋糕）`cake-for-ben` | 同上兩份資源，v1/v2 均 3／3／8。v2 第二句由 `Ben ran.` 改為 `Ben sat.` | `storyboard-cake-for-ben-20261006`；v1 `[0,1,3]`、v2 `[0,2,3]`，封面 `0` | v2 `r23-c05`、`r23-c06`；v1 無 |
| The Red Hat（紅帽子）`red-hat` | `one-seven-red-hat-v1.json`，v1 4／8／47。App 正文指紋 `8df7d506955eee1eebcfb7f0f9b3c79725c67883dfb9cba548cb295cd6535ce2` | `storyboard-red-hat-v1-20261006`；v1 `[0,1,2,3]`，封面 `0`。另有 `story-scene-red-hat-v1-01` 單圖，四格匯出沿用 App 繪本分頁 | 無 R23 題。App 已有讀後中文摘要 |

理解題以固定提交的 `docs/product/r23/comprehension-approved-v1.json` 為準。`comprehension-review.md` 記載 2026-10-22 owner 核准六題。App 依故事 ID、版本及內容指紋三者載入題目。網站試產練習獨立編製。

四格圖集原檔位於 `ios/App/App/Assets.xcassets/StoryScenes/<asset>.dataset/image.png`，四份圖集與紅帽單圖的實際 SHA-256 和 Swift 宣告相符。紅帽子另有 `a`、`the`、`put`、`off` 四個 App 支援詞音檔，實際 SHA-256 與來源記錄相符。App 句子朗讀使用系統語音，匯出僅列出既有的支援詞音檔 metadata。

| 篇目 | 固定來源的權利與審閱證據 | 網站公開利用狀態 |
| --- | --- | --- |
| Run, Sam!、Chip and the Fish、Cake for Ben | `one-six-content-qualification.md` 記載 App 正文資格與來源契約。`storybook-collection-v1/assets.json` 記載生成圖集、來源與圖像檢查，owner 同意延續風格，三份新圖集未另逐張核准。R23 核准範圍為 App 理解題。 | 正文、插畫及既有理解題的網站公開利用未查證。 |
| The Red Hat | `one-seven-content-amendment.md` 記載原創正文及 owner 核准。`storyboard-red-hat-v1-20261006.json` 記載 owner 同意四格方向。`docs/validation/one-seven-support-media-20260930.json` 記載 Google Cloud 合成與 owner 授權的 staging 批次。 | 網站公開利用未查證。試產僅保留正文與來源記錄，插畫及音訊使用 metadata 引用。 |

## 共用角色方向

角色沿用固定提交中的 App 設定、外觀和用途。`ios/App/App/GardenNative/GardenTheme.swift` 的貓咪世界與 `docs/design/cat-dino-world-character-20261005.md` 保留雙虎斑及暖色書房。`RobotSkinMascot` 延續機器人工作台的正式素材。小種子沿用 `SproutMascotView.swift` 的小芽外觀與葉片斗篷。花園大恐龍沿用 `GardenTheme.swift` 的恐龍研究站及既有研究員角色，並保留 App 對大、小恐龍的區分。故事中的 Sam、Ben、Chip 與紅帽子正文中未具名的貓依各篇原設定。試產未新增角色身分、關係或插畫。

## SharedStory JSON Schema

[SharedStory](shared-story.schema.json) 採 JSON Schema Draft 2020-12。`storyId` 是共用 ID，紅帽子使用 `the-red-hat`，來源 ID 仍是 `red-hat`。`seriesId` 保留 App `contentSetID`，`contentVersion` 保留 App 故事版本。`sourceRepo`、`sourceCommitSha` 與 `source` 記錄 repo、提交、Swift、正文資源及 App 內容指紋。

`paragraphs` 依原順序保留段落與句 ID，以及 App 顯示的完整英文與標點。`contentHash` 是將段落 `text` 以兩個 LF（`\n\n`）相接、不加檔尾換行，對 UTF-8 位元組計算 SHA-256 的小寫十六進位值。App 內容指紋與共享正文雜湊各自保留。正文一致的 v1/v2 可有相同 `contentHash`，版次仍由 `contentVersion` 區分。

`title` 與 `characters` 標識原篇，`vocabulary` 依原文首次出現順序引用 App 詞彙，`sentencePatterns` 引用對應句 ID。`artworkManifest` 和 `audioManifest` 記錄來源檔、雜湊及場景或支援詞關聯。`curriculumMapping` 保留 App 的字音、技能與支援詞先備 ID。`rightsManifest` 的證據路徑皆相對來源 repo；`approvalStatus: draft`、`permittedUse: internal-review-only` 和 `publicDistributionApproved: false` 記錄目前試產範圍。正式站沿用既有發布清單，未加入 `shared-stories/`。

延伸練習採同名 [附檔](../../edu-hub/site/shared-stories/the-red-hat.exercises.json)，結構定義在 Schema 的 `$defs.exercises`。附檔用 `storyId`、`contentVersion`、`contentHash` 與正文綁定，應在三者一致時一起使用。視覺提示與拼字題引用 `vocabulary` ID，`mask` 的 `_` 代表一個字母。排序卡引用段落 ID，答案是卡片陣列的零起始索引，依故事先後列出。理解題答案也用零起始選項索引，並記錄支撐解答的句 ID。學生題面可獨立讀取，家長對照 `parentAnswers`。

## 批次重現與驗收

在目的資料夾已存在時執行，`--source-repo` 指向 HEAD 已在來源提交的本機 Git 副本。匯出同時接受 `--story-id red-hat` 與 `--story-id the-red-hat`，另支援上表前三篇 App ID。匯出器讀取當次 HEAD 的已提交 Swift 與 JSON，並以原子替換寫入指定輸出檔。重跑匯出時，練習附檔由獨立來源保留。如果要切換版本，先比對正文、插畫與既有題目，再更新固定來源及練習綁定。

```sh
node tools/export_shared_story.mjs --source-repo <pinned-checkout> --story-id the-red-hat --out edu-hub/site/shared-stories/the-red-hat.json
node --test tests/story_share_contract.test.mjs
```

CI 契約測試用已核對的全文與來源識別值作為基準，在需要英文 repo 憑證的既有步驟前執行。網站產物驗證另外檢查 Hub 與 Legacy 的發布清單邊界。
