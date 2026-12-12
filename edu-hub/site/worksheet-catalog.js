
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
  const common = new Set(index.common);
  const packRequests = new Map();
  const queue = [];
  let activePacks = 0;

  function runNext() {
    while (activePacks < 4 && queue.length) {
      activePacks++;
      queue.shift()();
    }
  }

  function loadPack([path, count], timeout) {
    if (packRequests.has(path)) return packRequests.get(path);
    const task = new Promise((resolve, reject) => {
      queue.push(() => {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeout);
        fetch(path, { signal: controller.signal })
          .then(async (response) => {
            if (!response.ok) throw new Error("無法取得筆順資料");
            const { characters } = await response.json();
            if (!characters || Object.keys(characters).length !== count) {
              throw new Error("筆順資料不完整");
            }
            Object.assign(catalog, characters);
          })
          .then(resolve, reject)
          .finally(() => {
            clearTimeout(timer);
            activePacks--;
            runNext();
          });
      });
    }).catch((error) => {
      packRequests.delete(path);
      throw error;
    });
    packRequests.set(path, task);
    runNext();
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

  function loadNeededFromGroup(group, chars, timeout) {
    // New indexes select fixed shared packs directly; old indexes retain the original traversal.
    if (index.locations) {
      const partNumbers = new Set();
      for (const char of chars) {
        const location = index.locations[char];
        if (!location || location[0] !== group || !index.groups[group][location[1]]) {
          return Promise.reject(new Error("筆順索引不完整"));
        }
        partNumbers.add(location[1]);
      }
      const parts = index.groups[group].filter((_, number) => partNumbers.has(number));
      return Promise.all(parts.map(part => loadPack(part, timeout))).then(() => {
        const missing = missingStrokes(chars);
        if (missing.length) {
          for (const char of missing) {
            const [name] = index.groups[group][index.locations[char][1]];
            packRequests.delete(name);
          }
          throw new Error("筆順資料不完整");
        }
      });
    }
    // Compatibility with indexes produced before locations were introduced.
    const parts = index.groups[group];
    let next = 0;
    let active = 0;
    return new Promise((resolve, reject) => {
      function advance() {
        if (!missingStrokes(chars).length) {
          resolve();
          return;
        }
        while (active < 4 && next < parts.length) {
          active++;
          loadPack(parts[next++], timeout).then(settled, settled);
        }
        if (!active) reject(new Error("筆順資料不完整"));
      }

      function settled() {
        active--;
        advance();
      }

      advance();
    });
  }

  async function prepareWorksheetStrokes(text) {
    const missing = missingStrokes(text);
    await Promise.all([
      loadNeededFromGroup("starter", missing.filter(char => starter.has(char)), 10000),
      loadNeededFromGroup("common", missing.filter(char => common.has(char)), 12000),
      loadNeededFromGroup("reference", missing.filter(char => !starter.has(char) && !common.has(char)), 12000),
    ]);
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
