export function solve(block) {
  const fractionPattern = /\[(?:(\d+)\s+)?(\d+)\s*\/\s*(\d+)\]/g;

  function fractions(text) {
    return [...text.matchAll(fractionPattern)].map(m => ({
      whole: Number(m[1] || 0),
      numerator: Number(m[2]),
      denominator: Number(m[3])
    }));
  }

  function numerator(f, denominator) {
    if (!f || f.denominator !== denominator || denominator <= 0) return null;
    const n = f.whole * denominator + f.numerator;
    return Number.isSafeInteger(n) ? n : null;
  }

  function rational(f) {
    if (!f || !Number.isSafeInteger(f.whole) ||
        !Number.isSafeInteger(f.numerator) ||
        !Number.isSafeInteger(f.denominator) || f.denominator <= 0) {
      return null;
    }
    return {
      n: BigInt(f.whole) * BigInt(f.denominator) + BigInt(f.numerator),
      d: BigInt(f.denominator)
    };
  }

  function answer(n, d, response) {
    if (!Number.isSafeInteger(n) || n < 0 || !Number.isSafeInteger(d) || d <= 0) {
      return null;
    }
    if (response.type === "number") {
      return n % d === 0 ? { kind: "number", value: n / d } : null;
    }
    if (response.type !== "fraction") return null;
    if (response.form === "mixed") {
      return {
        kind: "fraction",
        whole: Math.floor(n / d),
        numerator: n % d,
        denominator: d
      };
    }
    if (response.form === "fraction") {
      return { kind: "fraction", numerator: n, denominator: d };
    }
    return null;
  }

  function choice(response, correct, yes, no) {
    if (!Array.isArray(response.options)) return null;
    const target = correct ? yes : no;
    const indexes = response.options
      .map((option, i) => String(option).trim() === target ? i : -1)
      .filter(i => i >= 0);
    if (indexes.length !== 1) return null;
    return { kind: "choice", indexes };
  }

  function solveItem(item) {
    if (!item || typeof item.prompt !== "string" || !item.response) return null;
    const prompt = item.prompt;
    const response = item.response;
    const figure = item.figure || block.figure;
    const fs = fractions(prompt);

    if (response.type === "choice") {
      const equation = prompt.match(
        /(\[(?:\d+\s+)?\d+\s*\/\s*\d+\])\s*([＋+\-－])\s*(\[(?:\d+\s+)?\d+\s*\/\s*\d+\])\s*[＝=]\s*(\[(?:\d+\s+)?\d+\s*\/\s*\d+\])/
      );
      if (equation) {
        const parts = [equation[1], equation[3], equation[4]]
          .map(s => rational(fractions(s)[0]));
        if (parts.some(part => part === null)) return null;
        const [a, b, c] = parts;
        const leftNumerator = equation[2] === "+" || equation[2] === "＋"
          ? a.n * b.d + b.n * a.d
          : a.n * b.d - b.n * a.d;
        const correct = leftNumerator * c.d === c.n * a.d * b.d;
        return choice(response, correct, "對", "不對");
      }

      const count = prompt.match(/(?:用|有)\s*(\d+)\s*段[^，。]*[，,]\s*每段長/);
      if (fs.length === 3 && count && /兩個方案.*一樣長/.test(prompt)) {
        const d = fs[0].denominator;
        const ns = fs.map(f => numerator(f, d));
        if (ns.some(n => n === null)) return null;
        const countValue = Number(count[1]);
        if (!Number.isSafeInteger(countValue) ||
            !Number.isSafeInteger(ns[0] + ns[1]) ||
            !Number.isSafeInteger(countValue * ns[2])) return null;
        return choice(response, ns[0] + ns[1] === countValue * ns[2],
          "一樣長", "不一樣長");
      }
      return null;
    }

    if (figure && figure.type === "table" && Array.isArray(figure.rows)) {
      const match = prompt.match(/([^，。]+?)和([^，。]+?)合起來[，,]比([^，。]+?)多/);
      if (match) {
        const labels = match.slice(1).map(s => s.trim().replace(/^.*?。/, ""));
        const selected = labels.map(label =>
          figure.rows.find(row => Array.isArray(row) && String(row[0]).trim() === label)
        );
        if (selected.every(Boolean)) {
          const values = selected.map(row => fractions(row.slice(1).join(" ")));
          if (values.every(v => v.length === 1)) {
            const d = values[0][0].denominator;
            const ns = values.map(v => numerator(v[0], d));
            if (ns.every(n => n !== null)) {
              return answer(ns[0] + ns[1] - ns[2], d, response);
            }
          }
        }
      }
    }

    if (figure && (figure.type === "fractionbars" || figure.type === "fractioncircles")
        && Array.isArray(figure.items)) {
      const candidates = figure.items.filter(x =>
        typeof x.label === "string" && x.label && prompt.includes(x.label)
      );
      const ordered = candidates
        .map(x => ({ x, pos: prompt.indexOf(x.label) }))
        .sort((a, b) => a.pos - b.pos);
      if (ordered.length === 2 && /比.*(?:長|多|大)幾/.test(prompt)) {
        const [a, b] = ordered.map(x => x.x);
        if (a.of === b.of && Number.isSafeInteger(a.shaded) &&
            Number.isSafeInteger(b.shaded)) {
          return answer(a.shaded - b.shaded, a.of, response);
        }
      }
    }

    if (!fs.length) return null;
    const d = fs[0].denominator;
    const ns = fs.map(f => numerator(f, d));
    if (ns.some(n => n === null)) return null;

    const frac = String.raw`\[(?:\d+\s+)?\d+\s*\/\s*\d+\]`;
    const expression = new RegExp(
      String.raw`^\s*(${frac}|\d+)\s*([＋+－-])\s*(${frac}|\d+)\s*[＝=]`
    );
    const m = prompt.match(expression);
    if (m) {
      const read = s => s.startsWith("[")
        ? numerator(fractions(s)[0], d)
        : Number(s) * d;
      const a = read(m[1]);
      const b = read(m[3]);
      if (a === null || b === null) return null;
      return answer(m[2] === "+" || m[2] === "＋" ? a + b : a - b, d, response);
    }

    const multiple = prompt.match(new RegExp(
      String.raw`^\s*${frac}\s*的\s*(\d+)\s*倍`
    ));
    if (multiple && fs.length === 1) {
      return answer(ns[0] * Number(multiple[1]), d, response);
    }

    if (fs.length === 2 && /分別長/.test(prompt) && /合起來/.test(prompt)) {
      return answer(ns[0] + ns[1], d, response);
    }
    if (fs.length === 3 && /先倒出/.test(prompt) && /再加入/.test(prompt)
        && /最後/.test(prompt)) {
      return answer(ns[0] - ns[1] + ns[2], d, response);
    }
    if (fs.length === 3 && /原有一些/.test(prompt) && /加入/.test(prompt)
        && /又倒出/.test(prompt) && /最後有/.test(prompt)
        && /原來有/.test(prompt)) {
      return answer(ns[2] - ns[0] + ns[1], d, response);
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
