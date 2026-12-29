import {R5_TEMPLATES} from './math-upper-r5.js';
import {R6_TEMPLATES} from './math-upper-r6.js';
// 五、六年級離線候選（Issue #152 R3-S04）：不在正式題庫、不會發布，未經教師審閱。說明見 docs/math-300/G56-CANDIDATES.md。
import {TEMPLATES as five} from './math-upper-five.js';
import {TEMPLATES as six} from './math-upper-six.js';
import {FIGURES as shapes, FIGURE_NAMES as names} from './math-upper-figures.js';
import {q, revised, gcd, claim, share, unlike, top, EQUAL, only, pictured, numberItem, wordItem, numbersItem, fracItem, F, KIDS, steps, twoSteps, until, sum} from './math-upper-kit.js';

const fractions = [
  revised(2, 'e-fracunlike-b1', 'basic', ['N-5-4'], '異分母分數相加並進位', rng => {
    const x = unlike(rng, (x, p, r) => p + r > x.m), p = top(x), r = x.c * x.m / x.d;
    return only(fracItem(`${F(x.a, x.b)} ＋ ${F(x.c, x.d)} ＝？`, 'fraction', {numerator: p + r, denominator: x.m}, '', {
      solution: [`通分成分母 ${x.m}：${F(p, x.m)} ＋ ${F(r, x.m)} ＝ ${F(p + r, x.m)}。`], mistake: '把分子加分子、分母加分母。', accepts: EQUAL, work: 'small'}));
  }),
  revised(2, 'e-fracunlike-a1', 'applied', ['N-5-4'], '帶分數減法並退位', rng => {
    const w = rng.int(1, 4), x = unlike(rng, (x, p, r) => p < r), p = top(x, w), r = x.c * x.m / x.d, [thing, unit, use] = rng.pick([['一條緞帶長', '公尺', '包禮物用掉'], ['一壺果汁有', '公升', '倒出'], ['一袋麵粉重', '公斤', '做麵包用掉']]);
    return only(fracItem(`${thing} ${F(x.a, x.b, w)} ${unit}，${use} ${F(x.c, x.d)} ${unit}。還剩幾${unit}？`, 'fraction', {numerator: p - r, denominator: x.m}, unit, {
      equation: true, rubric: steps, solution: [`通分：${F(p, x.m)} － ${F(r, x.m)}。`, `${p} － ${r} ＝ ${p - r}，剩下 ${F(p - r, x.m)} ${unit}。`],
      mistake: '分數部分不夠減，就反過來用大的減小的。', accepts: EQUAL, work: 'large'}));
  }),
  revised(2, 'e-fracunlike-r1', 'reason', ['N-5-4'], '判斷和有沒有超過 1，並說明理由', rng => {
    const x = unlike(rng, (x, p, r) => p + r !== x.m && Math.abs(p + r - x.m) <= x.m / 4), p = top(x), r = x.c * x.m / x.d, more = p + r > x.m;
    const says = rng.int(0, 1) === 1;
    return only(claim(rng.pick(KIDS), `餅乾盒都一樣大。把 ${F(x.a, x.b)} 盒和 ${F(x.c, x.d)} 盒餅乾合起來，${says ? '超過' : '不到'} 1 盒。`, says === more,
      [`通分後是 ${F(p, x.m)} 和 ${F(r, x.m)}。`, `合起來是 ${F(p + r, x.m)}，${more ? '超過' : '不到'} 1 盒。`], '只看分子或分母的數字，沒有真的比較兩個分數的大小。'));
  }),
];

