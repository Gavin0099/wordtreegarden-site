// Independent solver for the kinds written or changed in R6. Written by a Codex session that saw only pupil-visible samples:
// never the generator, an answer or a worked solution. It throws when the data do not lead to exactly one answer.
const fail = () => { throw new Error('Ambiguous or unsupported student-facing input'); };
const one = d => { if (!Array.isArray(d.items) || d.items.length !== 1 || typeof d.items[0].prompt !== 'string') fail(); return d.items[0]; };
const m = (text, re) => { const x = String(text).replace(/\s+/g, '').match(re); return x ? x.slice(1) : fail(); };
const gcd = (a, b) => b ? gcd(b, a % b) : a;
const num = v => { const n = Math.round(v); if (!Number.isFinite(v) || Math.abs(v - n) > 1e-9) fail(); return {kind: 'number', value: n}; };
const dec = v => { if (!Number.isFinite(v) || Math.abs(v * 1e4 - Math.round(v * 1e4)) > 1e-5) fail(); return {kind: 'decimal', value: String(Math.round(v * 1e4) / 1e4)}; };
const frac = (n, d) => { if (!Number.isSafeInteger(n) || !Number.isSafeInteger(d) || d <= 0) fail(); const g = gcd(n, d); return {kind: 'fraction', numerator: n / g, denominator: d / g}; };
const numbers = values => ({kind: 'numbers', values});
const choice = (d, test) => { const {options, multi} = one(d).response; if (!Array.isArray(options) || multi) fail(); const hits = options.flatMap((o, i) => test(o) ? [i] : []); if (hits.length !== 1) fail(); return {kind: 'choice', indexes: hits}; };
const truth = (d, yes) => choice(d, o => o === (yes ? '對' : '不對'));

