const FRACTION = /\[\s*(?:(\d+)\s+)?(\d+)\s*\/\s*(\d+)\s*\]/g;

function fractions(text) {
  return [...String(text ?? "").matchAll(FRACTION)].map(m => {
    const whole = BigInt(m[1] || 0);
    const numerator = BigInt(m[2]);
    const denominator = BigInt(m[3]);
    return denominator > 0n
      ? { n: whole * denominator + numerator, d: denominator }
      : null;
  });
}

function equal(a, b) {
  return a && b && a.n * b.d === b.n * a.d;
}

function safeNumber(n) {
  const value = Number(n);
  return Number.isSafeInteger(value) ? value : null;
}

function fractionAnswer(n, d, form) {
  if (n < 0n || d <= 0n) return null;
  const denominator = safeNumber(d);
  if (denominator === null) return null;

  if (form === "mixed") {
    const whole = safeNumber(n / d);
    const numerator = safeNumber(n % d);
    return whole === null || numerator === null
      ? null
      : { kind: "fraction", whole, numerator, denominator };
  }

  if (form === "fraction") {
    const numerator = safeNumber(n);
    return numerator === null
      ? null
      : { kind: "fraction", numerator, denominator };
  }
  return null;
}

function arithmetic(text) {
  const match = String(text).match(
    /(\[\s*(?:\d+\s+)?\d+\s*\/\s*\d+\s*\])\s*([+＋\-－])\s*(\[\s*(?:\d+\s+)?\d+\s*\/\s*\d+\s*\])/
  );
  if (!match) return null;
  const [a, b] = fractions(match[1] + match[3]);
  if (!a || !b || a.d !== b.d) return null;
  return {
    n: a.n + (match[2] === "+" || match[2] === "＋" ? b.n : -b.n),
    d: a.d
  };
}

function findFractionResult(prompt, figure) {
  const direct = arithmetic(prompt);
  if (direct) return direct;

  const f = fractions(prompt);
  if (f.some(x => !x) || (f.length && f.some(x => x.d !== f[0].d))) {
    return null;
  }

  if (
    figure?.type === "table" &&
    /最多/.test(prompt) &&
    /最少/.test(prompt) &&
    /合起來|合計|共/.test(prompt)
  ) {
    const rows = Array.isArray(figure.rows) ? figure.rows : [];
    const values = rows.map(row => {
      const found = (Array.isArray(row) ? row : [])
        .flatMap(cell => fractions(cell));
      return found.length === 1 ? found[0] : null;
    });
    if (
      values.length < 2 ||
      values.some(x => !x || x.d !== values[0].d)
    ) return null;
    const nums = values.map(x => x.n).sort((a, b) => a < b ? -1 : a > b ? 1 : 0);
    return { n: nums[0] + nums[nums.length - 1], d: values[0].d };
  }

  if (figure?.type === "fractionbars") {
    const match = prompt.match(
      /([^，。]+?)和([^，。]+?)塗的部分合起來[，,]?\s*比([^，。]+?)塗的部分少/
    );
    if (match) {
      const labels = match.slice(1).map(label => label.trim());
      const bars = Array.isArray(figure.items) ? figure.items : [];
      const entries = labels.map(label => {
        const found = bars.filter(bar => String(bar.label).trim() === label);
        return found.length === 1 ? found[0] : null;
      });
      if (
        entries.some(x => !x || x.wholes !== 1 ||
          !Number.isSafeInteger(x.of) || x.of <= 0 ||
          !Number.isSafeInteger(x.shaded) ||
          x.shaded < 0 || x.shaded > x.of) ||
        entries.some(x => x.of !== entries[0].of) ||
        new Set(labels).size !== 3
      ) return null;
      const n = BigInt(entries[2].shaded) -
        BigInt(entries[0].shaded) - BigInt(entries[1].shaded);
      return n < 0n ? null : { n, d: BigInt(entries[0].of) };
    }

    const previous = prompt.match(
      /先把(.+?)比(.+?)多塗的部分和\2塗的部分合起來，再和(.+?)塗的部分比/
    );
    if (previous) {
      const entries = previous.slice(1).map(label =>
        figure.items?.find(item => item.label === label.trim())
      );
      if (entries.some(x => !x || !Number.isSafeInteger(x.of) ||
        !Number.isSafeInteger(x.shaded) || x.wholes !== 1) ||
        entries.some(x => x.of !== entries[0].of) ||
        entries[0].shaded < entries[1].shaded ||
        !/合起來的部分比.+?少/.test(prompt)) return null;
      return {
        n: BigInt(entries[2].shaded - entries[0].shaded),
        d: BigInt(entries[0].of)
      };
    }
  }

  if (f.length === 2 && /還差/.test(prompt) && /完成/.test(prompt)) {
    return { n: f[0].d - f[0].n - f[1].n, d: f[0].d };
  }
  if (f.length === 3 && /原來有多少/.test(prompt) && /加入/.test(prompt) && /共有/.test(prompt)) {
    return { n: f[2].n - f[0].n - f[1].n, d: f[0].d };
  }
  if (f.length === 3 && /還剩/.test(prompt) && /用掉/.test(prompt)) {
    return { n: f[0].n - f[1].n - f[2].n, d: f[0].d };
  }
  if (f.length === 2 && /兩天共/.test(prompt) && /第一天/.test(prompt) && /第二天/.test(prompt)) {
    return { n: f[0].n + f[1].n, d: f[0].d };
  }
  return null;
}

