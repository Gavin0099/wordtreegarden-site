// Figures for length, time, area, capacity and weight. Lengths are real millimetres on paper.
const line = (x1, y1, x2, y2, extra = {}) => ['line', {x1, y1, x2, y2, ...extra}];
const text = (x, y, value, size = 3.6, extra = {}) => ['text', {x, y, 'font-size': size, ...extra}, value];
const box = (el, item, node) => el('div', 'math-shape-item', node, el('b', '', item.label));

// Hands are given as positions on the dial from 0 to 12; the short hand moves between numbers.
const clock = (item, size, {svg}) => {
  const c = size / 2, at = (position, r) => [c + r * Math.sin(position * Math.PI / 6), c - r * Math.cos(position * Math.PI / 6)], shapes = [['circle', {cx: c, cy: c, r: c - .4, 'stroke-width': .5}]];
  for (let i = 0; i < 60; i++) { const [x1, y1] = at(i / 5, c - .6), [x2, y2] = at(i / 5, c - (i % 5 ? 1.5 : 2.3)); shapes.push(line(x1, y1, x2, y2, {'stroke-width': i % 5 ? .15 : .4})); }
  for (let i = 1; i <= 12; i++) { const [x, y] = at(i, c - size * .135); shapes.push(text(x, y + size * .035, i, size * .1)); }
  const hand = (position, r, width) => { const [x, y] = at(position, r); return line(c, c, x, y, {'stroke-width': width, 'stroke-linecap': 'round'}); };
  if (item.hourHand != null) shapes.push(hand(item.hourHand, c * .42, 1.3), hand(item.minuteHand, c * .7, .6));
  shapes.push(['circle', {cx: c, cy: c, r: .8, fill: '#000'}]);
  return svg(size, size, shapes);
};
const grid = (cols, rows, size) => [...Array(cols + 1).keys()].map(i => line(.4 + i * size, .4, .4 + i * size, .4 + rows * size, {stroke: '#999', 'stroke-width': .15}))
  .concat([...Array(rows + 1).keys()].map(i => line(.4, .4 + i * size, .4 + cols * size, .4 + i * size, {stroke: '#999', 'stroke-width': .15})));
// A side of a balance: a named object, or `units` equal blocks.
const pan = (side, cx, y) => {
  const shapes = [line(cx - 13, y, cx + 13, y, {'stroke-width': .8})];
  if (side.label) shapes.push(['rect', {x: cx - 8, y: y - 9.4, width: 16, height: 9, rx: 1.5, fill: '#eee'}], text(cx, y - 3.4, side.label, 4));
  else for (let i = 0; i < side.units; i++) shapes.push(['rect', {x: cx - 12 + (i % 7) * 3.5, y: y - 3.6 - Math.floor(i / 7) * 3.5, width: 3, height: 3}]);
  return shapes;
};
const balance = (f, {svg}) => {
  const d = {left: 4, right: -4, even: 0}[f.down], y = 20;
  return svg(74, 32, [['polygon', {points: '37,20 32,31 42,31', fill: '#ddd'}], line(17, y + d, 57, y - d, {'stroke-width': 1}), ...pan(f.left, 17, y + d), ...pan(f.right, 57, y - d)]);
};

