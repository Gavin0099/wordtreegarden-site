// 五、六年級離線候選的獨立求解：由沒看過出題程式的一方只看學生題面寫成。
// 分數統一約分，所有運算皆使用 BigInt。
const abs = n => n < 0n ? -n : n;
const gcd = (a, b) => b === 0n ? abs(a) : gcd(b, a % b);
function frac(n, d = 1n) {
  if (d === 0n) throw new Error("除數為零");
  if (d < 0n) [n, d] = [-n, -d];
  const g = gcd(n, d);
  return [n / g, d / g];
}
const add = (a, b) => frac(a[0] * b[1] + b[0] * a[1], a[1] * b[1]);
const sub = (a, b) => frac(a[0] * b[1] - b[0] * a[1], a[1] * b[1]);
const mul = (a, b) => frac(a[0] * b[0], a[1] * b[1]);
const div = (a, b) => frac(a[0] * b[1], a[1] * b[0]);
const eq = (a, b) => a[0] === b[0] && a[1] === b[1];
const int = n => [n, 1n];
function bigint(x) {
  if (typeof x === "number" && !Number.isSafeInteger(x)) throw new Error("數值不精確");
  if (!/^\d+$/.test(String(x))) throw new Error("無效整數");
  return BigInt(x);
}
function num(n) {
  const x = Number(n);
  if (!Number.isSafeInteger(x) || BigInt(x) !== n) throw new Error("超出安全整數範圍");
  return x;
}
function numberAnswer(n) {
  return { kind: "number", value: num(n) };
}
function decimal(a) {
  let [n, d] = a, scale = 1n, places = 0;
  while (d !== 1n && places < 100) {
    const g = gcd(d, 10n);
    if (g === 1n) throw new Error("無法用有限小數表示");
    d /= g;
    scale *= 10n;
    places++;
  }
  if (d !== 1n) throw new Error("小數位數過多");
  const v = n * scale / a[1];
  const sign = v < 0n ? "-" : "";
  const s = abs(v).toString().padStart(places + 1, "0");
  const result = places
    ? (s.slice(0, -places) + "." + s.slice(-places)).replace(/0+$/, "").replace(/\.$/, "")
    : s;
  return { kind: "decimal", value: sign + result };
}
function choice(r, truths) {
  if (!r || !Array.isArray(r.options) || r.multi || truths.length !== r.options.length)
    throw new Error("無效選項");
  const indexes = truths.flatMap((v, i) => v ? [i] : []);
  if (indexes.length !== 1) throw new Error("答案不唯一");
  return { kind: "choice", indexes };
}
function judge(r, truth) {
  if (r?.options?.length !== 2 || r.options[0] !== "對" || r.options[1] !== "不對")
    throw new Error("不認得的選項");
  return choice(r, [truth, !truth]);
}
function capture(s, re) {
  const m = s.match(re);
  if (!m) throw new Error("資料不足或敘述不明");
  return m;
}
function integers(s) {
  return (s.match(/\d+/g) || []).map(bigint);
}