const ratios = [
  q('e-ratio-b1', 'basic', ['N-5-10'], '求百分率', rng => {
    const total = rng.pick([20, 25, 40, 50, 80, 200]), p = until(() => rng.int(1, 19) * 5, p => total * p % 100 === 0), part = total * p / 100;
    return only(numberItem(`袋子裡有 ${total} 顆珠子，其中 ${part} 顆是藍色。藍色珠子占全部的百分之幾？`, p, '%', {
      solution: [`${part} ÷ ${total} ＝ ${F(part, total)}。`, `化成分母 100 的分數是 ${F(p, 100)}，也就是 ${p}%。`], mistake: '用全部的數量除以藍色的數量，或直接把顆數寫成百分率。', work: 'small'}));
  }),
  q('e-ratio-a1', 'applied', ['N-5-10'], '打折後的價錢', rng => {
    const [thing, low, high] = rng.pick([['書包', 8, 15], ['外套', 7, 16], ['檯燈', 5, 12], ['水壺', 3, 7]]), price = rng.int(low, high) * 100, off = rng.int(6, 9), pay = price * off / 10;
    return only(wordItem(`一個${thing}原價 ${price} 元，現在打 ${off} 折。買這個${thing}要付多少元？`.replace('一個外套', '一件外套').replace('這個外套', '這件外套').replace('一個檯燈', '一盞檯燈').replace('這個檯燈', '這盞檯燈'), pay, '元', {
      solution: [`打 ${off} 折是原價的 ${off * 10}%。`, `${price} × ${F(off, 10)} ＝ ${pay}，要付 ${pay} 元。`], mistake: `把打 ${off} 折當成便宜 ${off * 10}%。`}));
  }),
  q('e-ratio-r1', 'reason', ['N-5-10'], '比較兩人的命中率', rng => {
    const [m, n] = rng.pick([[20, 25], [20, 50], [25, 40], [10, 20], [20, 40]]), [x, y] = until(() => [rng.int(4, 18) * 5, rng.int(4, 18) * 5], ([x, y]) => x !== y && m * x % 100 === 0 && n * y % 100 === 0 && m * x < n * y);
    const [a, b] = [m * x / 100, n * y / 100], [s, t] = rng.sample(KIDS, 2), says = rng.pick([s, t]);
    return only(claim('小傑', `${s}投 ${m} 球進 ${a} 球，${t}投 ${n} 球進 ${b} 球。${says}的命中率比較高。`, (y > x ? t : s) === says,
      [`${s}的命中率是 ${a} ÷ ${m} ＝ ${x}%。`, `${t}的命中率是 ${b} ÷ ${n} ＝ ${y}%。`, `${x > y ? s : t}的命中率比較高。`], '只比進球數，沒有考慮投了幾球。'));
  }),
];

// Points are in centimetres on the drawing itself, so every printed length is a true proportion of the figure.
const shape = (points, extra) => ({type: 'areafigure', points, ...extra});
const areas = [
  q('e-area-b1', 'basic', ['S-5-2'], '三角形面積，高可能在外面', rng => {
    const base = rng.int(5, 12), height = until(() => rng.int(3, 9), h => base * h % 2 === 0), foot = rng.pick([1, base - 1, -2, base + 2]);
    return pictured(shape([[0, 0], [base, 0], [foot, height]], {foot, height, labels: [{from: 0, to: 1, text: `${base} 公分`}]}), numberItem('圖中三角形的面積是多少平方公分？', base * height / 2, '平方公分', {
      solution: ['三角形面積 ＝ 底 × 高 ÷ 2。', `${base} × ${height} ÷ 2 ＝ ${base * height / 2}。`], mistake: '忘記除以 2。', work: 'small'}));
  }),
  q('e-area-d1', 'data', ['S-5-2'], '平行四邊形圖中有用不到的斜邊', rng => {
    const [x, h, side] = rng.pick([[3, 4, 5], [4, 3, 5], [6, 8, 10], [5, 12, 13]]), base = until(() => rng.int(6, 16), b => b > x + 4 && b !== side);
    return pictured(shape([[0, 0], [base, 0], [base + x, h], [x, h]], {foot: x, height: h, labels: [{from: 0, to: 1, text: `${base} 公分`}, {from: 1, to: 2, text: `${side} 公分`}]}), numberItem('圖中平行四邊形的面積是多少平方公分？', base * h, '平方公分', {
      solution: ['平行四邊形面積 ＝ 底 × 高，斜邊用不到。', `${base} × ${h} ＝ ${base * h}。`], mistake: `用斜邊 ${side} 公分當高。`, work: 'small'}));
  }),
  q('e-area-r1', 'reason', ['S-5-2'], '由梯形面積倒推高', rng => {
    const a = rng.int(3, 9), b = until(() => rng.int(5, 15), b => b > a + 1), h = until(() => rng.int(3, 10), h => (a + b) * h % 2 === 0), area = (a + b) * h / 2, left = rng.int(1, b - a);
    return pictured(shape([[0, 0], [b, 0], [left + a, h], [left, h]], {foot: left, height: h, hide: true, labels: [{from: 0, to: 1, text: `${b} 公分`}, {from: 2, to: 3, text: `${a} 公分`}]}), numberItem(`圖中梯形的面積是 ${area} 平方公分。虛線畫的高是多少公分？`, h, '公分', {
      solution: [`梯形面積是（上底 ＋ 下底）× 高 ÷ 2，所以（上底 ＋ 下底）× 高 ＝ ${area} × 2 ＝ ${area * 2}。`, `上底加下底是 ${a} ＋ ${b} ＝ ${a + b}，高是 ${area * 2} ÷ ${a + b} ＝ ${h}。`], rubric: twoSteps, mistake: '沒有先把面積乘以 2 就除。', accepts: '圖上的比例只供參考，要用算的；列式方法不限。', work: 'small'}));
  }),
];

