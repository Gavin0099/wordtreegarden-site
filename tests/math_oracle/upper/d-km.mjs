export function solve(block) {
  const integer = s => Number(String(s).replace(/,/g, ""));
  const norm = s => String(s ?? "").replace(/，(?=\d{3}(?:\D|$))/g, ",");
  const num = { kind: "number" };
  const choice = indexes => ({ kind: "choice", indexes });
  const distance = s => {
    const m = norm(s).match(/([\d,]+)\s*(公里|公尺)/);
    return m ? integer(m[1]) * (m[2] === "公里" ? 1000 : 1) : null;
  };
  const choose = (options, predicate, multi) => {
    const indexes = options.flatMap((o, i) => predicate(String(o)) ? [i] : []);
    return indexes.length && (multi || indexes.length === 1) ? choice(indexes) : null;
  };
  const decimalOp = (a, b, op) => {
    const parse = x => {
      const m = String(x).match(/^([+-]?)(\d+)(?:\.(\d+))?$/);
      if (!m) return null;
      return { n: BigInt((m[1] || "") + m[2] + (m[3] || "")), scale: (m[3] || "").length };
    };
    const x = parse(a), y = parse(b);
    if (!x || !y) return null;
    let n, scale;
    if (op === "×" || op === "*") {
      n = x.n * y.n;
      scale = x.scale + y.scale;
    } else if (op === "+" || op === "＋" || op === "-" || op === "－") {
      scale = Math.max(x.scale, y.scale);
      const p = x.n * 10n ** BigInt(scale - x.scale);
      const q = y.n * 10n ** BigInt(scale - y.scale);
      n = op === "+" || op === "＋" ? p + q : p - q;
    } else return null;
    const sign = n < 0n ? "-" : "";
    let digits = (n < 0n ? -n : n).toString().padStart(scale + 1, "0");
    if (scale) digits = digits.slice(0, -scale) + "." + digits.slice(-scale);
    digits = digits.replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, "");
    return sign + digits;
  };

  return (block?.items || []).map(item => {
    try {
      const r = item.response || {};
      const p = norm(item.prompt);
      const f = item.figure || block.figure;
      let m;

      if (r.type === "vertical") {
        const op = r.op, a = String(r.a), b = String(r.b);
        if (!/^[+-]?\d+(?:\.\d+)?$/.test(a) || !/^[+-]?\d+(?:\.\d+)?$/.test(b)) return null;
        if (op === "÷") {
          if (a.includes(".") || b.includes(".") || Number(b) === 0) return null;
          const x = Number(a), y = Number(b);
          return { kind: "numbers", values: [Math.trunc(x / y), x % y] };
        }
        const result = decimalOp(a, b, op);
        if (result === null) return null;
        if (a.includes(".") || b.includes(".")) return { kind: "decimal", value: result };
        const value = Number(result);
        return Number.isSafeInteger(value) ? { ...num, value } : null;
      }

      if (f?.type === "table" && Array.isArray(f.rows)) {
        if (r.type === "number" && /沿原路回/.test(p)) {
          m = p.match(/從(.+?)到(.+?)再沿原路回(.+?)，接著到(.+?)[。？?]/);
          if (m && m[1] === m[3]) {
            const a = f.rows.find(row => String(row[0]) === m[2]);
            const b = f.rows.find(row => String(row[0]) === m[4]);
            const x = a && distance(a[1]), y = b && distance(b[1]);
            if (x != null && y != null && r.unit === "公里" && (2 * x + y) % 1000 === 0)
              return { ...num, value: (2 * x + y) / 1000 };
          }
        }
        if (r.type === "choice" && /超過/.test(p) && /不到/.test(p)) {
          m = p.match(/超過\s*([\d,]+)\s*(公里|公尺).*?不到\s*([\d,]+)\s*(公里|公尺)/);
          const col = (f.head || []).findIndex(h => p.includes(String(h)) && /有/.test(String(h)));
          if (m && col >= 0) {
            const lo = integer(m[1]) * (m[2] === "公里" ? 1000 : 1);
            const hi = integer(m[3]) * (m[4] === "公里" ? 1000 : 1);
            return choose(r.options || [], o => {
              const row = f.rows.find(row => String(row[0]) === o);
              const d = row && distance(row[1]);
              return d != null && d > lo && d < hi && row[col] === "有";
            }, r.multi);
          }
        }
      }

      if (f?.type === "numberline" && r.type === "number") {
        m = p.match(/超過\s*([\d,]+)\s*(公里|公尺)/);
        const labels = (f.labels || []).filter(x => distance(x.text) != null);
        if (m && labels.length >= 2 && labels[0].at !== labels[1].at) {
          const a = labels[0], b = labels[1];
          const step = (distance(b.text) - distance(a.text)) / (b.at - a.at);
          const limit = integer(m[1]) * (m[2] === "公里" ? 1000 : 1);
          const values = (f.marks || []).map(x => distance(a.text) + (x.at - a.at) * step).filter(x => x > limit);
          if (values.length === 1 && r.unit === "公尺" && Number.isInteger(values[0]))
            return { ...num, value: values[0] };
        }
      }

      if (r.type === "choice") {
        const options = r.options || [];
        m = p.match(/([\d,]+)\s*公里\s*([\d,]+)\s*公尺是\s*([\d,]+)\s*公尺/);
        if (m && options.includes("對") && options.includes("不對")) {
          const correct = integer(m[1]) * 1000 + integer(m[2]) === integer(m[3]);
          return choose(options, o => o === (correct ? "對" : "不對"), r.multi);
        }
        m = p.match(/([\d,]+)\s*公里\s*和\s*([\d,]+)\s*公尺相比/);
        if (m) {
          const x = integer(m[1]) * 1000, y = integer(m[2]);
          const symbol = x > y ? ">" : x < y ? "<" : "=";
          return choose(options, o => o.replace("＞", ">").replace("＜", "<").replace("＝", "=") === symbol, r.multi);
        }
        m = p.match(/(.+?)路線長\s*([\d,]+)\s*公里\s*([\d,]+)\s*公尺。(.+?)路線.*?第一段長\s*([\d,]+)\s*公里，第二段長\s*([\d,]+)\s*公尺/);
        if (m) {
          const a = integer(m[2]) * 1000 + integer(m[3]);
          const b = integer(m[5]) * 1000 + integer(m[6]);
          return choose(options, o => {
            if (a === b) return /一樣長|相等/.test(o);
            const label = a < b ? m[1] : m[4];
            const d = o.match(/短\s*([\d,]+)\s*公尺/);
            return o.includes(label + "路線較短") && d && integer(d[1]) === Math.abs(a - b);
          }, r.multi);
        }
      }

      if (r.type === "numbers") {
        m = p.match(/([\d,]+)\s*公里\s*([\d,]+)\s*公尺減去\s*([\d,]+)\s*公里\s*([\d,]+)\s*公尺/);
        let total = null;
        if (m) total = integer(m[1]) * 1000 + integer(m[2]) - integer(m[3]) * 1000 - integer(m[4]);
        else if ((m = p.match(/^\s*([\d,]+)\s*公尺是幾公里幾公尺/))) total = integer(m[1]);
        if (total !== null && total >= 0 && Array.isArray(r.units) &&
            r.units.length === 2 && r.units.includes("公里") && r.units.includes("公尺")) {
          return { kind: "numbers", values: r.units.map(u => u === "公里" ? Math.floor(total / 1000) : total % 1000) };
        }
      }

      if (r.type === "number" && r.unit === "公尺") {
        m = p.match(/^\s*([\d,]+)\s*公里是幾公尺/);
        if (m) return { ...num, value: integer(m[1]) * 1000 };
        m = p.match(/全程是\s*([\d,]+)\s*公里，已經行駛\s*([\d,]+)\s*公尺/);
        if (m) return { ...num, value: integer(m[1]) * 1000 - integer(m[2]) };
        m = p.match(/路程是\s*([\d,]+)\s*公里.*?路程是\s*([\d,]+)\s*公尺.*?兩段路一共/);
        if (m) return { ...num, value: integer(m[1]) * 1000 + integer(m[2]) };
      }
      return null;
    } catch {
      return null;
    }
  });
}
