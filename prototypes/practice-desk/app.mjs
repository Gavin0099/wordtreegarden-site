import { todayPlan, weekReport } from './plan.mjs';

const now = Date.now();
const iso = daysAgo => new Date(now - daysAgo * 86400000).toISOString();

const children = [
  {
    child: { id: 'an', name: '小安', grade: 3 },
    zh: {
      ok: true,
      items: [
        { id: 'z1', word: '彩虹', readings: ['ㄘㄞˇ ㄏㄨㄥˊ'], missCount: 3, missVersion: 1, mastered: false, updatedAt: iso(1), lessonLabel: '第一課' },
        { id: 'z2', word: '蝴蝶', readings: ['ㄏㄨˊ ㄉㄧㄝˊ'], missCount: 2, missVersion: 1, mastered: false, updatedAt: iso(2), lessonLabel: '第二課' },
        { id: 'z3', word: '溫暖', readings: ['ㄨㄣ ㄋㄨㄢˇ'], missCount: 2, missVersion: 1, mastered: false, updatedAt: iso(3), lessonLabel: '第三課' },
        { id: 'z4', word: '勇敢', readings: ['ㄩㄥˇ ㄍㄢˇ'], missCount: 1, missVersion: 1, mastered: false, updatedAt: iso(4), lessonLabel: '第四課' },
        { id: 'z5', word: '旅行', readings: ['ㄌㄩˇ ㄒㄧㄥˊ'], missCount: 1, missVersion: 1, mastered: false, updatedAt: iso(5), lessonLabel: '第五課' }
      ]
    },
    math: {
      ok: true,
      skills: [{
        id: 'm1', name: '先加減再平分', state: 'review', right: 1, wrong: 2,
        since: iso(1),
        reasons: [
          { receiptId: 'p1', number: '2', mark: 'wrong' },
          { receiptId: 'p1', number: '3', mark: 'wrong' }
        ]
      }],
      papers: [{
        id: 'p1', createdAt: iso(1),
        marks: { '1': 'right', '2': 'wrong', '3': 'wrong', '4': 'partial', '5': 'unmarked' },
        markedAt: { '1': iso(1), '2': iso(1), '3': iso(1), '4': iso(1) }
      }]
    },
    reading: {
      ok: true,
      done: [{ slug: 'garden', title: '小小花園', completedAt: iso(2) }],
      next: { slug: 'rain', title: '下雨的午後' }
    }
  },
  {
    child: { id: 'he', name: '小禾', grade: 2 },
    zh: { ok: true, items: [] },
    math: { ok: true, skills: [], papers: [] },
    reading: { ok: true, done: [], next: null }
  },
  {
    child: { id: 'yu', name: '小宇', grade: 4 },
    zh: { ok: false, items: [] },
    math: {
      ok: true,
      skills: [{ id: 'm2', name: '分數比較', state: 'seen', right: 0, wrong: 0, since: iso(3), reasons: [] }],
      papers: []
    },
    reading: {
      ok: true,
      done: [{ slug: 'stars', title: '夜空的星星', completedAt: iso(0) }],
      next: { slug: 'river', title: '河邊散步' }
    }
  }
];

const childSelect = document.querySelector('#child');
const sizeSelect = document.querySelector('#size');
const planNode = document.querySelector('#plan');
const notesNode = document.querySelector('#notes');
const weekNode = document.querySelector('#week');
const message = document.querySelector('#message');
let skipped = [];

function element(tag, text) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = String(text);
  return node;
}

function details(label, values) {
  const node = element('details');
  node.append(element('summary', label));
  const list = element('ul');
  for (const value of values) list.append(element('li', value));
  node.append(list);
  return node;
}

for (const snapshot of children) {
  const option = element('option', `${snapshot.child.name}（${snapshot.child.grade} 年級）`);
  option.value = snapshot.child.id;
  childSelect.append(option);
}

function render() {
  const snapshot = children.find(item => item.child.id === childSelect.value);
  const options = { now, size: sizeSelect.value };
  const all = todayPlan(snapshot, options);
  const plan = todayPlan(snapshot, { ...options, skip: skipped });
  const week = weekReport(snapshot, { now });

  planNode.replaceChildren();
  notesNode.replaceChildren();
  weekNode.replaceChildren();

  for (const task of all.tasks) {
    const article = element('article');
    article.dataset.task = task.id;
    article.append(
      element('h3', task.title),
      element('p', `${task.amount} ${task.unit}`),
      element('p', task.why),
      details('依據', task.evidence)
    );

    const label = element('label');
    label.className = 'choice';
    const checkbox = element('input');
    checkbox.type = 'checkbox';
    checkbox.dataset.skip = task.id;
    checkbox.checked = skipped.includes(task.id);
    label.append(checkbox, document.createTextNode('今天先不做'));
    article.append(label);
    planNode.append(article);
  }

  if (!all.tasks.length) planNode.append(element('p', '目前沒有列入的學習項目。'));
  for (const note of plan.notes) notesNode.append(element('p', note.text));

  weekNode.append(element('p', `${week.from} 至 ${week.to}`));
  const list = element('dl');

  function row(subject, data, lines) {
    list.append(element('dt', subject));
    const description = element('dd');
    if (data.status === 'unreadable') {
      description.append(element('p', '讀不到'));
    } else if (data.status === 'none') {
      description.append(element('p', '尚未評估'));
    } else if (data.status === 'waiting') {
      description.append(element('p', `尚未評估：${data.papers} 份考卷、${data.unmarked} 題還沒批改`));
    } else {
      for (const line of lines) description.append(element('p', line));
      description.append(details('來源', data.sources.length ? data.sources : ['這段期間沒有來源紀錄']));
    }
    list.append(description);
  }

  row('國語', week.zh, [
    `本週更新且還沒學會：${week.zh.missed} 詞`,
    `本週更新且已學會：${week.zh.cleared} 詞`,
    `目前還沒學會：${week.zh.waiting} 詞`
  ]);

  const rate = week.math.rate
    ? `答對：${week.math.rate.right} 題／對錯合計 ${week.math.rate.of} 題`
    : '答對率：不計算';
  row('數學', week.math, [
    `考卷：${week.math.papers} 份`,
    `答對：${week.math.right} 題；答錯：${week.math.wrong} 題`,
    `部分答對：${week.math.partial} 題；未批改：${week.math.unmarked} 題`,
    rate
  ]);

  row('閱讀', week.reading, [`完成：${week.reading.done} 篇`]);
  weekNode.append(list);
  for (const note of week.notes) weekNode.append(element('p', note.text));
  message.textContent = `目前顯示${snapshot.child.name}的資料。`;
}

childSelect.addEventListener('change', () => {
  skipped = [];
  render();
});

sizeSelect.addEventListener('change', render);

planNode.addEventListener('change', event => {
  const checkbox = event.target;
  if (!(checkbox instanceof HTMLInputElement) || !checkbox.dataset.skip) return;
  const id = checkbox.dataset.skip;
  skipped = checkbox.checked
    ? [...new Set([...skipped, id])]
    : skipped.filter(item => item !== id);
  render();
});

render();
