// 五、六年級離線候選的獨立求解：由沒看過出題程式的一方只看學生題面寫成。
const fail = () => { throw new Error("資料不足、矛盾或無法判斷"); };
const int = x => {
  if (!/^\d+$/.test(String(x))) fail();
  return BigInt(x);
};
const positive = x => {
  const n = int(x);
  if (n <= 0n) fail();
  return n;
};
const gcd = (a, b) => b ? gcd(b, a % b) : a;
const rat = (n, d = 1n) => {
  if (d <= 0n) fail();
  const g = gcd(n < 0n ? -n : n, d);
  return [n / g, d / g];
};
const parse = s => {
  if (!/^\d+(?:\.\d+)?$/.test(String(s))) fail();
  const [a, b = ""] = String(s).split(".");
  return rat(BigInt(a + b), 10n ** BigInt(b.length));
};
const mul = (a, b) => rat(a[0] * b[0], a[1] * b[1]);
const div = (a, b) => {
  if (b[0] <= 0n) fail();
  return rat(a[0] * b[1], a[1] * b[0]);
};
const add = (a, b) => rat(a[0] * b[1] + b[0] * a[1], a[1] * b[1]);
const eq = (a, b) => a[0] * b[1] === b[0] * a[1];
const safe = n => {
  const v = Number(n);
  if (!Number.isSafeInteger(v) || BigInt(v) !== n) fail();
  return v;
};
const decimal = ([n, d]) => {
  if (n < 0n) fail();
  let k = 0n, t = d;
  while (t % 2n === 0n) { t /= 2n; k++; }
  let j = 0n;
  while (t % 5n === 0n) { t /= 5n; j++; }
  if (t !== 1n) fail();
  const places = k > j ? k : j;
  const scale = 10n ** places;
  const s = (n * scale / d).toString().padStart(safe(places) + 1, "0");
  if (!places) return s;
  return (s.slice(0, -safe(places)) + "." + s.slice(-safe(places)))
    .replace(/0+$/, "").replace(/\.$/, "");
};
const answer = (r, x) => {
  if (r.type === "decimal") return { kind: "decimal", value: decimal(x) };
  if (r.type === "number") {
    if (x[1] !== 1n) fail();
    return { kind: "number", value: safe(x[0]) };
  }
  if (r.type === "fraction")
    return { kind: "fraction", numerator: safe(x[0]), denominator: safe(x[1]) };
  fail();
};
const choice = (r, tests) => {
  if (r.type !== "choice" || r.multi || !Array.isArray(r.options) ||
      tests.length !== r.options.length) fail();
  const indexes = tests.flatMap((v, i) => v ? [i] : []);
  if (indexes.length !== 1) fail();
  return { kind: "choice", indexes };
};
const truth = (r, v) => choice(r, r.options.map(o => {
  if (o === "對") return v;
  if (o === "不對") return !v;
  return fail();
}));
const prime = n => {
  if (n < 2n) return false;
  for (let i = 2n; i * i <= n; i++) if (n % i === 0n) return false;
  return true;
};
const timeAnswer = (r, seconds) => {
  if (r.type !== "numbers" || seconds < 0n ||
      JSON.stringify(r.units) !== JSON.stringify(["分", "秒"])) fail();
  return { kind: "numbers", values: [safe(seconds / 60n), safe(seconds % 60n)] };
};
const table = f => {
  if (f?.type !== "table" || !Array.isArray(f.rows) || !Array.isArray(f.head)) fail();
  if (new Set(f.rows.map(r => r[0])).size !== f.rows.length) fail();
  return f.rows;
};
const numField = x => {
  const m = String(x).match(/^\s*(\d+(?:\.\d+)?)\s*\D*$/);
  if (!m) fail();
  const v = parse(m[1]);
  if (v[0] <= 0n) fail();
  return v;
};
const textNumbers = (f, expected) => {
  if (!Array.isArray(f.texts) || f.texts.length !== expected.length) fail();
  f.texts.forEach((s, i) => {
    const m = String(s).match(/\d+(?:\.\d+)?/g);
    if (!m || m.length !== 1 || !eq(parse(m[0]), expected[i])) fail();
  });
};

