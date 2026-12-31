// Draws a math paper as fixed-size A4 pages. The student paper receives studentView() data only.
import {el, svg, repeat, rich} from './math-draw.js';
import {FIGURES as MEASURE, FIGURE_NAMES as MEASURE_NAMES} from './math-figures-measure.js';
import {FIGURES as SHAPE, FIGURE_NAMES as SHAPE_NAMES} from './math-figures-shape.js';
import {FIGURES as UPPER, FIGURE_NAMES as UPPER_NAMES} from './math-figures-upper.js';
import {MATH_PUBLISHERS} from './math-textbooks.js';
const GRADES = {1: '一年級', 2: '二年級', 3: '三年級', 4: '四年級', 5: '五年級', 6: '六年級'};
const SECTIONS = {basic: '基礎題', applied: '生活應用題', data: '看圖與資料題', reason: '推理題'};
const FIGURE_NAMES = {blocks: '積木圖', coins: '錢幣圖', coinsets: '兩堆錢幣圖', rows: '數量圖', groups: '圈圈圖', array: '排列圖', prices: '價目牌', plans: '方案卡', table: '資料表', ...MEASURE_NAMES, ...SHAPE_NAMES, ...UPPER_NAMES};
const SIGNS = {'>': '＞', '<': '＜', '=': '＝', '+': '＋', '-': '－', '×': '×', '÷': '÷'};

function money(value) {
  if (value >= 100) return svg(25, 13, [
    ['rect', {x: .3, y: .3, width: 24.4, height: 12.4, rx: 1}],
    ['rect', {x: 1.5, y: 1.5, width: 22, height: 10, rx: .6, 'stroke-width': .15}],
    ['text', {x: 12.5, y: 8.4, 'font-size': 5.2, 'font-weight': 700}, `${value} 元`],
  ]);
  const size = {1: 9.5, 5: 10.5, 10: 12, 50: 13.5}[value], middle = size / 2;
  return svg(size, size, [
    ['circle', {cx: middle, cy: middle, r: middle - .3}],
    ['circle', {cx: middle, cy: middle, r: middle - 1, 'stroke-width': .12}],
    ['text', {x: middle, y: middle + .9, 'font-size': 4.6, 'font-weight': 700}, value],
    ['text', {x: middle, y: middle + 3.5, 'font-size': 2.4}, '元'],
  ]);
}
const moneyRow = coins => el('div', 'math-money', ...coins.map(money));

function blocks({hundreds, tens, ones}) {
  const line = (x1, y1, x2, y2) => ['line', {x1, y1, x2, y2, 'stroke-width': .12}];
  const hundred = () => svg(15, 15, [['rect', {x: .2, y: .2, width: 14.6, height: 14.6}], ...repeat(9, i => line((i + 1) * 1.5, .2, (i + 1) * 1.5, 14.8)), ...repeat(9, i => line(.2, (i + 1) * 1.5, 14.8, (i + 1) * 1.5))]);
  const ten = () => svg(2.4, 15, [['rect', {x: .2, y: .2, width: 2, height: 14.6}], ...repeat(9, i => line(.2, (i + 1) * 1.5, 2.2, (i + 1) * 1.5))]);
  const one = () => svg(3, 3, [['rect', {x: .3, y: .3, width: 2.4, height: 2.4}]]);
  const group = (count, make, name) => count ? el('div', `math-${name}`, ...repeat(count, make)) : null;
  return el('div', 'math-blocks', group(hundreds, hundred, 'hundreds'), group(tens, ten, 'tens'), group(ones, one, 'ones'));
}
const dot = (cx, cy, r) => ['circle', {cx, cy, r, fill: '#333', stroke: 'none'}];

