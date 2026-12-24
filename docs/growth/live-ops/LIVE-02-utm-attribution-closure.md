# LIVE-02 歷史歸因與候選連結離線對帳

## 歷史觀測

| 貼文 | 已確認的落地與 UTM | `measure.js` 的處理結果 |
|---|---|---|
| 國語 Reel `reel02` | `/tools/chinese-worksheet/`，`utm_source=facebook`、`utm_medium=organic_social`、`utm_campaign=wtg_parent_pilot01`、`utm_content=reel02` | 保留 `utm_source=facebook`、`utm_content=reel02`。移除 `utm_medium`、`utm_campaign`。 |
| 英文已發貼文 | `/`，無 UTM | 四個 UTM 欄位皆缺。另有一個舊候選的 `utm_content=b-en-20261223`，該值含連字號，會被移除。 |

`historical_observed` 記錄兩則已發布貼文的觀測，標記 `compliant: false`、`generatable: false`。完整貼文 permalink 與發布時間維持 `UNKNOWN`。英文貼文的 `actual_utm` 為空，舊候選值記在獨立欄位。缺少歸因欄位時，點擊數仍為未知。 [Trainer #551 觀測紀錄 8022185780](https://github.com/Gavin0099/english-vocab-trainer/issues/551#issuecomment-8022185780)

## 離線重現

下列網址由已知落地與參數重組，供本機重播。`audit-url` 針對 `https://wordtreegarden.com` 的量測公開路徑，取每個 UTM key 的第一個值，URL 解碼並轉為小寫後逐欄比對白名單。`kept` 列出保留欄位及值，`dropped` 列出無效或空值的欄名，`missing` 列出未出現的欄名。

```powershell
python -B tools/utm_registry.py audit-url --url 'https://wordtreegarden.com/tools/chinese-worksheet/?utm_source=facebook&utm_medium=organic_social&utm_campaign=wtg_parent_pilot01&utm_content=reel02'
python -B tools/utm_registry.py audit-url --url 'https://wordtreegarden.com/'
python -B tools/utm_registry.py audit-url --url 'https://wordtreegarden.com/?utm_content=b-en-20261223'
```

`audit-url` 與原始 `measure.js` 的 Node VM 執行結果一致。舊 Reel 保留兩欄，英文已發貼文四欄皆缺，舊英文候選的 `utm_content` 被濾除。三個不合規值各自送入 `build` 都被拒絕。 [回歸測試](../../../tests/test_utm_registry.py)

## 下一篇候選驗證收據

以下網址由現有 `build --dry-run` 產生。

- `fb004_body` 連結 `https://wordtreegarden.com/tools/chinese-worksheet/?openExternalBrowser=1&utm_source=facebook&utm_medium=social&utm_campaign=202701_fb004_candidate&utm_content=fb004_body`
- `fb004_comment` 連結 `https://wordtreegarden.com/tools/chinese-worksheet/?openExternalBrowser=1&utm_source=facebook&utm_medium=social&utm_campaign=202701_fb004_candidate&utm_content=fb004_comment`

| 候選 | `utm_source` | `utm_medium` | `utm_campaign` | `utm_content` | query 首項 |
|---|---|---|---|---|---|
| `fb004_body` | `facebook` | `social` | `202701_fb004_candidate` | `fb004_body` | `openExternalBrowser=1` |
| `fb004_comment` | `facebook` | `social` | `202701_fb004_candidate` | `fb004_comment` | `openExternalBrowser=1` |

兩條連結在 `audit-url` 與原始 `measure.js` Node VM 均保留表列四個 UTM 欄位。兩次稽核的 `dropped` 與 `missing` 都是空陣列。`openExternalBrowser=1` 另以網址的 query 順序驗證。收據範圍限於本機連結生成與 pageview 參數驗證。實際發布及 GA4 入帳仍待實際收據，屆時可按 Session source、Session medium、Session campaign、Session manual ad content 與 Landing page 對照。

已發布貼文是否換連結，由 Owner 逐篇決定。歷史點擊無法補回。
