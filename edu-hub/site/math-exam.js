import {drillChoices, generateMathDrill} from './math-drill.js';
import {MATH_PUBLISHERS, mathUnits} from './math-textbooks.js';
import {generateMathExam, newMathSeed, studentView, mixOf, MATH_LEVELS, MATH_COUNTS, MATH_GRADES} from './math-engine.js';
import {renderMathPaper, scopeText} from './math-layout.js';
import {showPreview} from './lesson-ui.js';

const $ = id => document.getElementById(id);
const PAGE_WIDTH = 210 * 96 / 25.4;
let exam = null, part = 'student', turn = 0;

const checked = name => document.querySelector(`input[name=${name}]:checked`).value;
const inDrill = () => checked('math-mode') === 'drill';
function config() {
  const publisher = checked('math-publisher'), grade = Number(checked('math-grade')), count = Number(checked('math-count'));
  if (inDrill()) {
    const drill = document.querySelector('input[name=math-drill]:checked')?.value;
    return {publisher, grade, count, drill};
  }
  const units = [...document.querySelectorAll('#math-units input:checked')].map(i => i.value);
  return {publisher, grade, count, units, level: checked('math-level')};
}

const track = (name, props) => window.wtgTrack?.(name, {tool: 'math_exam', ...props});
// Only the book and the grade are kept in this browser, so the next visit starts where the last one ended.
const LAST = 'wtg-math-last';
function readLast() {
  try {
    const last = JSON.parse(localStorage.getItem(LAST));
    return MATH_PUBLISHERS.some(p => p.id === last?.publisher) && MATH_GRADES.includes(last.grade) ? last : null;
  } catch { return null; }
}
function saveLast({publisher, grade}) { try { localStorage.setItem(LAST, JSON.stringify({publisher, grade})); } catch { /* A blocked store only means no reminder. */ } }

