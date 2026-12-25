const N = String.raw`([\d,]+)`;

const integer = value => {
  const s = String(value).trim();
  if (!/^\d[\d,]*$/.test(s)) return null;
  const n = Number(s.replace(/,/g, ""));
  return Number.isSafeInteger(n) ? n : null;
};

function vertical(r) {
  const op = String(r.op).replace("＋", "+").replace("－", "-");

  const parse = value => {
    const s = String(value).replace(/,/g, "").trim();
    if (!/^-?\d+(?:\.\d+)?$/.test(s)) return null;
    const negative = s.startsWith("-");
    const parts = (negative ? s.slice(1) : s).split(".");
    return {
      n: BigInt((negative ? "-" : "") + parts.join("")),
      scale: (parts[1] || "").length,
      decimal: s.includes(".")
    };
  };

  const a = parse(r.a);
  const b = parse(r.b);
  if (!a || !b) return null;

  if (op === "÷") {
    if (a.scale || b.scale || b.n === 0n || a.n < 0n || b.n < 0n) return null;
    const quotient = Number(a.n / b.n);
    const remainder = Number(a.n % b.n);
    return Number.isSafeInteger(quotient) && Number.isSafeInteger(remainder)
      ? { kind: "numbers", values: [quotient, remainder] }
      : null;
  }

  let n;
  let scale;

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

  if (a.decimal || b.decimal) {
    const negative = n < 0n;
    let s = (negative ? -n : n).toString().padStart(scale + 1, "0");
    if (scale) {
      s = s.slice(0, -scale) + "." + s.slice(-scale);
      s = s.replace(/0+$/, "").replace(/\.$/, "");
    }
    return { kind: "decimal", value: (negative && n !== 0n ? "-" : "") + s };
  }

  const value = Number(n);
  return Number.isSafeInteger(value) ? { kind: "number", value } : null;
}

