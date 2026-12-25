export function solve(block) {
  const integer = text => {
    const s = String(text).replace(/,/g, "").trim();
    if (!/^-?\d+$/.test(s)) return null;
    const n = Number(s);
    return Number.isSafeInteger(n) ? n : null;
  };

  const decimal = text => {
    const s = String(text).replace(/,/g, "").trim();
    const m = /^([+-]?)(\d+)(?:\.(\d+))?$/.exec(s);
    if (!m) return null;
    const scale = (m[3] || "").length;
    const value = BigInt((m[1] === "-" ? "-" : "") + m[2] + (m[3] || ""));
    return { value, scale };
  };

  const formatDecimal = (value, scale) => {
    const negative = value < 0n;
    let digits = (negative ? -value : value).toString().padStart(scale + 1, "0");
    if (scale) {
      digits = digits.slice(0, -scale) + "." + digits.slice(-scale);
      digits = digits.replace(/0+$/, "").replace(/\.$/, "");
    }
    return (negative && value !== 0n ? "-" : "") + digits;
  };

  const numberAnswer = n =>
    Number.isSafeInteger(n) ? { kind: "number", value: n } : null;

  const quotient = (a, b, mode) => {
    if (!Number.isSafeInteger(a) || !Number.isSafeInteger(b) || a < 0 || b <= 0) return null;
    if (mode === "exact" && a % b !== 0) return null;
    return numberAnswer(mode === "ceil" ? Math.ceil(a / b) : Math.floor(a / b));
  };

  const solveItem = item => {
    if (!item || !item.response) return null;
    const r = item.response;
    const p = String(item.prompt || "").replace(/,/g, "");
    const figure = item.figure || block.figure;

    if (r.type === "vertical") {
      const op = String(r.op).replace("＋", "+").replace("－", "-");
      const a = decimal(r.a);
      const b = decimal(r.b);
      if (!a || !b) return null;
      if (op === "÷") {
        if (a.scale || b.scale || a.value < 0n || b.value <= 0n) return null;
        const q = Number(a.value / b.value);
        const rem = Number(a.value % b.value);
        return Number.isSafeInteger(q) && Number.isSafeInteger(rem)
          ? { kind: "numbers", values: [q, rem] } : null;
      }
      let value, scale;
      if (op === "+" || op === "-") {
        scale = Math.max(a.scale, b.scale);
        const av = a.value * 10n ** BigInt(scale - a.scale);
        const bv = b.value * 10n ** BigInt(scale - b.scale);
        value = op === "+" ? av + bv : av - bv;
      } else if (op === "×" || op === "*") {
        scale = a.scale + b.scale;
        value = a.value * b.value;
      } else {
        return null;
      }
      if (String(r.a).includes(".") || String(r.b).includes(".")) {
        return { kind: "decimal", value: formatDecimal(value, scale) };
      }
      return numberAnswer(Number(value));
    }

    if (r.type === "number") {
      let m = /把\s*(\d+)\s*[^，。]*?平均分給\s*(\d+)\s*組[。，][\s\S]*?每組分到/.exec(p);
      if (m) return quotient(+m[1], +m[2], "exact");

      m = /有\s*(\d+)\s*[^，。]+，每\s*(\d+)\s*[^，。]+裝成一[^，。]+，可以裝幾/.exec(p);
      if (m) return quotient(+m[1], +m[2], "floor");

      m = /把\s*(\d+)\s*[^。]+裝進[^。]+。每[^。]+最多裝\s*(\d+)\s*[^。]+。要全部裝完，至少需要/.exec(p);
      if (m) return quotient(+m[1], +m[2], "ceil");

      m = /每\s*(\d+)\s*[^，。]+裝一[^，。]+，裝滿\s*(\d+)\s*[^，。]+，還剩\s*(\d+)\s*[^。]+。原來有/.exec(p);
      if (m) return numberAnswer(+m[1] * +m[2] + +m[3]);

      if (figure?.type === "table" && Array.isArray(figure.head) && Array.isArray(figure.rows)) {
        m = /把(.+?)和(.+?)合起來，平均放在\s*(\d+)\s*[^，。]+，每/.exec(p);
        if (m) {
          const rows = [m[1], m[2]].map(label =>
            figure.rows.filter(row => String(row[0]).trim() === label.trim())
          );
          if (rows.some(matches => matches.length !== 1)) return null;
          const values = rows.map(matches => /^\s*(\d[\d,]*)\s*\D*\s*$/.exec(String(matches[0][1])));
          if (values.some(x => !x)) return null;
          return quotient(integer(values[0][1]) + integer(values[1][1]), +m[3], "exact");
        }
        m = /把兩天的(.+?)合起來，平均分給\s*(\d+)\s*[^，。]+，每/.exec(p);
        if (m && figure.rows.length === 2) {
          const cols = figure.head.map((x, i) => String(x).trim() === m[1].trim() ? i : -1).filter(i => i >= 0);
          if (cols.length !== 1) return null;
          const values = figure.rows.map(row => /^\s*(\d[\d,]*)\s*\D*\s*$/.exec(String(row[cols[0]])));
          if (values.some(x => !x)) return null;
          return quotient(integer(values[0][1]) + integer(values[1][1]), +m[2], "exact");
        }
      }
    }

    if (r.type === "choice" && Array.isArray(r.options)) {
      let m = /(\d+)\s*÷\s*(\d+)\s*的商是\s*(\d+)\s*[，,]\s*餘數是\s*(\d+)/.exec(p);
      if (m) {
        const [a, b, q, rem] = m.slice(1).map(Number);
        if (!b) return null;
        const correct = a === b * q + rem && rem >= 0 && rem < b;
        const target = correct ? "對" : "不對";
        const indexes = r.options.map((x, i) => String(x).trim() === target ? i : -1).filter(i => i >= 0);
        return indexes.length === 1 ? { kind: "choice", indexes } : null;
      }

      m = /有\s*(\d+)\s*[^。]+。([^，。]+?)每\s*(\d+)\s*[^，。]+，([^，。]+?)每\s*(\d+)\s*[^，。]+，都只裝滿[^。]+。哪個方案剩下的比較少/.exec(p);
      if (m) {
        const total = +m[1], a = +m[3], b = +m[5];
        if (!a || !b || total % a === total % b) return null;
        const label = (total % a < total % b ? m[2] : m[4]).trim();
        const indexes = r.options.map((x, i) => String(x).trim() === label ? i : -1).filter(i => i >= 0);
        return indexes.length === 1 ? { kind: "choice", indexes } : null;
      }
    }

    return null;
  };

  if (!block || !Array.isArray(block.items)) return [];
  return block.items.map(item => {
    try {
      return solveItem(item);
    } catch {
      return null;
    }
  });
}
