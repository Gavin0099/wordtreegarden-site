// 五、六年級離線候選的獨立求解：由沒看過出題程式的一方只看學生題面寫成。
const fail = () => { throw new Error("資料不足、矛盾或結果不合理"); };
const abs = n => n < 0n ? -n : n;
const gcd = (a, b) => b === 0n ? abs(a) : gcd(b, a % b);
const rat = (n, d = 1n) => {
  if (d === 0n) fail();
  if (d < 0n) [n, d] = [-n, -d];
  const g = gcd(n, d);
  return [n / g, d / g];
};
const mul = (a, b) => rat(a[0] * b[0], a[1] * b[1]);
const div = (a, b) => rat(a[0] * b[1], a[1] * b[0]);
const sub = (a, b) => rat(a[0] * b[1] - b[0] * a[1], a[1] * b[1]);
const eq = (a, b) => a[0] * b[1] === b[0] * a[1];
const parse = x => {
  const s = String(x).trim();
  const f = s.match(/^\[?\s*(?:(\d+)\s+)?(\d+)\s*\/\s*(\d+)\s*\]?$/);
  if (f) return rat(BigInt(f[1] || 0) * BigInt(f[3]) + BigInt(f[2]), BigInt(f[3]));
  const d = s.match(/^(\d+)(?:\.(\d+))?$/);
  if (!d) fail();
  return rat(BigInt(d[1] + (d[2] || "")), 10n ** BigInt((d[2] || "").length));
};
const fractionList = s => [...s.matchAll(/\[(?:\d+\s+)?\d+\s*\/\s*\d+\]/g)].map(m => parse(m[0]));
const integer = x => {
  if (x[1] !== 1n || x[0] < 0n || x[0] > BigInt(Number.MAX_SAFE_INTEGER)) fail();
  return Number(x[0]);
};
const output = (x, response) => {
  if (x[0] < 0n) fail();
  if (response.type === "fraction") {
    return { kind: "fraction", numerator: integer([x[0], 1n]), denominator: integer([x[1], 1n]) };
  }
  if (response.type === "number") return { kind: "number", value: integer(x) };
  if (response.type === "decimal") {
    let d = x[1], twos = 0, fives = 0;
    while (d % 2n === 0n) { d /= 2n; twos++; }
    while (d % 5n === 0n) { d /= 5n; fives++; }
    if (d !== 1n) fail();
    const places = Math.max(twos, fives);
    const scaled = x[0] * 10n ** BigInt(places) / x[1];
    let s = scaled.toString().padStart(places + 1, "0");
    if (places) s = (s.slice(0, -places) + "." + s.slice(-places)).replace(/\.?0+$/, "");
    return { kind: "decimal", value: s };
  }
  fail();
};
const choice = (r, truths) => {
  if (!Array.isArray(r.options) || truths.length !== r.options.length) fail();
  const indexes = truths.flatMap((v, i) => v ? [i] : []);
  if (indexes.length !== 1) fail();
  return { kind: "choice", indexes };
};
const yesno = (r, yes) => choice(r, r.options.map(o => {
  if (o === "對") return yes;
  if (o === "不對") return !yes;
  return fail();
}));
const required = (s, re) => {
  const m = s.match(re);
  if (!m) fail();
  return m;
};
const num = "\\d+(?:\\.\\d+)?";
const pi = rat(314n, 100n);
const figureRadius = f => {
  if (f?.type !== "circlefigure" || !f.texts?.length) fail();
  const r = parse(f.r);
  if (r[0] <= 0n) fail();
  return r;
};
const checkCircle = f => {
  const r = figureRadius(f);
  if (!["r", "d"].includes(f.by) || f.texts.length !== 1) fail();
  const shown = parse(required(f.texts[0], new RegExp(`(${num})`))[1]);
  if (!eq(shown, f.by === "r" ? r : mul(r, [2n, 1n]))) fail();
  return r;
};
const chart = f => {
  if (f?.type !== "linechart" || !Array.isArray(f.items) || f.items.length < 2) fail();
  return f.items.map(item => {
    const value = parse(item.value);
    if (value[0] < 0n || (f.max != null && sub(parse(f.max), value)[0] < 0n) ||
        (f.start != null && sub(value, parse(f.start))[0] < 0n)) fail();
    return { label: String(item.label), value };
  });
};
const findLabel = (items, re) => {
  const found = items.filter(x => re.test(x.label));
  if (found.length !== 1) fail();
  return found[0].value;
};

