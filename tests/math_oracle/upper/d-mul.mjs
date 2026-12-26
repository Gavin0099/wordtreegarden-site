const DIGITS = "0123456789";

function decimalParts(value) {
  const s = String(value).trim().replace(/,/g, "");
  const m = /^([+-]?)(\d+)(?:\.(\d+))?$/.exec(s);
  if (!m) return null;
  const fraction = m[3] || "";
  return {
    value: BigInt((m[1] === "-" ? "-" : "") + m[2] + fraction),
    scale: fraction.length
  };
}

function power10(n) {
  return 10n ** BigInt(n);
}

function calculate(a, op, b) {
  const x = decimalParts(a);
  const y = decimalParts(b);
  if (!x || !y) return null;
  op = String(op).replace("＋", "+").replace("－", "-").replace("＊", "×");
  if (op === "×" || op === "*") {
    return { value: x.value * y.value, scale: x.scale + y.scale };
  }
  if (op === "+" || op === "-") {
    const scale = Math.max(x.scale, y.scale);
    const left = x.value * power10(scale - x.scale);
    const right = y.value * power10(scale - y.scale);
    return { value: op === "+" ? left + right : left - right, scale };
  }
  if (op === "÷" || op === "/") {
    if (x.scale || y.scale || y.value === 0n || x.value < 0n || y.value < 0n) return null;
    return { quotient: x.value / y.value, remainder: x.value % y.value };
  }
  return null;
}

function decimalText(result) {
  let n = result.value;
  const negative = n < 0n;
  if (negative) n = -n;
  let s = n.toString().padStart(result.scale + 1, "0");
  if (result.scale) {
    s = s.slice(0, -result.scale) + "." + s.slice(-result.scale);
    s = s.replace(/0+$/, "").replace(/\.$/, "");
  }
  return (negative && n !== 0n ? "-" : "") + s;
}

function safeNumber(n) {
  const v = Number(n);
  return Number.isSafeInteger(v) ? v : null;
}

function numberAnswer(n) {
  const value = safeNumber(n);
  return value === null ? null : { kind: "number", value };
}

function arithmeticAnswer(a, op, b, decimal) {
  const r = calculate(a, op, b);
  if (!r) return null;
  if ("quotient" in r) {
    const q = safeNumber(r.quotient);
    const rem = safeNumber(r.remainder);
    return q === null || rem === null ? null : { kind: "numbers", values: [q, rem] };
  }
  if (decimal) return { kind: "decimal", value: decimalText(r) };
  if (r.scale && r.value % power10(r.scale) !== 0n) return null;
  return numberAnswer(r.value / power10(r.scale));
}

function expressionValue(text) {
  const s = text.replace(/,/g, "").replace(/＋/g, "+").replace(/－/g, "-").replace(/＊/g, "×").trim();
  const tokens = s.match(/\d+(?:\.\d+)?|[+×*()-]/g);
  if (!tokens || tokens.join("") !== s.replace(/\s/g, "")) return null;
  let pos = 0;
  function atom() {
    if (tokens[pos] === "(") {
      pos++;
      const v = sum();
      if (tokens[pos++] !== ")") throw new Error();
      return v;
    }
    const token = tokens[pos++];
    if (!token || !DIGITS.includes(token[0]) || token.includes(".")) throw new Error();
    return BigInt(token);
  }
  function product() {
    let v = atom();
    while (tokens[pos] === "×" || tokens[pos] === "*") {
      pos++;
      v *= atom();
    }
    return v;
  }
  function sum() {
    let v = product();
    while (tokens[pos] === "+" || tokens[pos] === "-") {
      const op = tokens[pos++];
      const next = product();
      v = op === "+" ? v + next : v - next;
    }
    return v;
  }
  try {
    const v = sum();
    return pos === tokens.length ? v : null;
  } catch {
    return null;
  }
}

