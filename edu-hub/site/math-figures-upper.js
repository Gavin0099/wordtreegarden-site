import {FIGURES as upperFigures, FIGURE_NAMES as upperNames} from './math-upper-questions.js';
// Figures for grades 3 and 4. Sizes are in millimetres; lengths, angles and scales are drawn true.
const rad = Math.PI / 180, fix = n => +n.toFixed(2);
const line = (x1, y1, x2, y2, extra = {}) => ['line', {x1: fix(x1), y1: fix(y1), x2: fix(x2), y2: fix(y2), ...extra}];
const text = (x, y, value, size = 3.6, extra = {}) => ['text', {x: fix(x), y: fix(y), 'font-size': size, ...extra}, value];
const poly = (points, extra = {}) => ['polygon', {points: points.map(p => p.map(fix).join(',')).join(' '), ...extra}];
const FRACTION = /^\[(?:(\d+) )?(\d+)\/(\d+)\]$/;
// A label at (x, y); '[3/4]' and '[1 3/4]' are drawn as stacked fractions.
const label = (x, y, value, size = 3.6) => {
  const m = FRACTION.exec(String(value));
  if (!m) return [text(x, y, value, size)];
  const w = size * .32 * Math.max(m[2].length, m[3].length) + .5, cx = m[1] ? x + size * .35 : x;
  return [...(m[1] ? [text(cx - w - size * .4, y + size * .5, m[1], size)] : []), text(cx, y, m[2], size * .85), line(cx - w, y + size * .22, cx + w, y + size * .22, {'stroke-width': .25}), text(cx, y + size * 1.05, m[3], size * .85)];
};
const many = (el, items, draw) => el('div', 'math-shapes', ...items.map(item => el('div', 'math-shape-item', draw(item), item.label ? el('b', '', item.label) : null)));
// Direction of an angle in degrees, counterclockwise from the right.
const dir = (deg, r) => [r * Math.cos(deg * rad), -r * Math.sin(deg * rad)];
const arc = (cx, cy, r, from, to) => { const [x1, y1] = dir(from, r), [x2, y2] = dir(to, r); return ['path', {d: `M${fix(cx + x1)} ${fix(cy + y1)} A${r} ${r} 0 ${to - from > 180 ? 1 : 0} 0 ${fix(cx + x2)} ${fix(cy + y2)}`, fill: 'none', 'stroke-width': .25}]; };
const bounds = points => [0, 1].map(i => [Math.min(...points.map(p => p[i])), Math.max(...points.map(p => p[i]))]);

