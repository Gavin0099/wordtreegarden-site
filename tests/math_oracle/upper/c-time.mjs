export function solve(block) {
  const num = s => Number(String(s).replace(/,/g, ""));
  const answer = value => Number.isSafeInteger(value) ? { kind: "number", value } : null;
  const numbers = values => values.every(Number.isSafeInteger) ? { kind: "numbers", values } : null;
  const choice = (options, predicate, multi) => {
    const indexes = [];
    for (let i = 0; i < options.length; i++) {
      const result = predicate(String(options[i]));
      if (result === null) return null;
      if (result) indexes.push(i);
    }
    return (multi || indexes.length === 1) ? { kind: "choice", indexes } : null;
  };
  const N = "([0-9][0-9,]*)";
  const match = (text, pattern) => text.match(new RegExp(pattern));
  const time = text => {
    const m = match(text, "^\\s*" + N + "\\s*時\\s*" + N + "\\s*分(?:鐘)?\\s*$");
    return m ? [num(m[1]), num(m[2])] : null;
  };

  return (block.items || []).map(item => {
    const p = String(item.prompt || "");
    const r = item.response || {};
    const fig = item.figure || block.figure;
    let m;

    if (r.type === "vertical") {
      const op = String(r.op).replace("＋", "+").replace("－", "-");
      const a = String(r.a).replace(/,/g, "");
      const b = String(r.b).replace(/,/g, "");
      if (!/^-?\d+(?:\.\d+)?$/.test(a) || !/^-?\d+(?:\.\d+)?$/.test(b)) return null;
      const decimal = a.includes(".") || b.includes(".");
      const scale = Math.max((a.split(".")[1] || "").length, (b.split(".")[1] || "").length);
      const scaled = s => {
        const negative = s.startsWith("-");
        const parts = (negative ? s.slice(1) : s).split(".");
        const n = BigInt(parts[0] + (parts[1] || "").padEnd(scale, "0"));
        return negative ? -n : n;
      };
      const x = scaled(a), y = scaled(b);
      if (op === "÷") {
        if (decimal || y === 0n || x < 0n || y < 0n) return null;
        return numbers([Number(x / y), Number(x % y)]);
      }
      let z, digits;
      if (op === "+" || op === "-") {
        z = op === "+" ? x + y : x - y;
        digits = scale;
      } else if (op === "×" || op === "*") {
        z = x * y;
        digits = scale * 2;
      } else return null;
      if (!decimal) return answer(Number(z));
      const negative = z < 0n;
      let s = (negative ? -z : z).toString().padStart(digits + 1, "0");
      if (digits) s = s.slice(0, -digits) + "." + s.slice(-digits);
      s = s.replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, "");
      return { kind: "decimal", value: (negative && z !== 0n ? "-" : "") + s };
    }

    if (r.type === "number") {
      m = match(p, "^\\s*" + N + "\\s*日是幾時");
      if (m) return answer(num(m[1]) * 24);
      m = match(p, "^\\s*" + N + "\\s*日\\s*" + N + "\\s*時是幾時");
      if (m) return answer(num(m[1]) * 24 + num(m[2]));
      m = match(p, "經過\\s*" + N + "\\s*小時\\s*" + N + "\\s*分鐘，是幾分鐘");
      if (m) return answer(num(m[1]) * 60 + num(m[2]));
      m = match(p, "共\\s*" + N + "\\s*分鐘[，,].*?用了\\s*" + N + "\\s*分鐘[，,].*?用了\\s*" + N + "\\s*分鐘.*扣掉");
      if (m) return answer(num(m[1]) - num(m[2]) - num(m[3]));
      m = match(p, "用了\\s*" + N + "\\s*分鐘[，,].*?用了\\s*" + N + "\\s*分鐘.*合起來");
      if (m) return answer(num(m[1]) + num(m[2]));
      m = match(p, N + "\\s*分鐘，接著休息\\s*" + N + "\\s*分鐘。\\s*" + N + "\\s*時\\s*" + N + "\\s*分休息結束。是\\s*" + N + "\\s*時幾分");
      if (m) {
        const start = num(m[3]) * 60 + num(m[4]) - num(m[1]) - num(m[2]);
        return Math.floor(start / 60) === num(m[5]) ? answer(start % 60) : null;
      }
      if (fig?.type === "table" && Array.isArray(fig.rows)) {
        m = p.match(/^(.+?)和(.+?)的時間合起來，比(.+?)的時間多幾分鐘/);
        if (m) {
          const lookup = label => {
            const rows = fig.rows.filter(row => String(row[0]) === label);
            if (rows.length !== 1) return null;
            const v = String(rows[0][1]).match(/^\s*([\d,]+)\s*分鐘\s*$/);
            return v ? num(v[1]) : null;
          };
          const vals = m.slice(1, 4).map(lookup);
          if (vals.every(v => v !== null)) return answer(vals[0] + vals[1] - vals[2]);
        }
      }
    }

    if (r.type === "numbers") {
      m = match(p, "^\\s*" + N + "\\s*秒是幾分幾秒");
      if (m && JSON.stringify(r.units) === JSON.stringify(["分", "秒"])) {
        const n = num(m[1]);
        return numbers([Math.floor(n / 60), n % 60]);
      }
      m = match(p, N + "\\s*時\\s*" + N + "\\s*分開始.*?經過\\s*" + N + "\\s*小時\\s*" + N + "\\s*分鐘結束。結束時是幾時幾分");
      if (m && JSON.stringify(r.units) === JSON.stringify(["時", "分"])) {
        const total = (num(m[1]) + num(m[3])) * 60 + num(m[2]) + num(m[4]);
        return numbers([Math.floor(total / 60) % 24, total % 60]);
      }
      m = match(p, N + "\\s*時\\s*" + N + "\\s*分開始.*?經過\\s*" + N + "\\s*分鐘結束。結束時是幾時幾分");
      if (m && JSON.stringify(r.units) === JSON.stringify(["時", "分"])) {
        const total = (num(m[1]) * 60 + num(m[2]) + num(m[3])) % 1440;
        return numbers([Math.floor(total / 60), total % 60]);
      }
    }

    if (r.type === "choice" && Array.isArray(r.options)) {
      m = match(p, "從\\s*" + N + "\\s*時\\s*" + N + "\\s*分開始[，,]\\s*經過\\s*" + N + "\\s*分鐘結束。哪一個是(開始的時刻|結束的時刻|經過的時間)");
      if (m) {
        const h = num(m[1]), minute = num(m[2]), duration = num(m[3]);
        const total = (h * 60 + minute + duration) % 1440;
        return choice(r.options, option => {
          if (m[4] === "經過的時間") {
            const d = match(option, "^\\s*" + N + "\\s*分鐘\\s*$");
            return d ? num(d[1]) === duration : false;
          }
          const t = time(option);
          if (!t) return false;
          if (m[4] === "開始的時刻") return t[0] === h && t[1] === minute;
          return t[0] === Math.floor(total / 60) && t[1] === total % 60;
        }, r.multi);
      }
      m = match(p, "說：[「『\"]\\s*" + N + "\\s*小時\\s*" + N + "\\s*分鐘是\\s*" + N + "\\s*分鐘");
      if (m) {
        const correct = num(m[1]) * 60 + num(m[2]) === num(m[3]);
        return choice(r.options, option => {
          if (option === "對") return correct;
          if (option === "不對") return !correct;
          return null;
        }, r.multi);
      }
      m = match(p, "超過\\s*" + N + "\\s*秒，又不到\\s*" + N + "\\s*秒");
      if (m && fig?.type === "table" && Array.isArray(fig.rows)) {
        const low = num(m[1]), high = num(m[2]);
        return choice(r.options, option => {
          const rows = fig.rows.filter(row => String(row[0]) === option);
          if (rows.length !== 1) return null;
          const v = String(rows[0][1]).match(/^\s*([\d,]+)\s*秒\s*$/);
          return v ? num(v[1]) > low && num(v[1]) < high : null;
        }, r.multi);
      }
      m = match(p, "在\\s*" + N + "\\s*分鐘內完成");
      if (m) {
        const limit = num(m[1]);
        return choice(r.options, option => {
          const parts = [...option.matchAll(/([\d,]+)\s*分鐘/g)];
          if (parts.length !== 2) return null;
          return parts.reduce((sum, part) => sum + num(part[1]), 0) <= limit;
        }, r.multi);
      }
    }
    return null;
  });
}
