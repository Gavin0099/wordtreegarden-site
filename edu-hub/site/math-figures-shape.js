// Figures for shapes, solids, sorting, sharing and fractions.
const rad = Math.PI / 180;
const poly = (points, extra = {}) => ['polygon', {points: points.map(p => p.map(n => +n.toFixed(2)).join(',')).join(' '), ...extra}];
const round = (cx, cy, r, extra = {}) => ['circle', {cx, cy, r, ...extra}];
const turn = (points, degrees, c = 10) => points.map(([x, y]) => [c + (x - c) * Math.cos(degrees * rad) - (y - c) * Math.sin(degrees * rad), c + (x - c) * Math.sin(degrees * rad) + (y - c) * Math.cos(degrees * rad)]);
// Points inside a 20 mm square; the names say what the shape is.
export const SHAPE_POINTS = {
  triangle: [[10, 2], [18, 17], [2, 17]], triangle2: [[3, 3], [17, 17], [3, 17]], square: [[4, 4], [16, 4], [16, 16], [4, 16]], rectangle: [[1.5, 6], [18.5, 6], [18.5, 14.5], [1.5, 14.5]],
  quad: [[4, 3], [17, 6], [14, 17], [2, 14]], trapezoid: [[6, 5], [14, 5], [18.5, 16], [1.5, 16]], pentagon: [[10, 1.5], [18, 7.5], [15, 17], [5, 17], [2, 7.5]], hexagon: [[6, 3], [14, 3], [18.5, 10], [14, 17], [6, 17], [1.5, 10]],
};
const PLAIN = {
  circle: () => [round(10, 10, 8)], oval: () => [['ellipse', {cx: 10, cy: 10, rx: 8.8, ry: 5.5}]],
  // Not closed, or with a curved side, so not a polygon.
  open: () => [['polyline', {points: '13,4 3,4 3,16 17,16 17,9', fill: 'none'}]], curved: () => [['path', {d: 'M3 16 L3 5 L17 5 L17 16 Q10 9 3 16 Z'}]],
};
const shape = item => PLAIN[item.shape]?.() ?? [poly(turn(SHAPE_POINTS[item.shape], item.turn ?? 0))];
const icon = (item, size, {svg}) => { const root = svg(size, size, shape(item).map(([t, a]) => [t, {'stroke-width': .5, ...(item.dark ? {fill: '#bbb'} : {}), ...a}])); root.setAttribute('viewBox', '-2.5 -2.5 25 25'); return root; };
// Solids in simple parallel projection. width, height and depth are in millimetres.
const block = (w, h, d) => { const k = d * .45; return [poly([[.5, .5 + k + h], [.5 + w, .5 + k + h], [.5 + w, .5 + k], [.5, .5 + k]]), poly([[.5, .5 + k], [.5 + k, .5], [.5 + k + w, .5], [.5 + w, .5 + k]], {fill: '#eee'}), poly([[.5 + w, .5 + k], [.5 + w + k, .5], [.5 + w + k, .5 + h], [.5 + w, .5 + k + h]], {fill: '#ddd'})]; };
const SOLIDS = {
  cube: () => [18.5, 18.5, block(12, 12, 12)], cuboid: () => [25.5, 14.5, block(20, 9, 10)],
  ball: () => [17, 17, [round(8.5, 8.5, 8), ['path', {d: 'M.5 8.5 Q8.5 12.5 16.5 8.5', fill: 'none', 'stroke-width': .2, 'stroke-dasharray': '1 1'}]]],
  cylinder: () => [13, 19, [['path', {d: 'M.5 3.5 V15.5 A6 2.8 0 0 0 12.5 15.5 V3.5'}], ['ellipse', {cx: 6.5, cy: 3.5, rx: 6, ry: 2.8, fill: '#eee'}]]],
};
const solid = (item, {svg}) => { const [w, h, shapes] = SOLIDS[item.solid](); return svg(w, h, shapes); };
// Unit cubes at [x, y, z]: x to the right, y towards the back, z up. Every cube drawn from back to front.
const cubes = (cells, {svg}) => {
  const s = 7, k = 3.2, X = Math.max(...cells.map(c => c[0])) + 1, Y = Math.max(...cells.map(c => c[1])) + 1, Z = Math.max(...cells.map(c => c[2])) + 1;
  const drawn = [...cells].sort((a, b) => b[1] - a[1] || a[2] - b[2] || a[0] - b[0]).flatMap(([x, y, z]) => {
    const left = .5 + x * s + y * k, top = .5 + (Z - 1 - z) * s + (Y - y) * k;
    return [poly([[left, top], [left + s, top], [left + s, top + s], [left, top + s]]), poly([[left, top], [left + k, top - k], [left + k + s, top - k], [left + s, top]], {fill: '#eee'}), poly([[left + s, top], [left + s + k, top - k], [left + s + k, top - k + s], [left + s, top + s]], {fill: '#ccc'})];
  });
  return svg(X * s + Y * k + 1, Z * s + Y * k + 1, drawn);
};
const wedge = (c, r, from, to) => { const p = a => [c + r * Math.sin(a * rad), c - r * Math.cos(a * rad)], [x1, y1] = p(from), [x2, y2] = p(to); return `M${c} ${c} L${x1.toFixed(2)} ${y1.toFixed(2)} A${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z`; };
// whole: 'round', 'bar' or 'square'. sizes are the widths of the pieces (equal pieces when they are the same).
const parts = (item, {svg}) => {
  const total = item.sizes.reduce((a, b) => a + b, 0), fill = i => item.shaded.includes(i) ? '#aaa' : '#fff';
  if (item.whole === 'round') { let at = 0; return svg(25, 25, item.sizes.map((s, i) => { const from = at; at += s; return ['path', {d: wedge(12.5, 12, from / total * 360, at / total * 360), fill: fill(i)}]; })); }
  if (item.whole === 'grid') { const rows = 2, cols = item.sizes.length / rows; return svg(cols * 8 + 1, 17, item.sizes.map((_, i) => ['rect', {x: .5 + (i % cols) * 8, y: .5 + Math.floor(i / cols) * 8, width: 8, height: 8, fill: fill(i)}])); }
  const width = 48; let x = .5; return svg(width + 1, 11, item.sizes.map((s, i) => { const w = s / total * width, left = x; x += w; return ['rect', {x: +left.toFixed(2), y: .5, width: +w.toFixed(2), height: 10, fill: fill(i)}]; }));
};
const many = (el, items, draw) => el('div', 'math-shapes', ...items.map(item => el('div', 'math-shape-item', draw(item), item.label ? el('b', '', item.label) : null)));

