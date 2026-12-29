import { mountContextExam } from '/context-exam-ui.js';
import { makeExam } from '/zh-worksheet/examData.mjs';
import { makeWord } from '/zh-worksheet/vocabularyData.mjs';
import { checkedLessonScope, captureToolScope, checkToolScope, readToolScope, toolScopeKey, scopedPayloadBinding, normalizeLessonSelection } from '/lesson-transfer.js';
import { convertSingleCharsToPhrases, PHRASE_READINGS } from '/common-words.js';
import { createPrivateSurface } from '/private-surface.js';
import { retestId, recordWrongItems, markMasteredItems, readRetestBankResult, toExamLines } from '/retest-store.js';
import { addLessonShare, examSeed, maxExamQuestions, mountLessonHandoff, privateLessonMessage, takeLessonHandoff } from '/lesson-handoff.js';
import { mixedCells, newDraw } from '/exam-mix.js';
import { drawWords, paperPages } from '/exam-paper.js';
import { lessonSourceLabel, showGenerateStep, showPreview } from '/lesson-ui.js';
import { mountLessonWords } from '/lesson-words-ui.js';
import { draftKey, earlyLessonDraft, readLessonState } from '/lesson-session.js';

function updateTeacherEntryNotice() {
  const notice = document.getElementById('teacher-entry-notice');
  if (!notice) return;
  try {
    let marked = sessionStorage.getItem('edu-family-scope-v1') !== null;
    for (let i = 0; !marked && i < localStorage.length; i++) {
      const key = localStorage.key(i);
      marked = key === 'write_practice_key' || key?.startsWith('write-practice-auth:');
    }
    notice.hidden = !marked;
  } catch (_) { notice.hidden = true; }
  // Screen readers announce hidden descriptions too, so guests must not have the reference.
  const link = notice.parentElement.querySelector('a');
  if (notice.hidden) link.removeAttribute('aria-describedby'); else link.setAttribute('aria-describedby', notice.id);
}
for (const event of ['pageshow', 'storage', 'edu-family-sync-changed']) addEventListener(event, updateTeacherEntryNotice);
updateTeacherEntryNotice();