const proportions = [
  q('f-ratio-b1', 'basic', ['N-6-6'], '化成最簡整數比', rng => {
    const [a, b] = until(() => [rng.int(2, 9), rng.int(2, 9)], ([a, b]) => a !== b && gcd(a, b) === 1), k = rng.int(3, 12);
    return only(numbersItem(`把 ${a * k}：${b * k} 化成最簡單整數比。`, [{label: '前項', unit: '', value: a}, {label: '後項', unit: '', value: b}], {
      solution: [`${a * k} 和 ${b * k} 的最大公因數是 ${k}。`, `同時除以 ${k}，得到 ${a}：${b}。`], mistake: '前項和後項沒有除以同一個數，或沒有約到最簡單。', accepts: '兩個數都要對，而且要是最簡單整數比。', work: 'small'}));
  }),
  q('f-ratio-a1', 'applied', ['N-6-6', 'N-6-9'], '按比分配', rng => {
    const [a, b] = until(() => [rng.int(2, 7), rng.int(2, 7)], ([a, b]) => a !== b && gcd(a, b) === 1), k = rng.int(4, 12), n = (a + b) * k;
    const [s, t] = rng.sample(KIDS, 2);
    return only(wordItem(`${s}和${t}依照 ${a}：${b} 分 ${n} 張貼紙。${s}分到幾張？`, a * k, '張', {rubric: twoSteps,
      solution: [`全部是 ${a} ＋ ${b} ＝ ${a + b} 份，每份 ${n} ÷ ${a + b} ＝ ${k} 張。`, `${s}分到 ${k} × ${a} ＝ ${a * k} 張。`], mistake: `直接用 ${n} 除以 ${a}，沒有先算全部有幾份。`}));
  }),
  q('f-ratio-r1', 'reason', ['N-6-6'], '用比值比較哪杯比較甜', rng => {
    const [a, b, c, d] = until(() => [rng.int(2, 6), rng.int(8, 20), rng.int(2, 7), rng.int(8, 24)], ([a, b, c, d]) => c > a && d > b && a * d !== b * c && Math.abs(a * d - b * c) <= 20);
    const [s, t] = rng.sample(KIDS, 2), sweeter = a * d > b * c ? s : t, says = rng.pick([s, t]);
    return only(claim('小傑', `泡糖水時，${s}用 ${a} 匙糖配 ${b} 匙水，${t}用 ${c} 匙糖配 ${d} 匙水，湯匙一樣大。${says}的糖水比較甜。`, sweeter === says,
      [`${s}的糖和水的比值是 ${F(a, b)}，${t}的是 ${F(c, d)}。`, `通分後是 ${F(a * d, b * d)} 和 ${F(c * b, b * d)}，${sweeter}的比值比較大。平均每匙水配到的糖比較多，所以比較甜。`], '只比糖的匙數，沒有看水有多少。'));
  }),
];