const FIGURES = {
  blocks,
  coins: f => moneyRow(f.coins),
  coinsets: f => el('div', 'math-coinsets', ...f.sets.map(set => el('div', 'math-box', el('b', '', set.label), moneyRow(set.coins)))),
  rows: f => el('div', 'math-rows', ...f.rows.map(row => el('div', '', el('b', '', row.label),
    svg(row.count * 7, 7, repeat(row.count, i => ['circle', {cx: i * 7 + 3.5, cy: 3.5, r: 2.6, fill: '#ddd'}])))), el('small', '', `每個圓圈代表 1 ${f.unit}`)),
  groups: f => el('div', 'math-groups', ...repeat(f.groups, () => svg(19, 14, [['ellipse', {cx: 9.5, cy: 7, rx: 9.2, ry: 6.7}],
    ...repeat(f.each, i => { const top = Math.ceil(f.each / 2), first = i < top, n = first ? top : f.each - top, k = first ? i : i - top; return dot(9.5 + (k - (n - 1) / 2) * 4.5, first ? 4.8 : 9.4, 1.2); })]))),
  array: f => svg(f.cols * 8, f.rows * 7, repeat(f.rows * f.cols, i => dot((i % f.cols) * 8 + 4, Math.floor(i / f.cols) * 7 + 3.5, 1.7))),
  prices: f => el('div', 'math-cards', ...f.items.map(item => el('div', 'math-box', el('b', '', item.name), el('span', '', `${item.price} 元`)))),
  plans: f => el('div', 'math-cards', ...f.plans.map(plan => el('div', 'math-box', el('b', '', plan.label), el('span', '', ...rich(plan.text))))),
  table: f => el('table', 'math-table', f.head.length ? el('thead', '', el('tr', '', ...f.head.map(x => el('th', '', ...rich(x))))) : null, el('tbody', '', ...f.rows.map(row => el('tr', '', ...row.map(x => el('td', '', ...rich(x))))))),
  ...MEASURE, ...SHAPE, ...UPPER,
};
function figure(data) {
  if (!data) return null;
  const node = el('div', `math-figure math-figure-${data.type}`, FIGURES[data.type](data, {el, svg, repeat}));
  node.setAttribute('role', 'img');
  node.setAttribute('aria-label', FIGURE_NAMES[data.type]);
  return node;
}