const $ = id => document.getElementById(id);
const blocked = reason => window.wtgToolStep?.('generate_blocked', reason);
const mobileLayout = matchMedia('(max-width: 800px)');
let exam = null, part = 'child', editRevision = 0, sourceRevision = 0, photoControl = null, photoEntries = null, photoScope = null;
// Blanks chosen for the words that came from a photo, kept while the parent corrects the
// text so the corrected words can still be saved. Null once other material is loaded.
let photoBlanks = null, lessonWords = null;
// Deferred: callers change the entries right after they invalidate.
const refreshLessonWords = () => queueMicrotask(() => lessonWords?.refresh());
let handoffAnswer = false;
// The arrangement the next mixed paper gets. A shared link sets it, so both devices print the same paper.
let nextDraw = newDraw();
// The words earlier papers of this same list already asked, so the next paper starts with the others.
let asked = new Set(), askedFrom = null;
let activeSource = 'textbook';
let previousBeforeConvert = null, convertRevision = 0;
// The picker selection the word box already answers for, and the generate press waiting on a lesson.
let settledLesson = null, paperRequest = null, lessonReadingsFailed = false, homophoneImportAttempt = 0, homophoneModule = null;
const lessonKey = s => s ? JSON.stringify([s.editionId, s.catalogId, s.contentKind, s.lessons.map(l => l.number), s.extensions]) : null;
const settleLesson = () => { settledLesson = lessonKey(pickerApi?.getSelection()); };
function clearConversionUndo() { previousBeforeConvert = null; if ($('undo-convert-words')) $('undo-convert-words').hidden = true; }
const getScope = () => window.EduWeek?.readScope() ?? {ok:false, value:null};
const sameScope = (a, b) => a?.ok && b?.ok && a.value === b.value;
// For async guards: an identity that was never valid and still is not has not changed.
const unchangedScope = (a, b) => sameScope(a, b) || (!a?.ok && !b?.ok);
let sourceScope = getScope();
let editorToken = captureToolScope();
// One lifecycle controller owns showing, pausing and clearing private content (R12B Wave 6).
let surface = null;
const el = (tag, cls, value) => { const n = document.createElement(tag); if (cls) n.className = cls; if (value !== undefined) n.textContent = value; return n; };
const tryMixed = el('button', '', '改用混合題型出卷');
tryMixed.type = 'button';
tryMixed.hidden = true;
$('status').after(tryMixed);
tryMixed.addEventListener('click', () => {
  $('type').value = 'mixed';
  $('type').dispatchEvent(new Event('input', {bubbles:true}));
  $('generate').click();
  $('generate').focus();
});
function hideRetestPanel() {
  const panel = $('retest-panel');
  if (panel) { panel.hidden = true; panel.replaceChildren(); }
  retestPanelScope = null;
}
function hideRetestBank() {
  const panel = $('retest-bank-panel');
  if (panel) { panel.hidden = true; panel.replaceChildren(); }
  retestBankScope = null;
}
let activeRetestIds = [], pendingRetestFlag = false, lastLessonLabel = '';
const currentRetestScope = () => toolScopeKey();
let retestPanelScope = null, retestBankScope = null;
// Identity can expire while the page is idle: re-check before every action and drop panels that no longer match.
function retestScopeStillValid(kind) {
  if (!editorScopeValid()) return false;
  const now = currentRetestScope();
  const panelOk = !$('retest-panel') || $('retest-panel').hidden || now === retestPanelScope;
  const bankOk = !$('retest-bank-panel') || $('retest-bank-panel').hidden || (retestBankScope !== null && now === retestBankScope);
  if (!panelOk) hideRetestPanel();
  if (!bankOk) hideRetestBank();
  if ((!panelOk || !bankOk) && kind) retestStatus('使用身分已變更或過期，錯題面板已關閉，請重新確認身分後再試。');
  return kind === 'bank' ? bankOk : kind === 'panel' ? panelOk : panelOk && bankOk;
}
function invalidate() {
  refreshLessonWords();
  $('generate').disabled = activeSource === 'review' && !$('words').value.trim();
  const hadPreview = $('pages').querySelector('.sheet, .ctx-sheet, [data-edited-preview]');
  tryMixed.hidden = true;
  exam = null;
  activeRetestIds = [];
  hideRetestPanel();
  for (const id of ['child', 'answers', 'print']) $(id).disabled = true;
  const empty = el('div', 'empty', hadPreview ? '內容已更新，請重新產生考卷。' : '選擇教材或填入詞語，為孩子準備一份練習。');
  if (hadPreview) empty.dataset.editedPreview = '';
  $('pages').replaceChildren(empty);
  // The only way to get a failed picker back must survive typing.
  if (!$('status').querySelector('[data-reload-picker]')) {
    $('status').textContent = '';
    delete $('status').dataset.tone;
  }
}
for (const id of ['words', 'type', 'limit']) $(id).addEventListener('input', () => { if (id === 'words') { clearConversionUndo(); photoEntries = null; $('photo-to-worksheet').hidden = true; } editRevision++; invalidate(); });
const photoToWorksheet = el('button', '', '用這批詞語製作生字練習紙');
photoToWorksheet.id = 'photo-to-worksheet'; photoToWorksheet.type = 'button'; photoToWorksheet.hidden = true;
$('words').after(photoToWorksheet);
photoToWorksheet.addEventListener('click', () => {
  if (!editorScopeValid() || !surface?.allowPrivateRead()) return;
  const scope = checkedLessonScope();
  if (!scope || !photoEntries?.length || photoScope !== scope.value || checkToolScope(editorToken).status !== 'valid') { $('status').textContent = '使用身分已變更，未轉送'; return; }
  try {
    sessionStorage.setItem('edu-zh-worksheet-photo-transfer', JSON.stringify({photoEntries, scope:scope.value, identityKey:editorToken.identityKey, bindingKey:editorToken.bindingKey, createdAt:Date.now()}));
    location.href = '/tools/chinese-worksheet/';
  } catch (_) { $('status').textContent = '無法帶入練習紙，請檢查瀏覽器儲存設定。'; }
});
const photoToClass = el('button', '', '存到班級詞庫');
photoToClass.id = 'photo-to-class'; photoToClass.type = 'button'; photoToClass.hidden = true;
photoToWorksheet.after(photoToClass);
function classTransferAvailable() {
  try {
    const scope = getScope();
    if (!scope.ok || scope.value !== photoScope || !photoEntries?.length) return false;
    if (scope.value !== null) return window.EduFamilyLearning?.teacherScope?.() === scope.value;
    for (let i = 0; i < localStorage.length; i++) { const key = localStorage.key(i); if (key === 'write_practice_key' || key?.startsWith('write-practice-auth:')) return false; }
    const prefix = 'wordtree.teacher.guest.v1:write_practice_vocabulary_';
    const raw = localStorage.getItem(prefix + 'v2') ?? localStorage.getItem(prefix + 'v1');
    return Array.isArray(JSON.parse(raw)?.books) && JSON.parse(raw).books.length > 0;
  } catch (_) { return false; }
}
photoToClass.addEventListener('click', () => {
  // The class library is a private output: it needs a valid shared guard, not only the raw scope.
  if (!editorScopeValid() || !surface?.allowPrivateRead() || !classTransferAvailable()) { $('status').textContent = '目前家庭或班級無法確認，請重新操作。'; return; }
  try {
    const entries = photoEntries.map(({word, pronunciation, blanks}) => ({word, pronunciation, blanks}));
    sessionStorage.setItem('edu-teacher-photo-transfer', JSON.stringify({entries, scope:getScope().value, createdAt: Date.now()}));
    location.href = '/teacher/vocabulary.html?photo=1';
  } catch (_) { $('status').textContent = '無法帶入詞庫，請檢查瀏覽器儲存設定。'; }
});
const wordLines = () => $('words').value.split(/\r?\n/u).map(line => line.trim()).filter(Boolean).map(line => {
  const [word, ...pronunciation] = line.split(/\s+/u);
  return {word, pronunciation};
});
// Kept by word and reading, so moving a line keeps its blanks; a corrected reading falls back to the word.
function rememberBlanks(items) {
  const kept = new Map();
  for (const {word, pronunciation, blanks} of items) for (const key of [word, `${word} ${pronunciation.join(' ')}`]) if (!kept.has(key)) kept.set(key, [...blanks]);
  return kept;
}
const blanksOf = ({word, pronunciation}) => photoBlanks?.get(`${word} ${pronunciation.join(' ')}`) ?? photoBlanks?.get(word) ?? everyCharacter(word);
const everyCharacter = word => Array.from(word, (_, i) => i + 1);
// Load words from the saved lesson bank. Every line keeps its own blanks.
function loadBankWords(entries, message) {
  tabDraft?.reset();
  clearConversionUndo();
  appliedLesson = null;
  handoffAnswer = false;
  photoBlanks = null;
  photoEntries = entries.map(({word, pronunciation, blanks}) => ({word, pronunciation:[...pronunciation], blanks:[...blanks]}));
  photoScope = getScope().value;
  photoToWorksheet.hidden = photoEntries.length > 60;
  photoToClass.hidden = true;
  $('words').value = photoEntries.map(item => `${item.word} ${item.pronunciation.join(' ')}`).join('\n');
  editRevision++; invalidate(); tabDraft?.save(); settleLesson();
  $('status').textContent = message;
  showGenerateStep($('generate'));
  return {ok:true, message};
}
const bankReady = () => editorScopeValid() && !!surface?.allowPrivateRead() && !context.active();
const lessonWordsSave = el('div', ''), lessonWordsLibrary = el('div', '');
photoToClass.after(lessonWordsSave);
$('exam-picker').closest('details').after(lessonWordsLibrary);
const importButton = document.querySelector('.convert-actions .import-week');
const convertButton = $('convert-words');
const undoButton = $('undo-convert-words');
undoButton.addEventListener('click', () => {
  if (previousBeforeConvert === null) return;
  $('words').value = previousBeforeConvert; clearConversionUndo();
  editRevision++; invalidate(); tabDraft?.save(); $('status').textContent = '已還原轉換前的內容。';
});
convertButton.addEventListener('click', async () => {
  const original = $('words').value, lines = original.split(/\r?\n/u);
  if (!lines.some(line => /^\p{Script=Han}(?:\s|$)/u.test(line.trim()))) {
    $('status').textContent = '目前內容都已是詞語，不需要轉換。'; return;
  }
  const scope = checkedLessonScope(), revision = editRevision, source = sourceRevision;
  if (!scope?.ok) return;
  const myConvertRevision = ++convertRevision, token = captureToolScope();
  const result = convertSingleCharsToPhrases(lines, {lessonTerms:pickerApi?.getLessonTerms() ?? []});
  const characters = new Set(result.entries.filter(entry => entry.converted && !PHRASE_READINGS[entry.text])
    .flatMap(entry => Array.from(entry.text)));
  let db;
  if (characters.size) {
    try { db = await loadReadings(); } catch (_) { db = null; }
  }
  const current = () => myConvertRevision === convertRevision && revision === editRevision && source === sourceRevision && original === $('words').value &&
    checkToolScope(token).status === 'valid' && sameScope(scope, checkedLessonScope());
  if (!current()) return;
  const resolved = new Map(), ambiguous = new Set();
  for (const char of characters) {
    const raw = db?.[char]?.zhuyin;
    const readings = [...new Set((Array.isArray(raw) ? raw : [raw]).filter(v => typeof v === 'string')
      .flatMap(v => v.split('<br>')).map(v => v.trim().replace(/\u02c9$/u, '')).filter(validReading))];
    if (readings.length > 1) ambiguous.add(char);
    resolved.set(char, readings.length === 1 ? readings[0] : '');
  }
  if (db && [...resolved].some(([char, reading]) => !reading && !ambiguous.has(char))) {
    try {
      const {loadFallback, resolveReading} = await import('/phonetic-fallback.js');
      const fallback = await loadFallback();
      for (const [char, reading] of resolved) if (!reading && !ambiguous.has(char)) resolved.set(char, resolveReading(char, '', db, fallback));
    } catch (_) { /* Keep the original single-character lines when readings are incomplete. */ }
    if (!current()) return;
  }
  let convertedCount = 0, incompleteCount = 0;
  const converted = result.entries.map(entry => {
    if (!entry.converted) return entry.originalLine;
    const readings = PHRASE_READINGS[entry.text] ?? Array.from(entry.text, char => resolved.get(char));
    if (readings.length !== [...entry.text].length || !readings.every(validReading)) {
      incompleteCount++;
      return entry.originalLine;
    }
    convertedCount++;
    return [entry.text, ...readings].join(' ');
  }).join('\n');
  if (convertedCount) {
    $('words').value = converted;
    photoEntries = photoBlanks = null; photoToWorksheet.hidden = true; photoToClass.hidden = true;
    editRevision++; invalidate(); tabDraft?.save();
    previousBeforeConvert = original; undoButton.hidden = false;
  }
  const incomplete = incompleteCount ? `；${incompleteCount} 個詞語注音未確認，已保留原單字及注音` : '';
  $('status').textContent = `已將 ${convertedCount} 個單字轉成詞語（保留原有詞語 ${result.keptCount} 題；${result.unmatchedCount} 個字未配到詞語，已保留單字${incomplete}）；請核對注音後產生。`;
});
importButton.addEventListener('click', () => {
  if (!surface?.allowPrivateRead()) return;
  if ($('words').value.trim() && !window.confirm('目前已有輸入內容，帶入本週國字會取代它。確定繼續嗎？')) return;
  try {
    const recipe = window.EduWeek.readChineseForExam();
    if (!recipe) { $('status').textContent = '目前沒有已保留的國語教材，請自行輸入詞語。'; return; }
    tabDraft?.reset();
    clearConversionUndo(); editRevision++;
    appliedLesson = null;
    photoEntries = photoBlanks = null; photoToWorksheet.hidden = true; if (typeof photoToClass !== 'undefined') photoToClass.hidden = true;
    $('words').value = recipe.readings.map(item => `${item.char}${item.zhuyin ? ' ' + item.zhuyin : ''}`).join('\n');
    invalidate(); settleLesson();
    const missing = recipe.readings.filter(item => !item.zhuyin).length;
    $('status').textContent = `已將 ${recipe.readings.length} 個字各帶入一行，尚未組成詞語；可自行編輯成詞語並逐字校對注音。${missing ? `其中 ${missing} 個缺注音，請補齊後產生。` : '請核對注音後產生。'}${recipe.readings.length > maxExamQuestions ? ` 一次最多 ${maxExamQuestions} 題，請刪減。` : ''}`;
  } catch (_) { $('status').textContent = '無法讀取已保留的國語教材，原有輸入未變更。'; }
});
const validReading = value => /^(?:˙[\u3105-\u312f\u31a0-\u31bf]{1,3}|[\u3105-\u312f\u31a0-\u31bf]{1,3}[ˊˇˋ˙]?)$/.test(value);
let dataPromise;
function loadReadings() {
  if (window.MOE_DATA) return Promise.resolve(window.MOE_DATA);
  if (!dataPromise) dataPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = '/zh-worksheet/db_core.js';
    script.onload = () => window.MOE_DATA ? resolve(window.MOE_DATA) : reject(Error('注音資料格式無效'));
    script.onerror = () => reject(Error('注音資料載入失敗'));
    document.head.append(script);
  }).catch(error => { dataPromise = null; throw error; });
  return dataPromise;
}
function applyLesson(text, meta, confirmed = false) {
  const words = meta.kind === 'extension' ? text.split('\n') : null;
  const readings = Array.from(words ? words.join('') : text, char => ({char, zhuyin: ''}));
  return applyReadings(readings, words ? '所選詞語' : meta.original ? '自編練習字' : meta.kind === 'recognition' ? '認讀字' : meta.kind === 'both' ? '習寫字與認讀字' : '習寫字', checkedLessonScope(), sourceRevision, words, meta.current, confirmed, meta.onCancel);
}

async function resolveExamReadings(readings, canRead = () => true) {
  let db, failed = false;
  if (readings.some(item => !item.zhuyin)) {
    try { db = await loadReadings(); } catch (_) { failed = true; }
  }
  if (!canRead()) return null;
  const resolved = readings.map(item => {
    const raw = db?.[item.char]?.zhuyin;
    const primary = (Array.isArray(raw) ? raw : [raw]).filter(v => typeof v === 'string')
      .map(v => v.split('<br>')[0].trim().replace(/ˉ$/u, '')).find(validReading);
    return {char:item.char, zhuyin:item.zhuyin || primary || ''};
  });
  if (resolved.some(item => !item.zhuyin)) {
    try {
      const { loadFallback, resolveReading } = await import('/phonetic-fallback.js');
      const fallback = await loadFallback();
      for (const item of resolved) {
        if (!item.zhuyin) item.zhuyin = resolveReading(item.char, '', db, fallback);
      }
    } catch (_) { failed = true; }
    if (!canRead()) return null;
  }
  return {resolved, failed};
}

function formatExamWords(prompts, resolved) {
  let offset = 0;
  return prompts.map(word => {
    const start = offset;
    offset += [...word].length;
    const readings = resolved.slice(start, offset).map(entry => entry.zhuyin);
    // Do not shift later readings into an unknown character's position.
    return readings.every(Boolean) ? [word, ...readings].join(' ') : word;
  }).join('\n');
}

