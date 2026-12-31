import { createDesk } from './loop.mjs';
import { SKILLS, PILOTS } from './skills.mjs';
import { renderMathPaper, answerText } from '../../edu-hub/site/math-layout.js';
import { newMathSeed, studentView } from '../../edu-hub/site/math-engine.js';
import { mathUnits } from '../../edu-hub/site/math-textbooks.js';

const $ = id => document.getElementById(id);
const families = {
  a: { account: 'family-a', children: [{ id: 'an', name: '小安' }, { id: 'he', name: '小禾' }] },
  b: { account: 'family-b', children: [{ id: 'qing', name: '小晴' }] }
};
const errors = {
  NO_SCOPE: '尚未登入或登入已過期，請重新登入並選擇孩子。',
  STALE_SCOPE: '目前的孩子資料已失效，請重新選擇孩子。',
  NO_CHILD: '這個孩子不屬於目前的家庭，請重新選擇。',
  UNSUPPORTED: '這個版本尚未開放，請換一個版本。',
  UNMAPPED: '題型或能力尚未對應，請換一份考卷或重新選擇。',
  STALE_VERSION: '考卷內容與原紀錄不同，請重新出卷。',
  BAD_MARK: '批改內容不正確，請重新選擇後儲存。',
  CONFLICT: '批改紀錄已更新，請按「重新載入批改」後再修改。',
  NOTHING_TO_REVIEW: '目前沒有待複習的能力，請先完成批改。',
  NOT_ENOUGH: '找不到符合條件的新題，請稍後用新種子再試。'
};
const stateNames = {
  unassessed: '尚未評估', review: '待複習',
  retested: '再測答對', seen: '目前都答對'
};
const markNames = {
  right: '對', wrong: '錯', partial: '部分對', unmarked: '未批改'
};
const skills = new Map(SKILLS.map(skill => [skill.id, skill.name]));
const publishers = { 'kang-xuan': '康軒', 'nan-yi': '南一', 'han-lin': '翰林' };
const pageWidth = 210 * 96 / 25.4;
let clockOffset = 0;
const desk = createDesk({ now: () => Date.now() + clockOffset });
let family = null, scope = null, receipt = null, exam = null;
let revision = null, part = 'student', dirty = false, busy = false, turn = 0;

function say(text, error = false) {
  $('message').textContent = text;
  $('message').classList.toggle('error', error);
}

function clearPaper() {
  turn++;
  receipt = null;
  exam = null;
  revision = null;
  dirty = false;
  part = 'student';
  $('preview').replaceChildren();
  $('preview').style.removeProperty('height');
  $('marks').replaceChildren();
  $('reload').hidden = true;
  for (const id of ['show-student', 'show-answers', 'print', 'save']) $(id).disabled = true;
  $('show-student').setAttribute('aria-pressed', 'true');
  $('show-answers').setAttribute('aria-pressed', 'false');
}

function clearScope() {
  scope = null;
  clearPaper();
  $('papers').replaceChildren();
  $('status').replaceChildren();
  $('suggest').replaceChildren();
  $('grade').disabled = true;
  $('publisher').disabled = true;
  $('start').disabled = true;
  $('retest').disabled = true;
}

function report(error) {
  const lost = dirty;
  if (error?.code === 'NO_SCOPE' || error?.code === 'STALE_SCOPE') {
    clearScope();
    $('child').value = '';
    if (lost) return say(`${errors[error.code]}剛才還沒儲存的批改沒有保留，請重新批改。`, true);
  }
  if (error?.code === 'CONFLICT') $('reload').hidden = false;
  say(errors[error?.code] || '操作沒有完成，請重新操作。', true);
}

function canLeave() {
  return !dirty || confirm('批改尚未儲存，確定要離開嗎？');
}

const grade = () => Number($('grade').value);

function showPublishers() {
  $('publisher').replaceChildren(...Object.keys(PILOTS[grade()].units).map(id => new Option(publishers[id], id)));
}

function signIn(key) {
  if (!canLeave()) return;
  clearScope();
  family = families[key];
  clockOffset = 0;
  try {
    desk.signIn({ ...family, expiresAt: Date.now() + 60 * 60 * 1000 });
    $('child').replaceChildren(new Option('請選擇孩子', ''));
    for (const child of family.children) $('child').add(new Option(child.name, child.id));
    $('child').disabled = false;
    say('已登入，請選擇孩子。');
  } catch (error) {
    family = null;
    $('child').disabled = true;
    report(error);
  }
}

function fit() {
  const area = $('preview');
  const paper = area.firstElementChild;
  if (!paper || !area.clientWidth) return;
  const zoom = Math.min(1, area.clientWidth / pageWidth);
  area.style.setProperty('--math-zoom', zoom);
  area.style.height = `${Math.ceil(paper.offsetHeight * zoom)}px`;
}

