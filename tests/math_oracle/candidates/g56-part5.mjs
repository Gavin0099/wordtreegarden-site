// 五、六年級離線候選的獨立求解：由沒看過出題程式的一方只看學生題面寫成。
const fail = () => { throw new Error("資料不足、矛盾或無法判斷"); };
const abs = n => n < 0n ? -n : n;
const gcd = (a, b) => b === 0n ? abs(a) : gcd(b, a % b);
const rat = (n, d = 1n) => {
  if (d === 0n) fail();
  if (d < 0n) { n = -n; d = -d; }
  const g = gcd(n, d);
  return [n / g, d / g];
};
const add = (a, b) => rat(a[0] * b[1] + b[0] * a[1], a[1] * b[1]);
const sub = (a, b) => rat(a[0] * b[1] - b[0] * a[1], a[1] * b[1]);
const mul = (a, b) => rat(a[0] * b[0], a[1] * b[1]);
const div = (a, b) => rat(a[0] * b[1], a[1] * b[0]);
const cmp = (a, b) => a[0] * b[1] - b[0] * a[1];
const parseNum = s => {
  s = String(s).trim();
  let m = s.match(/^\[(?:(\d+)\s+)?(\d+)\/(\d+)\]$/);
  if (m) return rat(BigInt(m[1] || 0) * BigInt(m[3]) + BigInt(m[2]), BigInt(m[3]));
  m = s.match(/^(\d+)(?:\.(\d+))?$/);
  if (!m) fail();
  const d = 10n ** BigInt((m[2] || "").length);
  return rat(BigInt(m[1]) * d + BigInt(m[2] || 0), d);
};
const safe = n => {
  const x = Number(n);
  if (!Number.isSafeInteger(x)) fail();
  return x;
};
const positive = a => { if (a[0] <= 0n) fail(); return a; };
const nonnegative = a => { if (a[0] < 0n) fail(); return a; };
const number = a => {
  if (a[1] !== 1n) fail();
  return { kind: "number", value: safe(a[0]) };
};
const decimal = a => {
  let [n, d] = a, t = d, twos = 0, fives = 0;
  while (t % 2n === 0n) { t /= 2n; twos++; }
  while (t % 5n === 0n) { t /= 5n; fives++; }
  if (t !== 1n) fail();
  const places = Math.max(twos, fives);
  const scaled = abs(n) * (10n ** BigInt(places)) / d;
  let s = scaled.toString().padStart(places + 1, "0");
  if (places) s = (s.slice(0, -places) + "." + s.slice(-places)).replace(/\.?0+$/, "");
  return { kind: "decimal", value: (n < 0n ? "-" : "") + s };
};
const fraction = a => ({
  kind: "fraction", numerator: safe(a[0]), denominator: safe(a[1])
});
const choice = (r, predicate) => {
  if (!r || r.type !== "choice" || !Array.isArray(r.options)) fail();
  const indexes = r.options.map((o, i) => predicate(o) ? i : -1).filter(i => i >= 0);
  if (indexes.length !== 1) fail();
  return { kind: "choice", indexes };
};
const truth = (r, b) => choice(r, o => {
  if (o === "對") return b;
  if (o === "不對") return !b;
  return fail();
});
const get = (s, re) => {
  const m = s.match(re);
  if (!m) fail();
  return m;
};
const numPattern = String.raw`(?:\[(?:\d+\s+)?\d+\/\d+\]|\d+(?:\.\d+)?)`;

// 以有理數遞迴解析四則運算，並保留通常的運算順序。
const expression = input => {
  const s = input.replace(/\s+/g, "").replace(/[（]/g, "(").replace(/[）]/g, ")")
    .replace(/[＋]/g, "+").replace(/[－−]/g, "-").replace(/[×]/g, "*").replace(/[÷]/g, "/");
  let i = 0;
  const atom = () => {
    if (s[i] === "(") {
      i++;
      const v = sum();
      if (s[i++] !== ")") fail();
      return v;
    }
    const m = s.slice(i).match(/^(\[(?:\d+\s+)?\d+\/\d+\]|\d+(?:\.\d+)?)/);
    if (!m) fail();
    i += m[0].length;
    return parseNum(m[0]);
  };
  const product = () => {
    let v = atom();
    while (s[i] === "*" || s[i] === "/") {
      const op = s[i++], b = atom();
      v = op === "*" ? mul(v, b) : div(v, b);
    }
    return v;
  };
  const sum = () => {
    let v = product();
    while (s[i] === "+" || s[i] === "-") {
      const op = s[i++], b = product();
      v = op === "+" ? add(v, b) : sub(v, b);
    }
    return v;
  };
  const result = sum();
  if (i !== s.length) fail();
  return result;
};
const sides = s => {
  const m = get(s, /([三四五六七八九十]|\d+)角([柱錐])/);
  const map = { 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 };
  const n = BigInt(map[m[1]] || m[1]);
  if (n < 3n) fail();
  return [n, m[2]];
};
const solidCounts = (n, type) => type === "柱"
  ? { vertices: 2n * n, faces: n + 2n, edges: 3n * n }
  : { vertices: n + 1n, faces: n + 1n, edges: 2n * n };

