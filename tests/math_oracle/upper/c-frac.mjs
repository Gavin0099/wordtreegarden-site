export function solve(block) {
  const fraction = s => {
    const m = String(s).match(/\[(?:(\d+)\s+)?(\d+)\/(\d+)\]/);
    if (!m || +m[3] === 0) return null;
    return { n: (+(m[1] || 0)) * +m[3] + +m[2], d: +m[3] };
  };
  const compare = (a, b) => a.n * b.d - b.n * a.d;
  const choice = (options, predicate, multi) => {
    const indexes = [];
    options.forEach((option, index) => {
      if (predicate(option, index)) indexes.push(index);
    });
    return indexes.length && (multi || indexes.length === 1)
      ? { kind: "choice", indexes }
      : null;
  };
  const normalizeDecimal = (n, scale) => {
    const negative = n < 0n;
    let digits = (negative ? -n : n).toString().padStart(scale + 1, "0");
    if (scale) digits = digits.slice(0, -scale) + "." + digits.slice(-scale);
    digits = digits.replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, "");
    return (negative && n !== 0n ? "-" : "") + digits;
  };
  const vertical = r => {
    const op = String(r.op).replace("＋", "+").replace("－", "-");
    const parse = x => {
      const m = String(x).replace(/,/g, "").match(/^(-?)(\d+)(?:\.(\d+))?$/);
      if (!m) return null;
      return { n: BigInt((m[1] || "") + m[2] + (m[3] || "")), scale: (m[3] || "").length };
    };
    const a = parse(r.a), b = parse(r.b);
    if (!a || !b) return null;
    const isDecimal = String(r.a).includes(".") || String(r.b).includes(".");
    if (op === "÷") {
      if (isDecimal || b.n === 0n || a.n < 0n || b.n < 0n) return null;
      const q = Number(a.n / b.n), rem = Number(a.n % b.n);
      return Number.isSafeInteger(q) && Number.isSafeInteger(rem)
        ? { kind: "numbers", values: [q, rem] } : null;
    }
    let n, scale;
    if (op === "×") {
      n = a.n * b.n;
      scale = a.scale + b.scale;
    } else if (op === "+" || op === "-") {
      scale = Math.max(a.scale, b.scale);
      const x = a.n * 10n ** BigInt(scale - a.scale);
      const y = b.n * 10n ** BigInt(scale - b.scale);
      n = op === "+" ? x + y : x - y;
    } else return null;
    if (isDecimal) return { kind: "decimal", value: normalizeDecimal(n, scale) };
    const value = Number(n);
    return Number.isSafeInteger(value) ? { kind: "number", value } : null;
  };

  return (block.items || []).map(item => {
    const p = String(item.prompt || "").replace(/,/g, "");
    const context = String(block.context || "").replace(/,/g, "");
    const text = context + " " + p;
    const r = item.response || {};
    const fig = item.figure || block.figure;
    let m;

    if (r.type === "vertical") return vertical(r);

    if (r.type === "numbers" &&
        (m = p.match(/平分成\s*(\d+)\s*份.*?取其中\s*(\d+)\s*份.*?分母和分子/))) {
      return { kind: "numbers", values: [+m[1], +m[2]] };
    }

    if (r.type === "numbers" && fig?.type === "fractionbars") {
      const a = p.match(/([^\s，。？]{1,8})的塗色比([^\s，。？]{1,8})多幾格/);
      const b = p.match(/([^\s，。？]{1,8})再塗幾格，才會和([^\s，。？]{1,8})的塗色/);
      if (a && b) {
        const get = label => fig.items.find(x => x.label === label);
        const x = get(a[1]), y = get(a[2]), z = get(b[1]), w = get(b[2]);
        if (x && y && z && w && [x, y, z, w].every(v => v.of === x.of && v.wholes === x.wholes) &&
            x.shaded >= y.shaded && w.shaded >= z.shaded)
          return { kind: "numbers", values: [x.shaded - y.shaded, w.shaded - z.shaded] };
      }
    }

    const split = text.match(/平分成\s*(\d+)\s*(份|段)/);
    if (split) {
      const total = +split[1];
      if (r.type === "number" && /幾個\s*\[1\/\d+\].*合起來是\s*1/.test(p)) {
        const f = fraction(p);
        if (f && f.n === 1 && f.d === total) return { kind: "number", value: total };
      }
      const removed = [...text.matchAll(/(?:取走|拿走(?:另外)?|吃了)\s*(\d+)\s*(?:份|段)/g)]
        .map(x => +x[1]);
      if (removed.length) {
        const sum = removed.reduce((a, b) => a + b, 0);
        if (sum <= total) {
          if (r.type === "fraction" && r.form === "fraction") {
            if (/剩下/.test(p))
              return { kind: "fraction", numerator: total - sum, denominator: total };
            if (/拿走.*合起來/.test(p))
              return { kind: "fraction", numerator: sum, denominator: total };
          }
          if (r.type === "number" && /剩下|還剩/.test(p))
            return { kind: "number", value: total - sum };
        }
      }
    }

    if (r.type === "choice" && Array.isArray(r.options)) {
      const opts = r.options;
      if ((m = p.match(/平分成\s*(\d+)\s*份.*?取其中\s*(\d+)\s*份.*?(\[(?:\d+\s+)?\d+\/\d+\])/))) {
        const f = fraction(m[3]);
        if (f) {
          const correct = f.n * +m[1] === +m[2] * f.d;
          return choice(opts, x => x === (correct ? "對" : "不對"), r.multi);
        }
      }
      if ((m = p.match(/分母是\s*(\d+).*?分子比\s*(\d+)\s*多\s*(\d+).*?比\s*(\[\d+\/\d+\])\s*大/))) {
        const d = +m[1], n = +m[2] + +m[3], threshold = fraction(m[4]);
        if (d && threshold && compare({ n, d }, threshold) > 0)
          return choice(opts, x => {
            const f = fraction(x);
            return f && f.n === n && f.d === d;
          }, r.multi);
      }
      if (/照規律接下去/.test(p)) {
        const fs = [...p.matchAll(/\[(\d+)\/(\d+)\]/g)].map(x => ({ n: +x[1], d: +x[2] }));
        if (fs.length === 3 && fs.every(x => x.d === fs[0].d) &&
            fs[1].n - fs[0].n === fs[2].n - fs[1].n) {
          const step = fs[2].n - fs[1].n;
          return choice(opts, x => {
            const matches = [...x.matchAll(/\[(\d+)\/(\d+)\]/g)];
            return matches.length === 2 && +matches[0][2] === fs[0].d &&
              +matches[1][2] === fs[0].d && +matches[0][1] === fs[2].n + step &&
              +matches[1][1] === fs[2].n + 2 * step;
          }, r.multi);
        }
      }
      if (fig?.type === "table" && /已讀完超過.*還沒讀完的部分比較多/.test(p)) {
        const threshold = fraction(p);
        const row = fig.rows?.find(x => /已讀完的部分/.test(String(x[0])));
        if (threshold && row && fig.head?.length === row.length) {
          const eligible = row.slice(1).map((x, i) => ({
            name: fig.head[i + 1], value: fraction(x)
          })).filter(x => x.value && compare(x.value, threshold) > 0);
          if (eligible.length) {
            eligible.sort((a, b) => compare(a.value, b.value));
            if (eligible.length === 1 || compare(eligible[0].value, eligible[1].value) < 0)
              return choice(opts, x => x === eligible[0].name, r.multi);
          }
        }
      }
      if (/哪個比較大|哪一種的一段比較長/.test(p)) {
        const values = opts.map(fraction);
        if (values.length && values.every(Boolean)) {
          let best = 0;
          for (let i = 1; i < values.length; i++)
            if (compare(values[i], values[best]) > 0) best = i;
          return choice(opts, (_, i) => compare(values[i], values[best]) === 0, r.multi);
        }
      }
    }
    return null;
  });
}
