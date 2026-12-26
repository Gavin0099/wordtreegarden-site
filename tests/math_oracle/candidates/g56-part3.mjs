// 五、六年級離線候選的獨立求解：由沒看過出題程式的一方只看學生題面寫成。
const fail = () => { throw new Error("資料不足、矛盾或無法判定"); };
const ints = s => [...s.matchAll(/\d+/g)].map(x => BigInt(x[0]));
const gcd = (a, b) => { while (b) [a, b] = [b, a % b]; return a < 0n ? -a : a; };
const safe = n => {
  if (n > BigInt(Number.MAX_SAFE_INTEGER) || n < BigInt(Number.MIN_SAFE_INTEGER)) fail();
  return Number(n);
};
const number = n => ({ kind: "number", value: safe(n) });
const frac = (n, d) => {
  if (!d) fail();
  if (d < 0n) [n, d] = [-n, -d];
  const g = gcd(n, d);
  return [n / g, d / g];
};
const fraction = ([n, d]) => ({ kind: "fraction", numerator: safe(n), denominator: safe(d) });
const readFrac = s => {
  const m = /^\[\s*(?:(\d+)\s+)?(\d+)\s*\/\s*(\d+)\s*\]$/.exec(s.trim());
  if (!m) fail();
  const w = BigInt(m[1] || 0), a = BigInt(m[2]), b = BigInt(m[3]);
  if (!b || (m[1] && a >= b)) fail();
  return frac(w * b + a, b);
};
const fractions = s => [...s.matchAll(/\[[^\]]+\]/g)].map(m => readFrac(m[0]));
const div = ([a, b], [c, d]) => frac(a * d, b * c);
const cmp = ([a, b], [c, d]) => a * d < c * b ? -1 : a * d > c * b ? 1 : 0;
const positive = xs => { if (xs.some(x => x <= 0n)) fail(); };
const exact = (a, b) => { if (!b || a % b) fail(); return a / b; };
const choice = (r, truths) => {
  if (!r || r.type !== "choice" || !Array.isArray(r.options) ||
      r.multi !== false || truths.length !== r.options.length) fail();
  const indexes = truths.flatMap((v, i) => v ? [i] : []);
  if (indexes.length !== 1) fail();
  return { kind: "choice", indexes };
};
const yesNo = (r, truth) => choice(r, r.options.map(x => {
  if (x === "對") return truth;
  if (x === "不對") return !truth;
  return fail();
}));
const expect = (r, type) => { if (!r || r.type !== type) fail(); };
const product = xs => xs.reduce((a, b) => a * b, 1n);
const dimensions = p => {
  const ms = [...p.matchAll(/(?:長|寬|高|邊長)\s*(\d+)\s*([^\d、，。]+)/g)];
  return ms.map(m => BigInt(m[1]));
};