async function draw(next) {
  if (!scope || !receipt || !exam) return false;
  const mine = ++turn;
  const currentScope = scope;
  const currentReceipt = receipt;
  const currentExam = exam;
  const answers = next === 'answers';
  const paper = document.createElement('div');
  paper.className = 'math-paper';

  $('print').disabled = true;
  try {
    desk.papers(currentScope);
    // Pages are measured while they are drawn, so the paper has to be on the page first.
    $('preview').replaceChildren(paper);
    const unitNames = mathUnits(currentExam.config.publisher, currentExam.config.grade)
      .filter(unit => currentExam.config.units.includes(unit.id))
      .map(unit => unit.title);
    const pages = await renderMathPaper(
      paper,
      answers ? currentExam : studentView(currentExam),
      { answers, unitNames }
    );
    if (mine !== turn || scope !== currentScope || receipt?.id !== currentReceipt.id) return false;
    desk.papers(currentScope);
    part = next;
    $('show-student').setAttribute('aria-pressed', String(!answers));
    $('show-answers').setAttribute('aria-pressed', String(answers));
    $('print').disabled = false;
    fit();
    say(`${answers ? '答案卷' : '學生卷'}共 ${pages} 頁。考卷編號 ${currentReceipt.examId}。`);
    return true;
  } catch (error) {
    if (mine === turn) {
      $('preview').replaceChildren();
      $('preview').style.removeProperty('height');
      report(error);
    }
    return false;
  }
}

function renderMarks() {
  const source = new Map(exam.blocks.flatMap(block => block.items.map(item => [item.number, item])));
  const fragment = document.createDocumentFragment();

  for (const item of receipt.items) {
    const question = source.get(item.number);
    const row = document.createElement('fieldset');
    row.className = 'mark-row';
    const legend = document.createElement('legend');
    legend.textContent = `第 ${item.number} 題：${question.prompt}`;
    row.append(legend);

    const skill = document.createElement('p');
    skill.textContent = item.skill == null
      ? '這題不用來判斷能力'
      : `這題看的能力：${skills.get(item.skill) || item.skill}`;
    row.append(skill);

    const choices = document.createElement('div');
    choices.className = 'choices';
    for (const [value, labelText] of Object.entries(markNames)) {
      const label = document.createElement('label');
      const input = document.createElement('input');
      input.type = 'radio';
      input.name = `mark-${item.number}`;
      input.value = value;
      input.checked = receipt.marks[item.number] === value;
      input.addEventListener('change', () => {
        dirty = true;
        $('save').disabled = false;
      });
      label.append(input, document.createTextNode(labelText));
      choices.append(label);
    }
    row.append(choices);

    const details = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = '顯示答案';
    const answer = document.createElement('p');
    answer.textContent = `${answerText(question)}。${question.solution.join(' ')}`;
    details.append(summary, answer);
    row.append(details);
    fragment.append(row);
  }
  $('marks').replaceChildren(fragment);
  $('save').disabled = false;
}

function renderPapers() {
  const list = desk.papers(scope).filter(paper => paper.config.grade === grade());
  const fragment = document.createDocumentFragment();
  list.forEach((paper, index) => {
    const button = document.createElement('button');
    const count = Object.values(paper.marks).filter(mark => mark !== 'unmarked').length;
    button.type = 'button';
    button.textContent = `第 ${index + 1} 份｜${paper.examId}｜${paper.targets.length ? '再測' : '首次'}｜已批改 ${count} 題`;
    button.setAttribute('aria-pressed', String(paper.id === receipt?.id));
    button.addEventListener('click', () => openPaper(paper.id));
    fragment.append(button);
  });
  $('papers').replaceChildren(fragment);
  return list;
}

function renderStatus(list) {
  const statuses = desk.status(scope, grade());
  const positions = new Map(list.map((paper, index) => [paper.id, index + 1]));
  const fragment = document.createDocumentFragment();
  for (const item of statuses) {
    const card = document.createElement('article');
    card.className = 'skill-card';
    card.dataset.skill = item.id;
    card.dataset.state = item.state;
    const title = document.createElement('h3');
    title.textContent = `${item.name}：${stateNames[item.state] || item.state}`;
    const reasons = document.createElement('p');
    reasons.textContent = item.reasons.length
      ? `依據：${item.reasons.map(reason =>
          `第 ${positions.get(reason.receiptId) ?? '？'} 份第 ${reason.number} 題${markNames[reason.mark] || reason.mark}`
        ).join('、')}`
      : '依據：目前沒有對或錯的紀錄。';
    card.append(title, reasons);
    if (item.state === 'review') {
      const next = document.createElement('p'), first = SKILLS.find(skill => skill.id === item.id).needs.filter(id => statuses.some(other => other.id === id && other.state === 'review'));
      next.textContent = `答錯之後，新題已答對 ${item.since} 題，要 2 題才算再測答對。${first.length ? `建議先練：${first.map(id => skills.get(id)).join('、')}。` : ''}`;
      card.append(next);
    }
    fragment.append(card);
  }
  $('status').replaceChildren(fragment);
  $('suggest').replaceChildren(...(desk.suggest(scope, grade()).map(item => {
    const line = document.createElement('li');
    line.dataset.action = item.action;
    line.textContent = `${item.why}依據：${item.evidence.map(from => `第 ${positions.get(from.receiptId)} 份第 ${from.number} 題`).join('、')}。`;
    return line;
  })));
  $('retest').disabled = !statuses.some(item => item.state === 'review');
}

