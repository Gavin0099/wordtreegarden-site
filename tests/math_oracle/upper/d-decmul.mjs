const NUM = String.raw`(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?`;

function parseDecimal(value) {
  const s = String(value).trim().replace(/,/g, "");
  if (!/^-?\d+(?:\.\d+)?$/.test(s)) return null;
  const negative = s.startsWith("-");
  const parts = (negative ? s.slice(1) : s).split(".");
  return {
    n: BigInt((negative ? "-" : "") + parts.join("")),
    scale: (parts[1] || "").length
  };
}

function align(a, b) {
  const scale = Math.max(a.scale, b.scale);
  return [
    a.n * 10n ** BigInt(scale - a.scale),
    b.n * 10n ** BigInt(scale - b.scale),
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

function multiply(a, b) {
  return { n: a.n * b.n, scale: a.scale + b.scale };
}

function compare(a, b) {
  const [x, y] = align(a, b);
  return x < y ? -1 : x > y ? 1 : 0;
}

function formatDecimal(a) {
  let n = a.n;
  const negative = n < 0n;
  if (negative) n = -n;
  let s = n.toString().padStart(a.scale + 1, "0");
  if (a.scale) {
    s = s.slice(0, -a.scale) + "." + s.slice(-a.scale);
    s = s.replace(/0+$/, "").replace(/\.$/, "");
  }
  return (negative && n !== 0n ? "-" : "") + s;
}

function integerValue(a) {
  const divisor = 10n ** BigInt(a.scale);
  if (a.n % divisor !== 0n) return null;
  const value = Number(a.n / divisor);
  return Number.isSafeInteger(value) ? value : null;
}

function calculate(a, op, b) {
  if (op === "+" || op === "＋") return add(a, b);
  if (op === "-" || op === "－") return subtract(a, b);
  if (op === "×" || op === "*") return multiply(a, b);
  return null;
}

function division(a, b) {
  const [x, y] = align(a, b);
  if (y === 0n || x < 0n || y < 0n || a.scale !== 0 || b.scale !== 0) {
    return null;
  }
  const q = Number(x / y);
  const r = Number(x % y);
  return Number.isSafeInteger(q) && Number.isSafeInteger(r) ? [q, r] : null;
}

function expression(text) {
  const re = new RegExp(
    `(${NUM})\\s*([+＋\\-－×*])\\s*(${NUM})\\s*[=＝]`,
    "g"
  );
  const matches = [...text.matchAll(re)];
  if (matches.length !== 1) return null;
  const m = matches[0];
  const a = parseDecimal(m[1]);
  const b = parseDecimal(m[3]);
  return a && b ? calculate(a, m[2], b) : null;
}

function decimalAnswer(value) {
  return value ? { kind: "decimal", value: formatDecimal(value) } : null;
}

function solveItem(block, item) {
  const response = item?.response;
  if (!response || typeof item.prompt !== "string") return null;
  const p = item.prompt;
  const figure = item.figure ?? block.figure;
  let m;

  if (response.type === "vertical") {
    const a = parseDecimal(response.a);
    const b = parseDecimal(response.b);
    if (!a || !b) return null;
    if (response.op === "÷") {
      const values = division(a, b);
      return values ? { kind: "numbers", values } : null;
    }
    const result = calculate(a, response.op, b);
    if (!result) return null;
    if (
      (typeof response.a === "string" && response.a.includes(".")) ||
      (typeof response.b === "string" && response.b.includes("."))
    ) {
      return decimalAnswer(result);
    }
    const value = integerValue(result);
    return value === null ? null : { kind: "number", value };
  }

  if (response.type === "choice" && Array.isArray(response.options)) {
    m = p.match(new RegExp(
      `(${NUM})\\s*([+＋\\-－×*])\\s*(${NUM})\\s*[=＝]\\s*(${NUM})`
    ));
    if (m && /說得對嗎/.test(p)) {
      const actual = calculate(parseDecimal(m[1]), m[2], parseDecimal(m[3]));
      const stated = parseDecimal(m[4]);
      if (!actual || !stated) return null;
      const target = compare(actual, stated) === 0 ? "對" : "不對";
      const indexes = response.options.flatMap((option, index) =>
        String(option).trim() === target ? [index] : []
      );
      return indexes.length === 1 ? { kind: "choice", indexes } : null;
    }

    m = p.match(new RegExp(
      `(${NUM})\\s*×\\s*□\\s*的積比\\s*(${NUM})\\s*大，也比\\s*(${NUM})\\s*小`
    ));
    if (m && /□\s*是整數/.test(p)) {
      const factor = parseDecimal(m[1]);
      const lower = parseDecimal(m[2]);
      const upper = parseDecimal(m[3]);
      const indexes = [];
      for (let i = 0; i < response.options.length; i++) {
        const option = parseDecimal(response.options[i]);
        if (!option || integerValue(option) === null) return null;
        const product = multiply(factor, option);
        if (compare(product, lower) > 0 && compare(product, upper) < 0) {
          indexes.push(i);
        }
      }
      if ((!response.multi && indexes.length !== 1) ||
          (response.multi && !indexes.length)) return null;
      return { kind: "choice", indexes };
    }
    return null;
  }

  if (response.type === "decimal") {
    const direct = expression(p);
    if (direct) return decimalAnswer(direct);

    m = p.match(new RegExp(
      `有\\s*(${NUM})\\s*([^，。]+)，剪下\\s*(\\d+)\\s*段，每段長\\s*(${NUM})\\s*([^，。]+)。還剩幾`
    ));
    if (m && m[2].trim().startsWith(m[5].trim())) {
      const remaining = subtract(
        parseDecimal(m[1]),
        multiply(parseDecimal(m[3]), parseDecimal(m[4]))
      );
      return remaining.n >= 0n ? decimalAnswer(remaining) : null;
    }

    m = p.match(new RegExp(
      `每次倒入\\s*(${NUM})\\s*[^，。]+，共倒了\\s*(\\d+)\\s*次`
    ));
    if (m && /一共倒入/.test(p)) {
      return decimalAnswer(multiply(parseDecimal(m[1]), parseDecimal(m[2])));
    }

    if (figure?.type === "table" && Array.isArray(figure.rows)) {
      m = p.match(new RegExp(
        `每段超過\\s*(${NUM})\\s*([^，。]+)，而且在符合條件的材料中最短[^。]*。剪下\\s*(\\d+)\\s*段`
      ));
      if (m && Array.isArray(figure.head)) {
        const col = figure.head.findIndex(h => /每段長度/.test(String(h)));
        if (col < 0) return null;
        const threshold = parseDecimal(m[1]);
        const candidates = [];
        for (const row of figure.rows) {
          const cell = String(row[col] ?? "").trim();
          const match = cell.match(new RegExp(`^(${NUM})\\s*(.+)$`));
          if (!match || match[2].trim() !== m[2].trim()) return null;
          const value = parseDecimal(match[1]);
          if (compare(value, threshold) > 0) candidates.push(value);
        }
        if (!candidates.length) return null;
        candidates.sort(compare);
        return decimalAnswer(multiply(candidates[0], parseDecimal(m[3])));
      }

      m = p.match(new RegExp(
        `([^。]+)和([^。]+)各有\\s*(\\d+)\\s*袋，合起來重幾([^？?]+)`
      ));
      if (m && Array.isArray(figure.head)) {
        const col = figure.head.findIndex(h => /每袋重量/.test(String(h)));
        if (col < 0) return null;
        const names = [
          m[1].split(/[。！!？?]/).pop().trim(),
          m[2].trim()
        ];
        const values = [];
        for (const name of names) {
          const rows = figure.rows.filter(row => String(row[0]).trim() === name);
          if (rows.length !== 1) return null;
          const match = String(rows[0][col] ?? "").trim()
            .match(new RegExp(`^(${NUM})\\s*(.+)$`));
          if (!match || match[2].trim() !== m[4].trim()) return null;
          values.push(parseDecimal(match[1]));
        }
        return decimalAnswer(multiply(add(values[0], values[1]), parseDecimal(m[3])));
      }
    }
    return null;
  }

  if (response.type === "number") {
    m = p.match(new RegExp(
      `每段[^。]+長\\s*(${NUM})\\s*[^。]+。[^。]*共用掉\\s*(${NUM})\\s*[^；;]+[；;]後來又剪了\\s*(\\d+)\\s*段`
    ));
    if (m && /一共剪了幾段/.test(p)) {
      const unit = parseDecimal(m[1]);
      const used = parseDecimal(m[2]);
      const [x, y] = align(used, unit);
      if (y === 0n || x % y !== 0n) return null;
      const value = Number(x / y + BigInt(m[3]));
      return Number.isSafeInteger(value) ? { kind: "number", value } : null;
    }
    const result = expression(p);
    if (!result) return null;
    const value = integerValue(result);
    return value === null ? null : { kind: "number", value };
  }

  return null;
}

export function solve(block) {
  if (!block || !Array.isArray(block.items)) return [];
  return block.items.map(item => {
    try {
      return solveItem(block, item);
    } catch {
      return null;
    }
  });
}