// 用遞迴下降解析四則運算，保留精確分數。
function expression(s) {
  s = s.replace(/\s/g, "").replace(/（/g, "(").replace(/）/g, ")")
    .replace(/＋/g, "+").replace(/－/g, "-").replace(/×/g, "*").replace(/÷/g, "/");
  const tokens = s.match(/\d+|[()+\-*/]/g) || [];
  if (tokens.join("") !== s) throw new Error("不認得的算式");
  let i = 0;
  function atom() {
    if (tokens[i] === "(") {
      i++;
      const x = sum();
      if (tokens[i++] !== ")") throw new Error("括號不完整");
      return x;
    }
    if (!/^\d+$/.test(tokens[i] || "")) throw new Error("算式不完整");
    return int(bigint(tokens[i++]));
  }
  function product() {
    let x = atom();
    while (tokens[i] === "*" || tokens[i] === "/") {
      const op = tokens[i++], y = atom();
      x = op === "*" ? mul(x, y) : div(x, y);
    }
    return x;
  }
  function sum() {
    let x = product();
    while (tokens[i] === "+" || tokens[i] === "-") {
      const op = tokens[i++], y = product();
      x = op === "+" ? add(x, y) : sub(x, y);
    }
    return x;
  }
  const x = sum();
  if (i !== tokens.length) throw new Error("算式不完整");
  return x;
}
function sector(f) {
  if (f?.type !== "sector") throw new Error("缺少扇形");
  const a = bigint(f.angle);
  const r = bigint(capture(String(f.radius), /^\s*(\d+)\s*公分\s*$/)[1]);
  if (a <= 0n || a > 360n || r <= 0n) throw new Error("扇形資料不合理");
  return [a, r];
}
function shape(f, name) {
  const found = f?.shapes?.filter(s => s.name === name);
  if (!found || found.length !== 1 || !Array.isArray(found[0].points))
    throw new Error("缺少圖形");
  const p = found[0].points.map(pt => {
    if (!Array.isArray(pt) || pt.length !== 2) throw new Error("座標無效");
    return pt.map(bigint);
  });
  if (p.length < 3) throw new Error("圖形無效");
  return p;
}
// 比較所有對應頂點的距離，確認整個圖形等比例放大。
function scaleSquared(a, b) {
  if (a.length !== b.length) return null;
  let ratio = null;
  for (let i = 0; i < a.length; i++) {
    for (let j = i + 1; j < a.length; j++) {
      const distance = p => (p[i][0] - p[j][0]) ** 2n + (p[i][1] - p[j][1]) ** 2n;
      const x = distance(a), y = distance(b);
      if (x === 0n || y === 0n) throw new Error("重複頂點");
      const q = frac(y, x);
      if (ratio && !eq(ratio, q)) return null;
      ratio = q;
    }
  }
  return ratio;
}

