# CYCLE-02／03｜GEG-01 發布包索引與 Owner 審閱

**發布狀態：HOLD。** 第 02 張素材權利為 `BLOCKED / WAIT_OWNER_RIGHTS`，GEG Taiwan 社規為 `BLOCKED / WAIT_OWNER_GROUP_RULES`。候選貼文尚未發布，實際網址為 `UNKNOWN`。本頁提供公開索引，完整正文、圖卡、替代文字核對、權利證明、核准與發布收據均由私人 #551 管理。 [Site #24 R6](https://github.com/Gavin0099/wordtreegarden-site/issues/24#issuecomment-8024527772) · [Trainer #551 R6（私人）](https://github.com/Gavin0099/english-vocab-trainer/issues/551#issuecomment-8023475343)

## GEG-01 與 FB-004 的隔離

| 工作項 | 貼文與圖卡 | 落地頁與活動代碼 |
| --- | --- | --- |
| GEG-01 · `geg01_brand_intro` | GEG Taiwan 教師社團品牌介紹，4 張圖 | 品牌首頁 `/`，`202701_geg_paper` |
| FB-004 · `fb004_zh_exam_review` | 粉專主文／首則留言 A/B，3 張圖 | 直達工具頁 `/tools/chinese-worksheet/`，`202701_fb004_candidate` |

兩者各有獨立工作項、私人狀態檔與 Owner 核准。FB-004 的狀態、UTM、圖卡、核准與收據一律不得挪用到 GEG-01。 [FB-004 審閱包（僅供隔離對照）](LIVE-05-owner-approval-pack.md) · [GEG-01 接力契約](CYCLE-04-geg01-handoff.md)

## CYCLE-02｜固定私有成品

沿用 `english-vocab-trainer` commit `993cb291c2ed0d5cfc4fc7843b4a275fb2a4c33c` 的成品，重製 0 張。已從固定 commit 讀取 PNG 位元組，逐一重算 SHA-256，五檔均與 README 相符。發文順序為 01 → 02 → 03 → 04，各為 1080 × 1350。390px 對照圖是私人縮圖審閱附件，不列入上傳順序。 [固定版成品清冊（私人）](https://github.com/Gavin0099/english-vocab-trainer/blob/993cb291c2ed0d5cfc4fc7843b4a275fb2a4c33c/docs/growth/drafts/2026-12-24-geg-01/README.md) · [同版正文（私人）](https://github.com/Gavin0099/english-vocab-trainer/blob/993cb291c2ed0d5cfc4fc7843b4a275fb2a4c33c/docs/growth/drafts/2026-12-24-geg-01/post-copy.md)

| 發文順序 | 檔名 | SHA-256 |
| --- | --- | --- |
| 01 | `01-geg-brand.png` | `3dd21261107f0962ca266ce9a06ed43366d22de11544c374c73a72846cc5d6a9` |
| 02 | `02-geg-chinese-context.png` | `9035d6df533f40b5d62028857cad0e80b93b8f82fed6065546385bf75bd3d023` |
| 03 | `03-geg-english.png` | `318aa8e019ff6d104294e9365f8887e4285c2a10a079607a71b940db8cf45d89` |
| 04 | `04-geg-reading.png` | `2f9cfd18865b379fdf8cec0889cca93440fcd76628710b1b4ce02576fd5be3c1` |
| 僅供審閱 | `contact-sheet-390px.png` | `556a8d2b9389a480cb15894eeb8cf3b19f10d63b256a6a4bee1361aabef59540` |

第 02 張在調整注音大小與欄位辨識後通過複審。複審結束後，依 Owner 決定移除底部一行的出版社字樣。與固定 commit 的父版相比，像素差異集中在第 02 張底部及對照圖的對應區域。版次複核限於該處的顯示、雜湊與公開權利，沿用其餘三張。已核對私有正文使用下列候選 URL，逐張替代文字仍待在私有審閱包確認。

### 候選 UTM

[Registry](../../../edu-hub/utm-links.json) 中的 `geg01/home` 為 `status: draft`、`actual_url: UNKNOWN`。登記參數為 `facebook / group / 202701_geg_paper / home`，活動代碼與首頁路由已通過離線產生規則。舊名 `202701_geg_teacher` 禁用，已被規則以 `suspicious identifier` 拒絕。 [GEG-01 首頁候選 URL](https://wordtreegarden.com/?utm_source=facebook&utm_medium=group&utm_campaign=202701_geg_paper&utm_content=home)

## CYCLE-03｜Owner 最小審閱清單

### 素材權利 · `BLOCKED / WAIT_OWNER_RIGHTS`

**移除出版社字樣不等於取得公開使用權利。** 請 Owner 在私人 #551 明確確認第 02 張固定版可公開使用，並留存依據。確認前，發布包維持阻擋。若需改用自備合法樣本，僅更換第 02 張，更新對照圖、受影響雜湊與版本綁定，再核對並取得該版核准。其餘三張沿用。

### GEG Taiwan 社規 · `BLOCKED / WAIT_OWNER_GROUP_RULES`

本環境無已授權的 Facebook 登入，最新社規無法直接唯讀查核。請 Owner 查看下列三項，在私人 #551 留下規則來源、查閱時間與最小必要引文。 [GEG Taiwan 社團](https://www.facebook.com/groups/2294169410829101)

- [ ] **外鏈**是否允許連至品牌首頁，以及可放置的位置與條件。
- [ ] **自推**是否允許品牌或工具介紹，以及適用的日期、頻率或揭露要求。
- [ ] **管理員審核**是否須事先取得同意或送審，以及應取得的明確結果。

### 時間與發布核准

- [ ] 2026/12/25–12/31（含）大型社團推廣維持 **HOLD**。2027/01/01 後的最早建議時段須符合現行社規，並由 Owner 另行核准確切日期、時間與時區。
- [ ] 請 Owner 在私人 #551 逐項核准**正文版本、圖卡及順序和替代文字、候選 URL、目標社團、確切時段及發文行為**。發布核准須綁定該版次；#139 合併只承載工程變更，不構成發文許可。
- [ ] 權利與社規均成立後，缺逐項核准記 `WAIT_OWNER`；具體核准已成立但時段未到才記 `WAIT_SCHEDULE`。到時由 Owner／Muse 依核准及平台權限執行，並在真實上線後依接力契約讀回唯一收據。