function choiceAnswer(prompt, response) {
  const options = response.options;
  if (!Array.isArray(options)) return null;
  let indexes = [];

  const statement = prompt.match(
    /(\[\s*(?:\d+\s+)?\d+\s*\/\s*\d+\s*\])\s*([+＋\-－])\s*(\[\s*(?:\d+\s+)?\d+\s*\/\s*\d+\s*\])\s*[=＝]\s*(\[\s*(?:\d+\s+)?\d+\s*\/\s*\d+\s*\])/
  );
  if (statement && /說得對嗎|說得不對嗎/.test(prompt)) {
    const result = arithmetic(statement[0]);
    const claimed = fractions(statement[4])[0];
    if (!result || !claimed) return null;
    const correct = equal(result, claimed);
    indexes = options.flatMap((option, i) =>
      String(option).trim() === (correct ? "對" : "不對") ? [i] : []
    );
  } else if (/方案/.test(prompt) && /比較多/.test(prompt)) {
    const lines = prompt.split(/\n|。/);
    const totals = new Map();
    for (const option of options) {
      const label = String(option).trim();
      const line = lines.find(x => x.includes(label));
      if (!line) continue;
      const parts = fractions(line);
      if (parts.length !== 2 || parts.some(x => !x) ||
          parts[0].d !== parts[1].d) continue;
      totals.set(label, { n: parts[0].n + parts[1].n, d: parts[0].d });
    }
    if (totals.size !== options.length || options.length < 2) return null;
    const values = options.map(option => totals.get(String(option).trim()));
    indexes = values.flatMap((value, i) =>
      values.every(other => value.n * other.d >= other.n * value.d) ? [i] : []
    );
  } else {
    const result = arithmetic(prompt);
    if (!result) return null;
    indexes = options.flatMap((option, i) => {
      const parsed = fractions(option);
      return parsed.length === 1 && equal(result, parsed[0]) ? [i] : [];
    });
  }

  if (!indexes.length || (!response.multi && indexes.length !== 1)) return null;
  return { kind: "choice", indexes };
}

function decimalInteger(text) {
  const match = String(text).trim().match(/^([+-]?)(\d+)(?:\.(\d+))?$/);
  if (!match) return null;
  const scale = (match[3] || "").length;
  return {
    n: BigInt((match[1] === "-" ? "-" : "") + match[2] + (match[3] || "")),
    scale
  };
}

function decimalText(n, scale) {
  const negative = n < 0n;
  let digits = (negative ? -n : n).toString().padStart(scale + 1, "0");
  if (scale) {
    digits = digits.slice(0, -scale) + "." + digits.slice(-scale);
    digits = digits.replace(/0+$/, "").replace(/\.$/, "");
  }
  return (negative && n !== 0n ? "-" : "") + digits;
}

function vertical(response) {
  const a = decimalInteger(response.a);
  const b = decimalInteger(response.b);
  if (!a || !b) return null;
  const op = String(response.op).replace("＋", "+").replace("－", "-");
  const hasDecimal = String(response.a).includes(".") || String(response.b).includes(".");

  if (op === "÷" || op === "/") {
    if (hasDecimal || b.n <= 0n || a.n < 0n) return null;
    const quotient = safeNumber(a.n / b.n);
    const remainder = safeNumber(a.n % b.n);
    return quotient === null || remainder === null
      ? null
      : { kind: "numbers", values: [quotient, remainder] };
  }

  let n, scale;
  if (op === "+" || op === "-") {
    scale = Math.max(a.scale, b.scale);
    const x = a.n * 10n ** BigInt(scale - a.scale);
    const y = b.n * 10n ** BigInt(scale - b.scale);
    n = op === "+" ? x + y : x - y;
  } else if (op === "×" || op === "*") {
    n = a.n * b.n;
    scale = a.scale + b.scale;
  } else {
    return null;
  }

  if (hasDecimal) return { kind: "decimal", value: decimalText(n, scale) };
  const value = safeNumber(n);
  return value === null ? null : { kind: "number", value };
}

export function solve(block) {
  if (!block || !Array.isArray(block.items)) return [];
  return block.items.map(item => {
    try {
      const response = item?.response;
      if (!response) return null;
      const prompt = [block.context, item.prompt].filter(Boolean).join("\n");
      const figure = item.figure ?? block.figure;

      if (response.type === "vertical") return vertical(response);
      if (response.type === "choice") return choiceAnswer(prompt, response);
      if (response.type === "fraction") {
        const result = findFractionResult(prompt, figure);
        if (!result) return null;
        const specified = prompt.match(/分母(?:寫|是|為)\s*(\d+)/);
        if (specified && BigInt(specified[1]) !== result.d) return null;
        return fractionAnswer(result.n, result.d, response.form);
      }
      return null;
    } catch {
      return null;
    }
  });
}
