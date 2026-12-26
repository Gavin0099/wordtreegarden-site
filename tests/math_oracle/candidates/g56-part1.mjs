// 五、六年級離線候選的獨立求解：由沒看過出題程式的一方只看學生題面寫成。
const fail = () => { throw new Error("資料不足、矛盾或結果不合理"); };
const gcd = (a, b) => {
  a = a < 0n ? -a : a;
  b = b < 0n ? -b : b;
  while (b) [a, b] = [b, a % b];
  return a;
};
const rat = (n, d = 1n) => {
  if (!d) fail();
  if (d < 0n) [n, d] = [-n, -d];
  const g = gcd(n, d);
  return g ? [n / g, d / g] : [0n, 1n];
};
const mul = (a, b) => rat(a[0] * b[0], a[1] * b[1]);
const eq = (a, b) => a[0] === b[0] && a[1] === b[1];
const parse = s => {
  if (!/^\d+(?:\.\d+)?$/.test(s)) fail();
  const [a, b = ""] = s.split(".");
  return rat(BigInt(a + b), 10n ** BigInt(b.length));
};
const integer = x => {
  if (x[1] !== 1n) fail();
  return x[0];
};
const jsInt = n => {
  const v = Number(n);
  if (!Number.isSafeInteger(v)) fail();
  return v;
};
const number = n => {
  if (n < 0n) fail();
  return { kind: "number", value: jsInt(n) };
};
const numbers = ns => {
  if (ns.some(n => n < 0n)) fail();
  return { kind: "numbers", values: ns.map(jsInt) };
};
const fraction = x => ({
  kind: "fraction", numerator: jsInt(x[0]), denominator: jsInt(x[1])
});
const decimal = ([n, d]) => {
  let t = d, a = 0, b = 0;
  while (t % 2n === 0n) { t /= 2n; a++; }
  while (t % 5n === 0n) { t /= 5n; b++; }
  if (t !== 1n) fail();
  const k = Math.max(a, b), scale = 10n ** BigInt(k);
  const v = n * scale / d, sign = v < 0n ? "-" : "";
  const s = (v < 0n ? -v : v).toString().padStart(k + 1, "0");
  const out = k ? `${s.slice(0, -k)}.${s.slice(-k)}`.replace(/\.?0+$/, "") : s;
  return { kind: "decimal", value: sign + out };
};
const choice = (truth, r) => {
  if (!r || r.multi !== false || !Array.isArray(r.options) ||
      r.options.length !== 2 || r.options[0] !== "對" || r.options[1] !== "不對") fail();
  return { kind: "choice", indexes: [truth ? 0 : 1] };
};
const nums = p => (p.match(/\d+(?:\.\d+)?/g) || []).map(parse);
const positive = (...xs) => { if (xs.some(x => x <= 0n)) fail(); };
const lcm = (a, b) => { positive(a, b); return a / gcd(a, b) * b; };
const capture = (p, re) => {
  const m = p.match(re);
  if (!m) fail();
  return m;
};

