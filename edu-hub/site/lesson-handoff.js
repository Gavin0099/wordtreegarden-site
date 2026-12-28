import {courseKey} from '/zh-worksheet/characterLookup.js';
import {captureToolScope, checkToolScope, checkedLessonScope} from '/lesson-transfer.js';
import {saveLastLessonChoice} from '/lesson-last-choice.js';

const prefix = '#practice=';
const maxLength = 384;
const publishers = new Map([['kang-xuan', '康軒'], ['nan-yi', '南一'], ['han-lin', '翰林']]);
const kinds = new Map([['writing', '習寫字'], ['recognition', '認讀字'], ['both', '習寫字與認讀字'], ['extension', '字樹自編整組詞語']]);
const types = ['character', 'zhuyin', 'mixed'];
const grids = ['tian', 'mi', 'square'];
const papers = ['a4', 'b5'];
export const examSeed = 'family-exam-v1';
// A mixed paper adds the number of its arrangement: family-exam-v1.123
const seedPattern = /^family-exam-v1(?:\.([1-9]\d{0,3}))?$/;
export const privateLessonMessage = '自備教材無法用連結傳送，可用教材分享檔';
const invalidLink = '練習連結的格式不正確，已忽略。';
const unavailable = '此裝置的教材版本或課次已變更，請重新選課。';

// The workbook version is a 64-digit digest. Encode the whole version compactly
// so matching never relies on a truncated prefix.
function encodeEdition(id) {
  if (!/^[0-9a-f]{64}$/.test(id)) return 'v.' + id;
  const bytes = id.match(/../g).map(pair => String.fromCharCode(parseInt(pair, 16)));
  return 'h.' + btoa(bytes.join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=$/, '');
}

