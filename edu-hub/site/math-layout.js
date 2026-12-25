// Draws a math paper as fixed-size A4 pages. The student paper receives studentView() data only.
const SVG = 'http://www.w3.org/2000/svg';
const GRADES = {1: '一年級', 2: '二年級'}, MODES = {unit: '單元考卷', mixed: '綜合複習考卷'};
const SECTIONS = {basic: '基礎題', applied: '應用題', literacy: '素養題組'};
const FIGURE_NAMES = {blocks: '積木圖', coins: '錢幣圖', coinsets: '兩堆錢幣圖', rows: '數量圖', groups: '圈圈圖', array: '排列圖', prices: '價目牌', plans: '方案卡'};
const SIGNS = {'>': '＞', '<': '＜', '=': '＝', '+': '＋', '-': '－'};

function el(tag, className, ...children) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children.filter(child => child != null));
  return node;
}
function svg(width, height, shapes) {
  const root = document.createElementNS(SVG, 'svg');
  root.setAttribute('viewBox', `0 0 ${width} ${height}`);
  root.setAttribute('width', `${width}mm`);
  root.setAttribute('height', `${height}mm`);
  root.setAttribute('aria-hidden', 'true');
  for (const [tag, attributes, text] of shapes) {
    const shape = document.createElementNS(SVG, tag);
    const defaults = tag === 'text' ? {fill: '#000', 'text-anchor': 'middle', 'font-family': 'system-ui, "Noto Sans TC", sans-serif'} : {fill: '#fff', stroke: '#000', 'stroke-width': .3};
    for (const [name, value] of Object.entries({...defaults, ...attributes})) shape.setAttribute(name, value);
    if (text != null) shape.textContent = text;
    root.append(shape);
  }
  return root;
}
const repeat = (count, make) => Array.from({length: count}, (_, i) => make(i));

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
  plans: f => el('div', 'math-cards', ...f.plans.map(plan => el('div', 'math-box', el('b', '', plan.label), el('span', '', plan.text)))),
};
function figure(data) {
  if (!data) return null;
  const node = el('div', `math-figure math-figure-${data.type}`, FIGURES[data.type](data));
  node.setAttribute('role', 'img');
  node.setAttribute('aria-label', FIGURE_NAMES[data.type]);
  return node;
}

const blank = (className = '') => el('span', `math-blank ${className}`);
function vertical({op}) {
  const cell = (text = '') => el('span', '', text);
  return el('div', 'math-vertical', ...['', '百', '十', '個'].map(text => el('small', '', text)),
    ...repeat(4, () => cell()), cell(SIGNS[op]), ...repeat(3, () => cell()), el('i', ''), ...repeat(4, () => cell()));
}
function response(item) {
  const r = item.response, parts = [];
  const space = label => el('div', `math-space math-space-${item.work}`, label);
  if (r.type === 'number') {
    if (r.equation) parts.push(space('算式或畫圖：')); else if (item.work !== 'none') parts.push(space(''));
    if (!item.prompt.includes('（　　）')) parts.push(el('p', 'math-answer-line', '答：', blank(), r.unit));
  } else if (r.type === 'vertical') parts.push(vertical(r));
  else if (r.type === 'compare') parts.push(el('p', 'math-compare', String(r.left), el('span', 'math-circle'), String(r.right)));
  else if (r.type === 'order') parts.push(el('p', 'math-answer-line', '答：', ...repeat(r.count, i => [i ? '、' : '', blank('math-blank-short')]).flat()));
  else if (r.type === 'coins') parts.push(el('div', 'math-pick-coins', moneyRow(r.coins)));
  else if (r.type === 'choice') {
    parts.push(el('p', 'math-options', ...r.options.map(option => el('span', '', option))));
    if (r.explain) parts.push(el('div', 'math-reason', '我的理由：', el('i', ''), el('i', '')));
    else if (item.work !== 'none') parts.push(space(''));
  }
  return parts;
}
function studentItem(item, part) {
  return el('div', 'math-item', el('span', 'math-number', `${item.number}.`),
    el('div', 'math-item-body', el('p', 'math-prompt', part ? `（${part}）` : '', ...item.prompt.split(/(□)/).map(text => text === '□' ? el('span', 'math-unknown', text) : text)), figure(item.figure), ...response(item)));
}

