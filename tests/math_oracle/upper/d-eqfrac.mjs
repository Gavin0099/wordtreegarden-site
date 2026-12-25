export function solve(block) {
  const fractions = text => {
    const result = [];
    const re = /\[\s*(?:(\d+)\s+)?(\d+)\s*\/\s*(\d+)\s*\]/g;
    for (const m of String(text ?? "").matchAll(re)) {
      const d = BigInt(m[3]);
      if (d === 0n) return [];
      result.push({ n: BigInt(m[1] || 0) * d + BigInt(m[2]), d });
    }
    return result;
  };

  const integer = n => {
    const x = Number(n);
    return Number.isSafeInteger(x) ? x : null;
  };

  const fractionAnswer = (n, d, form) => {
    if (d <= 0n || n < 0n) return null;
    const denominator = integer(d);
    if (denominator === null) return null;
    if (form === "mixed") {
      const whole = integer(n / d);
      const numerator = integer(n % d);
      return whole === null || numerator === null
        ? null
        : { kind: "fraction", whole, numerator, denominator };
    }
    if (form !== "fraction") return null;
    const numerator = integer(n);
    return numerator === null
      ? null
      : { kind: "fraction", numerator, denominator };
  };

  const decimal = (n, d) => {
    if (d <= 0n) return null;
    const negative = n < 0n;
    if (negative) n = -n;
    const whole = n / d;
    let remainder = n % d;
    let digits = "";
    const seen = new Set();
    while (remainder !== 0n) {
      const key = remainder.toString();
      if (seen.has(key) || digits.length >= 100) return null;
      seen.add(key);
      remainder *= 10n;
      digits += (remainder / d).toString();
      remainder %= d;
    }
    digits = digits.replace(/0+$/, "");
    return (negative && n !== 0n ? "-" : "") +
      whole.toString() + (digits ? "." + digits : "");
  };

  const parseDecimal = value => {
    const m = String(value).replace(/,/g, "").match(/^([+-]?)(\d+)(?:\.(\d+))?$/);
    if (!m) return null;
    const scale = 10n ** BigInt((m[3] || "").length);
    return {
      n: BigInt(m[2] + (m[3] || "")) * (m[1] === "-" ? -1n : 1n),
      d: scale
    };
  };

  const choose = (options, predicate, multi) => {
    const indexes = [];
    for (let i = 0; i < options.length; i++) {
      const result = predicate(String(options[i]));
      if (result === null) return null;
      if (result) indexes.push(i);
    }
    return indexes.length && (multi || indexes.length === 1)
      ? { kind: "choice", indexes }
      : null;
  };

  function solveItem(item) {
    if (!item || !item.response) return null;
    const p = String(item.prompt || "").replace(/,/g, "");
    const r = item.response;
    const figure = item.figure || block.figure;
    const fs = fractions(p);

    if (r.type === "vertical") {
      const a = parseDecimal(r.a);
      const b = parseDecimal(r.b);
      if (!a || !b) return null;
      const op = String(r.op).replace("＋", "+").replace("－", "-");
      if (op === "÷") {
        if (a.d !== 1n || b.d !== 1n || b.n === 0n) return null;
        const q = integer(a.n / b.n);
        const rem = integer(a.n % b.n);
        return q === null || rem === null
          ? null
          : { kind: "numbers", values: [q, rem] };
      }
      let n, d;
      if (op === "+" || op === "-") {
        n = a.n * b.d + (op === "+" ? 1n : -1n) * b.n * a.d;
        d = a.d * b.d;
      } else if (op === "×" || op === "*") {
        n = a.n * b.n;
        d = a.d * b.d;
      } else {
        return null;
      }
      if (String(r.a).includes(".") || String(r.b).includes(".")) {
        const value = decimal(n, d);
        return value === null ? null : { kind: "decimal", value };
      }
      const value = integer(n / d);
      return n % d === 0n && value !== null
        ? { kind: "number", value }
        : null;
    }

    if (r.type === "number" && fs.length === 1 &&
        /一樣大/.test(p) && /分子/.test(p)) {
      const m = p.match(/分母(?:是|為)\s*(\d+)/);
      if (!m) return null;
      const n = fs[0].n * BigInt(m[1]);
      if (n % fs[0].d) return null;
      const value = integer(n / fs[0].d);
      return value === null ? null : { kind: "number", value };
    }

    if (r.type === "decimal" && fs.length === 1 &&
        /寫成小數|化成小數/.test(p)) {
      const value = decimal(fs[0].n, fs[0].d);
      return value === null ? null : { kind: "decimal", value };
    }

    if (r.type === "numbers" && figure?.type === "fractionbars" &&
        figure.items?.length === 1 && /合成一大格/.test(p) &&
        /剩下/.test(p) && r.units?.length === 4) {
      const m = p.match(/每\s*(\d+)\s*小格/);
      if (!m) return null;
      const f = figure.items[0];
      const k = Number(m[1]);
      if (!Number.isSafeInteger(k) || k <= 0 || f.wholes !== 1 ||
          !Number.isSafeInteger(f.of) || !Number.isSafeInteger(f.shaded) ||
          f.of % k || f.shaded % k || f.shaded < 0 || f.shaded > f.of) {
        return null;
      }
      return {
        kind: "numbers",
        values: [f.of / k, f.shaded / k, f.of / k, (f.of - f.shaded) / k]
      };
    }

    if (r.type === "fraction") {
      const dm = p.match(/(?:用|分母是|分母為|分母)\s*(\d+)\s*(?:作答|作為分母|$)/);
      if (!dm) return null;
      const d = BigInt(dm[1]);

      if (figure?.type === "table" && /合計/.test(p)) {
        const m = p.match(/([^。，\s]+?)和([^。，\s]+?)合計[^。]*?比([^，。\s]+?)(多了|少了|多還是少)/);
        if (!m || !Array.isArray(figure.rows)) return null;
        const find = label => {
          const rows = figure.rows.filter(
            row => Array.isArray(row) && String(row[0]) === label
          );
          if (rows.length !== 1) return null;
          const found = rows[0].slice(1).flatMap(fractions);
          return found.length === 1 ? found[0] : null;
        };
        const a = find(m[1]);
        const b = find(m[2]);
        const c = find(m[3]);
        if (!a || !b || !c || d % a.d || d % b.d || d % c.d) return null;
        let n = a.n * (d / a.d) + b.n * (d / b.d) - c.n * (d / c.d);
        if (m[4] === "少了") n = -n;
        if (m[4] === "多還是少" && n < 0n) n = -n;
        return fractionAnswer(n, d, r.form);
      }

      if (fs.length === 2 && fs.every(f => d % f.d === 0n)) {
        const a = fs[0].n * (d / fs[0].d);
        const b = fs[1].n * (d / fs[1].d);
        if (/合起來|合計|一共/.test(p)) {
          return fractionAnswer(a + b, d, r.form);
        }
        if (/比.+多走|相差/.test(p)) {
          return fractionAnswer(a >= b ? a - b : b - a, d, r.form);
        }
      }
      return null;
    }

    if (r.type === "choice" && Array.isArray(r.options)) {
      if (fs.length === 2 && /○/.test(p)) {
        const diff = fs[0].n * fs[1].d - fs[1].n * fs[0].d;
        return choose(r.options, option => {
          const s = option.trim();
          if (![">", "＞", "<", "＜", "=", "＝"].includes(s)) return null;
          return diff > 0n ? s === ">" || s === "＞" :
            diff < 0n ? s === "<" || s === "＜" :
              s === "=" || s === "＝";
        }, r.multi);
      }

      if (fs.length === 2 && /說/.test(p) && /對嗎|不對/.test(p)) {
        const m = p.match(/\]\s*([＝=＞>＜<])\s*\[/);
        if (!m) return null;
        const diff = fs[0].n * fs[1].d - fs[1].n * fs[0].d;
        const truth = /[＝=]/.test(m[1]) ? diff === 0n :
          /[＞>]/.test(m[1]) ? diff > 0n : diff < 0n;
        return choose(r.options, option => {
          const s = option.trim();
          if (s === "對") return truth;
          if (s === "不對") return !truth;
          return null;
        }, r.multi);
      }

      if (fs.length === 1 && /一樣大/.test(p) && /分母/.test(p)) {
        const m = p.match(/分母(?:是|為)\s*(\d+)/);
        if (!m) return null;
        return choose(r.options, option => {
          const f = fractions(option);
          if (f.length !== 1 ||
              option.trim() !== option.match(/\[[^\]]+\]/)?.[0]) return null;
          return f[0].d === BigInt(m[1]) &&
            f[0].n * fs[0].d === fs[0].n * f[0].d;
        }, r.multi);
      }

      if (figure?.type === "fractionbars" &&
          /超過全長一半/.test(p) && /一樣多/.test(p)) {
        const m = p.match(/和\s*([^\s，。]+?)\s*一樣多/);
        if (!m || !Array.isArray(figure.items)) return null;
        const refs = figure.items.filter(f => f.label === m[1]);
        if (refs.length !== 1) return null;
        const ref = refs[0];
        if (!Number.isSafeInteger(ref.of) ||
            !Number.isSafeInteger(ref.shaded) || ref.of <= 0) return null;
        return choose(r.options, option => {
          const matches = figure.items.filter(f => f.label === option.trim());
          if (matches.length !== 1) return null;
          const f = matches[0];
          if (!Number.isSafeInteger(f.of) ||
              !Number.isSafeInteger(f.shaded) || f.of <= 0) return null;
          return BigInt(f.shaded) * 2n > BigInt(f.of) &&
            BigInt(f.shaded) * BigInt(ref.of) ===
              BigInt(ref.shaded) * BigInt(f.of);
        }, r.multi);
      }
    }
    return null;
  }

  if (!block || !Array.isArray(block.items)) return [];
  return block.items.map(item => {
    try {
      return solveItem(item);
    } catch {
      return null;
    }
  });
}
