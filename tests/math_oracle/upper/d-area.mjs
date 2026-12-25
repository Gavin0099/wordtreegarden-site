export function solve(block) {
  const normalize = value => String(value ?? "")
    .replace(/,/g, "")
    .replace(/＋/g, "+")
    .replace(/[－−]/g, "-")
    .replace(/[＊*]/g, "×")
    .replace(/[／/]/g, "÷")
    .replace(/（/g, "(")
    .replace(/）/g, ")");

  const integer = value => {
    const s = String(value ?? "").trim();
    if (!/^[+-]?\d+$/.test(s)) return null;
    const n = Number(s);
    return Number.isSafeInteger(n) ? n : null;
  };

  function dimensions(text) {
    const re = /長(?:是|為)?\s*(\d+)\s*(公分|公尺|毫米|公厘|公寸)?\s*[、，,]?\s*寬(?:是|為)?\s*(\d+)\s*(公分|公尺|毫米|公厘|公寸)?/g;
    return [...text.matchAll(re)]
      .filter(m => !m[2] || !m[4] || m[2] === m[4])
      .map(m => [integer(m[1]), integer(m[3])]);
  }

  function expression(text) {
    const s = normalize(text).replace(/\s/g, "");
    if (!s || !/^[\d()+\-×÷.]+$/.test(s)) return null;
    let i = 0;

    const add = (a, b) => [a[0] * b[1] + b[0] * a[1], a[1] * b[1]];
    const sub = (a, b) => [a[0] * b[1] - b[0] * a[1], a[1] * b[1]];
    const mul = (a, b) => [a[0] * b[0], a[1] * b[1]];
    const div = (a, b) => {
      if (b[0] === 0n) throw new Error();
      return [a[0] * b[1], a[1] * b[0]];
    };

    function atom() {
      if (s[i] === "(") {
        i++;
        const value = sum();
        if (s[i] !== ")") throw new Error();
        i++;
        return value;
      }
      if (s[i] === "+" || s[i] === "-") {
        const negative = s[i++] === "-";
        const value = atom();
        return negative ? [-value[0], value[1]] : value;
      }
      const m = s.slice(i).match(/^\d+(?:\.\d+)?/);
      if (!m) throw new Error();
      i += m[0].length;
      const parts = m[0].split(".");
      const decimals = parts[1] || "";
      return [BigInt(parts[0] + decimals), 10n ** BigInt(decimals.length)];
    }

    function product() {
      let value = atom();
      while (s[i] === "×" || s[i] === "÷") {
        const op = s[i++];
        const next = atom();
        value = op === "×" ? mul(value, next) : div(value, next);
      }
      return value;
    }

    function sum() {
      let value = product();
      while (s[i] === "+" || s[i] === "-") {
        const op = s[i++];
        const next = product();
        value = op === "+" ? add(value, next) : sub(value, next);
      }
      return value;
    }

    try {
      const [n, d] = sum();
      if (i !== s.length || d === 0n || n % d !== 0n) return null;
      const result = Number(n / d);
      return Number.isSafeInteger(result) ? result : null;
    } catch {
      return null;
    }
  }

  function decimalOperation(a, b, op) {
    const parse = value => {
      const m = String(value).match(/^([+-]?)(\d+)(?:\.(\d+))?$/);
      if (!m) return null;
      const fraction = m[3] || "";
      return {
        n: BigInt((m[1] === "-" ? "-" : "") + m[2] + fraction),
        scale: fraction.length
      };
    };

    const x = parse(a);
    const y = parse(b);
    if (!x || !y) return null;

    let n;
    let scale;
    if (op === "+" || op === "-") {
      scale = Math.max(x.scale, y.scale);
      const xn = x.n * 10n ** BigInt(scale - x.scale);
      const yn = y.n * 10n ** BigInt(scale - y.scale);
      n = op === "+" ? xn + yn : xn - yn;
    } else if (op === "×") {
      n = x.n * y.n;
      scale = x.scale + y.scale;
    } else {
      return null;
    }

    const negative = n < 0n;
    let digits = (negative ? -n : n).toString().padStart(scale + 1, "0");
    if (scale) {
      digits = digits.slice(0, -scale) + "." + digits.slice(-scale);
      digits = digits.replace(/0+$/, "").replace(/\.$/, "");
    }
    return (negative && n !== 0n ? "-" : "") + digits;
  }

  function polygonArea(figure, text) {
    if (figure?.type !== "polygons" ||
        !/相鄰的邊都互相垂直/.test(text) ||
        !/面積/.test(text) ||
        !Array.isArray(figure.items) ||
        figure.items.length !== 1) return null;

    const polygon = figure.items[0];
    const points = polygon?.points;
    if (!Array.isArray(points) || points.length !== 6 ||
        !Array.isArray(polygon.sides)) return null;

    // Identify the six-edge rectangle with a rectangular corner removed.
    const [p0, p1, p2, p3, p4, p5] = points;
    if (![p0, p1, p2, p3, p4, p5].every(p =>
      Array.isArray(p) && p.length >= 2 &&
      Number.isFinite(p[0]) && Number.isFinite(p[1]))) return null;

    if (!(p0[1] === p1[1] &&
          p1[0] === p2[0] &&
          p2[1] === p3[1] &&
          p3[0] === p4[0] &&
          p4[1] === p5[1] &&
          p5[0] === p0[0] &&
          p0[0] < p1[0] && p1[0] < p3[0] &&
          p0[1] < p2[1] && p2[1] < p4[1])) return null;

    const lengths = new Map();
    let unit = null;
    for (const side of polygon.sides) {
      if (![1, 2, 4, 5].includes(side?.at)) continue;
      const match = normalize(side.text).match(/^\s*(\d+)\s*(公分|公尺|毫米|公厘)\s*$/);
      if (!match || lengths.has(side.at)) return null;
      if (unit !== null && unit !== match[2]) return null;
      unit = match[2];
      lengths.set(side.at, integer(match[1]));
    }
    if (![1, 2, 4, 5].every(index => lengths.has(index))) return null;

    const cutHeight = lengths.get(1);
    const cutWidth = lengths.get(2);
    const width = lengths.get(4);
    const height = lengths.get(5);
    if ([cutHeight, cutWidth, width, height].some(n => n === null || n <= 0) ||
        cutWidth >= width || cutHeight >= height) return null;

    const value = width * height - cutWidth * cutHeight;
    return Number.isSafeInteger(value) ? value : null;
  }

  function solveItem(item) {
    const response = item?.response;
    if (!response || typeof response.type !== "string") return null;

    const text = normalize([block.context, item.prompt].filter(Boolean).join(" "));
    const figure = item.figure ?? block.figure;

    if (response.type === "vertical") {
      const op = normalize(response.op);
      const a = String(response.a);
      const b = String(response.b);
      if (!/^[+-]?\d+(?:\.\d+)?$/.test(a) ||
          !/^[+-]?\d+(?:\.\d+)?$/.test(b)) return null;

      if (op === "÷") {
        if (a.includes(".") || b.includes(".")) return null;
        const x = integer(a);
        const y = integer(b);
        if (x === null || y === null || x < 0 || y <= 0) return null;
        return { kind: "numbers", values: [Math.floor(x / y), x % y] };
      }

      const value = decimalOperation(a, b, op);
      if (value === null) return null;
      if (a.includes(".") || b.includes(".")) {
        return { kind: "decimal", value };
      }
      const n = integer(value);
      return n === null ? null : { kind: "number", value: n };
    }

    if (response.type === "choice" && Array.isArray(response.options)) {
      const perimeter = text.match(/周長(?:是|為)\s*(\d+)/);
      const area = text.match(/面積(?:是|為)\s*(\d+)/);

      if (/長方形/.test(text) && perimeter && area) {
        const indexes = [];
        for (let i = 0; i < response.options.length; i++) {
          const dims = dimensions(normalize(response.options[i]));
          if (dims.length !== 1) return null;
          const [length, width] = dims[0];
          if (2 * (length + width) === integer(perimeter[1]) &&
              length * width === integer(area[1])) indexes.push(i);
        }
        return indexes.length && (response.multi || indexes.length === 1)
          ? { kind: "choice", indexes }
          : null;
      }

      const statement = text.match(/[「『](.*?)[」』]/);
      if (statement && /說得對嗎|說法.*(?:對|正確)/.test(text)) {
        const dims = dimensions(statement[1]);
        const formula = statement[1].match(/(?:面積|周長)要用\s*(.*?)\s*來算/);
        const quantity = statement[1].match(/(面積|周長)要用/);
        if (!formula || !quantity || dims.length !== 1) return null;
        const actual = expression(formula[1]);
        if (actual === null) return null;
        const [length, width] = dims[0];
        const expected = quantity[1] === "面積"
          ? length * width
          : 2 * (length + width);
        const wanted = actual === expected ? "對" : "不對";
        const indexes = response.options.flatMap((option, i) =>
          String(option).trim() === wanted ? [i] : []);
        return indexes.length === 1 ? { kind: "choice", indexes } : null;
      }

      if (/長方形/.test(text) &&
          /剪掉右上角的一個小長方形/.test(text) &&
          /周長和面積有什麼變化/.test(text) &&
          figure?.type === "polygons" &&
          Array.isArray(figure.items) && figure.items.length === 1) {
        const points = figure.items[0]?.points;
        if (!Array.isArray(points) || points.length !== 6 ||
            !points.every(p => Array.isArray(p) &&
              Number.isFinite(p[0]) && Number.isFinite(p[1]))) return null;
        const [a, b, c, d, e, f] = points;
        if (!(a[1] === b[1] && b[0] === c[0] &&
              c[1] === d[1] && d[0] === e[0] &&
              e[1] === f[1] && f[0] === a[0] &&
              a[0] < b[0] && b[0] < d[0] &&
              a[1] < c[1] && c[1] < e[1])) return null;
        const indexes = response.options.flatMap((option, i) =>
          /^\s*周長(?:一樣|不變|相同)[，,、]\s*面積變小\s*$/.test(String(option))
            ? [i] : []);
        return indexes.length && (response.multi || indexes.length === 1)
          ? { kind: "choice", indexes }
          : null;
      }

      return null;
    }

    if (response.type !== "number" && response.type !== "numbers") return null;
    let value = null;

    if (figure?.type === "polygons") {
      value = polygonArea(figure, text);
    } else if (figure?.type === "table" &&
               Array.isArray(figure.head) &&
               Array.isArray(figure.rows) &&
               /長方形/.test(text)) {
      const lengthIndex = figure.head.findIndex(h => /^長[（(]/.test(String(h)));
      const widthIndex = figure.head.findIndex(h => /^寬[（(]/.test(String(h)));
      if (lengthIndex < 0 || widthIndex < 0) return null;

      const areaOf = row => {
        const length = integer(row[lengthIndex]);
        const width = integer(row[widthIndex]);
        return length === null || width === null ? null : length * width;
      };

      const target = text.match(/長剛好是\s*(\d+)/);
      if (target && /面積/.test(text)) {
        const rows = figure.rows.filter(row =>
          integer(row[lengthIndex]) === integer(target[1]));
        if (rows.length === 1) value = areaOf(rows[0]);
      } else if (/面積相差/.test(text)) {
        const rows = figure.rows.filter(row =>
          row[0] != null && String(row[0]).length > 0 &&
          text.includes(String(row[0])));
        if (rows.length === 2) {
          const a = areaOf(rows[0]);
          const b = areaOf(rows[1]);
          if (a !== null && b !== null) value = Math.abs(a - b);
        }
      }
    } else {
      const conversion = text.match(/(\d+)\s*平方公尺是幾平方公分/);
      const reverse = text.match(/周長(?:是|為)\s*(\d+)\s*公分[，,]\s*長(?:是|為)\s*(\d+)\s*公分[。,.]?\s*寬是幾公分/);
      const rope = text.match(/一條長\s*(\d+)\s*公尺的繩子.*?多出\s*(\d+)\s*公尺.*?寬\s*(\d+)\s*公尺.*?面積/);
      const square = text.match(/正方形的邊長是\s*(\d+)\s*(?:公分|公尺|毫米)/);
      const dims = dimensions(text);

      if (conversion) {
        value = integer(conversion[1]) * 10000;
      } else if (reverse) {
        const perimeter = integer(reverse[1]);
        const length = integer(reverse[2]);
        if (perimeter !== null && length !== null &&
            perimeter % 2 === 0 && perimeter / 2 > length) {
          value = perimeter / 2 - length;
        }
      } else if (rope) {
        const length = integer(rope[1]) - integer(rope[2]);
        const width = integer(rope[3]);
        if (length > 0 && width > 0) value = length * width;
      } else if (square) {
        const side = integer(square[1]);
        if (side !== null && /面積是幾/.test(text)) value = side * side;
        else if (side !== null && /周長是幾/.test(text)) value = side * 4;
      } else if (dims.length === 2 && /沒有被.*蓋住|未被.*蓋住/.test(text)) {
        value = dims[0][0] * dims[0][1] - dims[1][0] * dims[1][1];
        if (value < 0) return null;
      } else if (dims.length === 1) {
        const [length, width] = dims[0];
        if (response.type === "numbers" &&
            /依序求出周長和面積/.test(text) &&
            Array.isArray(response.units) &&
            response.units.length === 2 &&
            !String(response.units[0]).startsWith("平方") &&
            String(response.units[1]).startsWith("平方")) {
          const values = [2 * (length + width), length * width];
          return values.every(Number.isSafeInteger)
            ? { kind: "numbers", values }
            : null;
        }
        if (/周長是幾|四周圍一圈/.test(text)) {
          value = 2 * (length + width);
        } else if (/面積是幾|鋪滿整個地面/.test(text)) {
          value = length * width;
        }
      }
    }

    return response.type === "number" && Number.isSafeInteger(value)
      ? { kind: "number", value }
      : null;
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