const blank = (className = '') => el('span', `math-blank ${className}`);
// Empty squares for written calculation. The child copies the numbers, so the place names are the only help.
const PLACES = ['個', '十', '百', '千', '萬', '十萬', '百萬', '千萬'];
function vertical({op, a, b}) {
  const cell = (text = '', className = '') => el('span', className, text), bar = () => el('i', ''), digits = x => String(x).replace('.', '').length;
  const box = (columns, ...cells) => { const node = el('div', 'math-vertical', ...cells); node.style.setProperty('--columns', columns); if (columns > 6) node.classList.add('math-vertical-narrow'); return node; };
  if (op === '÷') {
    const left = digits(b), right = digits(a), rows = 2 * digits(Math.floor(a / b)), none = () => cell('', 'math-none');
    const long = box(left + right, ...repeat(left, none), ...repeat(right, () => cell()), ...repeat(left, () => cell('', 'math-divisor')), ...repeat(right, i => cell('', i ? 'math-top' : 'math-top math-left')),
      ...repeat(rows, () => [...repeat(left, none), ...repeat(right, () => cell())]).flat());
    long.classList.add('math-vertical-long');
    return long;
  }
  const point = Math.max(...[a, b].map(x => String(x).split('.')[1]?.length ?? 0));
  if (op === '×') {
    const n = Math.max(4, digits(Math.round(Number(a) * 10 ** point * b)) + 1), row = sign => [cell(sign), ...repeat(n - 1, () => cell())], many = digits(b);
    return box(n, ...row(''), ...row('×'), bar(), ...(many > 1 ? [...repeat(many, () => row('')).flat(), bar()] : []), ...row(''));
  }
  const whole = Math.max(point ? 2 : 3, ...[a, b, op === '+' ? Number(a) + Number(b) : 0].map(x => String(Math.floor(Number(x))).length));
  const heads = ['', ...repeat(whole, i => PLACES[whole - 1 - i]), ...(point ? ['．', '十分', '百分'].slice(0, point + 1) : [])];
  const row = (sign = '') => heads.map((_, i) => cell(i ? '' : sign));
  return box(heads.length, ...heads.map(text => el('small', '', text)), ...row(), ...row(SIGNS[op]), bar(), ...row());
}
function response(item) {
  const r = item.response, parts = [];
  const space = label => el('div', `math-space math-space-${item.work}`, label);
  if (r.type === 'number') {
    if (r.equation) parts.push(space('算式或畫圖：')); else if (item.work !== 'none') parts.push(space(''));
    if (!item.prompt.includes('（　　）')) parts.push(el('p', 'math-answer-line', '答：', blank(), r.unit));
  } else if (r.type === 'vertical') { parts.push(vertical(r)); if (r.op === '÷') parts.push(el('p', 'math-answer-line', '商：', blank('math-blank-short'), '　餘數：', blank('math-blank-short'))); }
  else if (r.type === 'decimal') { if (r.equation) parts.push(space('算式或畫圖：')); else if (item.work !== 'none') parts.push(space('')); if (!item.prompt.includes('（　　）')) parts.push(el('p', 'math-answer-line', '答：', blank(), r.unit)); }
  else if (r.type === 'numbers') { if (r.equation) parts.push(space('算式或畫圖：')); else if (item.work !== 'none') parts.push(space('')); if (item.prompt.split('（　　）').length - 1 !== r.units.length) parts.push(el('p', 'math-answer-line', '答：', ...r.units.flatMap((unit, i) => [r.labels ? `${i ? '，' : ''}${r.labels[i]} ` : '', blank('math-blank-short'), unit]))); }
  else if (r.type === 'fraction') { if (r.equation) parts.push(space('算式或畫圖：')); else if (item.work !== 'none') parts.push(space('')); parts.push(el('p', 'math-answer-line', '答：', r.form === 'mixed' ? el('span', 'math-whole') : null, el('span', 'math-fraction', el('span', ''), el('span', '')), r.unit ?? '')); }
  else if (r.type === 'draw' && !item.figure && !item.hasBlockFigure) parts.push(space(''));
  else if (r.type === 'compare') parts.push(el('p', 'math-compare', el('span', '', ...rich(r.left)), el('span', 'math-circle'), el('span', '', ...rich(r.right))));
  else if (r.type === 'order') parts.push(el('p', `math-answer-line${r.count > 3 ? ' math-order-long' : ''}`, '答：', ...repeat(r.count, i => [i ? '、' : '', blank('math-blank-short')]).flat()));
  else if (r.type === 'coins') parts.push(el('div', 'math-pick-coins', moneyRow(r.coins)));
  else if (r.type === 'choice') {
    parts.push(el('p', `math-options${r.options.length > 4 && r.options.every(o => o.length < 3) ? ' math-options-row' : ''}`, ...r.options.map(option => el('span', '', ...rich(option)))));
    if (r.explain) parts.push(el('div', 'math-reason', '我的理由：', el('i', ''), el('i', '')));
    else if (item.work !== 'none') parts.push(space(''));
  }
  return parts;
}
function studentItem(item, part) {
  return el('div', 'math-item', el('span', 'math-number', `${item.number}.`),
    el('div', 'math-item-body', el('p', 'math-prompt', part ? `（${part}）` : '', ...item.prompt.split(/(□)/).flatMap(text => text === '□' ? [el('span', 'math-unknown', text)] : rich(text)), el('span', 'math-points', `（${item.points} 分）`)), figure(item.figure), ...response(item)));
}

export function answerText({answer, response: r}) {
  if (answer.kind === 'choice') return answer.indexes.map(i => r.options[i]).join('、');
  if (answer.kind === 'order') return answer.values.join('、');
  if (answer.kind === 'compare') return `${r.left} ${SIGNS[answer.value]} ${r.right}`;
  if (answer.kind === 'coinsum') return `例如 ${answer.example.map(c => `${c} 元`).join('、')}（合起來 ${answer.target} 元）`;
  if (answer.kind === 'numbers' && (r.labels || r.op)) return (r.labels ?? ['商', '餘數']).map((name, i) => `${name} ${answer.values[i]}${r.units?.[i] ? ` ${r.units[i]}` : ''}`).join('，');
  if (answer.kind === 'numbers') return answer.values.map((v, i) => `${v} ${r.units[i]}`).join(' ');
  if (answer.kind === 'fraction') return `[${answer.whole ? `${answer.whole} ` : ''}${answer.numerator}/${answer.denominator}]${r.unit ? ` ${r.unit}` : ''}`;
  if (answer.kind === 'draw') return answer.example;
  return `${answer.value}${r.unit ? ` ${r.unit}` : ''}`;
}
function answerItem(item, part) {
  const text = item.prompt.replaceAll('\n', ' '), short = text.length > 44 ? `${text.slice(0, 44).replace(/\[[^\]]*$/, '')}…` : text;
  const row = (name, value) => el('p', '', el('b', '', `${name}：`), ...rich(value));
  return el('div', 'math-item', el('span', 'math-number', `${item.number}.`), el('div', 'math-item-body',
    el('p', 'math-answer-prompt', part ? `（${part}）` : '', ...rich(short), `（${item.points} 分）`),
    el('p', 'math-key', el('b', '', '答案：'), ...rich(answerText(item))),
    row('想法', item.solution.join('　')), row('給分', item.rubric.map(r => `${r.desc}（${r.points} 分）`).join('；')),
    row('也算對', item.accepts), row('常見錯誤', item.mistake)));
}

