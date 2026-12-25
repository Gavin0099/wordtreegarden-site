export function solve(block) {
  const normalize = value => String(value ?? "")
    .replace(/(\d),(?=\d{3}(?:\D|$))/g, "$1")
    .replace(/＋/g, "+")
    .replace(/－/g, "-")
    .replace(/＝/g, "=");

  const massPattern = /(\d+)\s*公斤(?:\s*(\d+)\s*公克)?|(\d+)\s*公克/g;

  function masses(text) {
    return Array.from(normalize(text).matchAll(massPattern), m => ({
      value: m[1] !== undefined
        ? Number(m[1]) * 1000 + Number(m[2] || 0)
        : Number(m[3]),
      index: m.index
    }));
  }

  function tableData(figure) {
    if (figure?.type !== "table" || !Array.isArray(figure.rows)) return null;
    const map = new Map();
    for (const row of figure.rows) {
      if (!Array.isArray(row) || row.length < 2) return null;
      const name = String(row[0]).trim();
      const text = normalize(row[1]).trim();
      const found = masses(text);
      if (!name || found.length !== 1 || map.has(name)) return null;
      map.set(name, found[0].value);
    }
    return map;
  }

  function choice(response, indexes) {
    if (!response.multi && indexes.length !== 1) return null;
    return { kind: "choice", indexes };
  }

  function vertical(response) {
    const op = normalize(response.op);
    const aText = String(response.a ?? "");
    const bText = String(response.b ?? "");
    if (!/^-?\d+(?:\.\d+)?$/.test(aText) ||
        !/^-?\d+(?:\.\d+)?$/.test(bText)) return null;

    const parse = text => {
      const negative = text.startsWith("-");
      const [whole, fraction = ""] = (negative ? text.slice(1) : text).split(".");
      const n = BigInt(whole + fraction);
      return { n: negative ? -n : n, scale: fraction.length };
    };
    const a = parse(aText);
    const b = parse(bText);
    const decimal = aText.includes(".") || bText.includes(".");

    if (op === "÷" || op === "/") {
      if (decimal || b.n <= 0n || a.n < 0n) return null;
      const q = a.n / b.n;
      const r = a.n % b.n;
      if (q > BigInt(Number.MAX_SAFE_INTEGER) || r > BigInt(Number.MAX_SAFE_INTEGER)) return null;
      return { kind: "numbers", values: [Number(q), Number(r)] };
    }

    let result;
    let scale;
    if (op === "+" || op === "-") {
      scale = Math.max(a.scale, b.scale);
      const x = a.n * 10n ** BigInt(scale - a.scale);
      const y = b.n * 10n ** BigInt(scale - b.scale);
      result = op === "+" ? x + y : x - y;
    } else if (op === "×" || op === "*") {
      result = a.n * b.n;
      scale = a.scale + b.scale;
    } else {
      return null;
    }

    if (!decimal) {
      const value = Number(result);
      return Number.isSafeInteger(value) ? { kind: "number", value } : null;
    }

    const negative = result < 0n;
    let digits = (negative ? -result : result).toString().padStart(scale + 1, "0");
    if (scale) {
      digits = digits.slice(0, -scale) + "." + digits.slice(-scale);
      digits = digits.replace(/0+$/, "").replace(/\.$/, "");
    }
    return { kind: "decimal", value: (negative ? "-" : "") + digits };
  }

  function answer(item) {
    const response = item?.response;
    if (!response) return null;
    if (response.type === "vertical") return vertical(response);

    const prompt = normalize(item.prompt);
    const figure = item.figure ?? block.figure;
    const table = tableData(figure);

    if (response.type === "choice" && Array.isArray(response.options)) {
      const statement = prompt.match(/說[：:]\s*[「『"]\s*(\d+)\s*公斤\s*(\d+)\s*公克\s*是\s*(\d+)\s*公克[。.!！]?\s*[」』"]/);
      if (statement && /說得對嗎|說的對嗎/.test(prompt)) {
        const correct = Number(statement[1]) * 1000 + Number(statement[2]) === Number(statement[3]);
        const target = correct ? "對" : "不對";
        return choice(response, response.options.flatMap((option, i) =>
          String(option).trim() === target ? [i] : []));
      }

      const bounds = prompt.match(/超過\s*(\d+)\s*公克\s*[，,]?\s*卻不到\s*(\d+)\s*公克/);
      if (table && bounds) {
        const low = Number(bounds[1]);
        const high = Number(bounds[2]);
        if (response.options.some(option => !table.has(String(option).trim()))) return null;
        return choice(response, response.options.flatMap((option, i) => {
          const value = table.get(String(option).trim());
          return value > low && value < high ? [i] : [];
        }));
      }

      const capacity = prompt.match(/把\s*(\d+)\s*公克的[^。]*全部裝進同一個袋子/);
      if (table && capacity && /袋子裝得下/.test(prompt)) {
        if (response.options.some(option => !table.has(String(option).trim()))) return null;
        const weight = Number(capacity[1]);
        return choice(response, response.options.flatMap((option, i) =>
          table.get(String(option).trim()) >= weight ? [i] : []));
      }
      return null;
    }

    if (table && response.type === "number") {
      const comparison = prompt.match(/(?:^|[。！？])\s*([^。！？]+?)和([^。！？]+?)合起來\s*[，,]\s*比([^。！？]+?)重幾公克/);
      if (comparison) {
        const names = comparison.slice(1).map(name => name.trim());
        if (names.every(name => table.has(name))) {
          const value = table.get(names[0]) + table.get(names[1]) - table.get(names[2]);
          return Number.isSafeInteger(value) && value >= 0
            ? { kind: "number", value }
            : null;
        }
      }
    }

    let total = null;
    const arithmetic = prompt.match(/^\s*(\d+)\s*公斤\s*(\d+)\s*公克\s*([+-])\s*(\d+)\s*公斤\s*(\d+)\s*公克\s*=/);
    if (arithmetic) {
      const left = Number(arithmetic[1]) * 1000 + Number(arithmetic[2]);
      const right = Number(arithmetic[4]) * 1000 + Number(arithmetic[5]);
      total = arithmetic[3] === "+" ? left + right : left - right;
    } else if (/^\s*\d+\s*公斤\s*\d+\s*公克是幾公克/.test(prompt)) {
      total = masses(prompt)[0]?.value;
    } else if (/^\s*\d+\s*公克是幾公斤幾公克/.test(prompt)) {
      total = masses(prompt)[0]?.value;
    } else if (/兩種食材一共重幾公克/.test(prompt)) {
      const found = masses(prompt);
      if (found.length === 2) total = found[0].value + found[1].value;
    } else if (/原有[^，,。]+[，,]\s*用掉[^。]+[。]\s*還剩下幾公克/.test(prompt)) {
      const found = masses(prompt);
      if (found.length === 2) total = found[0].value - found[1].value;
    } else if (/上午用掉[^，,]+[，,]\s*下午用掉[^，,]+[，,]\s*還剩[^。]+[。]\s*原來有幾公克/.test(prompt)) {
      const found = masses(prompt);
      if (found.length === 3) total = found.reduce((sum, entry) => sum + entry.value, 0);
    }

    if (!Number.isSafeInteger(total) || total < 0) return null;
    if (response.type === "number" && response.unit === "公克") {
      return { kind: "number", value: total };
    }
    if (response.type === "numbers" && Array.isArray(response.units) &&
        response.units.length === 2 &&
        response.units.includes("公斤") && response.units.includes("公克")) {
      return {
        kind: "numbers",
        values: response.units.map(unit => unit === "公斤" ? Math.floor(total / 1000) : total % 1000)
      };
    }
    return null;
  }

  if (!Array.isArray(block?.items)) return [];
  return block.items.map(item => {
    try {
      return answer(item);
    } catch {
      return null;
    }
  });
}