async function applyReadings(readings, label, expectedScope = checkedLessonScope(), expectedSource = sourceRevision,
    words = null, current = () => true, confirmed = false, onCancel) {
  if (context.active()) return false;
  const modeRevision = context.modeRevision();
  if (!expectedScope?.ok) { $('status').textContent = '無法確認目前孩子，請自行輸入詞語。'; return false; }
  if (!confirmed && $('words').value.trim() && !window.confirm('帶入教材會取代目前輸入，確定繼續嗎？')) {
    onCancel?.();
    return false;
  }
  convertRevision++; clearConversionUndo();
  const before = editRevision, original = $('words').value;
  const token = captureToolScope();
  const canApply = () => !context.active() && modeRevision === context.modeRevision() && current() &&
    before === editRevision && original === $('words').value && expectedSource === sourceRevision &&
    checkToolScope(token).status === 'valid' && sameScope(expectedScope, checkedLessonScope());
  const result = await resolveExamReadings(readings, canApply);
  if (!result || !canApply()) return false;
  const {resolved, failed} = result;
  photoEntries = photoBlanks = null; photoToWorksheet.hidden = true; if (typeof photoToClass !== 'undefined') photoToClass.hidden = true;
  clearConversionUndo();
  const prompts = words || resolved.map(entry => entry.char);
  tabDraft?.reset();
  appliedLesson = null;
  handoffAnswer = false;
  $('words').value = formatExamWords(prompts, resolved);
  editRevision++; invalidate();
  const missing = resolved.filter(item => !item.zhuyin).length;
  lessonReadingsFailed = failed && missing > 0;
  $('status').textContent = `已帶入${label}，每${words ? '詞' : '字'}一題。${failed ? '注音資料載入失敗；' : ''}${missing ? `有 ${missing} 字需補注音；` : ''}請核對內容與注音後產生。${prompts.length > maxExamQuestions ? `一次最多 ${maxExamQuestions} 題，請刪減。` : ''}`;
  return true;
}
const RETEST_IDENTITY_UNKNOWN = '目前使用身分無法確認，未能保存錯題，請重新整理或登入後再試。';
const RETEST_BANK_READ_FAILED = '無法讀取錯題本，請確認瀏覽器儲存空間及資料狀態；錯題本資料未變更。';
let retestBankReadError = false;
const RETEST_STORAGE_FAILED = '錯題未能儲存（瀏覽器儲存空間不可用或錯題本資料損壞），錯題本未變更。';
function retestStatus(message) { (context.active() ? $('ctx-status') : $('status')).textContent = message; }
function retestFailure(result) { return result.reason === 'no-locks' ? '此瀏覽器無法安全儲存錯題本，錯題本未變更。' : result.reason === 'identity' ? RETEST_IDENTITY_UNKNOWN : result.reason === 'capacity' ? '錯題本已達容量上限，請先移除不再需要的錯題。' : RETEST_STORAGE_FAILED; }
function retestEligibility(item) {
  try {
    makeWord({ id: 'retest', bookId: 'custom', lesson: 1, word: item.word, pronunciation: item.readings.join(' '), blanks: Array.from(item.word, (_, i) => i + 1), confirmed: true });
    return { ok: true, reason: '' };
  } catch (error) { return { ok: false, reason: error.message }; }
}
function runRetestExam(chosen, nextType, recorded) {
  if (!chosen.length) { blocked('empty'); return false; }
  if (chosen.length > 60) { blocked('invalid_input'); retestStatus(`一次最多 60 題，目前勾選 ${chosen.length} 題，請減少勾選後再產生。`); return false; }
  const invalid = chosen.map(item => ({ item, ...retestEligibility(item) })).filter(result => !result.ok);
  if (invalid.length) { blocked('invalid_input'); retestStatus(`無法出卷：${invalid.map(({ item, reason }) => `「${item.word}」${reason}`).join('；')}`); return false; }
  if (!nextType || nextType === 'same') nextType = context.active() ? ({ writing: 'character', zhuyin: 'zhuyin', mixed: 'mixed' }[$('ctx-mode').value]) : $('type').value;
  if (context.active()) document.querySelector('[data-exam-mode="words"]')?.click();
  if (nextType && nextType !== 'same' && ['character', 'zhuyin', 'mixed'].includes(nextType)) $('type').value = nextType;
  clearConversionUndo();
  photoEntries = photoBlanks = null; photoToWorksheet.hidden = true; photoToClass.hidden = true;
  $('words').value = toExamLines(chosen);
  appliedLesson = null;
  editRevision++;
  invalidate();
  pendingRetestFlag = true;
  activeRetestIds = chosen.map(item => retestId(item.word, item.readings));
  settleLesson();
  $('generate').click();
  if (!exam) {
    pendingRetestFlag = false; activeRetestIds = [];
    retestStatus(`錯題複習卷未產生：${$('status').textContent || '請檢查詞語與注音。'}`);
    return false;
  }
  retestStatus(`已為 ${chosen.length} 題錯題產生複習卷。`);
  return true;
}
function renderRetestPanel(items, isRetestExam = false) {
  const panel = $('retest-panel');
  if (!panel) return;
  panel.replaceChildren();
  retestPanelScope = null;
  if (!Array.isArray(items) || !items.length) { panel.hidden = true; return; }
  retestPanelScope = currentRetestScope();
  const scopeKey = retestPanelScope, token = captureToolScope();
  const stillValid = () => details.isConnected && toolScopeKey() === scopeKey && checkToolScope(token).status === 'valid';
  const versions = new Map(readRetestBankResult(scopeKey).items.map(item => [item.id, item.missVersion]));
  const details = el('details', ''); details.id = 'retest-details';
  details.open = $('answers')?.getAttribute('aria-pressed') === 'true';
  details.append(el('summary', '', `批改勾選錯題（共 ${items.length} 題，勾選後可一鍵重考）`));
  const list = el('div', 'retest-list');
  const recordedIds = new Set();
  const recordOnce = async chosen => {
    const fresh = chosen.filter(item => !recordedIds.has(retestId(item.word, item.readings)));
    const result = fresh.length ? await recordWrongItems(scopeKey, fresh, {stillValid}) : {ok:true};
    if (result.ok) fresh.forEach(item => recordedIds.add(retestId(item.word, item.readings)));
    return result;
  };
  const checks = items.map((item, idx) => {
    const label = el('label', 'retest-item');
    const box = document.createElement('input');
    box.type = 'checkbox'; box.value = String(idx);
    const eligibility = retestEligibility(item); box.disabled = !eligibility.ok;
    label.append(box, el('span', '', `${idx + 1}. ${item.word}（${item.readings.join(' ')}）${item.lessonLabel ? ` · ${item.lessonLabel}` : ''}${eligibility.ok ? '' : ` · 不符合字詞考卷規格（${eligibility.reason}）`}`));
    list.append(label);
    return { box, item };
  });
  const controls = el('div', 'retest-actions');
  const typeSelect = el('select', ''); typeSelect.id = 'retest-type'; typeSelect.setAttribute('aria-label', '複習卷題型');
  for (const [val, text] of [['same', '沿用目前題型'], ['character', '國字填空（看注音寫國字）'], ['zhuyin', '注音填空（看國字寫注音）'], ['mixed', '混合題型']]) {
    const opt = el('option', '', text); opt.value = val; typeSelect.append(opt);
  }
  const genBtn = el('button', '', '一鍵產生錯題複習卷（0 題）'); genBtn.id = 'retest-generate'; genBtn.type = 'button'; genBtn.disabled = true;
  const saveBtn = el('button', '', '只加入錯題本'); saveBtn.id = 'retest-save-only'; saveBtn.type = 'button'; saveBtn.disabled = true;
  let busy = false;
  const updateButtons = () => {
    const count = checks.filter(c => c.box.checked).length;
    genBtn.textContent = `一鍵產生錯題複習卷（${count} 題）`;
    genBtn.disabled = busy || count === 0;
    saveBtn.disabled = busy || count === 0;
  };
  checks.forEach(c => c.box.addEventListener('change', updateButtons));
  const selectedItems = () => checks.filter(c => c.box.checked).map(c => c.item);
  saveBtn.addEventListener('click', async () => {
    if (!stillValid() || !retestScopeStillValid('panel')) return;
    const chosen = selectedItems();
    if (!chosen.length) return;
    busy = true; const buttons = [...panel.querySelectorAll('button')]; buttons.forEach(b => b.disabled = true);
    let result; try { result = await recordOnce(chosen); } finally { busy = false; buttons.forEach(b => b.disabled = false); updateButtons(); }
    if (!result.ok) { retestStatus(retestFailure(result)); return; }
    const msg = `已將 ${chosen.length} 題錯題加入錯題本。`;
    retestStatus(msg);
  });
  genBtn.addEventListener('click', async () => {
    if (!stillValid() || !retestScopeStillValid('panel')) { blocked('other'); return; }
    const chosen = selectedItems();
    if (!chosen.length) { blocked('empty'); return; }
    busy = true; const buttons = [...panel.querySelectorAll('button')]; buttons.forEach(b => b.disabled = true);
    let result; try { result = await recordOnce(chosen); } finally { busy = false; buttons.forEach(b => b.disabled = false); updateButtons(); }
    if (!result.ok) { blocked('other'); retestStatus(retestFailure(result)); return; }
    if (!stillValid()) { blocked('other'); return; }
    if (!runRetestExam(chosen, typeSelect.value, true)) return;
    retestStatus(`已為 ${chosen.length} 題錯題產生複習卷，並加入錯題本。`);
  });
  controls.append(typeSelect, genBtn, saveBtn);
  if (isRetestExam) {
    const masterBtn = el('button', '', '未勾選題目已答對，標記熟練');
    masterBtn.id = 'retest-mark-mastered'; masterBtn.type = 'button';
    masterBtn.addEventListener('click', async () => {
      if (!stillValid() || !retestScopeStillValid('panel')) return;
      const masteredIds = checks.filter(c => !c.box.checked).map(c => { const id = retestId(c.item.word, c.item.readings); return {id, missVersion:versions.get(id)}; });
      if (!scopeKey) { retestStatus('目前使用身分無法確認，未能更新熟練狀態。'); return; }
      if (!masteredIds.length) { retestStatus('全部題目皆已勾選為錯題，沒有可標記熟練的題目。'); return; }
      busy = true; const buttons = [...panel.querySelectorAll('button')]; buttons.forEach(b => b.disabled = true);
      let result; try { result = await markMasteredItems(scopeKey, masteredIds, {stillValid}); } finally { busy = false; buttons.forEach(b => b.disabled = false); updateButtons(); }
      if (!result.ok) { retestStatus(retestFailure(result)); return; }
      if (result.rejected?.length) { retestStatus('另一個分頁剛記錄了新的錯誤，已保留待複習'); return; }
      retestStatus(`已將 ${masteredIds.length} 題標記為已熟練並移出待複習清單。`);
      if (activeSource === 'review') renderRetestBank();
    });
    controls.append(masterBtn);
  }
  details.append(list, controls);
  panel.append(details);
  panel.hidden = false;
}
function renderRetestBank() {
  const panel = $('retest-bank-panel');
  if (!panel) return false;
  panel.replaceChildren();
  const scopeKey = currentRetestScope();
  const token = captureToolScope();
  const stillValid = () => list.isConnected && toolScopeKey() === scopeKey && checkToolScope(token).status === 'valid';
  retestBankReadError = false;
  if (!scopeKey) { panel.hidden = true; return false; }
  const result = readRetestBankResult(scopeKey);
  const items = result.items.filter(item => !item.mastered);
  retestBankScope = null;
  if (!result.ok) { panel.hidden = true; retestBankReadError = true; retestStatus(RETEST_BANK_READ_FAILED); return false; }
  if (!items.length) { panel.hidden = true; return false; }
  retestBankScope = scopeKey;
  panel.append(el('strong', '', `跨課錯題本（${items.length} 題待複習）`));
  if (result.invalid) panel.append(el('p', 'hint', `有 ${result.invalid} 筆錯題資料無法讀取，已略過`));
  if (items.length > 60) panel.append(el('p', 'hint', '一張考卷最多 60 題，已預先勾選前 60 題。'));
  const list = el('div', 'retest-list');
  let checksSoFar = 0;
  const checks = items.map(item => {
    const row = el('div', 'retest-bank-row');
    const label = el('label', 'retest-item');
    const box = document.createElement('input'); box.type = 'checkbox';
    const eligibility = retestEligibility(item); box.disabled = !eligibility.ok; box.checked = eligibility.ok && checksSoFar++ < 60;
    const tag = item.lessonLabels?.length ? item.lessonLabels.join('、') : (item.lessonLabel || '自訂詞語');
    label.append(box, el('span', '', `${item.word}（${item.readings.join(' ')}）· ${tag} · 錯 ${item.missCount} 次${eligibility.ok ? '' : ` · 不符合字詞考卷規格（${eligibility.reason}）`}`));
    const doneBtn = el('button', '', '已熟練'); doneBtn.type = 'button'; doneBtn.dataset.retestMaster = item.id;
    doneBtn.addEventListener('click', async () => {
      if (!stillValid() || !retestScopeStillValid('bank')) return;
      bankBusy = true; const buttons = [...panel.querySelectorAll('button')], disabled = buttons.map(b => b.disabled); buttons.forEach(b => b.disabled = true);
      let result; try { result = await markMasteredItems(scopeKey, [{id:item.id, missVersion:item.missVersion}], {stillValid}); } finally { bankBusy = false; buttons.forEach((b, i) => b.disabled = disabled[i]); syncCount(); }
      if (!stillValid()) return;
      if (!result.ok) { retestStatus(retestFailure(result)); return; }
      if (result.rejected?.length) { retestStatus('另一個分頁剛記錄了新的錯誤，已保留待複習'); renderRetestBank(); return; }
      retestStatus(`已將「${item.word}」標記熟練並移出待複習清單。`);
      renderRetestBank();
    });
    row.append(label, doneBtn);
    list.append(row);
    return { box, item };
  });
  const actions = el('div', 'retest-actions');
  const genBtn = el('button', '', `用勾選錯題產生複習卷（${Math.min(items.length, 60)} 題）`);
  genBtn.id = 'retest-bank-generate'; genBtn.type = 'button';
  let bankBusy = false;
  const syncCount = () => {
    const n = checks.filter(c => c.box.checked).length;
    genBtn.textContent = `用勾選錯題產生複習卷（${n} 題）`;
    genBtn.disabled = bankBusy || n === 0;
  };
  checks.forEach(c => c.box.addEventListener('change', syncCount));
  syncCount();
  genBtn.addEventListener('click', () => {
    if (!stillValid() || !retestScopeStillValid('bank')) { blocked('other'); return; }
    const chosen = checks.filter(c => c.box.checked).map(c => c.item);
    if (!chosen.length) { blocked('empty'); return; }
    runRetestExam(chosen, 'same', false);
  });
  actions.append(genBtn);
  panel.append(list, actions);
  panel.hidden = false;
  return true;
}
window.addEventListener('storage', e => { if (e.key === 'edu-retest-bank-v1:' + toolScopeKey() && !$('retest-bank-panel')?.hidden) renderRetestBank(); });
const picker = $('exam-picker');
const summary = document.querySelector('.lesson-summary');
const incomingHandoff = takeLessonHandoff('exam');
const handoffCard = el('div', 'lesson-handoff');
handoffCard.dataset.lessonHandoff = '';
handoffCard.setAttribute('aria-live', 'polite');
summary.before(handoffCard);
const privateLessonNote = el('p', 'lesson-handoff', privateLessonMessage);
privateLessonNote.hidden = true;
summary.before(privateLessonNote);
const pickerDisclosure = picker.parentElement;
const pickerToggle = pickerDisclosure.querySelector('summary');
function finishPickerLoading() { picker.removeAttribute('aria-busy'); }
function showAppliedLesson(applied) {
  const moveFocus = applied && picker.contains(document.activeElement);
  summary.hidden = applied;
  if (applied) picker.hidden = false;
  else if (summary.childElementCount) picker.hidden = true;
  pickerToggle.hidden = !applied;
  pickerDisclosure.open = !applied;
  if (moveFocus) pickerToggle.focus({preventScroll:true});
}
const context = mountContextExam({
  loadReadings, phraseReadings:PHRASE_READINGS, invalidate, editorScopeValid, getWords:() => $('words').value,
  getLessonCharacters:story => pickerApi?.getLessonCharacters(story) ?? null,
  onGenerated:() => { showPreview($('pages').closest('.result')); window.wtgTrack?.('tool_generate', {tool: 'zh_exam', source: 'context'}); renderRetestPanel(context.retestItems(), false); }, onLessonChange:showAppliedLesson,
});
picker.addEventListener('change', () => { sourceRevision++; if (!context.active()) { convertRevision++; clearConversionUndo(); } summary.replaceChildren(); });
let appliedLesson = null, tabDraft = null;
const examDraftContent = () => ({words:$('words').value, type:$('type').value, limit:$('limit').value, photoEntries, fromPhoto:!!photoBlanks});
const examDraftSource = () => sourceButtons.find(b => b.getAttribute('aria-pressed') === 'true')?.dataset.source;
const hasExamDraftContent = () => !!$('words').value || $('type').value !== 'character' || $('limit').value !== '0';
const earlyDraft = earlyLessonDraft('exam', {
  getSource:examDraftSource, snapshot:examDraftContent, clearEditor:clearFamilyEditor,
});
function saveEditorDraft(cleared) {
  if (tabDraft) tabDraft.save(cleared);
  else earlyDraft.save(cleared);
}
$('words').addEventListener('input', () => {
  appliedLesson = null;
  handoffAnswer = false;
  privateLessonNote.hidden = activeSource !== 'custom' || !$('words').value;
  context.applyLesson(null);
  saveEditorDraft(!$('words').value);
});
for (const id of ['type', 'limit']) $(id).addEventListener('input', () => saveEditorDraft(!hasExamDraftContent()));
picker.addEventListener('lesson-edition-change', () => {
  context.applyLesson(null);
  if (context.active()) return;
  if (appliedLesson === null) return;
  if ($('words').value === appliedLesson) {
    clearConversionUndo();
    $('words').value = '';
    editRevision++;
    invalidate();
    $('status').textContent = '請重新選課帶入。';
  }
  appliedLesson = null;
});
let pickerApi = null;
const sourceButtons = [...document.querySelectorAll('.exam-sources [data-source]')];
const sourceDrafts = new Map();
function markSource(source) {
  sourceButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.source === source)));
  privateLessonNote.hidden = source !== 'custom' || !$('words').value;
  refreshLessonWords();
}
$('exam-example').addEventListener('click', () => {
  if ($('words').value.trim() && !confirm('目前已有詞語。確定換成範例？')) return;
  void selectSource(sourceButtons.find(button => button.dataset.source === 'custom'));
  $('words').value = '晴天 ㄑㄧㄥˊ ㄊㄧㄢ\n學校 ㄒㄩㄝˊ ㄒㄧㄠˋ\n白雲 ㄅㄞˊ ㄩㄣˊ';
  $('words').dispatchEvent(new Event('input', {bubbles:true}));
});