function solveItem(block, item) {
  const r = item?.response;
  if (!r) return null;
  if (r.type === "vertical") return vertical(r);

  const text = [block.context, item.prompt]
    .filter(x => typeof x === "string")
    .join(" ")
    .replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 65248));

  const figure = item.figure || block.figure;

  const match = pattern => {
    const m = text.match(new RegExp(pattern));
    if (!m) return null;
    const nums = m.slice(1).map(integer);
    return nums.every(x => x !== null) ? nums : null;
  };

  const number = value =>
    Number.isSafeInteger(value) ? { kind: "number", value } : null;

  const choice = indexes => {
    if (!Array.isArray(r.options) || indexes.some(i => i < 0)) return null;
    indexes = [...new Set(indexes)].sort((a, b) => a - b);
    if (!r.multi && indexes.length !== 1) return null;
    return { kind: "choice", indexes };
  };

  const select = s =>
    choice(r.options
      .map((x, i) => String(x).trim() === s ? i : -1)
      .filter(i => i >= 0));

  const unitCube = /每個[^。]*體積[^。]*1\s*立方公分/.test(text);
  let m;

  if (r.type === "number") {
    if (figure?.type === "cubes" && unitCube &&
        /後面沒有藏別的積木/.test(text) &&
        Array.isArray(figure.items)) {
      const cubeItems = figure.items;

      const count = entry => {
        if (!Array.isArray(entry?.cells)) return null;
        const seen = new Set();
        for (const cell of entry.cells) {
          if (!Array.isArray(cell) || cell.length !== 3 ||
              !cell.every(Number.isSafeInteger)) return null;
          const key = cell.join(",");
          if (seen.has(key)) return null;
          seen.add(key);
        }
        return seen.size;
      };

      if (/這個作品的體積是幾立方公分/.test(text) &&
          cubeItems.length === 1) {
        const value = count(cubeItems[0]);
        return value === null ? null : number(value);
      }

      if (/的體積比.+大幾立方公分/.test(text)) {
        const candidates = [];
        for (const first of cubeItems) {
          if (typeof first?.label !== "string" || !first.label) continue;
          for (const second of cubeItems) {
            if (first === second || typeof second?.label !== "string" ||
                !second.label || first.label === second.label) continue;
            if (text.includes(`${first.label}的體積比${second.label}大幾立方公分`)) {
              candidates.push([first, second]);
            }
          }
        }
        if (candidates.length === 1) {
          const a = count(candidates[0][0]);
          const b = count(candidates[0][1]);
          if (a !== null && b !== null && a >= b) return number(a - b);
        }
        return null;
      }
    }

    if (unitCube && /沒有重疊或空隙/.test(text) &&
        (m = match(`每[^，。]*有\\s*${N}\\s*個[^，。]*[\\s\\S]*?把\\s*${N}\\s*[^，。]*全部拼成`))) {
      return number(m[0] * m[1]);
    }

    if (unitCube && /剩下幾個/.test(text) &&
        (m = match(`體積是\\s*${N}\\s*立方公分[\\s\\S]*?拿走\\s*${N}\\s*個`))) {
      return number(m[0] - m[1]);
    }

    if (unitCube && /作品的體積是幾/.test(text) &&
        (m = match(`下層有\\s*${N}\\s*個[^。]*上層有\\s*${N}\\s*個`))) {
      return number(m[0] + m[1]);
    }

    if (/體積都是\s*1\s*立方公分/.test(text) &&
        /現在作品的體積/.test(text) &&
        (m = match(`底座用了\\s*${N}\\s*個[^。]*上面的部分用了\\s*${N}\\s*個[\\s\\S]*?拆下\\s*${N}\\s*個`))) {
      return number(m[0] + m[1] - m[2]);
    }

    if (/體積都是\s*1\s*立方公分/.test(text) &&
        /還要放入幾個/.test(text) &&
        (m = match(`裡面的體積是\\s*${N}\\s*立方公分[\\s\\S]*?已經放入\\s*${N}\\s*個`))) {
      return number(m[0] - m[1]);
    }

    if (unitCube && /原來的體積/.test(text) &&
        (m = match(`加入\\s*${N}\\s*個[^。]*拿走\\s*${N}\\s*個[^。]*體積變成\\s*${N}\\s*立方公分`))) {
      return number(m[2] - m[0] + m[1]);
    }

    if (figure?.type === "table" && unitCube &&
        Array.isArray(figure.head) && Array.isArray(figure.rows)) {
      if (/最大的作品比最小的作品大幾/.test(text)) {
        const row = figure.rows.find(x =>
          Array.isArray(x) && /積木數/.test(String(x[0])));
        if (row && row.length === figure.head.length) {
          const values = row.slice(1).map(x => {
            const a = String(x).trim().match(/^([\d,]+)\s*個$/);
            return a ? integer(a[1]) : null;
          });
          if (values.length && values.every(x => x !== null)) {
            return number(Math.max(...values) - Math.min(...values));
          }
        }
      }

      if (/體積比.+大幾立方公分/.test(text)) {
        const base = figure.head.findIndex(x => /底座積木數/.test(String(x)));
        const top = figure.head.findIndex(x => /上面部分積木數/.test(String(x)));
        const rows = figure.rows.filter(row =>
          Array.isArray(row) && row.length === figure.head.length);
        const mentioned = rows.filter(row =>
          text.includes(`${row[0]}的體積比`));

        if (base >= 0 && top >= 0 && mentioned.length === 1) {
          const first = mentioned[0];
          const rest = text.split(`${first[0]}的體積比`)[1];
          const second = rows.filter(row =>
            rest.startsWith(String(row[0]) + "大幾"));

          const total = row => {
            const vals = [row[base], row[top]].map(x => {
              const a = String(x).trim().match(/^([\d,]+)\s*個$/);
              return a ? integer(a[1]) : null;
            });
            return vals.every(x => x !== null) ? vals[0] + vals[1] : null;
          };

          if (second.length === 1) {
            const a = total(first);
            const b = total(second[0]);
            if (a !== null && b !== null) return number(a - b);
          }
        }
      }
    }
  }

  if (r.type === "choice" && Array.isArray(r.options)) {
    if (/長、寬、高都是\s*1\s*公分/.test(text) &&
        /每個.*體積是\s*1\s*什麼/.test(text)) {
      return select("立方公分");
    }

    if (unitCube && /哪個作品的體積較大/.test(text)) {
      const found = [...text.matchAll(/([^，。 、]+)用了\s*([\d,]+)\s*個/g)];
      if (found.length === 2) {
        const a = integer(found[0][2]);
        const b = integer(found[1][2]);
        if (a !== null && b !== null) {
          if (a === b) return select("一樣大");
          return select(found[a > b ? 0 : 1][1] + "作品較大");
        }
      }
    }

    if (/體積都是\s*1\s*立方公分/.test(text) && /說得對嗎/.test(text) &&
        (m = match(`看得到\\s*${N}\\s*個[^。]*?還有\\s*${N}\\s*個被擋住[\\s\\S]*?作品的體積是\\s*${N}\\s*立方公分`))) {
      return select(m[0] + m[1] === m[2] ? "對" : "不對");
    }

    if (figure?.type === "table" && unitCube &&
        Array.isArray(figure.head) && Array.isArray(figure.rows) &&
        (m = match(`體積比\\s*${N}\\s*立方公分大[^。]*加入\\s*${N}\\s*個[^。]*不超過\\s*${N}\\s*立方公分`))) {
      const row = figure.rows.find(x =>
        Array.isArray(x) && /積木數/.test(String(x[0])));

      if (row && row.length === figure.head.length) {
        const indexes = [];
        for (let i = 1; i < figure.head.length; i++) {
          const v = String(row[i]).trim().match(/^([\d,]+)\s*個$/);
          const count = v ? integer(v[1]) : null;
          if (count === null) return null;

          if (count > m[0] && count + m[1] <= m[2]) {
            const matches = r.options.flatMap((option, j) =>
              String(option).trim() === String(figure.head[i]).trim() ? [j] : []);
            if (matches.length !== 1) return null;
            indexes.push(matches[0]);
          }
        }
        return choice(indexes);
      }
    }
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
