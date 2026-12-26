// Figures for the grade 5–6 candidates, drawn to scale. Sizes in the data are the printed measures; coordinates here are millimetres.
const words = (x, y, text, anchor = 'middle', size = 3.6) => ['text', {x, y, 'font-size': size, 'text-anchor': anchor}, text];
const line = (x1, y1, x2, y2, extra = {}) => ['line', {x1, y1, x2, y2, ...extra}];
const poly = (points, extra = {}) => ['polygon', {points: points.map(p => p.join(',')).join(' '), ...extra}];
const HIDDEN = {'stroke-dasharray': '1 1', 'stroke-width': .2};
export const GRID = '#c4c4c4';

// Solids for a row of pictures, each in a 24 × 24 mm box.
const SOLIDS = {
  cuboid: [poly([[2, 9], [17, 9], [17, 22], [2, 22]]), poly([[2, 9], [7, 4], [22, 4], [17, 9]]), poly([[17, 9], [22, 4], [22, 17], [17, 22]]), line(7, 4, 7, 17, HIDDEN), line(7, 17, 22, 17, HIDDEN), line(7, 17, 2, 22, HIDDEN)],
  triprism: [poly([[3, 6], [21, 6], [21, 21], [3, 21]], {fill: 'none', stroke: 'none'}), poly([[3, 5], [21, 5], [14, 9]]), poly([[3, 5], [14, 9], [14, 22], [3, 18]]), poly([[14, 9], [21, 5], [21, 18], [14, 22]]), line(3, 18, 21, 18, HIDDEN)],
  pentaprism: [poly([[2, 5], [9, 2], [20, 4], [21, 7], [9, 9]]), poly([[2, 5], [9, 9], [9, 22], [2, 18]]), poly([[9, 9], [21, 7], [21, 20], [9, 22]]), line(9, 2, 9, 9, HIDDEN), line(9, 15, 2, 18, HIDDEN), line(9, 15, 20, 17, HIDDEN), line(20, 17, 21, 20, HIDDEN), line(20, 7.2, 20, 17, HIDDEN), line(9, 9, 9, 15, HIDDEN)],
  pyramid: [poly([[12, 2], [2, 18], [15, 22]]), poly([[12, 2], [15, 22], [22, 16]]), line(2, 18, 9, 13, HIDDEN), line(9, 13, 22, 16, HIDDEN), line(12, 2, 9, 13, HIDDEN)],
  tripyramid: [poly([[11, 2], [2, 18], [14, 22]]), poly([[11, 2], [14, 22], [22, 16]]), line(2, 18, 22, 16, HIDDEN)],
  cylinder: [['path', {d: 'M4 5V19A8 3 0 0 0 20 19V5'}], ['ellipse', {cx: 12, cy: 5, rx: 8, ry: 3}], ['path', {d: 'M4 19A8 3 0 0 1 20 19', fill: 'none', ...HIDDEN}]],
  cone: [['path', {d: 'M12 2L4 19A8 3 0 0 0 20 19Z'}], ['path', {d: 'M4 19A8 3 0 0 1 20 19', fill: 'none', ...HIDDEN}]],
  sphere: [['circle', {cx: 12, cy: 12, r: 10}], ['path', {d: 'M2 12A10 3.4 0 0 0 22 12', fill: 'none', 'stroke-width': .2}], ['path', {d: 'M2 12A10 3.4 0 0 1 22 12', fill: 'none', ...HIDDEN}]],
};

