# Wave 1 Codex 實作任務包：台灣國小英文教材庫（EN-TW02～EN-TW05）

> **統整日期**：2026-12-21  
> **目標 Repo**：`E:\BackUp\Git_EE\wordtreegarden-site`（基線：`main` `3328b47`）  
> **前置 Gate**：`EN-TW01` 已完成授權盤點，見 [EN-TW01-english-curriculum-rights.md](../../deployment/EN-TW01-english-curriculum-rights.md)（採 108 課綱公文書基準 + Clean-Room 原創編寫）。  
> **執行原則**：採垂直切片分批實作；每個 Slice 須先補測試（TDD 紅燈）再實作，完成後跑齊 Must-Test Paths。

---

## 一、現況程式碼邊界（Codex 實作前必讀）

1. **現有英文單字包**：`edu-hub/site/english-word-packs.js`
   - 目前已有 6 個示範 packs，匯出 `window.EnglishWordPacks = { packs, toText }`（同時支援 CommonJS `module.exports`）。
   - 現有 `toText(pack, mode)` 接受 `'dictation' | 'cards' | 'spelling'`，輸出 `${item.word} | ${item.zh}`。
2. **現有英文工具消費端**：`edu-hub/site/dictation.js`
   - 單一 `mount(host, options)` 同時服務三種工具：`en_dictation`（聽寫卷）、`en_spelling`（拼字練習單）、`en_cards`（單字卡）。
   - 目前透過 `<select id="english-pack">` 讀取 `window.EnglishWordPacks.packs` 並呼叫 `packs.toText(pack, mode)` 填入 `#dictation-input`。
3. **現有測試**：
   - `tests/waved_english_packs.mjs`：驗證 `packs.length >= 6`、唯一 `id`、`gradeBand` 覆蓋 `['低年級','中年級','高年級']`、每個 pack `8 <= entries.length <= 12`、每筆 entry 具 `word / zh / phonics / gradeBand / topic / example`、`toText` 三模式格式。
   - `tests/waved_english_ui.py`：UI 端回歸測試。
4. **嚴禁越界（NOT in scope）**：
   - 不改 `edu-hub/chinese-account/**`、`retest-store.js`、`sw.js`、`.github/workflows/pages.yml`。
   - 不導入任何第三方未授權字表（GEPT Kids、Cool English、出版社逐課編排）。
   - 不實作中英配對卷、句型填空卷、英文情境短文（屬後續候選）。

---

## 二、Slice A：`EN-TW02 + EN-TW03`（統一 Schema + 國小基礎 300 字教材庫）

### 1. Bounded Context
- **負責**：建立 108 課綱 Clean-Room 國小基礎 300 字教材庫與 12 大主題／程度／年段分類，向下相容既有 `EnglishWordPacks` API。
- **不負責**：音檔生成（`EN-TW06`）、句型教材（`EN-TW07`）、600/1200 進階字彙（`EN-TW08`）、UI 大改版（交由 Slice B）。

### 2. 統一資料 Schema（相容既有測試並預留 `EN-TW06` 欄位）

```json
{
  "id": "tw-food-1",
  "stage": "basic-300",
  "gradeBand": "低年級",
  "difficulty": "基礎",
  "topicId": "food-fruits",
  "topic": "食物與水果（一）",
  "topicGroup": "食物與水果",
  "sourcePolicy": "moe-108-clean-room",
  "entries": [
    {
      "word": "apple",
      "zh": "蘋果",
      "pos": "n.",
      "phonics": "ap-ple",
      "gradeBand": "低年級",
      "topic": "食物與水果（一）",
      "coreSpelling": true,
      "example": "I eat an apple."
    }
  ]
}
```

### 3. 規格與數量要求
- **12 大主題群組（`topicGroup`）全數覆蓋**：
  1. 食物與水果（`food-fruits`）
  2. 動物（`animals`）
  3. 家庭與人物（`family-people`）
  4. 學校與文具（`school-stationery`）
  5. 顏色與形狀（`colors-shapes`）
  6. 數字與時間（`numbers-time`）
  7. 衣物與配件（`clothes-accessories`）
  8. 天氣與季節（`weather-seasons`）
  9. 交通工具（`transportation`）
  10. 居家與場所（`home-places`）
  11. 動作與運動（`actions-sports`）
  12. 情緒與感受（`feelings-emotions`）