function decodeEdition(code) {
  if (/^v\.[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$/.test(code)) {
    const id = code.slice(2);
    return encodeEdition(id) === code ? id : null;
  }
  if (!/^h\.[a-zA-Z0-9_-]{43}$/.test(code)) return null;
  const bytes = atob(code.slice(2).replace(/-/g, '+').replace(/_/g, '/'));
  const id = Array.from(bytes, c => c.charCodeAt(0).toString(16).padStart(2, '0')).join('');
  return encodeEdition(id) === code ? id : null;
}

function parse(hash, target) {
  if (hash.length > maxLength || !/^#practice=1(?:&[a-z]+=[a-zA-Z0-9.,_-]+)+$/.test(hash)) return null;
  const entries = [...new URLSearchParams(hash.slice(1))];
  const values = Object.fromEntries(entries);
  const common = ['practice', 'tool', 'pub', 'year', 'grade', 'term', 'edition', 'lessons', 'kind'];
  const settings = target === 'exam' ? ['type', 'count', 'answers', 'seed'] : ['grid', 'paper', 'zhuyin', 'strokes'];
  if (entries.length !== common.length + settings.length ||
      ![...common, ...settings].every(key => Object.hasOwn(values, key)) ||
      values.tool !== target || !publishers.has(values.pub) || !kinds.has(values.kind) ||
      !/^[1-9]\d{0,2}$/.test(values.year) || !/^[1-6]$/.test(values.grade) ||
      !/^[12]$/.test(values.term) ||
      !/^[1-9]\d{0,2}(?:\.[1-9]\d{0,2}){0,29}$/.test(values.lessons)) return null;
  const lessons = values.lessons.split('.').map(Number);
  if (lessons.some((number, index) => index > 0 && number <= lessons[index - 1])) return null;
  const catalogId = decodeEdition(values.edition);
  if (!catalogId) return null;
  const record = {publisher:publishers.get(values.pub), academicYear:Number(values.year), grade:Number(values.grade),
    semester:Number(values.term), catalogId, lessons, contentKind:values.kind};
  record.editionId = 'included:' + courseKey({...record, sourceVersion:record.catalogId});
  if (target === 'exam') {
    if (!types.includes(values.type) || !/^[1-9]\d{0,2}$/.test(values.count) || Number(values.count) > maxExamQuestions ||
        !/^[01]$/.test(values.answers) || !seedPattern.test(values.seed)) return null;
    return {record, options:{type:values.type, count:Number(values.count), answers:values.answers === '1', draw:Number(seedPattern.exec(values.seed)[1] ?? 0)}};
  }
  if (!grids.includes(values.grid) || !papers.includes(values.paper) ||
      !/^[01]$/.test(values.zhuyin) || !/^[01]$/.test(values.strokes)) return null;
  return {record, options:{grid:values.grid, paper:values.paper, showZhuyin:values.zhuyin === '1', largeStrokes:values.strokes === '1'}};
}

export const maxExamQuestions = 300;
const questionCount = selection => selection.contentKind === 'extension' ? selection.extensions.length : [...selection.text].length;

export async function resolveIncludedLesson(record) {
  try {
    const [{includedCourses}, {includedLessonSelection}] = await Promise.all([
      import('/lesson-catalog.js'), import('/lesson-picker.js')]);
    return includedLessonSelection(includedCourses(), record);
  } catch { return null; }
}

function fragmentFor(target, lesson, options) {
  const {publisher, academicYear, grade, semester, catalogId, lessons, contentKind} = lesson;
  const pub = [...publishers].find(([, label]) => label === publisher)?.[0];
  const settings = target === 'exam'
    ? {type:options.type, count:questionCount(lesson), answers:Number(options.answers), seed:options.type === 'mixed' && options.draw ? `${examSeed}.${options.draw}` : examSeed}
    : {grid:options.grid, paper:options.paper, zhuyin:Number(options.showZhuyin), strokes:Number(options.largeStrokes)};
  const values = {practice:1, tool:target, pub, year:academicYear, grade, term:semester, edition:encodeEdition(catalogId),
    lessons:lessons.map(l => l.number).join('.'), kind:contentKind, ...settings};
  const hash = '#' + new URLSearchParams(values);
  return parse(hash, target) ? hash : null;
}

export async function addLessonShare(card, target, selection, getOptions, verify = () => true) {
  const area = document.createElement('div');
  area.className = 'lesson-handoff';
  card.append(area);
  if (selection.sourceType === 'user-imported') {
    area.textContent = privateLessonMessage;
    return;
  }
  const lesson = await resolveIncludedLesson({...selection, lessons:selection.lessons.map(l => l.number)});
  const reproducible = lesson && selection.text === lesson.text && await verify(lesson);
  if (!area.isConnected) return;
  if (!reproducible) {
    area.textContent = '這份字詞選擇只能在目前裝置使用。';
    return;
  }
  window.EduShare?.mount(area, {label:'傳到電腦', getFragment() {
    const options = getOptions();
    if (!options) return {message:'這份練習已編輯，請重新帶入課本教材後再傳送。'};
    if (options.message) return {message:options.message};
    const fragment = fragmentFor(target, lesson, options);
    return {fragment, message:'這份練習超過連結可帶入的範圍，請減少課次後重試。'};
  }});
}

// Leave ordinary in-page anchors alone. Identification, validation and cleanup
// happen before waiting for the catalog or Family initialization.
export function takeLessonHandoff(target) {
  const hash = location.hash;
  if (!hash.startsWith(prefix) && hash !== '#practice') return null;
  history.replaceState(history.state, '', location.pathname + location.search);
  return parse(hash, target) || {invalid:true};
}

export function mountLessonHandoff(target, card, incoming, ready, {hasDraft, apply}) {
  let request = 0;
  async function show(link) {
    if (!link) return;
    const id = ++request;
    card.replaceChildren();
    if (link.invalid) { card.textContent = invalidLink; return; }
    const {record, options} = link;
    card.textContent = '正在核對練習教材…';
    const selection = await resolveIncludedLesson(record);
    await ready;
    if (id !== request) return;
    if (!selection || (target === 'exam' && options.count !== questionCount(selection))) {
      card.textContent = unavailable;
      return;
    }
    // Bind the confirmation to the identity that saw it. When that identity was
    // still refreshing, bind on the first press instead.
    let token = captureToolScope();
    const current = () => id === request && checkToolScope(token).status === 'valid' && Boolean(checkedLessonScope()?.ok);
    const heading = document.createElement('strong');
    heading.textContent = '要使用這份練習嗎？';
    const summary = document.createElement('p');
    summary.textContent = `${record.publisher} ${record.academicYear} 學年度 ${record.grade} 年級${record.semester === 1 ? '上' : '下'}・第 ${record.lessons.join('、')} 課・${kinds.get(record.contentKind)}`;
    const use = document.createElement('button');
    use.type = 'button';
    use.textContent = '使用這份';
    const decline = document.createElement('button');
    decline.type = 'button';
    decline.textContent = '不用';
    decline.addEventListener('click', () => {
      window.wtgToolStep?.('lesson_apply', 'cancelled');
      request++; card.replaceChildren();
    });
    use.addEventListener('click', async event => {
      if (event.isTrusted) window.wtgToolStep?.('tool_start', 'link');
      token ??= captureToolScope();
      if (current() && hasDraft()) {
        window.wtgToolStep?.('lesson_apply', 'failed');
        card.textContent = '已保留目前草稿。請另開新分頁使用這份練習。';
        return;
      }
      use.disabled = decline.disabled = true;
      let applied = false;
      try { applied = current() && await apply(selection, options, current); } catch { /* Leave the draft untouched. */ }
      window.wtgToolStep?.('lesson_apply', applied ? 'applied' : 'failed');
      if (applied) saveLastLessonChoice(selection, token);
      if (id === request) card.textContent = applied ? '' : '未能帶入練習，請確認目前身分與草稿後重開連結。';
    });
    card.replaceChildren(heading, summary, use, ' ', decline);
  }
  window.addEventListener('hashchange', () => void show(takeLessonHandoff(target)));
  void show(incoming);
}
