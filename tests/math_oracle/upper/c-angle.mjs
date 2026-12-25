export function solve(block) {
  const num = s => {
    const t = String(s).replace(/,/g, "").trim();
    return /^\d+$/.test(t) ? Number(t) : NaN;
  };

  function choice(response, predicate) {
    if (!Array.isArray(response.options)) return null;
    const indexes = [];
    for (let i = 0; i < response.options.length; i++) {
      if (predicate(String(response.options[i]))) indexes.push(i);
    }
    return indexes.length && (response.multi || indexes.length === 1)
      ? { kind: "choice", indexes }
      : null;
  }

  function solveItem(item) {
    if (!item || !item.response) return null;
    const p = String(item.prompt || "").replace(/,/g, "");
    const r = item.response;
    const f = item.figure || block.figure;
    let m;

    if (r.type === "choice" && f?.type === "angles" && Array.isArray(f.items)) {
      const angles = f.items;
      if (angles.some(x => !Number.isFinite(x.degrees))) return null;

      if (/哪一種角/.test(p)) {
        const matches = angles.filter(x => p.includes(String(x.label)));
        if (matches.length !== 1) return null;
        const d = matches[0].degrees;
        const label = d < 90 ? "比直角小" : d === 90 ? "直角" : "比直角大";
        return choice(r, o => o.trim() === label);
      }

      if (/說得對嗎/.test(p)) {
        const quoted = p.match(/[「『]([^」』]+)[」』]/);
        if (!quoted) return null;
        const s = quoted[1];
        const named = angles.filter(x => s.includes(String(x.label) + "角"));
        let truth = null;
        if (named.length === 2 && /一樣大/.test(s) && /張開的大小一樣/.test(s)) {
          truth = named[0].degrees === named[1].degrees;
        } else if (named.length === 1 && /邊比較長/.test(s) && /所以.*角比較大/.test(s)) {
          const target = named[0];
          const others = angles.filter(x => x !== target);
          if (others.length === 1 && Number.isFinite(target.arm) && Number.isFinite(others[0].arm)) {
            truth = target.arm > others[0].arm &&
              target.degrees > others[0].degrees &&
              false;
          }
        }
        if (truth === null) return null;
        return choice(r, o => o.trim() === (truth ? "對" : "不對"));
      }

      if (/比較大/.test(p)) {
        const candidates = angles.filter(x =>
          !/比直角小/.test(p) || (x.degrees > 0 && x.degrees < 90)
        );
        if (!candidates.length) return null;
        const max = Math.max(...candidates.map(x => x.degrees));
        const labels = candidates.filter(x => x.degrees === max).map(x => String(x.label));
        return choice(r, o => labels.includes(o.trim()));
      }
    }

    if (r.type === "choice" && f?.type === "polygons" &&
        /四個直角/.test(p) && /四條邊不是一樣長/.test(p)) {
      if (!Array.isArray(f.items)) return null;
      const labels = f.items.filter(x => {
        const pts = x.points;
        if (!Array.isArray(pts) || pts.length !== 4 ||
            pts.some(v => !Array.isArray(v) || v.length !== 2 ||
              !v.every(Number.isFinite))) return false;
        const edges = pts.map((v, i) => {
          const w = pts[(i + 1) % 4];
          return [w[0] - v[0], w[1] - v[1]];
        });
        const lengths = edges.map(([a, b]) => a * a + b * b);
        return lengths.every(n => n > 0) &&
          edges.every((e, i) => {
            const next = edges[(i + 1) % 4];
            return e[0] * next[0] + e[1] * next[1] === 0;
          }) && !lengths.every(n => n === lengths[0]);
      }).map(x => String(x.label));
      return choice(r, o => labels.includes(o.trim()));
    }

    if (r.type === "choice" && /正方形/.test(p) &&
        /其他三條邊和四個角/.test(p)) {
      m = p.match(/一條邊長\s*(\d+)\s*公分/);
      if (!m) return null;
      const side = num(m[1]);
      return choice(r, o => {
        const x = o.match(/其他三邊各長\s*([\d,]+)\s*公分/);
        return !!x && num(x[1]) === side &&
          /四個角都是直角/.test(o) && !/不是直角/.test(o);
      });
    }

    if (r.type === "choice" && /檢查.*角是不是直角/.test(p)) {
      return choice(r, o => /三角板的直角檢查/.test(o));
    }

    if (r.type === "draw") {
      if (/畫一個/.test(p) && /長方形/.test(p)) {
        m = p.match(/長\s*(\d+)\s*公分、?\s*寬\s*(\d+)\s*公分/);
        if (m && num(m[1]) > 0 && num(m[2]) > 0 &&
            num(m[1]) >= num(m[2])) return { kind: "draw", valid: true };
      }
      if (/畫一個/.test(p) && /正方形/.test(p)) {
        m = p.match(/每邊長\s*(\d+)\s*公分/);
        if (m && num(m[1]) > 0) return { kind: "draw", valid: true };
      }
      return null;
    }

    if (r.type === "number") {
      if (f?.type === "table" && /四條邊合起來/.test(p)) {
        const q = p.match(/([^，。]+)比([^，。]+)長幾公分/);
        if (!q || !Array.isArray(f.head) || !Array.isArray(f.rows)) return null;
        const nameCol = f.head.indexOf("物品");
        const shapeCol = f.head.indexOf("形狀");
        const sideCol = f.head.indexOf("每邊長");
        if ([nameCol, shapeCol, sideCol].some(i => i < 0)) return null;
        const find = name => f.rows.filter(row => String(row[nameCol]) === name.trim());
        const a = find(q[1]), b = find(q[2]);
        if (a.length !== 1 || b.length !== 1 ||
            a[0][shapeCol] !== "正方形" || b[0][shapeCol] !== "正方形") return null;
        const read = row => {
          const match = String(row[sideCol]).match(/^\s*([\d,]+)\s*公分\s*$/);
          return match ? num(match[1]) : NaN;
        };
        const x = read(a[0]), y = read(b[0]);
        if (!Number.isSafeInteger(x) || !Number.isSafeInteger(y) || x < y) return null;
        return { kind: "number", value: 4 * (x - y) };
      }

      if (/長方形/.test(p) && /四條邊合起來長/.test(p) && /短邊長幾公分/.test(p)) {
        const a = p.match(/長邊長\s*(\d+)\s*公分/);
        const b = p.match(/四條邊合起來長\s*(\d+)\s*公分/);
        if (!a || !b) return null;
        const long = num(a[1]), perimeter = num(b[1]);
        const short = perimeter / 2 - long;
        if (!Number.isSafeInteger(short) || short <= 0 || short > long) return null;
        return { kind: "number", value: short };
      }

      if (/長方形/.test(p) && /四邊/.test(p) && /四段.*合起來/.test(p)) {
        const a = p.match(/長邊長\s*(\d+)\s*公分/);
        const b = p.match(/短邊長\s*(\d+)\s*公分/);
        if (a && b) return { kind: "number", value: 2 * (num(a[1]) + num(b[1])) };
      }

      if (/正方形/.test(p) && /四條邊/.test(p) && /四段.*合起來/.test(p)) {
        m = p.match(/每邊長\s*(\d+)\s*公分/);
        if (m) return { kind: "number", value: 4 * num(m[1]) };
      }
    }

    if (r.type === "vertical") {
      const a = String(r.a).replace(/,/g, "");
      const b = String(r.b).replace(/,/g, "");
      const op = String(r.op).replace("＋", "+").replace("－", "-");
      if (!/^-?\d+(?:\.\d+)?$/.test(a) || !/^-?\d+(?:\.\d+)?$/.test(b)) return null;
      if (op === "÷") {
        if (a.includes(".") || b.includes(".")) return null;
        const x = BigInt(a), y = BigInt(b);
        if (x < 0n || y <= 0n) return null;
        const q = Number(x / y), rem = Number(x % y);
        return Number.isSafeInteger(q) && Number.isSafeInteger(rem)
          ? { kind: "numbers", values: [q, rem] } : null;
      }
      if (!["+", "-", "×"].includes(op)) return null;
      const places = s => (s.split(".")[1] || "").length;
      const scale = Math.max(places(a), places(b));
      const scaled = s => {
        const neg = s.startsWith("-");
        const [whole, frac = ""] = (neg ? s.slice(1) : s).split(".");
        const n = BigInt(whole + frac.padEnd(scale, "0"));
        return neg ? -n : n;
      };
      let v = op === "+" ? scaled(a) + scaled(b)
        : op === "-" ? scaled(a) - scaled(b)
        : scaled(a) * scaled(b);
      const digits = op === "×" ? scale * 2 : scale;
      if (a.includes(".") || b.includes(".")) {
        const negative = v < 0n;
        if (negative) v = -v;
        let text = v.toString().padStart(digits + 1, "0");
        if (digits) text = text.slice(0, -digits) + "." + text.slice(-digits);
        text = text.replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, "");
        return { kind: "decimal", value: (negative ? "-" : "") + text };
      }
      const value = Number(v);
      return Number.isSafeInteger(value) ? { kind: "number", value } : null;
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