const speeds = [
  q('f-speed-b1', 'basic', ['N-6-7'], '時速換成分速', rng => {
    const [who, low, high] = rng.pick([['公車', 5, 9], ['腳踏車', 2, 3], ['火車', 10, 20]]), v = rng.int(low, high) * 6;
    return only(numberItem(`一輛${who}以每小時 ${v} 公里的速度前進，等於每分鐘前進多少公尺？`.replace('一輛火車', '一列火車'), v * 1000 / 60, '公尺', {
      solution: [`${v} 公里 ＝ ${v * 1000} 公尺，1 小時 ＝ 60 分鐘。`, `${v * 1000} ÷ 60 ＝ ${v * 1000 / 60}。`], mistake: '只換算公里和公尺，忘記把 1 小時換成 60 分鐘。', work: 'small'}));
  }),
  q('f-speed-a1', 'applied', ['N-6-7'], '兩段行程的總距離', rng => {
    const walk = rng.int(5, 8) * 10, bike = rng.int(18, 25) * 10, [m, n] = [rng.int(4, 12), rng.int(5, 15)], who = rng.pick(KIDS);
    return only(wordItem(`${who}先走路 ${m} 分鐘到車站，每分鐘走 ${walk} 公尺；再騎腳踏車 ${n} 分鐘到圖書館，每分鐘騎 ${bike} 公尺。${who}一共前進多少公尺？`, walk * m + bike * n, '公尺', {rubric: twoSteps,
      solution: [`走路：${walk} × ${m} ＝ ${walk * m} 公尺；騎車：${bike} × ${n} ＝ ${bike * n} 公尺。`, `${walk * m} ＋ ${bike * n} ＝ ${walk * m + bike * n} 公尺。`], mistake: '把兩個速度相加，再乘以全部的時間。'}));
  }),
  q('f-speed-r1', 'reason', ['N-6-7'], '平均速度不是兩個速度的平均', rng => {
    // The same distance both ways, so the average speed is never the middle of the two speeds.
    const [v, w, d, mean] = rng.pick([[60, 40, 120, 48], [60, 30, 60, 40], [80, 48, 240, 60], [90, 60, 180, 72], [70, 30, 210, 42], [40, 60, 120, 48], [30, 60, 60, 40], [48, 80, 240, 60], [42, 84, 84, 56], [56, 42, 168, 48], [72, 36, 72, 48], [84, 60, 420, 70]]), middle = (v + w) / 2, right = rng.int(0, 1) === 0;
    const says = right ? mean : middle;
    return only(claim(rng.pick(KIDS), `甲、乙兩地相距 ${d} 公里。汽車去的時候每小時 ${v} 公里，回來每小時 ${w} 公里，來回的平均速度是每小時 ${says} 公里。`, right,
      [`去要 ${d} ÷ ${v} ＝ ${share(d, v)} 小時，回來要 ${d} ÷ ${w} ＝ ${share(d, w)} 小時。`, `來回共 ${d * 2} 公里，共 ${2 * d / mean} 小時。`, `平均速度是 ${d * 2} ÷ ${2 * d / mean} ＝ ${mean}，每小時 ${mean} 公里。`], '把兩個速度相加再除以 2。'));
  }),
];

const SURVEYS = [['最喜歡的球類', ['籃球', '足球', '羽球', '桌球']], ['上學的方式', ['走路', '公車', '汽車', '腳踏車']], ['最喜歡看的書', ['故事', '科學', '漫畫', '歷史']]];
const pie = rng => {
  const parts = until(() => [rng.int(2, 9), rng.int(2, 9), rng.int(2, 9), rng.int(2, 9)], p => sum(p) === 20 && new Set(p).size === 4).map(x => x * 5), [title, names] = rng.pick(SURVEYS);
  return {title, names, parts, total: rng.pick([100, 200, 300, 400, 500]), figure: {type: 'piechart', title, items: names.map((label, i) => ({label, percent: parts[i]}))}};
};
const pies = [
  q('f-pie-b1', 'basic', ['D-6-1'], '由百分率求人數', rng => {
    const p = pie(rng), i = rng.int(0, 3), n = p.total * p.parts[i] / 100;
    return pictured(p.figure, numberItem(`學校調查 ${p.total} 位學生「${p.title}」，每人選一種，結果如圖。選「${p.names[i]}」的有幾人？`, n, '人', {
      solution: [`「${p.names[i]}」占 ${p.parts[i]}%。`, `${p.total} × ${F(p.parts[i], 100)} ＝ ${n}。`], mistake: '把百分率直接當成人數。', work: 'small'}));
  }),
  q('f-pie-d1', 'data', ['D-6-1'], '由圖比較兩項相差的人數', rng => {
    const p = pie(rng), [i, j] = until(() => rng.sample([0, 1, 2, 3], 2), ([i, j]) => p.parts[i] > p.parts[j]), gap = p.parts[i] - p.parts[j], n = p.total * gap / 100;
    return pictured(p.figure, numberItem(`學校調查 ${p.total} 位學生「${p.title}」，每人選一種，結果如圖。選「${p.names[i]}」的比選「${p.names[j]}」的多幾人？`, n, '人', {rubric: twoSteps,
      solution: [`相差 ${p.parts[i]}% － ${p.parts[j]}% ＝ ${gap}%。`, `${p.total} × ${F(gap, 100)} ＝ ${n}。`], mistake: '算出相差的百分率就停下來，沒有換成人數。', work: 'small'}));
  }),
  q('f-pie-r1', 'reason', ['D-6-1'], '全部人數不同時，不能只比百分率', rng => {
    // Either the same number of children, or fewer children behind the larger percentage.
    const same = rng.int(0, 2) === 0, [p, i, n, y] = until(() => [pie(rng), rng.int(0, 3), rng.int(1, 5) * 100, rng.int(2, 12) * 5], ([p, i, n, y]) => p.total !== n && (same ? p.total * p.parts[i] === n * y : p.total * p.parts[i] !== n * y && (p.parts[i] > y) !== (p.total * p.parts[i] > n * y) && p.parts[i] !== y));
    const name = p.names[i], x = p.parts[i], a = p.total * x / 100, b = n * y / 100, all = ['甲校比較多', '乙校比較多', '兩校一樣多'], truth = a > b ? 0 : a < b ? 1 : 2, right = rng.int(0, 1) === 1, says = right ? truth : rng.pick([0, 1, 2].filter(k => k !== truth));
    const item = claim(rng.pick(KIDS), `選「${name}」的人數，${all[says]}。`, right, [`甲校選「${name}」的占 ${x}%，${p.total} × ${F(x, 100)} ＝ ${a} 人。`, `乙校有 ${n} × ${F(y, 100)} ＝ ${b} 人，所以${all[truth]}。`], '只比百分率，沒有看全校有幾人。');
    return pictured(p.figure, {...item, prompt: `甲校全校 ${p.total} 位學生都回答了「${p.title}」，結果如圖。乙校全校 ${n} 位學生也都回答了，選「${name}」的占 ${y}%。${item.prompt}`});
  }),
];