// Unit names when there are few, otherwise the unit numbers with runs joined: 上學期第 1～5、7 單元.
export function scopeText(units, names = []) {
  const term = s => s === '1' ? '上學期' : '下學期';
  if (units.length <= 2 && names.length === units.length) return units.map((u, i) => `${term(u[0])}第 ${u.slice(2)} 單元「${names[i]}」`).join('、');
  return ['1', '2'].map(s => {
    const runs = [];
    for (const n of units.filter(u => u[0] === s).map(u => Number(u.slice(2)))) { if (runs.at(-1)?.[1] === n - 1) runs.at(-1)[1] = n; else runs.push([n, n]); }
    return runs.length ? `${term(s)}第 ${runs.map(([a, b]) => a === b ? a : b === a + 1 ? `${a}、${b}` : `${a}～${b}`).join('、')} 單元` : '';
  }).filter(Boolean).join('，');
}
function header(data, answers, unitNames) {
  const field = name => el('span', '', name, blank());
  const title = data.config.drill ? '數學計算練習單' : '國小數學考卷';
  const instruction = data.config.drill
    ? `${data.config.drillName}。請把答案寫在括號裡。`
    : '應用題請寫出你的想法，算式、畫圖或文字都可以。';
  const count = data.blocks.reduce((n, b) => n + b.items.length, 0);
  return el('header', 'math-head', el('p', 'print-brand', '字樹花園 · 字樹學習園地 · wordtreegarden.com'), el('h2', '', `${title}${answers ? '　答案與評分' : ''}`),
    el('p', 'math-subtitle', `${GRADES[data.config.grade]}（單元順序參考${MATH_PUBLISHERS.find(p => p.id === data.config.publisher)?.name || ''}版）`), el('p', 'math-units', `範圍：${scopeText(data.config.units, unitNames)}`),
    ...(answers ? [el('p', 'math-note', data.config.drill ? `${data.config.drillName}。每題答對得 ${100 / count} 分，答錯或空白得 0 分。` : '請和孩子的考卷分開列印。給分原則：算式、畫圖、記號和文字說明都可給分，依各題給分項目評分。只有錯誤答案或空白，給 0 分。')] : [
      el('p', 'math-fields', ...['班級', '座號', '姓名', '日期', '得分'].map(field)),
      el('p', 'math-note', `共 ${count} 小題，滿分 ${data.totalPoints} 分。${instruction}`)]));
}

// Each chunk stays on one page. A literacy group may split between questions only when it is taller than a page.
function chunks(data, answers, container) {
  const list = [];
  Object.keys(SECTIONS).forEach((kind, k) => {
    const group = data.blocks.filter(b => b.items.length && b.kind === kind);
    if (!group.length) return;
    const points = group.flatMap(b => b.items).reduce((n, item) => n + item.points, 0);
    const scores = new Set(group.flatMap(b => b.items.map(item => item.points)));
    const heading = el('h3', '', `${'一二三四'[k]}、${SECTIONS[kind]}（${scores.size === 1 ? `每題 ${[...scores][0]} 分，` : ''}共 ${points} 分）`);
    if (kind === 'basic' && !answers && group.every(b => b.items.length === 1 && !b.context)) {
      for (let i = 0; i < group.length; i += 2) list.push({heading: i ? null : heading, nodes: () => {
        const pair = el('div', 'math-pair', ...group.slice(i, i + 2).map(b => el('div', '', figureFirst(studentItem({...b.items[0], hasBlockFigure: !!b.figure}), b.figure))));
        // Two questions side by side only when figures and answer lines fit in half the page; fonts differ between devices.
        const page = el('article', 'math-page', pair); container.append(page);
        if ([...pair.querySelectorAll('.math-figure, .math-compare, .math-answer-line, .math-options-row')].some(f => f.scrollWidth > f.clientWidth + 1)) pair.classList.add('math-single');
        page.remove(); return [pair];
      }});
    } else for (const [i, block] of group.entries()) {
      if (answers) { block.items.forEach((item, n) => list.push({heading: i || n ? null : heading, nodes: () => [answerItem(item, block.items.length > 1 && n + 1)]})); continue; }
      const many = block.items.length > 1, lead = () => many || block.context
        ? el('div', 'math-context', block.context ? el('p', '', ...rich(block.context)) : null, figure(block.figure)) : null;
      const items = () => block.items.map((item, n) => many || block.context ? studentItem({...item, hasBlockFigure: !!block.figure}, many && n + 1) : figureFirst(studentItem({...item, hasBlockFigure: !!block.figure}), block.figure));
      list.push({heading: i ? null : heading, nodes: () => [lead(), ...items()].filter(Boolean), lead, split: many});
    }
  });
  return list;
}
// Share the free space of a page between the writing areas and the gaps.
function fill(page) {
  const body = page.querySelector('.math-body');
  for (let extra = 42; extra > 0; extra -= 1.5) {
    page.style.setProperty('--extra', `${extra}mm`);
    if (body.scrollHeight <= body.clientHeight) return;
  }
  page.style.setProperty('--extra', '0mm');
}
function figureFirst(item, data) {
  if (data) item.querySelector('.math-prompt').after(figure(data));
  return item;
}