function say(text, error = false) {
  $('math-status').textContent = text;
  $('math-status').classList.toggle('math-error', error);
}
function setReady(ready) {
  $('math-result').hidden = !ready;
  for (const id of ['math-again', 'math-student', 'math-answers', 'math-print-student', 'math-print-answers']) $(id).disabled = !ready;
}
// A changed setting makes the old paper stale, so it can no longer be printed.
function clearPaper(text = '') {
  turn++; exam = null;
  $('math-preview').replaceChildren();
  setReady(false); say(text);
}
function fit() {
  const area = $('math-preview'), paper = area.firstElementChild;
  if (!area.clientWidth || !paper) return;
  const zoom = Math.min(1, area.clientWidth / PAGE_WIDTH);
  area.style.setProperty('--math-zoom', zoom);
  area.style.setProperty('height', `${Math.ceil(paper.offsetHeight * zoom)}px`);
}
async function draw(next) {
  part = next;
  const mine = ++turn, paper = document.createElement('div');
  $('math-student').setAttribute('aria-pressed', String(part === 'student'));
  $('math-answers').setAttribute('aria-pressed', String(part === 'answers'));
  paper.className = 'math-paper';
  $('math-preview').replaceChildren(paper);
  const answers = part === 'answers';
  const pages = await renderMathPaper(paper, answers ? exam : studentView(exam), {answers, unitNames: mathUnits(exam.config.publisher, exam.config.grade).filter(u => exam.config.units.includes(u.id)).map(u => u.title)});
  if (mine !== turn) return false;
  fit();
  say(`${answers ? '答案卷' : '學生卷'}共 ${pages} 頁。考卷編號 ${exam.examId}`);
  return true;
}
async function generate() {
  clearPaper();
  const input = config();
  try {
    exam = inDrill() ? generateMathDrill(input, newMathSeed()) : generateMathExam(input, newMathSeed());
  } catch (error) {
    if (error.code === 'NO_DRILL') {
      window.wtgToolStep?.('generate_blocked', 'empty');
      return say('請先選一項孩子已經學過的計算。', true);
    }
    if (error.code === 'NO_UNITS') { window.wtgToolStep?.('generate_blocked', 'empty'); return say('請先勾選孩子已經學過的單元。', true); }
    if (error.code !== 'NOT_ENOUGH') throw error;
    window.wtgToolStep?.('generate_blocked', 'invalid_input');
    if (inDrill()) return say(`這個專項只有 ${error.maxCount} 道不同算式，請減少題數或改選其他已學過的專項。`, true);
    return say(`這個範圍目前最多可以出 ${error.maxCount} 題，請多選幾個單元或減少題數。`, true);
  }
  setReady(true); saveLast(input);
  track('tool_generate', {source: 'textbook'});
  if (await draw('student')) showPreview($('math-result'));
}
function showMode() {
  const drill = inDrill();
  $('math-practice').hidden = !drill;
  for (const group of document.querySelectorAll('.math-unit-option')) group.hidden = drill;
  for (const input of document.querySelectorAll('input[name=math-grade]')) {
    input.parentElement.hidden = drill && Number(input.value) > 2;
  }
  if (drill && Number(checked('math-grade')) > 2) document.querySelector('input[name=math-grade]').checked = true;
  $('math-count-label').textContent = drill ? '4. 題數' : '6. 題數';
  const count = checked('math-count');
  radio('math-counts', 'math-count', MATH_COUNTS.filter(n => !drill || n <= 20).map(n => [String(n), `${n} 題`]), drill && Number(count) > 20 ? '20' : count);
  showUnits();
}
function showUnits() {
  if (inDrill()) {
    const choices = drillChoices(checked('math-publisher'), Number(checked('math-grade')));
    radio('math-drills', 'math-drill', choices.map(c => [c.id, `${c.name}（${scopeText(c.units)}）`]));
    return update();
  }
  const units = mathUnits(checked('math-publisher'), Number(checked('math-grade'))), semester = Number(checked('math-semester')), scope = checked('math-range');
  const selected = units.filter(u => u.semester === semester);
  $('math-units').replaceChildren(...units.filter(u => scope === 'custom' || u.semester === semester).map(unit => {
    const label = document.createElement('label'), box = document.createElement('input');
    box.type = 'checkbox'; box.value = unit.id;
    box.disabled = !unit.topics.length;
    box.checked = !box.disabled && (scope === 'final' || (scope === 'midterm' && selected.indexOf(unit) < Math.ceil(selected.length / 2)));
    label.append(box, `${scope === 'custom' ? unit.semester === 1 ? '上學期 ' : '下學期 ' : ''}第 ${unit.number} 單元：${unit.title}${box.disabled ? '（還沒有題目）' : ''}`);
    return label;
  }));
  update();
}
function update() {
  clearPaper();
  const c = config(), name = MATH_PUBLISHERS.find(p => p.id === c.publisher).name;
  if (inDrill()) {
    const choice = drillChoices(c.publisher, c.grade).find(option => option.id === c.drill);
    $('math-settings').textContent = `${name}・${'一二'[c.grade - 1]}年級｜${choice?.name ?? '還沒選計算專項'}｜${c.count} 題`;
    return;
  }
  const unitText = c.units.length ? scopeText(c.units) : '還沒選單元';
  $('math-settings').textContent = `${name}・${'一二三四五六'[c.grade - 1]}年級｜${unitText}｜${MATH_LEVELS[c.level].name}難度｜${c.count} 題`;
  const mix = c.units.length ? Object.values(mixOf(c)).map(n => n * 10 / c.count) : MATH_LEVELS[c.level].mix;
  $('math-ratio').textContent = mix.every(Number.isInteger) ? `基礎／應用／資料／推理：${mix.join('：')}` : `題數：${Object.values(mixOf(c)).map((n, i) => `${['基礎', '應用', '資料', '推理'][i]} ${n}`).join('、')}`;
}
function radio(container, name, entries, initial) {
  $(container).replaceChildren(...entries.map(([value, label]) => { const l = document.createElement('label'), i = document.createElement('input'); i.type = 'radio'; i.name = name; i.value = value; i.checked = value === initial; l.append(i, label); return l; }));
}
async function print(next) {
  // Safari and in-app browsers only allow printing inside the tap, so redraw only when the other part is showing.
  if (part === next || await draw(next)) { track('print_request', {method: 'print_dialog'}); window.print(); }
}

const last = readLast();
radio('math-publishers', 'math-publisher', MATH_PUBLISHERS.map(p => [p.id, p.name]), last?.publisher ?? 'kang-xuan');
if (last) document.querySelector(`input[name=math-grade][value="${last.grade}"]`).checked = true;
radio('math-levels', 'math-level', ['easy', 'medium', 'hard', 'mixed'].map(id => [id, MATH_LEVELS[id].name]), 'mixed');
radio('math-counts', 'math-count', MATH_COUNTS.map(n => [String(n), `${n} 題`]), '20');
document.querySelector(`input[name=math-semester][value="${[8,9,10,11,12,1].includes(new Date().getMonth() + 1) ? 1 : 2}"]`).checked = true;
document.querySelector('.math-controls').addEventListener('change', e => {
  if (e.target.name === 'math-mode') return showMode();
  if (['math-publisher', 'math-grade', 'math-semester', 'math-range'].includes(e.target.name)) showUnits(); else update();
});
$('math-generate').addEventListener('click', generate);
$('math-again').addEventListener('click', generate);
$('math-student').addEventListener('click', () => draw('student'));
$('math-answers').addEventListener('click', () => draw('answers'));
$('math-print-student').addEventListener('click', () => print('student'));
$('math-print-answers').addEventListener('click', () => print('answers'));
window.addEventListener('resize', fit);
showUnits();
$('math-generate').disabled = false;