export const R4_TEMPLATES = [...fractions, ...ratios, ...areas, ...proportions, ...speeds, ...pies, ...five, ...six];
export const TEMPLATES = [...R4_TEMPLATES, ...R5_TEMPLATES, ...R6_TEMPLATES];

export const FIGURES = {
  ...shapes,
  // points: the corners in centimetres; the dashed height runs from the top corner down to `foot` on the base line.
  areafigure({points, foot, height, hide, labels}, {svg}) {
    const xs = points.map(p => p[0]), left = Math.min(...xs, foot), wide = Math.max(...xs, foot) - left, k = Math.min(56 / wide, 38 / height, 7);
    const at = ([x, y]) => [12 + (x - left) * k, 6 + (height - y) * k], [fx, fy] = at([foot, 0]), [, ty] = at([foot, height]), base = points[1][0], side = foot < base ? 1 : -1;
    // The height is written where the figure leaves room: outside when the height is outside, otherwise near the base on the wider side.
    const outside = foot < 0 || foot > base, reads = foot < 0 ? -1 : foot > base ? 1 : foot * 2 <= base ? 1 : -1;
    const shapes = [['polygon', {points: points.map(p => at(p).join(',')).join(' ')}],
      ...outside ? [['line', {x1: fx, y1: fy, x2: at([foot < 0 ? 0 : base, 0])[0], y2: fy, 'stroke-dasharray': '1 1'}]] : [],
      ['line', {x1: fx, y1: fy, x2: fx, y2: ty, 'stroke-dasharray': '1 1'}],
      ['path', {d: `M${fx + 2 * side} ${fy}v-2h${-2 * side}`, fill: 'none'}],
      ['text', {x: fx + 1.2 * reads, y: outside ? (fy + ty) / 2 + 1 : fy - 3, 'font-size': 3.6, 'text-anchor': reads > 0 ? 'start' : 'end'}, hide ? '高' : `${height} 公分`]];
    for (const {from, to, text} of labels) {
      const [a, b] = [at(points[from]), at(points[to])], flat = a[1] === b[1];
      shapes.push(['text', {x: (a[0] + b[0]) / 2 + (flat ? 0 : 2), y: flat ? a[1] + (from ? -1.5 : 5) : (a[1] + b[1]) / 2 + 3, 'font-size': 3.6, 'text-anchor': flat ? 'middle' : 'start'}, text]);
    }
    return svg(wide * k + 34, height * k + 14, shapes);
  },
  piechart({title, items}, {svg}) {
    const [cx, cy, r] = [39, 31, 23], point = (percent, radius) => { const a = percent * Math.PI / 50; return [cx + radius * Math.sin(a), cy - radius * Math.cos(a)]; };
    let from = 0;
    const shapes = [['text', {x: cx, y: 4.5, 'font-size': 3.8}, title]];
    for (const {label, percent} of items) {
      const [a, b, m] = [point(from, r), point(from + percent, r), point(from + percent / 2, r * (percent < 20 ? .74 : .64))];
      shapes.push(['path', {d: `M${cx} ${cy}L${a.join(' ')}A${r} ${r} 0 ${percent > 50 ? 1 : 0} 1 ${b.join(' ')}Z`}], ['text', {x: m[0], y: m[1], 'font-size': 3.2}, label], ['text', {x: m[0], y: m[1] + 3.8, 'font-size': 3.2}, `${percent}%`]);
      from += percent;
    }
    return svg(78, 57, shapes);
  },
};
export const FIGURE_NAMES = {...names, areafigure: '標有長度的平面圖形', piechart: '圓形百分圖'};
