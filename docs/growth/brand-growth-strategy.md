# 字樹花園品牌成長策略｜Site 候選

狀態：候選稿，待 Site PR 非作者 QA 與 Owner 授權合併。合併前，Trainer 原策略仍是現行策略來源。這份文件若經核准生效，才會在該 Site merge event supersede 歷史文件。遷移順序、責任和回退見 [目錄與權威規則](README.md#權威遷移順序)。社群發布紀錄及操作仍只在 Trainer #551。

## 1. 目標與漏斗

品牌 north star 是家庭持續獲得學習價值。家長第一次接觸時，能免登入或下載，完成一件有用的事。網站 `wordtreegarden.com` 是共同入口，社群內容提供情境與信任，再帶到適合的公開工具或閱讀內容。

| 階段 | 可觀察行為 | 量測解讀界線 |
|---|---|---|
| 獲客 | 透過已登記 UTM 的活動進站，查看公開頁面 | session／page_view 表示可量測造訪，不等於獨立觸及或看完貼文 |
| 信任 | 造訪公開資源／閱讀文章頁。社群分享與收藏可作平台端興趣 proxy | `page_view`、分享或收藏不證明實際讀完、信任形成或學習成效 |
| 啟用 | 在工具開始操作，成功產生可用教材，或完成有效閱讀操作 | `tool_start`、`lesson_apply`、`generate_blocked`、`tool_generate`、`reading_start`、`reading_complete` 依事件字典解讀。產生不代表已列印或學會 |
| 有效回訪 | 首次接觸後第 7 天再次出現公開 `page_view` | D7 first-touch cohort 的分子為成熟 cohort 在第 7 天有 page_view 的使用者，分母為該 cohort 已完整觀察第 7 天的使用者。任何事件回訪須另列，不混用 |

活動導流依 session campaign、來源／媒介、對應的 `utm_content`、落地頁與裝置分群。工具與閱讀啟用用 GA4 漏斗探索看同一使用者的有序步驟。工具分段區分首頁與工具直達入口，國語選課分支檢查 `lesson_apply` 的 `outcome=applied`，自訂與英文分支由首次操作接到成功產生。`generate_blocked` 另看阻擋原因，預設畫面與自動填值依事件字典判讀。

GA4 使用者依報表身分去重。拒絕量測、報表延遲、維度未就緒、零分母和未成熟 cohort 不得填成 0。學習與留存結論須有各自的成效證據。

### 現有目標與不同口徑

PLAN 的全站手機新訪客漏斗基線（GA4 實際只有 2026-12-21、12-22 兩天資料）為：首次造訪到工具頁 40.9%（探索目標 50%）。工具頁到產生 36.9%（目標 40%）。首次造訪到產生 15.1%（目標 20%）。它們是同一使用者依序行為的全站探索基線，不是保證。

Owner 於 #24 回報 2026-12-21 至 23 小一聯盟 campaign 的 campaign users 中 14.5% 有 `tool_generate`，另提到該活動 session 與手機占比。這是不同時間、人口、活動、分母與口徑的歷史觀察，不可與全站手機漏斗比較或合併。公開文件不抄原始人數。小一聯盟的 14.5% 不表示其他人完全沒有使用工具。

新分段事件在正式部署前不存在同口徑資料。以實際穩定 cutover 後第一個完整資料日作起點。2026-12-24 GitHub Pages deployment `8809233531` 在 02:06:08Z 回報 success，部署 head SHA 為 `4d7bc1a30242a873676f43993469562e07e5f3a0`。該收據不單獨證明實際切換時刻、GA4 已收件或維度已生效。D7 僅採完整觀察的 cohort。現有量測字典定義 first-touch `page_view`，前後比較模板保留歷史「任何事件」口徑。GE-03 負責對齊並明確分列，完成前不混用。詳見[量測字典](../plans/GROW-MEASURE-dictionary.md)及[前後比較模板](../measurement/before-after-template.md)。

## 2. 內容分類與既有 ID

Trainer 舊策略的 40/40/20 分別為家長痛點故事、免費學習資源、孩子學習方法。#24 提出免費資源／學習方法／功能展示的 50/30/20 作為未來假設。這兩組分類不直接等同：舊 A 痛點故事常是敘事框架，可以服務不同支柱，不宜另算一個分類。以下 mapping 只協助分類既有候選，不是重排已核准題材。

| Site 後續假設支柱 | 舊支柱可能映射 | 用途 |
|---|---|---|
| 免費資源 50% | 舊 B 資源。部分 A 故事可作開場框架 | 可直接使用的免費教材與資源 |
| 家長學習方法 30% | 舊 C 方法。部分 A 故事可作開場框架 | 不誇大成效的實用方法 |
| 功能展示 20% | 舊 B 的工具呈現。部分 A 故事可作開場框架 | 以真實產品輸出說明能力，不偽造 UI |

50/30/20 尚未經驗證，不能取代 #551 的內容紀錄或據此重開題材。舊策略的 A01、B01、C01 及 FB-001／TH-001 識別例，以及 Trainer 既有題材池和 FB／TH／REEL 任務 ID 均照原樣保留於 #551。此處不複製未發布紀錄，也不新增 ID。#551 回報已發布 Reel `content=reel02`，沿用原值。程式 regex 接受 `reel01`、`reel02` 不表示兩者都已發布。英文 FB 實際 URL 仍 UNKNOWN。

題材只可同時符合真實家長需求、目前產品能力及素材權利。優先重用既有 #551 候選和核准內容。不得重做 V3、已交付圖卡、Remotion 或既有 REEL-03、REEL-05、REEL-07。REEL-03A、REEL-03B、REEL-05A、REEL-05B 等既有子任務照原 ownership 與收據管理。

## 3. 事實、歷史觀察、決策與假設

| 類型 | 內容 | 來源與限制 |
|---|---|---|
| 已確認規格 | 設計系統 Skill 與社群圖卡規範在 Site main，圖卡基線為 1080×1350，要求真實品牌、教材、權利檢查及逐張 QA | Site #115。[Design System Skill](../../.agents/skills/wordtreegarden-design-system/SKILL.md)、[Social Cards](../../.agents/skills/wordtreegarden-design-system/references/social-cards.md)。視覺審查不等於網站或列印驗收 |
| 已確認量測契約 | 公開路徑、UTM 白名單與工具事件須依現有字典解讀。私有與 Family 頁面不量測 | [量測字典](../plans/GROW-MEASURE-dictionary.md)、[UTM registry](../../edu-hub/utm-links.json) |
| 歷史 Owner 觀察 | Trainer 策略於 2026-12-16 記錄粉專粉絲及近 90 天表現，並記載 2026-11 停更與 12-16 恢復 | 固定歷史文件 `english-vocab-trainer/docs/growth/social-growth-strategy.md`，來源 SHA `e9d44fa5b1b806213491bece4d22014ff226a880`。數據未在本輪重查，公開 repo 不重載原始數字 |
| 歷史 Owner 觀察 | 2026-12-16 歷史文件記有 FB-001 已發布，也記有 B01 手機無法產生國字練習紙的阻擋 | 只保留當時狀態，不推論目前產品仍有同一缺陷或阻擋 |
| 歷史 Owner 觀察 | Owner 於 2026-12-16 記錄固定每週三／日 20:30 與每週兩篇的節奏決策。#551 於 2026-12-24 再確認保留 | 這是既有操作決策，不是證明該時段效果 |
| 正式決策 | PREPARE / PUBLISH HOLD。每篇發布、留言、回覆或排程均需 Owner 明確逐篇核准。不誘導互動，孩子匿名化 | Trainer #551 與 Site #24。保持現行 gate |
| 正式決策 | 保留 #551 的 A/B/C、FB/TH、REEL ID、社群發布與 D1/D7/D28 紀錄。#471 繼續管理 App／產品成長 | Site #24 於 2026-12-24。Site 文件候選不接管社群執行 |
| 正式決策 | 沿用 Owner 口氣：第一人稱家長情境短句，簡潔、不浮誇，不以功能發布當主角，不保證成績 | Trainer 固定策略及 #551。逐篇內容仍需核准 |
| 正式決策 | 維持每四週一次回顧與既定發文節奏 | 回顧週期是檢視節點，不是成效已達標或固定時段有效的證明 |
| 待驗證假設 | 50/30/20 內容比例。主文放連結與無連結加首則留言的差異。黃金 6 小時、私訊權重最高、固定 3 hashtags、每週 2–5 Reels | #24 與 #551 所列假設，並非硬性規則或平台保證 |
| 待驗證假設 | 「連結放首則留言必優於主文」 | 沒有可推論本站因果的證據，只可作合規且逐篇核准的方向性測試 |
| 待驗證假設 | 四組相近題材 draft-vs-draft 配對可提供方向性訊號 | 非隨機 A/B。若觸及、時間、受眾、素材或樣本不可比，結果填 INCONCLUSIVE |

Trainer 舊策略對 Facebook 分發的固定排序與因果敘述應視為 2026-12-16 的歷史說法，不作本站現況事實。Meta 於 2023-06-29 的[推薦系統說明](https://about.fb.com/news/2023/06/how-ai-ranks-content-on-facebook-and-instagram/)指出多項訊號共同影響排序。[2025-04-24 反垃圾內容說明](https://about.fb.com/news/2025/04/cracking-down-spammy-content-facebook/)談過度或無關 hashtag 與協同假互動。[2026-03-13 原創創作者說明](https://about.fb.com/news/2026/03/rewarding-original-creators-on-facebook/)談 Feed／Reels 原創內容。這些資料沒有提供黃金 6 小時、私訊最高權重、最佳 hashtag 數或每週 Reel 數的保證。

連結位置也沒有可直接移植的結論。Baylor Keller Center 於 2023-03-01 的[文章](https://kellercenter.baylor.edu/news/story/2023/boost-your-social-media-organic-facebook-posts)摘要一個波蘭電商帳號的受控實驗，外推到本品牌有限。Social Media Today 於 2025-06-15 的[報導](https://www.socialmediatoday.com/news/facebook-advice-suggests-adding-links-in-comments-not-post-caption/750754/)是對平台 Dashboard 提示的二手轉述。Socialinsider 於 2026-12-03 更新的[觀察性分析](https://www.socialinsider.io/blog/zero-click-content/)比較不同格式，並未隔離「留言連結」變因。故「連結放留言必優於主文」明確列為未驗假設，不能作規則或因果主張。

## 4. 發布節奏與實驗邊界

沿用 #551 每週三／日 20:30 及逐篇核准。現有社團已有效方式維持，第二波大型社團推廣暫緩。一般貼文頻率不因單篇成效而增加。

主文外鏈對照「主文不放外鏈、第一則留言放連結」可用四組相近題材作 draft-vs-draft 方向性比較。題材、格式、受眾、落地頁、時段與觀察窗盡量一致。第一則留言只有在平台可置頂時才置頂，留言及回覆各自仍須 Owner 逐篇核准。記錄 Post ID、內容版本、完整 UTM、可取得的觸及／非粉絲觸及／分享／收藏／觀看時間、GA4 session、有效 `tool_generate` 或 `reading_complete`、製作成本及分母。Meta views 不等於 unique reach。樣本不足、沒有報表或配對不可比時標 `UNKNOWN` 或 `INCONCLUSIVE`，不作因果結論。

不要在同一配對中混入 direct-tool 與首頁落地頁比較。後者是另一個單變因實驗。D1、D7、D28 按實際發布時間與 UTM 起算。12/23 的國語 Reel 若確認實際發布時間，D7 才能在 12/30 同一時間後成熟。不得用預定日期代替發布證據。英文貼文實際 URL 未確認時保留 UNKNOWN。

## 5. 內容、量測與素材 Gate

- 社群圖卡遵循 [現有圖卡規範](../../.agents/skills/wordtreegarden-design-system/references/social-cards.md)：真實工具和教材、逐字校對繁中與英文、素材來源和權利留痕。沒有證據就標待確認，不生成假產品畫面、假數量或成效宣稱。
- UTM 只用 registry 的允許值，campaign 在發布前登記。國語工具連結保持 `openExternalBrowser=1` 優先。canonical、OG、sitemap、llms 與 resources 不帶 UTM。
- 公開 repo 可放方法、合成 fixture 及獲准比例。真實人數、原始事件、兒童姓名、照片、答案、生字、家庭 ID、課次和 URL query 留在適用的私人權限範圍。不得提交 OAuth token、憑證、私人素材、私人量測表或未公開草稿。
- 尚未核准的教材不得進公開 Hub。The Red Hat 權利狀態未知。iPhone／LINE／PDF 真機驗收不能以 Chromium 結果替代。
- 社群成效不得直接宣稱學習提升、轉換成長或留存改善。工具生成不是列印成功，閱讀完成事件也不是學習成效。
- 任何發文、排程、留言／回覆、私訊、社團招募、廣告、正式 GA4 維度寫入、GSC 提交、部署或合併都要遵守對應 Owner gate。本文件本身不授權這些行為。

## 6. Slice 決策速記

以下保留 #551 的 S1–S7 用途及狀態。Site GE slice 為本輪工作索引，不能覆蓋社群 gate。

| Slice | 保留決策 |
|---|---|
| S1 量測基線 | PREPARE。無數據記 N/A／UNKNOWN，不填 0。依同口徑比較，不加第三方追蹤 SDK |
| S2 內容支柱與題材庫 | PREPARE。沿用 #551 題材與 ID，50/30/20 僅假設 |
| S3 節奏實驗 | 每週三／日 20:30。只在逐篇 Owner 核准後發布 |
| S4 入站頁驗收 | 分享預覽、UTM 與手機真實出卷驗收仍分開。owner 真機 gate 未完成前不宣稱通過 |
| S5 留言經營 | 可準備回覆原則與草稿。對外回覆需 Owner 事前核准，不誘導互動 |
| S6 內容再利用 | 可先準備腳本。沿用既有 Reel ownership，不重拍已完成素材 |
| S7 社團及外部推廣 | HOLD，依 #471 准入與現有 #551／Owner gate |

Site GE-00–GE-07 由 #24 管理。本文件只完成 GE-00／GE-01 文件候選與索引，不代表後續 Skill、GA4、UTM lint、實驗或內容交付已完成。