function answerText({answer, response: r}) {
  if (answer.kind === 'choice') return answer.indexes.map(i => r.options[i]).join('、');
  if (answer.kind === 'order') return answer.values.join('、');
  if (answer.kind === 'compare') return `${r.left} ${SIGNS[answer.value]} ${r.right}`;
  if (answer.kind === 'coinsum') return `例如 ${answer.example.map(c => `${c} 元`).join('、')}（合起來 ${answer.target} 元）`;
  return `${answer.value}${r.unit ? ` ${r.unit}` : ''}`;
}
function answerItem(item, part) {
  const text = item.prompt.replaceAll('\n', ' '), short = text.length > 44 ? `${text.slice(0, 44)}…` : text;
  const row = (name, value) => el('p', '', el('b', '', `${name}：`), value);
  return el('div', 'math-item', el('span', 'math-number', `${item.number}.`), el('div', 'math-item-body',
    el('p', 'math-answer-prompt', part ? `（${part}）` : '', short, `（${item.points} 分）`),
    el('p', 'math-key', el('b', '', '答案：'), answerText(item)),
    row('想法', item.solution.join('　')), row('給分', item.rubric.map(r => `${r.desc} ${r.points} 分`).join('；')),
    row('也算對', item.accepts), row('常見錯誤', item.mistake)));
}

function header(data, answers, unitNames) {
  const field = name => el('span', '', name, blank());
  const count = data.blocks.reduce((n, b) => n + b.items.length, 0);
  return el('header', 'math-head', el('p', 'print-brand', '字樹花園 · 字樹學習園地 · wordtreegarden.com'), el('h2', '', `國小數學考卷${answers ? '　答案與評分' : ''}`),
    el('p', 'math-subtitle', `${GRADES[data.config.grade]}　${MODES[data.config.mode]}`), el('p', 'math-units', `範圍：${unitNames.join('、')}`),
    ...(answers ? [el('p', 'math-note', '請和孩子的考卷分開列印。給分原則：算式、畫圖、數一數留下的記號和文字說明，一樣給分。每一步分開看。過程算對，只是答的位置抄錯：10 分的題目扣 2 分，5 分的題目扣 1 分。有「把結果寫在答的位置」這一項時，寫的是自己算出的結果就給分。只有錯誤答案或空白，給 0 分。')] : [
      el('p', 'math-fields', ...['班級', '座號', '姓名', '日期', '得分'].map(field)),
      el('p', 'math-note', `共 ${count} 小題，滿分 ${data.totalPoints} 分。應用題請寫出你的想法，算式、畫圖或文字都可以。`)]));
}

// Each chunk stays on one page. A literacy group may split between questions only when it is taller than a page.
function chunks(data, answers) {
  const list = [];
  Object.keys(SECTIONS).forEach((kind, k) => {
    const group = data.blocks.filter(b => b.items.length && kindOf(data, b) === kind);
    const points = group.flatMap(b => b.items).reduce((n, item) => n + item.points, 0);
    const heading = el('h3', '', `${'一二三'[k]}、${SECTIONS[kind]}（每${kind === 'literacy' ? '小題' : '題'} ${group[0].items[0].points} 分，共 ${points} 分）`);
    if (kind !== 'literacy' && !answers) {
      for (let i = 0; i < group.length; i += 2) list.push({heading: i ? null : heading, nodes: () => [el('div', 'math-pair', ...group.slice(i, i + 2).map(b => el('div', '', figureFirst(studentItem(b.items[0]), b.figure))))]});
    } else for (const [i, block] of group.entries()) {
      if (answers) { block.items.forEach((item, n) => list.push({heading: i || n ? null : heading, nodes: () => [answerItem(item, block.items.length > 1 && n + 1)]})); continue; }
      const many = block.items.length > 1, lead = () => many || block.context
        ? el('div', 'math-context', block.context ? el('p', '', block.context) : null, figure(block.figure)) : null;
      const items = () => block.items.map((item, n) => many ? studentItem(item, n + 1) : figureFirst(studentItem(item), block.figure));
      list.push({heading: i ? null : heading, nodes: () => [lead(), ...items()].filter(Boolean), lead, split: many});
    }
  });
  return list;
}
// The student data carries no block kind, so it comes from the fixed order basic, applied, literacy.
function kindOf(data, block) {
  const index = data.blocks.indexOf(block), {basic, applied} = data.mix;
  return index < basic ? 'basic' : index < basic + applied ? 'applied' : 'literacy';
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
  for (const chunk of chunks(data, answers)) {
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
