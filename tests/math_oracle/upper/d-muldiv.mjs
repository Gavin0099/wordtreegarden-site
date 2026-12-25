const intText = "([0-9][0-9,]*)";

function integer(s) {
  const text = String(s).replace(/,/g, "");
  if (!/^\d+$/.test(text)) return null;
  const n = Number(text);
  return Number.isSafeInteger(n) ? n : null;
}

function number(value) {
  return Number.isSafeInteger(value) ? { kind: "number", value } : null;
}

function numbers(values) {
  return values.every(Number.isSafeInteger) ? { kind: "numbers", values } : null;
}

function division(a, b) {
  if (!Number.isSafeInteger(a) || !Number.isSafeInteger(b) || b <= 0) return null;
  const q = Math.floor(a / b);
  return numbers([q, a - q * b]);
}

function decimalParts(value) {
  const s = String(value).replace(/,/g, "");
  const m = /^(-?)(\d+)(?:\.(\d+))?$/.exec(s);
  if (!m) return null;
  const scale = (m[3] || "").length;
  return { value: BigInt((m[1] || "") + m[2] + (m[3] || "")), scale };
}

function decimalText(n, scale) {
  const negative = n < 0n;
  let s = (negative ? -n : n).toString().padStart(scale + 1, "0");
  if (scale) {
    s = s.slice(0, -scale) + "." + s.slice(-scale);
    s = s.replace(/0+$/, "").replace(/\.$/, "");
  }
  return (negative && n !== 0n ? "-" : "") + s;
}

function vertical(response) {
  const a = decimalParts(response.a);
  const b = decimalParts(response.b);
  if (!a || !b) return null;
  const op = String(response.op).replace("＋", "+").replace("－", "-");
  if (op === "÷" || op === "/") {
    if (a.scale || b.scale || a.value < 0n || b.value <= 0n) return null;
    const q = a.value / b.value;
    const r = a.value % b.value;
    return numbers([Number(q), Number(r)]);
  }
  let value, scale;
  if (op === "×" || op === "*") {
    value = a.value * b.value;
    scale = a.scale + b.scale;
  } else if (op === "+" || op === "-") {
    scale = Math.max(a.scale, b.scale);
    const x = a.value * 10n ** BigInt(scale - a.scale);
    const y = b.value * 10n ** BigInt(scale - b.scale);
    value = op === "+" ? x + y : x - y;
  } else return null;

  if (String(response.a).includes(".") || String(response.b).includes(".")) {
    return { kind: "decimal", value: decimalText(value, scale) };
  }
  return number(Number(value));
}

function choice(response, answer) {
  const indexes = response.options
    .map((option, index) => option === answer ? index : -1)
    .filter(index => index >= 0);
  return indexes.length === 1 ? { kind: "choice", indexes } : null;
}

