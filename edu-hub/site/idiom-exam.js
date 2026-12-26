import {IDIOM_BANK, IDIOM_BANK_VERSION} from './idiom-bank.js';
import {IDIOM_BANDS, IDIOM_COUNTS, IDIOM_KINDS, IDIOM_THEMES, decodePaperCode, generateIdiomPaper, newIdiomSeed, studentView} from './idiom-engine.js';
import {renderIdiomPaper} from './idiom-layout.js';
import {showPreview} from './lesson-ui.js';

const $ = id => document.getElementById(id);
const PAGE_WIDTH = 210 * 96 / 25.4;
let paper = null, part = 'student', turn = 0;

const values = name => [...document.querySelectorAll(`input[name=${name}]:checked`)].map(i => i.value);
const config = () => ({band: values('idiom-band')[0], kinds: values('idiom-kind'), themes: values('idiom-theme'), count: Number(values('idiom-count')[0])});
function say(text, error = false) {
  $('idiom-status').textContent = text;
  $('idiom-status').classList.toggle('idiom-error', error);
}
function setReady(ready) {
  $('idiom-result').hidden = !ready;
  for (const id of ['again', 'student', 'answers', 'print-student', 'print-answers']) $(`idiom-${id}`).disabled = !ready;
}
// A changed setting makes the old paper stale, so it can no longer be printed.
function clearPaper() {
  turn++; paper = null;
  $('idiom-preview').replaceChildren();
  setReady(false); say('');
}
function fit() {
  const area = $('idiom-preview'), sheet = area.firstElementChild;
  if (!area.clientWidth || !sheet) return;
  const zoom = Math.min(1, area.clientWidth / PAGE_WIDTH);
  area.style.setProperty('--idiom-zoom', zoom);
  area.style.setProperty('height', `${Math.ceil(sheet.offsetHeight * zoom)}px`);
}
async function draw(next) {
  part = next;
  const mine = ++turn, sheet = document.createElement('div'), answers = part === 'answers';
  for (const id of ['student', 'answers']) $(`idiom-${id}`).setAttribute('aria-pressed', String(part === id));
  sheet.className = 'idiom-paper';
  $('idiom-preview').replaceChildren(sheet);
  const pages = await renderIdiomPaper(sheet, answers ? paper : studentView(paper), {answers});
  if (mine !== turn) return false;
  fit();
  say(`${answers ? '答案卷' : '學生卷'}共 ${pages} 頁。練習單編號 ${paper.paperId}`);
  return true;
}
const words = p => new Set(p.sections.flatMap(s => s.items.map(i => i.idiomId)));
// Tries several seeds: some choices only fit with a lucky draw, and a new paper should repeat as few idioms as possible.
function best(input, old) {
  let found = null, least = Infinity, failure = null;
  for (let i = 0; i < 20; i++) {
    try {
      const next = generateIdiomPaper(IDIOM_BANK, IDIOM_BANK_VERSION, input, newIdiomSeed()), same = old ? [...words(next)].filter(x => old.has(x)).length : 0;
      if (same < least) { found = next; least = same; }
      if (!same) break;
    } catch (error) {
      if (error.code !== 'NOT_ENOUGH') throw error;
      if (!failure || error.maxCount > failure.maxCount) failure = error;
    }
  }
  if (!found) throw failure;
  return found;
}
async function show(next) {
  paper = next; setReady(true);
  if (await draw('student')) showPreview($('idiom-result'));
}
async function generate() {
  const old = paper && words(paper);
  clearPaper();
  try {
    await show(best(config(), old));
  } catch (error) {
    if (error.code === 'NO_KINDS') return say('請至少選一種題型。', true);
    if (error.code !== 'NOT_ENOUGH') throw error;
    say(error.maxCount ? `這樣選目前最多出 ${error.maxCount} 題。請減少題數、多選主題或多選題型。` : '這個年段沒有符合的成語，請改選主題。', true);
  }
}
async function reprint() {
  const code = $('idiom-code').value.trim();
  clearPaper();
  try {
    const {config: c, seed} = decodePaperCode(code, IDIOM_BANK_VERSION);
    const next = generateIdiomPaper(IDIOM_BANK, IDIOM_BANK_VERSION, c, seed);
    setControls(c); await show(next);
  } catch (error) {
    if (!error.code) throw error;
    say(error.code === 'OLD_VERSION' ? '題庫已經更新，這個編號不能重印。請重新出一份。' : '編號不正確，請照練習單左下角的編號輸入。', true);
  }
}
function options(container, type, name, entries, checked) {
  $(container).replaceChildren(...entries.map(([value, label]) => {
    const row = document.createElement('label'), input = document.createElement('input');
    input.type = type; input.name = name; input.value = value; input.checked = checked(value);
    row.append(input, label);
    return row;
  }));
}
function showThemes(chosen = []) {
  const band = values('idiom-band')[0], count = theme => IDIOM_BANK.filter(e => e.gradeBand === band && e.themeTags.includes(theme)).length;
  options('idiom-themes', 'checkbox', 'idiom-theme', IDIOM_THEMES.filter(count).map(t => [t, `${t}（${count(t)}）`]), t => chosen.includes(t));
}
function setControls(c) {
  for (const input of document.querySelectorAll('input[name=idiom-band]')) input.checked = input.value === c.band;
  for (const input of document.querySelectorAll('input[name=idiom-count]')) input.checked = Number(input.value) === c.count;
  for (const input of document.querySelectorAll('input[name=idiom-kind]')) input.checked = c.kinds.includes(input.value);
  showThemes(c.themes);
}
async function print(next) {
  // Safari and in-app browsers only allow printing inside the tap, so redraw only when the other part is showing.
  if (part === next || await draw(next)) window.print();
}

options('idiom-bands', 'radio', 'idiom-band', Object.entries(IDIOM_BANDS), v => v === 'middle');
options('idiom-kinds', 'checkbox', 'idiom-kind', Object.entries(IDIOM_KINDS), () => true);
options('idiom-counts', 'radio', 'idiom-count', IDIOM_COUNTS.map(n => [String(n), `${n} 題`]), v => v === '10');
showThemes();
$('idiom-settings').addEventListener('change', e => { if (e.target.name === 'idiom-band') showThemes(); clearPaper(); });
$('idiom-generate').addEventListener('click', generate);
$('idiom-again').addEventListener('click', generate);
$('idiom-reprint').addEventListener('click', reprint);
for (const id of ['student', 'answers']) {
  $(`idiom-${id}`).addEventListener('click', () => draw(id));
  $(`idiom-print-${id}`).addEventListener('click', () => print(id));
}
window.addEventListener('resize', fit);
clearPaper();
$('idiom-generate').disabled = $('idiom-reprint').disabled = false;
