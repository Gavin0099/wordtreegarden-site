
(() => {
  const index = window.WORKSHEET_STROKE_INDEX;
  const catalog = window.VERIFIED_TW_STROKES?.characters;
  const generate = document.getElementById("generateBtn");
  const input = document.getElementById("characters");
  const notice = document.createElement("p");
  notice.setAttribute("role", "alert");
  generate.after(notice);

  if (!index || !catalog) {
    generate.disabled = true;
    notice.textContent = "無法載入筆順索引，請重新載入這個工具。";
    return;
  }

  const starter = new Set(index.starter);
  const packRequests = new Map();

  function loadPack([path, count], timeout) {
    if (packRequests.has(path)) return packRequests.get(path);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    const task = fetch(path, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("無法取得筆順資料");
        const { characters } = await response.json();
        if (!characters || Object.keys(characters).length !== count) {
          throw new Error("筆順資料不完整");
        }
        Object.assign(catalog, characters);
      })
      .catch((error) => {
        packRequests.delete(path);
        throw error;
      })
      .finally(() => clearTimeout(timer));
    packRequests.set(path, task);
    return task;
  }

  function loadGroup(group, timeout) {
    return Promise.all(index.groups[group].map(part => loadPack(part, timeout)));
  }

  function worksheetStrokeCount(char) {
    return Object.prototype.hasOwnProperty.call(index.counts, char) ? index.counts[char] : 0;
  }

  function missingStrokes(text) {
    return Array.from(text).filter(char => worksheetStrokeCount(char) && !Object.prototype.hasOwnProperty.call(catalog, char));
  }

  async function prepareWorksheetStrokes(text) {
    const missing = missingStrokes(text);
    const tasks = [];
    if (missing.some(char => starter.has(char))) tasks.push(loadGroup("starter", 10000));
    // Request a fixed inventory, independent of the individual characters in the material.
    if (missing.some(char => !starter.has(char))) tasks.push(loadGroup("remaining", 35000));
    await Promise.all(tasks);
    if (missingStrokes(text).length) throw new Error("筆順資料不完整");
  }

  window.worksheetStrokeCatalogReady = () => true;
  window.worksheetStrokeCount = worksheetStrokeCount;
  window.prepareWorksheetStrokes = prepareWorksheetStrokes;

  // Start only the small shared group. A failure can be retried when the family generates.
  loadGroup("starter", 10000).catch(() => {});

  // The full standalone editor uses the pinned renderer's existing click handler.
  generate.addEventListener("click", async (event) => {
    const text = input.value;
    if (!missingStrokes(text).length) {
      notice.textContent = "";
      return;
    }
    event.stopImmediatePropagation();
    generate.disabled = true;
    notice.textContent = "正在準備筆順資料…";
    try {
      await prepareWorksheetStrokes(text);
      generate.disabled = false;
      if (input.value === text) {
        generate.click();
      } else {
        notice.textContent = "輸入已更新，請重新產生練習紙。";
      }
    } catch {
      generate.disabled = false;
      notice.textContent = "筆順載入未完成，輸入已保留，請再按一次產生。";
    }
  }, { capture: true });
})();