async function selectSource(button) {
  if (button.dataset.source === 'review' && readToolScope().status !== 'valid') return;
  // Clear stale content on an identity change, but keep source pickers usable: applying
  // material still re-checks the identity and fails closed there.
  editorScopeValid();
  const source = button.dataset.source, request = ++sourceRevision, scope = getScope(), before = editRevision;
  const previous = activeSource;
  if (source !== previous && ['textbook', 'custom'].includes(previous)) {
    sourceDrafts.set(previous, {words:$('words').value, ctxDraft:context.captureDraft(), summary:summary.innerHTML, appliedLesson});
  }
  activeSource = source;
  if (source !== previous && ['textbook', 'custom'].includes(source) && (previous === 'review' || (sourceDrafts.has(source) && !$('words').value))) {
    const draft = sourceDrafts.get(source) ?? {words:'', ctxDraft:null, appliedLesson:null};
    $('words').value = draft.words; appliedLesson = draft.appliedLesson;
    context.restoreDraft(draft.ctxDraft);
    editRevision++; invalidate();
  }
  if (source !== 'textbook') context.applyLesson(null);
  if (source !== 'review') hideRetestBank();
  photoControl?.destroy(); photoControl = null; $('exam-photo').hidden = source !== 'photo';
  summary.replaceChildren();
  markSource(source); picker.hidden = source !== 'textbook';
  if (source === 'textbook') pickerDisclosure.open = true;
  const status = $('status');
  if (status.querySelector('[data-use-photo-result]')) status.textContent = '';
  if (source === 'photo') {
    const photoToken = captureToolScope();
    let photoSnapshot = $('words').value, photoRevision = editRevision;
    const photoCurrent = () => request === sourceRevision && sameScope(scope, getScope()) &&
      checkToolScope(photoToken).status === 'valid';
    try {
      const {mountPhotoSource} = await import('/photo-source.js');
      const control = await mountPhotoSource($('exam-photo'), {onApply(items) {
        if (!photoCurrent()) return false;
        if (editRevision !== photoRevision || $('words').value !== photoSnapshot) {
          status.textContent = '辨識完成，但你在辨識期間修改了內容。';
          const button = el('button', '', '改用辨識結果');
          button.type = 'button'; button.dataset.usePhotoResult = '';
          button.addEventListener('click', () => applyPhoto(items));
          status.append(' ', button);
          return false;
        }
        if ($('words').value.trim() && !confirm('帶入照片內容會取代目前輸入，確定繼續嗎？')) return false;
        return applyPhoto(items);
      }});
      function applyPhoto(items) {
        if (!photoCurrent()) return false;
        tabDraft?.reset();
        clearConversionUndo();
        appliedLesson = null;
        photoBlanks = rememberBlanks(items);
        photoEntries = items.map(item => ({...item, blanks: [...item.blanks]})); photoScope = scope.value; photoToWorksheet.hidden = false; photoToClass.hidden = !classTransferAvailable();
        $('words').value = items.map(item => `${item.word} ${item.pronunciation.join(' ')}`).join('\n');
        photoSnapshot = $('words').value;
        photoRevision = ++editRevision;
        invalidate(); status.textContent = '已帶入確認的詞語、注音與挖空；僅限本機使用。'; return true;
      }
      if (request !== sourceRevision || checkToolScope(photoToken).status !== 'valid') control.destroy(); else photoControl = control;
    } catch (_) { $('status').textContent = '照片來源無法載入。'; }
    return;
  }
  if (source === 'custom') {
    if (context.active()) { $('ctx-status').textContent = '請輸入本次目標生字或詞語。'; $('ctx-targets-input').focus(); return; }
    if ($('words').value) $('status').textContent = '已保留目前草稿，可繼續編輯。';
    $('words').focus();
    return;
  }
  if (source === 'review') {
    $('words').value = ''; clearConversionUndo();
    photoEntries = []; photoBlanks = null; photoToWorksheet.hidden = true; photoToClass.hidden = true;
    editRevision++; invalidate(); context.applyTargets([]);
    const reviewEdit = editRevision, wasContext = context.active(), beforeCtxRev = context.modeRevision(), beforeCtxTargets = $('ctx-targets-input')?.value;
    const reviewToken = captureToolScope();
    const authorized = () => checkToolScope(reviewToken).status === 'valid';
    try {
      if (window.EduFamilyLearning?.ready) await window.EduFamilyLearning.ready;
      if (request !== sourceRevision || reviewEdit !== editRevision || wasContext !== context.active() || beforeCtxRev !== context.modeRevision() || beforeCtxTargets !== $('ctx-targets-input')?.value || !sameScope(scope, getScope())) return;
      if (!authorized() || !surface?.allowPrivateRead()) return;
      const hasBank = renderRetestBank();
      const recipe = window.EduWeek.readChineseReview();
      const readings = Array.isArray(recipe?.readings) ? recipe.readings : [];
      if (context.active()) {
        context.applyTargets(readings.map(item => item.word || item.char).filter(Boolean));
        $('ctx-status').textContent = readings.length ? `已帶入 ${readings.length} 個重練項目供文章情境練習！` : hasBank ? '跨課錯題本有待複習題目，可點「用勾選錯題產生複習卷」立即重考。' : retestBankReadError ? RETEST_BANK_READ_FAILED : '目前沒有勾選的國語重練項目；文章情境模式暫不自動沿用上一課生字，切回「課本教材」或「自訂生字」可恢復原本內容。';
        return;
      }
      $('words').value = ''; editRevision++; invalidate();
      if (!readings.length) {
        $('status').textContent = hasBank ? '已載入跨課錯題本，請勾選後點「用勾選錯題產生複習卷」。' : retestBankReadError ? RETEST_BANK_READ_FAILED : '目前沒有勾選的國語重練項目；切回「課本教材」或「自訂生字」可恢復原有內容。';
        return;
      }
      await applyReadings(readings, '重練項目', checkedLessonScope(), request);
    } catch (_) {
      if (request === sourceRevision && authorized()) $('status').textContent = '無法讀取重練項目，原有輸入未變更。';
    }
    return;
  }
  if (pickerApi && matchMedia('(max-width: 700px)').matches) picker.scrollIntoView({block:'start', behavior:'smooth'});
  if (!pickerApi) try {
    const {mountLessonPicker} = await import('/lesson-picker.js');
    const latest = getScope(), changed = !unchangedScope(scope, latest);
    // Clearing the previous child's content also advances sourceRevision. Open the
    // picker for the new child unless another source or load has taken over.
    if (changed && latest?.ok && activeSource === 'textbook' && !pickerApi) return selectSource(button);
    if (request !== sourceRevision) return;
    if (changed) {
      finishPickerLoading();
      return;
    }
    if (pickerApi) return pickerApi;
    pickerApi = mountLessonPicker(picker, {
      showRanges: true,
      onRange() {
        if (context.active()) return;
        for (const [id, value] of [['type', 'mixed'], ['limit', '30']]) {
          $(id).value = value;
          $(id).dispatchEvent(new Event('input', {bubbles:true}));
        }
      },
      applyPendingMessage: '正在準備教材與注音，請稍候。',
      async onApply(text, meta) {
        if (context.active()) {
          if (!meta.current() || !checkedLessonScope()?.ok) return false;
          context.applyLesson(meta, meta.kind === 'extension' ? text.split('\n') : Array.from(text));
          showGenerateStep($('ctx-generate'));
          return true;
        }
        const token = captureToolScope();
        const ok = await applyLesson(text, meta, meta.confirmed === true);
        if (ok && meta.current() && checkToolScope(token).status === 'valid') {
          settleLesson();
          context.applyLesson(meta, meta.kind === 'extension' ? text.split('\n') : Array.from(text));
          appliedLesson = $('words').value;
          tabDraft?.accepted(meta);
          if (meta.localPracticeNote) $('status').textContent += ' ' + meta.localPracticeNote;
          showGenerateStep($('generate'));
        }
        return ok;
      },
    });
    if ($('status').querySelector('[data-reload-picker]')) $('status').textContent = '';
    pickerApi.ready.then(finishPickerLoading, finishPickerLoading);
  } catch (_) {
    if (request === sourceRevision) {
      finishPickerLoading();
      picker.replaceChildren();
      picker.hidden = true;
      $('status').textContent = '教材選擇器無法載入，仍可直接輸入詞語。';
      delete $('status').dataset.tone;
      // Safari and older Chrome never retry a failed module import; only a reload does.
      const reload = el('button', '', '重新整理頁面'); reload.type = 'button'; reload.dataset.reloadPicker = '';
      reload.addEventListener('click', () => location.reload());
      $('status').append(' ', reload);
    }
  }
  return pickerApi;
}
sourceButtons.forEach(button => button.addEventListener('click', () => selectSource(button)));
import('/photo-source.js').then(({photoAvailable}) => {
  if (!photoAvailable) return;
  const button = el('button', ''); button.innerHTML = '<svg aria-hidden="true" class="source-icon" viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M3 6h3l1-2h6l1 2h3v10H3z"/><circle cx="10" cy="11" r="3"/></svg><span>拍照辨識</span>'; button.type = 'button'; button.dataset.source = 'photo';
  document.querySelector('.exam-sources').append(button); sourceButtons.push(button); window.dispatchEvent(new Event('edu-photo-source-ready'));
  button.addEventListener('click', () => selectSource(button));
}).catch(() => {});
async function receiveWorksheetTransfer(scope, isEditing, openPicker, initialSourceRevision) {
  let request = initialSourceRevision;
  let lessonOutcome;
  const mode = context.modeRevision();
  const current = () => !isEditing() && request === sourceRevision &&
    mode === context.modeRevision() && !context.active() && sameScope(scope, checkedLessonScope());
  try {
    const bridge = window.EduFamilyLearning;
    if ((bridge?.loadPending || bridge?.loadFailed) && !scope.ok) return false;
    const raw = sessionStorage.getItem('edu-zh-exam-transfer');
    sessionStorage.removeItem('edu-zh-exam-transfer');
    if (!raw || !current()) return false;
    const transfer = JSON.parse(raw);
    if (transfer.lessonSelection) lessonOutcome = 'failed';
    const binding = surface?.allowPrivateRead() ? scopedPayloadBinding() : null;
    if (binding && transfer.identityKey === binding.identityKey && transfer.bindingKey === binding.bindingKey && transfer.scope === scope.value && Number.isFinite(transfer.createdAt) && transfer.createdAt <= Date.now() && Date.now() - transfer.createdAt <= 600000 && Array.isArray(transfer.readings) && transfer.readings.every(x => x && /^\p{Script=Han}$/u.test(x.char) && typeof x.zhuyin === 'string')) {
      if (Array.isArray(transfer.photoEntries) && transfer.photoEntries.length && transfer.photoEntries.length <= 60) {
        const checked = transfer.photoEntries.map((item, i) => makeWord({id:String(i), bookId:'custom', lesson:1, word:item.word, pronunciation:item.pronunciation.join(' '), blanks:item.blanks, confirmed:true}));
        const flat = checked.flatMap(item => [...item.word].map((char, i) => ({char, zhuyin:item.pronunciation[i]})));
        if (JSON.stringify(flat) !== JSON.stringify(transfer.readings)) throw Error('照片內容不相符');
        photoBlanks = rememberBlanks(checked);
        photoEntries = checked; photoToWorksheet.hidden = false; photoToClass.hidden = !classTransferAvailable();
        clearConversionUndo();
        $('words').value = checked.map(item => `${item.word} ${item.pronunciation.join(' ')}`).join('\n');
        editRevision++; invalidate(); tabDraft.save(); $('status').textContent = '已帶入確認的詞語、注音與挖空；僅限本機使用。';
        tabDraft.save();
        return true;
      }
      const selection = normalizeLessonSelection(transfer.lessonSelection);
      let restored;
      if (selection && selection.text.replace(/\n/g, '') === transfer.readings.map(item => item.char).join('')) {
        const mounting = openPicker();
        request = sourceRevision;
        const api = await mounting;
        if (!current()) return false;
        restored = await api?.restoreSelection(selection, {scope:scope.value});
        if (!current() || ['superseded', 'scope_mismatch'].includes(restored?.reason)) return false;
      }
      if (!await applyReadings(transfer.readings, '練習紙', scope, request, null, current, false,
        () => { if (lessonOutcome) lessonOutcome = 'cancelled'; }) || !current()) return false;
      if (lessonOutcome) lessonOutcome = 'applied';
      if (restored?.restored) {
        appliedLesson = $('words').value;
        tabDraft.accepted(selection);
        picker.hidden = false;
        const targets = selection.contentKind === 'extension'
          ? selection.text.split('\n') : transfer.readings.map(item => item.char);
        context.applyLesson(selection, targets);
      } else {
        tabDraft.save();
        if (selection) $('status').textContent += ' 教材選課無法還原，請重新確認課次。';
      }
      return true;
    }
  } catch (_) { if (current()) $('status').textContent = '無法帶入練習紙，請自行輸入。'; }
  finally { if (lessonOutcome) window.wtgToolStep?.('lesson_apply', lessonOutcome); }
  return false;
}
function clearFamilyEditor({keepDrafts = false} = {}) {
  earlyDraft.reset();
  // Drafts are owned by their scope and are never restored for another one; the surface keeps them.
  if (!keepDrafts) for (const key of ['edu-lesson-draft-v1-exam', 'edu-context-exam-draft-v1']) {
    try {
      const storageKey = sourceScope.mode === 'signed-in-local' ? key + ':' + sourceScope.value : key;
      const record = JSON.parse(sessionStorage.getItem(storageKey));
      if (record && record.scope === sourceScope.value) sessionStorage.removeItem(storageKey);
    } catch (_) { /* Storage may be unavailable. */ }
  }
  tabDraft?.reset();
  context.reset();
  context.forgetScope();
  sourceDrafts.clear();
  hideRetestPanel();
  hideRetestBank();
  lastLessonLabel = '';
  clearConversionUndo();
  photoControl?.destroy();
  photoControl = null;
  $('exam-photo').hidden = true;
  photoEntries = photoBlanks = null;
  photoToWorksheet.hidden = photoToClass.hidden = true;
  lessonWords?.clear();
  appliedLesson = null;
  settledLesson = paperRequest = null;
  summary.replaceChildren();
  picker.hidden = document.querySelector('[data-source=textbook]').getAttribute('aria-pressed') !== 'true';
  sourceScope = getScope();
  sourceRevision++;
  editRevision++;
  $('words').value = '';
  privateLessonNote.hidden = true;
  handoffAnswer = false;
  $('type').selectedIndex = $('limit').selectedIndex = 0;
  asked = new Set(); askedFrom = null;
  invalidate();
  $('status').textContent = '孩子已切換，請重新選擇教材。';
}
// True only when the identity the content belongs to really changed (not when it was never valid).
function scopeTransitioned() { const c = getScope(); return !sameScope(c, sourceScope) && (c.ok || sourceScope.ok); }
function editorScopeValid() {
  return checkEditorScope();
}
function checkEditorScope() {
  // Output needs a visible surface; after an invalid identity the page only holds fresh input.
  if (!surface || !surface.allowOutput()) return false;
  if (surface.state() === 'ephemeral') return true;
  if (!editorToken) editorToken = captureToolScope();
  return !!editorToken && checkToolScope(editorToken).status === 'valid';
}
// Name the lesson only while every question still comes from it.
function examSourceLabel(questions) {
  const selection = activeSource === 'textbook' ? tabDraft?.currentSelection() : null;
  if (!selection) return '';
  const chars = new Set(selection.text);
  return questions.every(q => Array.from(q.word).some(c => chars.has(c)))
    ? lessonSourceLabel(selection, selection.lessons.map(l => l.number)) : '';
}
// The paper reads like a school test: each question is one vertical column, columns run
// from right to left, and a page holds one or more tiers of columns (paperPages).
// Zhuyin stands upright beside its character: symbols stacked, the tone mark right of the
// last symbol, the light-tone dot on top. The text itself keeps its written order.
function readingColumn(text) {
  const reading = el('span', 'reading'), stack = el('span', 'reading-stack');
  for (const mark of text) stack.append(el('span', /[ˊˇˋ]/u.test(mark) ? 'reading-tone' : mark === '˙' ? 'reading-light' : '', mark));
  reading.append(stack);
  return reading;
}
function render() {
  $('child').setAttribute('aria-pressed', String(part === 'child'));
  $('answers').setAttribute('aria-pressed', String(part === 'answers'));
  const pages = $('pages'); pages.replaceChildren();
  const layout = paperPages(exam.questions.map(q => Array.from(q.word).length));
  for (const [index, {start: offset, count, columns, tiers, cell: cellSize}] of layout.entries()) {
    const page = el('article', 'sheet');
    page.append(el('div', 'print-brand', '字樹花園 · 字樹學習園地 · wordtreegarden.com'));
    page.append(el('h2', '', part === 'child' ? '國語詞語測驗' : '國語詞語測驗・答案'));
    if (exam.source) page.append(el('p', 'sheet-source', exam.source));
    page.append(el('p', 'sheet-meta', part === 'child' ? '姓名＿＿＿＿＿＿＿＿　日期＿＿＿＿＿＿＿＿' : '家長答案　請與孩子考卷分開列印'));
    const list = el('ol', 'questions'); list.style.setProperty('--columns', columns); list.style.setProperty('--print-cell', `${cellSize}mm`); list.style.setProperty('--rows', tiers.map(size => `minmax(min-content,${size}fr)`).join(' ')); list.start = offset + 1; list.style.counterReset = `question ${offset}`;
    for (const q of exam.questions.slice(offset, offset + count)) {
      const row = el('li', 'question');
      const targets = exam.examType === 'mixed' ? q.targets : Array.from(q.word, () => exam.examType || 'character');
      const asked = new Set(targets.filter((_, index) => q.blanks.includes(index + 1)));
      row.append(el('span', 'question-type', [asked.has('character') && '寫國字', asked.has('zhuyin') && '寫注音'].filter(Boolean).join('\n')));
      const word = el('span', 'word');
      Array.from(q.word).forEach((char, index) => {
        const blank = part === 'child' && q.blanks.includes(index + 1), target = targets[index];
        const cell = el('span', blank && target === 'character' ? 'cell cell-write' : 'cell');
        cell.append(blank && target === 'zhuyin' ? el('span', 'reading reading-write', '＿＿＿') : readingColumn(q.pronunciation[index]));
        cell.append(el('span', 'character', blank && target === 'character' ? '　' : char));
        word.append(cell);
      });
      row.append(word); list.append(row);
    }
    page.append(list, el('div', 'sheet-footer', `共 ${exam.count} 題　・　第 ${index + 1} 頁，共 ${layout.length} 頁`)); const footer = el('div', 'print-brand-footer');
    const qr = document.createElement('img'); qr.src = '/assets/qr-print-e.svg'; qr.alt = '';
    footer.append(qr, el('span', '', '字樹花園 wordtreegarden.com · 免費國小國語、英文與閱讀練習單'));
    page.append(footer); pages.append(page);
  }
}
// The upstream pool keys character prompts. Here the key must follow the
// visible target: readings for character blanks, written words for zhuyin.
function assignTargets(entries, type) {
  const conflicts = [];
  for (let i = 0; i < entries.length; i++) for (let j = i + 1; j < entries.length; j++) {
    const a = entries[i], b = entries[j];
    if (a.pronunciation.join(' ') === b.pronunciation.join(' ') && a.word !== b.word) conflicts.push([i, j, 0]);
    if (a.word === b.word && a.pronunciation.join(' ') !== b.pronunciation.join(' ')) conflicts.push([i, j, 1]);
  }
  const message = pairs => {
    const involved = [...new Set(pairs.flatMap(([i, j]) => [entries[i].line, entries[j].line]))].sort((a, b) => a - b);
    return `第 ${involved.join('、')} 行的題目可能相同但答案不同；請修改詞語或注音、加入前後文，或更換題型。`;
  };
  if (type !== 'mixed') {
    const target = type === 'character' ? 0 : 1;
    const bad = conflicts.filter(c => c[2] === target);
    if (bad.length) {
      tryMixed.hidden = false;
      throw new Error(message(bad));
    }
    return entries.map(() => target);
  }
  // Each conflict forbids assigning the same target to both entries (2-SAT).
  const satisfiable = forced => {
    const size = entries.length * 2, graph = Array.from({length:size}, () => []), reverse = Array.from({length:size}, () => []);
    const edge = (a, b) => { graph[a].push(b); reverse[b].push(a); };
    for (const [i, j, t] of conflicts) { edge(i*2+t, j*2+1-t); edge(j*2+t, i*2+1-t); }
    forced.forEach((t, i) => { if (t !== null) edge(i*2+1-t, i*2+t); });
    const seen = new Set(), order = [];
    const visit = n => { if (seen.has(n)) return; seen.add(n); graph[n].forEach(visit); order.push(n); };
    for (let n = 0; n < size; n++) visit(n);
    const component = Array(size).fill(-1);
    const mark = (n, id) => { if (component[n] !== -1) return; component[n] = id; reverse[n].forEach(x => mark(x, id)); };
    order.reverse().forEach((n, id) => mark(n, id));
    return entries.every((_, i) => component[2*i] !== component[2*i+1]);
  };
  const targets = entries.map(() => null);
  if (!satisfiable(targets)) throw new Error(message(conflicts));
  for (let i = 0; i < targets.length; i++) {
    targets[i] = i % 2;
    if (!satisfiable(targets)) targets[i] = 1 - targets[i];
  }
  return targets;
}
function generatePaper(resume = null) {
  invalidate();
  let reason = 'invalid_input';
  try {
    const lines = $('words').value.split(/\r?\n/u).map((s, i) => ({text:s.trim(), line:i+1})).filter(x => x.text);
    if (!lines.length) reason = 'empty';
    if (!lines.length || lines.length > maxExamQuestions) throw new Error(lines.length ? `一次最多 ${maxExamQuestions} 題，目前有 ${lines.length} 題，請減少課次或刪減詞語。` : '請先輸入詞語，或從課本選課。');
    const words = lines.map(({text, line}, i) => {
      const [word, ...reading] = text.split(/\s+/u);
      try { return {...makeWord({ id: String(i), bookId: 'custom', lesson: 1, word, pronunciation: reading.join(' '), blanks: photoEntries?.[i]?.word === word && photoEntries[i].pronunciation.join(' ') === reading.join(' ') ? photoEntries[i].blanks : Array.from(word, (_, j) => j + 1), confirmed: true }), line}; }
      catch (error) {
        if (error.message.startsWith('每個國字')) reason = 'needs_reading';
        throw new Error(`第 ${line} 行：${error.message}`);
      }
    });
    const seen = new Set();
    const all = words.filter(w => { const key = JSON.stringify([w.word, w.pronunciation]); if (seen.has(key)) return false; seen.add(key); return true; });
    const type = $('type').value, draw = nextDraw;
    // A retest asks exactly the words the parent ticked.
    const limit = pendingRetestFlag ? 0 : Number($('limit').value), source = $('words').value;
    const drawn = resume?.drawn ?? drawWords(all, limit, type, askedFrom === source ? asked : new Set());
    let unique = drawn.words, replaced = [];
    // Whole words take turns in links made earlier, and when single characters cannot keep words with the same sound apart.
    let cells = type === 'mixed' && draw ? mixedCells(unique, draw) : null;
    let assigned;
    try { assigned = cells ?? assignTargets(unique, type).map((target, i) => Array.from(unique[i].word, () => target)); }
    catch (error) {
      const candidates = unique.filter((a, i) => Array.from(a.word).length === 1 && unique.some((b, j) => i !== j && a.word !== b.word && a.pronunciation.join(' ') === b.pronunciation.join(' ')));
      if (!candidates.length || pendingRetestFlag || type === 'zhuyin') throw error;
      if (!resume) {
        const revision = editRevision, request = paperRequest = {revision}, sourceVersion = sourceRevision, scope = getScope(), token = captureToolScope(), mode = context.modeRevision();
        const waiting = '正在把同音的字改成詞語…';
        $('status').textContent = waiting;
        void (async () => {
          let module = null;
          try {
            module = await Promise.race([
              // Browsers remember a failed import, so every new try needs its own address.
              homophoneModule ?? import('/homophone-phrases.js?attempt=' + (++homophoneImportAttempt)),
              new Promise(resolve => setTimeout(() => resolve(null), 15000)),
            ]);
          } catch (_) { /* Show the original conflict. */ }
          homophoneModule = module ?? homophoneModule;
          if (paperRequest !== request) return;
          paperRequest = null;
          if (revision !== editRevision || sourceVersion !== sourceRevision || source !== $('words').value || type !== $('type').value || limit !== Number($('limit').value) || mode !== context.modeRevision() || !unchangedScope(scope, getScope()) || checkToolScope(token).status !== 'valid' || !editorScopeValid()) {
            if ($('status').textContent === waiting) $('status').textContent = '';
            return;
          }
          generatePaper({drawn, module});
        })();
        return;
      }
      if (!resume.module) throw error;
      const result = resume.module.replaceHomophoneSingles(unique, {words:all.map(entry => entry.word)});
      unique = result.entries; replaced = result.replaced;
      cells = type === 'mixed' && draw ? mixedCells(unique, draw) : null;
      assigned = cells ?? assignTargets(unique, type).map((target, i) => Array.from(unique[i].word, () => target));
    }
    const targets = assigned;
    reason = 'other';
    const questions = unique.map((word, i) => {
      const item = makeExam({ id: 'custom', createdAt: '', book: { id: 'custom' }, words: [word], from: 1, to: 1, count: 1, seed: examSeed, blankMode: 'all' }).questions[0];
      if (photoEntries || word !== drawn.words[i]) item.blanks = word.blanks;
      if (type === 'mixed') item.targets = targets[i].map(t => t === 0 ? 'character' : 'zhuyin');
      return item;
    });
    exam = { questions, count: questions.length, examType: type, draw, sampled: unique.length < all.length, source: examSourceLabel(questions) };
    nextDraw = newDraw();
    if (!pendingRetestFlag) { asked = drawn.asked; askedFrom = source; }
    part = handoffAnswer ? 'answers' : 'child'; render();
    for (const id of ['child', 'answers', 'print']) $(id).disabled = false;
    const isRetest = pendingRetestFlag; pendingRetestFlag = false;
    const lessonTag = summary.textContent.trim().slice(0, 32) || lastLessonLabel || '自訂詞語';
    renderRetestPanel(exam.questions.map(q => ({ word: q.word, readings: [...q.pronunciation], lessonLabel: lessonTag })), isRetest);
    $('status').dataset.tone = 'success';
    window.wtgTrack?.('tool_generate', {tool: 'zh_exam', source: isRetest ? 'review' : activeSource});
    const merged = words.length !== all.length ? `已合併 ${words.length - all.length} 筆相同詞語與注音。` : '';
    $('status').textContent = exam.sampled
      ? `已從 ${all.length} 個詞語隨機抽出 ${exam.count} 題。${merged}${exam.count < limit ? '其餘詞語和這些題目太像，這次先不出。' : ''}再按一次「產生考卷」會換一批，還沒考過的先出。請核對注音後列印。`
      : `已產生 ${exam.count} 題。${merged}${type === 'mixed' && exam.count > 1 ? '再按一次「產生考卷」會換一種排法。' : ''}請核對注音後列印。`;
    if (replaced.length) $('status').textContent += `「${replaced.join('、')}」讀音相同，已改成詞語讓孩子分辨。`;
    if (!isRetest) showPreview($('pages').closest('.result'));
  } catch (error) { blocked(reason); $('status').dataset.tone = 'error'; $('status').textContent = error.message; }
}
// A ticked lesson the word box does not answer for yet.
function lessonToApply() {
  if (context.active() || activeSource !== 'textbook') return null;
  const selection = pickerApi?.getSelection(), box = $('words').value;
  if (!selection) return null;
  if (!box.trim()) return selection;
  if (!selection.text) return null;
  const key = lessonKey(selection);
  if (key !== settledLesson && key !== lessonKey(tabDraft?.currentSelection())) return selection;
  return lessonReadingsFailed && box === appliedLesson ? selection : null;
}
async function generateFromLesson() {
  const box = $('words').value;
  // A run already in flight was started by the parent, who has answered for it.
  if (!pickerApi.applying() && box.trim() && box !== appliedLesson) {
    const selection = pickerApi.getSelection();
    const label = lessonSourceLabel(selection, selection.lessons.map(l => l.number));
    if (!window.confirm(`目前的詞語內容不是從「${label}」帶入的。\n\n按「確定」：用這一課取代目前內容，再產生考卷。\n按「取消」：保留目前內容，直接用它產生考卷。`)) {
      if (!editorScopeValid()) { blocked('other'); return; }
      settleLesson(); generatePaper(); return;
    }
  }
  const request = paperRequest = {}, mode = context.modeRevision(), waiting = '正在帶入所選課次，完成後會產生考卷。';
  const fail = (reason, message) => { blocked(reason); $('status').dataset.tone = 'error'; $('status').textContent = message; };
  invalidate();
  $('status').textContent = waiting;
  let result;
  try { result = await pickerApi.applySelection({confirmed:true}); } catch (_) { result = null; }
  // Cleared for another child or account: keep the message that says so.
  if (request !== paperRequest) { blocked('other'); return; }
  paperRequest = null;
  if (!editorScopeValid() || !result?.ok || $('words').value !== appliedLesson || activeSource !== 'textbook' || mode !== context.modeRevision()) {
    const shown = $('status').textContent;
    if (shown && shown !== waiting) blocked('other');
    else fail('other', ($('words').value === box && !result?.ok && result?.message) || '內容或課次已變更，請再按一次「產生考卷」。');
    return;
  }
  if (lessonReadingsFailed) return fail('load_failed', '注音資料載入失敗，考卷還沒產生。請確認網路後，再按一次「產生考卷」；還是不行時，請重新整理頁面。');
  generatePaper();
}
$('generate').addEventListener('click', () => {
  if (!editorScopeValid()) { blocked('other'); return; }
  // An edit made while the homophone words load outdates that paper, so this click starts a new one.
  if (paperRequest?.revision !== undefined && paperRequest.revision !== editRevision) paperRequest = null;
  // A retest paper replaces whatever is loading, and its caller reads `exam` right after the click.
  if (pendingRetestFlag) paperRequest = null;
  else if (paperRequest) return;
  else if ((activeSource === 'textbook' && pickerApi?.applying()) || lessonToApply()) { void generateFromLesson(); return; }
  generatePaper();
});
for (const id of ['child', 'answers']) $(id).addEventListener('click', () => {
  if (!editorScopeValid()) return;
  const details = $('retest-details');
  if (details) details.open = id === 'answers';
  if (context.active()) { context.render(id); return; }
  part = id; render();
  handoffAnswer = false;
});
function allowPrint() {
  return editorScopeValid() && (context.active() ? context.canPrint() : !!exam);
}
$('print').addEventListener('click', () => { if (allowPrint()) { window.wtgTrack?.('print_request', {tool: 'zh_exam', method: 'print_dialog'}); surface.print(() => window.print()); } });
for (const id of ['ctx-generate', 'ctx-confirm-partial']) $(id).addEventListener('click', e => {
  if (!editorScopeValid()) { blocked('other'); e.stopImmediatePropagation(); }
}, true);