function solveItem(block, item) {
  const response = item.response || {};
  const prompt = String(item.prompt || "");
  const text = [block.context, prompt].filter(Boolean).join(" ");
  const figure = item.figure || block.figure;

  if (response.type === "vertical") {
    return arithmeticAnswer(
      response.a,
      response.op,
      response.b,
      String(response.a).includes(".") || String(response.b).includes(".")
    );
  }

  if (response.type === "number" || response.type === "decimal") {
    const expr = prompt.match(/(-?[\d,]+(?:\.\d+)?)\s*([+＋\-－×*÷])\s*(-?[\d,]+(?:\.\d+)?)\s*[=＝]/);
    if (expr) return arithmeticAnswer(expr[1], expr[2], expr[3], response.type === "decimal");

    let m = text.match(/有\s*([\d,]+)\s*盒[，,]\s*每盒有?\s*([\d,]+)/);
    if (m && /空盒/.test(text) && /共有幾/.test(prompt)) {
      return numberAnswer(BigInt(m[1].replace(/,/g, "")) * BigInt(m[2].replace(/,/g, "")));
    }

    m = text.match(/有\s*([\d,]+)\s*排[^。]*每排\s*([\d,]+)[^。]*。其中\s*([\d,]+)[^。]*損壞/);
    if (m && /可以使用/.test(prompt)) {
      return numberAnswer(BigInt(m[1].replace(/,/g, "")) * BigInt(m[2].replace(/,/g, "")) - BigInt(m[3].replace(/,/g, "")));
    }

    m = prompt.match(/有\s*(\d+)\s*盒[^，]*，每盒\s*(\d+)[^。]*散裝的。[^。]*共有\s*(\d+)[^。]*。散裝的有幾/);
    if (m) return numberAnswer(BigInt(m[3]) - BigInt(m[1]) * BigInt(m[2]));

    m = text.match(/每盒\s*([\d,]+)[^，,。]*[，,]\s*另有\s*([\d,]+)[^。]*散裝[^。]*。[^。]*共有\s*([\d,]+)/);
    if (m && /幾盒/.test(prompt)) {
      const each = BigInt(m[1].replace(/,/g, ""));
      const loose = BigInt(m[2].replace(/,/g, ""));
      const total = BigInt(m[3].replace(/,/g, ""));
      if (each > 0n && total >= loose && (total - loose) % each === 0n) {
        return numberAnswer((total - loose) / each);
      }
    }

    if (figure?.type === "table" && Array.isArray(figure.rows)) {
      if (/每盒數量最多/.test(text)) {
        const count = text.match(/共\s*([\d,]+)\s*盒/);
        const values = figure.rows.map(row => {
          const match = String(row?.[1] ?? "").match(/^\s*([\d,]+)\s*\D*$/);
          return match ? BigInt(match[1].replace(/,/g, "")) : null;
        });
        if (count && values.length && values.every(v => v !== null)) {
          const max = values.reduce((a, b) => a > b ? a : b);
          return numberAnswer(max * BigInt(count[1].replace(/,/g, "")));
        }
      }
      const each = text.match(/每箱有\s*([\d,]+)/);
      if (each && /合起來/.test(prompt)) {
        const matches = figure.rows.filter(row => {
          const label = String(row?.[0] ?? "");
          return label && prompt.includes(label);
        });
        if (matches.length === 2) {
          const values = matches.map(row => String(row[1]).match(/^\s*([\d,]+)/));
          if (values.every(Boolean)) {
            return numberAnswer(
              (BigInt(values[0][1].replace(/,/g, "")) + BigInt(values[1][1].replace(/,/g, ""))) *
              BigInt(each[1].replace(/,/g, ""))
            );
          }
        }
      }
    }
    return null;
  }

  if (response.type === "choice" && Array.isArray(response.options)) {
    const quote = prompt.match(/[「“]([^」”]+)[」”]/);
    if (quote && /說得對嗎/.test(prompt)) {
      const claim = quote[1];
      const split = claim.match(/算\s*(\d+)\s*×\s*(\d+)\s*時，可以先算\s*(\d+)\s*×\s*(\d+)\s*和\s*(\d+)\s*×\s*(\d+)，再把兩個結果加起來/);
      if (split) {
        const [a, b, c, d, e, g] = split.slice(1).map(Number), stated = claim.match(/答案是\s*(\d+)/);
        const ok = a * b === c * d + e * g && (!stated || Number(stated[1]) === a * b), index = response.options.indexOf(ok ? '對' : '不對'); return index < 0 ? null : {kind: 'choice', indexes: [index]};
      }
      const parts = claim.split(/可以算成|等於|＝|=/);
      if (parts.length >= 2) {
        const leftMatch = parts[0].match(/[\d,]+\s*[×*＋+\-－]\s*[\d,]+/);
        const rightMatch = parts[1].match(/^[\s\d,×*＋+\-－()]+/);
        if (leftMatch && rightMatch) {
          const left = expressionValue(leftMatch[0]);
          const right = expressionValue(rightMatch[0]);
          const stated = claim.match(/答案是\s*([\d,]+)/);
          if (left !== null && right !== null) {
            const correct = left === right && (!stated || left === BigInt(stated[1].replace(/,/g, "")));
            const index = response.options.findIndex(option => String(option).trim() === (correct ? "對" : "不對"));
            if (index >= 0) return { kind: "choice", indexes: [index] };
          }
        }
      }
    }

    if (/哪個方案/.test(prompt) && /比較多/.test(prompt)) {
      const plans = [...prompt.matchAll(/([^：:\s。]+方案)\s*[：:]\s*每排\s*([\d,]+)\s*([^\d\s，,。]+)[，,]\s*共\s*([\d,]+)\s*排/g)];
      if (plans.length === 2) {
        const values = plans.map(m => BigInt(m[2].replace(/,/g, "")) * BigInt(m[4].replace(/,/g, "")));
        if (values[0] !== values[1]) {
          const winner = plans[values[0] > values[1] ? 0 : 1][1];
          const index = response.options.findIndex(option => String(option).trim() === winner);
          if (index >= 0) return { kind: "choice", indexes: [index] };
        }
      }
    }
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
