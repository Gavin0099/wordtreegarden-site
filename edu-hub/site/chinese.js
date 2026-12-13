window.EduChinese = {
  mount(host) {
    host.innerHTML = `
      <div class="zh-work">
        <div class="zh-editor">
          <div class="zh-sources" aria-label="選擇教材來源"><button type="button" data-source="textbook"><span aria-hidden="true" class="source-icon">▤</span><span>課本教材</span></button><button type="button" data-source="custom"><span aria-hidden="true" class="source-icon">✎</span><span>自訂生字</span></button><button type="button" data-source="review"><span aria-hidden="true" class="source-icon">↻</span><span>錯題複習</span></button></div>
          <div class="zh-picker" hidden></div><div class="zh-photo" hidden></div><p class="zh-source-status" role="status"></p>
          <label for="zh-input">輸入這次要練習的國字</label>
          <p>可以直接貼上文字，空白會自動略過。</p>
          <textarea id="zh-input" rows="5" placeholder="例如：山水日月木林雨"></textarea>
          <button type="button" class="zh-sample">填入範例</button> <button type="button" class="zh-to-exam">用這份內容準備考卷</button>
          <div class="zh-readings"><p>逐字校正注音（留空使用預設讀音；重複字請分別確認）</p><div class="zh-reading-list"></div></div>
          <div class="zh-large-option-wrap" hidden>
            <label class="zh-large-option"><input type="checkbox" id="zh-large-strokes"> <span class="zh-large-option-text"></span></label>
            <p>20 筆以上且有完整筆順資料的字，每種字加一頁。</p>
          </div>
          <div class="zh-actions">
            <button id="zh-generate" type="button" disabled>產生練習紙</button>
            <button id="zh-download" type="button" disabled>下載 PDF</button>
          </div>
          <p class="zh-status" role="status" aria-live="polite">正在載入國字工具…</p>
          <button type="button" class="zh-retry" hidden>重新載入國字工具</button>
          <p class="zh-warning" role="status"></p>
          <a class="zh-fallback" href="/zh-worksheet/index.html?local=1">開啟完整國字工具 ↗</a>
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
    const input = $("#zh-input");
    const generate = $("#zh-generate");
    const download = $("#zh-download");
    const largeStrokes = $("#zh-large-strokes");
    const status = $(".zh-status");
    const warning = $(".zh-warning");
    const engine = $(".zh-engine");
    const preview = $("[data-zh-preview]");
    const pagination = $(".zh-pagination");
    let win,
      pages = [],
      page = 0,
      generatedText = null,
      generatedLargeStrokes = false,
      busy = false,
      revision = 0,
      resizeObserver,
      entries = [];

    const charsOf = text => Array.from(text).filter(char => !/[\s、,，;；]/u.test(char));
    const validReading = value => !value || /^(?:˙[\u3105-\u312f\u31a0-\u31bf]{1,3}|[\u3105-\u312f\u31a0-\u31bf]{1,3}[ˊˇˋ˙]?)$/.test(value);
    function updateLargeOption() {
      const eligible = win ? [...new Set(charsOf(input.value))].filter(char => win.worksheetStrokeCount(char) >= 20) : [];
      $(".zh-large-option-wrap").hidden = eligible.length === 0;
      $(".zh-large-option-text").textContent = `附上高筆畫筆順放大頁（${eligible.length} 個字，加 ${eligible.length} 頁）`;
    }
    function syncEntries() {
      const chars = charsOf(input.value);
      const previous = entries;
      let prefix = 0, suffix = 0;
      while (prefix < chars.length && prefix < previous.length && chars[prefix] === previous[prefix].char) prefix++;
      while (suffix < chars.length - prefix && suffix < previous.length - prefix && chars[chars.length - 1 - suffix] === previous[previous.length - 1 - suffix].char) suffix++;
      const counts = (items, char) => items.filter(item => item === char).length;
      const oldChars = previous.map(item => item.char);
      const ambiguous = new Set([...new Set([...oldChars, ...chars])].filter(char => {
        const a = counts(oldChars, char), b = counts(chars, char);
        return a !== b && Math.max(a, b) > 1;
      }));
      const reset = previous.some(item => item.zhuyin && ambiguous.has(item.char));
      entries = chars.map((char, i) => {
        const oldIndex = i < prefix ? i : i >= chars.length - suffix ? previous.length - (chars.length - i) : -1;
        return { char, zhuyin: oldIndex >= 0 && !ambiguous.has(char) ? previous[oldIndex].zhuyin : "" };
      });
      const list = $(".zh-reading-list");
      list.replaceChildren();
      entries.forEach((entry, i) => {
        const label = document.createElement("label");
        label.textContent = `${i + 1}. ${entry.char}`;
        const field = document.createElement("input");
        field.value = entry.zhuyin; field.placeholder = "預設";
        field.setAttribute("aria-label", `第 ${i + 1} 字 ${entry.char} 的注音`);
        field.addEventListener("input", () => { photoEntries = null; entry.zhuyin = field.value.trim(); invalidate(); });
        label.append(field); list.append(label);
      });
      updateLargeOption();
      return reset;
    }

    function invalidate() {
      revision++;
      generatedText = null;
      download.disabled = true;
      if (pages.length) {
        status.textContent = "內容已變更，預覽為舊版，請重新產生練習紙。";
        preview.classList.add("zh-stale");
        pagination.hidden = true;
      }
      warning.textContent = "";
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
      const resize = () => {
        if (!viewport.isConnected) return;
        const scale = viewport.clientWidth / 794;
        frame.style.transform = `scale(${scale})`;
        viewport.style.height = `${1123 * scale}px`;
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
    let appliedLesson = null;
    input.addEventListener("input", () => { appliedLesson = null; });
    picker.addEventListener("lesson-edition-change", () => {
      if (appliedLesson === null) return;
      const edited = appliedLesson !== input.value || entries.some(entry => entry.zhuyin);
      appliedLesson = null;
      if (!edited) {
        input.value = "";
        input.dispatchEvent(new Event("input", {bubbles:true}));
      }
      sourceStatus.textContent = edited ? "已切換教材，保留剛才編輯的草稿。" : "請重新選課帶入。";
    });
    const css = document.createElement("link"); css.rel = "stylesheet"; css.href = "/lesson-picker.css"; document.head.append(css);
    let pickerMounted = false, localOnly = false, sourceRevision = 0, photoControl = null, photoEntries = null;
    const photoHost = $(".zh-photo");
    const getScope = () => window.EduWeek?.readScope() ?? {ok:false, value:null};
    let currentScope = getScope();
    window.addEventListener("edu-family-sync-changed", () => {
      const next = getScope();
      if ((next.ok && currentScope.ok && next.value !== currentScope.value) || next.ok !== currentScope.ok) {
        photoControl?.destroy(); photoControl = null; photoEntries = null; photoHost.hidden = true;
        currentScope = next; sourceRevision++; input.value = ""; input.dispatchEvent(new Event("input", {bubbles:true}));
        pages = []; page = 0; resizeObserver?.disconnect(); preview.replaceChildren(); preview.classList.remove("zh-stale");
        $(".zh-page-number").textContent = ""; pagination.hidden = true; download.disabled = true;
        sourceStatus.textContent = "孩子已切換，請重新選擇教材。";
      }
    });
    const sourceButtons = [...host.querySelectorAll("[data-source]")];
    function markSource(source) { sourceButtons.forEach(button => button.setAttribute("aria-pressed", String(button.dataset.source === source))); }
    markSource("custom");
    async function selectSource(source) {
      const request = ++sourceRevision, scope = getScope(), before = input.value;
      photoControl?.destroy(); photoControl = null; photoHost.hidden = source !== "photo";
      markSource(source); picker.hidden = source !== "textbook";
      if (source === "photo") {
        try {
          const {mountPhotoSource} = await import('/photo-source.js');
          const control = await mountPhotoSource(photoHost, {onApply(items) {
            if (request !== sourceRevision) return false;
            if (input.value.trim() && !confirm("帶入照片內容會取代目前輸入，確定繼續嗎？")) return false;
            const now = getScope();
            if (request !== sourceRevision || !scope.ok || !now.ok || scope.value !== now.value) return false;
            const readings = items.flatMap(item => [...item.word].map((char, i) => ({char, zhuyin: item.pronunciation[i]})));
            try { adapter.loadRecipe({text: readings.map(item => item.char).join(''), readings, largeStrokes:false}); }
            catch (_) { sourceStatus.textContent = "詞語或注音格式不符，原有輸入未變更。"; return false; }
            photoEntries = items.map(item => ({word:item.word, pronunciation:[...item.pronunciation], blanks:[...item.blanks]}));
            localOnly = true; host.dispatchEvent(new Event("edu-local-only-source"));
            sourceStatus.textContent = "已帶入確認的文字與注音，僅限本機使用。"; return true;
          }});
          if (request !== sourceRevision) control.destroy(); else photoControl = control;
        } catch (_) { sourceStatus.textContent = "照片來源無法載入。"; }
        return;
      }
      if (source === "textbook" && !pickerMounted) {
        try {
          const {mountLessonPicker} = await import('/lesson-picker.js');
          if (pickerMounted) return;
          mountLessonPicker(picker, {onApply(text, metadata) {
            if (input.value.trim() && !confirm("套用課本教材會取代目前輸入，確定繼續嗎？")) return false;
            localOnly = true; host.dispatchEvent(new Event("edu-local-only-source"));
            input.value = text; input.dispatchEvent(new Event("input", {bubbles:true}));
            appliedLesson = input.value;
            sourceStatus.textContent = metadata.kind === "extension" ? "已帶入所選詞語，請核對每個字的讀音。僅限本機使用。" : "已帶入課本生字，這份內容僅限本機使用。";
            input.focus({preventScroll:true}); input.scrollIntoView({block:"nearest"});
            return true;
          }}); pickerMounted = true;

        } catch (_) { sourceStatus.textContent = "教材選擇器無法載入，仍可直接輸入生字。"; }
      } else if (source === "textbook") {
        if (matchMedia("(max-width: 700px)").matches) picker.scrollIntoView({block:"start", behavior:"smooth"});
      } else if (source === "review") {
        try {
          if (window.EduFamilyLearning?.ready) await window.EduFamilyLearning.ready;
          const now = getScope();
          if (!scope.ok || !now.ok || scope.value !== now.value || request !== sourceRevision || before !== input.value) return;
          const recipe = window.EduWeek.readChineseReview();
          if (!recipe) { sourceStatus.textContent = "目前沒有勾選的國語重練項目。"; return; }
          if (input.value.trim() && !confirm("載入重練項目會取代目前輸入，確定繼續嗎？")) return;
          localOnly = true; host.dispatchEvent(new Event("edu-local-only-source"));
          adapter.loadRecipe(recipe); sourceStatus.textContent = "已載入勾選的重練項目。";
          input.focus({preventScroll:true}); input.scrollIntoView({block:"nearest"});
        } catch (_) { sourceStatus.textContent = "無法讀取重練項目，原有輸入未變更。"; }
      } else if (source === "custom") input.focus();
    }
    import('/photo-source.js').then(({photoAvailable}) => {
      if (!photoAvailable) return;
      const button = document.createElement('button'); button.type = 'button'; button.dataset.source = 'photo'; button.innerHTML = '<svg aria-hidden="true" class="source-icon" viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M3 6h3l1-2h6l1 2h3v10H3z"/><circle cx="10" cy="11" r="3"/></svg><span>拍照辨識</span>';
      host.querySelector('.zh-sources [data-source=textbook]').after(button); sourceButtons.push(button); window.dispatchEvent(new Event('edu-photo-source-ready'));
      button.addEventListener('click', () => selectSource('photo'));
    }).catch(() => {});
    host.querySelectorAll("[data-source]").forEach(button => button.addEventListener("click", () => selectSource(button.dataset.source)));
    const initialSource = new URLSearchParams(location.search).get("source") || "textbook";
    if (initialSource === "textbook" || initialSource === "review") selectSource(initialSource);
    $(".zh-to-exam").addEventListener("click", () => {
      if (!entries.length || entries.some(entry => !validReading(entry.zhuyin))) { sourceStatus.textContent = "請先輸入國字並確認注音格式。"; return; }
      try {
        const readings = entries.map(({char, zhuyin}) => ({char, zhuyin}));
        const scope = getScope();
        if (!scope.ok) throw Error("無法確認孩子");
        const photoReadings = photoEntries?.flatMap(item => [...item.word].map((char, i) => ({char, zhuyin:item.pronunciation[i]})));
        const intactPhoto = photoReadings && JSON.stringify(photoReadings) === JSON.stringify(readings);
        sessionStorage.setItem("edu-zh-exam-transfer", JSON.stringify({readings, ...(intactPhoto ? {photoEntries} : {}), scope: scope.value, createdAt: Date.now()}));
        location.href = "/tools/chinese-exam/";
      } catch (_) { sourceStatus.textContent = "無法帶入考卷，請檢查瀏覽器儲存設定。"; }
    });
    const retry = $(".zh-retry");
    let loadTimer;
    function loading() {
      clearTimeout(loadTimer);
      win = null;
      generate.disabled = true;
      retry.hidden = true;
      status.textContent = "正在載入國字工具…";
      loadTimer = setTimeout(() => {
        retry.hidden = false;
        status.textContent = "國字工具載入時間較長。可重新載入工具，輸入和注音會保留。";
      }, 12000);
    }
    function loadFailed() {
      clearTimeout(loadTimer);
      win = null;
      generate.disabled = true;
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
          !win.document.querySelector("#worksheetPdf")
        ) {
          throw new Error("工具初始化未完成");
        }
        clearTimeout(loadTimer);
        retry.hidden = true;
        generate.disabled = false;
        updateLargeOption();
        status.textContent = "工具已準備好。";
      } catch (error) {
        loadFailed();
      }
    });
    engine.addEventListener("error", loadFailed);
    input.addEventListener("input", () => {
      photoEntries = null;
      const reset = syncEntries(); invalidate();
      if (reset) status.textContent = "重複字的位置有歧義，相關注音已清除，請重新確認。";
    });
    largeStrokes.addEventListener("change", invalidate);
    $(".zh-sample").addEventListener("click", () => {
      input.value = "山水日月木林雨";
      syncEntries();
      invalidate();
      input.focus();
    });
    generate.addEventListener("click", async () => {
      if (busy || !win) return;
      const characters = Array.from(input.value).filter(
        (char) => !/[\s、,，;；]/u.test(char),
      );
      if (!characters.length) {
        invalidate();
        status.textContent =
          "請輸入至少一個國字；空白、頓號、逗號和分號可用來分隔。";
        input.focus();
        return;
      }
      const unsupported = [
        ...new Set(characters.filter((char) => !/\p{Script=Han}/u.test(char))),
      ];
      if (unsupported.length) {
        invalidate();
        status.textContent = `請移除或修改不支援的字元：${unsupported.join("、")}。此工具接受國字與指定分隔符。`;
        input.focus();
        return;
      }
      const invalid = entries.findIndex(entry => !validReading(entry.zhuyin));
      if (invalid !== -1) {
        invalidate();
        status.textContent = `第 ${invalid + 1} 字注音格式錯誤，請使用注音符號及選填的尾端聲調。`;
        $(".zh-reading-list").querySelectorAll("input")[invalid].focus();
        return;
      }
      const pendingRevision = revision;
      const renderer = win;
      const readings = entries.map(entry => {
        if (entry.zhuyin) return entry.zhuyin;
        const raw = renderer.MOE_DATA?.[entry.char]?.zhuyin;
        return (Array.isArray(raw) ? raw : [raw]).filter(value => typeof value === "string")
          .map(value => value.split("<br>")[0].trim().replace(/ˉ$/u, ""))
          .find(value => value && validReading(value)) || "";
      });
      if (readings.some(value => !value)) {
        try {
          const { loadFallback, resolveReading } = await import('/phonetic-fallback.js');
          const fallback = await loadFallback();
          if (pendingRevision !== revision || renderer !== win) return;
          readings.forEach((value, i) => {
            if (!value) readings[i] = resolveReading(entries[i].char, '', renderer.MOE_DATA, fallback);
          });
        } catch (_) { /* Keep the normal missing-reading prompt available. */ }
        if (pendingRevision !== revision || renderer !== win || busy) return;
      }
      const includeLargeStrokes = largeStrokes.checked;
      busy = true;
      generate.disabled = true;
      download.disabled = true;
      status.textContent = "正在準備筆順資料…";
      let failureNotice = "筆順資料載入未完成";
      try {
        await renderer.prepareWorksheetStrokes(characters);
        if (pendingRevision !== revision || renderer !== win) return;
        failureNotice = "無法產生練習紙";
        renderer.renderSheets(characters.join(""), null, readings, { largeStrokes: includeLargeStrokes });
        pages = [
          ...win.document.querySelectorAll("#sheets-container .sheet-page"),
        ];
        if (!pages.length) throw new Error("沒有產生頁面");
        page = 0;
        showPage();
        const missing = [...new Set(characters)].filter(
          (char) =>
            !win.verifiedWorksheetStrokes(char),
        );
        const missingReading = [...win.document.querySelectorAll("#sheets-container .zhuyin-missing")].length;
        warning.textContent = [missing.length ? `以下字目前沒有可用筆順資料：${missing.join("、")}。請參考教育部筆順資料。` : "", missingReading ? `有 ${missingReading} 字缺少注音，請逐字填寫。` : ""].filter(Boolean).join(" ");
        generatedText = input.value;
        generatedLargeStrokes = largeStrokes.checked;
        download.disabled = false;
        status.textContent = `已產生 ${pages.length} 頁。請確認預覽內容。`;
      } catch (error) {
        if (pendingRevision === revision && renderer === win) {
          invalidate();
          status.textContent = failureNotice + "，已保留輸入與注音。請再按一次產生練習紙。";
        }
      } finally {
        if (pendingRevision !== revision && status.textContent === "正在準備筆順資料…") {
          status.textContent = "輸入已更新，請重新產生練習紙。";
        }
        busy = false;
        generate.disabled = !win;
      }
    });
    $(".zh-prev").addEventListener("click", () => {
      if (page > 0) {
        page--;
        showPage();
      }
    });
    $(".zh-next").addEventListener("click", () => {
      if (page < pages.length - 1) {
        page++;
        showPage();
      }
    });

    download.addEventListener("click", async () => {
      if (busy || generatedText === null || input.value !== generatedText || largeStrokes.checked !== generatedLargeStrokes) {
        invalidate();
        status.textContent = "內容已變更，請重新產生練習紙。";
        return;
      }
      busy = true;
      download.disabled = true;
      generate.disabled = true;
      input.readOnly = true;
      largeStrokes.disabled = true;
      $(".zh-reading-list").querySelectorAll("input").forEach(field => { field.disabled = true; });
      $(".zh-sample").disabled = true;
      status.textContent = "正在準備 PDF，請稍候…";
      const button = win.document.querySelector("#worksheetPdf");
      const originalAlert = win.alert;
      let nativeError = "";
      win.alert = (message) => {
        nativeError = String(message);
      };
      try {
        const mobile =
          /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
            navigator.userAgent,
          );
        if (mobile) {
          status.textContent = "正在準備列印；請在系統畫面確認或儲存 PDF。";
          const finished = new Promise((resolve) =>
            win.addEventListener("afterprint", resolve, { once: true }),
          );
          button.click();
          await finished;
          status.textContent =
            nativeError || "列印畫面已關閉，請確認是否已儲存或列印。";
        } else {
          button.click();
          if (nativeError) {
            status.textContent = nativeError;
          } else if (!button.disabled) {
            status.textContent = "PDF 未開始產生，請使用完整工具重試。";
          } else {
            await new Promise((resolve) => {
              const observer = new MutationObserver(() => {
                if (!button.disabled) {
                  observer.disconnect();
                  resolve();
                }
              });
              observer.observe(button, {
                attributes: true,
                attributeFilter: ["disabled"],
              });
              if (!button.disabled) {
                observer.disconnect();
                resolve();
              }
            });
            status.textContent =
              nativeError || "PDF 產生程序已結束，請確認瀏覽器下載的檔案。";
          }
        }
      } catch (error) {
        status.textContent = "PDF 產生失敗，請開啟完整工具重試。";
      } finally {
        win.alert = originalAlert;
        busy = false;
        input.readOnly = false;
        largeStrokes.disabled = false;
        $(".zh-reading-list").querySelectorAll("input").forEach(field => { field.disabled = false; });
        $(".zh-sample").disabled = false;
        generate.disabled = false;
        download.disabled =
          generatedText === null || input.value !== generatedText || largeStrokes.checked !== generatedLargeStrokes;
      }
    });
    const adapter = {
      isLocalOnly() { return localOnly; },
      getRecipe() { return { text: input.value, readings: entries.map(({char, zhuyin}) => ({char, zhuyin})), largeStrokes: largeStrokes.checked }; },
      loadRecipe(recipe) {
        photoEntries = null;
        if (!recipe || typeof recipe.text !== "string" || !Array.isArray(recipe.readings)) throw new TypeError("無效的國語教材");
        if (recipe.largeStrokes !== undefined && typeof recipe.largeStrokes !== "boolean") throw new TypeError("無效的放大頁選項");
        const chars = charsOf(recipe.text);
        if (chars.length !== recipe.readings.length || recipe.readings.some((item, i) => !item || item.char !== chars[i] || typeof item.zhuyin !== "string" || !validReading(item.zhuyin))) throw new TypeError("國語教材與注音不相符");
        input.value = recipe.text;
        largeStrokes.checked = recipe.largeStrokes ?? false;
        entries = recipe.readings.map(item => ({char: item.char, zhuyin: item.zhuyin}));
        syncEntries(); invalidate();
      }
    };
    try {
      const raw = sessionStorage.getItem('edu-zh-worksheet-photo-transfer');
      sessionStorage.removeItem('edu-zh-worksheet-photo-transfer');
      if (raw) {
        const transfer = JSON.parse(raw), scope = getScope(), items = transfer.photoEntries;
        if (scope.ok && transfer.scope === scope.value && Number.isFinite(transfer.createdAt) && transfer.createdAt <= Date.now() && Date.now() - transfer.createdAt <= 600000 && Array.isArray(items) && items.length > 0 && items.length <= 60 && items.every(item => item && typeof item.word === 'string' && /^\p{Script=Han}{1,10}$/u.test(item.word) && Array.isArray(item.pronunciation) && item.pronunciation.length === [...item.word].length && item.pronunciation.every(value => typeof value === 'string' && validReading(value) && value) && Array.isArray(item.blanks) && item.blanks.length > 0 && item.blanks.every(n => Number.isInteger(n) && n > 0 && n <= [...item.word].length))) {
          const readings = items.flatMap(item => [...item.word].map((char, i) => ({char, zhuyin:item.pronunciation[i]})));
          adapter.loadRecipe({text:readings.map(item => item.char).join(''), readings});
          photoEntries = items; localOnly = true; host.dispatchEvent(new Event('edu-local-only-source'));
          sourceStatus.textContent = '已帶入確認的詞語與注音，僅限本機使用。';
        }
      }
    } catch (_) { sourceStatus.textContent = '無法帶入照片內容，請重新選擇。'; }
    return adapter;
  },
};