const angle = (item, {svg}) => {
  const arm = item.arm ?? 18, turn = item.turn ?? 0, ends = [dir(turn, arm), dir(turn + item.degrees, arm)], r = 4.5, [[x0, x1], [y0, y1]] = bounds([[0, 0], [-r, 0], [r, 0], [0, -r], [0, r], ...ends]), cx = 1 - x0, cy = 1 - y0;
  return svg(fix(x1 - x0 + 2), fix(y1 - y0 + 2), [...(item.arc === false ? [] : [item.degrees === 360 ? ['circle', {cx: fix(cx), cy: fix(cy), r, fill: 'none', 'stroke-width': .25}] : arc(cx, cy, r, turn, turn + item.degrees)]), ...ends.map(([x, y]) => line(cx, cy, cx + x, cy + y, {'stroke-width': .5, 'stroke-linecap': 'round'}))]);
};
const protractor = (f, {svg}) => {
  const R = 40, cx = 45, cy = 45, shapes = [['path', {d: `M${cx - R} ${cy} A${R} ${R} 0 0 1 ${cx + R} ${cy} Z`, 'stroke-width': .35}]];
  for (let d = 0; d <= 180; d++) { const long = d % 10 === 0 ? 4 : d % 5 === 0 ? 3 : 1.8, [x1, y1] = dir(d, R), [x2, y2] = dir(d, R - long); shapes.push(line(cx + x1, cy + y1, cx + x2, cy + y2, {'stroke-width': d % 10 ? .12 : .25})); }
  for (let d = 0; d <= 180; d += 10) { const [x, y] = dir(d, R - 6.2), [u, v] = dir(d, R - 11.2); shapes.push(text(cx + x, cy + y + (d % 180 ? .8 : -.6), 180 - d, 2.5), text(cx + u, cy + v + (d % 180 ? .8 : -.6), d, 2.5)); }
  for (const d of [f.from, f.to]) { const [x, y] = dir(d, 44); shapes.push(line(cx, cy, cx + x, cy + y, {'stroke-width': .7})); }
  return svg(90, 47, [...shapes, ['circle', {cx, cy, r: .7, fill: '#000'}]]);
};
// points in mm. sides: [{at, text}] names side at -> at + 1; ticks: [[at, count]] marks equal sides; right: corners with a right angle; angles: [{at, text}].
const polygon = (item, {svg}) => {
  const p = item.points, n = p.length, [[x0, x1], [y0, y1]] = bounds(p), pad = item.sides?.length ? Math.max(11, ...item.sides.map(s => String(s.text).length * 2.3 + 3)) : 1.5, padY = item.sides?.length ? 5.5 : 1.5, q = p.map(([x, y]) => [x - x0 + pad, y - y0 + padY]), shapes = [poly(q, {'stroke-width': .5, ...(item.fill ? {fill: '#e6e6e6'} : {})})];
  const area = q.reduce((s, [x, y], i) => { const [u, v] = q[(i + 1) % n]; return s + x * v - u * y; }, 0), unit = (a, b) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / d, (b[1] - a[1]) / d]; };
  const outside = i => { const [ux, uy] = unit(q[i], q[(i + 1) % n]); return area > 0 ? [uy, -ux] : [-uy, ux]; }, mid = i => [0, 1].map(k => (q[i][k] + q[(i + 1) % n][k]) / 2);
  for (const {at, text: value, inside} of item.sides ?? []) { const [mx, my] = mid(at), [ox, oy] = outside(at).map(v => inside ? -v : v), wide = String(value).length * 1.15 + (Math.abs(ox * oy) > .1 ? 1.8 : 0); shapes.push(text(mx + ox * (1.5 + Math.abs(ox) * wide), my + oy * 3 + 1.2, value, 3.3)); }
  for (const [at, count] of item.ticks ?? []) { const [mx, my] = mid(at), [ox, oy] = outside(at); for (let k = 0; k < count; k++) { const s = (k - (count - 1) / 2) * 1.1; shapes.push(line(mx - oy * s - ox * 1.3, my + ox * s - oy * 1.3, mx - oy * s + ox * 1.3, my + ox * s + oy * 1.3, {'stroke-width': .35})); } }
  for (const at of item.right ?? []) { const [ax, ay] = unit(q[at], q[(at + n - 1) % n]), [bx, by] = unit(q[at], q[(at + 1) % n]), [x, y] = q[at], s = 2.4; shapes.push(['polyline', {points: [[x + ax * s, y + ay * s], [x + (ax + bx) * s, y + (ay + by) * s], [x + bx * s, y + by * s]].map(v => v.map(fix).join(',')).join(' '), fill: 'none', 'stroke-width': .3}]); }
  for (const {at, text: value} of item.angles ?? []) { const [ax, ay] = unit(q[at], q[(at + n - 1) % n]), [bx, by] = unit(q[at], q[(at + 1) % n]), d = Math.hypot(ax + bx, ay + by) || 1; shapes.push(text(q[at][0] + (ax + bx) / d * 6.5, q[at][1] + (ay + by) / d * 5.5 + 1.1, value, 3)); }
  return svg(fix(x1 - x0 + pad * 2), fix(y1 - y0 + padY * 2), shapes);
};
// A name stands just past the end of its line.
const past = ({from: [a, b], to: [c, d]}) => { const n = Math.hypot(c - a, d - b) || 1; return [(c - a) / n * 3, (d - b) / n * 3 + 1.3]; };
// Straight lines drawn inside a width x height box. right: [[x, y, angle]] draws a right-angle mark turned by angle.
const lines = (item, {svg}) => svg(item.width + 6, item.height + 6, [...item.lines.flatMap(l => [line(l.from[0] + 3, l.from[1] + 3, l.to[0] + 3, l.to[1] + 3, {'stroke-width': .5}), ...(l.name ? [text(l.to[0] + 3 + (l.dx ?? past(l)[0]), l.to[1] + 3 + (l.dy ?? past(l)[1]), l.name, 3.6)] : [])]),
  ...(item.right ?? []).map(([x, y, turn]) => ['polyline', {points: [dir(turn, 2.4), [0, 1].map(i => dir(turn, 2.4)[i] + dir(turn + 90, 2.4)[i]), dir(turn + 90, 2.4)].map(([u, v]) => `${fix(x + 3 + u)},${fix(y + 3 + v)}`).join(' '), fill: 'none', 'stroke-width': .3}])]);
