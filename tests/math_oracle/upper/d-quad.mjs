export function solve(block) {
  const choose = (options, predicate, multi) => {
    const indexes = [];
    for (let i = 0; i < options.length; i++) {
      if (predicate(String(options[i]))) indexes.push(i);
    }
    return indexes.length && (multi || indexes.length === 1)
      ? { kind: "choice", indexes }
      : null;
  };

  const vector = line => {
    if (!Array.isArray(line?.from) || !Array.isArray(line?.to)) return null;
    const x = line.to[0] - line.from[0];
    const y = line.to[1] - line.from[1];
    return Number.isFinite(x) && Number.isFinite(y) && (x || y) ? [x, y] : null;
  };

  const polygonType = points => {
    if (!Array.isArray(points) || points.length !== 4) return null;
    const edges = points.map((p, i) => {
      const q = points[(i + 1) % 4];
      return [q[0] - p[0], q[1] - p[1]];
    });
    if (edges.some(([x, y]) => !Number.isFinite(x) || !Number.isFinite(y) || (!x && !y))) return null;
    const cross = (a, b) => a[0] * b[1] - a[1] * b[0];
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
    const length = a => dot(a, a);
    const turns = edges.map((e, i) => cross(e, edges[(i + 1) % 4]));
    if (turns.some(v => !v) || !turns.every(v => Math.sign(v) === Math.sign(turns[0]))) return null;
    const parallel = [cross(edges[0], edges[2]) === 0, cross(edges[1], edges[3]) === 0];
    const right = edges.every((e, i) => dot(e, edges[(i + 1) % 4]) === 0);
    const equal = edges.every(e => length(e) === length(edges[0]));
    return {
      square: right && equal,
      rectangle: right && !equal,
      trapezoid: Number(parallel[0]) + Number(parallel[1]) === 1
    };
  };

  const solveItem = item => {
    const response = item?.response || {};
    const prompt = String(item?.prompt || "");
    const figure = item?.figure ?? block?.figure;
    const options = response.options;
    const multi = response.multi === true;

    if (response.type === "vertical") {
      const { op } = response;
      const parse = value => {
        const s = String(value).replace(/,/g, "").trim();
        if (!/^-?\d+(?:\.\d+)?$/.test(s)) return null;
        const negative = s.startsWith("-");
        const unsigned = negative ? s.slice(1) : s;
        const [integer, fraction = ""] = unsigned.split(".");
        return { n: BigInt((negative ? "-" : "") + integer + fraction), scale: fraction.length };
      };
      const a = parse(response.a), b = parse(response.b);
      if (!a || !b) return null;
      const scale = Math.max(a.scale, b.scale);
      const x = a.n * 10n ** BigInt(scale - a.scale);
      const y = b.n * 10n ** BigInt(scale - b.scale);
      if (op === "÷") {
        if (y === 0n || scale !== 0) return null;
        const q = Number(x / y), r = Number(x % y);
        return Number.isSafeInteger(q) && Number.isSafeInteger(r)
          ? { kind: "numbers", values: [q, r] } : null;
      }
      let n, places;
      if (op === "+" || op === "＋") { n = x + y; places = scale; }
      else if (op === "-" || op === "－") { n = x - y; places = scale; }
      else if (op === "×" || op === "*") { n = a.n * b.n; places = a.scale + b.scale; }
      else return null;
      if (typeof response.a !== "string" && typeof response.b !== "string" ||
          !String(response.a).includes(".") && !String(response.b).includes(".")) {
        const value = Number(n);
        return Number.isSafeInteger(value) ? { kind: "number", value } : null;
      }
      const sign = n < 0n ? "-" : "";
      let digits = (n < 0n ? -n : n).toString().padStart(places + 1, "0");
      if (places) digits = digits.slice(0, -places) + "." + digits.slice(-places);
      digits = digits.replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, "");
      return { kind: "decimal", value: sign + digits };
    }

    if (response.type === "draw") {
      if (figure?.type !== "lines" || !/互相(?:平行|垂直)/.test(prompt)) return null;
      const m = prompt.match(/直線([^\s，。]+)互相(?:平行|垂直)/);
      const lines = (figure.items || []).flatMap(x => x.lines || []);
      return m && lines.filter(x => x.name === m[1] && vector(x)).length === 1
        ? { kind: "draw", valid: true } : null;
    }

    if (response.type === "number") {
      let m;
      if (/四周/.test(prompt) && /還缺/.test(prompt) &&
          (m = prompt.match(/長\s*([\d,]+)\s*公分、寬\s*([\d,]+)\s*公分，現有\s*([\d,]+)\s*公分/))) {
        const [a, b, c] = m.slice(1).map(x => Number(x.replace(/,/g, "")));
        const value = Math.max(0, 2 * (a + b) - c);
        return Number.isSafeInteger(value) ? { kind: "number", value } : null;
      }
      if (/正方形/.test(prompt) && /四邊/.test(prompt) &&
          (m = prompt.match(/每邊長\s*([\d,]+)\s*公分/))) {
        const value = 4 * Number(m[1].replace(/,/g, ""));
        return Number.isSafeInteger(value) ? { kind: "number", value } : null;
      }
      if (figure?.type === "table" && /正方形和四角都是直角、四邊不全一樣長/.test(prompt) &&
          /比其餘圖形多幾張/.test(prompt)) {
        const h = figure.head || [];
        const angle = h.indexOf("四個角都是直角");
        const count = h.indexOf("張數");
        if (angle < 0 || count < 0) return null;
        let yes = 0, no = 0;
        for (const row of figure.rows || []) {
          const n = String(row[count] ?? "").match(/^\s*([\d,]+)\s*張\s*$/);
          if (!n || !["是", "否"].includes(row[angle])) return null;
          if (row[angle] === "是") yes += Number(n[1].replace(/,/g, ""));
          else no += Number(n[1].replace(/,/g, ""));
        }
        return Number.isSafeInteger(yes - no) && yes >= no
          ? { kind: "number", value: yes - no } : null;
      }
      return null;
    }

    if (response.type !== "choice" || !Array.isArray(options)) return null;

    if (figure?.type === "lines" && /互相(?:平行|垂直)/.test(prompt)) {
      const lines = (figure.items || []).flatMap(x => x.lines || []);
      const perpendicular = /互相垂直/.test(prompt);
      return choose(options, option => {
        const pairs = [];
        for (const a of lines) for (const b of lines) {
          if (a !== b && option === `${a.name}和${b.name}`) pairs.push([a, b]);
        }
        if (pairs.length !== 1) return false;
        const a = vector(pairs[0][0]), b = vector(pairs[0][1]);
        if (!a || !b) return false;
        return perpendicular ? a[0] * b[0] + a[1] * b[1] === 0
          : a[0] * b[1] - a[1] * b[0] === 0;
      }, multi);
    }

    if (figure?.type === "polygons") {
      const key = /正方形/.test(prompt) ? "square"
        : /長方形/.test(prompt) ? "rectangle"
        : /梯形/.test(prompt) ? "trapezoid" : null;
      if (!key) return null;
      return choose(options, option => {
        const matches = (figure.items || []).filter(x => x.label === option);
        return matches.length === 1 && polygonType(matches[0].points)?.[key] === true;
      }, multi);
    }

    if (figure?.type === "table") {
      const h = figure.head || [], rows = figure.rows || [];
      if (/只有一組對邊平行/.test(prompt)) {
        const a = h.indexOf("第一組對邊平行"), b = h.indexOf("第二組對邊平行");
        if (a < 0 || b < 0) return null;
        return choose(options, option => rows.some(row =>
          row[0] === option && ["是", "否"].includes(row[a]) &&
          ["是", "否"].includes(row[b]) && row[a] !== row[b]), multi);
      }
      if (/正方形/.test(prompt)) {
        const side = h.indexOf("邊長"), angle = h.indexOf("角");
        if (side < 0 || angle < 0) return null;
        return choose(options, option => rows.some(row =>
          row[0] === option && /四邊都是\s*[\d,]+\s*公分/.test(row[side]) &&
          /四個角都是直角/.test(row[angle])), multi);
      }
    }

    let m = prompt.match(/頂點依序是([^。]+)。邊(.+?)的對邊/);
    if (m) {
      const vertices = m[1].split(/[、，,\s]+/).filter(Boolean);
      if (vertices.length !== 4 || new Set(vertices).size !== 4) return null;
      const edge = m[2];
      const i = vertices.findIndex((v, j) =>
        edge === v + vertices[(j + 1) % 4] ||
        edge === vertices[(j + 1) % 4] + v);
      if (i < 0) return null;
      const a = vertices[(i + 2) % 4], b = vertices[(i + 3) % 4];
      return choose(options, option => option === a + b || option === b + a, multi);
    }

    if (/平行四邊形/.test(prompt) && /哪句話一定正確/.test(prompt)) {
      return choose(options, option => /兩組對邊分別互相平行/.test(option), multi);
    }

    if (/菱形/.test(prompt) && /說得對嗎/.test(prompt)) {
      const quote = prompt.match(/[「『]([^」』]+)[」』]/)?.[1];
      if (!quote) return null;
      let truth;
      if (/兩組對邊分別互相平行/.test(quote)) truth = true;
      else if (/四個角一定都是直角/.test(quote)) truth = false;
      else return null;
      return choose(options, option => option === (truth ? "對" : "不對"), multi);
    }

    if (/三角板/.test(prompt) && /互相垂直/.test(prompt)) {
      const methods = [...prompt.matchAll(/(?:^|\n)\s*([^\s：:]+)方法[：:]([^\n]+)/g)];
      return choose(options, option => methods.some(m =>
        m[1] === option && /一條直角邊對齊原直線/.test(m[2]) &&
        /沿另一條直角邊畫線/.test(m[2])), multi);
    }

    return null;
  };

  if (!Array.isArray(block?.items)) return [];
  return block.items.map(item => {
    try { return solveItem(item); } catch { return null; }
  });
}