export const SOLVERS = [
  {
    match: (p, f, r) => r?.type === "fraction" && /^\s*\[.*\]\s*[×＊*]\s*\[.*\]/.test(p),
    solve: (p, f, r) => {
      const a = fractionList(p);
      if (a.length !== 2) fail();
      return output(mul(a[0], a[1]), r);
    }
  },
  {
    match: (p, f, r) => r?.type === "fraction" && /占.*幾分之幾/.test(p) && fractionList(p).length === 2,
    solve: (p, f, r) => {
      const a = fractionList(p);
      if (a.some(x => x[0] > x[1])) fail();
      return output(mul(a[0], a[1]), r);
    }
  },
  {
    match: (p, f, r) => r?.type === "compare" && /[×＊*]/.test(r.left || ""),
    solve: (p, f, r) => {
      const a = fractionList(r.left), b = fractionList(r.right);
      if (a.length !== 2 || b.length !== 1) fail();
      const x = sub(mul(a[0], a[1]), b[0])[0];
      return { kind: "compare", value: x < 0n ? "<" : x > 0n ? ">" : "=" };
    }
  },
  {
    match: (p, f) => f?.type === "linechart" && /相鄰.*增加最多/.test(p),
    solve: (p, f, r) => {
      const a = chart(f);
      let best = [0n, 1n];
      for (let i = 1; i < a.length; i++) {
        const d = sub(a[i].value, a[i - 1].value);
        if (sub(d, best)[0] > 0n) best = d;
      }
      if (best[0] <= 0n) fail();
      return output(best, r);
    }
  },
  {
    match: (p, f) => f?.type === "linechart" && /平均每年長高/.test(p),
    solve: (p, f, r) => {
      const m = required(p, /從\s*(\d+)\s*歲到\s*(\d+)\s*歲/);
      const a = BigInt(m[1]), b = BigInt(m[2]);
      if (b <= a) fail();
      const items = chart(f);
      const x = findLabel(items, new RegExp(`^\\s*${a}\\s*歲\\s*$`));
      const y = findLabel(items, new RegExp(`^\\s*${b}\\s*歲\\s*$`));
      return output(div(sub(y, x), [b - a, 1n]), r);
    }
  },
  {
    match: (p, f, r) => f?.type === "linechart" && r?.type === "choice" && /第\s*\d+\s*週.*第\s*\d+\s*週.*倍/.test(p),
    solve: (p, f, r) => {
      const m = required(p, new RegExp(`第\\s*(\\d+)\\s*週.*?第\\s*(\\d+)\\s*週的\\s*(${num})\\s*倍`));
      const items = chart(f);
      const at = n => findLabel(items, new RegExp(`^\\s*第\\s*${n}\\s*週\\s*$`));
      return yesno(r, eq(at(m[1]), mul(at(m[2]), parse(m[3]))));
    }
  },
  {
    match: (p, f) => /圓周長/.test(p) && (/直徑是幾/.test(p) || f?.kind === "circle"),
    solve: (p, f, r) => {
      if (!/3\.14/.test(p)) fail();
      if (/直徑是幾/.test(p)) {
        const m = required(p, new RegExp(`圓周長是\\s*(${num})`));
        return output(div(parse(m[1]), pi), r);
      }
      return output(mul(mul(checkCircle(f), [2n, 1n]), pi), r);
    }
  },
  {
    match: (p, f) => f?.kind === "circle" && /圓的面積/.test(p),
    solve: (p, f, r) => {
      if (!/3\.14/.test(p)) fail();
      const radius = checkCircle(f);
      return output(mul(mul(radius, radius), pi), r);
    }
  },
  {
    match: p => /車輪.*直徑/.test(p) && /圓周率/.test(p),
    solve: (p, f, r) => {
      if (!/3\.14/.test(p)) fail();
      const diameter = parse(required(p, new RegExp(`直徑是\\s*(${num})\\s*公分`))[1]);
      const circumference = mul(diameter, pi);
      if (/轉了幾圈/.test(p)) {
        const distance = parse(required(p, new RegExp(`(?:騎|前進|走)了\\s*(${num})\\s*公尺`))[1]);
        return output(div(mul(distance, [100n, 1n]), circumference), r);
      }
      const turns = parse(required(p, new RegExp(`轉\\s*(${num})\\s*圈`))[1]);
      return output(div(mul(circumference, turns), [100n, 1n]), r);
    }
  },
  {
    match: (p, f) => ["ring", "insquare"].includes(f?.kind) && /塗色部分.*面積/.test(p),
    solve: (p, f, r) => {
      if (!/3\.14/.test(p)) fail();
      const outer = figureRadius(f), square = x => mul(x, x);
      if (f.kind === "ring") {
        const inner = parse(f.inner);
        if (inner[0] <= 0n || sub(outer, inner)[0] <= 0n) fail();
        const small = parse(required(f.texts.join(" "), new RegExp(`小圓半徑\\s*(${num})`))[1]);
        const large = parse(required(f.texts.join(" "), new RegExp(`大圓半徑\\s*(${num})`))[1]);
        if (!eq(inner, small) || !eq(outer, large)) fail();
        return output(mul(sub(square(outer), square(inner)), pi), r);
      }
      const side = parse(required(f.texts.join(" "), new RegExp(`(${num})`))[1]);
      if (!eq(side, mul(outer, [2n, 1n]))) fail();
      return output(sub(square(side), mul(square(outer), pi)), r);
    }
  },
  {
    match: (p, f, r) => r?.type === "choice" && /甲圓.*乙圓.*倍/.test(p),
    solve: (p, f, r) => {
      const m = required(p, new RegExp(`甲圓的半徑是\\s*(${num}).*?乙圓的半徑是\\s*(${num}).*?乙圓的(面積|周長)是甲圓的\\s*(${num})\\s*倍`));
      let ratio = div(parse(m[2]), parse(m[1]));
      if (m[3] === "面積") ratio = mul(ratio, ratio);
      return yesno(r, eq(ratio, parse(m[4])));
    }
  },
  {
    match: (p, f, r) => f?.kind === "track" && r?.type === "choice" && /外圍走一圈/.test(p),
    solve: (p, f, r) => {
      if (!/3\.14/.test(p) || f.texts?.length !== 2) fail();
      const radius = figureRadius(f), length = parse(f.long);
      const labels = f.texts.map(t => parse(required(t, new RegExp(`(${num})`))[1]));
      if (!eq(labels[0], length) || !eq(labels[1], mul(radius, [2n, 1n]))) fail();
      const perimeter = sub(mul(length, [2n, 1n]), [-mul(mul(radius, [2n, 1n]), pi)[0], mul(mul(radius, [2n, 1n]), pi)[1]]);
      const claimed = parse(required(p, new RegExp(`走一圈是\\s*(${num})`))[1]);
      return yesno(r, eq(perimeter, claimed));
    }
  }
];
