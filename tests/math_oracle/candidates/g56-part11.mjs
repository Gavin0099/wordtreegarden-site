// 五、六年級離線候選的獨立求解：由沒看過出題程式的一方只看學生題面寫成。
// 所有運算使用 BigInt，輸出數值時檢查 JavaScript 的安全整數範圍。
const fail = () => { throw new Error("題目資料不足、矛盾或結果不合理"); };
const int = x => {
  if (!/^\d+$/.test(String(x))) fail();
  return BigInt(x);
};
const out = x => {
  if (x > BigInt(Number.MAX_SAFE_INTEGER) || x < BigInt(Number.MIN_SAFE_INTEGER)) fail();
  return Number(x);
};
const exact = (a, b) => {
  if (b <= 0n || a % b !== 0n) fail();
  return a / b;
};
const gcd = (a, b) => {
  while (b) [a, b] = [b, a % b];
  return a;
};

export const SOLVERS = [
  {
    match: p => /最大公因數/.test(p),
    solve: (p, f, r) => {
      const m = p.match(/^\s*(\d+)\s*和\s*(\d+)\s*的最大公因數是多少[？?]\s*$/);
      if (!m || f != null || r?.type !== "number") fail();
      const a = int(m[1]), b = int(m[2]);
      if (!a || !b) fail();
      return { kind: "number", value: out(gcd(a, b)) };
    }
  },
  {
    match: (p, f, r) =>
      f == null && r?.type === "numbers" &&
      /分\s*\d+\s*秒/.test(p) && /平均|照這樣的速度/.test(p),
    solve: (p, f, r) => {
      if (f != null || r?.type !== "numbers" ||
          JSON.stringify(r.units) !== JSON.stringify(["分", "秒"])) fail();

      const time = p.match(/(\d+)\s*分\s*(\d+)\s*秒/g);
      if (!time || time.length !== 1) fail();
      const t = time[0].match(/(\d+)\s*分\s*(\d+)\s*秒/);
      const minutes = int(t[1]), seconds = int(t[2]);
      if (seconds >= 60n) fail();
      const total = minutes * 60n + seconds;
      if (!total) fail();

      let result;
      if (/平均/.test(p)) {
        const before = p.slice(0, p.indexOf(time[0]));
        const counts = [...before.matchAll(/(\d+)\s*[^\d\s，。！？?]+/g)];
        if (counts.length !== 1 || !/一共|共/.test(before)) fail();
        result = exact(total, int(counts[0][1]));
      } else {
        const parts = p.split(/照這樣的速度[，,]?/);
        if (parts.length !== 2 || !/一/.test(parts[0])) fail();
        const counts = [...parts[1].matchAll(/(\d+)\s*[^\d\s，。！？?]+/g)];
        if (counts.length !== 1) fail();
        const count = int(counts[0][1]);
        if (!count) fail();
        result = total * count;
      }
      if (result <= 0n) fail();
      return { kind: "numbers", values: [out(result / 60n), out(result % 60n)] };
    }
  },
  {
    match: (p, f, r) =>
      f?.type === "piechart" && r?.type === "choice" &&
      /甲校全校/.test(p) && /乙校全校/.test(p),
    solve: (p, f, r) => {
      if (JSON.stringify(r.options) !== JSON.stringify(["對", "不對"]) ||
          r.multi !== false || !Array.isArray(f.items)) fail();

      const a = p.match(/甲校全校\s*(\d+)\s*[^，。]*?回答了「([^」]+)」/);
      const b = p.match(/乙校全校\s*(\d+)\s*[^。]*?選「([^」]+)」的占\s*(\d+)\s*%/);
      const claim = p.match(/說[：:]\s*「選「([^」]+)」的人數[，,]\s*(甲校比較多|乙校比較多|兩校一樣多)。」/);
      if (!a || !b || !claim || a[2] !== f.title || b[2] !== claim[1]) fail();

      const labels = new Set();
      let sum = 0n, selected;
      for (const item of f.items) {
        if (typeof item.label !== "string" || labels.has(item.label)) fail();
        labels.add(item.label);
        const percent = int(item.percent);
        if (percent > 100n) fail();
        sum += percent;
        if (item.label === b[2]) selected = percent;
      }
      const n1 = int(a[1]), n2 = int(b[1]), p2 = int(b[3]);
      if (sum !== 100n || selected === undefined || !n1 || !n2 || p2 > 100n) fail();
      for (const item of f.items) exact(n1 * int(item.percent), 100n);
      const x = exact(n1 * selected, 100n);
      const y = exact(n2 * p2, 100n);
      const truth = claim[2] === "甲校比較多" ? x > y :
                    claim[2] === "乙校比較多" ? y > x : x === y;
      return { kind: "choice", indexes: [truth ? 0 : 1] };
    }
  }
];
