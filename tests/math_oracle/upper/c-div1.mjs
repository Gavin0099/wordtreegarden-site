export function solve(block) {
  const normalize = value => String(value ?? "")
    .replace(/,/g, "")
    .replace(/[＋]/g, "+")
    .replace(/[－−]/g, "-")
    .replace(/[＝]/g, "=");

  const integer = text => {
    const s = normalize(text).trim();
    if (!/^\d+$/.test(s)) return null;
    const n = Number(s);
    return Number.isSafeInteger(n) ? n : null;
  };

  const quotient = (a, b) =>
    Number.isSafeInteger(a) && Number.isSafeInteger(b) && a >= 0 && b > 0
      ? [Math.floor(a / b), a % b]
      : null;

  const number = value =>
    Number.isSafeInteger(value) ? { kind: "number", value } : null;

  const numbers = values =>
    values && values.every(Number.isSafeInteger)
      ? { kind: "numbers", values }
      : null;

  const choice = (options, predicate, multi) => {
    const indexes = [];
    for (let i = 0; i < options.length; i++) {
      if (predicate(normalize(options[i]).trim())) indexes.push(i);
    }
    return indexes.length && (multi || indexes.length === 1)
      ? { kind: "choice", indexes }
      : null;
  };

  function decimalCalculation(a, b, op) {
    const parse = value => {
      const s = normalize(value).trim();
      if (!/^\d+(?:\.\d+)?$/.test(s)) return null;
      const [whole, fraction = ""] = s.split(".");
      return { digits: BigInt(whole + fraction), scale: fraction.length };
    };
    const x = parse(a), y = parse(b);
    if (!x || !y) return null;
    let value, scale;
    if (op === "+" || op === "-") {
      scale = Math.max(x.scale, y.scale);
      const left = x.digits * 10n ** BigInt(scale - x.scale);
      const right = y.digits * 10n ** BigInt(scale - y.scale);
      value = op === "+" ? left + right : left - right;
    } else if (op === "×" || op === "*") {
      value = x.digits * y.digits;
      scale = x.scale + y.scale;
    } else {
      return null;
    }
    const negative = value < 0n;
    let digits = (negative ? -value : value).toString().padStart(scale + 1, "0");
    if (scale) {
      digits = digits.slice(0, -scale) + "." + digits.slice(-scale);
      digits = digits.replace(/0+$/, "").replace(/\.$/, "");
    }
    return { kind: "decimal", value: (negative ? "-" : "") + digits };
  }

  function one(item) {
    if (!item || !item.response) return null;
    const r = item.response;
    const p = normalize(item.prompt);
    const fig = item.figure ?? block.figure;

    if (r.type === "vertical") {
      const op = normalize(r.op);
      const a = normalize(r.a), b = normalize(r.b);
      if (op === "÷") {
        const result = quotient(integer(a), integer(b));
        return numbers(result);
      }
      if (a.includes(".") || b.includes(".")) {
        return decimalCalculation(a, b, op);
      }
      const x = integer(a), y = integer(b);
      if (x === null || y === null) return null;
      if (op === "+") return number(x + y);
      if (op === "-") return number(x - y);
      if (op === "×" || op === "*") return number(x * y);
      return null;
    }

    const division = p.match(/(\d+)\s*÷\s*(\d+)/);
    if (division) {
      const a = integer(division[1]), b = integer(division[2]);
      const result = quotient(a, b);
      if (!result) return null;
      if (r.type === "choice") {
        const claim = p.match(/商是\s*(\d+)\s*，?\s*餘數是\s*(\d+)/);
        if (!claim || !Array.isArray(r.options)) return null;
        const correct = integer(claim[1]) === result[0] &&
          integer(claim[2]) === result[1];
        return choice(r.options, s => s === (correct ? "對" : "不對"), r.multi);
      }
      if (r.type === "numbers") return numbers(result);
      if (r.type === "number") {
        if (/餘數是多少/.test(p)) return number(result[1]);
        if (/商和餘數/.test(p)) return null;
        return result[1] === 0 ? number(result[0]) : null;
      }
    }

    if (r.type === "choice" && Array.isArray(r.options)) {
      let m = p.match(/有\s*(\d+)\s*[^。]*。平分給\s*(\d+)\s*人，和每人分\s*(\d+)\s*[^，。]+，商各表示什麼/);
      if (m) {
        const a = integer(m[1]), b = integer(m[2]), c = integer(m[3]);
        if (!b || !c || a % b || a % c) return null;
        return choice(r.options, s => {
          const v = s.match(/^每人分到\s*(\d+)\s*[^；;]+[；;]\s*可以分給\s*(\d+)\s*人$/);
          return !!v && integer(v[1]) === a / b && integer(v[2]) === a / c;
        }, r.multi);
      }
      m = p.match(/有\s*(\d+)\s*[^。]*。([^，。]+)每\s*(\d+)\s*[^，。]+，([^，。]+)每\s*(\d+)\s*[^，。]+，都只裝滿整袋。哪種裝法剩下較少/);
      if (m) {
        const a = integer(m[1]), b = integer(m[3]), c = integer(m[5]);
        if (!b || !c || a % b === a % c) return null;
        const label = a % b < a % c ? m[2].trim() : m[4].trim();
        return choice(r.options, s => s === label, r.multi);
      }
      return null;
    }

    if (fig && fig.type === "table" && Array.isArray(fig.rows)) {
      let m = p.match(/最多的[^，。]*，[^。]*每\s*(\d+)\s*[^，。]+/);
      if (m && r.type === "numbers") {
        const vals = fig.rows.map(row => {
          if (!Array.isArray(row) || row.length !== 2) return null;
          const cell = normalize(row[1]).trim().match(/^(\d+)\s*\D*$/);
          return cell ? integer(cell[1]) : null;
        });
        if (!vals.length || vals.some(v => v === null)) return null;
        return numbers(quotient(Math.max(...vals), integer(m[1])));
      }
      m = p.match(/把(.+?)和(.+?)合起來，平分放在\s*(\d+)/);
      if (m && r.type === "numbers") {
        const lookup = label => {
          const rows = fig.rows.filter(row =>
            Array.isArray(row) && normalize(row[0]).trim() === label.trim());
          if (rows.length !== 1) return null;
          const cell = normalize(rows[0][1]).trim().match(/^(\d+)\s*\D*$/);
          return cell ? integer(cell[1]) : null;
        };
        const a = lookup(m[1]), b = lookup(m[2]);
        return a === null || b === null ? null : numbers(quotient(a + b, integer(m[3])));
      }
    }

    if (r.type === "numbers") {
      const m = p.match(/有\s*(\d+)\s*[^。]*。把[^。]*平分給\s*(\d+)\s*人/);
      if (m) return numbers(quotient(integer(m[1]), integer(m[2])));
    }

    if (r.type === "number") {
      let m = p.match(/每\s*(\d+)\s*[^，。]*?裝一[^，。]+，裝滿\s*(\d+)\s*[^，。]*?後還剩\s*(\d+)/);
      if (m) return number(integer(m[1]) * integer(m[2]) + integer(m[3]));

      m = p.match(/整理\s*(\d+)\s*[^，。]*，每[^，。]*最多裝\s*(\d+)\s*[^。]*。要全部裝進/);
      if (m) {
        const q = quotient(integer(m[1]), integer(m[2]));
        return q ? number(q[0] + (q[1] > 0 ? 1 : 0)) : null;
      }

      m = p.match(/準備了\s*(\d+)\s*[^。]*。每\s*(\d+)\s*[^，。]*裝成一[^，。]*，最多能裝滿/);
      if (m) {
        const q = quotient(integer(m[1]), integer(m[2]));
        return q ? number(q[0]) : null;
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
