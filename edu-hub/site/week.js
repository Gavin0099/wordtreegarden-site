(() => {
  "use strict";
  const key = (family) => `edu-week-v1-${family}`;
  const validate = (family, r) => {
    if (!r || typeof r !== "object") throw Error("教材格式無效");
    if (family === "zh") {
      const chars =
        typeof r.text === "string"
          ? Array.from(r.text).filter((c) => !/[\s、,，;；]/u.test(c))
          : [];
      if (
        !chars.length ||
        chars.length > 4000 || r.text.length > 12000 ||
        (r.largeStrokes !== undefined && typeof r.largeStrokes !== "boolean") ||
        chars.some((c) => !/\p{Script=Han}/u.test(c)) ||
        !Array.isArray(r.readings) ||
        chars.length !== r.readings.length ||
        r.readings.some(
          (x, i) =>
            !x ||
            x.char !== chars[i] ||
            typeof x.zhuyin !== "string" ||
            !(
              !x.zhuyin ||
              /^(?:˙[\u3105-\u312f\u31a0-\u31bf]{1,3}|[\u3105-\u312f\u31a0-\u31bf]{1,3}[ˊˇˋ˙]?)$/.test(
                x.zhuyin,
              )
            ),
        )
      )
        throw Error("國語教材或注音不完整");
      return {
        text: r.text,
        largeStrokes: r.largeStrokes === true,
        readings: r.readings.map((x) => ({ char: x.char, zhuyin: x.zhuyin })),
      };
    }
    if (
      r.version !== 1 ||
      !Array.isArray(r.materials) ||
      r.materials.length < 1 ||
      r.materials.length > 120 ||
      r.materials.some(
        (x) =>
          !x ||
          typeof x.word !== "string" ||
          !x.word.trim() || x.word !== x.word.trim() ||
          x.word.length > 48 ||
          /[|\r\n]/.test(x.word) ||
          typeof x.hint !== "string" || x.hint !== x.hint.trim() ||
          x.hint.length > 60 ||
          /[|\r\n]/.test(x.hint),
      ) ||
      !Array.isArray(r.order) ||
      r.order.length !== r.materials.length ||
      new Set(r.order).size !== r.order.length ||
      r.order.some(
        (i) => !Number.isInteger(i) || i < 0 || i >= r.materials.length,
      ) ||
      !Number.isInteger(r.seed) ||
      r.seed < 0 ||
      r.seed > 4294967295 ||
      typeof r.shuffled !== "boolean" ||
      (r.count !== undefined &&
        (!Number.isInteger(r.count) ||
          r.count < 1 ||
          r.count > r.materials.length))
    )
      throw Error("英文教材或順序不完整");
    return {
      version: 1,
      materials: r.materials.map((x) => ({ word: x.word, hint: x.hint })),
      order: [...r.order],
      seed: r.seed,
      shuffled: r.shuffled,
      count: r.count === undefined ? r.materials.length : r.count,
    };
  };
  // One envelope makes a two-subject import a single atomic localStorage write.
  const bundleKey = "edu-week-v2";
  const families = ["zh", "en"];
  const maxBytes = 200000;
  function state() {
    const raw = localStorage.getItem(bundleKey);
    if (raw !== null) {
      const data = JSON.parse(raw);
      if (!data || data.version !== 2 || !data.subjects || typeof data.subjects !== "object") throw Error("教材資料損壞");
      const result = {};
      for (const f of families) {
        const entry = data.subjects[f];
        if (entry === null) result[f] = null;
        else if (!entry || typeof entry.auto !== "boolean") throw Error("教材資料損壞");
        else result[f] = { recipe: validate(f, entry.recipe), auto: entry.auto };
      }
      return result;
    }
    const result = {};
    for (const f of families) {
      const old = localStorage.getItem(key(f));
      result[f] = old === null ? null : {recipe: validate(f, JSON.parse(old)), auto: false};
    }
    return result;
  }
  async function mutate(change) {
    if (!navigator.locks) throw Error("此瀏覽器無法安全更新教材，請使用支援的瀏覽器。");
    return navigator.locks.request("edu-week-v2", () => {
      const current = state();
      change(current);
      localStorage.setItem(bundleKey, JSON.stringify({version: 2, subjects: current}));
      window.dispatchEvent(new Event("edu-week-changed"));
    });
  }
  const description = (f, entry) => f === "zh"
    ? `${Array.from(entry.recipe.text).filter(c => !/[\s、,，;；]/u.test(c)).length} 個字`
    : `${entry.recipe.materials.length} 個單字・出題 ${entry.recipe.count} 題`;
  function mount(panel, family, adapter, host) {
    panel.className = "week-panel";
    panel.innerHTML = `<div><strong>本週教材</strong><p>只保留教材和設定於這個瀏覽器，不會自動保存編輯中的內容。</p></div><label><input type="checkbox" data-auto> 保留並於下次開啟時接續</label><div class="week-actions"><button type="button" data-save>保留本週教材</button><button type="button" data-load>使用已保留的教材</button><button type="button" data-forget>清除已保留的教材</button></div><p class="week-status" role="status" aria-live="polite"></p>`;
    const status = panel.querySelector(".week-status"), load = panel.querySelector("[data-load]"), auto = panel.querySelector("[data-auto]");
    if (host.id === "en-tool") load.textContent = "沿用上次題目";
    const input = host.querySelector(family === "zh" ? "#zh-input" : "#dictation-input");
    function refresh(message) {
      try {
        const saved = state()[family];
        load.disabled = !saved;
        auto.checked = !!saved?.auto;
        status.textContent = message || (saved ? `已保留：${description(family, saved)}。` : "尚未保留教材。");
      } catch (_) { load.disabled = true; status.textContent = "無法讀取保留教材；仍可繼續製作。請檢查資料或瀏覽器儲存設定。"; }
    }
    function apply(recipe, generate) {
      adapter.loadRecipe(recipe);
      if (family === "zh" && generate) {
        const button = host.querySelector("#zh-generate"), engine = host.querySelector(".zh-engine");
        const expected = input.value;
        const run = () => { if (input.value === expected && !button.disabled) button.click(); };
        if (button.disabled) engine.addEventListener("load", run, {once:true}); else run();
      }
      refresh("已載入教材，可確認、修改或列印。");
    }
    panel.querySelector("[data-save]").onclick = async () => {
      try {
        const recipe = validate(family, adapter.getRecipe()), chosen = auto.checked;
        const prior = JSON.stringify(state()[family]);
        if (prior !== "null" && !confirm("要以目前教材取代已保留的本週教材嗎？")) return;
        await mutate(s => { if (JSON.stringify(s[family]) !== prior) throw Error("教材已在其他分頁變更，請重新確認後再保留。"); s[family] = {recipe, auto: chosen}; });
        refresh(chosen ? "已保留；下次開啟時會接續。" : "已保留教材，選擇使用才會載入。");
      } catch (e) { status.textContent = e.message?.includes("教材") || e.message?.includes("預覽") || e.message?.includes("瀏覽器") ? e.message : "無法保留教材，請檢查瀏覽器儲存空間或設定；仍可繼續製作。"; }
    };
    load.onclick = () => {
      try {
        const saved = state()[family];
        if (!saved) return refresh();
        if (input.value.trim() && !confirm("使用已保留教材會取代目前輸入，繼續嗎？")) return;
        apply(saved.recipe, true);
      } catch (e) { status.textContent = e.message?.includes("單字卡最多") ? e.message : "無法載入教材，請檢查保留資料或繼續使用目前內容。"; }
    };
    panel.querySelector("[data-forget]").onclick = async () => {
      try {
        const prior = JSON.stringify(state()[family]);
        if (prior === "null") return refresh();
        if (!confirm("確定清除這個瀏覽器保留的本週教材？目前編輯內容不會清除。")) return;
        await mutate(s => { if (JSON.stringify(s[family]) !== prior) throw Error("教材已在其他分頁變更"); s[family] = null; });
        refresh("已清除保留的教材，目前輸入仍在。");
      } catch (_) { status.textContent = "無法清除教材，請檢查瀏覽器儲存設定。"; }
    };
    refresh();
    try {
      const saved = state()[family];
      const params = new URLSearchParams(location.search);
      if (saved && params.get("new") !== "1" && (saved.auto || params.get("resume") === "1") && !input.value.trim()) apply(saved.recipe, true);
    } catch (_) { /* Keep ordinary editing available. */ }
  }
  function home(el, options = {}) {
    if (!el) return;
    const backup = options.workbench ? `<details class="week-backup">
      <summary>教材備份與還原</summary>
      <p>下載備份或從檔案還原到這個瀏覽器。</p>
      <div class="week-actions">
        <button type="button" data-export>下載教材備份</button>
        <label class="week-file">匯入教材備份
          <input type="file" accept="application/json,.json" data-import>
        </label>
      </div>
      <div data-preview hidden><p data-summary></p>
        <div class="week-actions">
          <button type="button" data-confirm>確認匯入</button>
          <button type="button" data-cancel>取消</button>
        </div>
      </div>
    </details>` : "";
    el.innerHTML = `<div><span class="kicker">本週準備</span><h2>接續手邊的練習</h2><p>選擇已保留在這個瀏覽器的教材，繼續製作。</p><div data-cards></div>${backup}<p role="status" aria-live="polite" data-status></p></div>`;
    const cards = el.querySelector("[data-cards]");
    const status = el.querySelector("[data-status]");
    const preview = el.querySelector("[data-preview]");
    const file = el.querySelector("[data-import]");
    let pending = null, baseline = null, selection = 0;
    function refresh() {
      cards.replaceChildren();
      try {
        const s = state();
        for (const f of families) if (s[f]) {
          const a = document.createElement("a"); a.className = "week-return";
          a.href = (f === "zh" ? "/tools/chinese-worksheet/" : "/tools/english-dictation/") + "?resume=1";
          a.textContent = `接續${f === "zh" ? "國語" : "英文"}・${description(f, s[f])} ↗`;
          cards.append(a);

        }
        if (!cards.children.length) cards.textContent = "尚未保留教材。製作練習時可選擇保留，下次再回來接續。";
        if (!options.workbench) el.hidden = !cards.querySelector("a");
      } catch (_) { el.hidden = false; status.textContent = "無法讀取保留教材；仍可建立新練習。"; }
    }
    refresh();
    window.addEventListener("storage", event => {
      if (event.key === bundleKey || event.key === null ||
          families.some(f => event.key === key(f))) refresh();
    });
    window.addEventListener("edu-week-changed", refresh);
    if (!options.workbench) return;
    el.querySelector("[data-export]").onclick = () => {
      try {
        const s = state(), subjects = {};
        for (const f of families) if (s[f]) subjects[f] = s[f].recipe;
        if (!Object.keys(subjects).length) { status.textContent = "尚無可下載的教材。"; return; }
        const blob = new Blob([JSON.stringify({format:"edu-week-backup", version:1, subjects}, null, 2)], {type:"application/json"});
        const url = URL.createObjectURL(blob), a = document.createElement("a"); a.href = url; a.download = "本週教材備份.json"; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
        status.textContent = "已開始下載教材備份，請妥善保管檔案。";
      } catch (_) { status.textContent = "無法讀取教材，未下載備份。"; }
    };
    file.onchange = async () => {
      pending = null; preview.hidden = true;
      const currentSelection = ++selection;
      try {
        const chosen = file.files[0]; if (!chosen) return;
        if (chosen.size > maxBytes) throw Error("檔案過大，請選擇 200 KB 以內的教材備份。");
        const data = JSON.parse(await chosen.text());
        if (currentSelection !== selection) return;
        if (!data || data.format !== "edu-week-backup" || data.version !== 1 || !data.subjects || typeof data.subjects !== "object" || Array.isArray(data.subjects)) throw Error("備份格式不正確。");
        const names = Object.keys(data.subjects);
        if (!names.length || names.some(f => !families.includes(f))) throw Error("備份科目不正確。");
        const parsed = {}; for (const f of names) parsed[f] = validate(f, data.subjects[f]);
        // Verify existing data before presenting confirmation; re-read under lock on commit.
        const existing = state(); baseline = Object.fromEntries(names.map(f => [f, JSON.stringify(existing[f])])); pending = parsed;
        el.querySelector("[data-summary]").textContent = `即將匯入：${names.map(f => `${f === "zh" ? "國語" : "英文"} ${description(f, {recipe:parsed[f]})}（${f === "zh" ? Array.from(parsed[f].text).slice(0, 12).join("") : parsed[f].materials.slice(0, 3).map(x => x.word).join("、")}）`).join("、")}。同科已保留教材會被取代；其他科目保留。匯入後可自行選擇下次接續。`;
        preview.hidden = false; status.textContent = "請確認內容後再匯入。";
      } catch (e) { if (currentSelection !== selection) return; status.textContent = e.message?.includes("檔案過大") ? e.message : "無法讀取備份或現有教材；資料未變更。請確認檔案格式與瀏覽器設定。"; }
      file.value = "";
    };
    el.querySelector("[data-cancel]").onclick = () => { selection++; pending = null; preview.hidden = true; status.textContent = "已取消匯入，教材未變更。"; };
    el.querySelector("[data-confirm]").onclick = async () => {
      if (!pending) return;
      const incoming = pending;
      try {
        await mutate(s => { for (const f of Object.keys(incoming)) if (JSON.stringify(s[f]) !== baseline[f]) throw Error("教材已變更"); for (const f of Object.keys(incoming)) s[f] = {recipe:incoming[f], auto:false}; });
        pending = null; preview.hidden = true; status.textContent = "已匯入教材。"; refresh();
      } catch (_) { status.textContent = "匯入失敗，原有教材未變更。教材可能已在其他分頁變更，或瀏覽器儲存受限；請重新選檔後重試。"; }
    };
  }
  function readChineseForExam() {
    const raw = localStorage.getItem(bundleKey);
    if (raw !== null) {
      const data = JSON.parse(raw);
      if (!data || data.version !== 2 || !data.subjects || typeof data.subjects !== "object") throw Error("教材資料損壞");
      const entry = data.subjects.zh;
      if (entry === null) return null;
      if (!entry || typeof entry.auto !== "boolean") throw Error("國語教材資料損壞");
      return validate("zh", entry.recipe);
    }
    const old = localStorage.getItem(key("zh"));
    return old === null ? null : validate("zh", JSON.parse(old));
  }
  window.EduWeek = { mount, home, readChineseForExam };
})();
