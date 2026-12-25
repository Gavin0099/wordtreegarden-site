export function solve(block) {
  const int = s => {
    const t = String(s).replace(/,/g, "").trim();
    return /^\d+$/.test(t) && Number.isSafeInteger(Number(t)) ? Number(t) : null;
  };

  const number = value =>
    Number.isSafeInteger(value) ? { kind: "number", value } : null;

  const choice = (response, labels) => {
    if (!Array.isArray(response.options)) return null;
    const wanted = new Set(labels);
    const indexes = response.options
      .map((option, i) => wanted.has(String(option).trim()) ? i : -1)
      .filter(i => i >= 0);
    if (indexes.length !== wanted.size || (!response.multi && indexes.length !== 1)) return null;
    return { kind: "choice", indexes };
  };

  const area2 = item => {
    if (!Array.isArray(item?.cells)) return null;
    if (item.half != null && !Array.isArray(item.half)) return null;
    return 2 * item.cells.length + (item.half?.length ?? 0);
  };

  return (Array.isArray(block?.items) ? block.items : []).map(item => {
    try {
      const r = item?.response;
      if (!r || typeof item.prompt !== "string") return null;
      const p = item.prompt.replace(/,/g, "");
      const f = item.figure ?? block.figure;
      const n = "(\\d+)";

      if (r.type === "vertical") {
        const a = String(r.a).replace(/,/g, "");
        const b = String(r.b).replace(/,/g, "");
        if (!/^-?\d+(?:\.\d+)?$/.test(a) || !/^-?\d+(?:\.\d+)?$/.test(b)) return null;
        const op = String(r.op).replace("＋", "+").replace("－", "-");
        if (op === "÷") {
          if (!/^\d+$/.test(a) || !/^\d+$/.test(b)) return null;
          const x = BigInt(a), y = BigInt(b);
          if (y === 0n) return null;
          const q = Number(x / y), rem = Number(x % y);
          return Number.isSafeInteger(q) && Number.isSafeInteger(rem)
            ? { kind: "numbers", values: [q, rem] } : null;
        }
        if (!["+", "-", "×"].includes(op)) return null;
        const places = s => (s.split(".")[1] || "").length;
        const scale = Math.max(places(a), places(b));
        const scaled = s => {
          const neg = s.startsWith("-");
          const parts = (neg ? s.slice(1) : s).split(".");
          const v = BigInt(parts[0] + (parts[1] || "").padEnd(scale, "0"));
          return neg ? -v : v;
        };
        const x = scaled(a), y = scaled(b);
        let result = op === "+" ? x + y : op === "-" ? x - y : x * y;
        let digits = op === "×" ? scale * 2 : scale;
        if (a.includes(".") || b.includes(".")) {
          const negative = result < 0n;
          if (negative) result = -result;
          let s = result.toString().padStart(digits + 1, "0");
          if (digits) s = s.slice(0, -digits) + "." + s.slice(-digits);
          s = s.replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, "");
          return { kind: "decimal", value: negative && result !== 0n ? "-" + s : s };
        }
        return number(Number(result));
      }

      if (r.type === "number") {
        if (f?.type === "array" && /每一小格代表\s*1\s*平方公分/.test(p) && /面積/.test(p)) {
          const rows = int(f.rows), cols = int(f.cols);
          return rows !== null && cols !== null ? number(rows * cols) : null;
        }
        if (f?.type === "tilepattern" && Array.isArray(f.items)) {
          if (f.items.length === 1 && (/每一個正方形代表\s*1\s*平方公分/.test(p) && /三角形.*半格/.test(p) || /每一小格代表\s*1\s*平方公分/.test(p) && /圖形的面積/.test(p))) {
            const a = area2(f.items[0]);
            return a !== null && a % 2 === 0 ? number(a / 2) : null;
          }
          const m = p.match(/([^，。和\s]+)和([^，。和\s]+)兩區合起來的面積，比([^，。區\s]+)區多多少/);
          if (m && /每一小格代表\s*1\s*平方公分/.test(p)) {
            const values = m.slice(1).map(label => {
              const matches = f.items.filter(x => x.label === label);
              return matches.length === 1 ? area2(matches[0]) : null;
            });
            if (values.every(x => x !== null)) {
              const v = values[0] + values[1] - values[2];
              return v >= 0 && v % 2 === 0 ? number(v / 2) : null;
            }
          }
        }
        if (f?.type === "table" && Array.isArray(f.head) && Array.isArray(f.rows) &&
            /各部分互不重疊/.test(p) && /合起來的面積/.test(p)) {
          const matches = f.head.slice(1).map((label, i) => ({
            label: String(label), index: i + 1
          })).filter(x => p.includes(x.label));
          const rows = f.rows.filter(row => /面積/.test(String(row[0])));
          if (matches.length === 2 && rows.length === 1) {
            const a = int(rows[0][matches[0].index]);
            const b = int(rows[0][matches[1].index]);
            return a !== null && b !== null ? number(a + b) : null;
          }
        }
        let m = p.match(new RegExp(`有\\s*${n}\\s*張邊長\\s*1\\s*公分的正方形紙片[\\s\\S]*還剩\\s*${n}\\s*張`));
        if (m && /沒有重疊或空隙/.test(p) && /面積/.test(p)) {
          const a = int(m[1]), b = int(m[2]);
          return a !== null && b !== null && a >= b ? number(a - b) : null;
        }
        m = p.match(new RegExp(`面積是\\s*${n}\\s*平方公分[\\s\\S]*還看得到\\s*${n}\\s*格[，,]\\s*([^，。]+?)蓋住\\s*${n}\\s*格[。．]\\s*([^，。]+?)蓋住幾格`));
        if (m && /沒有重疊/.test(p) && m[3] !== m[5]) {
          const a = int(m[1]), b = int(m[2]), c = int(m[4]);
          return a !== null && b !== null && c !== null && a >= b + c ? number(a - b - c) : null;
        }
        if (/分成不重疊/.test(p) && /整個.*面積/.test(p)) {
          const values = [...p.matchAll(/面積是\s*(\d+)\s*平方公分/g)].map(x => int(x[1]));
          if (values.length === 2 && values.every(x => x !== null)) return number(values[0] + values[1]);
        }
        return null;
      }

      if (r.type === "choice") {
        if (f?.type === "table" && Array.isArray(f.head) && Array.isArray(f.rows)) {
          let m = p.match(/面積是\s*(\d+)\s*平方公分/);
          if (m && /正方形/.test(p) && /每一邊的長度/.test(String(f.head[1]))) {
            const target = int(m[1]);
            const labels = f.rows.filter(row => {
              const side = String(row[1]).match(/^\s*(\d+)\s*公分\s*$/);
              const v = side ? int(side[1]) : null;
              return v !== null && v * v === target;
            }).map(row => String(row[0]).trim());
            return choice(r, labels);
          }
          m = p.match(/大於\s*(\d+)\s*平方公分.*小於\s*(\d+)\s*平方公分/);
          if (m && /面積/.test(String(f.head[1]))) {
            const lo = int(m[1]), hi = int(m[2]);
            if (lo === null || hi === null || lo >= hi) return null;
            const labels = f.rows.filter(row => {
              const v = int(row[1]);
              return v !== null && v > lo && v < hi;
            }).map(row => String(row[0]).trim());
            return choice(r, labels);
          }
        }
        if (f?.type === "tilepattern" && Array.isArray(f.items) && f.items.length === 2 &&
            /每一小格代表\s*1\s*平方公分/.test(p) && /面積比較大/.test(p)) {
          const a = area2(f.items[0]), b = area2(f.items[1]);
          if (a === null || b === null) return null;
          return choice(r, [a === b ? "一樣大" : String(f.items[a > b ? 0 : 1].label)]);
        }
        const m = p.match(/有\s*(\d+)\s*個\s*1\s*平方公分的完整方格和\s*(\d+)\s*個半格，每\s*2\s*個半格可以拼成\s*1\s*個完整方格。圖形的面積是\s*(\d+)\s*平方公分/);
        if (m && /說得對嗎/.test(p)) {
          const a = int(m[1]), b = int(m[2]), c = int(m[3]);
          if ([a, b, c].some(x => x === null)) return null;
          return choice(r, [2 * a + b === 2 * c ? "對" : "不對"]);
        }
      }
      return null;
    } catch {
      return null;
    }
  });
}
