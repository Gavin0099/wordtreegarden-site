import { checkedLessonScope, readToolScope, captureToolScope, checkToolScope, normalizeLessonSelection, localPracticeNote } from '/lesson-transfer.js';
import {onLessonScopeCheck, readLessonState, writeLessonState, returnKey} from '/lesson-session.js';
import {readLastLessonChoice, saveLastLessonChoice} from '/lesson-last-choice.js';
import { courseKey, isVerifiedLesson } from '/zh-worksheet/characterLookup.js';
import { mergeCourses } from '/zh-worksheet/learningData.js';

const KEY = 'edu-r11p-curricula-v1';
const OWN = 'edu-r11p-parent-lessons-v1';
const WORKBOOK = 'edu-r11p-workbook-1151-v1';
const publishers = new Map([['kang-xuan','康軒'], ['nan-yi','南一'], ['han-lin','翰林']]);
const han = text => [...text].filter(c => /^\p{Script=Han}$/u.test(c));
const unique = chars => [...new Set(chars)].join('');
export function lessonRange(available, expected, range) {
  const half = Math.ceil(Math.max(0, ...expected) / 2);
  return available.filter(number => range === 'all' || (range === 'mid' ? number <= half : number > half));
}
// Lesson numbers skipped inside a built-in edition, so parents know the list is short on purpose.
function missingNote(lessons, reason) {
  const have = new Set(lessons.map(l => l.number)), gaps = Array.from({length: Math.max(...have)}, (_, i) => i + 1).filter(n => !have.has(n));
  return gaps.length ? `第 ${gaps.join('、')} 課${reason}` : '';
}

function selectionFrom(course, lessons, contentKind, extensions) {
  if (!course || !lessons.length) return null;
  const builtIn = course.id.startsWith('included:');
  const original = builtIn && (course.original || course.practice || course.sourceVersion === 'garden-114-2-v1');
  const text = contentKind === 'extension' ? extensions.join('\n') : unique(lessons.flatMap(lesson =>
    lesson.characters.filter(c => contentKind === 'both' || c.kind === contentKind).map(c => c.character)));
  return {publisher: course.publisher, academicYear: course.academicYear, grade: course.grade, semester: course.semester,
    catalogId: course.sourceVersion || OWN, editionId: course.id,
    lessons: lessons.map(({number, title}) => ({number, title: title || ''})),
    sourceType: original ? 'original-practice' : builtIn ? 'textbook' : 'user-imported',
    contentKind, extensions, text};
}

function originalTerms(lessons) {
  return [...new Set(lessons.flatMap(lesson => lesson.gardenWords || []))];
}

// Only call with validated courses from includedCourses(), never imported data.
export function includedLessonSelection(courses, record, numbers = record.lessons) {
  const course = courses.find(c => 'included:' + courseKey(c) === record.editionId && c.sourceVersion === record.catalogId);
  if (!course) return null;
  const lessons = course.lessons.filter(lesson => numbers.includes(lesson.number)).sort((a, b) => a.number - b.number);
  if (lessons.length !== numbers.length) return null;
  const kind = record.contentKind;
  if (course.original && ['recognition', 'both'].includes(kind)) return null;
  if (kind === 'extension' && !course.original) return null;
  const terms = kind === 'extension' ? originalTerms(lessons) : [];
  return normalizeLessonSelection(selectionFrom({...course, id:record.editionId}, lessons, kind, terms));
}
class UserMessageError extends Error {}

function readOwnLessons() {
  const raw = localStorage.getItem(OWN);
  if (raw === null) return [];
  let value;
  try {
    value = JSON.parse(raw);
  } catch {
    throw new UserMessageError('原有自備教材無法讀取，為保護資料，暫時無法儲存或刪除。');
  }
  const valid = item => item && typeof item === 'object' &&
    [...publishers.values()].includes(item.publisher) &&
    Number.isInteger(item.academicYear) && item.academicYear >= 1 && item.academicYear <= 999 &&
    Number.isInteger(item.grade) && item.grade >= 1 && item.grade <= 6 &&
    [1, 2].includes(item.semester) && Number.isInteger(item.number) &&
    item.number >= 1 && item.number <= 99 && typeof item.writing === 'string' &&
    typeof item.recognition === 'string' &&
    unique(han(item.writing)) === item.writing &&
    unique(han(item.recognition)) === item.recognition &&
    Boolean(item.writing || item.recognition);
  if (!Array.isArray(value) || !value.every(valid)) {
    throw new UserMessageError('原有自備教材格式不完整，為保護資料，暫時無法儲存或刪除。');
  }
  const keys = value.map(item => JSON.stringify([
    item.publisher, item.academicYear, item.grade, item.semester, item.number,
  ]));
  if (new Set(keys).size !== keys.length) {
    throw new UserMessageError('原有自備教材課次重複，為保護資料，暫時無法儲存或刪除。');
  }
  return value;
}