surface = createPrivateSurface({name:'exam', clear(reason) {
  editorToken = null;
  clearFamilyEditor({keepDrafts:true});
  const message = reason === 'invalid' ? '使用身分已變更或過期，內容已清除，請重新確認身分' : '使用身分已切換，已清除上一位使用者的內容。';
  $('status').textContent = message;
  if ($('ctx-status')) $('ctx-status').textContent = message;
}, onState: () => pickerApi?.refreshLastChoice()});
for (const node of [document.querySelector('.lesson-summary'), $('exam-picker'), $('retest-bank-panel'), $('word-exam-panel'),
  $('context-exam-panel'), $('retest-panel'), $('pages'), lessonWordsLibrary]) if (node) surface.root(node);
surface.check();
lessonWords = mountLessonWords({
  saveHost:lessonWordsSave, libraryHost:lessonWordsLibrary,
  fromPhoto:() => !!photoBlanks,
  getEntries:() => !context.active() && $('words').value.trim() && (!photoEntries || photoScope === getScope().value)
    ? wordLines().map((entry, i) => {
        const own = photoEntries?.[i];
        const intact = own?.word === entry.word && own.pronunciation.join(' ') === entry.pronunciation.join(' ');
        return {...entry, blanks:intact ? own.blanks : blanksOf(entry)};
      }) : null,
  getPickerSelection:() => pickerApi?.getSelection() ?? null,
  libraryVisible:() => activeSource !== 'review' && !context.active(),
  useWords(words) {
    if (!bankReady()) return {ok:false, message:'使用身分已變更，請重新選擇。'};
    if ($('words').value.trim() && !confirm('只用詞庫的詞語會取代目前輸入，確定繼續嗎？')) return {ok:false, message:''};
    return loadBankWords(words, `已帶入詞庫的 ${words.length} 個詞語，請產生考卷。`);
  },
  mergeWords(words) {
    if (!bankReady()) return {ok:false, message:'使用身分已變更，請重新選擇。'};
    const current = wordLines(), blanks = photoEntries;
    const incomplete = current.filter(entry => entry.pronunciation.length !== Array.from(entry.word).length);
    if (incomplete.length) return {ok:false, message:`目前內容有 ${incomplete.length} 行還缺注音，補齊後再加入。`};
    const key = entry => JSON.stringify([entry.word, entry.pronunciation]);
    const kept = current.map((entry, i) => ({...entry, blanks:blanks?.[i] && key(blanks[i]) === key(entry) ? blanks[i].blanks : blanksOf(entry)}));
    const seen = new Set(kept.map(key)), added = words.filter(entry => !seen.has(key(entry)));
    if (!added.length) return {ok:false, message:'這些詞語都已經在目前內容裡。'};
    if (kept.length + added.length > maxExamQuestions) return {ok:false, message:`一次最多 ${maxExamQuestions} 題，請先減少詞語。`};
    return loadBankWords([...kept, ...added], `已保留原有 ${kept.length} 個，加入詞庫的 ${added.length} 個詞語，請產生考卷。`);
  },
});
for (const button of document.querySelectorAll('[data-exam-mode]')) button.addEventListener('click', () => refreshLessonWords());
picker.addEventListener('change', () => refreshLessonWords());
// The initial source may read private data, so it is selected once the surface exists.
const initialSource = new URLSearchParams(location.search).get('source') || 'textbook';
const initialPicker = initialSource === 'textbook' ? selectSource(sourceButtons.find(button => button.dataset.source === 'textbook')) : null;
if (initialSource === 'review') void selectSource(sourceButtons.find(button => button.dataset.source === 'review'));
else if (!initialPicker) markSource('custom');

