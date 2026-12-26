// 五、六年級離線候選的獨立求解：由沒看過出題程式的一方只看學生題面寫成。
const fail = () => { throw new Error("資料不足、矛盾或無法判斷"); };
const abs = x => x < 0n ? -x : x;
const gcd = (a, b) => b === 0n ? abs(a) : gcd(b, a % b);

// 所有數值以最簡有理數表示。
function rat(n, d = 1n) {
  if (d === 0n) fail();
  if (d < 0n) { n = -n; d = -d; }
  const g = gcd(n, d);
  return [n / g, d / g];
}
function parse(s) {
  s = String(s).trim();
  let m;
  if ((m = s.match(/^\[(\d+)\s+(\d+)\/(\d+)\]$/)))
    return rat(BigInt(m[1]) * BigInt(m[3]) + BigInt(m[2]), BigInt(m[3]));
  if ((m = s.match(/^\[(\d+)\/(\d+)\]$/)))
    return rat(BigInt(m[1]), BigInt(m[2]));
  if ((m = s.match(/^(\d+)(?:\.(\d+))?(%)?$/))) {
    const d = 10n ** BigInt((m[2] || "").length) * (m[3] ? 100n : 1n);
    return rat(BigInt(m[1] + (m[2] || "")), d);
  }
  return fail();
}
const mul = (a, b) => rat(a[0] * b[0], a[1] * b[1]);
const div = (a, b) => rat(a[0] * b[1], a[1] * b[0]);
const add = (a, b) => rat(a[0] * b[1] + b[0] * a[1], a[1] * b[1]);
const sub = (a, b) => rat(a[0] * b[1] - b[0] * a[1], a[1] * b[0]);
const cmp = (a, b) => a[0] * b[1] < b[0] * a[1] ? -1 :
  a[0] * b[1] > b[0] * a[1] ? 1 : 0;
const one = [1n, 1n];
const token = String.raw`(?:\[\d+\s+\d+\/\d+\]|\[\d+\/\d+\]|\d+(?:\.\d+)?%?)`;
function get(s, re) {
  const m = s.match(re);
  if (!m) fail();
  return m;
}
function integer(x) {
  if (x[1] !== 1n || x[0] < 0n || x[0] > BigInt(Number.MAX_SAFE_INTEGER)) fail();
  return Number(x[0]);
}
function number(x) { return { kind: "number", value: integer(x) }; }
function fraction(x) {
  if (x[0] < 0n || x[0] > BigInt(Number.MAX_SAFE_INTEGER) ||
      x[1] > BigInt(Number.MAX_SAFE_INTEGER)) fail();
  return { kind: "fraction", numerator: Number(x[0]), denominator: Number(x[1]) };
}
function choice(response, test) {
  if (!response || !Array.isArray(response.options) || response.multi) fail();
  const indexes = [];
  response.options.forEach((option, i) => { if (test(option)) indexes.push(i); });
  if (indexes.length !== 1) fail();
  return { kind: "choice", indexes };
}
function truth(response, value) {
  return choice(response, option => {
    if (option === "對") return value;
    if (option === "不對") return !value;
    return fail();
  });
}
function grid(figure) {
  if (figure?.type !== "gridfigure" || !Array.isArray(figure.axis) ||
      figure.axis.length !== 2) fail();
  const [a, b] = figure.axis;
  if (!a || !b || a.length !== 2 || b.length !== 2 ||
      ![...a, ...b].every(Number.isSafeInteger)) fail();
  const note = get(figure.note || "", /每一小格的邊長是\s*(\d+)\s*公分/);
  const scale = BigInt(note[1]);
  if (scale <= 0n || (a[0] !== b[0] && a[1] !== b[1]) ||
      (a[0] === b[0] && a[1] === b[1])) fail();
  return { vertical: a[0] === b[0], axis: a[0] === b[0] ? a[0] : a[1], scale };
}
function points(figure, g) {
  if (!Array.isArray(figure.shapes) || figure.shapes.length !== 1) fail();
  const p = figure.shapes[0].points;
  if (!Array.isArray(p) || p.length < 3 ||
      !p.every(v => Array.isArray(v) && v.length === 2 && v.every(Number.isSafeInteger))) fail();
  const sides = p.map(v => (g.vertical ? v[0] : v[1]) - g.axis);
  if (sides.some(x => x > 0) && sides.some(x => x < 0)) fail();
  return p;
}