export function mountLessonPicker(container, { onApply, onRange, showRanges = false, applyPendingMessage, management = false, editMaterials = false, initialSelection, initialScope } = {}) {
  const workbook = `<div class="lp-workbook"><p><strong>使用自己取得的中研院 114 下、115 上 Excel（2026-07-23）</strong></p>
    <p><a href="https://ball.ling.sinica.edu.tw/brain/edu/radical.html" target="_blank" rel="noreferrer noopener">中研院原始下載頁（另開新頁）</a></p>
    <p>請確認有權使用此檔案。字表只保留在這個瀏覽器，這個瀏覽器的所有帳號與孩子都可使用；不會自動上傳或放入網址。</p>
    <label class="lp-consent"><input type="checkbox" data-workbook-consent> 我同意將這份字表保留在此瀏覽器，供此瀏覽器的所有帳號與孩子共用</label>
    <label>選擇 Excel 檔案<input type="file" accept=".xlsx" data-workbook-file disabled></label>
    <button type="button" data-workbook-remove hidden>移除這份共用字表</button><p data-workbook-status role="status"></p></div>`;
  const materialForms = `<details data-manual><summary>沒有教材？自行輸入課本生字</summary><p>由家長自行提供，請確認有權使用。這不是官方提供或核對的教材。</p>
    <div class="lp-filters"><label>出版社<select data-own="publisher"><option>康軒</option><option>南一</option><option>翰林</option></select></label><label>學年度<input data-own="year" type="number" min="1" max="999" value="115" placeholder="例如 115"></label><label>年級<select data-own="grade">${[1,2,3,4,5,6].map(n => `<option value="${n}">${n} 年級</option>`).join('')}</select></label><label>學期<select data-own="semester"><option value="1">上學期</option><option value="2">下學期</option></select></label><label>課次<input data-own="lesson" type="number" min="1" max="99" placeholder="例如 1"></label></div>
    <label>習寫字<textarea data-own="writing" rows="2" placeholder="貼上或輸入國字"></textarea></label><label>認讀字<textarea data-own="recognition" rows="2" placeholder="貼上或輸入國字"></textarea></label>
    <button type="button" data-save>儲存這一課</button><p data-own-status role="status">訪客自備字表只保存在這個瀏覽器。選擇孩子時，自備字表只保留在這一頁，離開或切換孩子即清除，不會跨裝置；只有單課偏好可以同步。</p></details><details data-json><summary>匯入課次 JSON</summary><p>選擇家長自備且有權使用的 candidate JSON，可一併選擇同批 comparison JSON。資料保留在此瀏覽器。</p><label>課次資料 JSON<input type="file" accept=".json,application/json" multiple data-json-files></label><button type="button" data-json-import>匯入到此裝置</button><p data-json-status role="status"></p></details>`;
  container.innerHTML = `<section class="lesson-picker" aria-label="依課本選課">
    <h3>依課本選課</h3><p>選擇教材和課次，查看習寫字與認讀字，再帶入練習。</p>
    ${management ? '' : `<div class="lp-last-choice" data-last-choice hidden>
      <p data-last-summary></p><div class="lp-last-actions">
        <button type="button" data-last-resume>接續上次</button>
        <button type="button" data-last-next hidden></button>
        <button type="button" data-last-dismiss>重新選擇</button>
      </div></div>`}
    <div class="lp-filters" data-filters><label>出版社<select data-field="publisher"></select></label><label>學年度<select data-field="year"></select></label><label>年級<select data-field="grade"></select></label><label>學期<select data-field="semester"></select></label><label class="lp-edition">教材版本<select data-field="edition"></select></label></div>
    <p data-term-note hidden><span data-origin>依課名選擇練習。</span><span data-credit>115 上生字來源為<a href="https://ball.ling.sinica.edu.tw/brain/edu/radical.html" target="_blank" rel="noopener noreferrer">中央研究院大腦與語言實驗室</a>（2026-07-23）。</span>${management ? '' : '<a href="/workbench/?materials=1#curriculum-management">管理自備教材</a>'}</p>
    <details data-quick-start hidden><summary>使用康軒、南一、翰林字表</summary>
      <p>114 學年度下學期及 115 學年度上學期，適用一到六年級。第一次選好檔案，下次就能直接選課。</p>
      <a data-source-download href="https://ball.ling.sinica.edu.tw/brain/download/radical/115上114下學期生字表_大腦與語言實驗室_20260723.xlsx" target="_blank" rel="noopener noreferrer">1　從中研院下載原檔</a>
      <p>已有 2026 年 7 月 23 日版可直接選檔。只在這個瀏覽器讀取，不會上傳。請確認有權使用。</p>
      <div data-quick-controls>${!management ? workbook : ''}</div>
      <a href="https://ball.ling.sinica.edu.tw/brain/edu/radical.html" target="_blank" rel="noopener noreferrer">查看中研院原始說明</a>
    </details>
    <p data-unavailable hidden>115 學年度下學期尚未收錄。要練習上個學年的下學期，請選 114 學年度。</p>
    <div data-empty-actions hidden><p data-empty-message>目前沒有可使用的課本課次。本站未預載出版社字表，請使用有權使用的原檔。</p><button type="button" data-empty-photo>拍照辨識</button> <button type="button" data-empty-custom>自訂生字</button> <a href="/workbench/#curriculum-management">前往教材管理</a></div><p data-catalog-status role="status">正在讀取此瀏覽器的教材…</p><button type="button" data-catalog-retry hidden>重試讀取教材</button><p data-status role="status"></p><fieldset data-lessons><legend>選擇一課或多課</legend><div data-list></div></fieldset>
    <p data-selection-context hidden></p><p data-pedia-links hidden></p><div class="lp-preview"><p><strong data-writing-title>習寫字</strong><span data-writing>尚未選課</span></p><p><strong>認讀字</strong><span data-recognition>尚未選課</span></p></div>
    <details data-extensions hidden><summary>挑選詞語練習</summary>
      <p>勾選要帶入的詞語，出卷前請核對字音。</p>
      <section data-garden hidden><strong>字樹自編練習詞</strong> <button type="button" data-all-words>選取全部詞語</button><div data-garden-list></div></section>
      <section data-pedia hidden><strong>教育百科本課詞語</strong><div data-pedia-list></div></section>
      <section data-corpus hidden><strong>中研院延伸字詞</strong><p>由程式從語料挑選，可能有誤，未必是課本生詞。</p><div data-extension-list></div></section>
    </details><label data-kind-label>帶入內容<select data-kind><option value="writing">習寫字</option><option value="recognition">認讀字</option><option value="both">習寫字和認讀字</option><option value="extension" hidden>選取的詞語</option></select></label>
    <div class="lp-actions">${management
      ? '<button type="button" data-apply="worksheet">製作國字練習紙</button><button type="button" data-apply="exam">製作國語考卷</button>'
      : '<button type="button" data-apply>帶入所選生字</button>'}<button type="button" data-preference hidden>保留孩子的單課偏好</button>${editMaterials ? '<button type="button" data-delete hidden>刪除選取的自備課次</button>' : ''}</div><p data-result role="status"></p>
    ${editMaterials ? workbook + materialForms : ''}</section>`;

  const q = selector => container.querySelector(selector);
  const applyButtons = [...container.querySelectorAll('[data-apply]')];
  const lastChoice = q('[data-last-choice]');
  let lastRecord = null, lastChoiceScope = null, lastChoiceDismissed = false;
  if (management) {
    q('[data-empty-actions]').remove();
    q('[data-quick-start]').remove();
  } else {
    const controls = q('[data-quick-controls]');
    const fileLabel = q('[data-workbook-file]').parentElement;
    fileLabel.firstChild.textContent = '2　選取已下載的字表';
    controls.append(q('[data-workbook-consent]').parentElement, fileLabel, q('[data-workbook-status]'));
    controls.querySelector('.lp-workbook').remove();
  }
  const fields = Object.fromEntries(['publisher','year','grade','semester','edition'].map(k => [k,q(`[data-field="${k}"]`)]));
  const own = k => q(`[data-own="${k}"]`).value;
  const status = q('[data-status]'), result = q('[data-result]');
  let selected = new Set(), selectedExtensions = new Set(), courses = [], parent = [], scopeToken = 0, transientJson = [], ownReadError = '';
  let sending = false;
  function currentScopeIdentity() {
    return checkedLessonScope()?.value;
  }
  let scopeIdentity = currentScopeIdentity(), scopeBinding = readToolScope().bindingKey;
  let rawScope = window.EduWeek?.readScope();
  let bridgePending = Boolean(window.EduFamilyLearning?.ready);
  Promise.resolve(window.EduFamilyLearning?.ready).then(() => {
    bridgePending = false;
    familyChanged();
  }, () => {
    bridgePending = false;
    familyChanged();
  });
  let preferenceLoaded = false, explicitSelection = false, userRevision = 0, scopeStartRevision = 0, restoreToken = 0;
  container.addEventListener('change', () => { userRevision++; }, true);
  const active = () => {
    try { return Boolean(window.EduFamilySync?.getState?.()?.authenticated || window.EduFamilyLearning?.active()) || sessionStorage.getItem('edu-family-scope-v1') !== null; }
    catch { return true; }
  };
  let included = [], catalogReader = null, catalogAttempt = 0, catalogState = 'loading';
  async function loadCatalog() {
    q('[data-catalog-status]').textContent = '正在讀取此瀏覽器的教材…';
    q('[data-catalog-retry]').hidden = true;
    try {
      const module = await import('/lesson-catalog.js' + (catalogAttempt ? `?retry=${catalogAttempt}` : ''));
      catalogReader = module.readImportedLessonCatalog;
      try { included = module.includedCourses(); }
      catch { included = null; }
      load();
      preferenceLoaded = false;
      applyPreference();
      renderLastChoice();
    } catch {
      catalogState = 'error';
      renderLessons();
      renderLastChoice();
      q('[data-catalog-status]').textContent = '教材讀取工具無法載入，請重試；已保留的資料不會變更。';
      q('[data-catalog-retry]').hidden = false;
    }
  }
  q('[data-catalog-retry]').addEventListener('click', () => { catalogAttempt++; catalogReady = loadCatalog(); });
  function load() {
    const catalog = catalogReader ? catalogReader() : {courses: [], status: catalogState};
    if (included === null) catalog.status = 'error';
    else if (included.length && catalog.status === 'empty') catalog.status = 'ready';
    catalogState = catalog.status;
    courses = mergeCourses(catalog.courses, transientJson);
    q('[data-catalog-status]').textContent = catalog.status === 'error' ?
      '部分教材無法讀取；可使用仍可讀取的課次。原有資料未變更，請重試或前往教材管理。' :
      catalog.status === 'empty' ? '' :
      catalog.status === 'loading' ? '正在讀取此瀏覽器的教材…' : '';
    q('[data-catalog-retry]').hidden = catalog.status !== 'error';
    let error = '';
    try {
      parent = checkedLessonScope()?.value === null ? readOwnLessons() : [];
    } catch (failure) {
      parent = [];
      error = failure instanceof UserMessageError ? failure.message : '無法讀取自備教材，請檢查瀏覽器儲存設定。';
    }
    ownReadError = error;
    build({preserve: true});
    let hasWorkbook = false;
    try { hasWorkbook = localStorage.getItem(WORKBOOK) !== null; }
    catch { /* The catalog reader already reports unavailable storage. */ }
    if (editMaterials) q('[data-workbook-remove]').hidden = !hasWorkbook;
    if (!management) q('[data-term-note] > a').hidden = included?.some(c => c.original) || courses.some(c => c.academicYear === 114 && c.semester === 2);
    if (!management) q('[data-quick-start]').hidden = hasWorkbook || Boolean(included?.length);
    if (error && editMaterials) q('[data-own-status]').textContent = error;
  }
  function sources() {
    const imported = courses.map(course => ({
      ...course,
      original: false, id: 'import:' + courseKey(course),
      label: `匯入教材・${course.versionLabel}（${course.sourceVersion.slice(0, 8)}）`,
      safe: true,
    }));
    const groups = new Map();
    for (const item of parent) {
      const id = JSON.stringify([item.publisher, item.academicYear, item.grade, item.semester]);
      if (!groups.has(id)) {
        groups.set(id, {
          publisher: item.publisher, academicYear: item.academicYear,
          grade: item.grade, semester: item.semester,
          id: 'own:' + id, label: '家長自行提供', lessons: [], safe: false,
        });
      }
      groups.get(id).lessons.push({
        number: item.number,
        characters: [
          ...han(item.writing).map(character => ({character, kind: 'writing'})),
          ...han(item.recognition).map(character => ({character, kind: 'recognition'})),
        ],
      });
    }
    // Never accept a provenance flag from user-provided JSON or local storage.
    const builtIn = (included || []).map(course => ({
      ...course, id: 'included:' + courseKey(course), label: '內建教材・' + course.versionLabel, safe: true,
    }));
    // A re-import of the exact same workbook may add words to the preloaded term.
    // Preserve the built-in characters and never give imported metadata official provenance.
    const duplicates = new Set();
    for (const course of builtIn) {
      if (course.original) continue;
      const local = imported.find(c => courseKey(c) === courseKey(course));
      if (!local || local.lessons.length !== course.lessons.length) continue;
      const signature = l => JSON.stringify(l.characters.map(c => [c.character, c.kind]).sort());
      const byNumber = new Map(local.lessons.map(l => [l.number, l]));
      if (!course.lessons.every(l => byNumber.has(l.number) && signature(l) === signature(byNumber.get(l.number)))) continue;
      course.lessons = course.lessons.map(l => ({...l, extensions: byNumber.get(l.number).extensions}));
      duplicates.add(local);
    }
    // Keep an existing household's import ahead of the optional themed exercises.
    return [...builtIn.filter(c => !c.original), ...imported.filter(c => !duplicates.has(c)), ...groups.values(),
      ...builtIn.filter(c => c.original)];
  }
  let available = [], chosen, selectionRevision = 0;
  function updateAction() {
    const words = q('[data-kind]').value === 'extension';
    if (management) return;
    q('[data-apply]').textContent = words ? '帶入所選詞語（' + selectedExtensions.size + '）'
      : '帶入所選生字';
  }
  q('[data-kind]').addEventListener('change', () => { selectionRevision++; updateAction(); });
  function build({restore, placement, preserve = false} = {}) {
    const oldEdition = chosen?.id;
    available = sources();
    const filters = [
      ['publisher', 'publisher', value => value],
      ['year', 'academicYear', value => `${value} 學年度`],
      ['grade', 'grade', value => `${value} 年級`],
      ['semester', 'semester', value => value === 1 ? '上學期' : '下學期'],
    ];
    for (const [key, prop, format] of filters) {
      const el = fields[key];
      const previous = restore ? String(restore[prop]) :
        placement ? (key === 'semester' ? '' : String(placement[prop])) : el.value;
      const keepBlank = preserve && userRevision !== scopeStartRevision && !previous && el.options.length > 1;
      const values = [...new Set(available.map(course => course[prop]))].sort((a, b) =>
        typeof a === 'number' ? (key === 'year' ? b - a : a - b) : 0);
      el.replaceChildren(new Option('請選擇', ''), ...values.map(value => new Option(format(value), value)));
      if (key === 'semester' && fields.year.value === '115' && !values.includes(2)) {
        const missing = new Option('下學期（尚未收錄）', '2');
        missing.disabled = true;
        el.add(missing);
      }
      if (values.some(value => String(value) === previous)) el.value = previous;
      // Years are sorted newest first; default to the current one and leave older years selectable.
      else if (!placement && (values.length === 1 || (key === 'year' && values.length)) && !keepBlank) el.value = String(values[0]);
      available = el.value ? available.filter(course => String(course[prop]) === el.value) : [];
    }
    const previous = restore?.editionId ?? fields.edition.value;
    const keepBlank = preserve && userRevision !== scopeStartRevision && !previous && fields.edition.options.length > 1;
    fields.edition.replaceChildren(
      new Option('請選擇版本', ''), ...available.map(course => new Option(course.label, course.id)),
    );
    if (available.some(course => course.id === previous)) fields.edition.value = previous;
    else if (!keepBlank &&
        (available.length === 1 || (available.length === 2 && available[1].original)))
      fields.edition.value = available[0].id;
    chosen = available.find(course => course.id === fields.edition.value);
    if (restore) {
      selected = new Set(restore.lessons.map(lesson => lesson.number));
      selectedExtensions = new Set(restore.extensions);
      q('[data-kind]').value = restore.contentKind;
    } else if (!preserve || !chosen || oldEdition !== chosen.id) {
      selected.clear();
      selectedExtensions.clear();
    } else {
      const valid = new Set(safeLessons(chosen).map(l => l.number));
      selected = new Set([...selected].filter(n => valid.has(n)));
    }
    renderLessons();
  }
  function safeLessons(course) {
    if (!course) return [];
    if (!course.safe) return course.lessons.filter(lesson => lesson.characters.length)
      .sort((a, b) => a.number - b.number);
    const expected = course.expectedLessons;
    if (!Array.isArray(expected) || !expected.length || new Set(expected).size !== expected.length ||
        expected.some(number => !Number.isInteger(number) || number < 1) ||
        course.lessons.some(lesson => !expected.includes(lesson?.number))) return [];
    return course.lessons.filter(lesson =>
      course.lessons.filter(other => other.number === lesson.number).length === 1 &&
      isVerifiedLesson(lesson)).sort((a, b) => a.number - b.number);
  }
  function renderLessons() {
    const lessons=safeLessons(chosen), list=q('[data-list]'); list.replaceChildren();
    let ranges = q('[data-ranges]');
    if (!ranges && showRanges) {
      ranges = document.createElement('div');
      ranges.dataset.ranges = '';
      ranges.innerHTML = '<div class="lp-range-buttons"><button type="button" data-range="mid">期中範圍</button><button type="button" data-range="final">期末範圍</button><button type="button" data-range="all">整學期</button></div><p>各校考試範圍不同，請對照學校通知，可再增減課次。</p>';
      list.before(ranges);
      ranges.addEventListener('click', event => {
        const button = event.target.closest('[data-range]');
        if (!button) return;
        const numbers = safeLessons(chosen).map(lesson => lesson.number);
        selected = new Set(lessonRange(numbers, chosen.expectedLessons || numbers, button.dataset.range));
        list.querySelectorAll('input').forEach(box => { box.checked = selected.has(Number(box.value)); });
        selectedExtensions.clear();
        userRevision++;
        preview();
        rememberReturn();
        onRange?.();
      });
    }
    if (ranges) ranges.hidden = lessons.length < 2;
    for (const lesson of lessons) {
      const label = document.createElement('label');
      const box = document.createElement('input');
      box.type = 'checkbox';
      box.value = String(lesson.number);
      box.checked = selected.has(lesson.number);
      box.addEventListener('change', () => {
        if (box.checked) selected.add(lesson.number);
        else selected.delete(lesson.number);
        selectedExtensions.clear();
        preview();
      });
      label.append(box, document.createTextNode(`第 ${lesson.number} 課｜${lesson.title || '課名待確認'}`));
      list.append(label);
    }
    const hasSources = sources().length > 0;
    const original = Boolean(chosen?.original);
    const hasPractice = included?.some(c => c.original);
    q('[data-credit]').hidden = !chosen?.id.startsWith('included:') || original;
    q('[data-term-note]').hidden = !chosen && !included?.length;
    q('[data-origin]').textContent = chosen && !chosen.id.startsWith('included:') ? chosen.label : original ? '114 下・字樹依課名自編字詞，非出版社指定生字。'
      : fields.year.value === '114' ? (chosen ? '114 下・自備教材。' : '114 下・依課名練習。')
      : hasPractice && !fields.year.value ? '114 下主題練習與 115 上課本生字，選課即可使用。' : '內建 115 上・一至六年級。';
    q('[data-writing-title]').textContent = original ? '字樹練習字' : '習寫字';
    q('[data-recognition]').parentElement.hidden = original;
    const kind = q('[data-kind]');
    kind.querySelector('[value=writing]').textContent = original ? '主題練習字' : '習寫字';
    for (const option of ['recognition', 'both']) {
      kind.querySelector('[value=' + option + ']').hidden = original;
      if (original && kind.value === option) kind.value = 'writing';
    }
    const unavailable = q('[data-unavailable]');
    unavailable.hidden = !fields.grade.value || !fields.semester.querySelector('option:disabled');
    unavailable.textContent = '115 學年度下學期尚未收錄。' +
      (fields.year.querySelector('option[value="114"]') ? '要練習上個學年的下學期，請選 114 學年度。' : '可在教材管理匯入 114 下的自備原檔。');
    const missing = hasSources && ['publisher','year','grade','semester'].find(key => !fields[key].value);
    const pendingField = missing && {publisher:'出版社', year:'學年度', grade:'年級', semester:'學期'}[missing];
    if (!hasSources && catalogState === 'loading') status.textContent = '正在讀取教材。';
    else if (!hasSources && catalogState === 'error') status.textContent = '教材讀取未完成，請重試。';
    else if (!hasSources && ownReadError) status.textContent = ownReadError;
    else if (!hasSources) status.textContent = management ? '這個裝置尚無課本字表。' : '';
    else if (pendingField) status.textContent = '請選擇' + pendingField + '。';
    else if (!chosen) status.textContent = available.length ? '請選擇教材版本。' : '目前選擇尚無可用教材。';
    else if (!lessons.length) status.textContent = '這個版本沒有可用課次，請確認資料。';
    else if (chosen.safe && Array.isArray(chosen.expectedLessons) && lessons.length < chosen.expectedLessons.length) {
      const skipped = chosen.expectedLessons.filter(n => !lessons.some(l => l.number === n));
      status.textContent = `部分課次缺漏或尚未核對：可用 ${lessons.length} 課，暫不提供第 ${skipped.join("、")} 課。`;
    }
    else if (original) status.textContent = '可選 ' + lessons.length + ' 課。每課 5 個練習詞，課名來源見選課下方。' + missingNote(lessons, '還沒有練習詞，暫不提供。');
    else if (chosen.id.startsWith('included:')) status.textContent = [chosen.label, missingNote(lessons, '的生字來源不一致，還沒核對好，暫不提供。需要時可以自行輸入課本生字。')].filter(Boolean).join('。');
    else status.textContent = chosen.safe ? '僅顯示匯入資料中比對一致的課次。' :
      '家長自行提供的內容，未經官方核對。';
    q('[data-filters]').hidden = !hasSources;
    q('.lp-edition').hidden = available.length <= 1;
    q('[data-lessons]').hidden = !lessons.length;
    const emptyActions = q('[data-empty-actions]');
    if (emptyActions) {
      emptyActions.hidden = Boolean(lessons.length || pendingField || available.length > 1) || catalogState === 'loading';
      q('[data-empty-message]').textContent = catalogState === 'error' || ownReadError ?
        '可先使用拍照辨識或自訂生字，也可前往教材管理確認資料。' :
        hasSources ? '所選版本沒有可用的課次。可改選其他版本，或使用自備教材。' :
        '目前沒有可使用的課本課次。本站未預載出版社字表，請使用有權使用的原檔。';
    }
    q('[data-preference]').hidden = !active() || checkedLessonScope()?.mode === 'signed-in-local';

    preview();
  }
  function preview() {
    const numbers = safeLessons(chosen).map(lesson => lesson.number);
    for (const button of container.querySelectorAll('[data-range]')) {
      const range = lessonRange(numbers, chosen?.expectedLessons || numbers, button.dataset.range);
      button.setAttribute('aria-pressed', String(range.length > 0 && range.length === selected.size && range.every(number => selected.has(number))));
    }
    const lessons=safeLessons(chosen).filter(l=>selected.has(l.number));
    const chars=kind=>unique(lessons.flatMap(l=>l.characters.filter(c=>c.kind===kind).map(c=>c.character)));
    const writing = chars('writing');
    const recognition = chars('recognition');
    const context = q('[data-selection-context]');
    context.hidden = !lessons.length;
    context.textContent = lessons.length ? `${chosen.publisher} ${chosen.academicYear} 學年度 ${chosen.grade} 年級${chosen.semester === 1 ? '上' : '下'}學期：${lessons.map(l => `第 ${l.number} 課｜${l.title || '課名待確認'}`).join('、')}` : '';
    selectionRevision++;
    const valid = word => typeof word === 'string' && /^\p{Script=Han}{2,6}$/u.test(word);
    const collect = key => [...new Set(lessons.flatMap(l => Array.isArray(l[key]) ? l[key].filter(valid) : []))];
    const pedia = collect('pediaWords');
    const extensions = collect('extensions').filter(word => !pedia.includes(word));
    const garden = chosen?.original ? collect('gardenWords') : [];
    const terms = [...garden, ...pedia, ...extensions];
    selectedExtensions = new Set([...selectedExtensions].filter(term => terms.includes(term)));
    const refs = q('[data-pedia-links]');
    refs.replaceChildren();
    for (const lesson of lessons) {
      if (!/^https:\/\/pedia\.cloud\.edu\.tw\/Bookmark\/TCollection\?TextNameId=\d+$/.test(lesson.titleSource)) continue;
      const link = document.createElement('a');
      link.href = lesson.titleSource;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = '教育百科・第 ' + lesson.number + ' 課出處';
      refs.append(link, ' ');
    }
    refs.hidden = !refs.childElementCount;
    q('[data-all-words]').textContent = garden.length && garden.every(term => selectedExtensions.has(term)) ? '取消全選' : '選取全部詞語';
    for (const [selector, words] of [['[data-garden-list]', garden], ['[data-pedia-list]', pedia], ['[data-extension-list]', extensions]]) {
      const list = q(selector);
      list.replaceChildren();
      list.parentElement.hidden = !words.length;
      for (const term of words) {
        const label = document.createElement('label');
        const box = document.createElement('input');
        box.type = 'checkbox';
        box.checked = selectedExtensions.has(term);
        box.addEventListener('change', () => {
          selectionRevision++;
          if (box.checked) selectedExtensions.add(term); else selectedExtensions.delete(term);
          q('[data-kind]').value = selectedExtensions.size ? 'extension' : 'writing';
          q('[data-all-words]').textContent = selectedExtensions.size === garden.length ? '取消全選' : '選取全部詞語';
          updateAction();
        });
        label.append(box, document.createTextNode(term));
        list.append(label);
      }
    }
    q('[data-extensions]').hidden = !terms.length;
    if (chosen?.original) q('[data-extensions]').open = true;
    q('[data-kind] option[value="extension"]').hidden = !terms.length;
    if (!selectedExtensions.size && q('[data-kind]').value === 'extension') q('[data-kind]').value = 'writing';
    updateAction();
    q('[data-writing]').textContent = writing || '無';
    q('[data-recognition]').textContent = recognition || '無';
    if (lessons.length && !writing && recognition && q('[data-kind]').value === 'writing') {
      q('[data-kind]').value = 'recognition';
    }
    q('.lp-preview').hidden = !lessons.length;
    q('[data-kind-label]').hidden = !lessons.length;
    for (const button of applyButtons) {
      button.hidden = !management && !lessons.length;
      button.disabled = sending || !lessons.length;
    }
    q('[data-preference]').disabled = selected.size !== 1;
    q('[data-preference]').title = selected.size === 1 ? '' : '請只選一課再保留偏好';
    if (editMaterials) q('[data-delete]').hidden = !chosen || chosen.safe || !lessons.length;
    result.textContent = '';
  }
  q('[data-all-words]').addEventListener('click', () => {
    const boxes = [...container.querySelectorAll('[data-garden-list] input')];
    const check = boxes.some(box => !box.checked);
    for (const box of boxes) if (box.checked !== check) box.click();
  });
  const fieldOrder = Object.keys(fields);
  let appliedTerm;
  function checkTermChange() {
    if (!appliedTerm) return;
    const [year, semester] = appliedTerm;
    if ((fields.year.value && fields.year.value !== year) ||
        (fields.semester.value && fields.semester.value !== semester)) {
      appliedTerm = null;
      container.dispatchEvent(new Event('lesson-edition-change'));
    }
  }
  for (const key of fieldOrder.slice(0, -1)) {
    fields[key].addEventListener('change', () => {
      // Changing publisher keeps a year the parent already chose, when that publisher has it.
      for (const next of fieldOrder.slice(fieldOrder.indexOf(key) + 1)) if (next !== 'year') fields[next].value = '';
      build();
      checkTermChange();
    });
  }
  fields.edition.addEventListener('change', () => {
    chosen = available.find(course => course.id === fields.edition.value);
    selected.clear();
    selectedExtensions.clear();
    renderLessons();
  });
  function getSelection() {
    if (!checkedLessonScope() || scopeIdentity !== currentScopeIdentity()) return null;
    return selectionFrom(chosen, safeLessons(chosen).filter(l => selected.has(l.number)),
      q('[data-kind]').value, [...selectedExtensions]);
  }

  function selectionForLastChoice(record, numbers) {
    return includedLessonSelection(included || [], record, numbers);
  }

  function renderLastChoice() {
    if (!lastChoice) return;
    lastRecord = lastChoiceDismissed || explicitSelection || scopeIdentity !== currentScopeIdentity() ?
      null : readLastLessonChoice();
    lastChoiceScope = lastRecord ? captureToolScope() : null;
    lastChoice.hidden = !lastRecord;
    const summary = q('[data-last-summary]');
    const next = q('[data-last-next]');
    summary.textContent = '';
    next.hidden = true;
    next.textContent = '';
    if (!lastRecord) return;
    const {publisher, academicYear, grade, semester, lessons} = lastRecord;
    summary.textContent = `上次：${publisher} ${academicYear} 學年度 ${grade} 年級${semester === 1 ? '上' : '下'}・第 ${lessons.join('、')} 課`;
    q('[data-last-resume]').disabled = !catalogReader || included === null;
    const nextNumber = lessons[0] + 1;
    if (lessons.length === 1 && selectionForLastChoice(lastRecord, lessons) &&
        selectionForLastChoice(lastRecord, [nextNumber])) {
      next.textContent = `下一課（第 ${nextNumber} 課）`;
      next.hidden = false;
    }
  }

  function resumeLastChoice(next) {
    const record = readLastLessonChoice();
    if (!record || lastChoice.hidden || checkToolScope(lastChoiceScope).status !== 'valid' ||
        JSON.stringify(record) !== JSON.stringify(lastRecord)) {
      renderLastChoice();
      return;
    }
    const previous = selectionForLastChoice(record, record.lessons);
    const selection = next && previous ? selectionForLastChoice(record, [record.lessons[0] + 1]) : previous;
    if (next && q('[data-last-next]').hidden) return;
    lastChoiceDismissed = explicitSelection = true;
    restoreToken++;
    renderLastChoice();
    if (selection) {
      build({restore: selection});
      if (selection.extensions.length) q('[data-extensions]').open = true;
      q('[data-list] input:checked')?.focus({preventScroll:true});
    } else {
      build({placement: record});
      status.textContent = '上次的課次已變更，請重新選擇。';
      if (!q('[data-filters]').hidden) fields[fields.grade.value ? 'semester' : 'publisher'].focus({preventScroll:true});
    }
  }

  if (lastChoice) {
    q('[data-last-resume]').addEventListener('click', () => resumeLastChoice(false));
    q('[data-last-next]').addEventListener('click', () => resumeLastChoice(true));
    q('[data-last-dismiss]').addEventListener('click', () => {
      lastChoiceDismissed = true;
      renderLastChoice();
      if (!q('[data-filters]').hidden) fields.publisher.focus({preventScroll:true});
    });
  }

  function rememberReturn() {
    const selection = getSelection();
    // Re-read the lesson content from the catalog on return.
    const data = selection && {editionId:selection.editionId, catalogId:selection.catalogId,
      lessons:selection.lessons.map(l => l.number), contentKind:selection.contentKind,
      extensions:selection.extensions};
    writeLessonState(returnKey, data, scopeIdentity);
  }

  async function restoreReturn() {
    const data = readLessonState(returnKey);
    if (!data) return;
    const revision = userRevision, family = scopeToken;
    explicitSelection = true;
    await catalogReady;
    if (revision !== userRevision || family !== scopeToken || scopeIdentity !== checkedLessonScope()?.value) return;
    const course = sources().find(c => c.id === data.editionId && (c.sourceVersion || OWN) === data.catalogId);
    const lessons = course && Array.isArray(data.lessons) && safeLessons(course).filter(l => data.lessons.includes(l.number));
    if (lessons?.length && lessons.length === data.lessons.length && Array.isArray(data.extensions)) {
      const restored = await restoreSelection(selectionFrom(course, lessons, data.contentKind, data.extensions));
      if (restored.ok || restored.reason === 'superseded') return;
    }
    if (revision === userRevision && family === scopeToken) result.textContent = '先前選取的課次無法還原，請重新選課。';
  }

  async function restoreSelection(value, {scope = checkedLessonScope()?.value, refresh = false} = {}) {
    const token = ++restoreToken, revision = userRevision, family = scopeToken;
    explicitSelection = true;
    renderLastChoice();
    await catalogReady;
    const failure = (reason, message, missingLessons = []) => {
      if (message) result.textContent = message;
      return {ok: false, restored: false, reason, missingLessons};
    };
    if (family !== scopeToken || scope === undefined || scope !== checkedLessonScope()?.value ||
        scopeIdentity !== currentScopeIdentity()) return failure('scope_mismatch');
    if (token !== restoreToken || revision !== userRevision) return failure('superseded');
    const selection = normalizeLessonSelection(value);
    if (!selection) return failure('invalid', '選課資料不完整，請重新選課。');
    if (refresh) load();
    const matches = sources().filter(course => course.publisher === selection.publisher &&
      course.academicYear === selection.academicYear && course.grade === selection.grade && course.semester === selection.semester);
    if (!matches.length && catalogState === 'error') return failure('catalog_unavailable', '教材目錄讀取失敗，請重試讀取教材。');
    if (!matches.length) return failure('catalog_missing', '此裝置沒有這份教材，請重新選課。', selection.lessons.map(l => l.number));
    const course = matches.find(c => c.id === selection.editionId && (c.sourceVersion || OWN) === selection.catalogId);
    if (!course) return failure('edition_mismatch', '教材版本已變更，請重新確認課次。');
    const numbers = new Set(selection.lessons.map(l => l.number));
    const lessons = safeLessons(course).filter(l => numbers.has(l.number));
    const missing = selection.lessons.filter(l => !lessons.some(row => row.number === l.number && (row.title || '') === l.title));
    if (missing.length) return failure('missing_lessons', '部分課次已變更，請重新選課。', missing.map(l => l.number));
    const terms = lessons.flatMap(l => [...(course.original ? l.gardenWords || [] : []), ...(l.pediaWords || []), ...(l.extensions || [])]);
    const actual = selectionFrom(course, lessons, selection.contentKind, selection.extensions);
    if (selection.extensions.some(word => !terms.includes(word)) || actual.text !== selection.text ||
        actual.sourceType !== selection.sourceType || (course.original && ['recognition','both'].includes(selection.contentKind)))
      return failure('content_mismatch', '教材字詞或來源已變更，請重新確認內容。');
    build({restore: selection});
    if (!management) appliedTerm = [fields.year.value, fields.semester.value];
    if (selection.extensions.length) q('[data-extensions]').open = true;
    return {ok: true, restored: true};
  }

  let inFlight = null;
  const applying = () => inFlight?.token === scopeToken;
  async function applySelection(button, {confirmed = false} = {}) {
    const refused = () => ({ok: false, message: result.textContent});
    if (sending) {
      result.textContent = '正在帶入教材，如需更換教材請重新選課。';
      return refused();
    }
    if (bridgePending || window.EduFamilySync?.getState?.()?.pending) {
      result.textContent = '帳號與孩子資料正在確認，請稍候再試。';
      return refused();
    }
    familyChanged();
    if (!checkedLessonScope() || scopeIdentity !== currentScopeIdentity()) {
      if (!management) window.wtgToolStep?.('lesson_apply', 'failed');
      result.textContent = '無法確認目前的帳號或孩子，請重新登入並選擇孩子後再選課。';
      return refused();
    }
    const selection = getSelection();
    if (!selection?.text) {
      if (!management) window.wtgToolStep?.('lesson_apply', 'failed');
      result.textContent = selection?.contentKind === 'extension' ? '請先勾選要使用的詞語。' : '請確認目前孩子與所選課次的生字。';
      return refused();
    }
    const token = scopeToken, revision = selectionRevision, scope = checkedLessonScope().value;
    const selectedByUser = userRevision;
    const identity = captureToolScope();
    const gardenTerms = chosen.original ? originalTerms(safeLessons(chosen).filter(l => selected.has(l.number))) : [];
    const restorable = selection.contentKind !== 'extension' ||
      (gardenTerms.length === selectedExtensions.size && gardenTerms.every(term => selectedExtensions.has(term)));
    const current = () => token === scopeToken && scope === checkedLessonScope()?.value &&
      (revision === selectionRevision || (management && selectedByUser === userRevision &&
        JSON.stringify(selection) === JSON.stringify(getSelection())));
    for (const action of applyButtons) action.disabled = true;
    if (applyPendingMessage) result.textContent = applyPendingMessage;
    let outcome = 'failed';
    const send = async () => { try {
      if (management) {
        sending = true;
        rememberReturn();
      }
      const ok = await onApply(selection.text, {...selection, year: selection.academicYear,
        kind: selection.contentKind, original: selection.sourceType === 'original-practice',
        titles: selection.lessons.map(l => l.title), current, target: button.dataset.apply, confirmed,
        onCancel: () => { outcome = 'cancelled'; },
        localPracticeNote: checkedLessonScope()?.mode === 'signed-in-local' ? localPracticeNote : ''});
      if (ok) outcome = 'applied';
      if (token !== scopeToken) return;
      if (ok && current()) {
        appliedTerm = [fields.year.value, fields.semester.value];
        if (!management && restorable) saveLastLessonChoice(selection, identity);
        lastChoiceDismissed = true;
        renderLastChoice();
      }
      if (!ok) sending = false;
      if (management && !ok && revision !== selectionRevision) result.textContent = '選課已變更，請確認課次後再按一次。';
      if (current()) result.textContent = ok ? (selection.contentKind === 'extension' ? '已帶入所選詞語。' : '已帶入所選生字。') + (checkedLessonScope()?.mode === 'signed-in-local' ? localPracticeNote : '') : '無法帶入，請重新確認孩子與教材。';
    } catch {
      if (token !== scopeToken) return;
      sending = false;
      if (management || current()) result.textContent = '無法帶入，請再試一次。';
    } finally {
      if (!management) window.wtgToolStep?.('lesson_apply', outcome);
      if (!sending && token === scopeToken) for (const action of applyButtons) action.disabled = !selected.size;
    } };
    const run = send().then(() => {
      if (inFlight?.run === run) inFlight = null;
      return {ok: outcome === 'applied', message: result.textContent};
    });
    inFlight = {token, run};
    return run;
  }
  for (const button of applyButtons) button.addEventListener('click', () => applySelection(button));
  q('[data-json-import]')?.addEventListener('click', async () => {
    const file = q('[data-json-files]'), button = q('[data-json-import]'), token = scopeToken, identity = currentScopeIdentity();
    file.disabled = button.disabled = true;
    try {
      const {importLessonJson} = await import('/lesson-import.js');
      const imported = await importLessonJson(Array.from(file.files), transientJson, () => token === scopeToken && Boolean(checkedLessonScope()) && identity === currentScopeIdentity());
      if (token !== scopeToken) return;
      transientJson = imported.persistent ? [] : imported.courses;
      load(); preferenceLoaded = false; applyPreference();
      q('[data-json-status]').textContent = imported.persistent ? `已匯入 ${imported.imported.length} 個教材版本。` : '這個瀏覽器僅支援本頁查詢，離開後需再次匯入。';
      file.value = '';
    } catch (error) {
      if (token === scopeToken) q('[data-json-status]').textContent = error instanceof SyntaxError ? '無法讀取 JSON。請重新選擇教材檔案。' : error instanceof DOMException ? '無法儲存教材。請檢查瀏覽器的儲存空間與設定。' : error.message;
    } finally { file.disabled = button.disabled = false; }
  });
  q('[data-workbook-consent]')?.addEventListener('change', event => {
    q('[data-workbook-file]').disabled = !event.target.checked;
  });
  q('[data-workbook-file]')?.addEventListener('change', async event => {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file || !q('[data-workbook-consent]').checked) return;
    const token = scopeToken, identity = currentScopeIdentity();
    const message = q('[data-workbook-status]');
    message.textContent = '正在核對檔案…';
    try {
      const existing = localStorage.getItem(WORKBOOK);
      const { readLessonWorkbook } = await import('/lesson-workbook.js');
      const imported = await readLessonWorkbook(file);
      if (existing !== null) {
        // Only allow an in-place upgrade when every previously stored lesson is unchanged.
        const previous = JSON.parse(existing);
        const sameEdition = course => imported.find(item => courseKey(item) === courseKey(course));
        if (!Array.isArray(previous) || previous.length !== 18 ||
            new Set(previous.map(courseKey)).size !== previous.length ||
            !previous.every(course => course.academicYear === 115 && course.semester === 1 &&
              sameEdition(course)?.lessons.length === course.lessons.length &&
              new Set(course.lessons.map(l => l.number)).size === course.lessons.length &&
              course.lessons.every(lesson => sameEdition(course).lessons.some(next =>
                next.number === lesson.number && JSON.stringify(next.characters) === JSON.stringify(lesson.characters)))))
          throw new UserMessageError('已保留現有字表。請在教材管理確認現有版本。');
        if (token !== scopeToken || !window.confirm('保留原有 115 上生字，更新這個瀏覽器的共用字表並加入 114 下與延伸詞語？')) return;
      }
      if (!navigator.locks) throw new UserMessageError('此瀏覽器無法安全地跨分頁儲存。');
      await navigator.locks.request(WORKBOOK, () => {
        if (token !== scopeToken || !checkedLessonScope() || identity !== currentScopeIdentity() || !q('[data-workbook-consent]').checked)
          throw new UserMessageError('孩子或帳號已切換，請重新確認。');
        if (localStorage.getItem(WORKBOOK) !== existing)
          throw new UserMessageError('共用字表已在其他分頁變更，請重新確認。');
        localStorage.setItem(WORKBOOK, JSON.stringify(imported));
      });
      if (token !== scopeToken) return;
      load();
      preferenceLoaded = false;
      applyPreference();
      if (!management) {
        q('[data-quick-start]').open = false;
        fields.publisher.focus();
      }
      if (management || catalogState !== 'error') {
        (management ? message : q('[data-catalog-status]')).textContent = '已核對並保留這份字表，請選擇教材和課次。';
      }
    } catch (error) {
      if (token === scopeToken) message.textContent = error instanceof UserMessageError ? error.message :
        '檔案無法核對，沒有變更已保存的資料。請確認是指定版本的 Excel。';
    }
  });
  q('[data-workbook-remove]')?.addEventListener('click', async () => {
    if (!window.confirm('確定移除這個瀏覽器共用的這份字表？其他已匯入教材不受影響。')) return;
    const token = scopeToken, identity = currentScopeIdentity();
    const baseline = localStorage.getItem(WORKBOOK);
    try {
      if (!navigator.locks) throw new UserMessageError('此瀏覽器無法安全地跨分頁儲存。');
      await navigator.locks.request(WORKBOOK, () => {
        if (token !== scopeToken || !checkedLessonScope() || identity !== currentScopeIdentity()) throw new UserMessageError('孩子或帳號已切換，請重新確認。');
        if (localStorage.getItem(WORKBOOK) !== baseline) throw new UserMessageError('其他分頁已變更字表，請重新確認。');
        localStorage.removeItem(WORKBOOK);
      });
      if (token !== scopeToken) return;
      load();
      preferenceLoaded = false;
      applyPreference();
      q('[data-workbook-status]').textContent = '已移除這份共用字表。';
    } catch (error) {
      if (token === scopeToken) q('[data-workbook-status]').textContent = error instanceof UserMessageError ? error.message : '移除失敗，請再試一次。';
    }
  });
  function sameLesson(a, b) {
    return ['publisher', 'academicYear', 'grade', 'semester', 'number']
      .every(key => a[key] === b[key]);
  }

  // Re-read under a cross-tab lock; stale tabs must not overwrite newer lessons.
  async function updateOwn(mutator) {
    const scope = checkedLessonScope();
    if (!scope || scope.value !== scopeIdentity) throw new UserMessageError('請先確認目前孩子，再編輯自備教材。');
    if (scope.value !== null) {
      parent = mutator(parent);
      return;
    }
    if (!navigator.locks) throw new UserMessageError('此瀏覽器無法安全地跨分頁儲存，請使用支援的瀏覽器。');
    await navigator.locks.request(OWN, () => {
      if (checkedLessonScope()?.value !== scope.value) throw new UserMessageError('孩子已切換，請重新確認。');
      const current = readOwnLessons();
      const updated = mutator(current);
      localStorage.setItem(OWN, JSON.stringify(updated));
      parent = updated;
    });
  }

  function selectCourse(course, lesson) {
    for (const el of Object.values(fields)) el.value = '';
    build();
    for (const [key, value] of Object.entries({
      publisher: course.publisher, year: course.academicYear,
      grade: course.grade, semester: course.semester,
    })) {
      fields[key].value = String(value);
      build();
    }
    fields.edition.value = course.id;
    chosen = available.find(item => item.id === course.id);
    selected.clear();
    selectedExtensions.clear();
    if (lesson && safeLessons(chosen).some(item => item.number === lesson)) selected.add(lesson);
    renderLessons();
  }

  q('[data-save]')?.addEventListener('click', async () => {
    const item = {
      publisher: own('publisher'), academicYear: Number(own('year')),
      grade: Number(own('grade')), semester: Number(own('semester')),
      number: Number(own('lesson')), writing: unique(han(own('writing'))),
      recognition: unique(han(own('recognition'))),
    };
    if (!Number.isInteger(item.academicYear) || item.academicYear < 1 || item.academicYear > 999 ||
        !Number.isInteger(item.number) || item.number < 1 || item.number > 99 ||
        (!item.writing && !item.recognition)) {
      q('[data-own-status]').textContent = '請填寫學年度、1 至 99 的課次和至少一個國字。';
      return;
    }
    const token = scopeToken;
    const baseline = parent.find(c => sameLesson(c, item));
    try {
      await updateOwn(current => {
        if (token !== scopeToken) throw new UserMessageError('孩子已切換，請重新確認。');
        const latest = current.find(c => sameLesson(c, item));
        if (JSON.stringify(latest) !== JSON.stringify(baseline)) {
          throw new UserMessageError('其他分頁已變更這一課，請重新確認後再儲存。');
        }
        if (latest && !window.confirm('這一課已有自備資料，確定覆寫？')) {
          throw new UserMessageError('已取消覆寫。');
        }
        return [...current.filter(c => !sameLesson(c, item)), item];
      });
      if (token !== scopeToken) return;
      const id = 'own:' + JSON.stringify([item.publisher, item.academicYear, item.grade, item.semester]);
      selectCourse(sources().find(c => c.id === id), item.number);
      q('[data-manual]').open = false;
      q('[data-own="writing"]').value = '';
      q('[data-own="recognition"]').value = '';
      result.textContent = active() ? '已儲存於這一頁並選取這一課；離開此頁或切換孩子即清除。' :
        '已儲存於此瀏覽器並選取這一課。';
      q('[data-apply]').focus({ preventScroll: true });
      q('[data-apply]').scrollIntoView({ block: 'center', behavior: 'smooth' });
    } catch (error) {
      q('[data-own-status]').textContent = error instanceof UserMessageError ? error.message : '儲存失敗，請檢查瀏覽器儲存設定。';
    }
  });

  q('[data-delete]')?.addEventListener('click', async () => {
    if (!chosen || chosen.safe || !selected.size || !window.confirm('確定刪除所選自備課次？')) return;
    const token = scopeToken;
    const course = chosen;
    const numbers = new Set(selected);
    const baseline = parent.filter(item => item.publisher === course.publisher &&
      item.academicYear === course.academicYear && item.grade === course.grade &&
      item.semester === course.semester && numbers.has(item.number));
    try {
      await updateOwn(current => {
        if (token !== scopeToken) throw new UserMessageError('孩子已切換，請重新確認。');
        const now = current.filter(item => item.publisher === course.publisher &&
          item.academicYear === course.academicYear && item.grade === course.grade &&
          item.semester === course.semester && numbers.has(item.number));
        if (JSON.stringify(now) !== JSON.stringify(baseline)) {
          throw new UserMessageError('其他分頁已變更這些課次，請重新確認後再刪除。');
        }
        return current.filter(item => !(item.publisher === course.publisher &&
          item.academicYear === course.academicYear && item.grade === course.grade &&
          item.semester === course.semester && numbers.has(item.number)));
      });
      if (token !== scopeToken) return;
      build();
      result.textContent = '已刪除所選自備課次。';
    } catch (error) {
      result.textContent = error instanceof UserMessageError ? error.message : '刪除失敗，請再試一次。';
    }
  });

  q('[data-preference]').addEventListener('click', async () => {
    if (!checkedLessonScope()?.value || checkedLessonScope()?.mode === 'signed-in-local' || scopeIdentity !== currentScopeIdentity() || !chosen || selected.size !== 1) return;
    const publisher = [...publishers].find(([, value]) => value === chosen.publisher)?.[0];
    try {
      await window.EduFamilyLearning.store.saveCurriculumPreference({
        publisher, year: chosen.academicYear, grade: chosen.grade,
        semester: chosen.semester, lesson: [...selected][0],
      });
      result.textContent = '已保留孩子的單課偏好。';
    } catch {
      result.textContent = '無法保留偏好，請確認所選孩子及網路。';
    }
  });

  function applyPreference() {
    if (!active() || checkedLessonScope()?.mode === 'signed-in-local' || preferenceLoaded || explicitSelection || userRevision !== scopeStartRevision) return;
    try {
      const preference = window.EduFamilyLearning.store.curriculumPreference();
      preferenceLoaded = true;
      if (!preference) return;
      const publisher = publishers.get(preference.publisher);
      const matches = sources().filter(course => course.publisher === publisher &&
        course.academicYear === preference.year && course.grade === preference.grade &&
        course.semester === preference.semester);
      if (matches.length === 1) {
        selectCourse(matches[0], preference.lesson);
        if (preference.lesson && !selected.has(preference.lesson)) {
          status.textContent = '已保留的課次在這個版本中缺少，請自行確認。';
        }
        return;
      }
      if (editMaterials) for (const [key, value] of Object.entries({
        publisher, year: preference.year, grade: preference.grade,
        semester: preference.semester, lesson: preference.lesson ?? '',
      })) q(`[data-own="${key}"]`).value = String(value ?? '');
      status.textContent = matches.length ? '偏好有多個教材版本，請自行確認版本。' :
        `已保留 ${publisher} ${preference.year} 學年度 ${preference.grade} 年級${preference.semester === 1 ? '上' : '下'}學期${preference.lesson ? `第 ${preference.lesson} 課` : ''}，此裝置尚無對應教材。可前往教材管理自行提供生字。`;

    } catch {
      // The family store may still be loading; retry on its next notification.
    }
  }

  function familyChanged() {
    const authorization = readToolScope();
    const paused = authorization.status === 'transient';
    container.toggleAttribute('data-lesson-scope-paused', paused);
    container.inert = paused;
    if (paused && (!scopeBinding || authorization.bindingKey === scopeBinding)) {
      renderLastChoice();
      return;
    }
    const next = currentScopeIdentity();
    const bindingChanged = scopeBinding !== undefined && scopeBinding !== authorization.bindingKey;
    scopeBinding = authorization.bindingKey;
    const raw = window.EduWeek?.readScope();
    const rawChanged = !rawScope?.ok || !raw?.ok || rawScope.value !== raw.value;
    // A bridge can become verified without a change event. Adopt only the same
    // raw scope that was present at mount; never carry a selection to another child.
    if (!rawChanged && scopeIdentity === undefined && next !== undefined) {
      scopeIdentity = next;
      if (next === null) load();
    }
    if (bindingChanged || rawChanged || next !== scopeIdentity) {
      scopeIdentity = next;
      scopeToken++;
      const interrupted = sending;
      sending = false;
      explicitSelection = false;
      lastChoiceDismissed = false;
      scopeStartRevision = userRevision;
      restoreToken++;
      selected.clear();
      selectedExtensions.clear();
      preferenceLoaded = false;
      result.textContent = interrupted ? '帳號或孩子已變更，請重新選課。' : '';
      for (const el of Object.values(fields)) el.value = '';
      for (const el of container.querySelectorAll('[data-own]')) {
        if (el.tagName === 'SELECT') el.selectedIndex = 0;
        else el.value = el.dataset.own === 'year' ? '115' : '';
      }
      q('[data-kind]').value = 'writing';
      if (!management) q('[data-quick-start]').open = false;
      if (q('[data-workbook-consent]')) {
        q('[data-workbook-consent]').checked = false;
        q('[data-workbook-file]').disabled = true;
        q('[data-workbook-file]').value = '';
        q('[data-workbook-status]').textContent = '';
      }
      if (editMaterials) {
        q('[data-own-status]').textContent = '';
        q('[data-json-files]').value = '';
        q('[data-json-status]').textContent = '';
      }
      parent = [];
      transientJson = [];
      load();
    }
    rawScope = raw;
    q('[data-preference]').hidden = !active() || checkedLessonScope()?.mode === 'signed-in-local';
    applyPreference();
    renderLastChoice();
  }
  onLessonScopeCheck(familyChanged);
  window.addEventListener('storage', event => {
    if (event.key === KEY || event.key === WORKBOOK || (event.key === OWN && !active())) {
      load();
      preferenceLoaded = false;
      applyPreference();
      renderLastChoice();
    }
  });
  if (!management) {
    q('[data-empty-photo]').addEventListener('click', () => document.querySelector('[data-source="photo"]')?.click());
    q('[data-empty-custom]').addEventListener('click', () => document.querySelector('[data-source="custom"]')?.click());
    if (!document.querySelector('[data-source="photo"]')) q('[data-empty-photo]').hidden = true;
    // Photo availability is resolved asynchronously on the parent page.
    window.addEventListener('edu-photo-source-ready', () => { q('[data-empty-photo]').hidden = false; });
  }
  load();
  let catalogReady = loadCatalog();
  familyChanged();
  if (management) container.addEventListener('change', event => {
    if (event.target.matches('[data-field], [data-kind], [data-list] input, [data-extensions] input')) rememberReturn();
  });
  const ready = initialSelection ? restoreSelection(initialSelection, {scope: initialScope}) :
    management ? restoreReturn() : catalogReady;
  function clearSelection() {
    selected.clear();
    selectedExtensions.clear();
    appliedTerm = null;
    renderLessons();
  }
  function getLessonTerms() {
    if (!getSelection()) return [];
    const lessons = safeLessons(chosen).filter(l => selected.has(l.number));
    return ['gardenWords', 'pediaWords', 'extensions'].flatMap(key =>
      lessons.flatMap(lesson => Array.isArray(lesson[key]) ? lesson[key] : []));
  }
  // Characters of one selected lesson, or null when the picker no longer shows that course.
  function getLessonCharacters({publisher, grade, semester, lessonNumber}) {
    const kind = q('[data-kind]').value;
    if (kind === 'extension' || chosen?.publisher !== publisher || chosen.grade !== grade || chosen.semester !== semester) return null;
    const lesson = safeLessons(chosen).find(l => l.number === lessonNumber);
    return lesson ? selectionFrom(chosen, [lesson], kind, []).text : null;
  }
  return {restoreSelection, getSelection, getLessonCharacters, getLessonTerms, clearSelection, refreshLastChoice: renderLastChoice, ready,
    applying, applySelection: options => applying() ? inFlight.run : applySelection(applyButtons[0], options)};
}
