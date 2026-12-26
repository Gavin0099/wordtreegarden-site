// 五、六年級離線候選的獨立求解：由沒看過出題程式的一方寫成，只讀學生看得到的資料。
export function solve(block) {
  const fail = () => { throw new Error("無法辨識或資料不一致"); };
  const bi = x => {
    if (typeof x === "number" && !Number.isSafeInteger(x)) fail();
    if (!/^-?\d+$/.test(String(x))) fail();
    return BigInt(x);
  };
  const gcd = (a, b) => {
    a = a < 0n ? -a : a;
    b = b < 0n ? -b : b;
    while (b) [a, b] = [b, a % b];
    return a;
  };
  const integer = (a, b = 1n) => {
    if (b === 0n || a % b !== 0n) fail();
    const n = Number(a / b);
    if (!Number.isSafeInteger(n)) fail();
    return n;
  };
  const fraction = (a, b) => {
    if (b === 0n) fail();
    if (b < 0n) { a = -a; b = -b; }
    const g = gcd(a, b);
    return { kind: "fraction", numerator: integer(a / g), denominator: integer(b / g) };
  };
  const num = (a, b = 1n) => ({ kind: "number", value: integer(a, b) });
  const choice = (response, truth) => {
    const k = response.options?.indexOf(truth ? "對" : "不對");
    if (k == null || k < 0) fail();
    return { kind: "choice", indexes: [k] };
  };
  const fig = block?.figure;
  if (!Array.isArray(block?.items)) fail();

  let points, area2;
  if (fig?.type === "areafigure") {
    if (!Array.isArray(fig.points) || fig.points.length < 3) fail();
    points = fig.points.map(p => {
      if (!Array.isArray(p) || p.length !== 2) fail();
      return p.map(bi);
    });
    area2 = 0n;
    for (let i = 0; i < points.length; i++) {
      const [x, y] = points[i], [u, v] = points[(i + 1) % points.length];
      area2 += x * v - y * u;
    }
    if (area2 < 0n) area2 = -area2;
    if (!area2) fail();
    for (const label of fig.labels || []) {
      const a = points[label.from], b = points[label.to];
      const m = /^(\d+)\s*公分$/.exec(label.text);
      if (!a || !b || !m) fail();
      const dx = a[0] - b[0], dy = a[1] - b[1], length = bi(m[1]);
      if (dx * dx + dy * dy !== length * length) fail();
    }
  }
  if (fig?.type === "piechart") {
    if (!Array.isArray(fig.items) || fig.items.reduce((s, x) => s + bi(x.percent), 0n) !== 100n ||
        fig.items.some(x => bi(x.percent) < 0n)) fail();
  }

  return block.items.map(({ prompt: p, response: r }) => {
    if (typeof p !== "string" || !r) fail();
    let m;
    const fs = [...p.matchAll(/\[(?:(\d+)\s+)?(\d+)\/(\d+)\]/g)].map(x => {
      const d = bi(x[3]);
      if (!d) fail();
      return [bi(x[1] || "0") * d + bi(x[2]), d];
    });

    if (r.type === "fraction" && fs.length === 2) {
      const [[a, b], [c, d]] = fs;
      if (/＋|\+/.test(p)) return fraction(a * d + c * b, b * d);
      if (/用掉|剩|減|－|−/.test(p)) return fraction(a * d - c * b, b * d);
    }
    if (r.type === "choice" && fs.length === 2 && /合起來/.test(p)) {
      const [[a, b], [c, d]] = fs, sum = a * d + c * b, one = b * d;
      if (/超過\s*1\s*盒/.test(p)) return choice(r, sum > one);
      if (/不到\s*1\s*盒/.test(p)) return choice(r, sum < one);
    }
    if (r.type === "number" && (m = /有\s*(\d+)\s*顆[^，。]*，其中\s*(\d+)\s*顆/.exec(p)) && /百分之幾/.test(p))
      return num(bi(m[2]) * 100n, bi(m[1]));
    if (r.type === "number" && (m = /原價\s*(\d+)\s*元.*?打\s*(\d+)\s*折/.exec(p)))
      return num(bi(m[1]) * bi(m[2]), 10n);
    if (r.type === "choice" && /命中率比較高/.test(p)) {
      const shots = [...p.matchAll(/([^，。「」\s]+?)投\s*(\d+)\s*球進\s*(\d+)\s*球/g)];
      const who = /([^，。「」\s]+)的命中率比較高/.exec(p)?.[1];
      if (shots.length !== 2 || !who) fail();
      const a = shots[0], b = shots[1];
      if (!bi(a[2]) || !bi(b[2])) fail();
      const diff = bi(a[3]) * bi(b[2]) - bi(b[3]) * bi(a[2]);
      if (who === a[1]) return choice(r, diff > 0n);
      if (who === b[1]) return choice(r, diff < 0n);
      fail();
    }
    if (r.type === "number" && points && /面積是多少平方公分/.test(p))
      return num(area2, 2n);
    if (r.type === "number" && points && /梯形/.test(p) && /高是多少公分/.test(p)) {
      m = /面積是\s*(\d+)\s*平方公分/.exec(p);
      if (!m || points.length !== 4 || area2 !== 2n * bi(m[1])) fail();
      const [a, b, c, d] = points;
      const vx = b[0] - a[0], vy = b[1] - a[1];
      const wx = d[0] - c[0], wy = d[1] - c[1];
      if (vx * wy !== vy * wx) fail();
      const cross = vx * (c[1] - a[1]) - vy * (c[0] - a[0]);
      const sq = vx * vx + vy * vy;
      if (!sq) fail();
      let lo = 0n, hi = (cross < 0n ? -cross : cross) + 1n;
      const target = cross * cross;
      while (lo + 1n < hi) {
        const mid = (lo + hi) / 2n;
        if (mid * mid * sq <= target) lo = mid;
        else hi = mid;
      }
      if (lo * lo * sq !== target) fail();
      return num(lo);
    }
    if (r.type === "numbers" && /最簡單整數比/.test(p) && (m = /(\d+)\s*[：:]\s*(\d+)/.exec(p))) {
      const a = bi(m[1]), b = bi(m[2]), g = gcd(a, b);
      if (!g) fail();
      return { kind: "numbers", values: [integer(a / g), integer(b / g)] };
    }
    if (r.type === "number" && (m = /([^，。\s]+?)和([^，。\s]+?)依照\s*(\d+)\s*[：:]\s*(\d+)\s*分\s*(\d+).*?[。？]\s*([^，。？\s]+?)分到幾/.exec(p))) {
      const a = bi(m[3]), b = bi(m[4]), total = bi(m[5]);
      if (m[6] === m[1]) return num(total * a, a + b);
      if (m[6] === m[2]) return num(total * b, a + b);
      fail();
    }
    if (r.type === "choice" && /糖水比較甜/.test(p)) {
      const parts = [...p.matchAll(/([^，。「」\s]+?)用\s*(\d+)\s*匙糖配\s*(\d+)\s*匙水/g)];
      const who = /([^，。「」\s]+)的糖水比較甜/.exec(p)?.[1];
      if (parts.length !== 2) fail();
      const [a, b] = parts;
      const diff = bi(a[2]) * bi(b[3]) - bi(b[2]) * bi(a[3]);
      if (who === a[1]) return choice(r, diff > 0n);
      if (who === b[1]) return choice(r, diff < 0n);
      fail();
    }
    if (r.type === "number" && /每分鐘前進多少公尺/.test(p) && (m = /每小時\s*(\d+)\s*公里/.exec(p)))
      return num(bi(m[1]) * 1000n, 60n);
    if (r.type === "number" && /一共前進多少公尺/.test(p) &&
        (m = /先走路\s*(\d+)\s*分鐘.*?每分鐘走\s*(\d+)\s*公尺.*?再騎.*?\s*(\d+)\s*分鐘.*?每分鐘騎\s*(\d+)\s*公尺/.exec(p)))
      return num(bi(m[1]) * bi(m[2]) + bi(m[3]) * bi(m[4]));
    if (r.type === "choice" && /來回的平均速度/.test(p)) {
      const speeds = [...p.matchAll(/每小時\s*(\d+)\s*公里/g)].map(x => bi(x[1]));
      if (speeds.length !== 3 || !speeds[0] || !speeds[1] || !/相距\s*\d+\s*公里/.test(p)) fail();
      const [a, b, claimed] = speeds;
      return choice(r, 2n * a * b === claimed * (a + b));
    }
    if (r.type === "number" && fig?.type === "piechart") {
      const total = /調查\s*(\d+)\s*位/.exec(p);
      const selections = [...p.matchAll(/選「([^」]+)」/g)].map(x => x[1]);
      if (!total || selections.length < 1 || selections.length > 2) fail();
      const get = name => {
        const matches = fig.items.filter(x => x.label === name);
        if (matches.length !== 1) fail();
        return bi(matches[0].percent);
      };
      const a = get(selections[0]);
      if (selections.length === 1 && /有幾人/.test(p)) return num(bi(total[1]) * a, 100n);
      if (selections.length === 2 && /比選「[^」]+」的多幾人/.test(p)) {
        const diff = a - get(selections[1]);
        if (diff < 0n) fail();
        return num(bi(total[1]) * diff, 100n);
      }
    }
    if (r.type === "choice" && /走路上學的人數是[甲乙]校比較多/.test(p)) {
      m = /甲校有\s*(\d+)\s*位學生，\s*(\d+)\s*%\s*走路上學；乙校有\s*(\d+)\s*位學生，\s*(\d+)\s*%/.exec(p);
      if (!m) fail();
      const diff = bi(m[1]) * bi(m[2]) - bi(m[3]) * bi(m[4]);
      return choice(r, /人數是甲校比較多/.test(p) ? diff > 0n : diff < 0n);
    }
    fail();
  });
}