export const SOLVERS = [
  {
    match: p => /三角形/.test(p) && /面積公式/.test(p) && /底是/.test(p),
    solve: p => {
      // 三角形面積等於底乘高除以二。
      const b = positive(parseNum(get(p, /底是\s*(\d+(?:\.\d+)?)/)[1]));
      const h = positive(parseNum(get(p, /高是\s*(\d+(?:\.\d+)?)/)[1]));
      return number(div(mul(b, h), rat(2n)));
    }
  },
  {
    match: p => /(?:正方形|長方形)/.test(p) && /變成原來的.*倍/.test(p) && /(?:面積|周長)會變成/.test(p),
    solve: (p, f, r) => {
      // 依變動的邊數計算面積或周長的倍率。
      const k = positive(parseNum(get(p, /變成原來的\s*(\d+)\s*倍/)[1]));
      const both = /正方形|長和寬都/.test(p);
      if (!both && !/長變成原來的.*寬不變/.test(p)) fail();
      if (/周長會變成/.test(p) && !both) fail();
      const result = /面積會變成/.test(p) && both ? mul(k, k) : k;
      return choice(r, o => {
        const m = get(o, /^\s*(\d+(?:\.\d+)?)\s*倍\s*$/);
        return cmp(parseNum(m[1]), result) === 0n;
      });
    }
  },
  {
    match: (p, f, r) => r?.type === "decimal" && /^\s*\d+(?:\.\d+)?\s*÷\s*\d+(?:\.\d+)?\s*[＝=]/.test(p),
    solve: p => {
      // 直接以有理數計算除法。
      const m = get(p, /^\s*(\d+(?:\.\d+)?)\s*÷\s*(\d+(?:\.\d+)?)/);
      return decimal(div(parseNum(m[1]), positive(parseNum(m[2]))));
    }
  },
  {
    match: (p, f, r) => r?.type === "decimal" && /平分成/.test(p),
    solve: p => {
      // 總量除以等分數得到每份的量。
      const m = get(p, /把\s*(\d+(?:\.\d+)?)[^，。]*?平分成\s*(\d+)/);
      return decimal(div(positive(parseNum(m[1])), positive(parseNum(m[2]))));
    }
  },
  {
    match: (p, f) => f?.type === "solidrow",
    solve: (p, f, r) => {
      // 根據立體的底面、側面及頂點性質逐一檢驗。
      let target;
      if (/兩個一樣.*三角形底面/.test(p) && /側面是長方形/.test(p)) target = "triprism";
      else if (/兩個一樣.*五邊形底面/.test(p) && /側面是長方形/.test(p)) target = "pentaprism";
      else if (/只有一個圓形底面/.test(p) && /頂點/.test(p)) target = "cone";
      else if (/兩個一樣大的圓形底面/.test(p)) target = "cylinder";
      else if (/沒有平平的面/.test(p)) target = "sphere";
      else if (/全部的面都是三角形/.test(p)) target = "tripyramid";
      else if (/底面是四邊形/.test(p) && /側面都是三角形/.test(p)) target = "pyramid";
      else if (/六個面都是四邊形/.test(p)) target = "cuboid";
      else fail();
      const known = new Set(["triprism", "pentaprism", "cone", "cylinder", "sphere", "tripyramid", "pyramid", "cuboid"]);
      if (!Array.isArray(f.items) || f.items.some(x => !known.has(x.solid))) fail();
      if (new Set(f.items.map(x => x.label)).size !== f.items.length) fail();
      if (r.options.length !== f.items.length || new Set(r.options).size !== r.options.length) fail();
      return choice(r, o => {
        const item = f.items.find(x => x.label === o);
        if (!item) fail();
        return item.solid === target;
      });
    }
  },
  {
    match: p => /柱體或錐體/.test(p) && /頂點/.test(p) && /面/.test(p),
    solve: (p, f, r) => {
      // 以柱體與錐體的頂點數和面數公式檢驗各選項。
      const m = get(p, /有\s*(\d+)\s*個頂點[、，,]\s*(\d+)\s*個面/);
      const v = BigInt(m[1]), faces = BigInt(m[2]);
      return choice(r, o => {
        const [n, type] = sides(o);
        if (!/^\s*(?:[三四五六七八九十]|\d+)角[柱錐]\s*$/.test(o)) fail();
        const c = solidCounts(n, type);
        return c.vertices === v && c.faces === faces;
      });
    }
  },
  {
    match: (p, f, r) => r?.type === "numbers" && /角[柱錐]模型/.test(p) && /每條邊/.test(p) && /每個頂點/.test(p),
    solve: (p, f, r) => {
      // 每個模型的邊數和頂點數乘以模型數量。
      const count = positive(parseNum(get(p, /做\s*(\d+)\s*個/)[1]));
      const [n, type] = sides(p), c = solidCounts(n, type);
      const edgeName = get(p, /每條邊用\s*\d+\s*[^，。]*?([^，。]+?)[，。]/)[1];
      const vertexName = get(p, /每個頂點用\s*\d+\s*[^，。]*?([^，。]+?)[，。]/)[1];
      const edgeAmount = BigInt(get(p, /每條邊用\s*(\d+)/)[1]);
      const vertexAmount = BigInt(get(p, /每個頂點用\s*(\d+)/)[1]);
      if (edgeAmount <= 0n || vertexAmount <= 0n || !Array.isArray(r.labels) || r.labels.length !== 2) fail();
      const values = r.labels.map(label => {
        if (edgeName.endsWith(label) && !vertexName.endsWith(label)) return safe(count[0] * c.edges * edgeAmount);
        if (vertexName.endsWith(label) && !edgeName.endsWith(label)) return safe(count[0] * c.vertices * vertexAmount);
        return fail();
      });
      if (new Set(r.labels).size !== 2) fail();
      return { kind: "numbers", values };
    }
  },
  {
    match: (p, f, r) => r?.type === "fraction" && /用分數表示/.test(p) && /[×÷]/.test(p),
    solve: p => {
      // 先算乘除，再算加減，最後約分。
      return fraction(expression(get(p, /^(.+?)[＝=]/)[1]));
    }
  },
  {
    match: (p, f, r) => r?.type === "decimal" && /全部的\s*\[/.test(p) && /還剩下/.test(p),
    solve: p => {
      // 總量扣除全部的指定比例及後來用掉的量。
      const total = positive(parseNum(get(p, new RegExp(`有\\s*(${numPattern})|(?:重|長)\\s*(${numPattern})`)).slice(1).find(Boolean)));
      const part = parseNum(get(p, /全部的\s*(\[(?:\d+\s+)?\d+\/\d+\])/)[1]);
      const used = parseNum(get(p, /又(?:喝掉|用掉)\s*(\d+(?:\.\d+)?)/)[1]);
      if (cmp(part, rat(0n)) < 0n || cmp(part, rat(1n)) > 0n || used[0] < 0n) fail();
      return decimal(nonnegative(sub(sub(total, mul(total, part)), used)));
    }
  },
  {
    match: (p, f, r) => r?.type === "choice" && /說[：「]/.test(p) && /[＝=]/.test(p) && /說得對嗎/.test(p),
    solve: (p, f, r) => {
      // 分別計算等號兩邊並比較精確值。
      const m = get(p, /「(.+?)[＝=](.+?)[。]?」/);
      return truth(r, cmp(expression(m[1]), expression(m[2].replace(/。$/, ""))) === 0n);
    }
  },
  {
    match: (p, f, r) => r?.type === "number" && /比例尺/.test(p) && /圖上距離是/.test(p) && /實際距離是多少/.test(p),
    solve: p => {
      // 圖上公分乘比例尺分母，再換算成公尺。
      const scale = positive(parseNum(get(p, /比例尺是\s*1\s*[：:]\s*(\d+)/)[1]));
      const distance = positive(parseNum(get(p, /圖上距離是\s*(\d+(?:\.\d+)?)\s*公分/)[1]));
      return number(div(mul(distance, scale), rat(100n)));
    }
  },
  {
    match: (p, f, r) => r?.type === "decimal" && /比例尺/.test(p) && /實際距離是/.test(p) && /圖上距離是多少/.test(p),
    solve: p => {
      // 實際公尺換成公分後除以比例尺分母。
      const scale = positive(parseNum(get(p, /比例尺是\s*1\s*[：:]\s*(\d+)/)[1]));
      const distance = positive(parseNum(get(p, /實際距離是\s*(\d+(?:\.\d+)?)\s*公尺/)[1]));
      return decimal(div(mul(distance, rat(100n)), scale));
    }
  },
  {
    match: (p, f, r) => r?.type === "choice" && /地圖的比例尺/.test(p) && /同一段/.test(p) && /說得對嗎/.test(p),
    solve: (p, f, r) => {
      // 同一實際距離下，比較兩張地圖的縮尺後距離。
      const scales = [...p.matchAll(/([^，。、「」\s]+)地圖的比例尺是\s*1\s*[：:]\s*(\d+)/g)];
      if (scales.length !== 2 || scales[0][1] === scales[1][1]) fail();
      const distance = positive(parseNum(get(p, /同一段\s*(\d+(?:\.\d+)?)\s*公尺/)[1]));
      const claimed = get(p, /([^，。、「」\s]+)地圖上的距離比較長/)[1];
      const i = scales.findIndex(x => x[1] === claimed);
      if (i < 0) fail();
      const a = div(distance, positive(parseNum(scales[i][2])));
      const b = div(distance, positive(parseNum(scales[1 - i][2])));
      return truth(r, cmp(a, b) > 0n);
    }
  }
];
