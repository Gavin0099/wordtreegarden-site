export function solve(block) {
  const num = s => {
    const t = String(s).trim().replace(/,/g, "");
    return /^\d+$/.test(t) ? Number(t) : null;
  };
  const integer = n => Number.isSafeInteger(n);
  const divide = (a, b) =>
    integer(a) && integer(b) && b !== 0 && a % b === 0 ? a / b : null;
  const numberAnswer = n => integer(n) ? { kind: "number", value: n } : null;
  const choiceAnswer = (options, matches, multi) => {
    const indexes = options.flatMap((_, i) => matches[i] ? [i] : []);
    return indexes.length && (multi || indexes.length === 1)
      ? { kind: "choice", indexes }
      : null;
  };
  const decimalParts = s => {
    const m = String(s).trim().replace(/,/g, "").match(/^(-?)(\d+)(?:\.(\d+))?$/);
    if (!m) return null;
    const scale = (m[3] || "").length;
    return { n: BigInt((m[1] || "") + m[2] + (m[3] || "")), scale };
  };
  const decimalText = (n, scale) => {
    const negative = n < 0n;
    let s = (negative ? -n : n).toString().padStart(scale + 1, "0");
    if (scale) s = (s.slice(0, -scale) + "." + s.slice(-scale)).replace(/\.?0+$/, "");
    return (negative && n !== 0n ? "-" : "") + s;
  };

  return (block?.items || []).map(item => {
    const r = item.response || {};
    const p = String(item.prompt || "").replace(/,/g, "").replace(/＋/g, "+")
      .replace(/－/g, "-").replace(/＝/g, "=");
    const figure = item.figure || block.figure;
    let m;

    if (r.type === "vertical") {
      const a = decimalParts(r.a), b = decimalParts(r.b);
      if (!a || !b) return null;
      const op = String(r.op).replace("＋", "+").replace("－", "-");
      if (op === "÷") {
        if (a.scale || b.scale || b.n <= 0n || a.n < 0n) return null;
        const q = Number(a.n / b.n), rem = Number(a.n % b.n);
        return integer(q) && integer(rem) ? { kind: "numbers", values: [q, rem] } : null;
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
      if (String(r.a).includes(".") || String(r.b).includes("."))
        return { kind: "decimal", value: decimalText(n, scale) };
      return numberAnswer(Number(n));
    }

    if (r.type === "number") {
      m = p.match(/(□|\d+)\s*([×÷])\s*(□|\d+)\s*=\s*(\d+)/);
      if (m && (m[1] === "□") !== (m[3] === "□")) {
        const c = num(m[4]), x = m[1] === "□" ? num(m[3]) : num(m[1]);
        let answer;
        if (m[2] === "×") answer = divide(c, x);
        else if (m[1] === "□") answer = integer(x * c) ? x * c : null;
        else answer = divide(x, c);
        return numberAnswer(answer);
      }

      if (figure?.type === "table") {
        m = p.match(/選出(.+?)有\s*(\d+)\s*(\S+?)的隊伍。這隊的人平均分成\s*(\d+)\s*組/);
        if (m) {
          const col = figure.head.findIndex(h => String(h).includes(m[1]));
          const people = figure.head.findIndex(h => String(h).includes("人數"));
          if (col < 0 || people < 0) return null;
          const rows = figure.rows.filter(row => {
            const v = String(row[col]).match(/^\s*(\d+)\s*(\S+)\s*$/);
            return v && num(v[1]) === num(m[2]) && v[2] === m[3];
          });
          if (rows.length !== 1) return null;
          const v = String(rows[0][people]).match(/^\s*(\d+)\s*人\s*$/);
          return v ? numberAnswer(divide(num(v[1]), num(m[4]))) : null;
        }
      }

      m = p.match(/裝進\s*(\d+)\s*([^，。]+)，每\2\s*(\d+)\s*[^，。]+，還剩\s*(\d+)/);
      if (!m) m = p.match(/平均分給\s*(\d+)\s*個人，每人\s*(\d+)\s*[^，。]+，還剩\s*(\d+)/);
      if (m && /原來有幾/.test(p)) {
        const vals = m.length === 5 ? [m[1], m[3], m[4]] : [m[1], m[2], m[3]];
        return numberAnswer(num(vals[0]) * num(vals[1]) + num(vals[2]));
      }
      m = p.match(/排好\s*(\d+)\s*[^，。]+，每排\s*(\d+)\s*[^，。]+。共排了幾排/);
      if (!m) m = p.match(/把\s*(\d+)\s*[^，。]+平均放在\s*(\d+)\s*層[^。]*。每層放幾/);
      if (!m) m = p.match(/把\s*(\d+)\s*[^，。]+平均種成\s*(\d+)\s*排。每排種幾/);
      if (m) return numberAnswer(divide(num(m[1]), num(m[2])));
      return null;
    }

    if (r.type === "numbers" && figure?.type === "table") {
      m = p.match(/。(.+?)和(.+?)各裝幾盒？(.+?)比(.+?)多裝幾盒/);
      if (!m || m[1] !== m[3] || m[2] !== m[4]) return null;
      const total = figure.head.findIndex(h => String(h).includes("總數"));
      const each = figure.head.findIndex(h => /^每盒/.test(String(h)));
      if (total < 0 || each < 0) return null;
      const count = name => {
        const rows = figure.rows.filter(row => String(row[0]) === name);
        if (rows.length !== 1) return null;
        const a = String(rows[0][total]).match(/^\s*(\d+)\s*(\S+)\s*$/);
        const b = String(rows[0][each]).match(/^\s*(\d+)\s*(\S+)\s*$/);
        return a && b && a[2] === b[2] ? divide(num(a[1]), num(b[1])) : null;
      };
      const a = count(m[1]), b = count(m[2]);
      return integer(a) && integer(b) && a >= b && r.units?.length === 3
        ? { kind: "numbers", values: [a, b, a - b] } : null;
    }

    if (r.type === "choice" && Array.isArray(r.options)) {
      const options = r.options.map(String);
      m = p.match(/(\d+)\s*÷\s*(\d+)\s*=\s*(\d+)(?:\s*餘\s*(\d+))?/);
      if (m && /哪個算式可以用乘法驗算/.test(p)) {
        const [a, b, q] = [num(m[1]), num(m[2]), num(m[3])];
        if (b === 0 || q * b !== a) return null;
        return choiceAnswer(options, options.map(o => {
          const x = o.replace(/,/g, "").replace(/＝/g, "=")
            .match(/^\s*(\d+)\s*×\s*(\d+)\s*=\s*(\d+)\s*$/);
          return !!x && num(x[3]) === a &&
            ((num(x[1]) === q && num(x[2]) === b) ||
             (num(x[1]) === b && num(x[2]) === q)) &&
            num(x[1]) * num(x[2]) === num(x[3]);
        }), r.multi);
      }
      if (m && /說得對嗎/.test(p) && options.includes("對") && options.includes("不對")) {
        const [a, b, q, rem] = [num(m[1]), num(m[2]), num(m[3]), m[4] == null ? 0 : num(m[4])];
        const calculationCorrect = b > 0 && rem < b && q * b + rem === a;
        const check = p.match(/(?:可以用|先算|只要算)\s*(\d+)\s*×\s*(\d+)/);
        if (!check) return null;
        const x = num(check[1]), y = num(check[2]);
        const add = p.match(/再加\s*(\d+)/);
        const checkValue = x * y + (add ? num(add[1]) : 0);
        const rightFactors = (x === q && y === b) || (x === b && y === q);
        const correct = calculationCorrect && rightFactors && checkValue === a &&
          (rem === 0 || !!add);
        return choiceAnswer(options, options.map(o => o === (correct ? "對" : "不對")), r.multi);
      }
      m = p.match(/有\s*(\d+)\s*[^，。]+，平均分給幾個孩子，每人\s*(\d+)\s*[^。]+。孩子超過\s*(\d+)\s*人，不到\s*(\d+)\s*人/);
      if (m && /誰說得對/.test(p)) {
        const answer = divide(num(m[1]), num(m[2]));
        if (!integer(answer) || answer <= num(m[3]) || answer >= num(m[4])) return null;
        const statements = [...p.matchAll(/([^，。\s]+?)說有\s*(\d+)\s*人/g)];
        if (!statements.length) return null;
        return choiceAnswer(options, options.map(o =>
          statements.some(s => s[1] === o && num(s[2]) === answer)), r.multi);
      }
    }
    return null;
  });
}