- **規模與切片**：
  - `stage: "basic-300"` 的不重複英文單字總數 **正好 300 字**（不含重複詞目），且 `coreSpelling: true` 標記至少 **180 字**。
  - 每個 pack 維持 **10～12 字**（符合既有 `tests/waved_english_packs.mjs` 的 `8 <= entries.length <= 12` 契約，也適合單張 A4 列印／單次練習）。
  - 所有 300 字須涵蓋 `低年級`、`中年級`、`高年級` 三個 `gradeBand`，且每筆皆具原創繁體中文釋義（`zh`）、自然拼讀拆解（`phonics`）與原創簡單例句（`example`）。
  - 建議保留既有 `packs` 相容匯出，並新增 `topics`（12 大主題 metadata）與篩選 helper（如 `filterPacks({ topicGroup, gradeBand, stage })`）。
- **同步更新署名**：在 `edu-hub/site/credits.html` 增補「國小英文主題教材庫」來源與 Clean-Room 說明。

### 4. BDD / TDD 驗收條件
- **Given** `EnglishWordPacks` 載入完成，**When** 執行單元測試，**Then**：
  1. 既有 `node --test tests/waved_english_packs.mjs` 全數通過。
  2. 新增 `tests/en_tw02_curriculum_packs.test.mjs` 驗證：
     - `basic-300` 不重複單字數 === 300；
     - `coreSpelling === true` 數 >= 180；
     - 12 大 `topicGroup` 皆有對應 packs；
     - 每個 pack 皆有 `sourcePolicy === 'moe-108-clean-room'`；
     - 無空白欄位、無重複 `id`、跨 pack 不重複詞目；
     - 負面測試：拒絕缺少必要欄位或未知 `mode` 的輸入。

---

## 三、Slice B：`EN-TW04 + EN-TW05`（英文教材選擇 UI + 接入聽寫卷／拼字／單字卡）

### 1. Bounded Context
- **負責**：升級 `edu-hub/site/dictation.js`（與必要樣式 `dictation.css`）的教材選擇器，讓家長可依「主題」與「年段／程度」快速篩選並一鍵帶入單字至現有聽寫卷、拼字練習單與單字卡。
- **不負責**：修改列印排版引擎核心、修改 A4 分頁邏輯、修改帳號同步或新增新考卷類型。

### 2. BDD 場景
- **Scenario 1（依主題與年段篩選教材）**：
  - **Given** 家長開啟英文聽寫卷、拼字練習紙或英文單字卡頁面，
  - **When** 選擇主題（例如「食物與水果」）或年段（例如「低年級」），
  - **Then** 下拉選單只顯示符合條件的教材包，並顯示該教材包的單字數與是否為 180 核心拼寫建議。
- **Scenario 2（帶入既有工具並保留覆蓋確認保護）**：
  - **Given** 輸入框已有家長自行輸入的單字，
  - **When** 切換現成教材包，
  - **Then** 維持既有 `window.confirm` 覆蓋確認；取消時保留原輸入，確認後以 `packs.toText(pack, mode)` 填入並更新題數與狀態提示。
- **Scenario 3（三種工具一致生效）**：
  - **Given** 同一份教材包，
  - **When** 分別在 `dictation`、`spelling`、`cards` 三個模式套用並點選「產生預覽」，
  - **Then** 三種工具皆正常產生預覽且無主控台錯誤。

### 3. 必跑驗證指令（Must-Test Paths）
1. `node --test tests/waved_english_packs.mjs`
2. `node --test tests/en_tw02_curriculum_packs.test.mjs`
3. `python tests/waved_english_ui.py`
4. `python tools/build_site.py --out <tmp_hub> --mode hub`
5. `python tools/build_site.py --out <tmp_legacy> --mode legacy`
6. `python tools/check_site_build.py <tmp_hub> <tmp_legacy>`

---

## 四、Codex 回報與交接要求

Codex 完成每個 Slice 後，請依專案契約回報：
1. 變更檔案清單與新增／修改測試檔案。
2. 上述驗證指令的實際輸出與通過數量（不可僅靠靜態檢查宣稱完成）。
3. 明確列出未驗證項目（如實機 iPhone Safari 列印）。
4. 不自動 push 或 merge 至 `main`，交回統整審查後再由 Owner 核准。