export const FIGURES = {
  // angle: 30–330 degrees, never 180. radius: text such as '6 公分' (optional). turn: write the angle inside. whole: dash the rest of the circle.
  sector({angle, radius, turn, whole}, {svg}) {
    const r = 21, turnOf = Math.min(angle, 180) * Math.PI / 180, full = whole || angle > 180;
    const cx = full ? r + 3 : 3 + Math.max(0, -r * Math.cos(turnOf)), cy = full || angle >= 90 ? r + 2 : 2 + r * Math.sin(turnOf), at = (a, d) => [+(cx + d * Math.cos(a * Math.PI / 180)).toFixed(2), +(cy - d * Math.sin(a * Math.PI / 180)).toFixed(2)], [x, y] = at(angle, r);
    const [tx, ty] = at(angle / 2, angle < 50 ? 15 : angle < 90 ? 11 : 8), shapes = [];
    if (whole) shapes.push(['circle', {cx, cy, r, ...HIDDEN}]);
    shapes.push(['path', {d: `M${cx} ${cy}L${cx + r} ${cy}A${r} ${r} 0 ${angle > 180 ? 1 : 0} 0 ${x} ${y}Z`, fill: '#eee', 'stroke-width': .4}]);
    if (turn) shapes.push(words(tx, ty + 1.3, `${angle}°`));
    if (radius) shapes.push(words(cx + r / 2 + 1, cy + 4.6, `半徑 ${radius}`));
    return svg(cx + r + 6, full ? cy + r + 2 : cy + 7, shapes);
  },
  // A lattice of cols × rows squares, 5 mm each; points are lattice points, y counted downwards from the top.
  // shapes: [{points, name?, fill?}]; marks: [{at, text, side}] named points, side 'l' writes the name on the left; axis: [[x, y], [x, y]] a dashed line; note: what one square stands for.
  gridfigure({cols, rows, shapes = [], marks = [], axis, note}, {svg}) {
    const s = 5, p = ([x, y]) => [2 + x * s, 2 + y * s], out = [];
    for (let i = 0; i <= cols; i++) out.push(line(2 + i * s, 2, 2 + i * s, 2 + rows * s, {stroke: GRID, 'stroke-width': .15}));
    for (let i = 0; i <= rows; i++) out.push(line(2, 2 + i * s, 2 + cols * s, 2 + i * s, {stroke: GRID, 'stroke-width': .15}));
    for (const {points, name, fill} of shapes) {
      out.push(poly(points.map(p), {fill: fill ? '#ddd' : 'none', 'stroke-width': .5}));
      if (name) { const xs = points.map(q => q[0]), low = Math.max(...points.map(q => q[1])); out.push(words(2 + (Math.min(...xs) + Math.max(...xs)) / 2 * s, 2 + low * s + 4.2, name, 'middle', 3.8)); }
    }
    if (axis) { const [a, b] = axis.map(p); out.push(line(a[0], a[1], b[0], b[1], {'stroke-width': .5, 'stroke-dasharray': '2.2 1'})); }
    for (const {at, text, side} of marks) { const [x, y] = p(at); out.push(['circle', {cx: x, cy: y, r: .8, fill: '#000'}], words(x + (side === 'l' ? -1.6 : 1.6), y + 1.2, text, side === 'l' ? 'end' : 'start', 3.4)); }
    if (note) out.push(words(2, 2 + rows * s + 8.6, note, 'start', 3.4));
    return svg(4 + cols * s, 4 + rows * s + (note ? 9 : shapes.some(x => x.name) ? 3 : 0), out);
  },
  // Length w, depth d and height h in one unit; texts are what is written ('' leaves a side unmarked).
  // open: a box without a lid, so the inside walls show through the top.
  cuboidfigure({w, d, h, texts, open}, {svg}) {
    const k = Math.min(46 / (w + d * .5), 34 / (h + d * .5), 7), [W, H, D] = [w * k, h * k, d * k * .5], x = 20, y = 3 + D;
    const n = (...a) => a.map(v => +v.toFixed(2));
    return svg(W + D + 42, H + D + 11, [
      poly([n(x, y), n(x + W, y), n(x + W, y + H), n(x, y + H)]), poly([n(x, y), n(x + D, y - D), n(x + D + W, y - D), n(x + W, y)], {fill: open ? 'none' : '#eee'}), poly([n(x + W, y), n(x + W + D, y - D), n(x + W + D, y - D + H), n(x + W, y + H)], {fill: '#ddd'}),
      line(...n(x + D, y - D, x + D, y - D + H), HIDDEN), line(...n(x + D, y - D + H, x + D + W, y - D + H), HIDDEN), line(...n(x + D, y - D + H, x, y + H), HIDDEN),
      ...open ? [poly([n(x, y), n(x + D, y - D), n(x + D, y - D + Math.min(H, D)), n(x + Math.min(H, D), y)], {fill: '#ccc'}), ...H < D ? [line(...n(x + D, y - D + H, x + W + D - H, y - D + H))] : []] : [],
      ...texts[0] ? [words(x + W / 2, y + H + 5, texts[0])] : [], ...texts[1] ? [words(x + W + D / 2 + 2.5, y + H - D / 2 + 4, texts[1], 'start')] : [], ...texts[2] ? [words(x - 1.5, y + H / 2 + 1.2, texts[2], 'end')] : []]);
  },
  // A prism lying on its side: the front face is a right triangle with legs a (level) and b (upright); long is the length of the prism.
  triprismfigure({a, b, long, texts}, {svg}) {
    const k = Math.min(30 / a, 30 / b, 34 / long, 7), [A, B, L] = [a * k, b * k, long * k], [dx, dy] = [L * .8, L * .4], x = 20, y = 4 + B + dy, n = (...v) => v.map(q => +q.toFixed(2));
    return svg(A + dx + 44, B + dy + 11, [
      poly([n(x, y - B), n(x + dx, y - B - dy), n(x + A + dx, y - dy), n(x + A, y)], {fill: '#ddd'}), poly([n(x, y), n(x + A, y), n(x, y - B)]), ['path', {d: `M${x} ${+(y - 2).toFixed(2)}h2v2`, fill: 'none'}],
      line(...n(x, y, x + dx, y - dy), HIDDEN), line(...n(x + dx, y - dy, x + dx, y - B - dy), HIDDEN), line(...n(x + dx, y - dy, x + A + dx, y - dy), HIDDEN),
      ...texts[0] ? [words(x + A / 2, y + 5, texts[0])] : [], ...texts[1] ? [words(x - 1.5, y - B / 2 + 1.2, texts[1], 'end')] : [], ...texts[2] ? [words(x + A + dx / 2 + 2, y - dy / 2 + 4.5, texts[2], 'start')] : []]);
  },
  // r: radius, h: height, in one unit. by: 'r' or 'd' says which one is drawn and named by texts[0]; texts[1] is the height.
  cylinderfigure({r, h, by, texts}, {svg}) {
    const k = Math.min(20 / r, 32 / h, 8), [R, H] = [r * k, h * k], e = R * .3, cx = Math.max(R + 4, [...texts[0]].length * 1.7), top = e + 8, n = v => +v.toFixed(2);
    return svg(n(cx + R + 26), H + 2 * e + 10, [
      ['path', {d: `M${n(cx - R)} ${n(top)}V${n(top + H)}A${n(R)} ${n(e)} 0 0 0 ${n(cx + R)} ${n(top + H)}V${n(top)}`}], ['ellipse', {cx: n(cx), cy: n(top), rx: n(R), ry: n(e), fill: '#eee'}], ['path', {d: `M${n(cx - R)} ${n(top + H)}A${n(R)} ${n(e)} 0 0 1 ${n(cx + R)} ${n(top + H)}`, fill: 'none', ...HIDDEN}],
      line(n(by === 'd' ? cx - R : cx), n(top), n(cx + R), n(top), {'stroke-width': .4}), ['circle', {cx: n(cx), cy: n(top), r: .6, fill: '#000'}],
      words(n(cx), n(top - e - 1.6), texts[0]), ...texts[1] ? [words(n(cx + R + 1.8), n(top + H / 2 + 1.2), texts[1], 'start')] : []]);
  },
  // kind 'circle': one circle with its radius or diameter; 'insquare': a square with the largest circle inside, the corners shaded;
  // 'ring': a ring between two circles; 'track': a rectangle with a half circle at each end. Sizes in one unit, texts are what is written.
  circlefigure({kind, r, inner, long, by, texts}, {svg}) {
    if (kind === 'track') {
      const k = Math.min(60 / (long + 2 * r), 15 / r), [L, R] = [long * k, r * k], x = 3 + R, y = 7, n = v => +v.toFixed(2);
      return svg(n(L + 2 * R + 30), n(2 * R + 14), [['path', {d: `M${n(x)} ${y}H${n(x + L)}A${n(R)} ${n(R)} 0 0 1 ${n(x + L)} ${n(y + 2 * R)}H${n(x)}A${n(R)} ${n(R)} 0 0 1 ${n(x)} ${y}Z`, 'stroke-width': .5}],
        line(n(x), y, n(x), n(y + 2 * R), HIDDEN), line(n(x + L), y, n(x + L), n(y + 2 * R), HIDDEN), words(n(x + L / 2), y - 1.6, texts[0]), words(n(x + L - 1.6), n(y + R + 1.2), texts[1], 'end')]);
    }
    const [c, R] = [24, 20], round = (radius, extra = {}) => ['circle', {cx: c, cy: c, r: +radius.toFixed(2), 'stroke-width': .4, ...extra}], dot = ['circle', {cx: c, cy: c, r: .6, fill: '#000'}];
    if (kind === 'insquare') return svg(48, 51, [poly([[4, 4], [44, 4], [44, 44], [4, 44]], {fill: '#ccc', 'stroke-width': .4}), round(R), words(c, 49.3, texts[0])]);
    if (kind === 'ring') { const q = R * inner / r; return svg(80, 51, [round(R, {fill: '#ccc'}), round(q), dot, line(c, c, +(c + q).toFixed(2), c, {'stroke-width': .4}), line(c, c, c, c + R, {'stroke-width': .4}), line(c + q / 2, c, 48, 12, {'stroke-width': .15}), line(c, c + R - 1, 48, 40, {'stroke-width': .15}), words(49, 13, texts[0], 'start'), words(49, 41.2, texts[1], 'start')]); }
    return svg(48, 48, [round(R), dot, line(by === 'd' ? c - R : c, c, c + R, c, {'stroke-width': .4}), words(by === 'd' ? c : c + R / 2, c - 1.6, texts[0])]);
  },
  // items: [{solid, label}], solid is a name in SOLIDS.
  solidrow({items}, {svg}) {
    const shift = (n, [tag, a, text]) => tag === 'polygon' ? [tag, {...a, points: a.points.split(' ').map(p => { const [x, y] = p.split(','); return `${+x + n},${y}`; }).join(' ')}, text]
      : tag === 'line' ? [tag, {...a, x1: a.x1 + n, x2: a.x2 + n}] : tag === 'path' ? [tag, {...a, transform: `translate(${n} 0)`}] : [tag, {...a, cx: a.cx + n}];
    return svg(items.length * 30, 30, items.flatMap(({solid, label}, i) => [...SOLIDS[solid].map(x => shift(i * 30 + 3, x)), words(i * 30 + 15, 28.6, label)]));
  },
};
export const FIGURE_NAMES = {sector: '扇形', gridfigure: '方格圖', cuboidfigure: '標有長度的長方體', triprismfigure: '標有長度的三角柱', cylinderfigure: '標有長度的圓柱', circlefigure: '標有長度的圓形圖形', solidrow: '幾個立體圖形'};
