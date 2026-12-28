window.EduChinese = {
  mount(host, {lessonSession, createPrivateSurface}) {
    host.innerHTML = `
      <div class="zh-work">
        <div class="zh-editor">
          <div class="zh-sources" aria-label="選擇教材來源"><button type="button" data-source="textbook"><span aria-hidden="true" class="source-icon">▤</span><span>課本教材</span></button><button type="button" data-source="custom"><span aria-hidden="true" class="source-icon">✎</span><span>自訂生字</span></button><button type="button" data-source="review"><span aria-hidden="true" class="source-icon">↻</span><span>錯題複習</span></button></div>
          <div class="lesson-handoff" data-lesson-handoff aria-live="polite"></div><div class="lesson-summary"></div><div class="zh-picker" hidden><p role="status">正在準備課次…</p></div><div class="zh-photo" hidden></div><p class="zh-source-status" role="status"></p>
          <label for="zh-input">本次練習生字</label>
          <p id="zh-format">選課帶入或直接貼上。空格、換行、頓號、逗號和分號都可以分隔，重複字照原順序保留。</p>
          <textarea id="zh-input" rows="3" autocomplete="off" aria-describedby="zh-format zh-count zh-problem" placeholder="例如：蘋果、學校、朋友"></textarea>
          <div class="zh-draft-actions">
            <span id="zh-count"></span>
            <button type="button" class="zh-sample">填入範例</button>
            <button type="button" class="zh-clear" disabled>清空</button>
            <button type="button" class="zh-undo" hidden>復原清空</button>
          </div>
          <p id="zh-problem" role="status"></p>
          <button type="button" class="zh-clean" hidden>移除非國字</button>
          <p class="zh-data-note">練習紙在瀏覽器產生。登入後保留的自訂教材可同步，課本與照片限本機使用。</p>
          <details class="zh-readings"><summary>破音字注音微調（選填，留空使用預設讀音）</summary><p>重複字請分別確認。</p><div class="zh-reading-list"></div></details>
          <div class="zh-options">
            <label for="zh-grid">格線樣式<select id="zh-grid">
              <option value="tian">田字格</option><option value="mi">米字格</option><option value="square">方格</option>
            </select></label>
            <label for="zh-paper">紙張尺寸<select id="zh-paper">
              <option value="a4">A4</option><option value="b5">B5</option>
            </select></label>
            <label class="zh-zhuyin-option"><input type="checkbox" id="zh-show-zhuyin" checked> 顯示注音</label>
          </div>
          <div class="zh-large-option-wrap" hidden>
            <label class="zh-large-option"><input type="checkbox" id="zh-large-strokes"> <span class="zh-large-option-text"></span></label>
            <p>20 筆以上且有完整筆順資料的字，每種字加一頁。</p>
          </div>
          <p class="zh-capacity" hidden></p>
          <div class="zh-actions" role="group" aria-label="練習紙操作" data-line-output-actions>
            <button id="zh-generate" type="button" disabled>產生練習紙</button>
            <button id="zh-download" type="button" data-line-output disabled>下載 PDF</button>
            <button id="zh-print" type="button" data-line-output disabled>列印</button>
          </div>
          <p class="zh-status" role="status" aria-live="polite">正在載入國字工具…</p>
          <button type="button" class="zh-retry" hidden>重新載入國字工具</button>
          <p class="zh-warning" role="status"></p>
          <button type="button" class="zh-to-exam">用這份內容準備考卷</button>
          <details class="zh-advanced"><summary>進階排版模式</summary>
            <a class="zh-fallback wtg-text" href="/zh-worksheet/index.html?local=1" target="_blank" rel="noopener">另開完整國字工具 ↗</a>
            <p>另開工具時，草稿會留在這個分頁，不會帶到新分頁。</p>
          </details>
        </div>
        <section class="zh-preview" aria-label="國字練習紙預覽">
          <div class="zh-preview-head"><strong>練習紙預覽</strong><span class="zh-page-number"></span></div>
          <div data-zh-preview><p class="zh-empty">輸入文字並產生練習紙後，就能在這裡查看。</p></div>
          <div class="zh-pagination" hidden>
            <button type="button" class="zh-prev">上一頁</button>
            <button type="button" class="zh-next">下一頁</button>
          </div>
        </section>
      </div>
      <iframe class="zh-engine" title="國字練習工具背景執行" src="/zh-worksheet/embedded.html?local=1" tabindex="-1" aria-hidden="true" inert></iframe>`;

    const $ = (selector) => host.querySelector(selector);
    let interacted = false;
    const noteInteraction = event => { if (event.isTrusted) interacted = true; };
    for (const name of ['click', 'input', 'change']) host.addEventListener(name, noteInteraction, true);
    const privateLessonNote = document.createElement('p');
    privateLessonNote.className = 'lesson-handoff';
    privateLessonNote.hidden = true;
    $('.zh-sources').after(privateLessonNote);
    const input = $("#zh-input");
    const generate = $("#zh-generate");
    const download = $("#zh-download");
    const print = $("#zh-print");
    const grid = $("#zh-grid");
    const paper = $("#zh-paper");
    const showZhuyin = $("#zh-show-zhuyin");
    const largeStrokes = $("#zh-large-strokes");
    const defaults = {grid:"tian", paper:"a4", showZhuyin:true, largeStrokes:false};
    const paperMM = {a4:[210, 297], b5:[176, 250]};
    const options = () => ({grid:grid.value, paper:paper.value, showZhuyin:showZhuyin.checked, largeStrokes:largeStrokes.checked});
    const sameOptions = (a, b) => Object.keys(defaults).every(key => a[key] === b[key]);
    const validOptions = value =>
      (value.grid === undefined || ["tian", "mi", "square"].includes(value.grid)) &&
      (value.paper === undefined || Object.hasOwn(paperMM, value.paper)) &&
      (value.showZhuyin === undefined || typeof value.showZhuyin === "boolean") &&
      (value.largeStrokes === undefined || typeof value.largeStrokes === "boolean");
    function setOptions(value) {
      grid.value = value.grid ?? grid.value;
      paper.value = value.paper ?? paper.value;
      showZhuyin.checked = value.showZhuyin ?? showZhuyin.checked;
      largeStrokes.checked = value.largeStrokes ?? largeStrokes.checked;
    }
    const status = $(".zh-status");
    const actionStatus = document.createElement("span");
    actionStatus.className = "zh-action-status";
    $(".zh-actions").append(actionStatus);
    new MutationObserver(() => { actionStatus.textContent = status.textContent; }).observe(status, {childList:true, characterData:true, subtree:true});
    const warning = $(".zh-warning");
    const engine = $(".zh-engine");
    const preview = $("[data-zh-preview]");
    const pagination = $(".zh-pagination");
    let scopeApi = null, outputToken = null, surface = null, lessonWords = null;
    // Deferred: callers change the entries right after they invalidate.
    const refreshLessonWords = () => queueMicrotask(() => lessonWords?.refresh());
    import('/lesson-transfer.js').then(api => { scopeApi = api; updateOutputControls(); }).catch(() => {});
    const mobile = matchMedia("(max-width: 768px)");
    const focusedEditorField = () => document.activeElement?.matches(
      'input:not([type="checkbox"]):not([type="radio"]), textarea, [contenteditable="true"]');
    const root = document.documentElement;
    let pointerTimer;
    document.addEventListener("pointerdown", () => {
      clearTimeout(pointerTimer);
      // Leave the layout in place until the tap finishes, even if the field blurs first.
      if (mobile.matches && focusedEditorField()) root.classList.add("zh-editor-pointer");
    }, {capture:true});
    const endEditorPointer = () => {
      if (root.classList.contains("zh-editor-pointer")) {
        pointerTimer = setTimeout(() => root.classList.remove("zh-editor-pointer"), 400);
      }
    };
    document.addEventListener("pointerup", endEditorPointer, {capture:true});
    document.addEventListener("pointercancel", endEditorPointer, {capture:true});
    function dismissKeyboard() {
      if (mobile.matches && focusedEditorField()) document.activeElement.blur();
    }
    let win,
      pages = [],
      page = 0,
      generated = null,
      busy = false,
      revision = 0,
      activeExport = null,
      composing = false,
      cleared = null,
      resizeObserver,
      entries = [],
      settingsTouched = false,
      persistSettings;

    // Keep the weekly-material contract (week.js) including its raw string limit.
    const maxChars = 4000, maxRaw = 12000;
    const separator = /[\s、,，;；]/u;
    const han = /\p{Script=Han}/u;
    function parseDraft(text) {
      const chars = [], invalid = new Set();
      for (const char of text) {
        if (separator.test(char)) continue;
        if (han.test(char)) chars.push(char);
        else invalid.add(char);
      }
      return { chars, invalid, overflow: chars.length > maxChars || text.length > maxRaw };
    }
    let restoringDraft = true;
    let draft = parseDraft(input.value);
    const validReading = value => !value || /^(?:˙[\u3105-\u312f\u31a0-\u31bf]{1,3}|[\u3105-\u312f\u31a0-\u31bf]{1,3}[ˊˇˋ˙]?)$/.test(value);
    const blocked = reason => window.wtgToolStep?.("generate_blocked", reason);
    function draftBlockReason() {
      if (composing) return "other";
      if (draft.overflow || draft.invalid.size) return "invalid_input";
      if (entries.some(entry => !validReading(entry.zhuyin))) return "needs_reading";
      return "empty";
    }
    function validateDraft() {
      const { chars, invalid, overflow } = draft;
      const badReading = entries.findIndex(entry => !validReading(entry.zhuyin));
      const problem = composing ? "" :
        overflow ? "請分批製作，每次最多 4,000 字，含分隔符的原始輸入限 12,000 個字元單位。" :
        invalid.size ? "請修改或移除非國字：" + [...invalid].slice(0, 12).join("、") + (invalid.size > 12 ? "…" : "") :
        badReading >= 0 ? "請檢查第 " + (badReading + 1) + " 字的注音。" :
        !chars.length && input.value ? "請至少輸入一個國字。" : "";
      $("#zh-count").textContent = restoringDraft && !chars.length ? "正在還原草稿…" : chars.length + " / 4,000 字";
      $("#zh-problem").textContent = problem;
      input.setAttribute("aria-invalid", String(!composing && !!(overflow || invalid.size)));
      $(".zh-clean").hidden = !invalid.size || composing;
      $(".zh-clear").disabled = !input.value || composing;
      $(".zh-sample").disabled = composing;
      $(".zh-undo").hidden = cleared === null;
      const usable = !composing && !!chars.length && !problem;
      generate.disabled = busy || !usable;
      const limit = win?.worksheetCharsPerPage;
      const capacity = $(".zh-capacity");
      capacity.hidden = !limit;
      if (limit) capacity.textContent = usable
        ? "每頁最多 " + limit + " 字，目前預計 " + Math.ceil(chars.length / limit) + " 頁基本練習紙。"
        : "每頁最多 " + limit + " 字。";
      $(".zh-to-exam").disabled = !usable;
      return usable;
    }
    function updateLargeOption() {
      const eligible = win ? [...new Set(draft.chars)].filter(char => win.worksheetStrokeCount(char) >= 20) : [];
      $(".zh-large-option-wrap").hidden = eligible.length === 0;
      $(".zh-large-option-text").textContent = '附上高筆畫筆順放大頁（' + eligible.length + ' 個字，加 ' + eligible.length + ' 頁）';
    }
    function syncEntries() {
      draft = parseDraft(input.value);
      const chars = draft.chars;
      const previous = entries;
      let prefix = 0, suffix = 0;
      while (prefix < chars.length && prefix < previous.length && chars[prefix] === previous[prefix].char) prefix++;
      while (suffix < chars.length - prefix && suffix < previous.length - prefix && chars[chars.length - 1 - suffix] === previous[previous.length - 1 - suffix].char) suffix++;
      const counts = items => {
        const result = new Map();
        for (const char of items) result.set(char, (result.get(char) || 0) + 1);
        return result;
      };
      const oldCount = counts(previous.map(item => item.char)), newCount = counts(chars);
      const ambiguous = new Set([...oldCount.keys()].filter(char => {
        const a = oldCount.get(char), b = newCount.get(char) || 0;
        return a !== b && Math.max(a, b) > 1;
      }));
      const reset = previous.some(item => item.zhuyin && ambiguous.has(item.char));
      if (draft.overflow) {
        $(".zh-reading-list").replaceChildren();
        $(".zh-large-option-wrap").hidden = true;
        return false;
      }
      entries = chars.map((char, i) => {
        const oldIndex = i < prefix ? i : i >= chars.length - suffix ? previous.length - (chars.length - i) : -1;
        return { char, zhuyin: oldIndex >= 0 && !ambiguous.has(char) ? previous[oldIndex].zhuyin : "" };
      });
      renderReadings();
      updateLargeOption();
      return reset;
    }
    function charReadings(char) {
      const raw = (win?.CHARACTER_DB || win?.MOE_DATA)?.[char]?.zhuyin;
      return [...new Set((Array.isArray(raw) ? raw : typeof raw === "string" ? raw.split(/<br\s*\/?>/i) : [])
        .map(value => String(value).trim().replace(/ˉ$/, ""))
        .filter(value => value && validReading(value)))];
    }
    function renderReadings() {
      const list = $(".zh-reading-list");
      const active = document.activeElement;
      const activeLabel = list.contains(active) ? active.getAttribute("aria-label") : null;
      const start = activeLabel ? active.selectionStart : null, end = activeLabel ? active.selectionEnd : null;
      const ready = !!(win?.CHARACTER_DB || win?.MOE_DATA);
      const visible = entries.map((entry, i) => ({entry, i, readings:charReadings(entry.char)}))
        .filter(({entry, i, readings}) => !ready || readings.length !== 1 || entry.zhuyin || activeLabel === `第 ${i + 1} 字 ${entry.char} 的注音`);
      $(".zh-readings summary").textContent = ready ? (visible.length ? `破音字注音微調（有 ${visible.length} 個字可確認）` : "破音字注音微調（本次無破音字）") : "破音字注音微調（讀音載入中）";
      const activeRow = activeLabel ? active.closest('.zh-reading-row') : null;
      [...list.childNodes].forEach(node => { if (node !== activeRow) node.remove(); });
      if (ready && !visible.length) list.textContent = "這批生字都沒有破音字，不需微調。";
      visible.forEach(({entry, i, readings}) => {
        const label = document.createElement("label");
        label.textContent = `${i + 1}. ${entry.char}`;
        const field = activeLabel === `第 ${i + 1} 字 ${entry.char} 的注音` ? active : document.createElement("input");
        if (field !== active) field.value = entry.zhuyin; field.placeholder = readings[0] || "請輸入注音";
        field.setAttribute("aria-label", `第 ${i + 1} 字 ${entry.char} 的注音`);
        if (field !== active) field.addEventListener("input", () => {
          photoEntries = null;
          entry.zhuyin = field.value.trim();
          updateButtons();
          field.setAttribute("aria-invalid", String(!validReading(entry.zhuyin)));
          invalidate();
          tabDraft?.save();
        });
        if (field !== active) field.addEventListener("blur", () => {
          if (!entry.zhuyin && charReadings(entry.char).length === 1) renderReadings();
        });
        const row = field === active ? activeRow : document.createElement("div");
        row.className = "zh-reading-row";
        if (field !== active) { label.append(field); row.append(label); }
        else row.querySelector('.zh-reading-options')?.remove();
        const buttons = document.createElement("div"); buttons.className = "zh-reading-options";
        function updateButtons() {
          (field.closest(".zh-reading-row")?.querySelectorAll(".zh-reading-options button") || []).forEach(button => button.setAttribute("aria-pressed", String(button.textContent === (entry.zhuyin || charReadings(entry.char)[0]))));
        }
        if (readings.length > 1) readings.forEach(reading => {
          const button = document.createElement("button"); button.type = "button"; button.textContent = reading;
          button.addEventListener("click", () => {
            entry.zhuyin = reading; field.value = reading; field.setAttribute("aria-invalid", "false");
            photoEntries = null; invalidate(); tabDraft?.save(); updateButtons();
          });
          buttons.append(button);
        });
        row.append(buttons); updateButtons();
        if (row !== activeRow) {
          const activeIndex = visible.findIndex(item => activeLabel === `第 ${item.i + 1} 字 ${item.entry.char} 的注音`);
          if (activeRow && i < visible[activeIndex]?.i) list.insertBefore(row, activeRow);
          else list.append(row);
        }
      });
      if (activeLabel) {
        const replacement = [...list.querySelectorAll("input")].find(field => field.getAttribute("aria-label") === activeLabel);
        if (replacement) { replacement.focus(); replacement.setSelectionRange(start, end); }
      }
    }

    let releaseMobilePdf = null;
    function clearMobilePdf() {
      releaseMobilePdf?.();
      releaseMobilePdf = null;
    }
    function closePdfWindow(pdf) {
      try { pdf.window?.close(); } catch (_) {}
      pdf.window = null;
    }
    function openPdfWindow(pdf) {
      try {
        pdf.window = window.open("", "_blank");
        if (pdf.window) {
          pdf.window.opener = null;
          pdf.window.document.body.textContent = "正在產生完整列印 PDF…";
        }
      } catch (_) { closePdfWindow(pdf); }
    }
    function showPdfWindow(pdf) {
      try {
        if (pdf.window && !pdf.window.closed) {
          pdf.window.location.replace(pdf.url);
          pdf.poll = setInterval(() => {
            if (pdf.window.closed) clearMobilePdf();
          }, 5000);
          return true;
        }
      } catch (_) {}
      closePdfWindow(pdf);
      return false;
    }
    window.addEventListener("pagehide", () => {
      activeExport?.abort();
      clearMobilePdf();
    });
    function shouldUsePdfForPrint() {
      return /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) ||
        (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    }
    function invalidate() {
      refreshLessonWords();
      revision++;
      activeExport?.abort();
      clearMobilePdf();
      generated = null;
      updateOutputControls();
      if (pages.length || busy) {
        resizeObserver?.disconnect();
        pages = []; page = 0;
        const empty = document.createElement("p");
        empty.className = "zh-empty";
        empty.textContent = input.value ? "已更新練習內容，請重新產生練習紙。" : "輸入生字後，就能產生新的練習紙。";
        preview.replaceChildren(empty);
        $(".zh-page-number").textContent = "";
        pagination.hidden = true;
        status.textContent = input.value ? "內容已變更，請重新產生練習紙。" : "請輸入生字。";
      }
      validateDraft();
      warning.textContent = "";
    }

    function outputCurrent() {
      return generated?.revision === revision && generated.renderer === win &&
        generated.text === input.value && sameOptions(generated.options, options());
    }
    function worksheetScopeValid() {
      return checkWorksheetScope();
    }
    function checkWorksheetScope() {
      if (!surface || !surface.allowOutput()) return false;
      if (surface.state() === 'ephemeral') return true;
      if (!scopeApi) return false;
      if (!outputToken) outputToken = scopeApi.captureToolScope();
      const result = outputToken ? scopeApi.checkToolScope(outputToken) : scopeApi.readToolScope();
      return result.status === 'valid';
    }
    function updateOutputControls() {
      const allowed = worksheetScopeValid();
      download.disabled = print.disabled = busy || !outputCurrent() || !allowed;
      host.classList.toggle("zh-has-output", !busy && !!outputCurrent() && allowed);
    }

    function showPage() {
      const doc = win.document;
      const links = [...doc.querySelectorAll('link[rel="stylesheet"]')]
        .map((element) => `<link rel="stylesheet" href="${element.href}">`)
        .join("");
      const frame = document.createElement("iframe");
      frame.title = `練習紙第 ${page + 1} 頁`;
      frame.className = "zh-page-frame";
      frame.srcdoc = `<!doctype html><html lang="zh-Hant"><head>${links}
        <style>html,body{margin:0;background:white!important}.sheet-page{margin:0!important;box-shadow:none!important}</style>
        </head><body>${pages[page].outerHTML}</body></html>`;
      const viewport = document.createElement("div");
      viewport.className = "zh-page-viewport";
      viewport.append(frame);
      if (resizeObserver) resizeObserver.disconnect();
      preview.replaceChildren(viewport);
      preview.classList.remove("zh-stale");
      const [width, height] = paperMM[generated.options.paper].map(mm => mm * 96 / 25.4);
      frame.style.width = `${width}px`;
      frame.style.height = `${height}px`;
      const resize = () => {
        if (!viewport.isConnected) return;
        const scale = viewport.clientWidth / width;
        frame.style.transform = `scale(${scale})`;
        viewport.style.height = `${height * scale}px`;
      };
      resizeObserver = new ResizeObserver(resize);
      resizeObserver.observe(viewport);
      resize();
      $(".zh-page-number").textContent = `第 ${page + 1} / ${pages.length} 頁`;
      pagination.hidden = pages.length < 2;
      $(".zh-prev").disabled = page === 0;
      $(".zh-next").disabled = page === pages.length - 1;
    }

    const sourceStatus = $(".zh-source-status"), picker = $(".zh-picker");
    const summary = $(".lesson-summary");
    let appliedLesson = null, appliedSelection = null, tabDraft = null;
    input.addEventListener("input", () => { appliedLesson = appliedSelection = null; });
    picker.addEventListener("lesson-edition-change", () => {
      if (appliedLesson === null) return;
      const edited = appliedLesson !== input.value || entries.some(entry => entry.zhuyin);
      appliedLesson = appliedSelection = null;
      if (!edited) {
        input.value = "";
        input.dispatchEvent(new Event("input", {bubbles:true}));
      }
      sourceStatus.textContent = edited ? "已切換教材，保留剛才編輯的草稿。" : "請重新選課帶入。";
    });
    const css = document.createElement("link"); css.rel = "stylesheet"; css.href = "/lesson-picker.css"; document.head.append(css);
    let pickerApi = null, localOnly = false, sourceRevision = 0, photoControl = null, photoEntries = null;
    // Words confirmed from a photo. Their readings follow the editor, so corrections can still be saved.
    let photoWords = null;
    picker.addEventListener('change', () => { sourceRevision++; summary.replaceChildren(); });
    const photoHost = $(".zh-photo");
    const getScope = () => window.EduWeek?.readScope() ?? {ok:false, value:null};
    let currentScope = getScope();
    function clearFamilyEditor({keepDrafts = false} = {}) {
      earlyDraft.reset();
      tabDraft?.reset();
      photoControl?.destroy(); photoControl = null; photoEntries = photoWords = null; photoHost.hidden = true; lessonWords?.clear();
      summary.replaceChildren();
      picker.hidden = $('[data-source=textbook]').getAttribute('aria-pressed') !== 'true';
      currentScope = getScope(); sourceRevision++; cleared = null; composing = false;
      appliedLesson = appliedSelection = null;
      setOptions(defaults); settingsTouched = false; localOnly = false;
      // The new child may reopen the picker without inheriting any worksheet data.
      if (!keepDrafts && !picker.hidden) persistSettings?.(true);
      input.value = ""; edit(false);
      pages = []; page = 0; resizeObserver?.disconnect(); preview.replaceChildren(); preview.classList.remove("zh-stale");
      $(".zh-page-number").textContent = ""; pagination.hidden = true;
      sourceStatus.textContent = "孩子已切換，請重新選擇教材。";
    }
    const sourceButtons = [...host.querySelectorAll("[data-source]")];
    function updatePrivateLessonNote() {
      privateLessonNote.hidden = !input.value || $('[data-source=custom]').getAttribute('aria-pressed') !== 'true';
    }
    function markSource(source) {
      sourceButtons.forEach(button => button.setAttribute("aria-pressed", String(button.dataset.source === source)));
      updatePrivateLessonNote();
      refreshLessonWords();
    }
    markSource("custom");
    // A returning parent's textbook picker opens after its modules load. Reserve
    // its space from the first paint; receive() releases it if it stays closed.
    let pickerReserved = false;
    try {
      const stored = (storage, prefix) => Object.keys(storage).some(key => key.startsWith(prefix));
      const query = new URLSearchParams(location.search);
      if (!location.hash.startsWith('#practice') &&
          !['source', 'resume', 'practice', 'new', 'example', 'from'].some(key => query.has(key)) &&
          stored(localStorage, 'edu-lesson-last-choice-v1:') && !stored(sessionStorage, 'edu-lesson-draft-v1-worksheet')) {
        pickerReserved = true;
        picker.hidden = false;
      }
    } catch { /* Storage is optional. */ }
    async function selectSource(source, {interactive = true} = {}) {
      if (sourceButtons.some(b => b.getAttribute("aria-pressed") === "true" && b.dataset.source !== source)) {
        invalidate();
        sourceStatus.textContent = "";
      }
      summary.replaceChildren();
      const request = ++sourceRevision, scope = getScope(), before = input.value;
      photoControl?.destroy(); photoControl = null; photoHost.hidden = source !== "photo";
      markSource(source); picker.hidden = source !== "textbook";
      if (source === "photo") {
        const photoToken = scopeApi?.captureToolScope();
        let photoSnapshot = before, photoRevision = revision;
        function photoCurrent() {
          const now = getScope();
          return request === sourceRevision && scope.ok && now.ok && scope.value === now.value &&
            scopeApi?.checkToolScope(photoToken).status === 'valid';
        }
        photoHost.textContent = "正在開啟拍照辨識…";
        try {
          const {mountPhotoSource} = await import('/photo-source.js');
          if (request !== sourceRevision) return;
          const control = await mountPhotoSource(photoHost, {onApply(items) {
            if (!photoCurrent()) return false;
            if (revision !== photoRevision || input.value !== photoSnapshot) {
              sourceStatus.textContent = "辨識完成，但你在辨識期間修改了內容。";
              const button = document.createElement("button");
              button.type = "button"; button.textContent = "改用辨識結果";
              button.addEventListener("click", () => applyPhoto(items));
              sourceStatus.append(" ", button);
              return false;
            }
            if (input.value.trim() && !confirm("帶入照片內容會取代目前輸入，確定繼續嗎？")) return false;
            return applyPhoto(items);
          }});
          function applyPhoto(items) {
            if (!photoCurrent()) return false;
            const readings = items.flatMap(item => [...item.word].map((char, i) => ({char, zhuyin: item.pronunciation[i]})));
            try { adapter.loadRecipe({text: readings.map(item => item.char).join(''), readings}); }
            catch (_) { sourceStatus.textContent = "詞語或注音格式不符，原有輸入未變更。"; return false; }
            photoEntries = items.map(item => ({word:item.word, pronunciation:[...item.pronunciation], blanks:[...item.blanks]}));
            photoWords = photoEntries; refreshLessonWords();
            localOnly = true; host.dispatchEvent(new Event("edu-local-only-source"));
            photoSnapshot = input.value;
            photoRevision = revision;
            sourceStatus.textContent = "已帶入確認的文字與注音，僅限本機使用。"; return true;
          }
          if (request !== sourceRevision || scopeApi?.checkToolScope(photoToken).status !== 'valid') control.destroy(); else photoControl = control;
        } catch (_) {
          if (request === sourceRevision) photoHost.textContent = "照片來源無法載入。請再選一次拍照辨識。";
        }
        return;
      }
      if (source === "textbook" && !pickerApi) {
        try {
          const {mountLessonPicker} = await import('/lesson-picker.js');
          if (pickerApi) return pickerApi;
          pickerApi = mountLessonPicker(picker, {onApply(text, metadata) {
            if (input.value.trim() && !confirm("套用課本教材會取代目前輸入，確定繼續嗎？")) {
              metadata.onCancel();
              return false;
            }
            localOnly = true; host.dispatchEvent(new Event("edu-local-only-source"));
            input.value = text; input.dispatchEvent(new Event("input", {bubbles:true}));
            appliedLesson = input.value;
            appliedSelection = metadata;
            tabDraft?.accepted(metadata);
            sourceStatus.textContent = metadata.kind === "extension" ? "已帶入所選詞語，請核對每個字的讀音。僅限本機使用。" : metadata.original ? "已帶入字樹主題練習字，請核對字音。" : "已帶入課本生字，這份內容僅限本機使用。";
            if (metadata.localPracticeNote) sourceStatus.textContent += ' ' + metadata.localPracticeNote;
            import('/lesson-ui.js').then(ui => ui.showGenerateStep($('#zh-generate'))).catch(() => input.scrollIntoView({block:"nearest"}));
            return true;
          }});
        } catch (_) {
          if (pickerApi) return pickerApi;
          // Safari and older Chrome keep a script that failed to load as failed until a reload,
          // so choosing the lesson source again is not enough. The note lives in the picker:
          // it goes away with it when another source is chosen or the picker loads after all.
          const note = document.createElement("p"), reload = document.createElement("button");
          note.setAttribute("role", "status");
          note.textContent = "選課功能沒有載入。請重新整理頁面再試，或直接輸入生字。";
          reload.type = "button"; reload.textContent = "重新整理頁面";
          reload.addEventListener("click", () => location.reload());
          picker.replaceChildren(note, reload);
        }
      } else if (source === "textbook") {
        if (interactive && matchMedia("(max-width: 700px)").matches) picker.scrollIntoView({block:"start", behavior:"smooth"});
      } else if (source === "review") {
        try {
          const reviewToken = scopeApi?.captureToolScope();
          if (!reviewToken || !surface?.allowPrivateRead()) return;
          if (window.EduFamilyLearning?.ready) await window.EduFamilyLearning.ready;
          const now = getScope();
          if (scopeApi?.checkToolScope(reviewToken).status !== 'valid' || !scope.ok || !now.ok || scope.value !== now.value || request !== sourceRevision || before !== input.value) return;
          const recipe = window.EduWeek.readChineseReview();
          if (!recipe) { sourceStatus.textContent = "目前沒有勾選的國語重練項目。"; return; }
          if (input.value.trim() && !confirm("載入重練項目會取代目前輸入，確定繼續嗎？")) return;
          localOnly = true; host.dispatchEvent(new Event("edu-local-only-source"));
          adapter.loadRecipe(recipe); sourceStatus.textContent = "已載入勾選的重練項目。";
          input.focus({preventScroll:true}); input.scrollIntoView({block:"nearest"});
        } catch (_) { sourceStatus.textContent = "無法讀取重練項目，原有輸入未變更。"; }
      } else if (source === "custom") {
        if (input.value) sourceStatus.textContent = '已保留目前草稿，可繼續編輯。';
        if (interactive) input.focus();
      }
      return pickerApi;
    }
    import('/photo-source.js').then(({photoAvailable}) => {
      if (!photoAvailable) return;
      const button = document.createElement('button'); button.type = 'button'; button.dataset.source = 'photo'; button.innerHTML = '<svg aria-hidden="true" class="source-icon" viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M3 6h3l1-2h6l1 2h3v10H3z"/><circle cx="10" cy="11" r="3"/></svg><span>拍照辨識</span>';
      host.querySelector('.zh-sources').append(button); sourceButtons.push(button); window.dispatchEvent(new Event('edu-photo-source-ready'));
      button.addEventListener('click', () => selectSource('photo'));
    }).catch(() => {});
    host.querySelectorAll("[data-source]").forEach(button => button.addEventListener("click", () => selectSource(button.dataset.source)));
    const query = new URLSearchParams(location.search);
    const initialSource = query.get("source");
    const useExplicitRecipe = ['resume', 'practice', 'new', 'example', 'from'].some(key => query.has(key)) ||
      initialSource === 'review';
    const draftEntry = useExplicitRecipe ? location.search : 'worksheet';
    const worksheetDraftSource = () => sourceButtons.find(b => b.getAttribute('aria-pressed') === 'true')?.dataset.source;
    const worksheetDraftContent = () => ({recipe:adapter.getRecipe(), localOnly, photoEntries, photoWords});
    const earlyDraft = lessonSession.earlyLessonDraft('worksheet', {
      getSource:worksheetDraftSource, snapshot:worksheetDraftContent, entry:draftEntry, explicitEntry:useExplicitRecipe,
      clearEditor:clearFamilyEditor,
    });
    if (initialSource === "textbook" || initialSource === "review") selectSource(initialSource, {interactive:false});
    $(".zh-to-exam").addEventListener("click", async () => {
      if (!entries.length || entries.some(entry => !validReading(entry.zhuyin))) { sourceStatus.textContent = "請先輸入國字並確認注音格式。"; return; }
      try {
        // Bind the transfer to the identity at click time (or the preview's, when one exists).
        if (!surface?.allowPrivateRead()) { sourceStatus.textContent = '使用身分確認中，未轉送'; return; }
        const token = outputToken ?? scopeApi?.captureToolScope();
        const scopeBefore = scopeApi?.checkedLessonScope();
        const transferRevision = revision, transferSource = sourceRevision;
        const readings = entries.map(({char, zhuyin}) => ({char, zhuyin}));
        const copiedPhoto = photoEntries?.map(item => ({...item, pronunciation:[...item.pronunciation], blanks:[...item.blanks]}));
        const request = revision, source = sourceRevision, before = getScope();
        const {checkedLessonScope, normalizeLessonSelection} = await import('/lesson-transfer.js');
        const scope = checkedLessonScope(), now = getScope();
        if (request !== revision || source !== sourceRevision || !before.ok || !now.ok || before.value !== now.value) return;
        if (!scopeBefore || !scope || scopeBefore.value !== scope.value || scopeApi?.checkToolScope(token).status !== 'valid' ||
          transferRevision !== revision || transferSource !== sourceRevision) {
          sourceStatus.textContent = '使用身分或教材已變更，請重新轉送。';
          return;
        }
        const textbook = sourceButtons.some(button => button.dataset.source === 'textbook' && button.getAttribute('aria-pressed') === 'true');
        const lessonSelection = textbook && appliedLesson === input.value ? normalizeLessonSelection(appliedSelection) : null;
        const photoReadings = copiedPhoto?.flatMap(item => [...item.word].map((char, i) => ({char, zhuyin:item.pronunciation[i]})));
        const intactPhoto = photoReadings && JSON.stringify(photoReadings) === JSON.stringify(readings);
        sessionStorage.setItem("edu-zh-exam-transfer", JSON.stringify({
          readings, ...(intactPhoto ? {photoEntries:copiedPhoto} : lessonSelection ? {lessonSelection} : {}),
          scope: scopeBefore.value, identityKey:token.identityKey, bindingKey:token.bindingKey, createdAt: Date.now(),
        }));
        location.href = "/tools/chinese-exam/";
      } catch (_) { sourceStatus.textContent = "無法帶入考卷，請檢查瀏覽器儲存設定。"; }
    });
    const retry = $(".zh-retry");
    let loadTimer, engineLoading = false, pendingGenerate = false, measuringPendingGenerate = false;
    function loading() {
      engineLoading = true;
      clearTimeout(loadTimer);
      win = null;
      invalidate();
      validateDraft();
      retry.hidden = true;
      status.textContent = "正在載入國字工具…";
      loadTimer = setTimeout(() => {
        engineLoading = false;
        renderReadings();
        retry.hidden = false;
        status.textContent = "國字工具載入時間較長。可重新載入工具，輸入和注音會保留。";
      }, 12000);
    }
    function loadFailed() {
      if (measuringPendingGenerate) blocked("load_failed");
      measuringPendingGenerate = false;
      engineLoading = false;
      clearTimeout(loadTimer);
      win = null;
      validateDraft();
      retry.hidden = false;
      status.textContent = "國字工具載入失敗。可重新載入工具，輸入和注音會保留。";
    }
    retry.addEventListener("click", () => {
      loading();
      engine.src = "/zh-worksheet/embedded.html?local=1";
    });
    loading();
    engine.addEventListener("load", () => {
      // The legacy onboarding may autofocus inside the background iframe.
      // Only clear that focus; never move focus away from a visible control.
      const releaseHiddenFocus = () => {
        if (document.activeElement === engine) engine.blur();
      };
      releaseHiddenFocus();
      setTimeout(releaseHiddenFocus, 0);
      setTimeout(releaseHiddenFocus, 500);
      try {
        win = engine.contentWindow;
        if (
          typeof win.renderSheets !== "function" ||
          !win.worksheetStrokeCatalogReady?.() ||
          typeof win.exportWorksheet !== "function"
        ) {
          throw new Error("工具初始化未完成");
        }
        clearTimeout(loadTimer);
        engineLoading = false;
        retry.hidden = true;
        renderReadings();
        validateDraft();
        updateLargeOption();
        status.textContent = input.value ? "工具已準備好。" : "先選課本教材，或輸入生字。";
        if (pendingGenerate) {
          pendingGenerate = false;
          if (measuringPendingGenerate && !busy && !validateDraft()) blocked(draftBlockReason());
          measuringPendingGenerate = false;
          if (!busy && validateDraft()) generate.click();
        }
      } catch (error) {
        pendingGenerate = false;
        loadFailed();
      }
    });
    engine.addEventListener("error", loadFailed);
    function saveEditorDraft(cleared) {
      if (tabDraft) tabDraft.save(cleared);
      else if (surface) earlyDraft.save(cleared);
    }
    function edit(save = true) {
      cleared = null;
      if (!busy && !pages.length && win) status.textContent = "";
      photoEntries = null;
      updatePrivateLessonNote();
      const reset = syncEntries();
      invalidate();
      if (reset) status.textContent = "重複字的位置有歧義，相關注音已清除，請重新確認。";
      if (save) saveEditorDraft(!input.value);
    }
    input.addEventListener("compositionstart", () => {
      composing = true;
      invalidate();
    });
    input.addEventListener("compositionend", () => { composing = false; edit(); });
    input.addEventListener("input", event => {
      if (!event.isComposing && !composing) edit();
      else if (!tabDraft) saveEditorDraft(!input.value);
    });
    $(".zh-clean").addEventListener("click", () => {
      input.value = [...input.value].filter(c => separator.test(c) || han.test(c)).join("");
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.focus();
    });
    $(".zh-clear").addEventListener("click", () => {
      cleared = { text: input.value, entries, photoEntries };
      input.value = ""; entries = []; photoEntries = null;
      updatePrivateLessonNote();
      syncEntries(); invalidate();
      saveEditorDraft(true);
      status.textContent = "已清空，可復原上一次的生字和注音。";
    });
    $(".zh-undo").addEventListener("click", () => {
      if (!cleared) return;
      input.value = cleared.text; entries = cleared.entries;
      updatePrivateLessonNote();
      photoEntries = cleared.photoEntries;
      cleared = null;
      syncEntries(); invalidate();
      saveEditorDraft();
      status.textContent = "已復原，請重新產生練習紙。";
    });
    validateDraft();
    for (const control of [grid, paper, showZhuyin, largeStrokes]) {
      control.addEventListener("change", () => {
        settingsTouched = true;
        persistSettings?.();
        invalidate();
        tabDraft?.save();
      });
    }
    $(".zh-sample").addEventListener("click", () => {
      input.value = "山水日月木林雨";
      edit();
      input.focus();
    });
    // Disabled buttons suppress click. A deliberate pointer release can still
    // report validation feedback without enabling the button or changing its UI.
    generate.addEventListener("pointerup", event => {
      if (event.isTrusted && event.isPrimary && event.button === 0 && generate.disabled && !busy && !restoringDraft) {
        blocked(draftBlockReason());
      }
    });
    generate.addEventListener("click", async () => {
      if (!worksheetScopeValid()) { blocked("other"); return; }
      if (busy) { status.textContent = "正在產生練習紙，請稍候。"; return; }
      if (!win || typeof win.renderSheets !== "function") {
        pendingGenerate = true;
        measuringPendingGenerate = true;
        if (engineLoading) status.textContent = "國字工具還在載入，準備好後將自動產生…";
        else { loading(); status.textContent = "正在重新載入國字工具，準備好後將自動產生…"; engine.src = "/zh-worksheet/embedded.html?local=1"; }
        return;
      }
      pendingGenerate = false;
      if (!validateDraft()) { blocked(draftBlockReason()); status.textContent = "請檢查輸入內容。"; return; }
      generate.textContent = "產生中…";
      dismissKeyboard();
      const characters = draft.chars;
      const pendingRevision = revision;
      const renderer = win;
      const operation = surface.capture();
      const current = () => pendingRevision === revision && renderer === win && operation.still();
      const operationEntries = entries;
      const text = input.value;
      const settings = options();
      busy = true;
      generate.disabled = true;
      updateOutputControls();
      status.textContent = "正在準備筆順資料…";
      let failureNotice = "筆順資料載入未完成";
      let failureReason = "load_failed";
      try {
        const readings = operationEntries.map(entry => {
          if (entry.zhuyin) return entry.zhuyin;
          const raw = renderer.MOE_DATA?.[entry.char]?.zhuyin;
          return (Array.isArray(raw) ? raw : [raw]).filter(value => typeof value === "string")
            .map(value => value.split("<br>")[0].trim().replace(/ˉ$/u, ""))
            .find(value => value && validReading(value)) || "";
        });
        if (settings.showZhuyin && readings.some(value => !value)) {
          try {
            const { loadFallback, resolveReading } = await import('/phonetic-fallback.js');
            const fallback = await loadFallback();
            if (!current()) { blocked("other"); return; }
            readings.forEach((value, i) => {
              if (!value) readings[i] = resolveReading(operationEntries[i].char, '', renderer.MOE_DATA, fallback);
            });
          } catch (_) { /* Keep the normal missing-reading prompt available. */ }
          if (!current()) { blocked("other"); return; }
        }
        let strokeTimer;
        try {
          await Promise.race([renderer.prepareWorksheetStrokes(characters), new Promise((_, reject) => {
            strokeTimer = setTimeout(() => reject(new Error("筆順資料載入逾時")), 25000);
          })]);
        } finally { clearTimeout(strokeTimer); }
        if (!current()) { blocked("other"); return; }
        failureNotice = "無法產生練習紙";
        failureReason = "other";
        if (!worksheetScopeValid()) { blocked("other"); return; }
        renderer.renderSheets(characters.join(""), null, readings, settings);
        pages = [
          ...win.document.querySelectorAll("#sheets-container .sheet-page"),
        ];
        if (!pages.length) throw new Error("沒有產生頁面");
        generated = {revision:pendingRevision, renderer, text, options:settings};
        page = 0;
        showPage();
        if (mobile.matches) preview.closest(".zh-preview")?.scrollIntoView({behavior:"smooth", block:"start"});
        // Side by side on wide screens: keep the print button and the preview on screen together.
        else $("#zh-print").scrollIntoView({block:"end"});
        const missing = [...new Set(characters)].filter(
          (char) =>
            !win.verifiedWorksheetStrokes(char),
        );
        const missingReading = settings.showZhuyin ? win.document.querySelectorAll("#sheets-container .zhuyin-missing").length : 0;
        warning.textContent = [missing.length ? `以下字目前沒有可用筆順資料：${missing.join("、")}。請參考教育部筆順資料。` : "", missingReading ? `有 ${missingReading} 字缺少注音，請逐字填寫。` : ""].filter(Boolean).join(" ");
        status.textContent = `已產生 ${pages.length} 頁。請確認預覽內容。`;
        window.wtgTrack?.("tool_generate", { tool: "zh_worksheet", source: photoEntries ? "photo" : undefined });
      } catch (error) {
        blocked(current() ? failureReason : "other");
        if (current()) {
          invalidate();
          status.textContent = (error?.message === "筆順資料載入逾時" ? error.message : failureNotice) + "，已保留輸入與注音。請再按一次產生練習紙。";
        }
      } finally {
        if (pendingRevision !== revision && status.textContent === "正在準備筆順資料…") {
          status.textContent = "輸入已更新，請重新產生練習紙。";
        }
        busy = false;
        generate.textContent = "產生練習紙";
        validateDraft();
        updateOutputControls();
      }
    });
    $(".zh-prev").addEventListener("click", () => {
      if (!worksheetScopeValid()) return;
      if (page > 0) {
        page--;
        showPage();
      }
    });
    $(".zh-next").addEventListener("click", () => {
      if (!worksheetScopeValid()) return;
      if (page < pages.length - 1) {
        page++;
        showPage();
      }
    });

    async function output(action) {
      if (!worksheetScopeValid() || busy) return;
      if (!outputCurrent()) {
        invalidate();
        status.textContent = "內容已變更，請重新產生練習紙。";
        return;
      }
      dismissKeyboard();
      const snapshot = generated;
      const authorization = surface.capture();
      const printing = action === "print";
      const sharePdf = window.wtgPdfShare;
      const mobilePrint = printing && shouldUsePdfForPrint();
      const controller = new AbortController();
      const { signal } = controller;
      const pdf = (mobilePrint || sharePdf) ? {cleanup() {
        this.released = true;
        clearInterval(this.poll);
      }} : null;
      const canFinish = () => !signal.aborted && !pdf?.released && snapshot === generated &&
        authorization.still() && worksheetScopeValid();
      let keepPdf = false;
      if (pdf) {
        clearMobilePdf();
        if (!sharePdf) openPdfWindow(pdf);
        releaseMobilePdf = surface.track(pdf, authorization);
        if (!canFinish()) { clearMobilePdf(); return; }
      }
      const guardedSignal = {
        get aborted() { return !canFinish(); },
        addEventListener: signal.addEventListener.bind(signal),
        removeEventListener: signal.removeEventListener.bind(signal),
      };
      activeExport = controller;
      busy = true;
      generate.disabled = true;
      updateOutputControls();
      status.textContent = printing ? "正在準備列印，請稍候…" : "正在準備 PDF，請稍候…";
      // The deadline also bounds renderers that never settle. The embedded
      // engine checks the same signal immediately before saving or printing.
      const timer = setTimeout(() => controller.abort(), 90000);
      if (pdf) status.textContent = `正在產生完整 ${pages.length} 頁列印 PDF…`;
      if (printing) window.wtgTrack?.("print_request", { tool: "zh_worksheet", method: mobilePrint ? "mobile_pdf" : "print_dialog" });
      try {
        const stopped = new Promise((_, reject) => {
          if (signal.aborted) reject(new Error("stopped"));
          else signal.addEventListener("abort", () => reject(new Error("stopped")), { once: true });
        });
        const outcome = await Promise.race([snapshot.renderer.exportWorksheet(guardedSignal, pdf ? "pdf-blob" : action), stopped]);
        if (!canFinish()) return;
        if (pdf && sharePdf && outcome?.kind === "pdf-blob") {
          const file = new File([outcome.blob], "國字練習紙.pdf", {type: "application/pdf"});
          const fallback = pdf.element = document.createElement("button");
          fallback.type = "button";
          fallback.className = "zh-pdf-print-fallback zh-pdf-share";
          fallback.textContent = "列印或儲存 PDF";
          let sharing = false;
          fallback.addEventListener("click", () => {
            if (sharing || !fallback.isConnected || !canFinish() || !outputCurrent()) return;
            sharing = true;
            let result;
            try { result = navigator.share({files: [file]}); }
            catch (error) { result = Promise.reject(error); }
            Promise.resolve(result).then(() => {
              if (!fallback.isConnected || !canFinish() || !outputCurrent()) return;
              status.textContent = "選單已關閉，請確認是否已列印或儲存。需要的話可以再點一次。";
            }, error => {
              if (!fallback.isConnected || !canFinish() || !outputCurrent()) return;
              if (error?.name === "AbortError") status.textContent = "選單已關閉，請確認是否已列印或儲存。需要的話可以再點一次。";
              else {
                status.textContent = "這個瀏覽器沒能開啟選單，請改用下方的方式。";
                sharePdf.guide(printing ? print : download);
              }
            }).finally(() => { sharing = false; });
          });
          actionStatus.insertAdjacentElement("afterend", fallback);
          surface.root(fallback);
          status.textContent = `完整 ${outcome.pageCount} 頁 PDF 已準備好。請點「列印或儲存 PDF」，再從選單選「${printing ? "列印" : "儲存到檔案"}」。`;
          fallback.scrollIntoView({block: "nearest"});
          fallback.focus();
          keepPdf = true;
          return;
        }
        if (pdf && outcome?.kind === "pdf-blob") {
          pdf.url = URL.createObjectURL(outcome.blob);
          const openedMessage = `已開啟完整 ${outcome.pageCount} 頁 PDF，請點瀏覽器分享圖示 → 列印。`;
          if (showPdfWindow(pdf)) {
            status.textContent = openedMessage;
          } else {
            const familyPage = Boolean(window.EduFamilyLearning);
            const fallback = pdf.element = document.createElement(familyPage ? "button" : "a");
            fallback.className = "zh-pdf-print-fallback";
            fallback.textContent = "開啟完整 PDF 列印";
            if (familyPage) fallback.type = "button";
            else {
              fallback.href = pdf.url;
              fallback.target = "_blank";
              fallback.rel = "noopener";
            }
            fallback.addEventListener("click", event => {
              if (!fallback.isConnected || !canFinish() || !outputCurrent()) { event.preventDefault(); return; }
              if (!familyPage) return;
              openPdfWindow(pdf);
              if (!canFinish()) { closePdfWindow(pdf); return; }
              if (showPdfWindow(pdf)) {
                fallback.remove();
                status.textContent = openedMessage;
              } else {
                status.textContent = "瀏覽器未開啟 PDF。請允許彈出視窗後重試，或使用「下載 PDF」。";
              }
            });
            actionStatus.insertAdjacentElement("afterend", fallback);
            surface.root(fallback);
            status.textContent = `已產生完整 ${outcome.pageCount} 頁 PDF，請點「開啟完整 PDF 列印」後透過分享選單列印。`;
          }
          keepPdf = true;
          return;
        }
        if (outcome === "download") { status.textContent = "PDF 已產生，請確認瀏覽器下載。"; window.wtgTrack?.("pdf_saved", { tool: "zh_worksheet" }); }
        else if (outcome === "print-closed") status.textContent = "列印畫面已關閉，請確認是否已儲存或列印。";
        else throw new Error("Unknown export result");
      } catch (error) {
        if (snapshot !== generated || !authorization.still() || !worksheetScopeValid()) return;
        status.textContent = signal.aborted ? "等候回應逾時，請先確認下載或列印狀態，再試一次。"
          : error?.name === "AbortError" ? "已取消匯出，可再試一次。"
          : printing ? "這次沒能開啟列印畫面。請再按一次「列印」。"
          : "這次沒能下載 PDF。請再按一次「下載 PDF」。";
      } finally {
        clearTimeout(timer);
        if (pdf && !keepPdf) clearMobilePdf();
        activeExport = null;
        busy = false;
        validateDraft();
        updateOutputControls();
      }
    }
    download.addEventListener("click", () => output("download"));
    // Printing runs inside the engine frame; guardedSignal re-checks the surface before it prints.
    print.addEventListener("click", () => output("print"));
    function restoreEditor(recipe) {
      cleared = null;
      composing = false;
      input.value = recipe.text;
      updatePrivateLessonNote();
      setOptions(recipe);
      entries = recipe.readings.map(({char, zhuyin}) => ({char, zhuyin}));
      syncEntries(); invalidate();
    }
    const adapter = {
      setInitialText(text) {
        input.value = text;
        edit(false);
      },
      isLocalOnly() { return localOnly; },
      getRecipe() { return { text: input.value, readings: entries.map(({char, zhuyin}) => ({char, zhuyin})), ...options() }; },
      loadRecipe(recipe, provenance) {
        photoEntries = photoWords = null;
        if (!recipe || typeof recipe.text !== "string" || !Array.isArray(recipe.readings)) throw new TypeError("無效的國語教材");
        if (!validOptions(recipe)) throw new TypeError("無效的練習紙設定");
        const {chars, invalid, overflow} = parseDraft(recipe.text);
        if (chars.length !== recipe.readings.length || recipe.readings.some((item, i) => !item || item.char !== chars[i] || typeof item.zhuyin !== "string" || !validReading(item.zhuyin))) throw new TypeError("國語教材與注音不相符");
        if (invalid.size || overflow) throw new TypeError("無效的國語教材");
        tabDraft?.reset();
        appliedLesson = appliedSelection = null;
        if (provenance) localOnly = provenance.localOnly;
        restoreEditor(recipe);
        tabDraft?.save();
      }
    };
    async function mountWordBank() {
      const saveHost = document.createElement('div'), libraryHost = document.createElement('div');
      photoHost.after(saveHost); picker.after(libraryHost);
      try {
        const {mountLessonWords} = await import('/lesson-words-ui.js');
        const ready = () => !!surface?.allowPrivateRead();
        const load = (readings, words, message) => {
          try { adapter.loadRecipe({...adapter.getRecipe(), text:readings.map(item => item.char).join(''), readings}); }
          catch (_) { return {ok:false, message:'詞語或注音格式不符，原有輸入未變更。'}; }
          // Null when part of the sheet has no known word boundaries or blanks.
          photoEntries = words; localOnly = true; host.dispatchEvent(new Event('edu-local-only-source'));
          tabDraft?.save();
          sourceStatus.textContent = message;
          import('/lesson-ui.js').then(ui => ui.showGenerateStep($('#zh-generate'))).catch(() => {});
          return {ok:true, message};
        };
        const characters = words => words.flatMap(item => Array.from(item.word, (char, i) => ({char, zhuyin:item.pronunciation[i]})));
        lessonWords = mountLessonWords({
          saveHost, libraryHost,
          getEntries() {
            if (!photoWords || photoWords.map(item => item.word).join('') !== entries.map(item => item.char).join('')) return null;
            let at = 0;
            return photoWords.map(item => ({word:item.word, blanks:[...item.blanks],
              pronunciation:Array.from(item.word, () => entries[at++].zhuyin)}));
          },
          getPickerSelection:() => pickerApi?.getSelection() ?? null,
          libraryVisible:() => $('[data-source=textbook]').getAttribute('aria-pressed') === 'true',
          useWords(words) {
            if (!ready()) return {ok:false, message:'使用身分已變更，請重新選擇。'};
            if (input.value.trim() && !confirm('只用詞庫的詞語會取代目前輸入，確定繼續嗎？')) return {ok:false, message:''};
            return load(characters(words), words.map(item => ({...item})), `已帶入詞庫的 ${words.length} 個詞語，請產生練習紙。`);
          },
          mergeWords(words) {
            if (!ready()) return {ok:false, message:'使用身分已變更，請重新選擇。'};
            const current = entries.map(({char, zhuyin}) => ({char, zhuyin}));
            // Blanks of the existing words survive only while they still match the sheet.
            const kept = photoEntries?.map(item => ({...item})) ?? null;
            const has = item => current.some((_, i) => Array.from(item.word).every((char, j) =>
              current[i + j]?.char === char && current[i + j].zhuyin === item.pronunciation[j]));
            const added = words.filter(item => !has(item));
            if (!added.length) return {ok:false, message:'這些詞語都已經在目前內容裡。'};
            return load([...current, ...characters(added)], current.length ? kept && [...kept, ...added] : added, `已保留原有 ${current.length} 字，加入詞庫的 ${added.length} 個詞語，請產生練習紙。`);
          },
        });
        for (const node of [saveHost, libraryHost]) surface.root(node);
        picker.addEventListener('change', refreshLessonWords);
        refreshLessonWords();
      } catch (_) { saveHost.remove(); libraryHost.remove(); }
    }
    async function receivePhotoTransfer(checkedLessonScope) {
    try {
      const bridge = window.EduFamilyLearning;
      if ((bridge?.loadPending || bridge?.loadFailed) && !checkedLessonScope()) return;
      const raw = sessionStorage.getItem('edu-zh-worksheet-photo-transfer');
      sessionStorage.removeItem('edu-zh-worksheet-photo-transfer');
      if (raw && !earlyDraft.edited) {
        const transfer = JSON.parse(raw), scope = checkedLessonScope(), items = transfer.photoEntries;
        const binding = surface?.allowPrivateRead() ? scopeApi?.scopedPayloadBinding?.() : null;
        if (scope && binding && transfer.identityKey === binding.identityKey && transfer.bindingKey === binding.bindingKey && transfer.scope === scope.value && Number.isFinite(transfer.createdAt) && transfer.createdAt <= Date.now() && Date.now() - transfer.createdAt <= 600000 && Array.isArray(items) && items.length > 0 && items.length <= 60 && items.every(item => item && typeof item.word === 'string' && /^\p{Script=Han}{1,10}$/u.test(item.word) && Array.isArray(item.pronunciation) && item.pronunciation.length === [...item.word].length && item.pronunciation.every(value => typeof value === 'string' && validReading(value) && value) && Array.isArray(item.blanks) && item.blanks.length > 0 && item.blanks.every(n => Number.isInteger(n) && n > 0 && n <= [...item.word].length))) {
          const readings = items.flatMap(item => [...item.word].map((char, i) => ({char, zhuyin:item.pronunciation[i]})));
          adapter.loadRecipe({text:readings.map(item => item.char).join(''), readings});
          photoEntries = photoWords = items; refreshLessonWords(); localOnly = true; host.dispatchEvent(new Event('edu-local-only-source'));
          sourceStatus.textContent = '已帶入確認的詞語與注音，僅限本機使用。';
        }
      }
    } catch (_) { sourceStatus.textContent = '無法帶入照片內容，請重新選擇。'; }
    }
    async function receive() {
      const initial = sourceRevision;
      let editing = false, editorEdited = false;
      let finishHandoff;
      const handoffReady = new Promise(resolve => { finishHandoff = resolve; });
      const noteInput = event => {
        if (event.target === input) editorEdited = true;
        if (event.isTrusted || editorEdited) editing = true;
      };
      host.addEventListener('input', noteInput, true);
      try {
        const {readLessonState, writeLessonState, worksheetSettingsKey, draftKey} = lessonSession;
        const [{consumeLessonForTool, checkedLessonScope}, {receiveLesson, lessonDraft, reportInterruptedLesson}, handoff] = await Promise.all([
          import('/lesson-transfer.js'), import('/lesson-receiver.js'), import('/lesson-handoff.js')]);
        privateLessonNote.textContent = handoff.privateLessonMessage;
        const incoming = handoff.takeLessonHandoff('worksheet');
        const worksheetDraft = () => readLessonState(draftKey('worksheet'));
        const openPicker = () => selectSource('textbook', {interactive:false});
        handoff.mountLessonHandoff('worksheet', $('[data-lesson-handoff]'), incoming, handoffReady, {
          hasDraft: () => !tabDraft || Boolean(input.value || cleared || settingsTouched || worksheetDraft()),
          async apply(selection, settings, current) {
            const mounting = openPicker(), source = sourceRevision, edits = revision;
            const api = await mounting;
            const unchanged = () => current() && source === sourceRevision && edits === revision && !input.value && !cleared && !settingsTouched;
            if (!api || !unchanged()) return false;
            const result = await api.restoreSelection(selection);
            if (!result.ok || !unchanged()) return false;
            restoreEditor({text:selection.text, readings:[], ...settings});
            appliedLesson = input.value;
            appliedSelection = selection;
            localOnly = true;
            host.dispatchEvent(new Event('edu-local-only-source'));
            tabDraft.accepted(selection);
            sourceStatus.textContent = '已帶入這份練習，請核對字音。';
            return true;
          },
        });
        const transfer = await consumeLessonForTool('worksheet', {defer:true});
        const regularEntry = !useExplicitRecipe && !initialSource;
        await window.EduFamilyLearning?.ready;
        surface.check();
        await receivePhotoTransfer(checkedLessonScope);
        const photoApplied = !!photoEntries;
        persistSettings = (resumeTextbook = false) => writeLessonState(worksheetSettingsKey,
          {...options(), ...(resumeTextbook ? {resumeTextbook:true} : {})}, checkedLessonScope()?.value);
        const savedSettings = readLessonState(worksheetSettingsKey);
        if (settingsTouched) persistSettings();
        else if (savedSettings && validOptions(savedSettings) && !sameOptions(savedSettings, options())) {
          setOptions(savedSettings);
          invalidate();
        }
        tabDraft = lessonDraft('worksheet', {picker, card:summary, status:sourceStatus, editor:input, openPicker, transferReason:transfer.reason, allowInitialSave:!useExplicitRecipe,
          onSummary: (selection, intact) => handoff.addLessonShare(summary, 'worksheet', selection,
            () => intact() && !entries.some(entry => entry.zhuyin) ? options() : null),
          draftEntry,
          getSource:worksheetDraftSource,
          setCustom:() => selectSource('custom', {interactive:false}), clearPicker:() => pickerApi?.clearSelection(),
          clearFamilyEditor, sourceRevision:() => sourceRevision, editRevision:() => revision,
          snapshot:worksheetDraftContent,
          legacyEdited:({recipe}, baseline) => recipe?.text !== baseline || recipe?.largeStrokes ||
            (recipe?.grid && recipe.grid !== defaults.grid) || (recipe?.paper && recipe.paper !== defaults.paper) ||
            recipe?.showZhuyin === false ||
            recipe?.readings?.some(item => item?.zhuyin),
          load(content, baseline) {
            const recipe = content === null ? {text:'', readings:[]} : content.recipe;
            // Keep unfinished input on reload; validateDraft still gates generation.
            if (typeof recipe?.text !== 'string' || !Array.isArray(recipe.readings) ||
                !recipe.readings.every(item => typeof item?.char === 'string' && typeof item.zhuyin === 'string') ||
                !validOptions(recipe)) return false;
            restoreEditor(recipe);
            appliedLesson = baseline === input.value ? baseline : null;
            appliedSelection = appliedLesson ? pickerApi?.getSelection() : null;
            localOnly = content !== null && content.localOnly !== false;
            if (localOnly) host.dispatchEvent(new Event('edu-local-only-source'));
            photoEntries = content?.photoEntries ?? null;
            photoWords = content?.photoWords ?? null; refreshLessonWords();
            return true;
          }});
        const editedEarly = earlyDraft.edited;
        earlyDraft.finish(tabDraft);
        if (initial !== sourceRevision || ((editing || editedEarly || cleared) && transfer.reason === 'empty')) {
          if (!editedEarly && (input.value || cleared)) tabDraft.save(!input.value && !!cleared);
          tabDraft.finishInitialization();
          return reportInterruptedLesson(transfer, sourceStatus);
        }
        if (transfer.reason === 'empty' && savedSettings?.resumeTextbook && !initialSource &&
            performance.getEntriesByType('navigation')[0]?.type === 'reload') {
          persistSettings();
          void openPicker();
        }
        await receiveLesson(transfer, {card:summary, openPicker, draft:tabDraft, restoreDraft:!editing && !editedEarly && !cleared && !photoApplied,
          editorEdited:() => editedEarly || editorEdited,
          allowWorksheetReturn:regularEntry || !!incoming,
          status:sourceStatus, editor:input, sourceRevision:() => sourceRevision, openLegacyPicker:true,
          apply(material) {
            localOnly = true;
            host.dispatchEvent(new Event('edu-local-only-source'));
            if (input.value !== material.text) {
              input.value = material.text;
              input.dispatchEvent(new Event('input', {bubbles:true}));
            }
            appliedLesson = input.value;
            appliedSelection = material.selection;
            sourceStatus.textContent = '教材已帶入本次練習，請核對字音。';
            return true;
          }});
        if (!incoming && regularEntry && transfer.reason === 'empty' && !photoApplied && !interacted &&
            initial === sourceRevision && !input.value && !worksheetDraft()) {
          const {readLastLessonChoice} = await import('/lesson-last-choice.js');
          const last = readLastLessonChoice();
          const token = scopeApi?.captureToolScope();
          if (last && await handoff.resolveIncludedLesson(last) && !interacted && initial === sourceRevision &&
              !input.value && !worksheetDraft() && scopeApi?.checkToolScope(token).status === 'valid') await openPicker();
        }
        tabDraft.finishInitialization();
      } catch { sourceStatus.textContent = '無法讀取傳入教材，請重新選課。'; }
      finally {
        if (pickerReserved && $('[data-source=textbook]').getAttribute('aria-pressed') !== 'true') picker.hidden = true;
        restoringDraft = false;
        validateDraft();
        host.removeEventListener('input', noteInput, true);
        for (const name of ['click', 'input', 'change']) host.removeEventListener(name, noteInteraction, true);
        finishHandoff();
      }
    }
    try {
      surface = createPrivateSurface({name:'worksheet', clear() {
        earlyDraft.reset();
        outputToken = null; revision++; sourceRevision++;
        activeExport?.abort(); clearMobilePdf();
        photoControl?.destroy(); photoControl = null; photoEntries = photoWords = null; lessonWords?.clear();
        photoHost.replaceChildren(); photoHost.hidden = true;
        // Keep the picker's own DOM (it clears itself on family changes) and its visibility in step with the selected source.
        pickerApi?.clearSelection(); picker.hidden = $('[data-source=textbook]').getAttribute('aria-pressed') !== 'true';
        summary.replaceChildren(); sourceStatus.textContent = '';
        appliedLesson = null; localOnly = false; cleared = null; composing = false;
        input.value = ''; entries = []; draft = parseDraft('');
        $('.zh-reading-list').replaceChildren(); setOptions(defaults); settingsTouched = false;
        resizeObserver?.disconnect(); preview.replaceChildren();
        pages = []; page = 0; generated = null; pagination.hidden = true;
        $('.zh-page-number').textContent = ''; status.textContent = ''; warning.textContent = '';
        validateDraft();
      }, onState(state) {
        if (state === 'paused') activeExport?.abort();
        pickerApi?.refreshLastChoice();
        if (surface) updateOutputControls();
      }});
      for (const selector of ['.zh-editor', '.lesson-summary', '.zh-picker', '.zh-photo', '.zh-source-status', '.zh-preview', '.zh-status', '.zh-warning', '.zh-action-status']) { const el = $(selector); if (el) surface.root(el); }
      surface.check(); updateOutputControls();
      void mountWordBank();
      void receive();
    } catch (error) {
      restoringDraft = false;
      validateDraft();
      sourceStatus.textContent = '教材暫時無法載入，請重新整理後再試。';
      console.error(error);
    }
    return adapter;
  },
};