// lines: {kind: 'radius' | 'diameter' | 'chord', angle, to?, name?}; a name stands at the outer end of the line.
const circle = (item, {svg}) => {
  const r = item.r, c = r + 5, end = (deg, d = r) => { const [x, y] = dir(deg, d); return [c + x, c + y]; };
  return svg(2 * c, 2 * c, [['circle', {cx: c, cy: c, r, 'stroke-width': .45}], ...(item.center === false ? [] : [['circle', {cx: c, cy: c, r: .6, fill: '#000'}]]),
    ...(item.lines ?? []).flatMap(l => { const a = end(l.angle), b = l.kind === 'radius' ? [c, c] : l.kind === 'diameter' ? end(l.angle + 180) : end(l.to), [x, y] = end(l.angle, r + 2.8); return [line(...a, ...b, {'stroke-width': .5}), ...(l.name ? [text(x, y + 1.2, l.name, 3.4)] : [])]; }),
    ...(item.text ? [text(c, c + r * .5, item.text, 3.4)] : [])]);
};
// A measuring cup: `max` at the top mark, a small mark every `step`, a number every `major`.
const beaker = (item, {svg}) => {
  const h = 36, w = 17, top = 5, y = v => top + h - v / item.max * h, shapes = [['rect', {x: 1, y: fix(y(item.amount)), width: w, height: fix(item.amount / item.max * h), fill: '#ddd', stroke: 'none'}], line(1, y(item.amount), 1 + w, y(item.amount), {'stroke-width': .5}), ['polyline', {points: `1,1 1,${top + h} ${1 + w},${top + h} ${1 + w},1`, fill: 'none', 'stroke-width': .5}]];
  for (let v = item.step; v <= item.max; v += item.step) { const long = v % item.major === 0; shapes.push(line(1 + w, y(v), 1 + w - (long ? 5 : 3), y(v), {'stroke-width': long ? .35 : .2})); if (long) shapes.push(text(w + 2.5, y(v) + 1.1, v, 3.2, {'text-anchor': 'start'})); }
  return svg(w + 14, top + h + 2, [...shapes, text(w + 2.5, top + h + .6, '毫升', 2.8, {'text-anchor': 'start'})]);
};
// A kitchen scale: 0 at the top, one full turn is `max` grams.
const dial = (item, {svg}) => {
  const c = 18, at = (v, r) => { const a = v / item.max * 360; return [c + r * Math.sin(a * rad), c - r * Math.cos(a * rad)]; }, shapes = [['circle', {cx: c, cy: c, r: 17.5, 'stroke-width': .5}]];
  for (let v = 0; v < item.max; v += item.step) { const long = v % item.major === 0; shapes.push(line(...at(v, 17), ...at(v, long ? 14.6 : 15.7), {'stroke-width': long ? .35 : .18})); if (long) { const [x, y] = at(v, 11.8); shapes.push(text(x, y + 1, v, 2.7)); } }
  const [x, y] = at(item.value, 14.2);
  return svg(36, 36, [...shapes, line(c, c, x, y, {'stroke-width': .7}), ['circle', {cx: c, cy: c, r: .9, fill: '#000'}], text(c, c + 5.5, '公克', 2.6), text(c, c - 4, `秤量 ${item.max}`, 2.2)]);
};
// Bar or line chart. value null leaves an empty place for the child to draw. start > 0 is shown with a break mark.
const chart = (f, bars, {el, svg}) => {
  const start = f.start ?? 0, rows = (f.max - start) / f.step, h = Math.min(55, Math.max(30, rows * 5)), gap = f.items.length > 7 ? 12 : 15, left = 13, top = 9, w = gap * f.items.length, base = top + h, y = v => base - (v - start) / (f.max - start) * h, x = i => left + gap * (i + .5), shapes = [];
  for (let i = 0; i <= rows; i++) { const v = start + i * f.step; shapes.push(line(left, y(v), left + w, y(v), {'stroke-width': i ? .15 : .4}), text(left - 1.2, y(v) + 1.1, i === 0 && start ? '' : v, 3, {'text-anchor': 'end'})); }
  if (start) shapes.push(text(left - 1.2, base + 3.6, 0, 3, {'text-anchor': 'end'}), ['polyline', {points: `${left},${base} ${left - 1.5},${base + 1} ${left + 1.5},${base + 2} ${left},${base + 3}`, fill: 'none', 'stroke-width': .3}]);
  shapes.push(line(left, top - 2, left, base, {'stroke-width': .4}), text(left - 1, top - 4.6, `（${f.unit}）`, 2.8));
  f.items.forEach((item, i) => { shapes.push(text(x(i), base + 4.2, item.label, 3.1)); if (bars && item.value !== null) shapes.push(['rect', {x: fix(x(i) - 3.5), y: fix(y(item.value)), width: 7, height: fix(base - y(item.value)), fill: '#bbb'}]); });
  if (!bars) { const known = f.items.map((item, i) => [x(i), y(item.value ?? start), item.value]).filter(p => p[2] !== null); shapes.push(['polyline', {points: known.map(p => `${fix(p[0])},${fix(p[1])}`).join(' '), fill: 'none', 'stroke-width': .5}], ...known.map(p => ['circle', {cx: fix(p[0]), cy: fix(p[1]), r: .9, fill: '#000'}])); }
  return el('div', 'math-chart', el('b', '', f.title), svg(left + w + 2, base + 6, shapes));
};