export const FIGURES = {
  shapes: (f, tools) => many(tools.el, f.items, item => icon(item, f.items.length > 6 ? 13 : 18, tools)),
  // A picture put together from shapes placed at [x, y] with a size in millimetres.
  picture: (f, {svg}) => svg(f.width, f.height, f.items.flatMap(item => (item.shape === 'circle' ? [round(item.x + item.w / 2, item.y + item.h / 2, item.w / 2)] : [poly(item.shape === 'triangle' ? [[item.x + item.w / 2, item.y], [item.x + item.w, item.y + item.h], [item.x, item.y + item.h]] : [[item.x, item.y], [item.x + item.w, item.y], [item.x + item.w, item.y + item.h], [item.x, item.y + item.h]])]).map(([t, a]) => [t, {...a, 'stroke-width': .5}]))),
  // Shapes repeating in a row; null is a blank to fill in.
  pattern: (f, tools) => tools.el('div', 'math-shapes math-pattern', ...f.items.map(item => tools.el('div', 'math-shape-item', item ? icon(item, 13, tools) : tools.svg(13, 13, [['line', {x1: 1.5, y1: 11, x2: 11.5, y2: 11, 'stroke-width': .5}]])))),
  solids: (f, tools) => many(tools.el, f.items, item => solid(item, tools)),
  cubes: (f, tools) => many(tools.el, f.items, item => cubes(item.cells, tools)),
  // Sides with their lengths in centimetres written beside them.
  sides: (f, {svg}) => {
    const s = 34, pts = SHAPE_POINTS[f.shape].map(p => p.map(n => 9 + n / 20 * s)), c = 9 + s / 2;
    return svg(s + 18, s + 16, [poly(pts, {'stroke-width': .6}), ...pts.flatMap(([x, y], i) => { const [x2, y2] = pts[(i + 1) % pts.length], mx = (x + x2) / 2, my = (y + y2) / 2, d = Math.hypot(mx - c, my - c) || 1; return f.lengths[i] == null ? [] : [['text', {x: +(mx + (mx - c) / d * 6).toFixed(2), y: +(my + (my - c) / d * 4.5 + 1.2).toFixed(2), 'font-size': 3.4}, `${f.lengths[i]} 公分`]]; })]);
  },
  parts: (f, tools) => many(tools.el, f.items, item => parts(item, tools)),
  // Loose things to circle in groups.
  dots: (f, {svg, repeat}) => svg(Math.min(f.count, f.cols) * 7 + 1, Math.ceil(f.count / f.cols) * 7 + 1, repeat(f.count, i => round((i % f.cols) * 7 + 4, Math.floor(i / f.cols) * 7 + 4, 2.4, {fill: '#ddd'}))),
};
export const FIGURE_NAMES = {shapes: '幾個形狀', picture: '用形狀拼成的圖', pattern: '排成一列的形狀', solids: '幾個立體形體', cubes: '堆起來的正方體積木', sides: '標出邊長的圖形', parts: '分成幾份的圖形', dots: '排好的圓圈'};
