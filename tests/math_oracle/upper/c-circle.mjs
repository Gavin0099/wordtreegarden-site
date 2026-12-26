export function solve(block) {
  const integer = value => {
    const text = String(value).trim();
    if (!/^\d[\d,]*$/.test(text)) return null;
    const n = Number(text.replace(/,/g, ""));
    return Number.isSafeInteger(n) ? n : null;
  };

  const number = value =>
    Number.isSafeInteger(value) ? { kind: "number", value } : null;

  const choice = (response, indexes) => {
    const unique = [...new Set(indexes)].sort((a, b) => a - b);
    if (!unique.length || (!response.multi && unique.length !== 1)) return null;
    return { kind: "choice", indexes: unique };
  };

  const decimalParts = value => {
    const text = String(value).trim().replace(/,/g, "");
    const match = /^([+-]?)(\d+)(?:\.(\d+))?$/.exec(text);
    if (!match) return null;
    return {
      n: BigInt((match[1] || "") + match[2] + (match[3] || "")),
      scale: (match[3] || "").length
    };
  };

  const formatDecimal = (n, scale) => {
    const negative = n < 0n;
    let digits = (negative ? -n : n).toString().padStart(scale + 1, "0");
    if (scale) {
      digits = digits.slice(0, -scale) + "." + digits.slice(-scale);
      digits = digits.replace(/0+$/, "").replace(/\.$/, "");
    }
    return (negative && n !== 0n ? "-" : "") + digits;
  };

  function vertical(response) {
    const a = decimalParts(response.a);
    const b = decimalParts(response.b);
    if (!a || !b) return null;

    const op = String(response.op).replace("＋", "+").replace("－", "-");
    const decimalInput =
      String(response.a).includes(".") || String(response.b).includes(".");

    if (op === "÷" || op === "/") {
      if (a.scale || b.scale || a.n < 0n || b.n <= 0n) return null;
      const q = Number(a.n / b.n);
      const r = Number(a.n % b.n);
      return Number.isSafeInteger(q) && Number.isSafeInteger(r)
        ? { kind: "numbers", values: [q, r] }
        : null;
    }

    let result;
    let scale;
    if (op === "×" || op === "*") {
      result = a.n * b.n;
      scale = a.scale + b.scale;
    } else if (op === "+" || op === "-") {
      scale = Math.max(a.scale, b.scale);
      const x = a.n * 10n ** BigInt(scale - a.scale);
      const y = b.n * 10n ** BigInt(scale - b.scale);
      result = op === "+" ? x + y : x - y;
    } else {
      return null;
    }

    if (decimalInput) {
      return { kind: "decimal", value: formatDecimal(result, scale) };
    }
    return number(Number(result));
  }

  function solveItem(item) {
    if (!item || !item.response) return null;
    const response = item.response;
    const p = String(item.prompt || "");
    const figure = item.figure || block.figure;
    let m;

    if (response.type === "vertical") return vertical(response);

    if (response.type === "draw") {
      m = /用圓規畫一個半徑\s*([\d,]+)\s*(公分|毫米|公尺)的圓/.exec(p);
      const radius = m && integer(m[1]);
      return radius !== null && radius > 0 && /標出圓心/.test(p)
        ? { kind: "draw", valid: true }
        : null;
    }

    if (response.type === "number") {
      m = /距離增加\s*([\d,]+)\s*公分後，畫出的圓直徑是\s*([\d,]+)\s*公分。增加之前/.exec(p);
      if (m) {
        const increase = integer(m[1]);
        const diameter = integer(m[2]);
        if (increase === null || diameter === null || diameter % 2) return null;
        const value = diameter / 2 - increase;
        return value > 0 ? number(value) : null;
      }

      m = /半徑(?:都是|是)\s*([\d,]+)\s*公分。拿出其中\s*([\d,]+)\s*個並排，左右剛好碰在一起/.exec(p);
      if (m && /合起來寬幾公分/.test(p)) {
        const radius = integer(m[1]);
        const count = integer(m[2]);
        return radius !== null && count !== null
          ? number(radius * 2 * count)
          : null;
      }

      m = /圓規畫一個直徑\s*([\d,]+)\s*公分的圓/.exec(p);
      if (m && /圓規兩腳尖的距離要調成幾公分/.test(p)) {
        const diameter = integer(m[1]);
        return diameter !== null && diameter % 2 === 0
          ? number(diameter / 2)
          : null;
      }

      m = /^一個圓的半徑是\s*([\d,]+)\s*公分，直徑是幾公分/.exec(p);
      if (m) {
        const radius = integer(m[1]);
        return radius === null ? null : number(radius * 2);
      }

      m = /^一(?:個圓|個圓形杯墊|張圓形貼紙)的直徑是\s*([\d,]+)\s*公分，半徑是幾公分/.exec(p);
      if (m) {
        const diameter = integer(m[1]);
        return diameter !== null && diameter % 2 === 0
          ? number(diameter / 2)
          : null;
      }

      m = /選出半徑(小於|大於|不超過|至少)\s*([\d,]+)\s*公分的物品。把這些物品的直徑加起來/.exec(p);
      if (m && figure?.type === "table") {
        const column = figure.head?.findIndex(h => String(h).trim() === "半徑");
        const limit = integer(m[2]);
        if (column == null || column < 0 || limit === null ||
            !Array.isArray(figure.rows)) return null;

        let sum = 0;
        for (const row of figure.rows) {
          const cell = /^\s*([\d,]+)\s*公分\s*$/.exec(String(row[column] ?? ""));
          if (!cell) return null;
          const radius = integer(cell[1]);
          if (radius === null) return null;
          const selected = m[1] === "小於" ? radius < limit
            : m[1] === "大於" ? radius > limit
            : m[1] === "不超過" ? radius <= limit
            : radius >= limit;
          if (selected) sum += radius * 2;
        }
        return number(sum);
      }
    }

    if (response.type === "choice" && Array.isArray(response.options)) {
      const options = response.options.map(String);

      if (/哪一種線段是這個圓的半徑/.test(p)) {
        const indexes = [];
        options.forEach((option, i) => {
          if (/從圓心到圓上的線段/.test(option)) indexes.push(i);
        });
        return choice(response, indexes);
      }

      m = /一條(直徑|半徑)長\s*([\d,]+)\s*公分。同一個圓的另一條\1長幾公分/.exec(p);
      if (m) {
        const target = integer(m[2]);
        if (target === null) return null;
        const indexes = [];
        options.forEach((option, i) => {
          const match = /^\s*([\d,]+)\s*公分\s*$/.exec(option);
          if (match && integer(match[1]) === target) indexes.push(i);
        });
        return choice(response, indexes);
      }

      m = /半徑是\s*([\d,]+)\s*公分，而且有畫上圓心/.exec(p);
      if (m && figure?.type === "table") {
        const radius = integer(m[1]);
        const diameterCol = figure.head?.findIndex(h => String(h).trim() === "直徑");
        const centerCol = figure.head?.findIndex(h => /有沒有畫上圓心/.test(String(h)));
        if (radius === null || diameterCol == null || diameterCol < 0 ||
            centerCol == null || centerCol < 0 ||
            !Array.isArray(figure.rows)) return null;

        const labels = [];
        for (const row of figure.rows) {
          const diameter = /^\s*([\d,]+)\s*公分\s*$/.exec(String(row[diameterCol] ?? ""));
          const center = String(row[centerCol] ?? "").trim();
          if (!diameter || !["有", "沒有"].includes(center)) return null;
          if (integer(diameter[1]) === radius * 2 && center === "有") {
            labels.push(String(row[0]));
          }
        }
        const indexes = [];
        options.forEach((option, i) => {
          if (labels.includes(option)) indexes.push(i);
        });
        return choice(response, indexes);
      }

      if (/說得對嗎/.test(p)) {
        const quote = /「([^」]+)」/.exec(p);
        if (!quote) return null;
        const radiusMatch = /半徑是\s*([\d,]+)\s*公分/.exec(quote[1]);
        const diameterMatch = /直徑是\s*([\d,]+)\s*公分/.exec(quote[1]);
        if (!radiusMatch || !diameterMatch) return null;
        const radius = integer(radiusMatch[1]);
        const diameter = integer(diameterMatch[1]);
        if (radius === null || diameter === null) return null;
        const expected = diameter === radius * 2 ? "對" : "不對";
        return choice(response, options.flatMap((option, i) =>
          option.trim() === expected ? [i] : []
        ));
      }

      m = /要畫一個直徑\s*([\d,]+)\s*公分的圓。([^；。]+)把圓規兩腳尖的距離調成\s*([\d,]+)\s*公分；([^；。]+)調成\s*([\d,]+)\s*公分/.exec(p);
      if (m && /誰的方法正確/.test(p)) {
        const diameter = integer(m[1]);
        const first = integer(m[3]);
        const second = integer(m[5]);
        if (diameter === null || first === null || second === null) return null;
        const names = [];
        if (first * 2 === diameter) names.push(m[2].trim());
        if (second * 2 === diameter) names.push(m[4].trim());
        return choice(response, options.flatMap((option, i) =>
          names.some(name => option.trim() === name + "的方法") ? [i] : []
        ));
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
