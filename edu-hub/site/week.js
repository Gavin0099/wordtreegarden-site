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
          x.word.length > 100 ||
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
  function parseBundle(data) {
    {
      if (!data || data.version !== 2 || !data.subjects || typeof data.subjects !== "object") throw Error("教材資料損壞");
      const result = {};
      for (const f of families) {
        const entry = data.subjects[f];
        if (entry === null) result[f] = null;
        else if (!entry || typeof entry.auto !== "boolean") throw Error("教材資料損壞");
        else {
          const recipe = validate(f, entry.recipe);
          const length = f === "zh" ? recipe.readings.length : recipe.materials.length;
          if (entry.review !== undefined && (!Array.isArray(entry.review) || new Set(entry.review).size !== entry.review.length || entry.review.some(i => !Number.isInteger(i) || i < 0 || i >= length))) throw Error("練習標記損壞");
          result[f] = { recipe, auto: entry.auto };
          if (["personal-input","local-only"].includes(entry.source)) result[f].source = entry.source;
          if (["personal-input","local-only"].includes(entry.previousSource)) result[f].previousSource = entry.previousSource;
          if (entry.review?.length) result[f].review = [...entry.review];
          if (entry.previous !== undefined) result[f].previous = validate(f, entry.previous);
        }
      }
      return result;
    }
  }
  const familyAccess = () => window.EduFamilyLearning?.active() ? window.EduFamilyLearning : null;
  const localOnly = () => {
    const s = window.EduFamilySync?.getState?.();
    return s?.authenticated === true && !s.enabled && !window.EduFamilyLearning?.active?.();
  };
  const localNote = "目前為已登入本機練習；如需保留本週教材，請至 /account/ 啟用家庭同步並選擇孩子。";
  function authorizePracticeRead() {
    const bridge = window.EduFamilyLearning;
    const scope = readScope();
    const authorized = bridge ? bridge.readToolScope?.().status === "valid" : scope.ok && scope.value === null;
    if (!authorized) throw Error("目前無法確認教材所屬的使用身分。");
  }
  function state() {
    authorizePracticeRead();
    const scope = familyAccess();
    if (scope) return parseBundle({version:2, subjects:scope.store.subjects()});
    return guestState();
  }
  function guestState() {
    if (localOnly()) return {zh:null, en:null};
    const raw = localStorage.getItem(bundleKey);
    if (raw !== null) return parseBundle(JSON.parse(raw));
    const result = {};
    for (const f of families) {
      const old = localStorage.getItem(key(f));
      result[f] = old === null ? null : {recipe: validate(f, JSON.parse(old)), auto: false};
    }
    return result;
  }
  async function mutate(change, inputSubject) {
    const scope = familyAccess();
    if (scope) {
      if (scope.loadPending || scope.loadFailed) authorizePracticeRead();
      return scope.store.changeSubjects(current => {
        const validated = parseBundle({version:2, subjects:current});
        change(validated);
        for (const f of families) {
          if (validated[f] && current[f]?.source) validated[f].source = current[f].source;
          current[f] = validated[f];
        }
      }, inputSubject);
    }
    if (localOnly()) throw Error(localNote);
    if (!navigator.locks) throw Error("此瀏覽器無法安全更新教材，請使用支援的瀏覽器。");
    return navigator.locks.request("edu-week-v2", () => {
      if (localOnly() || familyAccess()) throw Error(localNote);
      const current = state();
      change(current);
      localStorage.setItem(bundleKey, JSON.stringify({version: 2, subjects: current}));
      window.dispatchEvent(new Event("edu-week-changed"));
    });
  }
  const description = (f, entry) => f === "zh"
    ? `${Array.from(entry.recipe.text).filter(c => !/[\s、,，;；]/u.test(c)).length} 個字`
    : `${entry.recipe.materials.length} 個單字・出題 ${entry.recipe.count} 題`;
  function replacement(family, old, recipe, auto, source) {
    const entry = {recipe, auto};
    if (source) entry.source = source;
    if (old) {
      const changed = JSON.stringify(old.recipe) !== JSON.stringify(recipe);
      const previous = changed ? old.recipe : old.previous;
      if (previous) {
        entry.previous = previous;
        if (!familyAccess()) entry.previousSource = (changed ? old.source : old.previousSource) ?? "local-only";
      }
      const oldItems = family === "zh" ? old.recipe.readings : old.recipe.materials;
      const items = family === "zh" ? recipe.readings : recipe.materials;
      // Appending items or editing print settings preserves the marked positions.
      if (old.review?.length && oldItems.every((item, i) => JSON.stringify(item) === JSON.stringify(items[i]))) {
        entry.review = old.review;
      }
    }
    return entry;
  }
  function reviewRecipe(family, entry) {
    const selected = new Set(entry.review || []), r = entry.recipe;
    if (family === "zh") {
      const readings = r.readings.filter((_, i) => selected.has(i));
      if (!readings.length) return null;
      return validate(family, {text: readings.map(x => x.char).join(""), readings, largeStrokes: r.largeStrokes});
    }
    const indexes = r.order.filter(i => selected.has(i));
    if (!indexes.length) return null;
    const materials = indexes.map(i => r.materials[i]);
    return validate(family, {version:1, materials, order:materials.map((_, i) => i), seed:r.seed, shuffled:false, count:materials.length});
  }
  function mount(panel, family, adapter, host) {
    const access = familyAccess();
    if (access) void access.ready.then(() => mountReady(panel, family, adapter, host));
    else mountReady(panel, family, adapter, host);
  }
  function mountReady(panel, family, adapter, host) {
    panel.className = "week-panel";
    panel.innerHTML = `<div><strong>本週教材</strong><p>${familyAccess()
      ? "會同步這個孩子的自編教材、出題設定、上一份及重練標記。編輯中的內容等到確認保留才會傳送。"
      : window.EduFamilyLearning
        ? "保留教材與設定在這個瀏覽器。已保留的自編教材可在啟用同步後，經家長確認帶入。"
        : "保留教材與設定在這個瀏覽器。編輯中的內容需要手動保留。"
}</p></div><label><input type="checkbox" data-auto> 保留並於下次開啟時接續</label><div class="week-actions"><button type="button" data-save>保留本週教材</button><button type="button" data-load>使用已保留的教材</button><button type="button" data-forget>清除已保留的教材</button></div><p class="week-status" role="status" aria-live="polite"></p>`;
    const status = panel.querySelector(".week-status"), load = panel.querySelector("[data-load]"), auto = panel.querySelector("[data-auto]");
    if (host.id === "en-tool") load.textContent = "沿用上次題目";
    const input = host.querySelector(family === "zh" ? "#zh-input" : "#dictation-input");
    const curriculumTransfer = family === "zh" && new URLSearchParams(location.search).get("from") === "curriculum";
    let enteredSource = curriculumTransfer ? "local-only" : "personal-input";
    host.addEventListener("edu-local-only-source", () => { enteredSource = "local-only"; });
    function refresh(message) {
      try {
        const isolated = localOnly();
        panel.querySelector('[data-save]').disabled = isolated;
        panel.querySelector('[data-forget]').disabled = isolated;
        auto.disabled = isolated;
        const saved = state()[family];
        load.disabled = !saved;
        auto.checked = !!saved?.auto;
        status.textContent = isolated ? localNote : message || (saved ? `已保留：${description(family, saved)}。` : "尚未保留教材。");
      } catch (_) { load.disabled = true; status.textContent = "無法讀取保留教材；仍可繼續製作。請檢查資料或瀏覽器儲存設定。"; }
    }
    function apply(recipe, generate, provenance) {
      enteredSource = !curriculumTransfer && provenance === "personal-input" ? "personal-input" : "local-only";
      adapter.loadRecipe(recipe, {localOnly:enteredSource === 'local-only'});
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
        if (prior !== "null" && !confirm("要保留目前內容嗎？教材有變更時，原本的教材會移到上一份。")) return;
        await mutate(s => { if (JSON.stringify(s[family]) !== prior) throw Error("教材已在其他分頁變更，請重新確認後再保留。"); if (familyAccess() && (enteredSource !== "personal-input" || adapter.isLocalOnly?.())) throw Error("這份教材來源限於訪客本機，請重新開啟空白製作頁。");
          s[family] = replacement(family, s[family], recipe, chosen, adapter.isLocalOnly?.() ? "local-only" : enteredSource);
        }, family);
        refresh(chosen ? "已保留；下次開啟時會接續。" : "已保留教材，選擇使用才會載入。");
      } catch (e) { status.textContent = e.message?.includes("教材") || e.message?.includes("預覽") || e.message?.includes("瀏覽器") ? e.message : "無法保留教材，請檢查瀏覽器儲存空間或設定；仍可繼續製作。"; }
    };
    load.onclick = () => {
      try {
        const saved = state()[family];
        if (!saved) return refresh();
        if (input.value.trim() && !confirm("使用已保留教材會取代目前輸入，繼續嗎？")) return;
        apply(saved.recipe, true, saved.source);
      } catch (e) { status.textContent = e.message?.includes("單字卡最多") ? e.message : "無法載入教材，請檢查保留資料或繼續使用目前內容。"; }
    };
    panel.querySelector("[data-forget]").onclick = async () => {
      try {
        const prior = JSON.stringify(state()[family]);
        if (prior === "null") return refresh();
        if (!confirm("確定清除此科保留的教材、上一份及複習標記？目前編輯內容仍可使用。")) return;
        await mutate(s => { if (JSON.stringify(s[family]) !== prior) throw Error("教材已在其他分頁變更"); s[family] = null; });
        refresh("已清除保留的教材，目前輸入仍在。");
      } catch (_) { status.textContent = "無法清除教材，請檢查瀏覽器儲存設定。"; }
    };
    let initialLoadDone = false, inputEdited = false;
    input.addEventListener("input", () => { inputEdited = true; });
    function initialLoad() {
      if (initialLoadDone) return;
      const sync = window.EduFamilySync?.getState?.();
      if (!familyAccess() && (sync?.pending || ["loading", "syncing", "unavailable", "conflict"].includes(sync?.phase) ||
          sync?.authenticated || sync?.enabled || ((sync || window.EduFamilyLearning) && sync?.authenticated !== false))) return;
      initialLoadDone = true;
      if (inputEdited || input.value.trim()) return;
      try {
      const saved = state()[family];
      const params = new URLSearchParams(location.search);
      if (saved && params.get("practice") === "review") {
        const recipe = reviewRecipe(family, saved);
        if (recipe) { apply(recipe, true, saved.source); status.textContent = "已載入勾選項目供重練；原教材未變更。"; }
        else status.textContent = "沒有可重練的勾選項目，請回練習桌確認。";
      } else if (saved && params.get("practice") === "previous") {
        if (saved.previous) { apply(saved.previous, true, familyAccess() ? saved.source : saved.previousSource); status.textContent = "已載入上一份教材；原教材未變更。"; }
        else status.textContent = "找不到上一份教材，請回練習桌確認。";
      } else if (saved && params.get("new") !== "1" && !params.get("example") && (saved.auto || params.get("resume") === "1") && !input.value.trim()) apply(saved.recipe, true, saved.source);
      } catch (_) { /* Keep ordinary editing available. */ }
    }
    window.addEventListener("edu-family-sync-changed", () => { refresh(); initialLoad(); });
    refresh();
    initialLoad();
  }
  let readingHelpers;
  function loadReadingHelpers() {
    if (!readingHelpers) {
      const load = name => new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = name;
        script.onload = resolve;
        script.onerror = reject;
        document.head.append(script);
      });
      const progress = typeof ReadingProgress !== "undefined" ? Promise.resolve()
        : import("/reading-helpers.js").then(({loadReadingProgress}) => loadReadingProgress());
      readingHelpers = progress.then(() => window.ReadingLocalProgress || load("/reading-local-progress.js"))
        .catch(error => { readingHelpers = null; throw error; });
    }
    return readingHelpers;
  }
  function home(el, options = {}) {
    if (!el) return;
    const showBackup = options.workbench && !options.hideBackup;
    const backup = showBackup ? `<details class="week-backup">
      <summary>教材備份與還原</summary>
      <p>教材分享檔只包含本週教材內容，不含上一份、重練標記或閱讀進度。家庭本機備份包含這些已保留的資料；下載前請確認要攜帶的內容。檔案未加密，請自行妥善保管。這是手動搬移，不會同步帳號或雲端。</p>
      <div class="week-actions">
        <button type="button" data-export>下載教材分享檔</button>
        <button type="button" data-family-export>下載家庭本機備份</button>
        <label class="week-file">匯入分享檔或家庭本機備份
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
    el.innerHTML = `<div><span class="kicker">本週準備</span><h2>接續手邊的練習</h2><p data-source>選擇已保留在這個瀏覽器的教材，繼續製作。</p><div data-cards></div><div data-reading></div>${backup}<p role="status" aria-live="polite" data-status></p></div>`;
    if (options.backupOnly) {
      el.querySelector(".kicker").remove();
      el.querySelector("h2").remove();
      el.querySelector("p").remove();
      el.querySelector("[data-cards]").hidden = true;
      el.querySelector("[data-reading]").hidden = true;
    }
    const cards = el.querySelector("[data-cards]");
    const status = el.querySelector("[data-status]");
    const preview = el.querySelector("[data-preview]");
    const file = el.querySelector("[data-import]");
    let pending = null, baseline = null, selection = 0;
    const readError = "無法讀取保留教材；仍可建立新練習。";
    const readPending = "正在讀取所選孩子的教材…";
    let statusScope;
    function refresh() {
      if (options.backupOnly) {
        const panel = el.querySelector(".week-backup");
        if (panel) panel.hidden = Boolean(familyAccess()) || localOnly();
        const guidance = "先停用同步，即可管理訪客如何備份與還原這台裝置的現有資料。";
        if (familyAccess()) status.textContent = guidance;
        else if (status.textContent === guidance) status.textContent = "";
        return;
      }
      cards.replaceChildren();
      const scope = familyAccess();
      const familyState = window.EduFamilySync?.getState();
      const scopeId = scope ? (scope.selection?.()?.child || familyState?.activeChild || "pending") : "guest";
      if (scopeId !== statusScope) {
        status.textContent = "";
        statusScope = scopeId;
      }
      const source = el.querySelector("[data-source]");
      if (source) source.textContent = localOnly() ? localNote : scope
        ? "從這個孩子已保留的教材接著練習。"
        : "選擇已保留在這個瀏覽器的教材，繼續製作。";
      try {
        const s = state();
        if (status.textContent === readError || status.textContent === readPending) status.textContent = "";
        for (const f of families) if (s[f]) {
          if (!options.workbench) {
            const a = document.createElement("a"); a.className = "week-return";
            a.href = (f === "zh" ? "/tools/chinese-worksheet/" : "/tools/english-dictation/") + "?resume=1";
            a.textContent = `接續${f === "zh" ? "國語" : "英文"}・${description(f, s[f])} ↗`;
            cards.append(a);
          }
          if (options.workbench) {
            const entry = s[f], recipe = entry.recipe;
            const panel = document.createElement("section");
            panel.dataset.practice = f;
            const title = document.createElement("h3"); title.id = `practice-heading-${f}`; title.textContent = `${f === "zh" ? "國語" : "英文"}需要再練習的項目`;
            panel.setAttribute("aria-labelledby", title.id);
            const help = document.createElement("p"); help.textContent = "勾選需要再練習的項目，練習後可清除標記。";
            const list = document.createElement("div");
            const selected = new Set(entry.review || []);
            const order = f === "zh" ? recipe.readings.map((_, i) => i) : recipe.order;
            const indices = f === "zh" ? order : order.filter((i, position) => position < recipe.count || selected.has(i));
            const recipeBaseline = JSON.stringify(recipe);
            for (const [position, index] of indices.entries()) {
              const label = document.createElement("label"); label.className = "practice-item";
              const box = document.createElement("input"); box.type = "checkbox"; box.dataset.practiceItem = ""; box.value = String(index); box.checked = selected.has(index);
              const item = f === "zh" ? recipe.readings[index] : recipe.materials[index];
              const text = document.createElement("span"); text.textContent = f === "zh" ? `${position + 1}. ${item.char}${item.zhuyin ? `（${item.zhuyin}）` : ""}` : `${position + 1}. ${item.word}${item.hint ? `（${item.hint}）` : ""}${position >= recipe.count ? "・前次標記" : ""}`;
              box.onchange = async () => {
                try {
                  await mutate(current => {
                    if (!current[f] || JSON.stringify(current[f].recipe) !== recipeBaseline) throw Error("教材已變更");
                    const marks = new Set(current[f].review || []);
                    if (box.checked) marks.add(index); else marks.delete(index);
                    if (marks.size) current[f].review = order.filter(i => marks.has(i)); else delete current[f].review;
                  });
                  status.textContent = "已更新練習標記。";
                  const listAt = `[data-practice="${f}"]`;
                  (cards.querySelector(`${listAt} [data-practice-item][value="${index}"]`)
                    || cards.querySelector(`${listAt} [data-practice-item]`))?.focus({preventScroll:true});
                } catch (_) { status.textContent = "無法更新標記；教材可能已變更或瀏覽器儲存受限，請重新確認。"; refresh(); }
              };
              label.append(box, text); list.append(label);
            }
            const actions = document.createElement("div"); actions.className = "week-actions";
            const print = document.createElement("a"); print.dataset.practicePrint = ""; print.href = (f === "zh" ? "/tools/chinese-worksheet/" : "/tools/english-dictation/") + "?practice=review"; print.textContent = `重練勾選項目（${selected.size}）`;
            if (!selected.size) { print.setAttribute("aria-disabled", "true"); print.removeAttribute("href"); }
            const complete = document.createElement("button"); complete.type = "button"; complete.dataset.practiceComplete = ""; complete.textContent = "練習完成，清除標記"; complete.disabled = !selected.size;
            complete.onclick = async () => {
              try {
                await mutate(current => {
                  if (!current[f] || JSON.stringify(current[f].recipe) !== recipeBaseline || JSON.stringify(current[f].review || []) !== JSON.stringify(entry.review || [])) throw Error("標記已變更");
                  delete current[f].review;
                });
                status.textContent = "已清除練習標記。";
                cards.querySelector(`[data-practice="${f}"] [data-practice-item]`)?.focus({preventScroll:true});
              } catch (_) { status.textContent = "無法清除標記；教材或標記可能已變更，請重新確認。"; refresh(); }
            };
            actions.append(print, complete);
            if (entry.previous) {
              const previous = document.createElement("a"); previous.dataset.practicePrevious = ""; previous.href = (f === "zh" ? "/tools/chinese-worksheet/" : "/tools/english-dictation/") + "?practice=previous"; previous.textContent = "重印上一份教材"; actions.append(previous);
            }
            panel.append(title, help, list, actions);
            if (f === "zh") {
              const exam = document.createElement("a");
              exam.href = "/tools/chinese-exam/";
              exam.textContent = "用本週國字準備詞語測驗";
              panel.append(exam);
            }
            cards.append(panel);
          }
        }
        if (!cards.children.length) cards.textContent = "尚未保留教材。製作練習時可選擇保留，下次再回來接續。";
        if (!options.workbench) el.hidden = !cards.querySelector("a");
      } catch (_) {
        el.hidden = false;
        const loading = scope && (!familyState || ["loading", "syncing"].includes(familyState.phase));
        status.textContent = loading ? readPending : readError;
      }
    }
    refresh();
    if (options.workbench && !options.backupOnly) {
      const reading = el.querySelector("[data-reading]");
      const refreshReading = () => {
        reading.replaceChildren();
        const heading = document.createElement("h3"); heading.textContent = "已保留的閱讀進度";
        reading.append(heading);
        try {
          let count = 0;
          for (const [key, raw] of Object.entries(ReadingProgress.savedEntries())) {
            const {lesson} = ReadingProgress.resolveKey(key);
            const {slug} = lesson;
            count++;
            try {
              const {value} = ReadingProgress.parse(slug, raw);
              const link = document.createElement("a"); link.className = "week-return";
              link.href = (slug === "bookshelf" ? "/reading/" : `/reading/${encodeURIComponent(slug)}/`) + "#reading-progress-controls";
              link.textContent = `已保留：${lesson.title}・${value.stage === "reading" ? "讀文章" : "作答"}（開啟後可選擇接續）`;
              reading.append(link);
            } catch (_) {
              const row = document.createElement("p");
              row.append(document.createTextNode("有一筆過期或無法讀取的閱讀進度。 "));
              const remove = document.createElement("button"); remove.type = "button"; remove.textContent = "清除這筆進度";
              remove.onclick = async () => {
                if (!confirm("確定清除這筆無法接續的閱讀進度？")) return;
                try {
                  const {raw: current, prior} = ReadingProgress.entry(slug);
                  if (current !== raw) throw Error("changed");
                  const synced = await ReadingProgress.saveStored(slug, null, prior);
                  refreshReading();
                  status.textContent = synced === false ? "等待同步；同步成功後才會清除進度。" : "已清除這筆閱讀進度。";
                } catch (_) { status.textContent = "無法清除，資料可能已在其他分頁變更或儲存受限。"; refreshReading(); }
              };
              row.append(remove); reading.append(row);
            }
          }
          if (!count) reading.append(document.createTextNode(familyAccess()
            ? "尚未保留閱讀進度。閱讀時可自行選擇保留到所選孩子。"
            : "尚未保留閱讀進度。閱讀時可自行選擇保留在此瀏覽器。"));
        } catch (_) { reading.append(document.createTextNode("無法讀取本機閱讀進度；仍可開啟文章。")); }
      };
      loadReadingHelpers().then(() => {
        window.ReadingLocalProgress.onChange(refreshReading);
        refreshReading();
        window.dispatchEvent(new Event("edu-reading-changed"));
      }, () => {
        reading.textContent = "無法載入閱讀進度，請重新整理後再試。";
      });
      window.addEventListener("edu-reading-changed", refreshReading);
    }
    window.addEventListener("storage", event => {
      if (event.key === bundleKey || event.key === null ||
          families.some(f => event.key === key(f))) refresh();
    });
    window.addEventListener("edu-week-changed", refresh);
    if (!showBackup) return;
    void loadReadingHelpers().catch(() => {});
    el.querySelector("[data-export]").onclick = () => {
      if (familyAccess() || localOnly()) return;
      try {
        const s = state(), subjects = {};
        for (const f of families) if (s[f]) subjects[f] = s[f].recipe;
        if (!Object.keys(subjects).length) { status.textContent = "尚無可下載的教材。"; return; }
        const blob = new Blob([JSON.stringify({format:"edu-week-backup", version:1, subjects}, null, 2)], {type:"application/json"});
        const url = URL.createObjectURL(blob), a = document.createElement("a"); a.href = url; a.download = "本週教材備份.json"; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
        status.textContent = "已開始下載教材備份，請妥善保管檔案。";
      } catch (_) { status.textContent = "無法讀取教材，未下載備份。"; }
    };
    el.querySelector("[data-family-export]").onclick = () => {
      if (familyAccess() || localOnly()) return;
      try {
        if (typeof ReadingProgress === "undefined") throw Error("閱讀資料尚未載入");
        const subjects = state(), reading = {};
        for (const item of Object.values(subjects)) if (item) {
          delete item.source;
          delete item.previousSource;
        }
        for (const [key, raw] of Object.entries(ReadingProgress.guestBackupEntries())) {
          reading[key] = ReadingProgress.exportStoredValue(key, raw);
        }
        if (!families.some(f => subjects[f]) && !Object.keys(reading).length) throw Error("尚無可備份的本機學習資料");
        const content = JSON.stringify({format:"edu-family-local-backup", version:1, subjects, reading}, null, 2);
        if (new Blob([content]).size > maxBytes) throw Error("備份超過 200 KB，未下載");
        const url = URL.createObjectURL(new Blob([content], {type:"application/json"}));
        const a = document.createElement("a"); a.href = url; a.download = "家庭本機學習備份.json"; a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        status.textContent = "已開始下載家庭本機備份，請妥善保管。";
      } catch (e) { status.textContent = `無法下載家庭備份：${e.message}；資料未變更。`; }
    };
    file.onchange = async () => {
      if (familyAccess() || localOnly()) return;
      pending = null; preview.hidden = true;
      const currentSelection = ++selection;
      try {
        const chosen = file.files[0]; if (!chosen) return;
        if (chosen.size > maxBytes) throw Error("檔案過大，請選擇 200 KB 以內的教材備份。");
        const data = JSON.parse(await chosen.text());
        if (currentSelection !== selection || localOnly() || familyAccess()) return;
        if (data?.format === "edu-family-local-backup") {
          if (data.version !== 1 || !data.reading || typeof data.reading !== "object" || Array.isArray(data.reading) || typeof ReadingProgress === "undefined") throw Error("家庭備份格式不正確");
          const only = (object, allowed) => object && typeof object === "object" && !Array.isArray(object) && Object.keys(object).every(k => allowed.includes(k));
          if (!only(data, ["format", "version", "subjects", "reading"]) || !only(data.subjects, families)) throw Error("家庭備份包含不支援的資料");
          for (const f of families) {
            const entry = data.subjects[f];
            if (entry === null) continue;
            if (!only(entry, ["recipe", "auto", "review", "previous"])) throw Error("家庭教材包含不支援的資料");
            for (const recipe of [entry.recipe, entry.previous].filter(Boolean)) {
              if (!only(recipe, f === "zh" ? ["text", "largeStrokes", "readings"] : ["version", "materials", "order", "seed", "shuffled", "count"])) throw Error("家庭教材包含不支援的資料");
              const rows = f === "zh" ? recipe.readings : recipe.materials;
              if (!Array.isArray(rows) || rows.some(row => !only(row, f === "zh" ? ["char", "zhuyin"] : ["word", "hint"]))) throw Error("家庭教材包含不支援的資料");
            }
          }
          const subjects = parseBundle({version:2, subjects:data.subjects});
          const reading = {};
          for (const [key, value] of Object.entries(data.reading)) {
            if (!only(value, ["version", "contentId", "stage", "page", "active", "answers", "completed"])) throw Error("閱讀進度包含不支援的資料");
            const resolved = ReadingProgress.resolveKey(key);
            if (resolved && !resolved.current) continue;
            reading[key] = ReadingProgress.exportStoredValue(key, JSON.stringify(value));
          }
          const names = families.filter(f => subjects[f]);
          const slugs = Object.keys(reading);
          if (!names.length && !slugs.length) throw Error("家庭備份沒有資料");
          const existing = state();
          const keys = [bundleKey, ...families.map(key), ...slugs.flatMap(ReadingProgress.guestBackupKeys)];
          baseline = Object.fromEntries(keys.map(k => [k, localStorage.getItem(k)]));
          pending = {familyBackup:true, subjects, reading};
          const conflicts = names.filter(f => existing[f]).map(f => f === "zh" ? "國語教材" : "英文教材");
          conflicts.push(...slugs.filter(key => ReadingProgress.guestBackupKeys(key).some(name => baseline[name] !== null))
            .map(key => `閱讀：${ReadingProgress.resolveKey(key).lesson.title}`));
          el.querySelector("[data-summary]").textContent = `家庭備份包含：${names.map(f => (f === "zh" ? "國語" : "英文") + "本週、上一份與重練標記（若有）").join("、") || "無教材"}；閱讀進度 ${slugs.length} 篇。衝突：${conflicts.join("、") || "無"}。確認後會取代列出的同科教材及同篇閱讀進度，其餘保留；取消不會變更。`;
          preview.hidden = false; status.textContent = "請核對範圍及衝突，再決定是否還原。";
          return;
        }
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
      if (familyAccess() || localOnly()) return;
      if (!pending) return;
      const incoming = pending;
      if (incoming.familyBackup) {
        try {
          if (!navigator.locks) throw Error("此瀏覽器無法安全更新資料");
          await navigator.locks.request("edu-week-v2", () => {
            if (localOnly() || familyAccess()) throw Error(localNote);
            for (const [k, value] of Object.entries(baseline)) if (localStorage.getItem(k) !== value) throw Error("資料已在其他分頁變更，請重新選檔");
            const current = state();
            for (const f of families) if (incoming.subjects[f]) current[f] = incoming.subjects[f];
            const writes = {[bundleKey]:JSON.stringify({version:2, subjects:current})};
            for (const [key, value] of Object.entries(incoming.reading)) {
              const [name] = ReadingProgress.guestBackupKeys(key);
              writes[name] = JSON.stringify(value);
            }
            const old = Object.fromEntries(Object.keys(writes).map(k => [k, localStorage.getItem(k)]));
            try {
              for (const [k, value] of Object.entries(writes)) localStorage.setItem(k, value);
              for (const [k, value] of Object.entries(writes)) if (localStorage.getItem(k) !== value) throw Error("資料讀回不一致");
            } catch (e) {
              try { for (const [k, value] of Object.entries(old)) value === null ? localStorage.removeItem(k) : localStorage.setItem(k, value); }
              catch (_) { throw Error("還原失敗且無法完整恢復，請檢查本機資料"); }
              throw Error("還原失敗，已恢復原有資料");
            }
          });
          pending = null; preview.hidden = true; status.textContent = "已還原家庭本機資料。";
          window.dispatchEvent(new Event("edu-week-changed"));
          window.dispatchEvent(new Event("edu-reading-changed"));
        } catch (e) { status.textContent = e.message; }
        return;
      }
      try {
        await mutate(s => { for (const f of Object.keys(incoming)) if (JSON.stringify(s[f]) !== baseline[f]) throw Error("教材已變更"); for (const f of Object.keys(incoming)) s[f] = replacement(f, s[f], incoming[f], false, "local-only"); });
        pending = null; preview.hidden = true; status.textContent = "已匯入教材。"; refresh();
      } catch (_) { status.textContent = "匯入失敗，原有教材未變更。教材可能已在其他分頁變更，或瀏覽器儲存受限；請重新選檔後重試。"; }
    };
  }
  function readChineseForExam() {
    authorizePracticeRead();
    if (localOnly()) return null;
    if (familyAccess()) return state().zh?.recipe ?? null;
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
  function guestTransferSubjects() {
    const subjects = guestState(), eligible = {zh:null, en:null};
    let skipped = 0;
    for (const f of families) {
      const item = subjects[f];
      if (!item) continue;
      if (item.source !== "personal-input") { skipped++; continue; }
      if (item.previous && item.previousSource !== "personal-input") {
        skipped++;
        delete item.previous;
      }
      delete item.previousSource;
      eligible[f] = item;
    }
    return {subjects:eligible,skipped};
  }
  function dashboardSummary() {
    const saved = state();
    let reading = null;
    try { if (typeof ReadingProgress !== "undefined") reading = Object.keys(ReadingProgress.savedEntries()).length; } catch (_) {}
    return {chinese:saved.zh?.recipe?.readings?.length ?? 0, english:saved.en?.recipe?.materials?.length ?? 0,
      reading, review:(saved.zh?.review?.length ?? 0) + (saved.en?.review?.length ?? 0)};
  }
  function readScope() {
    try {
      const raw = sessionStorage.getItem("edu-family-scope-v1");
      if (raw === null) return {ok:true, value:null};
      const selected = JSON.parse(raw);
      if (!selected || ["owner", "session", "family", "child"].some(key => typeof selected[key] !== "string" || !selected[key]) ||
          typeof selected.expires !== "number" || selected.expires * 1000 <= Date.now()) return {ok:false, value:null};
      return {ok:true, value:JSON.stringify([selected.owner, selected.session, selected.family, selected.child])};
    } catch (_) { return {ok:false, value:null}; }
  }
  function readChineseReview() {
    const entry = state().zh;
    return entry ? reviewRecipe("zh", entry) : null;
  }
  window.EduWeek = { mount, home, readChineseForExam, readChineseReview, readScope, guestTransferSubjects, parseBundle, dashboardSummary };
})();