const initializeDraft = (async () => {
  const initial = sourceRevision;
  let editing = false, editorEdited = false;
  const noteInput = event => {
    if (event.target === $('words') || event.target === $('type')) editorEdited = true;
    if (event.isTrusted || editorEdited) editing = true;
  };
  const form = document.querySelector('.editor');
  form.addEventListener('input', noteInput, true);
  try {
    const [{consumeLessonForTool}, {receiveLesson, lessonDraft, reportInterruptedLesson}] = await Promise.all([
      import('/lesson-transfer.js'), import('/lesson-receiver.js')]);
    const transfer = await consumeLessonForTool('exam', {defer:true});
    const interrupted = () => reportInterruptedLesson(transfer, $('status'));
    await window.EduFamilyLearning?.ready;
    surface.check();
    // A source tapped before this point must still get its draft and lesson summary.
    if (scopeTransitioned() && !editorScopeValid()) return interrupted();
    const initialScope = checkedLessonScope() ?? {ok:false};
    const openSource = source => selectSource(sourceButtons.find(b => b.dataset.source === source));
    const openPicker = () => openSource('textbook');
    tabDraft = lessonDraft('exam', {picker, card:summary, status:$('status'), editor:$('words'), openPicker, transferReason:transfer.reason,
      onSummary: (selection, intact) => addLessonShare(summary, 'exam', selection, () =>
        !intact() || context.active() ? null
          : exam?.sampled || $('limit').value !== '0' ? {message:'隨機抽出的題目只能在這台裝置使用。要傳到電腦，請把「這次出幾題」改成「全部詞語」，再產生考卷。'}
          : {type:$('type').value, answers:exam ? part === 'answers' : handoffAnswer, draw:exam?.draw ?? nextDraw},
        async lesson => {
          const prompts = lesson.contentKind === 'extension' ? lesson.extensions : [...lesson.text];
          const {resolved} = await resolveExamReadings(Array.from(prompts.join(''), char => ({char, zhuyin:''})));
          return resolved.every(item => item.zhuyin) && formatExamWords(prompts, resolved) === $('words').value;
        }),
      getSource:examDraftSource, hasContent:hasExamDraftContent,
      setCustom:() => openSource('custom'), clearPicker:() => pickerApi?.clearSelection(),
      clearFamilyEditor, sourceRevision:() => sourceRevision, editRevision:() => editRevision,
      snapshot:examDraftContent,
      legacyEdited:(content, baseline) => content.words !== baseline || content.type !== 'character',
      load(content, baseline) {
        if (content === null) content = {words:'', type:'character', photoEntries:null};
        if (typeof content.words !== 'string' || !['mixed','character','zhuyin'].includes(content.type)) return false;
        clearConversionUndo(); $('words').value = content.words;
        privateLessonNote.hidden = activeSource !== 'custom' || !content.words;
        appliedLesson = baseline === content.words ? baseline : null;
        $('type').value = content.type;
        // Drafts from before this choice existed ask every word.
        $('limit').value = [...$('limit').options].some(o => o.value === content.limit) ? content.limit : '0';
        photoEntries = content.photoEntries;
        photoBlanks = content.fromPhoto && photoEntries ? rememberBlanks(photoEntries) : null;
        photoScope = getScope().value;
        photoToWorksheet.hidden = !photoEntries?.length;
        photoToClass.hidden = !classTransferAvailable();
        editRevision++; invalidate();
        return true;
      }});
    const editedEarly = earlyDraft.edited;
    earlyDraft.finish(tabDraft);
    const worksheetApplied = initial === sourceRevision && await receiveWorksheetTransfer(initialScope, () => editing || editedEarly, openPicker, initial);
    const afterTransfer = checkedLessonScope() ?? {ok:false};
    if ((initialScope.ok || afterTransfer.ok) && !sameScope(initialScope, afterTransfer)) return interrupted();
    if (scopeTransitioned() && !editorScopeValid()) return interrupted();
    if (initial !== sourceRevision || (transfer.reason === 'empty' && (editing || editedEarly || worksheetApplied))) {
      tabDraft.finishInitialization();
      return interrupted();
    }
    if (incomingHandoff && transfer.reason === 'empty' && !editing) await tabDraft.restore(readLessonState(draftKey('exam')));
    else await receiveLesson(transfer, {card:summary, openPicker, draft:tabDraft, restoreDraft:!editing && !editedEarly,
      editorEdited:() => editedEarly || editorEdited,
      status:$('status'), editor:$('words'), sourceRevision:() => sourceRevision,
      async apply(material, current) {
        const ok = await applyLesson(material.text, {...material, current}, true);
        if (ok && current()) { appliedLesson = $('words').value; context.applyLesson(material, material.contentKind === 'extension' ? material.text.split('\n') : Array.from(material.text)); }
        return ok;
      }});
    tabDraft.finishInitialization();
  } catch { $('status').textContent = '無法讀取傳入教材，請重新選課。'; }
  finally { form.removeEventListener('input', noteInput, true); }
})();

mountLessonHandoff('exam', handoffCard, incomingHandoff, initializeDraft, {
  hasDraft: () => !tabDraft || context.active() || Boolean($('words').value || readLessonState(draftKey('exam')) ||
    [...sourceDrafts.values()].some(draft => draft.words)),
  async apply(selection, options, current) {
    const edits = editRevision, mode = context.modeRevision();
    const mounting = selectSource(sourceButtons.find(b => b.dataset.source === 'textbook'));
    const source = sourceRevision;
    const api = await mounting;
    const unchanged = () => current() && !context.active() && mode === context.modeRevision() &&
      source === sourceRevision && edits === editRevision && !$('words').value;
    if (!api || !unchanged()) return false;
    const result = await api.restoreSelection(selection);
    if (!result.ok || !unchanged()) return false;
    if (!await applyLesson(selection.text, {...selection, kind:selection.contentKind, current:unchanged}, true) || !current()) return false;
    $('type').value = options.type;
    $('limit').value = '0';
    handoffAnswer = options.answers;
    nextDraw = options.type === 'mixed' ? options.draw : newDraw();
    appliedLesson = $('words').value;
    tabDraft.accepted(selection);
    return true;
  },
});
