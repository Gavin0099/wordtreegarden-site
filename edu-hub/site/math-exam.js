import {MATH_UNITS} from './math-templates.js';
import {generateMathExam, newMathSeed, studentView} from './math-engine.js';
import {renderMathPaper} from './math-layout.js';
import {showPreview} from './lesson-ui.js';

const $ = id => document.getElementById(id);
const PAGE_WIDTH = 210 * 96 / 25.4;
let exam = null, part = 'student', turn = 0;

const checked = name => document.querySelector(`input[name=${name}]:checked`).value;
const unitName = id => MATH_UNITS.find(u => u.id === id).name;
const config = () => ({grade: Number(checked('math-grade')), mode: checked('math-mode'), units: [...document.querySelectorAll('#math-units input:checked')].map(i => i.value)});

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
  const pages = await renderMathPaper(paper, answers ? exam : studentView(exam), {answers, unitNames: MATH_UNITS.filter(u => exam.config.units.includes(u.id)).map(u => u.name)});
  if (mine !== turn) return false;
  fit();
  say(`${answers ? '答案卷' : '學生卷'}共 ${pages} 頁。考卷編號 ${exam.examId}`);
  return true;
}
async function generate() {
  clearPaper();
  const input = config();
  try {
    exam = generateMathExam(input, newMathSeed());
  } catch (error) {
    if (error.code === 'NO_UNITS') return say('請先勾選孩子已經學過的單元。', true);
    if (error.code !== 'NOT_ENOUGH') throw error;
    const need = error.missing.needUnits.map(id => `「${unitName(id)}」`).join('和');
    return say(`只用這些單元，題目還不夠出一份考卷。請確認孩子學過${need}，再一起勾選。`, true);
  }
  setReady(true);
  if (await draw('student')) showPreview($('math-result'));
}
function showUnits() {
  const grade = Number(checked('math-grade'));
  $('math-units').replaceChildren(...MATH_UNITS.filter(u => u.grade === grade).map(unit => {
    const label = document.createElement('label'), box = document.createElement('input');
    box.type = 'checkbox'; box.value = unit.id; label.append(box, unit.name);
    return label;
  }));
  clearPaper();
}
async function print(next) {
  // Safari and in-app browsers only allow printing inside the tap, so redraw only when the other part is showing.
  if (part === next || await draw(next)) window.print();
}

document.querySelectorAll('input[name=math-grade]').forEach(i => i.addEventListener('change', showUnits));
document.querySelectorAll('input[name=math-mode]').forEach(i => i.addEventListener('change', () => clearPaper()));
$('math-units').addEventListener('change', () => clearPaper());
$('math-all').addEventListener('click', () => { document.querySelectorAll('#math-units input').forEach(i => { i.checked = true; }); clearPaper(); });
$('math-generate').addEventListener('click', generate);
$('math-again').addEventListener('click', generate);
$('math-student').addEventListener('click', () => draw('student'));
$('math-answers').addEventListener('click', () => draw('answers'));
$('math-print-student').addEventListener('click', () => print('student'));
$('math-print-answers').addEventListener('click', () => print('answers'));
window.addEventListener('resize', fit);
showUnits();
$('math-generate').disabled = false;