export const SOLVERS = [
  {
    match: p => /個\s*1\s*、.*個\s*0\.1\s*、.*個\s*0\.01\s*和.*個\s*0\.001/.test(p),
    solve: (p, f, r) => {
      const m = p.match(/(\d+)\s*個\s*1\s*、\s*(\d+)\s*個\s*0\.1\s*、\s*(\d+)\s*個\s*0\.01\s*和\s*(\d+)\s*個\s*0\.001/);
      if (!m) fail();
      return answer(r, rat(int(m[1]) * 1000n + int(m[2]) * 100n + int(m[3]) * 10n + int(m[4]), 1000n));
    }
  },
  {
    match: p => /(?:共重|平均每|每個|每張|疊起來)/.test(p) && /(?:厚|重)/.test(p) && !/時|分|秒/.test(p),
    solve: (p, f, r) => {
      const quantities = [...p.matchAll(/(\d+)\s*(?:枝|粒|顆|張|個|片|支|枚|本|塊|袋|盒|瓶|包|件|隻|雙|只|條|根|枚)/g)];
      const measures = [...p.matchAll(/(?:重|厚)\s*(\d+(?:\.\d+)?)\s*([^\s。，？]+)/g)];
      if (quantities.length !== 1 || measures.length !== 1) fail();
      const count = positive(quantities[0][1]);
      const value = parse(measures[0][1]);
      if (value[0] <= 0n || (r.unit && measures[0][2] !== r.unit)) fail();
      const totalGiven = /(?:共重|一疊|疊.*厚)/.test(p.slice(0, measures[0].index + measures[0][0].length)) &&
        /平均每|每個|每張|每粒|每顆/.test(p);
      return answer(r, totalGiven ? div(value, [count, 1n]) : mul(value, [count, 1n]));
    }
  },
  {
    match: p => /代表的數.*代表的數.*倍/.test(p),
    solve: (p, f, r) => {
      const m = p.match(/在\s*(\d+(?:\.\d+)?)\s*裡.*?(個位|十分位|百分位|千分位)的\s*(\d)\s*代表的數.*?(個位|十分位|百分位|千分位)的\s*(\d)\s*代表的數的\s*(\d+)\s*倍/);
      if (!m) fail();
      const positions = { 個位: 0, 十分位: 1, 百分位: 2, 千分位: 3 };
      const [whole, frac = ""] = m[1].split(".");
      const digit = pos => pos === 0 ? whole.at(-1) : frac[pos - 1];
      const a = positions[m[2]], b = positions[m[4]];
      if (digit(a) !== m[3] || digit(b) !== m[5] || m[5] === "0") fail();
      const x = rat(int(m[3]), 10n ** BigInt(a));
      const y = rat(int(m[5]) * positive(m[6]), 10n ** BigInt(b));
      return truth(r, eq(x, y));
    }
  },
  {
    match: p => /\d+\s*分\s*\d+\s*秒\s*[×x]\s*\d+/.test(p),
    solve: (p, f, r) => {
      const m = p.match(/(\d+)\s*分\s*(\d+)\s*秒\s*[×x]\s*(\d+)/);
      const s = int(m[2]);
      if (s >= 60n) fail();
      return timeAnswer(r, (int(m[1]) * 60n + s) * positive(m[3]));
    }
  },
  {
    match: (p, f, r) => r?.type === "numbers" && /一共用了|照這樣的速度/.test(p) && /\d+\s*分\s*\d+\s*秒/.test(p),
    solve: (p, f, r) => {
      const t = p.match(/(\d+)\s*分\s*(\d+)\s*秒/);
      const counts = [...p.matchAll(/(\d+)\s*(?:圈|隻|雙|個|次|件|張|朵|條|份|本|杯|盒|趟|道|題)/g)];
      if (!t || counts.length !== 1 || int(t[2]) >= 60n) fail();
      let s = int(t[1]) * 60n + int(t[2]);
      const n = positive(counts[0][1]);
      if (/一共用了/.test(p)) {
        if (s % n) fail();
        s /= n;
      } else if (/照這樣的速度/.test(p)) s *= n;
      else fail();
      return timeAnswer(r, s);
    }
  },
  {
    match: (p, f) => f?.type === "table" && /平均做.*比較快/.test(p),
    solve: (p, f, r) => {
      const rows = table(f);
      if (rows.length !== 2 || !/開始/.test(f.head[1]) || !/結束/.test(f.head[2])) fail();
      const clock = s => {
        const m = String(s).match(/^(\d+)\s*時\s*(\d+)\s*分$/);
        if (!m || int(m[1]) >= 24n || int(m[2]) >= 60n) fail();
        return int(m[1]) * 60n + int(m[2]);
      };
      const rates = rows.map(row => {
        if (row.length !== 4) fail();
        const duration = clock(row[2]) - clock(row[1]);
        if (duration <= 0n) fail();
        return div([duration, 1n], numField(row[3]));
      });
      const m = p.match(/紀錄[，,]\s*(.+?)平均做.*比較快/);
      if (!m) fail();
      const i = rows.findIndex(row => row[0] === m[1]);
      if (i < 0) fail();
      const j = 1 - i;
      return truth(r, rates[i][0] * rates[j][1] < rates[j][0] * rates[i][1]);
    }
  },
  {
    match: p => /哪一個數是質數/.test(p),
    solve: (p, f, r) => choice(r, r.options.map(o => prime(int(o))))
  },
  {
    match: p => /質因數分解.*哪一個寫法正確/.test(p),
    solve: (p, f, r) => {
      const m = p.match(/把\s*(\d+)\s*做質因數分解/);
      if (!m) fail();
      const target = positive(m[1]);
      return choice(r, r.options.map(o => {
        if (!/^\s*\d+(?:\s*[×x]\s*\d+)*\s*$/.test(o)) fail();
        const factors = o.split(/[×x]/).map(s => int(s.trim()));
        return factors.every(prime) && factors.reduce((a, b) => a * b, 1n) === target;
      }));
    }
  },
  {
    match: p => /說[：:].*[質合]數/.test(p) && !/表中|紀錄/.test(p),
    solve: (p, f, r) => {
      const m = p.match(/[「「](.*?)[。」」]/);
      if (!m) fail();
      const s = m[1].replace(/\s+/g, "");
      const statements = new Map([
        ["大於1的整數，不是質數就是合數", true],
        ["合數至少有三個因數", true],
        ["兩個不同的質數相乘，積只有兩個因數", false],
        ["合數一定是偶數", false],
        ["兩個大於2的質數相加，和一定是偶數", true],
        ["1是質數", false],
        ["兩個連續的整數不可能都是質數", false],
        ["兩個質數相乘，積一定是合數", true],
        ["質數都是奇數", false],
        ["兩個質數相加，和一定是質數", false],
        ["大於1的奇數都是質數", false],
        ["偶數都是合數", false],
        ["偶數裡只有2是質數", true],
        ["兩個合數相加，和一定是合數", false]
      ]);
      if (!statements.has(s)) fail();
      return truth(r, statements.get(s));
    }
  },
  {
    match: (p, f) => f?.type === "triprismfigure" && /三角柱.*體積/.test(p),
    solve: (p, f, r) => {
      const values = [f.a, f.b, f.long].map(numField);
      textNumbers(f, values);
      return answer(r, div(values.reduce(mul, [1n, 1n]), [2n, 1n]));
    }
  },
  {
    match: (p, f) => f?.type === "cylinderfigure" && /圓柱.*體積/.test(p),
    solve: (p, f, r) => {
      if (!/圓周率用\s*3\.14/.test(p) || !["r", "d"].includes(f.by)) fail();
      const radius = numField(f.r), height = numField(f.h);
      const shown = f.by === "d" ? mul(radius, [2n, 1n]) : radius;
      textNumbers(f, [shown, height]);
      if (!(f.by === "d" ? /直徑/.test(f.texts[0]) : /半徑/.test(f.texts[0])) || !/高/.test(f.texts[1])) fail();
      return answer(r, mul(mul(mul(radius, radius), height), [157n, 50n]));
    }
  },
  {
    match: p => /圓柱.*直徑.*側面.*面積/.test(p),
    solve: (p, f, r) => {
      const m = p.match(/直徑是\s*(\d+(?:\.\d+)?)\s*(\S+?)[，,]高是\s*(\d+(?:\.\d+)?)\s*(\S+?)[。.,]/);
      if (!m || m[2] !== m[4] || !/圓周率用\s*3\.14/.test(p)) fail();
      const d = numField(m[1]), h = numField(m[3]);
      return answer(r, mul(mul(d, h), [157n, 50n]));
    }
  },
  {
    match: (p, f) => f?.type === "table" && /柱體容器.*裝得最多/.test(p),
    solve: (p, f, r) => {
      const rows = table(f);
      if (!/底面積/.test(f.head[1]) || !/高/.test(f.head[2])) fail();
      const volumes = rows.map(row => {
        if (row.length !== 3) fail();
        return mul(numField(row[1]), numField(row[2]));
      });
      return choice(r, r.options.map(o => {
        const i = rows.findIndex(row => row[0] === o);
        if (i < 0) fail();
        return volumes.every((v, j) => i === j || volumes[i][0] * v[1] > v[0] * volumes[i][1]);
      }));
    }
  },
  {
    match: (p, f) => f?.type === "table" && /圓柱的體積比較大/.test(p),
    solve: (p, f, r) => {
      const rows = table(f);
      if (rows.length !== 2 || !/半徑/.test(f.head[1]) || !/高/.test(f.head[2])) fail();
      const volumes = rows.map(row => {
        if (row.length !== 3) fail();
        const radius = numField(row[1]);
        return mul(mul(radius, radius), numField(row[2]));
      });
      const m = p.match(/[「](.+?)圓柱的體積比較大/);
      if (!m) fail();
      const i = rows.findIndex(row => row[0] === m[1]);
      if (i < 0) fail();
      const j = 1 - i;
      return truth(r, volumes[i][0] * volumes[j][1] > volumes[j][0] * volumes[i][1]);
    }
  }
];