export const SOLVERS = [
  {
    match: p => /列出.*因數.*最大公因數/.test(p),
    solve: (p, f, r) => {
      expect(r, "number");
      const a = ints(p);
      if (a.length !== 2) fail();
      positive(a);
      return number(gcd(...a));
    }
  },
  {
    match: p => /分成若干份/.test(p) && /最多可以分成/.test(p) && /剛好分完/.test(p),
    solve: (p, f, r) => {
      expect(r, "number");
      const a = ints(p);
      if (a.length !== 2) fail();
      positive(a);
      return number(gcd(...a));
    }
  },
  {
    match: p => /每\s*\d+/.test(p) && /同時開出/.test(p) && /最少再過/.test(p),
    solve: (p, f, r) => {
      expect(r, "number");
      const a = [...p.matchAll(/每\s*(\d+)/g)].map(m => BigInt(m[1]));
      if (a.length !== 2) fail();
      positive(a);
      return number(a[0] / gcd(...a) * a[1]);
    }
  },
  {
    match: p => /正方形磁磚/.test(p) && /不切割/.test(p) && /剛好鋪滿/.test(p),
    solve: (p, f, r) => {
      const a = dimensions(p);
      if (a.length !== 3) fail();
      positive(a);
      return yesNo(r, a[1] % a[0] === 0n && a[2] % a[0] === 0n);
    }
  },
  {
    match: (p, f) => f?.type === "cuboidfigure" && /長方體.*體積/.test(p),
    solve: (p, f, r) => {
      expect(r, "number");
      const a = [f.w, f.d, f.h].map(x => {
        if (!Number.isSafeInteger(x)) fail();
        return BigInt(x);
      });
      positive(a);
      if (!Array.isArray(f.texts) || f.texts.length !== 3 ||
          f.texts.some((s, i) => {
            const n = ints(s);
            return n.length !== 1 || n[0] !== a[i];
          })) fail();
      return number(product(a));
    }
  },
  {
    match: p => /長方體/.test(p) && /正方體/.test(p) && /裝滿/.test(p) && /不留空隙/.test(p),
    solve: (p, f, r) => {
      expect(r, "number");
      const a = dimensions(p);
      if (a.length !== 4) fail();
      positive(a);
      return number(product(a.slice(0, 3).map(x => exact(x, a[3]))));
    }
  },
  {
    match: p => /長方體/.test(p) && /切掉/.test(p) && /剩下的體積/.test(p),
    solve: (p, f, r) => {
      const a = dimensions(p), m = /剩下的體積是\s*(\d+)/.exec(p);
      if (a.length !== 6 || !m) fail();
      positive(a);
      if (a.slice(3).some((x, i) => x > a[i])) fail();
      return yesNo(r, product(a.slice(0, 3)) - product(a.slice(3)) === BigInt(m[1]));
    }
  },
  {
    match: (p, f, r) => r?.type === "fraction" && /^\s*\[[^\]]+\]\s*÷\s*\[[^\]]+\]\s*[＝=]/.test(p),
    solve: (p, f, r) => {
      const a = fractions(p);
      if (a.length !== 2 || a.some(x => x[0] <= 0n)) fail();
      return fraction(div(...a));
    }
  },
  {
    match: (p, f, r) => r?.type === "number" && /每.+要用/.test(p) && /剛好分完/.test(p) && /\[/.test(p),
    solve: (p, f, r) => {
      const a = fractions(p);
      if (a.length !== 2 || a.some(x => x[0] <= 0n)) fail();
      const [n, d] = div(...a);
      return number(exact(n, d));
    }
  },
  {
    match: (p, f, r) => r?.type === "compare" && /填入/.test(p) && /判斷/.test(p),
    solve: (p, f, r) => {
      const m = /^\s*(\[[^\]]+\])\s*÷\s*(\[[^\]]+\])\s*$/.exec(r.left || "");
      if (!m) fail();
      const a = readFrac(m[1]), b = readFrac(m[2]), c = readFrac(r.right || "");
      if ([a, b, c].some(x => x[0] <= 0n)) fail();
      const v = cmp(div(a, b), c);
      return { kind: "compare", value: v < 0 ? "<" : v > 0 ? ">" : "=" };
    }
  },
  {
    match: (p, f, r) => r?.type === "choice" && /剪到不夠一段為止/.test(p) && /剩下/.test(p),
    solve: (p, f, r) => {
      const a = fractions(p);
      if (a.length !== 2 || a.some(x => x[0] <= 0n)) fail();
      const [n, d] = div(...a), q = n / d;
      const remainder = frac(a[0][0] * a[1][1] - q * a[1][0] * a[0][1], a[0][1] * a[1][1]);
      return choice(r, r.options.map(s => {
        const m = /^\s*(\[[^\]]+\])\s*([^\d\s]+)\s*$/.exec(s);
        if (!m) fail();
        const unit = /長\s*\[[^\]]+\]\s*([^\d\s，。]+)/.exec(p);
        if (!unit || m[2] !== unit[1]) fail();
        return cmp(readFrac(m[1]), remainder) === 0;
      }));
    }
  },
  {
    match: (p, f, r) => r?.type === "choice" && /袋子裡只有/.test(p) && /拿到哪一種/.test(p),
    solve: (p, f, r) => {
      const m = /袋子裡只有(.+?)[，。]球的大小/.exec(p);
      if (!m) fail();
      const entries = m[1].split(/[、，]/).map(s => {
        const x = /^\s*(.+?)\s*(\d+)\s*顆\s*$/.exec(s);
        if (!x) fail();
        return [x[1], BigInt(x[2])];
      });
      const counts = new Map(entries);
      if (counts.size !== entries.length || entries.length < 2 ||
          entries.some(([k, v]) => !k || v <= 0n)) fail();
      const values = entries.map(x => x[1]);
      const min = values.reduce((a, b) => a < b ? a : b);
      const max = values.reduce((a, b) => a > b ? a : b);
      return choice(r, r.options.map(s => {
        if (typeof s !== "string" || !s.endsWith("球")) fail();
        const v = counts.get(s) ?? 0n;
        if (/不可能拿到/.test(p)) return v === 0n;
        if (/最不容易拿到/.test(p)) return v > 0n && v === min;
        if (/最可能拿到/.test(p)) return v > 0n && v === max;
        return fail();
      }));
    }
  },
  {
    match: (p, f) => f?.type === "table" && /袋比較有利/.test(p) && /拿到/.test(p),
    solve: (p, f, r) => {
      if (!Array.isArray(f.head) || !Array.isArray(f.rows) ||
          f.rows.length !== 2 || f.head.length < 3) fail();
      const target = /想拿到(.+?)，選(.+?)袋比較有利/.exec(p);
      if (!target) fail();
      const col = f.head.findIndex((h, i) => i > 0 && h.replace(/（.*$/, "") === target[1]);
      if (col < 1 || f.head.filter((h, i) => i > 0 && h.replace(/（.*$/, "") === target[1]).length !== 1) fail();
      const rows = f.rows.map(row => {
        if (!Array.isArray(row) || row.length !== f.head.length) fail();
        const counts = row.slice(1).map(x => {
          if (!Number.isSafeInteger(x) || x < 0) fail();
          return BigInt(x);
        });
        const total = counts.reduce((a, b) => a + b, 0n);
        if (!total) fail();
        return { name: row[0], probability: frac(counts[col - 1], total) };
      });
      if (rows[0].name === rows[1].name) fail();
      const i = rows.findIndex(x => x.name === target[2]);
      if (i < 0) fail();
      return yesNo(r, cmp(rows[i].probability, rows[1 - i].probability) > 0);
    }
  }
];
