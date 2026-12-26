# LOOP-00 基線與上游查核

2026-12-26，`WTG-GROWTH-AUTOLOOP-10H`（R7-R3）第二波。[Site #24 派工](https://github.com/Gavin0099/wordtreegarden-site/issues/24#issuecomment-8092466618)

## 固定基線

| 項目 | 證據與用途 |
| --- | --- |
| Site `main` `99fbe04` | 本波開工基線，已含 #166。[Site commit](https://github.com/Gavin0099/wordtreegarden-site/commit/99fbe04) |
| Site PR #167 `d2a9bfb` | `OPEN`，該 SHA 的 CI `SUCCESS`。診斷修正待 Owner 核准合併，真讀另行驗收。[PR #167](https://github.com/Gavin0099/wordtreegarden-site/pull/167) |
| Trainer `main` `28c95fc` | 已含 #623 私有 workflow 與 #630 Threads 開關透傳。[Trainer commit](https://github.com/Gavin0099/english-vocab-trainer/commit/28c95fc0673018586e0d53457df23f050707a5f7) |
| 12/26 Trainer #551 Receipt | 已完成 hosted run 與私有 metadata 交接。Facebook、Threads 各為 `AUTH_ERROR`，GA4 為 `WAIT_OWNER_CREDENTIALS`，live 資料整體 `BLOCKED`。[私有收據](https://github.com/Gavin0099/english-vocab-trainer/issues/551#issuecomment-8088748684) |

- Site #24 管工程與成長策略索引；Trainer #551 保管營運、素材、逐篇核准、實際發布與成效。
- 既有收據證明 metadata 可交接。每日排程、同窗真讀與成效各須獨立驗收。
- 公開文件只使用工程狀態、公開來源和合成資料。真實指標、原始資料、私人素材、個資與憑證留在已授權範圍。

## 沿用清冊

| 既有成果 | 本波使用方式 |
| --- | --- |
| Site #139 | 沿用品牌策略、Growth Skill、UTM registry／lint、週報與單變因實驗。 |
| Site #140／#142 | 沿用 live-ops、CI／跨 repo 對帳與出卷草稿修正。 |
| Site #143 | 沿用唯讀 connectors、daily brief、cloud runner、成本檢查與 Windows 手動備援。 |
| Site #164／#166 | 沿用 Facebook 聚合權限診斷、CRLF 清理與 Threads 關鍵字開關。 |
| Trainer #616／#623／#630 | 沿用舊策略指向、私有 workflow 與開關透傳。[#616](https://github.com/Gavin0099/english-vocab-trainer/pull/616) · [#623](https://github.com/Gavin0099/english-vocab-trainer/pull/623) · [#630](https://github.com/Gavin0099/english-vocab-trainer/pull/630) |
| GEG-01 四張圖、FB-004 三張圖 | 沿用交付版本。GEG-01 權利與社規仍需 Owner 確認，FB-004 走既有審閱及逐篇核准。 |
| 既有 Reel | 沿用 #551 的 Reel 與 Remotion 紀錄。最終檔、聲音授權或成熟成效缺證時維持 `WAIT_EVIDENCE`。 |
| GA4 自訂維度 | 12/26 已對帳確認。待補唯讀憑證與同窗指標對帳。 |

## 上游方法與採用邊界

`Hao0321/claude-skill-social-post` 固定 `v2.6.1`，標籤解析為 `a4832ae06ed82e59d40e8859a086c21ec23512f9`，授權 MIT。[固定提交](https://github.com/Hao0321/claude-skill-social-post/commit/a4832ae06ed82e59d40e8859a086c21ec23512f9) · [LICENSE](https://github.com/Hao0321/claude-skill-social-post/blob/a4832ae06ed82e59d40e8859a086c21ec23512f9/LICENSE)

| 方法 | 純 Python 薄適配 |
| --- | --- |
| P1 品牌聲線 | 使用字樹花園版本化聲線與既有品牌規範。 |
| P2 渠道分稿 | 重用 `growth_social_post` 的 FB／Threads 草稿、UTM 檢查及草稿雜湊。 |
| P3 收據與更正 | 重用 `growth_learning_loop` 對追加式 outcome／correction 的讀取。審閱 CLI 不追加 ledger。 |
| P4 同 cohort 評估 | 對齊平台、內容類型、版位及成熟度。樣本不足保留 `INSUFFICIENT`，提案待 Owner 審核。 |

- 上游提供方法參考。程式使用本專案既有模組，未複製上游程式碼。日後若引入受授權程式碼，須保留 MIT copyright 與 permission notice。
- 排除整個上游 repo 安裝、上游私人樣本、P5 Chrome 自動發文／留言與工作台。
- 題材由 `growth_topic_radar` 篩選，圖卡與 Reel 建議由 `growth_asset_gate` 評估。
- 12/25–31 觀察窗與 `PUBLISH HOLD` 延續。Owner 核准依 #551 的項目及版本逐篇記錄。
- 驗收與操作方式見 [LOOP-07](LOOP-07-e2e-and-qa-report.md)。
