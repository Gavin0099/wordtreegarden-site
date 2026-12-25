export function solve(block) {
  const numberPattern = "-?\\d[\\d,]*(?:\\.\\d+)?";

  function parseDecimal(value) {
    const s = String(value).replace(/,/g, "").trim();
    if (!/^-?\d+(?:\.\d+)?$/.test(s)) return null;
    const negative = s.startsWith("-");
    const unsigned = negative ? s.slice(1) : s;
    const [integer, fraction = ""] = unsigned.split(".");
    const n = BigInt(integer + fraction) * (negative ? -1n : 1n);
    return { n, scale: fraction.length };
  }

  function power(n) {
    return 10n ** BigInt(n);
  }

  function align(values) {
    const scale = Math.max(...values.map(v => v.scale));
    return {
      scale,
      values: values.map(v => v.n * power(scale - v.scale))
    };
  }

  function format(n, scale) {
    const negative = n < 0n;
    let digits = (negative ? -n : n).toString().padStart(scale + 1, "0");
    if (scale) {
      digits = digits.slice(0, -scale) + "." + digits.slice(-scale);
      digits = digits.replace(/0+$/, "").replace(/\.$/, "");
    }
    return (negative && n !== 0n ? "-" : "") + digits;
  }

  function decimal(n, scale) {
    return { kind: "decimal", value: format(n, scale) };
  }

  function safeInteger(n) {
    const value = Number(n);
    return Number.isSafeInteger(value) ? value : null;
  }

  function vertical(response) {
    const a = parseDecimal(response.a);
    const b = parseDecimal(response.b);
    if (!a || !b) return null;
    const op = response.op === "＋" ? "+" :
      response.op === "－" || response.op === "−" ? "-" :
      response.op === "*" ? "×" : response.op;
    const { scale, values: [x, y] } = align([a, b]);

    if (op === "÷") {
      if (a.scale || b.scale || y === 0n || x < 0n || y < 0n) return null;
      const q = safeInteger(x / y);
      const r = safeInteger(x % y);
      return q === null || r === null ? null : { kind: "numbers", values: [q, r] };
    }

    let n, resultScale;
    if (op === "+") {
      n = x + y;
      resultScale = scale;
    } else if (op === "-") {
      n = x - y;
      resultScale = scale;
    } else if (op === "×") {
      n = a.n * b.n;
      resultScale = a.scale + b.scale;
    } else {
      return null;
    }

    if (String(response.a).includes(".") || String(response.b).includes(".")) {
      return decimal(n, resultScale);
    }
    const value = safeInteger(n);
    return value === null ? null : { kind: "number", value };
  }

  function decimalSum(strings, signs) {
    const parsed = strings.map(parseDecimal);
    if (parsed.some(v => !v)) return null;
    const { scale, values } = align(parsed);
    const result = values.reduce((sum, value, i) => sum + value * BigInt(signs[i]), 0n);
    return decimal(result, scale);
  }

  function solveItem(item, block) {
    if (!item || !item.response || typeof item.prompt !== "string") return null;
    const response = item.response;
    const prompt = item.prompt;
    const figure = item.figure ?? block.figure;
    let match;

    if (response.type === "vertical") return vertical(response);

    if (response.type === "order") {
      match = prompt.match(/^把\s*(.+?)\s*從(小到大|大到小)排起來[。！!]?$/);
      if (!match) return null;
      const raw = match[1].split(/[、，,]/).map(s => s.trim());
      if (raw.length !== response.count) return null;
      const parsed = raw.map(parseDecimal);
      if (parsed.some(v => !v)) return null;
      const { values } = align(parsed);
      const order = raw.map((text, i) => ({ text, value: values[i] }));
      order.sort((a, b) => a.value === b.value ? 0 :
        (a.value < b.value ? -1 : 1) * (match[2] === "小到大" ? 1 : -1));
      return { kind: "order", values: order.map(x => x.text) };
    }

    if (response.type === "choice" && Array.isArray(response.options)) {
      match = prompt.match(new RegExp(`(${numberPattern})\\s*[＋+－−\\-×*÷]\\s*(${numberPattern})\\s*[＝=]\\s*(${numberPattern})`));
      if (match && /說得對嗎/.test(prompt)) {
        const operator = match[0].match(/[＋+－−\-×*÷]/)?.[0];
        const a = parseDecimal(match[1]);
        const b = parseDecimal(match[2]);
        const c = parseDecimal(match[3]);
        if (!a || !b || !c) return null;
        let correct;
        if (operator === "×" || operator === "*") {
          const compared = align([{ n: a.n * b.n, scale: a.scale + b.scale }, c]).values;
          correct = compared[0] === compared[1];
        } else if (operator === "÷") {
          correct = b.n !== 0n && align([a, { n: b.n * c.n, scale: b.scale + c.scale }]).values.every((v, _, arr) => v === arr[0]);
        } else {
          const [x, y, z] = align([a, b, c]).values;
          correct = (operator === "+" || operator === "＋" ? x + y : x - y) === z;
        }
        const index = response.options.findIndex(option => option === (correct ? "對" : "不對"));
        return index < 0 ? null : { kind: "choice", indexes: [index] };
      }

      match = prompt.match(new RegExp(`比\\s*(${numberPattern})\\s*大、比\\s*(${numberPattern})\\s*小，而且最接近\\s*(${numberPattern})`));
      if (match) {
        const bounds = [match[1], match[2], match[3]].map(parseDecimal);
        const options = response.options.map(parseDecimal);
        if (bounds.some(v => !v) || options.some(v => !v)) return null;
        const all = align([...bounds, ...options]).values;
        const [low, high, target] = all;
        if (low >= high || target !== high) return null;
        const candidates = all.slice(3).map((value, index) => ({ value, index }))
          .filter(x => x.value > low && x.value < high);
        if (!candidates.length) return null;
        candidates.sort((a, b) => a.value > b.value ? -1 : a.value < b.value ? 1 : 0);
        const indexes = candidates.filter(x => x.value === candidates[0].value).map(x => x.index);
        if (!response.multi && indexes.length !== 1) return null;
        return { kind: "choice", indexes: indexes.sort((a, b) => a - b) };
      }
      return null;
    }

    if (response.type !== "decimal") return null;

    match = prompt.match(new RegExp(`^\\s*(\\d+)\\s*個\\s*(${numberPattern})\\s*合起來是多少`));
    if (match) {
      const amount = parseDecimal(match[2]);
      return amount ? decimal(BigInt(match[1]) * amount.n, amount.scale) : null;
    }

    if (figure?.type === "fractionbars" && /灰色部分是多少/.test(prompt)) {
      const matches = figure.items.filter(x => prompt.includes(`${x.label}的灰色部分`));
      if (matches.length !== 1) return null;
      const bar = matches[0];
      if (!Number.isSafeInteger(bar.shaded) || !Number.isSafeInteger(bar.of) || bar.of <= 0) return null;
      let denominator = BigInt(bar.of);
      let scale = 0;
      while (denominator % 2n === 0n) { denominator /= 2n; scale++; }
      let fives = 0;
      while (denominator % 5n === 0n) { denominator /= 5n; fives++; }
      if (denominator !== 1n) return null;
      scale = Math.max(scale, fives);
      return decimal(BigInt(bar.shaded) * power(scale) / BigInt(bar.of), scale);
    }

    if (figure?.type === "numberline" && /數線上/.test(prompt)) {
      const marks = figure.marks.filter(x => prompt.includes(`${x.text}表示`));
      if (marks.length !== 1 || figure.labels.length < 2) return null;
      const [left, right] = figure.labels;
      const a = parseDecimal(left.text);
      const b = parseDecimal(right.text);
      if (!a || !b || !Number.isSafeInteger(left.at) || !Number.isSafeInteger(right.at) ||
          !Number.isSafeInteger(marks[0].at) || left.at === right.at) return null;
      const { scale, values: [x, y] } = align([a, b]);
      let numerator = x * BigInt(right.at - left.at) +
        (y - x) * BigInt(marks[0].at - left.at);
      let denominator = BigInt(right.at - left.at);
      if (denominator < 0n) { numerator = -numerator; denominator = -denominator; }
      let extra = 0;
      while (numerator % denominator !== 0n && extra < 20) {
        numerator *= 10n;
        extra++;
      }
      return numerator % denominator === 0n ? decimal(numerator / denominator, scale + extra) : null;
    }

    if (figure?.type === "table") {
      match = prompt.match(/^(.+?)和(.+?)的高度合起來，比(.+?)高幾公分/);
      if (match) {
        const selected = match.slice(1).map(label => figure.rows.filter(row => row[0] === label));
        if (selected.some(rows => rows.length !== 1)) return null;
        const values = selected.map(rows => {
          const cell = String(rows[0][1]).match(new RegExp(`^\\s*(${numberPattern})\\s*公分\\s*$`));
          return cell?.[1];
        });
        return values.some(v => v === undefined) ? null : decimalSum(values, [1, 1, -1]);
      }
    }

    match = prompt.match(new RegExp(`把長\\s*(${numberPattern})\\s*公尺和\\s*(${numberPattern})\\s*公尺的兩段.+?接起來，不重疊。用掉\\s*(${numberPattern})\\s*公尺後，還剩幾公尺`));
    if (match) return decimalSum(match.slice(1), [1, 1, -1]);

    match = prompt.match(new RegExp(`在飲料桶裡裝了\\s*(${numberPattern})\\s*公升.+?，倒出\\s*(${numberPattern})\\s*公升給大家喝。另一個桶子裡有.+?飲料桶裡還剩幾公升`));
    if (match) return decimalSum(match.slice(1), [1, -1]);

    match = prompt.match(new RegExp(`先剪掉\\s*(${numberPattern})\\s*公尺，又剪掉\\s*(${numberPattern})\\s*公尺，還剩\\s*(${numberPattern})\\s*公尺。原來長幾公尺`));
    if (match) return decimalSum(match.slice(1), [1, 1, 1]);

    return null;
  }

  if (!block || !Array.isArray(block.items)) return [];
  return block.items.map(item => {
    try {
      return solveItem(item, block);
    } catch {
      return null;
    }
  });
}