function solveItem(block, item) {
  const response = item.response || {};
  const prompt = String(item.prompt || "");
  const context = String(block.context || "");
  const text = context ? context + "\n" + prompt : prompt;
  const figure = item.figure || block.figure;
  let m;

  if (response.type === "vertical") return vertical(response);

  if (response.type === "choice") {
    m = text.match(/([\d,]+)\s*([＋+－\-×*÷])\s*([\d,]+)\s*[＝=]\s*([\d,]+)/);
    if (m && response.options?.includes("對") && response.options?.includes("不對")) {
      const a = integer(m[1]), b = integer(m[3]), stated = integer(m[4]);
      if (a === null || b === null || stated === null) return null;
      let actual;
      switch (m[2]) {
        case "＋": case "+": actual = a + b; break;
        case "－": case "-": actual = a - b; break;
        case "×": case "*": actual = a * b; break;
        case "÷": actual = b && a % b === 0 ? a / b : null; break;
      }
      if (!Number.isSafeInteger(actual)) return null;
      return choice(response, actual === stated ? "對" : "不對");
    }

    m = text.match(/甲方案用\s*([\d,]+)\s*輛車，每輛載\s*([\d,]+)\s*個；\s*乙方案用\s*([\d,]+)\s*輛車，每輛載\s*([\d,]+)\s*個/);
    if (m && /較多/.test(text)) {
      const v = m.slice(1).map(integer);
      if (v.some(x => x === null)) return null;
      const a = v[0] * v[1], b = v[2] * v[3];
      if (!Number.isSafeInteger(a) || !Number.isSafeInteger(b) || a === b) return null;
      return choice(response, a > b ? "甲方案" : "乙方案");
    }
    return null;
  }

  if (response.type === "numbers") {
    m = text.match(/([\d,]+)\s*÷\s*([\d,]+).*商和餘數/);
    if (m && (!response.labels || (
      response.labels[0] === "商" && response.labels[1] === "餘數"
    ))) return division(integer(m[1]), integer(m[2]));
    return null;
  }

  if (response.type !== "number") return null;

  m = text.match(/([\d,]+)\s*×\s*([\d,]+)\s*[＝=]\s*[（(]/);
  if (m) {
    const a = integer(m[1]), b = integer(m[2]);
    return a === null || b === null ? null : number(a * b);
  }

  if (figure?.type === "table" && Array.isArray(figure.rows)) {
    m = text.match(/每箱都有\s*([\d,]+)\s*\S+?。(.+?)和(.+?)圖案的.+?合起來/);
    if (m) {
      const per = integer(m[1]);
      const first = figure.rows.filter(row => String(row[0]) === m[2]);
      const second = figure.rows.filter(row => String(row[0]) === m[3]);
      if (per === null || first.length !== 1 || second.length !== 1 || m[2] === m[3]) return null;
      const x = String(first[0][1]).match(/^\s*([\d,]+)/);
      const y = String(second[0][1]).match(/^\s*([\d,]+)/);
      if (!x || !y) return null;
      const a = integer(x[1]), b = integer(y[1]);
      return a === null || b === null ? null : number((a + b) * per);
    }

    m = text.match(/每箱都裝\s*([\d,]+)\s*\S+?。(.+?)(上午|下午)採收/);
    if (m && Array.isArray(figure.head)) {
      const per = integer(m[1]);
      const rows = figure.rows.filter(row => String(row[0]) === m[2]);
      const cols = figure.head.map((h, i) => String(h).includes(m[3]) ? i : -1).filter(i => i >= 0);
      if (per === null || rows.length !== 1 || cols.length !== 1) return null;
      const count = integer(rows[0][cols[0]]);
      return count === null ? null : number(count * per);
    }
  }

  m = text.match(/收到\s*([\d,]+)\s*箱.+?，每箱有\s*([\d,]+)\s*.+?一共有幾/);
  if (m) {
    const a = integer(m[1]), b = integer(m[2]);
    return a === null || b === null ? null : number(a * b);
  }

  m = text.match(/把\s*([\d,]+)\s*.+?裝進箱子，每箱最多裝\s*([\d,]+)\s*.+?至少需要幾箱才能全部裝完/);
  if (m) {
    const a = integer(m[1]), b = integer(m[2]);
    return a === null || b === null || b === 0 ? null : number(Math.ceil(a / b));
  }

  m = text.match(/有\s*([\d,]+)\s*位參加者和\s*[\d,]+\s*位工作人員。每位參加者可領\s*([\d,]+)\s*.+?工作人員不領/);
  if (m) {
    const a = integer(m[1]), b = integer(m[2]);
    return a === null || b === null ? null : number(a * b);
  }

  m = text.match(/每箱裝\s*([\d,]+)\s*.+?，裝滿\s*([\d,]+)\s*箱後還剩\s*([\d,]+)\s*.+?原來有幾/);
  if (m) {
    const v = m.slice(1).map(integer);
    return v.some(x => x === null) ? null : number(v[0] * v[1] + v[2]);
  }

  return null;
}

export function solve(block) {
  if (!block || !Array.isArray(block.items)) return [];
  return block.items.map(item => {
    try {
      return solveItem(block, item || {});
    } catch {
      return null;
    }
  });
}