export const FIGURES = {
  ...upperFigures,
  // `ticks` equal steps on a line `width` wide; at: position in steps. marks are arrows above the line with a name.
  numberline: (f, {svg}) => { const w = f.width ?? 150, x = at => 6 + at / f.ticks * w; return svg(w + 14, 21, [line(3, 10, w + 12, 10, {'stroke-width': .4}), poly([[w + 13, 10], [w + 10.5, 9], [w + 10.5, 11]], {fill: '#000'}), ...Array.from({length: f.ticks + 1}, (_, i) => line(x(i), 8.6, x(i), 11.4, {'stroke-width': .3})), ...f.labels.flatMap(l => label(x(l.at), 15.2, l.text, 3.5)), ...(f.marks ?? []).flatMap(m => [line(x(m.at), 5, x(m.at), 9.2, {'stroke-width': .4}), poly([[x(m.at), 9.8], [x(m.at) - .9, 8], [x(m.at) + .9, 8]], {fill: '#000'}), text(x(m.at), 4, m.text, 3.6)])]); },
  // Wholes cut into `of` equal pieces; `shaded` pieces are grey, counted over all wholes.
  fractionbars: (f, {el, svg}) => el('div', 'math-stack', ...f.items.map(item => el('div', '', el('b', '', item.label ?? ''), svg(item.wholes * 52 + 1, 9, Array.from({length: item.wholes * item.of}, (_, i) => { const each = 48 / item.of; return ['rect', {x: fix(.5 + Math.floor(i / item.of) * 52 + i % item.of * each), y: .5, width: fix(each), height: 8, fill: i < item.shaded ? '#aaa' : '#fff'}]; }))))),
  fractioncircles: (f, {el, svg}) => many(el, f.items, item => svg(item.wholes * 24, 24, Array.from({length: item.wholes * item.of}, (_, i) => { const c = 12 + Math.floor(i / item.of) * 24, k = i % item.of, a = 90 - k * 360 / item.of, b = a - 360 / item.of, [x1, y1] = dir(a, 11), [x2, y2] = dir(b, 11); return ['path', {d: `M${c} 12 L${fix(c + x1)} ${fix(12 + y1)} A11 11 0 ${item.of < 2 ? 1 : 0} 1 ${fix(c + x2)} ${fix(12 + y2)} Z`, fill: i < item.shaded ? '#aaa' : '#fff'}]; }))),
  // Ten by ten squares; one square is 0.01.
  hundred: (f, {el, svg}) => many(el, f.items, item => svg(31, 31, Array.from({length: 100}, (_, i) => ['rect', {x: .5 + Math.floor(i / 10) * 3, y: .5 + i % 10 * 3, width: 3, height: 3, 'stroke-width': .15, fill: i < item.shaded ? '#aaa' : '#fff'}]))),
  // Real size. from and to are whole centimetres; each item lies above the ruler from item.from to item.to millimetres.
  mmruler: (f, {svg}) => { const x = mm => 4 + mm - f.from * 10, w = (f.to - f.from) * 10, n = f.items.length, top = n * 7 + 1; return svg(w + 8, top + 13, [...f.items.flatMap((item, i) => [['rect', {x: x(item.from), y: 1 + i * 7, width: item.to - item.from, height: 4.5, fill: '#ddd'}], text(x((item.from + item.to) / 2), 4.4 + i * 7, item.label, 3)]), ...f.items.flatMap((item, i) => [item.from, item.to].map(mm => line(x(mm), 5.5 + i * 7, x(mm), top, {'stroke-width': .15, 'stroke-dasharray': '.8 .8'}))), ['rect', {x: 1, y: top, width: w + 6, height: 12}], ...Array.from({length: w + 1}, (_, i) => line(4 + i, top, 4 + i, top + (i % 10 ? i % 5 ? 2.5 : 3.7 : 5), {'stroke-width': i % 10 ? .13 : .25})), ...Array.from({length: f.to - f.from + 1}, (_, i) => text(4 + i * 10, top + 9, f.from + i, 3.4))]); },
  angles: (f, tools) => many(tools.el, f.items, item => angle(item, tools)),
  protractor: (f, tools) => protractor(f, tools),
  polygons: (f, tools) => many(tools.el, f.items, item => polygon(item, tools)),
  lines: (f, tools) => many(tools.el, f.items, item => lines(item, tools)),
  circles: (f, tools) => many(tools.el, f.items, item => circle(item, tools)),
  beakers: (f, tools) => many(tools.el, f.items, item => beaker(item, tools)),
  scales: (f, tools) => many(tools.el, f.items, item => dial(item, tools)),
  barchart: (f, tools) => chart(f, true, tools),
  linechart: (f, tools) => chart(f, false, tools),
  // Places on one road; texts[i] is written between places i and i + 1, whose drawn distance follows sizes[i].
  route: (f, {svg}) => { const total = f.sizes.reduce((a, b) => a + b, 0), w = 140; let at = 14; const x = [at, ...f.sizes.map(s => at += s / total * w)]; return svg(w + 28, 19, [line(x[0], 9, x.at(-1), 9, {'stroke-width': .6}), ...x.flatMap((v, i) => [['circle', {cx: fix(v), cy: 9, r: 1.3, fill: '#000'}], text(v, 15.5, f.places[i], 3.6)]), ...f.texts.map((t, i) => text((x[i] + x[i + 1]) / 2, 6, t, 3.3))]); },
  // Bar model for a word problem: every row is a row of boxes with a text; sizes give the drawn widths.
  tape: (f, {el, svg}) => { const widest = Math.max(...f.rows.map(r => r.parts.reduce((a, p) => a + p.size, 0))); return el('div', 'math-stack', ...f.rows.map(r => { let x = .5; return el('div', '', el('b', '', r.label), svg(121, 10, r.parts.flatMap(p => { const w = p.size / widest * 120, left = x; x += w; return [['rect', {x: fix(left), y: .5, width: fix(w), height: 9, fill: p.shade ? '#ddd' : '#fff'}], text(left + w / 2, 6.2, p.text ?? '', 3.5)]; }))); })); },
  // Squares on a grid; dark squares are grey. For growing patterns, areas and nets.
  tilepattern: (f, {el, svg}) => many(el, f.items, item => { const all = [...item.cells, ...(item.dark ?? []), ...(item.half ?? [])], s = item.size ?? 5, cols = Math.max(...all.map(c => c[0])) + 1, rows = Math.max(...all.map(c => c[1])) + 1, box = fill => ([c, r]) => ['rect', {x: .5 + c * s, y: .5 + r * s, width: s, height: s, fill}]; return svg(cols * s + 1, rows * s + 1, [...item.cells.map(box('#fff')), ...(item.dark ?? []).map(box('#999')), ...(item.half ?? []).map(([c, r]) => ['path', {d: `M${.5 + c * s} ${.5 + r * s}v${s}h${s}z`, fill: '#fff'}])]); }),
};
export const FIGURE_NAMES = {...upperNames, numberline: '數線', fractionbars: '平分的長條圖', fractioncircles: '平分的圓形圖', hundred: '百格圖', mmruler: '有毫米刻度的尺', angles: '角', protractor: '量角器', polygons: '平面圖形', lines: '直線圖', circles: '圓', beakers: '量杯', scales: '秤面', barchart: '長條圖', linechart: '折線圖', route: '路線圖', tape: '線段圖', tilepattern: '方格排列圖'};
