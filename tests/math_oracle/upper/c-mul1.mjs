export function solve(block) {
  const normalize = s => String(s ?? "").replace(/,/g, "").replace(/＋/g, "+")
    .replace(/－/g, "-").replace(/＝/g, "=");
  const num = s => {
    const m = normalize(s).match(/-?\d+(?:\.\d+)?/);
    return m ? Number(m[0]) : null;
  };
  const integerAnswer = n =>
    Number.isSafeInteger(n) ? { kind: "number", value: n } : null;
  const parseDecimal = value => {
    const s = normalize(value).trim();
    if (!/^-?\d+(?:\.\d+)?$/.test(s)) return null;
    const negative = s.startsWith("-");
    const [whole, fraction = ""] = (negative ? s.slice(1) : s).split(".");
    return { value: BigInt((negative ? "-" : "") + whole + fraction), scale: fraction.length };
  };
  const decimalText = (value, scale) => {
    const negative = value < 0n;
    let digits = (negative ? -value : value).toString().padStart(scale + 1, "0");
    if (scale) {
      digits = digits.slice(0, -scale) + "." + digits.slice(-scale);
      digits = digits.replace(/0+$/, "").replace(/\.$/, "");
    }
    return (negative && value !== 0n ? "-" : "") + digits;
  };
  const vertical = r => {
    const a = parseDecimal(r.a), b = parseDecimal(r.b);
    if (!a || !b) return null;
    const op = normalize(r.op);
    if (op === "÷") {
      if (a.scale || b.scale || b.value === 0n || a.value < 0n || b.value < 0n) return null;
      const q = Number(a.value / b.value), rem = Number(a.value % b.value);
      return Number.isSafeInteger(q) && Number.isSafeInteger(rem)
        ? { kind: "numbers", values: [q, rem] } : null;
    }
    let value, scale;
    if (op === "×" || op === "*") {
      value = a.value * b.value;
      scale = a.scale + b.scale;
    } else if (op === "+" || op === "-") {
      scale = Math.max(a.scale, b.scale);
      const x = a.value * 10n ** BigInt(scale - a.scale);
      const y = b.value * 10n ** BigInt(scale - b.scale);
      value = op === "+" ? x + y : x - y;
    } else return null;
    if (typeof r.a === "string" && r.a.includes(".") ||
        typeof r.b === "string" && r.b.includes(".")) {
      return { kind: "decimal", value: decimalText(value, scale) };
    }
    return integerAnswer(Number(value));
  };
  const choice = (r, correct) => {
    const indexes = r.options.flatMap((v, i) => correct(v, i) ? [i] : []);
    return indexes.length && (r.multi || indexes.length === 1)
      ? { kind: "choice", indexes } : null;
  };

  return (block?.items ?? []).map(item => {
    const r = item?.response;
    if (!r) return null;
    if (r.type === "vertical") return vertical(r);

    const p = normalize(item.prompt);
    const figure = item.figure ?? block.figure;
    let m;

    if (r.type === "number") {
      m = p.match(/(\d+)\s*([+×*−-])\s*(\d+)\s*=\s*[（(]/);
      if (m) {
        const a = Number(m[1]), b = Number(m[3]);
        return integerAnswer(m[2] === "+" ? a + b : m[2] === "-" || m[2] === "−" ? a - b : a * b);
      }

      m = p.match(/有\s*(\d+)\s*([^，。]+)[，,]\s*每[^，。]*?有\s*(\d+)\s*[^，。]+[。．]\s*(?:送出|用掉)\s*(\d+)/);
      if (m && /還剩/.test(p)) return integerAnswer(Number(m[1]) * Number(m[3]) - Number(m[4]));

      m = p.match(/一圈長\s*(\d+)\s*[^。]+。[^。]*走了\s*(\d+)\s*圈/);
      if (m && /一共/.test(p)) return integerAnswer(Number(m[1]) * Number(m[2]));

      if (figure?.type === "table" && Array.isArray(figure.rows)) {
        m = p.match(/([^。]+)和([^。]+)各有\s*(\d+)\s*箱/);
        if (m) {
          const left = figure.rows.filter(row => m[1].endsWith(String(row[0])));
          const right = figure.rows.filter(row => m[2].trim() === String(row[0]));
          if (left.length === 1 && right.length === 1) {
            const a = num(left[0][1]), b = num(right[0][1]);
            if (a !== null && b !== null) return integerAnswer((a + b) * Number(m[3]));
          }
        }
        m = p.match(/照(.+?)擺出的(.+?)盆數.*?連續擺\s*(\d+)\s*天/);
        if (m && Array.isArray(figure.head)) {
          const col = figure.head.findIndex(h => String(h) === m[1]);
          const rows = figure.rows.filter(row => String(row[0]) === m[2]);
          if (col > 0 && rows.length === 1) {
            const value = num(rows[0][col]);
            if (value !== null) return integerAnswer(value * Number(m[3]));
          }
        }
        m = p.match(/每天都和(.+?)賣出一樣多的(.+?)[，,]\s*(\d+)\s*天共賣出幾/);
        if (m && Array.isArray(figure.head)) {
          const col = figure.head.findIndex(h => String(h).trim() === m[1].trim());
          const rows = figure.rows.filter(row => String(row[0]).trim() === m[2].trim());
          if (col > 0 && rows.length === 1) {
            const value = num(rows[0][col]);
            if (value !== null) return integerAnswer(value * Number(m[3]));
          }
        }
      }
      return null;
    }

    if (r.type === "choice" && Array.isArray(r.options)) {
      m = p.match(/(\d+)\s*([+×*−-])\s*(\d+)\s*=\s*(\d+)/);
      if (m && /說得對嗎/.test(p)) {
        const a = Number(m[1]), b = Number(m[3]), claimed = Number(m[4]);
        const actual = m[2] === "+" ? a + b : m[2] === "-" || m[2] === "−" ? a - b : a * b;
        return choice(r, v => String(v).trim() === (actual === claimed ? "對" : "不對"));
      }

      m = p.match(/(\d+)\s*[^，。]+[，,]\s*每[^，。]*一樣多[，,]\s*另外還有\s*(\d+)\s*[^。]+。合起來有\s*(\d+)/);
      if (m && /每.+有幾/.test(p)) {
        const count = Number(m[1]), extra = Number(m[2]), total = Number(m[3]);
        if (count && total >= extra && (total - extra) % count === 0) {
          const answer = (total - extra) / count;
          return choice(r, v => /^\s*\d+\s*$/.test(String(v)) && Number(v) === answer);
        }
      }

      if (figure?.type === "plans" && /比較多/.test(p) && Array.isArray(figure.plans)) {
        const plans = figure.plans.map(plan => {
          const match = normalize(plan.text).match(/每[^，,]+\s+(\d+)\s*[^，,]+[，,]\s*(\d+)\s*/);
          return match ? { label: String(plan.label), value: Number(match[1]) * Number(match[2]) } : null;
        });
        if (plans.length >= 2 && plans.every(Boolean)) {
          const max = Math.max(...plans.map(x => x.value));
          const winners = plans.filter(x => x.value === max);
          if (winners.length === 1) return choice(r, v => String(v).trim() === winners[0].label);
        }
      }
    }
    return null;
  });
}