export const SOLVERS = [
  {
    match: (p, f, r) => r?.type === "decimal" && /^\s*\d+(?:\.\d+)?\s*×\s*\d+(?:\.\d+)?\s*[＝=]/.test(p),
    solve: p => {
      const [a, b] = nums(p);
      return decimal(mul(a, b));
    }
  },
  {
    match: (p, f, r) => r?.type === "number" && /每.+買.+要付/.test(p),
    solve: p => {
      const m = capture(p, /每(.+?)\s*(\d+(?:\.\d+)?)\s*元.*?買\s*(\d+(?:\.\d+)?)\s*(.+?)\s*要付/);
      if (m[1].trim() !== m[4].trim()) fail();
      return number(integer(mul(parse(m[2]), parse(m[3]))));
    }
  },
  {
    match: p => /已經知道.*×.*所以.*×/.test(p),
    solve: (p, f, r) => {
      const m = capture(p, /(\d+(?:\.\d+)?)\s*×\s*(\d+(?:\.\d+)?)\s*[＝=]\s*(\d+(?:\.\d+)?).*?所以\s*(\d+(?:\.\d+)?)\s*×\s*(\d+(?:\.\d+)?)\s*[＝=]\s*(\d+(?:\.\d+)?)/);
      const x = m.slice(1).map(parse);
      if (!eq(mul(x[0], x[1]), x[2])) fail();
      return choice(eq(mul(x[3], x[4]), x[5]), r);
    }
  },
  {
    match: (p, f, r) => r?.type === "number" && /公頃/.test(p) && /公畝/.test(p) && /平方公尺/.test(p),
    solve: p => {
      const m = capture(p, /(\d+)\s*公頃\s*(\d+)\s*公畝/);
      return number(BigInt(m[1]) * 10000n + BigInt(m[2]) * 100n);
    }
  },
  {
    match: (p, f) => f?.type === "sector" && /扇形/.test(p),
    solve: (p, f, r) => {
      if (f.whole !== true || !Number.isSafeInteger(f.angle) || f.angle < 0 || f.angle > 360) fail();
      const angle = BigInt(f.angle);
      const m = p.match(/\[(\d+)\/(\d+)\]/);
      if (m && !eq(rat(BigInt(m[1]), BigInt(m[2])), rat(angle, 360n))) fail();
      if (r.type === "fraction" && /幾分之幾/.test(p)) return fraction(rat(angle, 360n));
      if (r.type === "number" && m && /圓心角/.test(p)) return number(angle);
      return fail();
    }
  },
  {
    match: p => /平分成.*份.*拿走.*份.*剩下.*圓心角/.test(p),
    solve: p => {
      const m = capture(p, /平分成\s*(\d+)\s*份.*?拿走其中\s*(\d+)\s*份/);
      const a = BigInt(m[1]), b = BigInt(m[2]);
      positive(a);
      if (b > a) fail();
      return number(integer(rat(360n * (a - b), a)));
    }
  },
  {
    match: p => /長方體中/.test(p) && /互相(?:垂直|平行)/.test(p),
    solve: (p, f, r) => {
      const axis = { 左: 0, 右: 0, 前: 1, 後: 1, 上: 2, 下: 2 };
      let m = p.match(/([左右前後上下])面和([左右前後上下])面互相(垂直|平行)/);
      if (m) {
        if (m[1] === m[2]) fail();
        return choice((axis[m[1]] === axis[m[2]]) === (m[3] === "平行"), r);
      }
      m = p.match(/(?:有|只有)\s*(\d+)\s*(條邊|個面)和([左右前後上下])面互相(垂直|平行)/);
      if (!m) fail();
      const count = m[2] === "個面" ? (m[4] === "平行" ? 1n : 4n)
        : (m[4] === "垂直" ? 4n : 8n);
      return choice(BigInt(m[1]) === count, r);
    }
  },
  {
    match: p => /最大公因數/.test(p) && /最小公倍數/.test(p),
    solve: (p, f, r) => {
      const [a, b] = nums(p).map(integer);
      positive(a, b);
      const values = { 最大公因數: gcd(a, b), 最小公倍數: lcm(a, b) };
      if (!Array.isArray(r.labels) || r.labels.length !== 2 ||
          new Set(r.labels).size !== 2 || r.labels.some(x => !(x in values))) fail();
      return numbers(r.labels.map(x => values[x]));
    }
  },
  {
    match: p => /剪成.*一樣長/.test(p) && /最長/.test(p) && /不能有剩下/.test(p),
    solve: p => {
      const [a, b] = nums(p).map(integer);
      positive(a, b);
      return number((a + b) / gcd(a, b));
    }
  },
  {
    match: p => /長方形/.test(p) && /同一個方向/.test(p) && /最小的正方形/.test(p),
    solve: (p, f, r) => {
      const m = capture(p, /長\s*(\d+)\s*(.+?)\s*[、，,]\s*寬\s*(\d+)\s*(.+?)的長方形/);
      if (m[2].trim() !== m[4].trim()) fail();
      const a = BigInt(m[1]), b = BigInt(m[3]), s = lcm(a, b);
      const values = { 邊長: s, 數量: s / a * (s / b) };
      if (!Array.isArray(r.labels) || r.labels.length !== 2 ||
          new Set(r.labels).size !== 2 || r.labels.some(x => !(x in values))) fail();
      return numbers(r.labels.map(x => values[x]));
    }
  },
  {
    match: p => /\d+\s*和\s*\d+\s*互質/.test(p),
    solve: (p, f, r) => {
      const m = capture(p, /(\d+)\s*和\s*(\d+)\s*互質/);
      const a = BigInt(m[1]), b = BigInt(m[2]);
      positive(a, b);
      return choice(gcd(a, b) === 1n, r);
    }
  },
  {
    match: (p, f, r) => r?.type === "numbers" && /一共有|買了/.test(p) && /各/.test(p),
    solve: (p, f, r) => {
      let names, weights, total, sum, m;
      if ((m = p.match(/(\d+)\s*元和\s*(\d+)\s*元的硬幣一共有\s*(\d+)\s*個.*?合起來是\s*(\d+)\s*元/))) {
        names = [`${m[1]} 元硬幣`, `${m[2]} 元硬幣`];
        weights = [BigInt(m[1]), BigInt(m[2])];
        total = BigInt(m[3]); sum = BigInt(m[4]);
      } else if ((m = p.match(/(.+?)每張\s*(\d+)\s*元[，,]\s*(.+?)每張\s*(\d+)\s*元.*?買了\s*(\d+)\s*張票.*?(?:付|是)\s*(\d+)\s*元/))) {
        names = [m[1].trim(), m[3].trim()];
        weights = [BigInt(m[2]), BigInt(m[4])];
        total = BigInt(m[5]); sum = BigInt(m[6]);
      } else if ((m = p.match(/(?:籠子裡的)?(.+?)和(.+?)一共有\s*(\d+)\s*(?:隻|輛).*?合起來有\s*(\d+)\s*(?:隻腳|個輪子)/))) {
        names = [m[1].replace(/^籠子裡的/, "").trim(), m[2].trim()];
        const measures = { 雞: 2n, 兔子: 4n, 兔: 4n, 腳踏車: 2n, 三輪車: 3n };
        weights = names.map(x => measures[x]);
        if (weights.some(x => x === undefined)) fail();
        total = BigInt(m[3]); sum = BigInt(m[4]);
      } else return fail();
      positive(total, ...weights);
      const [a, b] = weights;
      if (a === b) fail();
      const x = integer(rat(sum - b * total, a - b)), y = total - x;
      if (x < 0n || y < 0n || a * x + b * y !== sum) fail();
      if (!Array.isArray(r.labels) || r.labels.length !== 2) fail();
      const values = names.map((name, i) => [name.replace(/\s+/g, ""), [x, y][i]]);
      const ordered = r.labels.map(label => {
        const found = values.filter(([name]) => name === label.replace(/\s+/g, ""));
        if (found.length !== 1) fail();
        return found[0][1];
      });
      if (new Set(r.labels).size !== 2) fail();
      return numbers(ordered);
    }
  }
];
