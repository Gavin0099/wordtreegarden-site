export function solve(block) {
  const num = String.raw`(\d[\d,]*)`;
  const integer = s => BigInt(String(s).replace(/,/g, ""));
  const safe = n => {
    const x = Number(n);
    return Number.isSafeInteger(x) ? x : null;
  };
  const numberAnswer = n => {
    const value = safe(n);
    return value === null ? null : { kind: "number", value };
  };
  const divide = (a, b) => b !== 0n && a % b === 0n ? a / b : null;

  function vertical(r) {
    const op = String(r.op).replace("＋", "+").replace("－", "-");
    const parse = x => {
      const s = String(x).replace(/,/g, "");
      if (!/^-?\d+(?:\.\d+)?$/.test(s)) return null;
      const negative = s.startsWith("-");
      const [whole, fraction = ""] = s.replace("-", "").split(".");
      return {
        n: BigInt((negative ? "-" : "") + whole + fraction),
        scale: fraction.length,
        decimal: s.includes(".")
      };
    };
    const a = parse(r.a), b = parse(r.b);
    if (!a || !b) return null;
    if (op === "÷") {
      if (a.scale || b.scale || b.n === 0n || a.n < 0n || b.n < 0n) return null;
      const q = safe(a.n / b.n), rem = safe(a.n % b.n);
      return q === null || rem === null ? null : { kind: "numbers", values: [q, rem] };
    }
    let n, scale;
    if (op === "+" || op === "-") {
      scale = Math.max(a.scale, b.scale);
      const x = a.n * 10n ** BigInt(scale - a.scale);
      const y = b.n * 10n ** BigInt(scale - b.scale);
      n = op === "+" ? x + y : x - y;
    } else if (op === "×") {
      n = a.n * b.n;
      scale = a.scale + b.scale;
    } else return null;
    if (!a.decimal && !b.decimal) return numberAnswer(n);
    const sign = n < 0n ? "-" : "";
    const digits = (n < 0n ? -n : n).toString().padStart(scale + 1, "0");
    let value = scale
      ? digits.slice(0, -scale) + "." + digits.slice(-scale)
      : digits;
    value = value.replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, "");
    return { kind: "decimal", value: sign + value };
  }

  function one(item) {
    const p = String(item.prompt || "").replace(/,/g, "");
    const r = item.response || {};
    const f = item.figure || block.figure;
    let m, v;

    if (r.type === "vertical") return vertical(r);

    if (r.type === "number") {
      m = p.match(new RegExp(`先算\\s*${num}\\s*([+＋\\-－×÷])\\s*${num}\\s*[，,]再把算出的數(乘以|除以)\\s*${num}`));
      if (m) {
        const a = integer(m[1]), b = integer(m[3]), c = integer(m[5]);
        const op = m[2];
        let x = op === "+" || op === "＋" ? a + b
          : op === "-" || op === "－" ? a - b
          : op === "×" ? a * b : divide(a, b);
        if (x === null) return null;
        x = m[4] === "乘以" ? x * c : divide(x, c);
        return x === null ? null : numberAnswer(x);
      }

      m = p.match(new RegExp(`整理了\\s*${num}\\s*[^，。]+，每[^，。]+有\\s*${num}\\s*[^，。]+，每[^，。]+有\\s*${num}`));
      if (m) return numberAnswer(integer(m[1]) * integer(m[2]) * integer(m[3]));

      m = p.match(new RegExp(`有\\s*${num}\\s*[^，。]+，又收到\\s*${num}[^。]*。把原有的和收到的全部平均種在\\s*${num}`));
      if (m) {
        v = divide(integer(m[1]) + integer(m[2]), integer(m[3]));
        return v === null ? null : numberAnswer(v);
      }

      m = p.match(new RegExp(`準備了\\s*${num}[^，。]+，先[^，。]*?${num}[^，。]*，剩下的平均分給\\s*${num}`));
      if (m) {
        v = divide(integer(m[1]) - integer(m[2]), integer(m[3]));
        return v === null ? null : numberAnswer(v);
      }

      m = p.match(new RegExp(`先[^，。]*?${num}[^，。]*，再把剩下的平均分給\\s*${num}[^，。]*，每組得到\\s*${num}[^。]*。原來有`));
      if (m) return numberAnswer(integer(m[1]) + integer(m[2]) * integer(m[3]));

      if (f?.type === "table" && Array.isArray(f.rows)) {
        m = p.match(/表中的(.+?)和(.+?)合起來，平均放在\s*(\d+)/);
        if (m) {
          const rows = [m[1], m[2]].map(name => f.rows.filter(row => String(row[0]) === name));
          if (rows.some(x => x.length !== 1)) return null;
          const values = rows.map(x => String(x[0][1]).match(/^\s*(\d[\d,]*)\s*\S*\s*$/));
          if (values.some(x => !x)) return null;
          v = divide(integer(values[0][1]) + integer(values[1][1]), integer(m[3]));
          return v === null ? null : numberAnswer(v);
        }
        m = p.match(new RegExp(`^(.+?)把(上午|下午)收集的[^，。]*，用掉\\s*${num}[^，。]*後，剩下的平均分成\\s*${num}`));
        if (m && Array.isArray(f.head)) {
          const rows = f.rows.filter(row => String(row[0]) === m[1]);
          const columns = f.head.map((h, i) => String(h).includes(m[2]) ? i : -1).filter(i => i >= 0);
          if (rows.length !== 1 || columns.length !== 1) return null;
          const cell = String(rows[0][columns[0]]).match(/^\s*(\d[\d,]*)\s*\S*\s*$/);
          if (!cell) return null;
          v = divide(integer(cell[1]) - integer(m[3]), integer(m[4]));
          return v === null ? null : numberAnswer(v);
        }
      }
    }

    if (r.type === "choice" && Array.isArray(r.options)) {
      m = p.match(new RegExp(`把\\s*${num}\\s*[^和，。]+和\\s*${num}[^，。]*合起來，平均分給\\s*${num}[^，。]*，每組得到\\s*${num}`));
      if (m && /說得對嗎/.test(p)) {
        const correct = integer(m[1]) + integer(m[2]) === integer(m[3]) * integer(m[4]);
        const target = correct ? "對" : "不對";
        const indexes = r.options.map((x, i) => x === target ? i : -1).filter(i => i >= 0);
        return indexes.length === 1 ? { kind: "choice", indexes } : null;
      }
      if (f?.type === "plans" && /每組分到的比較多/.test(p) && Array.isArray(f.plans)) {
        const plans = f.plans.map(plan => {
          const match = String(plan.text).replace(/,/g, "").match(new RegExp(`把\\s*${num}[^，。]*?平均分給\\s*${num}`));
          return match ? { label: plan.label, a: integer(match[1]), b: integer(match[2]) } : null;
        });
        if (plans.length !== 2 || plans.some(x => !x || x.b === 0n)) return null;
        const diff = plans[0].a * plans[1].b - plans[1].a * plans[0].b;
        if (diff === 0n) return null;
        const label = plans[diff > 0n ? 0 : 1].label;
        const indexes = r.options.map((x, i) => x === label ? i : -1).filter(i => i >= 0);
        return indexes.length === 1 ? { kind: "choice", indexes } : null;
      }
    }
    return null;
  }

  if (!block || !Array.isArray(block.items)) return [];
  return block.items.map(item => {
    try {
      return one(item);
    } catch {
      return null;
    }
  });
}
