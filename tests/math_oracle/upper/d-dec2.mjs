const decimalPattern = /^[+-]?\d+(?:\.\d+)?$/;

function parseDecimal(value) {
  const s = String(value).replace(/,/g, "").trim();
  if (!decimalPattern.test(s)) return null;
  const negative = s.startsWith("-");
  const unsigned = s.replace(/^[+-]/, "");
  const [whole, fraction = ""] = unsigned.split(".");
  return {
    n: BigInt(whole + fraction) * (negative ? -1n : 1n),
    scale: fraction.length
  };
}

function power10(n) {
  return 10n ** BigInt(n);
}

function align(a, b) {
  const scale = Math.max(a.scale, b.scale);
  return [
    a.n * power10(scale - a.scale),
    b.n * power10(scale - b.scale),
    scale
  ];
}

function add(a, b) {
  const [x, y, scale] = align(a, b);
  return { n: x + y, scale };
}

function subtract(a, b) {
  const [x, y, scale] = align(a, b);
  return { n: x - y, scale };
}

function compare(a, b) {
  const [x, y] = align(a, b);
  return x < y ? -1 : x > y ? 1 : 0;
}

function formatDecimal(a) {
  const negative = a.n < 0n;
  let digits = (negative ? -a.n : a.n).toString().padStart(a.scale + 1, "0");
  if (a.scale) {
    digits = digits.slice(0, -a.scale) + "." + digits.slice(-a.scale);
    digits = digits.replace(/0+$/, "").replace(/\.$/, "");
  }
  return (negative && a.n !== 0n ? "-" : "") + digits;
}

function integerValue(n) {
  const value = Number(n);
  return Number.isSafeInteger(value) ? value : null;
}

function decimalAnswer(a) {
  return { kind: "decimal", value: formatDecimal(a) };
}

function numberAnswer(n) {
  const value = integerValue(n);
  return value === null ? null : { kind: "number", value };
}

function selected(indexes, response) {
  if (!indexes.length || (!response.multi && indexes.length !== 1)) return null;
  return { kind: "choice", indexes };
}

