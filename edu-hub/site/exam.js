import { makeExam } from '/zh-worksheet/examData.mjs';
import { makeWord } from '/zh-worksheet/vocabularyData.mjs';

const $ = id => document.getElementById(id);
let exam = null, part = 'child';
const el = (tag, cls, value) => { const n = document.createElement(tag); if (cls) n.className = cls; if (value !== undefined) n.textContent = value; return n; };
function invalidate() {
  exam = null;
  for (const id of ['child', 'answers', 'print']) $(id).disabled = true;
  $('pages').replaceChildren(el('div', 'empty', '內容已修改，請重新產生考卷。'));
  $('status').textContent = '';
}
for (const id of ['words', 'type']) $(id).addEventListener('input', invalidate);
const importButton = el('button', 'import-week', '帶入本週國字（每字一題）');
importButton.type = 'button';
$('words').before(importButton);
importButton.addEventListener('click', () => {
  if ($('words').value.trim() && !window.confirm('目前已有輸入內容，帶入本週國字會取代它。確定繼續嗎？')) return;
  try {
    const recipe = window.EduWeek.readChineseForExam();
    if (!recipe) { $('status').textContent = '目前沒有已保留的國語教材，請自行輸入詞語。'; return; }
    $('words').value = recipe.readings.map(item => `${item.char}${item.zhuyin ? ' ' + item.zhuyin : ''}`).join('\n');
    invalidate();
    const missing = recipe.readings.filter(item => !item.zhuyin).length;
    $('status').textContent = `已將 ${recipe.readings.length} 個字各帶入一行，尚未組成詞語；可自行編輯成詞語並逐字校對注音。${missing ? `其中 ${missing} 個缺注音，請補齊後產生。` : '請核對注音後產生。'}${recipe.readings.length > 60 ? ' 一次最多 60 題，請刪減。' : ''}`;
  } catch (_) { $('status').textContent = '無法讀取已保留的國語教材，原有輸入未變更。'; }
});
function render() {
  $('child').setAttribute('aria-pressed', String(part === 'child'));
  $('answers').setAttribute('aria-pressed', String(part === 'answers'));
  const pages = $('pages'); pages.replaceChildren();
  const perPage = 8;
  for (let offset = 0; offset < exam.questions.length; offset += perPage) {
    const page = el('article', 'sheet');
    page.append(el('div', 'print-brand', '字樹花園 · 字樹學習園地 · wordtreegarden.com'));
    page.append(el('h2', '', part === 'child' ? '國語詞語測驗' : '國語詞語測驗・答案'));
    page.append(el('p', 'sheet-meta', part === 'child' ? '姓名＿＿＿＿＿＿＿＿　日期＿＿＿＿＿＿＿＿' : '家長答案　請與孩子考卷分開列印'));
    const list = el('ol', 'questions'); list.start = offset + 1;
    for (const q of exam.questions.slice(offset, offset + perPage)) {
      const row = el('li', 'question');
      const target = exam.examType === 'mixed' ? q.target : (exam.examType || 'character');
      const label = el('span', 'question-type', target === 'character' ? '寫國字' : '寫注音'); row.append(label);
      const word = el('span', 'word');
      Array.from(q.word).forEach((char, index) => {
        const blank = part === 'child' && q.blanks.includes(index + 1);
        const cell = el('span', 'cell');
        cell.append(el('span', 'reading', blank && target === 'zhuyin' ? '＿＿＿' : q.pronunciation[index]));
        cell.append(el('span', 'character', blank && target === 'character' ? '　' : char));
        word.append(cell);
      });
      row.append(word); list.append(row);
    }
    page.append(list, el('div', 'sheet-footer', `共 ${exam.count} 題　・　第 ${offset / perPage + 1} 頁，共 ${Math.ceil(exam.count / perPage)} 頁`)); pages.append(page);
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
    if (bad.length) throw new Error(message(bad));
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
$('generate').addEventListener('click', () => {
  invalidate();
  try {
    const lines = $('words').value.split(/\r?\n/u).map((s, i) => ({text:s.trim(), line:i+1})).filter(x => x.text);
    if (!lines.length || lines.length > 60) throw new Error('請輸入 1 至 60 個詞語。');
    const words = lines.map(({text, line}, i) => {
      const [word, ...reading] = text.split(/\s+/u);
      try { return {...makeWord({ id: String(i), bookId: 'custom', lesson: 1, word, pronunciation: reading.join(' '), blanks: Array.from(word, (_, j) => j + 1), confirmed: true }), line}; }
      catch (error) { throw new Error(`第 ${line} 行：${error.message}`); }
    });
    const seen = new Set();
    const unique = words.filter(w => { const key = JSON.stringify([w.word, w.pronunciation]); if (seen.has(key)) return false; seen.add(key); return true; });
    const type = $('type').value, targets = assignTargets(unique, type);
    const questions = unique.map((word, i) => {
      const item = makeExam({ id: 'custom', createdAt: '', book: { id: 'custom' }, words: [word], from: 1, to: 1, count: 1, seed: 'family-exam-v1', blankMode: 'all' }).questions[0];
      if (type === 'mixed') item.target = targets[i] === 0 ? 'character' : 'zhuyin';
      return item;
    });
    exam = { questions, count: questions.length, examType: type };
    part = 'child'; render();
    for (const id of ['child', 'answers', 'print']) $(id).disabled = false;
    $('status').textContent = `已產生 ${exam.count} 題。${words.length !== unique.length ? `已合併 ${words.length - unique.length} 筆相同詞語與注音。` : ''}請核對注音後列印。`;
  } catch (error) { $('status').textContent = error.message; }
});
for (const id of ['child', 'answers']) $(id).addEventListener('click', () => { part = id; render(); });
$('print').addEventListener('click', () => { if (exam) window.print(); });