export const SOLVERS = [
  {
    match: p => /^用簡便的方法計算/.test(p),
    solve(p) {
      const x = expression(capture(p, /計算，並寫出你的作法[：:]\s*(.*?)\s*[＝=]/)[1]);
      if (x[1] !== 1n) throw new Error("結果不是整數");
      return numberAnswer(x[0]);
    }
  },
  {
    match: p => /和.+的結果一樣.*說得對嗎/.test(p),
    solve(p, f, r) {
      const m = capture(p, /「(.+?)和(.+?)的結果一樣。」/);
      return judge(r, eq(expression(m[1]), expression(m[2])));
    }
  },
  {
    match: p => /平分給.+四捨五入法取到小數/.test(p),
    solve(p) {
      const m = capture(p, /把\s*(\d+).*?平分給\s*(\d+).*?小數第([一二三\d]+)位/);
      const a = bigint(m[1]), b = bigint(m[2]);
      const k = { 一: 1, 二: 2, 三: 3 }[m[3]] ?? Number(m[3]);
      if (b === 0n || !Number.isInteger(k) || k < 0 || k > 100) throw new Error("資料無效");
      const scale = 10n ** BigInt(k);
      return decimal(frac((2n * a * scale + b) / (2n * b), scale));
    }
  },
  {
    match: (p, f) => f?.type === "table" && /表中.*各買一個.*錢/.test(p),
    solve(p, f, r) {
      const budget = bigint(capture(p, /帶\s*(\d+)\s*元/)[1]);
      const statement = capture(p, /錢(不夠|夠)/)[1];
      const col = f.head?.findIndex(x => /價錢/.test(x));
      if (col == null || col < 0 || !Array.isArray(f.rows) || f.rows.length !== 3)
        throw new Error("表格資料不足");
      const total = f.rows.reduce((s, row) => s + bigint(row[col]), 0n);
      return judge(r, (budget >= total) === (statement === "夠"));
    }
  },
  {
    match: p => /等腰三角形/.test(p) && /頂角.*底角|底角.*頂角/.test(p),
    solve(p) {
      const m = capture(p, /(底角|頂角)是\s*(\d+)\s*度.*?(頂角|底角)是/);
      const a = bigint(m[2]);
      if (a <= 0n || a >= 180n || m[1] === m[3]) throw new Error("角度無效");
      const n = m[1] === "底角" ? 180n - 2n * a : (180n - a) / 2n;
      if (n <= 0n || (m[1] === "頂角" && (180n - a) % 2n)) throw new Error("結果不合理");
      return numberAnswer(n);
    }
  },
  {
    match: p => /三根直直的.+三個邊.*三角形/.test(p),
    solve(p, f, r) {
      const m = capture(p, /用長\s*(\d+)\s*\S+?[、,]\s*(\d+)\s*\S+?和\s*(\d+)/);
      const a = m.slice(1).map(bigint).sort((x, y) => x < y ? -1 : x > y ? 1 : 0);
      if (a[0] <= 0n || !/可以圍成/.test(p)) throw new Error("敘述不明");
      return judge(r, a[0] + a[1] > a[2]);
    }
  },
  {
    match: p => /長方體.*內部長.*水深.*多少公升/.test(p) && !/放入/.test(p),
    solve(p) {
      const m = capture(p, /長\s*(\d+)\s*公分.*?寬\s*(\d+)\s*公分.*?水深\s*(\d+)\s*公分/);
      const [a, b, h] = m.slice(1).map(bigint);
      if (!a || !b || !h) throw new Error("尺寸無效");
      return decimal(frac(a * b * h, 1000n));
    }
  },
  {
    match: p => /長方體.*放入.+前.*完全浸在水中後.*體積/.test(p),
    solve(p) {
      const m = capture(p, /長\s*(\d+)\s*公分.*?寬\s*(\d+)\s*公分.*?高\s*(\d+)\s*公分.*?水深\s*(\d+)\s*公分.*?水深\s*(\d+)\s*公分/);
      const [a, b, h, before, after] = m.slice(1).map(bigint);
      if (!a || !b || !h || before <= 0n || after <= before || after > h || !/沒有溢出/.test(p))
        throw new Error("水位或尺寸無效");
      return numberAnswer(a * b * (after - before));
    }
  },
  {
    match: (p, f) => f?.type === "sector" && /扇形的面積/.test(p),
    solve(p, f) {
      if (!/3\.14/.test(p)) throw new Error("缺少圓周率");
      const [a, r] = sector(f);
      return decimal(frac(314n * r * r * a, 100n * 360n));
    }
  },
  {
    match: (p, f) => f?.type === "sector" && /扇形的周長.*說得對嗎/.test(p),
    solve(p, f, r) {
      if (!/3\.14/.test(p)) throw new Error("缺少圓周率");
      const [a, radius] = sector(f);
      const s = capture(p, /周長是\s*(\d+)(?:\.(\d+))?\s*公分/);
      const digits = s[2] || "";
      const claimed = frac(bigint(s[1] + digits), 10n ** BigInt(digits.length));
      const perimeter = add(int(2n * radius), frac(2n * 314n * radius * a, 100n * 360n));
      return judge(r, eq(perimeter, claimed));
    }
  },
  {
    match: (p, f) => f?.type === "gridfigure" && /邊長是.+對應邊長的幾倍/.test(p),
    solve(p, f) {
      const m = capture(p, /(.+?)圖的邊長是(.+?)圖對應邊長/);
      const q = scaleSquared(shape(f, m[2].slice(-1)), shape(f, m[1].slice(-1)));
      if (!q || q[0] <= q[1]) throw new Error("圖形並非放大圖");
      let k = 1n;
      while (k * k * q[1] < q[0]) k++;
      if (k * k * q[1] !== q[0]) throw new Error("倍率不是整數");
      return numberAnswer(k);
    }
  },
  {
    match: (p, f) => f?.type === "gridfigure" && /哪一個圖形是.+圖的放大圖/.test(p),
    solve(p, f, r) {
      const base = capture(p, /是(.+?)圖的放大圖/)[1];
      const a = shape(f, base);
      if (!Array.isArray(r?.options)) throw new Error("缺少選項");
      return choice(r, r.options.map(name => {
        const q = scaleSquared(a, shape(f, name));
        return q !== null && q[0] > q[1];
      }));
    }
  },
  {
    match: p => /把一個圖形放大成.*倍的放大圖.*說得對嗎/.test(p),
    solve(p, f, r) {
      const k = bigint(capture(p, /放大成\s*(\d+)\s*倍/)[1]);
      if (k <= 1n) throw new Error("放大倍率無效");
      let truth;
      if (/放大後的邊長是原來的/.test(p)) {
        truth = bigint(capture(p, /邊長是原來的\s*(\d+)\s*倍/)[1]) === k;
      } else if (/放大後的面積是原來的/.test(p)) {
        truth = bigint(capture(p, /面積是原來的\s*(\d+)\s*倍/)[1]) === k * k;
      } else {
        const m = capture(p, /放大前的一個角是\s*(\d+)\s*度，放大後對應的角(?:還)?是\s*(\d+)\s*度/);
        const a = bigint(m[1]), b = bigint(m[2]);
        if (a <= 0n || a >= 180n) throw new Error("原角度無效");
        truth = a === b;
      }
      return judge(r, truth);
    }
  }
];