export async function renderMathPaper(container, data, options) {
  await document.fonts?.ready;
  container.classList.remove('math-compact');
  const pages = drawPages(container, data, options);
  if (pages <= (options.answers ? 2 : 3)) return pages;
  // Tighter spacing (smaller writing areas on a student paper) is kept only when it saves a page.
  container.classList.add('math-compact');
  const tight = drawPages(container, data, options);
  if (tight < pages) return tight;
  container.classList.remove('math-compact');
  return drawPages(container, data, options);
}
function drawPages(container, data, {answers = false, unitNames}) {
  container.replaceChildren();
  const pages = [];
  let body;
  const newPage = () => {
    body = el('div', 'math-body');
    pages.push(el('article', `math-page${answers ? ' math-answers' : ''}`, body, el('footer', 'math-foot')));
    container.append(pages.at(-1));
  };
  const full = () => body.scrollHeight > body.clientHeight;
  // Returns false and leaves the page unchanged when the nodes do not fit.
  const place = nodes => {
    const box = el('section', 'math-chunk', ...nodes);
    body.append(box);
    if (!full()) return true;
    box.remove();
    return false;
  };
  newPage();
  body.append(header(data, answers, unitNames));
  for (const chunk of chunks(data, answers, container)) {
    if (place([chunk.heading, ...chunk.nodes()])) continue;
    if (body.childElementCount) newPage();
    if (place([chunk.heading, ...chunk.nodes()])) continue;
    if (!chunk.split) throw new Error('A question is taller than one page');
    const lead = chunk.lead(), rest = chunk.nodes().slice(lead ? 1 : 0);
    let group = [chunk.heading, lead].filter(Boolean), box = el('section', 'math-chunk', ...group);
    body.append(box);
    for (const node of rest) {
      box.append(node);
      if (!full()) continue;
      node.remove(); newPage();
      box = el('section', 'math-chunk', ...[chunk.lead(), node].filter(Boolean)); body.append(box);
      if (full()) throw new Error('A question is taller than one page');
    }
  }
  if (answers) {
    const codes = [...new Set(data.blocks.flatMap(b => b.curriculumCodes))].sort(), skills = [...new Set(data.blocks.flatMap(b => b.performanceCodes))].sort();
    const about = () => [el('div', 'math-about', el('h3', '', '這份考卷可以看到的能力'), el('p', '', `${[...new Set(data.blocks.map(b => b.evidence))].join('；')}。`),
      el('p', '', `學習內容：${codes.join('、')}　學習表現：${skills.join('、')}`), el('p', '', `考卷種子：${data.seed}　版本：${data.engineVersion}　原創練習題，內容待教師審閱。`))];
    if (!place(about())) { newPage(); place(about()); }
  }
  if (!answers) pages.forEach(fill);
  pages.forEach((page, i) => page.querySelector('.math-foot').append(el('span', '', `考卷編號 ${data.examId}`), el('span', '', '字樹花園 wordtreegarden.com'), el('span', '', `第 ${i + 1} 頁，共 ${pages.length} 頁`)));
  return pages.length;
}