function solveItem(item, block) {
  const response = item.response || {};
  const prompt = String(item.prompt || "");
  const text = [block.context, prompt].filter(x => typeof x === "string").join(" ");
  const figure = item.figure || block.figure;
  const num = "[+-]?\\d[\\d,]*(?:\\.\\d+)?";
  let m;

  if (response.type === "vertical") {
    const a = parseDecimal(response.a);
    const b = parseDecimal(response.b);
    if (!a || !b) return null;
    const op = String(response.op).replace("＋", "+").replace("－", "-");
    if (op === "÷" || op === "/") {
      if (a.scale || b.scale || b.n === 0n || a.n < 0n || b.n < 0n) return null;
      const q = integerValue(a.n / b.n);
      const r = integerValue(a.n % b.n);
      return q === null || r === null ? null : { kind: "numbers", values: [q, r] };
    }
    let result;
    if (op === "+") result = add(a, b);
    else if (op === "-") result = subtract(a, b);
    else if (op === "×" || op === "*") {
      result = { n: a.n * b.n, scale: a.scale + b.scale };
    } else return null;
    if (String(response.a).includes(".") || String(response.b).includes(".")) {
      return decimalAnswer(result);
    }
    return numberAnswer(result.n);
  }

  if (response.type === "decimal") {
    m = text.match(new RegExp(`(${num})\\s*的百分位數字表示多少`));
    if (m) {
      const a = parseDecimal(m[1]);
      const digits = formatDecimal(a).replace(/^-/, "").split(".")[1] || "";
      return decimalAnswer({ n: BigInt(digits.padEnd(2, "0")[1]), scale: 2 });
    }

    m = text.match(/(\d+)\s*個一\s*[、，,]\s*(\d+)\s*個\s*0\.1\s*和\s*(\d+)\s*個\s*0\.01/);
    if (m) {
      return decimalAnswer({
        n: BigInt(m[1]) * 100n + BigInt(m[2]) * 10n + BigInt(m[3]),
        scale: 2
      });
    }

    if (figure?.type === "numberline" && Array.isArray(figure.labels) && Array.isArray(figure.marks)) {
      const marks = figure.marks.filter(mark => mark.text && prompt.includes(String(mark.text)));
      const labels = figure.labels.filter(x => Number.isInteger(x.at) && parseDecimal(x.text));
      if (marks.length === 1 && labels.length >= 2 && Number.isInteger(marks[0].at)) {
        const [left, right] = labels;
        const a = parseDecimal(left.text);
        const b = parseDecimal(right.text);
        const [x, y, scale] = align(a, b);
        const distance = BigInt(right.at - left.at);
        if (distance === 0n) return null;
        let numerator = x * distance + (y - x) * BigInt(marks[0].at - left.at);
        let denominator = distance;
        if (denominator < 0n) {
          numerator = -numerator;
          denominator = -denominator;
        }
        let extra = 0;
        while (numerator % denominator !== 0n && extra < 20) {
          numerator *= 10n;
          extra++;
        }
        if (numerator % denominator !== 0n) return null;
        return decimalAnswer({ n: numerator / denominator, scale: scale + extra });
      }
    }

    if (figure?.type === "table" && Array.isArray(figure.rows)) {
      m = prompt.match(/([^。]+?)和(.+?)的緞帶合起來，比(.+?)的長幾/);
      if (m) {
        const names = m.slice(1).map(s => s.replace(/^.*。/, "").trim());
        const values = names.map(name => {
          const rows = figure.rows.filter(row => String(row[0]) === name);
          return rows.length === 1 ? parseDecimal(rows[0][1]) : null;
        });
        if (values.every(Boolean)) return decimalAnswer(subtract(add(values[0], values[1]), values[2]));
      }

      m = prompt.match(new RegExp(`超過\\s*(${num})\\s*[^，。]*[，,].*合起來`));
      if (m) {
        const threshold = parseDecimal(m[1]);
        const values = figure.rows.map(row => parseDecimal(row[1]));
        if (threshold && values.every(Boolean)) {
          return decimalAnswer(values.filter(v => compare(v, threshold) > 0)
            .reduce(add, { n: 0n, scale: 0 }));
        }
      }
    }

    const quantities = [...text.matchAll(new RegExp(`(${num})\\s*公(?:尺|升)`, "g"))]
      .map(match => parseDecimal(match[1]));
    if (/第一段長/.test(text) && /第二段長/.test(text) && /接起來共長/.test(text) && quantities.length === 2) {
      return decimalAnswer(add(quantities[0], quantities[1]));
    }
    if (/先倒出/.test(text) && /又倒出/.test(text) && /最後還有/.test(text) && quantities.length === 3) {
      return decimalAnswer(subtract(subtract(quantities[0], quantities[1]), quantities[2]));
    }
    if (/先剪掉/.test(text) && /又剪掉/.test(text) && /剩下/.test(text) && /原來長/.test(text) && quantities.length === 3) {
      return decimalAnswer(quantities.reduce(add, { n: 0n, scale: 0 }));
    }
    return null;
  }

  if (response.type === "number") {
    m = text.match(new RegExp(`(${num})\\s*裡面有幾個\\s*(${num})`));
    if (m) {
      const a = parseDecimal(m[1]);
      const b = parseDecimal(m[2]);
      const [x, y] = align(a, b);
      if (y !== 0n && x % y === 0n) return numberAnswer(x / y);
    }
    return null;
  }

  if (response.type === "choice" && Array.isArray(response.options)) {
    const options = response.options.map(x => String(x).trim());
    const values = options.map(parseDecimal);
    if (values.every(Boolean)) {
      m = prompt.match(new RegExp(`同時比\\s*(${num})\\s*大[，,]?\\s*又比\\s*(${num})\\s*小`));
      if (m) {
        const low = parseDecimal(m[1]);
        const high = parseDecimal(m[2]);
        return selected(values.flatMap((v, i) => compare(v, low) > 0 && compare(v, high) < 0 ? [i] : []), response);
      }
      m = prompt.match(new RegExp(`和\\s*(${num})\\s*一樣大`));
      if (m) {
        const target = parseDecimal(m[1]);
        return selected(values.flatMap((v, i) => compare(v, target) === 0 ? [i] : []), response);
      }
      if (/哪個數比較大/.test(prompt)) {
        const max = values.reduce((a, b) => compare(a, b) >= 0 ? a : b);
        return selected(values.flatMap((v, i) => compare(v, max) === 0 ? [i] : []), response);
      }
    }

    m = prompt.match(new RegExp(`(${num})\\s*([+＋\\-－×])\\s*(${num})\\s*[=＝]\\s*(${num})`));
    if (m && /說得對嗎|說的對嗎/.test(prompt)) {
      const a = parseDecimal(m[1]);
      const b = parseDecimal(m[3]);
      const expected = parseDecimal(m[4]);
      let actual;
      if (m[2] === "+" || m[2] === "＋") actual = add(a, b);
      else if (m[2] === "-" || m[2] === "－") actual = subtract(a, b);
      else actual = { n: a.n * b.n, scale: a.scale + b.scale };
      const correct = compare(actual, expected) === 0;
      return selected(options.flatMap((option, i) =>
        option === (correct ? "對" : "不對") ? [i] : []), response);
    }
  }

  return null;
}

export function solve(block) {
  if (!block || !Array.isArray(block.items)) return [];
  return block.items.map(item => {
    try {
      return solveItem(item || {}, block);
    } catch {
      return null;
    }
  });
}