// 每個項目依題目結構辨識，並從資料計算。
export const SOLVERS = [
  {
    match: (p, f, r) => r?.type === "fraction" && /平分成/.test(p) && !/\[/.test(p),
    solve: p => {
      const m = get(p, new RegExp(`把\\s*(${token})\\s*[^，。]*?平分成\\s*(\\d+)`));
      const a = parse(m[1]), b = parse(m[2]);
      if (a[0] <= 0n || b[0] <= 0n) fail();
      return fraction(div(a, b));
    }
  },
  {
    match: (p, f, r) => r?.type === "choice" && /平分成/.test(p) && /每段/.test(p),
    solve: (p, f, r) => {
      const m = get(p, new RegExp(`把\\s*(${token})\\s*[^。]*?平分成\\s*(\\d+)`));
      const a = parse(m[1]), b = parse(m[2]);
      if (a[0] <= 0n || b[0] <= 0n) fail();
      const target = div(/占全長/.test(p) ? one : a, b);
      if (!/占全長|每段長/.test(p)) fail();
      return choice(r, o => cmp(parse(o), target) === 0);
    }
  },
  {
    match: (p, f, r) => r?.type === "fraction" && /平分成/.test(p) && /\[/.test(p),
    solve: p => {
      const m = get(p, new RegExp(`把\\s*(${token})\\s*[^，。]*?平分成\\s*(\\d+)`));
      const a = parse(m[1]), b = parse(m[2]);
      if (a[0] <= 0n || b[0] <= 0n) fail();
      return fraction(div(a, b));
    }
  },
  {
    match: p => /最多可以載/.test(p) && /最多還可以再載/.test(p),
    solve: p => {
      const m = get(p, /最多可以載\s*(\d+)\s*公噸[\s\S]*?已經載了\s*(\d+)\s*公斤[\s\S]*?一箱[^，。]*?重\s*(\d+)\s*公斤/);
      const left = BigInt(m[1]) * 1000n - BigInt(m[2]), weight = BigInt(m[3]);
      if (left < 0n || weight <= 0n) fail();
      return number(rat(left / weight));
    }
  },
  {
    match: (p, f) => f?.type === "gridfigure" && /對稱點相距/.test(p),
    solve: (p, f) => {
      const g = grid(f), ps = points(f, g);
      const label = get(p, /([A-Za-z])\s*點和它的對稱點/)[1];
      const marks = (f.marks || []).filter(m => m.text === label);
      if (marks.length !== 1 || !ps.some(v => v[0] === marks[0].at?.[0] && v[1] === marks[0].at?.[1])) fail();
      return number(rat(2n * abs(BigInt((g.vertical ? marks[0].at[0] : marks[0].at[1]) - g.axis)) * g.scale));
    }
  },
  {
    match: (p, f) => f?.type === "gridfigure" && /整個圖形的面積/.test(p),
    solve: (p, f) => {
      const g = grid(f), ps = points(f, g);
      if (!f.shapes[0].fill) fail();
      let twice = 0n;
      for (let i = 0; i < ps.length; i++) {
        const a = ps[i], b = ps[(i + 1) % ps.length];
        twice += BigInt(a[0]) * BigInt(b[1]) - BigInt(a[1]) * BigInt(b[0]);
      }
      if (twice === 0n) fail();
      return number(rat(abs(twice) * g.scale * g.scale));
    }
  },
  {
    match: p => /對稱軸/.test(p) && /說得對嗎/.test(p) && !/圖中/.test(p),
    solve: (p, f, r) => {
      let count;
      const regular = p.match(/正([三四五六七八九十]|\d+)邊形/);
      if (regular) {
        const digits = { 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 };
        count = digits[regular[1]] ?? Number(regular[1]);
        if (!Number.isSafeInteger(count) || count < 3) fail();
      } else if (/正三角形/.test(p)) count = 3;
      else if (/正方形/.test(p)) count = 4;
      else if (/等腰梯形/.test(p)) count = 1;
      else if (/只有兩邊一樣長的三角形/.test(p)) count = 1;
      else if (/四個角都不是直角的菱形/.test(p)) count = 2;
      else if (/長和寬不一樣長的長方形/.test(p)) count = 2;
      else if (/相鄰的邊不一樣長、角也不是直角的平行四邊形/.test(p)) count = 0;
      else fail();
      const claim = /沒有對稱軸/.test(p) ? 0 :
        Number(get(p, /有\s*(\d+)\s*條對稱軸/)[1]);
      return truth(r, count === claim);
    }
  },
  {
    match: (p, f, r) => r?.type === "number" && /是[^，。]*的\s*\d+(?:\.\d+)?%/.test(p),
    solve: p => {
      const m = get(p, /(\d+(?:\.\d+)?)\s*[^，。]+，是[^，。]*的\s*(\d+(?:\.\d+)?%)/);
      const a = parse(m[1]), rate = parse(m[2]);
      if (rate[0] <= 0n) fail();
      return number(div(a, rate));
    }
  },
  {
    match: (p, f) => f?.type === "table" && /表中.+成正比/.test(p),
    solve: (p, f, r) => {
      if (!Array.isArray(f.head) || f.head.length !== 2 ||
          !Array.isArray(f.rows) || f.rows.length < 2) fail();
      const rows = f.rows.map(row => {
        if (!Array.isArray(row) || row.length !== 2 ||
            !row.every(x => Number.isSafeInteger(x) && x >= 0)) fail();
        return row.map(x => BigInt(x));
      });
      const base = rows.find(([x]) => x !== 0n);
      if (!base || base[1] === 0n) fail();
      return truth(r, rows.every(([x, y]) => y * base[0] === x * base[1]));
    }
  }
];