function refresh() {
  const list = renderPapers();
  renderStatus(list);
}

async function openPaper(id, force = false) {
  if (!force && dirty && !canLeave()) return;
  try {
    const list = desk.papers(scope);
    const nextReceipt = list.find(item => item.id === id);
    if (!nextReceipt) throw new Error('Missing paper');
    const nextExam = desk.exam(scope, id);
    clearPaper();
    receipt = nextReceipt;
    exam = nextExam;
    revision = receipt.revision;
    renderMarks();
    refresh();
    $('show-student').disabled = false;
    $('show-answers').disabled = false;
    await draw('student');
  } catch (error) {
    report(error);
  }
}

async function createPaper(kind) {
  if (busy || !scope || !canLeave()) return;
  busy = true;
  $('start').disabled = true;
  $('retest').disabled = true;
  try {
    const paper = kind === 'start'
      ? desk.start(scope, { publisher: $('publisher').value, grade: grade(), seed: newMathSeed() })
      : desk.retest(scope, { grade: grade(), seed: newMathSeed() });
    await openPaper(paper.id, true);
  } catch (error) {
    report(error);
  } finally {
    busy = false;
    if (scope) {
      $('start').disabled = false;
      try { refresh(); } catch (error) { report(error); }
    }
  }
}

$('sign-in-a').addEventListener('click', () => signIn('a'));
$('sign-in-b').addEventListener('click', () => signIn('b'));
$('sign-out').addEventListener('click', () => {
  if (!canLeave()) return;
  desk.signOut();
  family = null;
  clearScope();
  $('child').replaceChildren(new Option('請先登入', ''));
  $('child').disabled = true;
  say('已登出。');
});
$('expire').addEventListener('click', () => {
  clockOffset = 2 * 60 * 60 * 1000;
  const oldScope = scope;
  $('child').disabled = true;
  family = null;
  try {
    desk.papers(oldScope);
    say('登入已過期，請重新登入。', true);
  } catch (error) {
    report(error);
  }
});
$('child').addEventListener('change', event => {
  const selected = event.target.value;
  if (!canLeave()) {
    event.target.value = event.target.dataset.previous || '';
    return;
  }
  clearScope();
  event.target.dataset.previous = '';
  if (!selected) {
    say('請選擇孩子。');
    return;
  }
  try {
    scope = desk.selectChild(selected);
    event.target.dataset.previous = selected;
    $('grade').disabled = false;
    $('publisher').disabled = false;
    $('start').disabled = false;
    refresh();
    say(`已選擇${family.children.find(child => child.id === selected)?.name || '孩子'}。`);
  } catch (error) {
    event.target.value = '';
    report(error);
  }
});
$('grade').addEventListener('change', () => {
  if (!canLeave()) {
    $('grade').value = String(receipt.config.grade);
    return;
  }
  clearPaper();
  say('請選擇這個年級的考卷或重新出卷。');
  showPublishers();
  if (scope) try { refresh(); } catch (error) { report(error); }
});
$('start').addEventListener('click', () => createPaper('start'));
$('retest').addEventListener('click', () => createPaper('retest'));
$('show-student').addEventListener('click', () => draw('student'));
$('show-answers').addEventListener('click', () => draw('answers'));
$('print').addEventListener('click', () => {
  try {
    desk.papers(scope);
    if (exam && $('preview').firstElementChild) window.print();
  } catch (error) {
    report(error);
  }
});
$('save').addEventListener('click', () => {
  if (!receipt) return;
  const marks = {};
  for (const item of receipt.items) {
    const input = document.querySelector(`input[name="mark-${item.number}"]:checked`);
    if (input) marks[item.number] = input.value;
  }
  try {
    receipt = desk.grade(scope, receipt.id, marks, revision);
    revision = receipt.revision;
    dirty = false;
    $('reload').hidden = true;
    refresh();
    say('批改已儲存。');
  } catch (error) {
    report(error);
  }
});
$('reload').addEventListener('click', () => {
  if (receipt && canLeave()) openPaper(receipt.id, true);
});
window.addEventListener('resize', fit);
showPublishers();
// An expired login must clear the screen even when nobody touches it.
setInterval(() => {
  if (!scope) return;
  try { desk.papers(scope); } catch (error) { report(error); }
}, 1000);