export const FIGURES = {
  // Strips; `start` is how far the left end is moved.
  bars: (f, {el, svg}) => el('div', 'math-stack', ...f.items.map(item => el('div', '', el('b', '', item.label), svg(item.start + item.length + .6, 4.6, [['rect', {x: item.start + .3, y: .3, width: item.length, height: 4, fill: '#ddd'}]])))),
  // Lines through points, in millimetres.
  wires: (f, {el, svg}) => el('div', 'math-stack', ...f.items.map(item => el('div', '', el('b', '', item.label), svg(62, 15, [['polyline', {points: item.points.map(p => p.join(',')).join(' '), fill: 'none', 'stroke-width': .8, 'stroke-linejoin': 'round'}], ...[item.points[0], item.points.at(-1)].map(([cx, cy]) => ['circle', {cx, cy, r: 1, fill: '#000'}])])))),
  // People or poles; `base` is the height of the step they stand on.
  stand: (f, {svg}) => {
    const w = 17, top = Math.max(...f.items.map(i => i.height + i.base)) + 2, ground = top;
    return svg(f.items.length * w + 1, ground + 6, [line(0, ground, f.items.length * w + 1, ground, {'stroke-width': .6}), ...f.items.flatMap((item, i) => {
      const cx = i * w + w / 2, foot = ground - item.base, head = foot - item.height;
      return [...(item.base ? [['rect', {x: cx - 6, y: foot, width: 12, height: item.base, fill: '#ddd'}]] : []), ['circle', {cx, cy: head + 3, r: 3}], ['path', {d: `M${cx - 3.4} ${foot} V${head + 9} Q${cx} ${head + 3.4} ${cx + 3.4} ${head + 9} V${foot} Z`}], ['circle', {cx, cy: head + 3, r: 3}], text(cx, ground + 4.6, item.label)];
    })]);
  },
  // An object above a row of equal clips. `gap` separates the clips, which makes the measurement wrong.
  units: (f, {el, svg}) => el('div', 'math-stack', ...f.items.map(item => {
    const u = 8, step = u + (item.gap || 0), width = item.count * u + (item.count - 1) * (item.gap || 0);
    return el('div', '', el('b', '', item.label), svg(width + .8, 11, [['rect', {x: .4, y: .4, width, height: 4, fill: '#ddd'}], ...[...Array(item.count).keys()].map(i => ['rect', {x: .4 + i * step, y: 6.4, width: u, height: 3.4, rx: 1.7}])]));
  })),
  // Thick paths along grid sides; points are grid corners and `cell` is the side in millimetres.
  gridpaths: (f, {el, svg}) => el('div', 'math-shapes', ...f.items.map(item => {
    const cols = Math.max(...item.points.map(p => p[0])), rows = Math.max(...item.points.map(p => p[1])), s = f.cell;
    return box(el, item, svg(cols * s + 2, rows * s + 2, [...grid(cols, rows, s).map(([t, a]) => [t, {...a, x1: a.x1 + .6, x2: a.x2 + .6, y1: a.y1 + .6, y2: a.y2 + .6}]), ['polyline', {points: item.points.map(([x, y]) => `${1 + x * s},${1 + y * s}`).join(' '), fill: 'none', 'stroke-width': 1.2, 'stroke-linejoin': 'round'}]]));
  })),
  // A real-size ruler in centimetres with strips from one mark to another.
  ruler: (f, {svg}) => {
    const x = cm => 3 + (cm - f.from) * 10, rows = f.items.length, y = rows * 7 + 1;
    return svg((f.to - f.from) * 10 + 6, y + 10.5, [
      ...f.items.flatMap((item, i) => [['rect', {x: x(item.from), y: i * 7 + .5, width: (item.to - item.from) * 10, height: 5, fill: '#ddd'}], text((x(item.from) + x(item.to)) / 2, i * 7 + 4.3, item.label), ...[item.from, item.to].map(cm => line(x(cm), i * 7 + .5, x(cm), y, {'stroke-width': .15, 'stroke-dasharray': '1 1'}))]),
      ['rect', {x: .3, y, width: (f.to - f.from) * 10 + 5.4, height: 10}],
      ...[...Array((f.to - f.from) * 10 + 1).keys()].map(i => line(3 + i, y, 3 + i, y + (i % 10 ? i % 5 ? 1.6 : 2.6 : 4), {'stroke-width': i % 10 ? .12 : .3})),
      ...[...Array(f.to - f.from + 1).keys()].map(i => text(3 + i * 10, y + 7.8, f.from + i, 3.4))]);
  },
  segment: (f, {svg}) => svg(f.cm * 10 + 2, 5, [line(1, 2.5, f.cm * 10 + 1, 2.5, {'stroke-width': .7}), ...[1, f.cm * 10 + 1].map(x => line(x, .8, x, 4.2, {'stroke-width': .5}))]),
  clock: (f, tools) => clock(f, 34, tools),
  clocks: (f, tools) => tools.el('div', 'math-shapes', ...f.items.map(item => box(tools.el, item, clock(item, 27, tools)))),
  // first: weekday of day 1 (0 is Sunday). Days in `hidden` are covered by ★.
  calendar: (f, {el}) => {
    const cells = [...Array(f.first).fill(''), ...[...Array(f.days).keys()].map(i => f.hidden?.includes(i + 1) ? '★' : String(i + 1))];
    while (cells.length % 7) cells.push('');
    const rows = [...Array(cells.length / 7).keys()].map(i => cells.slice(i * 7, i * 7 + 7));
    return el('table', 'math-table math-calendar', el('caption', '', `${f.month} 月`), el('thead', '', el('tr', '', ...'日一二三四五六'.split('').map(d => el('th', '', d)))), el('tbody', '', ...rows.map(r => el('tr', '', ...r.map(c => el('td', '', c))))));
  },
  // Shapes made of unit squares [column, row]; halves [column, row] are half squares cut corner to corner.
  gridshapes: (f, {el, svg}) => el('div', 'math-shapes', ...f.items.map(item => {
    const all = [...item.cells, ...(item.halves ?? [])], cols = Math.max(...all.map(c => c[0])) + 1, rows = Math.max(...all.map(c => c[1])) + 1, s = 5.5;
    return box(el, item, svg(cols * s + 1, rows * s + 1, [...item.cells.map(([c, r]) => ['rect', {x: .5 + c * s, y: .5 + r * s, width: s, height: s, fill: '#eee'}]), ...(item.halves ?? []).map(([c, r]) => ['polygon', {points: `${.5 + c * s},${.5 + r * s} ${.5 + c * s},${.5 + r * s + s} ${.5 + c * s + s},${.5 + r * s + s}`, fill: '#eee'}])]));
  })),
  // A floor of rows by cols squares; `filled` squares [column, row] already have a tile.
  floor: (f, {svg}) => svg(f.cols * 6 + 1, f.rows * 6 + 1, [['rect', {x: .5, y: .5, width: f.cols * 6, height: f.rows * 6, 'stroke-width': .6}], ...f.filled.map(([c, r]) => ['rect', {x: .5 + c * 6, y: .5 + r * 6, width: 6, height: 6, fill: '#ccc'}])]),
  // The front card lies on the back card with one corner together.
  overlap: (f, {svg}) => svg(f.back.width + 1, f.back.height + 1, [['rect', {x: .5, y: .5, width: f.back.width, height: f.back.height}], ['rect', {x: .5, y: .5, width: f.front.width, height: f.front.height, fill: '#ddd'}], text(.5 + f.front.width / 2, f.front.height / 2 + 2, f.front.label, 4), text(f.back.width - 3.5, f.back.height - 1.5, f.back.label, 4)]),
  // Containers measured with cups; `big` cups are drawn larger.
  cups: (f, {el, svg, repeat}) => el('div', 'math-stack', ...f.items.map(item => {
    const w = item.big ? 9 : 6, h = item.big ? 10 : 6.5, per = Math.min(item.count, item.big ? 7 : 10), rows = Math.ceil(item.count / per);
    return el('div', '', el('b', '', item.label), svg(per * (w + .8) + .6, rows * (h + 1), repeat(item.count, i => { const x = .5 + (i % per) * (w + .8), y = .5 + Math.floor(i / per) * (h + 1); return ['polygon', {points: `${x},${y} ${x + w},${y} ${x + w - 1},${y + h} ${x + 1},${y + h}`, fill: '#e8e8e8'}]; })));
  })),
  // Straight glasses; `level` is the height of the water, all in millimetres.
  glasses: (f, {el, svg}) => el('div', 'math-shapes', ...f.items.map(item => box(el, item, svg(item.width + 1, item.height + 1, [['rect', {x: .5, y: .5 + item.height - item.level, width: item.width, height: item.level, fill: '#ccc', stroke: 'none'}], line(.5, .5 + item.height - item.level, .5 + item.width, .5 + item.height - item.level, {'stroke-width': .4}), ['polyline', {points: `.5,.5 .5,${.5 + item.height} ${.5 + item.width},${.5 + item.height} ${.5 + item.width},.5`, fill: 'none', 'stroke-width': .6}]])))),
  // down: the lower side, 'left', 'right' or 'even'.
  balance: (f, tools) => balance(f, tools),
  balances: (f, tools) => tools.el('div', 'math-shapes', ...f.items.map(item => tools.el('div', 'math-shape-item', balance(item, tools)))),
};
export const FIGURE_NAMES = {bars: '長條圖', wires: '線條圖', stand: '身高圖', units: '用迴紋針量長度的圖', gridpaths: '方格路線圖', ruler: '尺和物品圖', segment: '一條線段', clock: '時鐘', clocks: '幾個時鐘', calendar: '月曆', gridshapes: '方格圖形', floor: '鋪地磚的圖', overlap: '兩張重疊的卡片', cups: '用杯子量水的圖', glasses: '裝水的杯子', balance: '天平', balances: '兩個天平'};