const SOLVERS = {
  'e-formula-r1'(d) {
    const p = one(d).prompt.replace(/\s/g, '');
    let shape, k, target, changed;
    let g = p.match(/^正方形的邊長是a公分。邊長變成原來的(\d+)倍。哪一個式子可以表示新的(周長|面積)？$/);
    if (g) {
      shape = 'square';
      k = Number(g[1]);
      target = g[2];
    } else {
      g = p.match(/^長方形的長是a公分、寬是b公分。長(變成原來的(\d+)倍，寬不變|和寬都變成原來的(\d+)倍)。哪一個式子可以表示新的(周長|面積)？$/);
      if (!g) return fail();
      shape = 'rectangle';
      k = Number(g[2] || g[3]);
      changed = g[2] ? 'length' : 'both';
      target = g[4];
    }
    if (!Number.isInteger(k) || k <= 0) return fail();
    const expected = (a, b) => {
      if (shape === 'square') return target === '周長' ? 4 * a * k : a * a * k * k;
      const length = a * k, width = changed === 'both' ? b * k : b;
      return target === '周長' ? 2 * (length + width) : length * width;
    };
    const evaluate = (option, a, b) => {
      const s = option.replace(/\s/g, '').replace(/（/g, '(').replace(/）/g, ')')
        .replace(/＋/g, '+').replace(/－/g, '-').replace(/×/g, '*');
      if (!/^[\d.ab()+*\-]+$/.test(s)) return NaN;
      try {
        return Function('a', 'b', '"use strict";return (' + s + ');')(a, b);
      } catch (_) {
        return NaN;
      }
    };
    return choice(d, option => [[1, 2], [2, 3], [3, 7], [5, 4], [7, 11]]
      .every(([a, b]) => Math.abs(evaluate(option, a, b) - expected(a, b)) < 1e-9));
  },
  'e-fracdiv-r1'(d) {
    const p = one(d).prompt.replace(/\s/g, '');
    const g = p.match(/^把(\d+)(公升的[^，。]+|公尺長的[^，。]+|公斤的[^，。]+)平分成(\d+)(杯|段|份)，每\4(有多少公升|長多少公尺|重多少公斤)？$/);
    if (!g) return fail();
    const quantity = Number(g[1]), count = Number(g[3]);
    if (!Number.isInteger(quantity) || quantity <= 0 || !Number.isInteger(count) || count <= 0) return fail();
    if (!(g[2].startsWith('公升') && g[4] === '杯' && g[5] === '有多少公升') &&
        !(g[2].startsWith('公尺') && g[4] === '段' && g[5] === '長多少公尺') &&
        !(g[2].startsWith('公斤') && g[4] === '份' && g[5] === '重多少公斤')) return fail();
    return choice(d, option => {
      const s = option.replace(/\s/g, '');
      let f = s.match(/^\[(\d+)\/(\d+)\]$/);
      if (f) return Number(f[2]) > 0 && Number(f[1]) * count === quantity * Number(f[2]);
      f = option.trim().match(/^\[(\d+)\s+(\d+)\/(\d+)\]$/);
      if (f) return Number(f[3]) > 0 && Number(f[2]) < Number(f[3]) &&
        (Number(f[1]) * Number(f[3]) + Number(f[2])) * count === quantity * Number(f[3]);
      return false;
    });
  },
  'e-fracunlike-a1'(d) {
    const p = one(d).prompt.replace(/\s/g, '');
    const q = p.match(/^一.{1,12}有?\[([^\]]+)\](公升|公尺|公斤).{0,12}(?:倒出|用掉)\[([^\]]+)\]\2。還剩幾\2？$/) ||
      p.match(/^一.{1,12}(?:長|重)\[([^\]]+)\](公升|公尺|公斤).{0,12}(?:倒出|用掉)\[([^\]]+)\]\2。還剩幾\2？$/);
    if (!q) fail();
    const parse = s => {
      const a = s.trim().match(/^(?:(\d+)\s+)?(\d+)\/(\d+)$/);
      if (!a || +a[3] === 0) fail();
      return [(+(a[1] || 0)) * (+a[3]) + (+a[2]), +a[3]];
    };
    // Preserve the whitespace inside mixed-number brackets.
    const raw = one(d).prompt.match(/\[([^\]]+)\]/g);
    if (!raw || raw.length !== 2) fail();
    const a = parse(raw[0].slice(1, -1)), b = parse(raw[1].slice(1, -1));
    const n = a[0] * b[1] - b[0] * a[1];
    if (n < 0) fail();
    return frac(n, a[1] * b[1]);
  },
  'e-fracunlike-r1'(d) {
    const p = one(d).prompt;
    const [a, b, c, e, claim] = m(p, /把\[(\d+)\/(\d+)\]盒和\[(\d+)\/(\d+)\]盒餅乾合起來，(超過|不到)1盒/);
    const [n1, d1, n2, d2] = [a, b, c, e].map(Number);
    if (!d1 || !d2) fail();
    const difference = n1 * d2 + n2 * d1 - d1 * d2;
    return truth(d, claim === '超過' ? difference > 0 : difference < 0);
  },
  'e-r5-area-b1'(d) {
    const [v, from, to] = m(one(d).prompt, /面積是(\d+(?:\.\d+)?)(平方公尺|公畝|公頃|平方公里)，是多少(平方公尺|公畝|公頃|平方公里)/);
    const scales = {平方公尺: 1, 公畝: 100, 公頃: 10000, 平方公里: 1000000};
    const result = +v * scales[from] / scales[to];
    return one(d).response.type === 'decimal' ? dec(result) : num(result);
  },
  'e-r5-capacity-b1'(d) {
    const p = one(d).prompt.replace(/\s/g, '');
    let a = p.match(/^一個直立的長方體容器裡，水深(\d+(?:\.\d+)?)公分。容器內部長(\d+(?:\.\d+)?)公分、寬(\d+(?:\.\d+)?)公分、高(\d+(?:\.\d+)?)公分。再倒進(\d+(?:\.\d+)?)公升的水，水深變成多少公分？$/);
    if (a) {
      const [initial, l, w, h, litres] = a.slice(1).map(Number);
      if (l <= 0 || w <= 0 || h <= 0 || initial > h) fail();
      const depth = initial + litres * 1000 / (l * w);
      if (depth > h + 1e-9) fail();
      return num(depth);
    }
    a = p.match(/^把(\d+(?:\.\d+)?)公升的水倒進一個空的直立長方體容器。容器內部長(\d+(?:\.\d+)?)公分、寬(\d+(?:\.\d+)?)公分、高(\d+(?:\.\d+)?)公分。水深多少公分？$/);
    if (!a) fail();
    const [litres, l, w, h] = a.slice(1).map(Number);
    if (l <= 0 || w <= 0 || h <= 0) fail();
    const depth = litres * 1000 / (l * w);
    if (depth > h + 1e-9) fail();
    return num(depth);
  },
  'e-r5-decdiv-r1'(d) {
    const [a, b, c] = m(one(d).prompt, /^.{1,12}說：「(\d+(?:\.\d+)?)÷(\d+(?:\.\d+)?)[＝=](\d+(?:\.\d+)?)。」說得對嗎？圈起來，再寫出理由。$/);
    if (+b === 0) fail();
    return truth(d, Math.abs(+a / +b - +c) <= 1e-9 * Math.max(1, Math.abs(+a / +b), Math.abs(+c)));
  },
  'e-r5-expression-a1'(d) {
    const s = one(d).prompt.replace(/\s/g, '');
    let a, result;
    if ((a = s.match(/^下面是.{1,30}：第一天(\d+)(頁|個)、第二天(\d+)\2、第三天(\d+)\2。這三天平均每天(?:讀|賣出|採收)多少\2？請用一個算式記下做法。$/))) {
      result = (Number(a[1]) + Number(a[3]) + Number(a[4])) / 3;
    } else if ((a = s.match(/^下面是.{1,30}：前(\d+)天平均每天(\d+)(頁|個)，第(\d+)天(\d+)\3。這(\d+)天平均每天(?:讀|賣出|採收)多少\3？請用一個算式記下做法。$/))) {
      const n = Number(a[1]);
      if (n < 1 || Number(a[4]) !== n + 1 || Number(a[6]) !== n + 1) fail();
      result = (n * Number(a[2]) + Number(a[5])) / (n + 1);
    } else fail();
    if (!Number.isFinite(result) || result < 0) fail();
    return num(result);
  },
  'e-r5-formula-a1'(d) {
    const p = one(d).prompt.replace(/\s/g, '');
    let x = p.match(/一個長方體的體積是(\d+(?:\.\d+)?)立方公分，寬是(\d+(?:\.\d+)?)公分，高是(\d+(?:\.\d+)?)公分/);
    if (x) {
      if (!+x[2] || !+x[3]) fail();
      return num(+x[1] / (+x[2] * +x[3]));
    }
    x = p.match(/一個平行四邊形的面積是(\d+(?:\.\d+)?)平方公分，高是(\d+(?:\.\d+)?)公分/);
    if (!x) x = p.match(/一個長方形的面積是(\d+(?:\.\d+)?)平方公分，寬是(\d+(?:\.\d+)?)公分/);
    if (!x || !+x[2] || !/未知的a是多少公分/.test(p)) fail();
    return num(+x[1] / +x[2]);
  },
  'e-r5-frdiv-b1'(d) {
    const [n, den, divisor] = m(one(d).prompt, /計算\[(\d+)\/(\d+)\]÷(\d+)，請列式/).map(Number);
    if (!den || !divisor) fail();
    return frac(n, den * divisor);
  },
  'e-r5-frdiv-r1'(d) {
    const [n, den, count] = m(one(d).prompt, /有\[(\d+)\/(\d+)\](?:公升|公尺|公斤)的.{1,12}，平均分成(\d+)份。哪個算式可以求出每份/).map(Number);
    if (!den || !count) fail();
    return choice(d, option => {
      const s = option.replace(/\s/g, '').normalize('NFKC');
      const x = s.match(/^\[(\d+)\/(\d+)\][×*](?:\[(\d+)\/(\d+)\]|(\d+))$/);
      if (!x || !+x[2] || (x[4] && !+x[4])) fail();
      return +x[1] * (x[3] ? +x[3] : +x[5]) * den * count === n * +x[2] * (x[4] ? +x[4] : 1);
    });
  },
  'e-r5-law-a1'(d) {
    const s = one(d).prompt.replace(/\s/g, '');
    const a = s.match(/^一(盒|組|本|個).{1,10}?(\d+)元，買(\d+)\1共要多少元？請把(\d+)看成(\d+)([＋+－-])(\d+)，用分配律計算，並寫出作法。$/);
    if (!a) fail();
    const price = Number(a[2]), count = Number(a[3]), stated = Number(a[4]);
    const expanded = Number(a[5]) + (a[6] === '＋' || a[6] === '+' ? 1 : -1) * Number(a[7]);
    if (price <= 0 || count <= 0 || price !== stated || price !== expanded) fail();
    return num(price * count);
  },
  'e-r5-multi-b1'(d) {
    const p = one(d).prompt.replace(/\s/g, '');
    const match = p.match(/^.{1,12}上午(?:收了|採收了|搬入|製作了)(\d+)(箱|籃|袋|盒).{1,12}，下午(?:收了|採收了|搬入|製作了)(\d+)\2.{1,12}，每\2(?:重|有)(\d+)(公斤|顆|個)。(.+)$/);
    if (!match) fail();
    const [, a, , b, each, unit, question] = match;
    const total = (+a + +b) * +each;
    if (![+a, +b, +each].every(x => Number.isInteger(x) && x > 0)) fail();
    let answer;
    const subtract = question.match(/^從今天.{1,20}裡運走(\d+)(公斤|顆|個)，還剩多少(公斤|顆|個)？請用一個算式記下做法。$/);
    const divide = question.match(/^今天這些全部平均分給(\d+)家商店，每家可以分到多少(公斤|顆|個)？請用一個算式記下做法。$/);
    if (subtract) {
      if (subtract[2] !== unit || subtract[3] !== unit || +subtract[1] > total) fail();
      answer = total - +subtract[1];
    } else if (divide) {
      if (divide[2] !== unit || +divide[1] <= 0 || total % +divide[1] !== 0) fail();
      answer = total / +divide[1];
    } else fail();
    return num(answer);
  },
  'e-r5-plane-a1'(d) {
    const p = one(d).prompt.replace(/\s/g, '');
    const x = p.match(/下面接觸地面，(前面|後面|左面|右面)平貼著垂直的牆面。/);
    if (!x) fail();
    const axis = {上面: 0, 下面: 0, 前面: 1, 後面: 1, 左面: 2, 右面: 2};
    let mode;
    if (/除了接觸地面的下面，哪一個面平行於地面/.test(p)) mode = 'ground';
    else if (/除了貼牆的面，哪一個面平行於牆面/.test(p)) mode = 'wall';
    else if (/哪一個面同時垂直於牆面和地面/.test(p)) mode = 'both';
    else fail();
    return choice(d, option => {
      const s = option.replace(/\s/g, '');
      if (!(s in axis)) fail();
      if (mode === 'ground') return s === '上面';
      if (mode === 'wall') return s !== x[1] && axis[s] === axis[x[1]];
      return axis[s] !== 0 && axis[s] !== axis[x[1]];
    });
  },
  'e-r5-plane-b1'(d) {
    const s = one(d).prompt.replace(/\s/g, '');
    const a = s.match(/^從正面看一個長方體.{1,10}，它有上面、下面、前面、後面、左面和右面。下列哪一組面互相(平行|垂直)？請說明理由。$/);
    if (!a) fail();
    const groups = {上面: 0, 下面: 0, 前面: 1, 後面: 1, 左面: 2, 右面: 2};
    return choice(d, option => {
      const p = option.replace(/\s/g, '').match(/^(上面|下面|前面|後面|左面|右面)和(上面|下面|前面|後面|左面|右面)$/);
      if (!p) fail();
      if (p[1] === p[2]) return false;
      return a[1] === '平行' ? groups[p[1]] === groups[p[2]] : groups[p[1]] !== groups[p[2]];
    });
  },
  'e-r5-round-b1'(d) {
    const [value, unit, place, target] = m(one(d).prompt, /(\d+(?:\.\d+)?)(秒|公斤|公尺|公升)。用四捨五入法取到小數第([一二])位，結果是多少(秒|公斤|公尺|公升)/);
    if (unit !== target) fail();
    const digits = place === '一' ? 1 : 2;
    const parts = value.split('.');
    const decimals = (parts[1] || '').padEnd(digits + 1, '0');
    const base = Number(parts[0]) * 10 ** digits + Number(decimals.slice(0, digits));
    return dec((base + (Number(decimals[digits]) >= 5 ? 1 : 0)) / 10 ** digits);
  },
  'e-r5-sector-a1'(d) {
    const [angle] = m(one(d).prompt, /扇形部分，圓心角是(\d+)度。這個扇形是整個圓的幾分之幾/).map(Number);
    if (angle <= 0 || angle > 360) fail();
    return frac(angle, 360);
  },
  'e-r5-shape-b1'(d) {
    const s = one(d).prompt.replace(/\s/g, '');
    let a, v;
    if ((a = s.match(/^一個四邊形的三個內角分別是(\d+)度、(\d+)度、(\d+)度。第四個內角是多少度？$/))) {
      v = a.slice(1).map(Number);
      if (v.some(x => x <= 0 || x >= 180)) fail();
      v = 360 - v.reduce((x, y) => x + y, 0);
    } else if ((a = s.match(/^一個平行四邊形的一個內角是(\d+)度。和它相鄰的內角是多少度？$/))) {
      v = 180 - Number(a[1]);
    } else if ((a = s.match(/^一個四邊形有兩個內角是直角，另一個內角是(\d+)度。最後一個內角是多少度？$/))) {
      v = 180 - Number(a[1]);
    } else fail();
    if (!(v > 0 && v < 180)) fail();
    return num(v);
  },
  'e-r5-share-b1'(d) {
    const [capacity, unit, amount] = m(one(d).prompt, /裝滿需要(\d+(?:\.\d+)?)(公升水|公斤米)，現在有(\d+(?:\.\d+)?)\2，相當於幾(?:分之幾)?[箱桶袋]/);
    if (+capacity <= 0 || +amount < 0) fail();
    return frac(+amount, +capacity);
  },
  'e-r5-weight-b1'(d) {
    const p = one(d).prompt;
    let x = p.replace(/\s/g, '').match(/重(\d+(?:\.\d+)?)公斤，是幾公噸幾公斤/);
    if (x) {
      const v = +x[1];
      if (!Number.isInteger(v)) fail();
      return numbers([Math.floor(v / 1000), v % 1000]);
    }
    x = p.replace(/\s/g, '').match(/重(\d+(?:\.\d+)?)公斤，是多少公噸/);
    if (x) return dec(+x[1] / 1000);
    x = p.replace(/\s/g, '').match(/載了(\d+(?:\.\d+)?)公噸的.{1,12}，這些.{1,12}重多少公斤/);
    if (x) return num(+x[1] * 1000);
    return fail();
  },
  'e-r6-cubic-a1'(d) {
    const s = one(d).prompt.replace(/\s/g, '');
    const a = s.match(/^一座空的長方體(土坑|水池|沙坑)，內部長(\d+)公尺、寬(\d+)公尺、深(\d+)公尺。用(卡車載泥土|水車載水|卡車載沙子)來填滿它，每趟都剛好載(\d+)立方公尺，並全部倒進(土坑|水池|沙坑)。(需要載幾趟？|已經載了(\d+)趟，還差多少立方公尺才會填滿？)$/);
    if (!a || a[1] !== a[7] || !({土坑:'卡車載泥土', 水池:'水車載水', 沙坑:'卡車載沙子'}[a[1]] === a[5])) fail();
    const v = Number(a[2]) * Number(a[3]) * Number(a[4]), load = Number(a[6]);
    if (!(v > 0 && load > 0)) fail();
    if (a[9] !== undefined) {
      const remaining = v - load * Number(a[9]);
      if (remaining < 0) fail();
      return num(remaining);
    }
    if (v % load !== 0) fail();
    return num(v / load);
  },
  'e-r6-cubic-b1'(d) {
    const s = one(d).prompt.replace(/\s/g, '');
    const a = s.match(/^一(間|個|座)長方體(倉庫|貨櫃|蓄水池|沙坑)的內部長(\d+)公尺、寬(\d+)公尺、(高|深)(\d+)公尺。(?:\2內部的體積是多少立方公尺？|(\d+)\1一樣大的\2，內部的體積一共是多少立方公尺？)$/);
    if (!a) fail();
    const v = Number(a[3]) * Number(a[4]) * Number(a[6]) * (a[7] === undefined ? 1 : Number(a[7]));
    if (!(v > 0)) fail();
    return num(v);
  },
  'e-r6-cubic-r1'(d) {
    const item = one(d);
    const [targetText] = m(item.prompt, /^估一估，哪一個的體積最接近(\d+(?:\.\d+)?)立方公尺？請說明你怎麼估。$/);
    const target = +targetText;
    if (!(target > 0) || !Array.isArray(item.response.options)) fail();
    const sizes = {
      '一個大貨櫃的裡面': 60,
      '一座學校體育館的裡面': 10000,
      '一個鉛筆盒': 0.001,
      '一臺大電梯的裡面': 10,
      '一臺家用大冰箱': 0.8,
      '一個便當盒': 0.002,
      '一座室內籃球館的裡面': 20000,
      '一間小浴室的裡面': 8,
      '一輛大公車的車廂裡面': 50,
      '一個鞋盒': 0.01,
      '一個雙門衣櫃': 1.5
    };
    const distance = option => {
      if (!Object.prototype.hasOwnProperty.call(sizes, option)) fail();
      return Math.abs(Math.log(sizes[option] / target));
    };
    const best = Math.min(...item.response.options.map(distance));
    if (!Number.isFinite(best)) fail();
    return choice(d, option => Math.abs(distance(option) - best) < 1e-12);
  },
  'e-r6-line-d1'(d) {
    const table = d.figure, chart = one(d).figure;
    if (!table || table.type !== 'table' || !chart || chart.type !== 'linechart' || !Array.isArray(table.rows) || table.rows.length !== chart.items.length) fail();
    const unitMatch = table.head[1].match(/[（(]([^）)]+)[）)]/);
    if (!unitMatch || unitMatch[1] !== chart.unit) fail();
    const seen = new Set();
    const values = table.rows.map((row, i) => {
      if (row.length !== 2 || typeof row[1] !== 'number' || !Number.isFinite(row[1]) || row[1] < 0 || row[1] > chart.max || row[0] !== chart.items[i].label || chart.items[i].value !== null || seen.has(row[0])) fail();
      seen.add(row[0]);
      return `${row[0]}：${row[1]} ${chart.unit}`;
    });
    return {kind: 'draw', example: values.join('；')};
  },
  'e-r6-line-d2'(d) {
    const item = one(d), table = d.figure, chart = item.figure;
    if (!table || table.type !== 'table' || !chart || chart.type !== 'linechart' || !Array.isArray(table.rows) || !Array.isArray(chart.items) || table.rows.length !== chart.items.length) fail();
    if (!/^有人把表中的資料畫成折線圖，其中一個點畫錯了。哪一個時間的點畫錯了？圈起來，在圖上把它改畫到正確的位置，重新連線，並說明理由。$/.test(item.prompt.replace(/\s/g, ''))) fail();
    const normalize = x => String(x).replace(/\s/g, '');
    const rows = new Map();
    for (const row of table.rows) {
      if (!Array.isArray(row) || row.length !== 2 || rows.has(normalize(row[0])) || !Number.isFinite(Number(row[1]))) fail();
      rows.set(normalize(row[0]), Number(row[1]));
    }
    const seen = new Set(), wrong = [];
    for (const point of chart.items) {
      const label = normalize(point.label);
      if (!rows.has(label) || seen.has(label) || !Number.isFinite(Number(point.value))) fail();
      seen.add(label);
      if (rows.get(label) !== Number(point.value)) wrong.push(label);
    }
    if (wrong.length !== 1) fail();
    return choice(d, option => normalize(option) === wrong[0]);
  },
  'e-r6-line-r1'(d) {
    m(one(d).prompt, /最適合畫成折線圖/);
    const suitable = new Set(['病人住院時每天早上的體溫', '水庫從春天到冬天的水位', '教室從早上到下午的氣溫', '臺北市一月到十二月的雨量', '豆苗從種下到開花的高度', '小美從一年級到六年級的身高']);
    const unsuitable = new Set(['夏天各種水果賣出的箱數', '六個城市今天中午的氣溫', '今天上午每一班的借書量', '四種豆苗種一週後的高度', '運動會那天各班的總得分', '這個學期每個社團的人數', '每一家店六月份的營業額', '五座水庫今天早上的水位', '五年級每個同學的身高', '全班同學早上量到的體溫']);
    return choice(d, option => {
      const s = option.replace(/\s/g, '');
      if (!suitable.has(s) && !unsuitable.has(s)) fail();
      return suitable.has(s);
    });
  },
  'e-r6-round-r1'(d) {
    const [target, unit] = m(one(d).prompt, /用四捨五入法取到小數第一位，得到(\d+(?:\.\d+)?)(公升|公尺|公斤)。原來的測量結果可能是哪一個/);
    const t = Math.round(Number(target) * 10);
    if (Math.abs(Number(target) * 10 - t) > 1e-9) fail();
    return choice(d, option => {
      const x = option.replace(/\s/g, '').match(/^(\d+)(?:\.(\d+))?(公升|公尺|公斤)$/);
      if (!x || x[3] !== unit) fail();
      const digits = (x[2] || '').padEnd(2, '0');
      const rounded = Number(x[1]) * 10 + Number(digits[0]) + (Number(digits[1]) >= 5 ? 1 : 0);
      return rounded === t;
    });
  },
  'e-r6-steps-a1'(d) {
    const s = one(d).prompt.replace(/\s/g, '');
    let a, result;
    if ((a = s.match(/^一枝原子筆(\d+)元，一本筆記本(\d+)元。老師買了(\d+)份獎品，每份有一枝原子筆和一本筆記本，付了(\d+)元。應找回多少元？請用一個算式記下做法。$/))) {
      result = Number(a[4]) - (Number(a[1]) + Number(a[2])) * Number(a[3]);
    } else if ((a = s.match(/^大(箱|盒)每\1裝(\d+)(顆|枝)(.{1,6})，小\1每\1裝(\d+)\3\4。(Ι|\d+)個大\1和(\d+)個小\1都裝滿，一共有多少\3\4？請用一個算式記下做法。$/))) {
      if (a[6] === 'Ι') fail();
      result = Number(a[2]) * Number(a[6]) + Number(a[5]) * Number(a[7]);
    } else if ((a = s.match(/^有(\d+)(顆|張|片)(.{1,6})，先裝成(\d+)包，每包(\d+)\2。剩下的平均分給(\d+)人，每人可以分到多少\2？請用一個算式記下做法。$/))) {
      const remainder = Number(a[1]) - Number(a[4]) * Number(a[5]), people = Number(a[6]);
      if (remainder < 0 || people <= 0) fail();
      result = remainder / people;
    } else fail();
    if (!Number.isFinite(result) || result < 0 || !Number.isInteger(result)) fail();
    return num(result);
  },
  'e-sector-r1'(d) {
    const p = one(d).prompt.replace(/\s/g, '');
    let a = p.match(/^一張圓形紙片平分成(\d+)個大小一樣的扇形。拿走其中(\d+)個。剩下的扇形，圓心角加起來是多少度？$/);
    if (a) {
      const n = +a[1], removed = +a[2];
      if (!n || removed > n) fail();
      return num(360 * (n - removed) / n);
    }
    a = p.match(/^一張圓形紙片平分成(\d+)個大小一樣的扇形。拿走幾個以後，剩下的扇形圓心角加起來是(\d+(?:\.\d+)?)度。拿走了幾個？$/);
    if (!a) fail();
    const n = +a[1], angle = +a[2], removed = n * (360 - angle) / 360;
    if (!n || angle > 360 || !Number.isInteger(removed)) fail();
    return num(removed);
  },
  'e-solid-r1'(d) {
    const a = m(one(d).prompt, /^一個柱體或錐體有(\d+)個頂點、(\d+)個面。它是哪一種立體圖形？請說明理由。$/);
    const v = +a[0], f = +a[1];
    const names = {三:3, 四:4, 五:5, 六:6, 七:7, 八:8, 九:9, 十:10};
    return choice(d, option => {
      const x = option.replace(/\s/g, '').match(/^([三四五六七八九十])角(柱|錐)$/);
      if (!x) fail();
      const n = names[x[1]];
      return x[2] === '柱' ? v === 2 * n && f === n + 2 : v === n + 1 && f === n + 1;
    });
  },
  'e-volume-a1'(d) {
    const p = one(d).prompt.replace(/\s/g, '');
    let a = p.match(/^一個長方體盒子的內部長(\d+)公分、寬(\d+)公分。用邊長(\d+)公分的小正方體積木裝滿盒子，積木不留空隙，也不超出盒子。一共用了(\d+)個積木。盒子的內部高多少公分？$/);
    if (a) {
      const [l, w, s, count] = a.slice(1).map(Number);
      if (!l || !w || !s || !count || l % s || w % s || count % ((l / s) * (w / s))) fail();
      return num(count * s ** 3 / (l * w));
    }
    a = p.match(/^一個長方體盒子的內部長(\d+)公分、寬(\d+)公分、高(\d+)公分。用邊長(\d+)公分的小正方體積木裝滿盒子，積木不留空隙，也不超出盒子。需要幾個積木？$/);
    if (!a) fail();
    const [l, w, h, s] = a.slice(1).map(Number);
    if (!l || !w || !h || !s || l % s || w % s || h % s) fail();
    return num(l * w * h / s ** 3);
  },
  'e-volume-b1'(d) {
    const item = one(d), p = item.prompt.replace(/\s/g, '');
    const a = p.match(/^這個(正方體|長方體)的體積是多少立方公分？$/);
    const f = item.figure || d.figure;
    if (!a || !f || f.type !== 'cuboidfigure') fail();
    const dims = [f.w, f.d, f.h];
    if (dims.some(x => typeof x !== 'number' || !Number.isFinite(x) || x <= 0)) fail();
    if (a[1] === '正方體' && !dims.every(x => x === dims[0])) fail();
    if (f.texts && (f.texts.length !== 3 || f.texts.some((t, i) => t.replace(/\s/g, '') !== dims[i] + '公分'))) fail();
    return num(dims[0] * dims[1] * dims[2]);
  },
  'f-chance-b1'(d) {
    const p = one(d).prompt.replace(/\s/g, '');
    const a = p.match(/過去(\d+)次轉動的紀錄。根據紀錄推測，下一次轉到哪個顏色最(有|不)可能/);
    const r = (one(d).figure || d.figure)?.rows;
    if (!a || !Array.isArray(r) || !r.length || r.some(v => v.length !== 2 || typeof v[0] !== 'string' || typeof v[1] !== 'number' || v[1] < 0) || r.reduce((s, v) => s + v[1], 0) !== +a[1]) fail();
    const extreme = Math[a[2] === '有' ? 'max' : 'min'](...r.map(v => v[1]));
    if (r.filter(v => v[1] === extreme).length !== 1) fail();
    return choice(d, o => r.some(v => v[0] === o && v[1] === extreme));
  },
  'f-chance-r1'(d) {
    const item = one(d);
    const table = item.figure || d.figure;
    if (!table || table.type !== 'table' || !Array.isArray(table.rows) || table.rows.length < 2) fail();
    const rows = table.rows;
    if (rows.some(r => !Array.isArray(r) || r.length !== 2 || typeof r[0] !== 'string' || !r[0] || !Number.isInteger(+r[1]) || +r[1] < 0)) fail();
    if (new Set(rows.map(r => r[0])).size !== rows.length || rows.reduce((s, r) => s + +r[1], 0) !== 100) fail();
    const identify = text => {
      const found = rows.filter(r => text.includes(r[0]));
      if (found.length !== 1) fail();
      return +found[0][1];
    };
    const [statement] = m(item.prompt, /^.{1,12}說：「根據這份紀錄，(.+)。」說得對嗎？圈起來，再寫出理由。$/);
    const comparison = statement.match(/^(.+)，?比(.+)更有可能$/);
    let result;
    if (comparison) {
      result = identify(comparison[1]) > identify(comparison[2]);
    } else if (/一定(?:不會|會)/.test(statement)) {
      identify(statement);
      result = false;
    } else if (statement.includes('很不可能') && statement.endsWith('但還是有可能')) {
      const n = identify(statement);
      result = n > 0 && n < 10;
    } else if (statement.includes('很有可能') && statement.endsWith('但不一定')) {
      const n = identify(statement);
      result = n > 70 && n < 100;
    } else fail();
    return truth(d, result);
  },
  'f-prime-b1'(d) {
    const p = one(d).prompt.replace(/\s/g, '');
    if (!/^下面哪一個數是[質合]數？$/.test(p)) fail();
    const prime = p.includes('質數');
    return choice(d, o => {
      const s = String(o).replace(/\s/g, '');
      if (!/^\d+$/.test(s)) fail();
      const n = Number(s);
      if (!Number.isSafeInteger(n) || n < 1) fail();
      let isPrime = n >= 2;
      for (let i = 2; i * i <= n; i++) if (n % i === 0) { isPrime = false; break; }
      return prime ? isPrime : n > 1 && !isPrime;
    });
  },
  'f-r5-chance-a1'(d) {
    const item = one(d);
    const table = item.figure || d.figure;
    if (!table || table.type !== 'table' || !Array.isArray(table.rows) || table.rows.length < 2) fail();
    const rows = table.rows;
    if (rows.some(r => !Array.isArray(r) || r.length !== 2 || typeof r[0] !== 'string' || !r[0] || !Number.isInteger(+r[1]) || +r[1] < 0)) fail();
    if (new Set(rows.map(r => r[0])).size !== rows.length || rows.reduce((s, r) => s + +r[1], 0) !== 100) fail();
    const aliases = { '搭公車': '公車', '騎自行車': '自行車', '走路': '步行', '公車': '搭公車', '自行車': '騎自行車', '步行': '走路' };
    const identify = text => {
      const found = rows.filter(r => text.includes(r[0]) || (aliases[r[0]] && text.includes(aliases[r[0]])));
      if (found.length !== 1) fail();
      return +found[0][1];
    };
    return choice(d, option => {
      const s = option.replace(/\s/g, '');
      const comparison = s.match(/^(.+)比(.+)更有可能$/);
      if (comparison) return identify(comparison[1]) > identify(comparison[2]);
      const statement = s.match(/^(.+?)(很有可能|很不可能|一定會發生|一定不會發生)$/);
      if (!statement) fail();
      const n = identify(statement[1]);
      if (statement[2] === '很有可能') return n > 70 && n < 100;
      if (statement[2] === '很不可能') return n > 0 && n < 10;
      return false;
    });
  },
  'f-r5-law-a1'(d) {
    const p = one(d).prompt.replace(/\s/g, '');
    const a = p.match(/^每[個份](.{1,8})有(\d+(?:\.\d+)?)(公升|公尺|公斤)的(.{1,8})和(\d+(?:\.\d+)?)(公升|公尺|公斤)的(.{1,8})。(\d+)[個份](.{1,8})裡，(.+?)多少(公升|公尺|公斤)？請列式計算，並指出可以用來合併計算的共同乘數。$/);
    if (!a || a[1] !== a[9] || a[3] !== a[6] || a[3] !== a[11]) fail();
    const x = +a[2], y = +a[5], count = +a[8], ask = a[10];
    if (count <= 0) fail();
    if (ask === a[4] + '和' + a[7] + '一共有') return dec((x + y) * count);
    if (ask === a[4] + '一共比' + a[7] + '多' && x >= y) return dec((x - y) * count);
    fail();
  },
  'f-r5-mixed-r1'(d) {
    const p = one(d).prompt.replace(/\s/g, '');
    const a = p.match(/^甲、乙各有(\d+(?:\.\d+)?)(公斤|公升|公尺)的.{1,12}。甲.{1,6}自己全部的\[(\d+)\/(\d+)\]，乙.{1,6}\[(\d+)\/(\d+)\](公斤|公升|公尺)。算一算兩人各剩下多少，誰剩下的較多？$/);
    if (!a || a[2] !== a[7]) fail();
    const x = +a[1], n = +a[3], q = +a[4], n2 = +a[5], q2 = +a[6];
    if (!q || !q2 || n > q || n2 / q2 > x) fail();
    const diff = n2 / q2 - x * n / q;
    return choice(d, o => {
      const s = String(o).replace(/\s/g, '');
      if (!['甲', '乙', '一樣多'].includes(s)) fail();
      return s === (Math.abs(diff) < 1e-9 ? '一樣多' : diff > 0 ? '甲' : '乙');
    });
  },
  'f-r5-rel-a1'(d) {
    const p = one(d).prompt.replace(/\s/g, '');
    const a = p.match(/每(\d+)(分鐘|週)的變化量都相同，經過(\d+)\2時/);
    const r = (one(d).figure || d.figure)?.rows;
    if (!a || !Array.isArray(r) || r.length < 2 || r.some(v => v.length !== 2 || v.some(x => typeof x !== 'number' || !Number.isFinite(x)))) fail();
    const [x0, y0] = r[0], other = r.find(v => v[0] !== x0);
    if (!other) fail();
    const k = (other[1] - y0) / (other[0] - x0);
    if (r.some(([x, y]) => Math.abs(y - y0 - k * (x - x0)) > 1e-8)) fail();
    const answer = y0 + k * (Number(a[3]) - x0);
    if (answer < 0) fail();
    return num(answer);
  },
  'f-r5-rel-eq-a1'(d) {
    const p = one(d).prompt.replace(/\s/g, '');
    const a = p.match(/媽媽今年(\d+)歲，孩子今年(\d+)歲。(再過幾年|幾年前)媽媽的年齡剛好是孩子的(\d+)倍/);
    if (!a) fail();
    const [mother, child, k] = [a[1], a[2], a[4]].map(Number);
    if (k <= 1 || mother <= child) fail();
    const t = (mother - k * child) / (k - 1);
    const answer = a[3] === '再過幾年' ? t : -t;
    if (answer < 0 || !Number.isInteger(answer) || child + t < 0) fail();
    return num(answer);
  },
  'f-r5-rel-eq-b1'(d) {
    const p = one(d).prompt.replace(/\s/g, '');
    let a = p.match(/先選(\d+)種.+?之一，再選(\d+)種.+?之一；也可以只選(\d+)種/);
    if (!a) a = p.match(/有(\d+)種主餐和(\d+)種飲料，.+?也可以只選(\d+)種/);
    if (!a) a = p.match(/從.+?到.+?有(\d+)條路，從.+?到.+?有(\d+)條路，另有(\d+)條從.+?直接到.+?的路/);
    if (!a) fail();
    const [x, y, z] = a.slice(1).map(Number);
    return num(x * y + z);
  },
  'f-r5-rel-expr-b1'(d) {
    const p = one(d).prompt.replace(/\s/g, '');
    let a, points;
    if ((a = p.match(/哥哥有y張卡片，弟弟有x張，哥哥比弟弟多(\d+)張/))) {
      const n = +a[1]; points = [[2, 2 + n], [5, 5 + n], [11, 11 + n]];
    } else if ((a = p.match(/每盒裝(\d+)顆球，x盒共有y顆球/))) {
      const n = +a[1]; points = [[1, n], [2, 2 * n], [5, 5 * n]];
    } else if ((a = p.match(/長方形長x公分、寬y公分，面積是(\d+)平方公分/))) {
      const n = +a[1]; if (!n) fail(); points = [[1, n], [2, n / 2], [3, n / 3]];
    } else if ((a = p.match(/長度分別是x公尺和y公尺，全長(\d+)公尺/))) {
      const n = +a[1]; if (!n) fail(); points = [[n / 4, 3 * n / 4], [n / 3, 2 * n / 3], [n / 2, n / 2]];
    } else fail();
    return choice(d, o => {
      const s = o.replace(/\s/g, '').replace(/＋/g, '+').replace(/－/g, '-').replace(/×/g, '*').replace(/＝/g, '=').replace(/（/g, '(').replace(/）/g, ')');
      if (!/^[xy0-9.+*()=-]+$/.test(s) || s.split('=').length !== 2) fail();
      const [l, r] = s.split('=');
      let f;
      try { f = Function('x', 'y', `return [(${l}),(${r})]`); } catch (_) { fail(); }
      return points.every(([x, y]) => {
        const v = f(x, y);
        return v.every(Number.isFinite) && Math.abs(v[0] - v[1]) < 1e-8;
      });
    });
  },
  'f-r5-rel-r1'(d) {
    const f = one(d).figure || d.figure;
    if (!f || f.type !== 'table' || !Array.isArray(f.rows) || f.rows.length < 2) fail();
    const rows = f.rows.map(r => {
      if (!Array.isArray(r) || r.length !== 2 || r.some(v => typeof v !== 'number' || !Number.isFinite(v))) fail();
      return r;
    });
    const same = vals => vals.every(v => Math.abs(v - vals[0]) < 1e-9);
    return choice(d, o => {
      const s = String(o).replace(/\s/g, '');
      if (s === '兩個數的和不變') return same(rows.map(([x, y]) => x + y));
      if (s === '兩個數的差不變') return same(rows.map(([x, y]) => y - x));
      if (s === '兩個數相乘的積不變') return same(rows.map(([x, y]) => x * y));
      if (s === '第二個數除以第一個數的商不變') return rows.every(([x]) => x !== 0) && same(rows.map(([x, y]) => y / x));
      fail();
    });
  },
  'f-r6-decdiv-r1'(d) {
    const p = one(d).prompt.replace(/\s/g, '');
    const a = p.match(/「(\d+(?:\.\d+)?)÷(\d+(?:\.\d+)?)的商比(\d+(?:\.\d+)?)(大|小)。?」/);
    if (!a || +a[2] === 0) fail();
    const quotient = +a[1] / +a[2], comparison = +a[3];
    return truth(d, a[4] === '大' ? quotient > comparison : quotient < comparison);
  },
  'f-r6-mixed-a1'(d) {
    const p = one(d).prompt.replace(/\s/g, '');
    let a = p.match(/^有(\d+(?:\.\d+)?)(公尺|公斤|公升)的.{1,10}，用掉全部的\[(\d+)\/(\d+)\]。剩下的每(\d+(?:\.\d+)?)(公尺|公斤|公升)分成一(.{1,3})，可以分成幾(.{1,3})？$/);
    if (a) {
      const x = +a[1], n = +a[3], q = +a[4], size = +a[5];
      if (a[2] !== a[6] || a[7] !== a[8] || !q || n > q || !size) fail();
      const result = x * (1 - n / q) / size;
      if (Math.abs(result - Math.round(result)) > 1e-8) fail();
      return dec(result);
    }
    a = p.match(/^有(\d+)(.{1,3}).{1,10}，每\2(\d+(?:\.\d+)?)(公升|公斤)。用掉全部的\[(\d+)\/(\d+)\]，還剩多少(公升|公斤)？$/);
    if (a) {
      if (a[4] !== a[7] || +a[6] === 0 || +a[5] > +a[6]) fail();
      return dec(+a[1] * +a[3] * (1 - +a[5] / +a[6]));
    }
    a = p.match(/^.{1,10}每公斤(\d+(?:\.\d+)?)元。.{1,8}買了(\d+(?:\.\d+)?)公斤，用折價券抵掉總價的\[(\d+)\/(\d+)\]。還要付多少元？$/);
    if (a) {
      if (+a[4] === 0 || +a[3] > +a[4]) fail();
      return dec(+a[1] * +a[2] * (1 - +a[3] / +a[4]));
    }
    fail();
  },
  'f-r6-relation-r1'(d) {
    const p = one(d).prompt.replace(/\s/g, '');
    const c = (d.context || '').replace(/\s/g, '');
    const r = (one(d).figure || d.figure)?.rows;
    if (!Array.isArray(r) || r.length < 2 || r.some(v => v.length !== 2 || v.some(x => typeof x !== 'number' || !Number.isFinite(x)))) fail();
    let a, expected;
    if ((a = c.match(/入場費是(\d+)元，每玩一次遊戲再付(\d+)元/))) {
      expected = x => +a[1] + +a[2] * x;
    } else if ((a = c.match(/哥哥比弟弟大(\d+)歲/))) {
      expected = x => x + +a[1];
    } else if ((a = c.match(/每(?:盒|袋)(?:有|裝)(\d+)(?:顆|片)/))) {
      expected = x => +a[1] * x;
    } else fail();
    if (r.some(([x, y]) => Math.abs(y - expected(x)) > 1e-8)) fail();
    const q = p.match(/關係可以寫成(.+?)。?」/);
    if (!q) fail();
    const s = q[1].replace(/＋/g, '+').replace(/－/g, '-').replace(/×/g, '*').replace(/＝/g, '=').replace(/（/g, '(').replace(/）/g, ')');
    if (!/^[xy0-9.+*()=-]+$/.test(s) || s.split('=').length !== 2) fail();
    const [l, rr] = s.split('=');
    let f;
    try { f = Function('x', 'y', `return [(${l}),(${rr})]`); } catch (_) { fail(); }
    const points = [...r, ...[0, 1, 5, 10].map(x => [x, expected(x)])];
    return truth(d, points.every(([x, y]) => {
      const v = f(x, y);
      return v.every(Number.isFinite) && Math.abs(v[0] - v[1]) < 1e-8;
    }));
  },
  'f-rel-a1'(d) {
    const p = one(d).prompt.replace(/\s/g, '');
    let match, answer;
    if ((match = p.match(/用一樣長的火柴棒，把(正三角形|正方形)一個接一個排成一列，相鄰的兩個(三角形|正方形)共用一根火柴棒。排(\d+)個(三角形|正三角形|正方形)要用幾根火柴棒？/))) {
      const shape = match[1] === '正三角形' ? '三角形' : '正方形';
      const asked = match[4] === '正三角形' ? '三角形' : match[4];
      const count = Number(match[3]);
      if (match[2] !== shape || asked !== shape || count < 1) fail();
      answer = (shape === '三角形' ? 2 : 3) * count + 1;
    } else if ((match = p.match(/在直線步道的一邊種樹，兩端都要種。每相鄰的兩棵樹之間放(\d+)張椅子。種(\d+)棵樹時，樹和椅子一共有幾個？/))) {
      const chairs = Number(match[1]), trees = Number(match[2]);
      if (trees < 2) fail();
      answer = trees + (trees - 1) * chairs;
    } else if ((match = p.match(/一張長方形桌子可以坐(\d+)人：兩條長邊各坐(\d+)人，兩條短邊各坐(\d+)人。把桌子的短邊相接，排成一長列，相接的短邊不坐人。(\d+)張桌子一共可以坐幾人？/))) {
      const [total, longSide, shortSide, count] = match.slice(1).map(Number);
      if (count < 1 || total !== 2 * (longSide + shortSide)) fail();
      answer = 2 * longSide * count + 2 * shortSide;
    } else {
      fail();
    }
    if (!Number.isSafeInteger(answer) || answer < 0) fail();
    return num(answer);
  },
  'f-rel-b1'(d) {
    const item = one(d);
    const table = item.figure || d.figure;
    if (!table || table.type !== 'table' || !Array.isArray(table.head) || table.head.length !== 2 || !Array.isArray(table.rows)) fail();
    const head = table.head.map(v => String(v).replace(/\s/g, ''));
    const complete = [], missing = [];
    for (const row of table.rows) {
      if (!Array.isArray(row) || row.length !== 2) fail();
      const cells = row.map(v => String(v).trim());
      const unknown = cells.map(v => v === '？' || v === '?');
      if (unknown[0] && unknown[1]) fail();
      const values = cells.map((v, i) => {
        if (unknown[i]) return null;
        if (!/^\d+(?:\.\d+)?$/.test(v)) fail();
        const n = Number(v);
        if (!Number.isFinite(n) || n < 0) fail();
        return n;
      });
      if (unknown[0] || unknown[1]) {
        const index = unknown[0] ? 0 : 1;
        missing.push({ index, known: values[1 - index] });
      } else {
        complete.push(values);
      }
    }
    if (missing.length !== 1 || complete.length < 2) fail();
    const { index, known } = missing[0];
    const h = head.join('');
    const close = (a, b) => Math.abs(a - b) < 1e-9;
    let answer;
    if (/用掉/.test(h) && /剩下/.test(h) && /總張數固定/.test(item.prompt.replace(/\s/g, ''))) {
      const sum = complete[0][0] + complete[0][1];
      if (!complete.every(([a, b]) => close(a + b, sum))) fail();
      answer = sum - known;
    } else if (/妹妹的年齡/.test(head[0]) && /姐姐的年齡/.test(head[1])) {
      const difference = complete[0][1] - complete[0][0];
      if (difference <= 0 || !complete.every(([a, b]) => close(b - a, difference))) fail();
      answer = index === 1 ? known + difference : known - difference;
    } else if (/每盒裝的個數/.test(head[0]) && /盒數/.test(head[1])) {
      const match = h.match(/一共(\d+)個/);
      if (!match) fail();
      const total = Number(match[1]);
      if (total <= 0 || known <= 0 || !complete.every(([a, b]) => a > 0 && b > 0 && close(a * b, total))) fail();
      answer = total / known;
    } else if (/盒數/.test(head[0]) && /每盒一樣多/.test(head[0]) && /鉛筆/.test(head[1])) {
      const row = complete.find(([a]) => a > 0);
      if (!row) fail();
      const ratio = row[1] / row[0];
      if (ratio <= 0 || !complete.every(([a, b]) => close(b, a * ratio))) fail();
      answer = index === 1 ? known * ratio : known / ratio;
    } else {
      fail();
    }
    if (!Number.isFinite(answer) || answer < 0 || !close(answer, Math.round(answer)) || !Number.isSafeInteger(Math.round(answer))) fail();
    return num(Math.round(answer));
  },
};
export const R6_IDS = Object.keys(SOLVERS);
export const solve = (id, data) => [(SOLVERS[id] ?? fail)(data)];
