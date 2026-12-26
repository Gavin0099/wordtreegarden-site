// 五、六年級離線候選的獨立求解：由沒看過出題程式的一方只看學生題面寫成。
// 分數以兩個 BigInt 表示，所有運算都保持精確。
const abs = x => x < 0n ? -x : x;
const gcd = (a, b) => b ? gcd(b, a % b) : abs(a);
function rat(n, d = 1n) {
  if (!d) throw new Error("除以零");
  if (d < 0n) n = -n, d = -d;
  const g = gcd(n, d);
  return [n / g, d / g];
}
const add = (a, b) => rat(a[0] * b[1] + b[0] * a[1], a[1] * b[1]);
const sub = (a, b) => rat(a[0] * b[1] - b[0] * a[1], a[1] * b[1]);
const mul = (a, b) => rat(a[0] * b[0], a[1] * b[1]);
const div = (a, b) => rat(a[0] * b[1], a[1] * b[0]);
const eq = (a, b) => a[0] === b[0] && a[1] === b[1];
function num(s) {
  const m = String(s).match(/^(\d+)(?:\.(\d+))?$/);
  if (!m) throw new Error("無效數字");
  const d = 10n ** BigInt((m[2] || "").length);
  return rat(BigInt(m[1]) * d + BigInt(m[2] || 0), d);
}
function integer(a) {
  if (a[1] !== 1n || a[0] < 0n || a[0] > BigInt(Number.MAX_SAFE_INTEGER))
    throw new Error("結果不是合理的安全整數");
  return Number(a[0]);
}
const numberAnswer = a => ({ kind: "number", value: integer(a) });
function decimalAnswer(a) {
  let [n, d] = a, sign = "";
  if (n < 0n) sign = "-", n = -n;
  let t = d;
  while (t % 2n === 0n) t /= 2n;
  while (t % 5n === 0n) t /= 5n;
  if (t !== 1n) throw new Error("不是有限小數");
  let s = String(n / d), r = n % d;
  if (r) {
    s += ".";
    while (r) {
      r *= 10n;
      s += String(r / d);
      r %= d;
    }
  }
  return { kind: "decimal", value: sign + s };
}
function requireMatch(s, re) {
  const m = s.match(re);
  if (!m) throw new Error("無法解析題目");
  return m;
}
function choose(response, predicate) {
  if (!Array.isArray(response.options)) throw new Error("缺少選項");
  const indexes = [];
  response.options.forEach((s, i) => { if (predicate(s)) indexes.push(i); });
  if (indexes.length !== 1) throw new Error("正確選項不是一個");
  return { kind: "choice", indexes };
}

// 遞迴解析四則運算，依括號及運算優先順序計算。
function expression(source, vars = {}) {
  const s = source.replace(/\s/g, "").replace(/（/g, "(").replace(/）/g, ")")
    .replace(/＋/g, "+").replace(/－/g, "-").replace(/×/g, "*").replace(/÷/g, "/");
  let i = 0;
  function atom() {
    if (s[i] === "(") {
      i++;
      const v = sum();
      if (s[i++] !== ")") throw new Error("括號不完整");
      return v;
    }
    if (s[i] === "-") { i++; return mul(rat(-1n), atom()); }
    const m = s.slice(i).match(/^(?:\d+(?:\.\d+)?|[a-z])/i);
    if (!m) throw new Error("無法解析算式");
    i += m[0].length;
    if (/^[a-z]$/i.test(m[0])) {
      if (!(m[0] in vars)) throw new Error("未知變數");
      return vars[m[0]];
    }
    return num(m[0]);
  }
  function product() {
    let v = atom();
    while (s[i] === "*" || s[i] === "/") {
      const op = s[i++], b = atom();
      v = op === "*" ? mul(v, b) : div(v, b);
    }
    return v;
  }
  function sum() {
    let v = product();
    while (s[i] === "+" || s[i] === "-") {
      const op = s[i++], b = product();
      v = op === "+" ? add(v, b) : sub(v, b);
    }
    return v;
  }
  const result = sum();
  if (i !== s.length) throw new Error("算式含未知內容");
  return result;
}
function dimensions(f) {
  if (!f || f.type !== "cuboidfigure") throw new Error("缺少長方體");
  const values = [f.w, f.d, f.h].map(num);
  if (values.some(v => v[0] <= 0n)) throw new Error("尺寸不合理");
  if (f.texts) {
    if (f.texts.length !== 3) throw new Error("尺寸標示不完整");
    f.texts.forEach((s, i) => {
      const m = requireMatch(String(s), /^\s*(\d+(?:\.\d+)?)\s*\S+\s*$/);
      if (!eq(num(m[1]), values[i])) throw new Error("尺寸標示矛盾");
    });
  }
  return values;
}
function rows(f) {
  if (!f || f.type !== "table" || !Array.isArray(f.rows)) throw new Error("缺少表格");
  return f.rows;
}

export const SOLVERS = [
  {
    match: (p, f, r) => r.type === "number" && /^[\d\s（）()+＋－\-×÷*/]+[＝=]\s*[？?]\s*$/.test(p),
    solve: p => numberAnswer(expression(p.split(/[＝=]/)[0]))
  },
  {
    match: p => /買了/.test(p) && /找回/.test(p),
    solve: p => {
      const m = requireMatch(p, /一[^，。]*?\s*(\d+)\s*元[，,]一[^，。]*?\s*(\d+)\s*元。.*?買了\s*(\d+)\s*[^和，。]+和\s*(\d+)\s*[^，。]+[，,]付\s*(\d+)\s*元/);
      const [a, b, c, d, paid] = m.slice(1).map(num);
      return numberAnswer(sub(paid, add(mul(a, c), mul(b, d))));
    }
  },
  {
    match: (p, f) => f?.type === "table" && /平均每次/.test(p) && /第\s*\d+\s*次/.test(p),
    solve: (p, f) => {
      const m = requireMatch(p, /前\s*(\d+)\s*次.*?讓\s*(\d+)\s*次平均每次.*?\s*(\d+)\s*\S+?[，,]第\s*(\d+)\s*次/);
      const [previous, total, average, target] = m.slice(1).map(Number);
      const rs = rows(f);
      if (total !== previous + 1 || target !== total || rs.length !== previous)
        throw new Error("次數不一致");
      let sum = rat(0n);
      rs.forEach((row, i) => {
        if (!Array.isArray(row) || row.length !== 2 ||
            !new RegExp(`^第\\s*${i + 1}\\s*次$`).test(String(row[0])))
          throw new Error("表格次數不一致");
        sum = add(sum, num(row[1]));
      });
      return numberAnswer(sub(mul(num(total), num(average)), sum));
    }
  },
  {
    match: (p, f, r) => r.type === "choice" && /併式/.test(p) && /每個/.test(p) && /取出/.test(p),
    solve: (p, f, r) => {
      const m = requireMatch(p, /有\s*(\d+)\s*個.*?每個.*?有\s*(\d+)\s*[^和，。]+和\s*(\d+)\s*[^。]+。取出\s*(\d+)/);
      const [n, a, b, removed] = m.slice(1).map(num);
      const answer = sub(mul(n, add(a, b)), removed);
      integer(answer);
      return choose(r, s => eq(expression(s), answer));
    }
  },
  {
    match: (p, f) => f?.type === "cuboidfigure" && /表面積/.test(p) && !/沒有蓋/.test(p),
    solve: (p, f) => {
      const [w, d, h] = dimensions(f);
      return numberAnswer(mul(num(2), add(add(mul(w, d), mul(w, h)), mul(d, h))));
    }
  },
  {
    match: (p, f) => f?.type === "cuboidfigure" && /沒有蓋/.test(p) && /底部/.test(p),
    solve: (p, f) => {
      const [w, d, h] = dimensions(f);
      return numberAnswer(add(mul(w, d), mul(num(2), add(mul(w, h), mul(d, h)))));
    }
  },
  {
    match: p => /兩個一樣的長方體/.test(p) && /黏在一起/.test(p) && /表面積/.test(p),
    solve: (p, f, r) => {
      const m = requireMatch(p, /長\s*(\d+)\s*\S+?[、，,]寬\s*(\d+)\s*\S+?[、，,]高\s*(\d+)\s*\S+?。.*?兩個\s*(\d+)\s*\S+?\s*×\s*(\d+)\s*\S+?的面.*?少\s*(\d+)\s*平方/);
      const [w, d, h, a, b, claim] = m.slice(1).map(num);
      if ([w, d, h, a, b].some(v => v[0] <= 0n)) throw new Error("尺寸不合理");
      const sides = [w, d, h];
      if (!sides.some((x, i) => sides.some((y, j) => i !== j && eq(x, a) && eq(y, b))))
        throw new Error("黏合面與尺寸矛盾");
      const correct = eq(mul(num(2), mul(a, b)), claim);
      return choose(r, s => {
        if (s !== "對" && s !== "不對") throw new Error("未知選項");
        return (s === "對") === correct;
      });
    }
  },
  {
    match: (p, f, r) => r.type === "decimal" && /^\s*\d+(?:\.\d+)?\s*÷\s*\d+(?:\.\d+)?\s*[＝=]\s*[？?]\s*$/.test(p),
    solve: p => decimalAnswer(expression(p.split(/[＝=]/)[0]))
  },
  {
    match: p => /照這樣計算/.test(p) && /每.+賣多少/.test(p),
    solve: p => {
      const m = requireMatch(p, /(\d+(?:\.\d+)?)\s*(\S+?)的.+?賣\s*(\d+(?:\.\d+)?)\s*元.*?每\s*(\S+?)\s*賣多少/);
      if (m[2] !== m[4] || num(m[1])[0] <= 0n) throw new Error("單位或數量不合理");
      return numberAnswer(div(num(m[3]), num(m[1])));
    }
  },
  {
    match: (p, f, r) => f?.type === "table" && r.type === "number" && /兩個量的關係/.test(p),
    solve: (p, f) => {
      const rs = rows(f);
      if (rs.length < 3 || rs.some(row => !Array.isArray(row) || row.length !== 2))
        throw new Error("表格資料不足");
      const known = rs.filter(row => row[0] !== "？" && row[1] !== "？");
      const unknown = rs.filter(row => row[0] === "？" || row[1] === "？");
      if (known.length < 2 || unknown.length !== 1 || unknown[0][1] !== "？")
        throw new Error("未知格不明");
      const pairs = known.map(row => row.map(num)), x = num(unknown[0][0]);
      const candidates = [];
      const [a, b] = pairs[0];
      for (const kind of ["sum", "difference", "product", "ratio"]) {
        let constant;
        if (kind === "sum") constant = add(a, b);
        if (kind === "difference") constant = sub(b, a);
        if (kind === "product") constant = mul(a, b);
        if (kind === "ratio") { if (!a[0]) continue; constant = div(b, a); }
        const valid = pairs.every(([u, v]) => {
          if (kind === "sum") return eq(add(u, v), constant);
          if (kind === "difference") return eq(sub(v, u), constant);
          if (kind === "product") return eq(mul(u, v), constant);
          return u[0] !== 0n && eq(div(v, u), constant);
        });
        if (!valid) continue;
        if (kind === "sum") candidates.push(sub(constant, x));
        if (kind === "difference") candidates.push(add(x, constant));
        if (kind === "product" && x[0]) candidates.push(div(constant, x));
        if (kind === "ratio") candidates.push(mul(x, constant));
      }
      if (!candidates.length || candidates.some(v => !eq(v, candidates[0])))
        throw new Error("表格關係不足以唯一確定答案");
      return numberAnswer(candidates[0]);
    }
  },
  {
    match: p => /短邊相接/.test(p) || /每兩棵樹之間/.test(p) ||
      (/火柴棒/.test(p) && /共用一根/.test(p)),
    solve: p => {
      if (/短邊相接/.test(p)) {
        const m = requireMatch(p, /可以坐\s*(\d+)\s*人.*?長邊各坐\s*(\d+)\s*人.*?短邊各坐\s*(\d+)\s*人.*?(\d+)\s*張桌子/);
        const [total, long, short, n] = m.slice(1).map(num);
        if (!eq(total, mul(num(2), add(long, short))) || n[0] <= 0n) throw new Error("桌子資料矛盾");
        return numberAnswer(add(mul(mul(num(2), long), n), mul(num(2), short)));
      }
      if (/每兩棵樹之間/.test(p)) {
        const m = requireMatch(p, /每兩棵樹之間放\s*(\d+)\s*\S+.*?種\s*(\d+)\s*棵樹/);
        const chairs = num(m[1]), trees = num(m[2]);
        if (trees[0] < trees[1]) throw new Error("樹的數量不合理");
        return numberAnswer(add(trees, mul(sub(trees, num(1)), chairs)));
      }
      const m = requireMatch(p, /(正方形|正三角形).*?排\s*(\d+)\s*個/);
      const sides = m[1] === "正方形" ? num(4) : num(3), n = num(m[2]);
      if (n[0] <= 0n) throw new Error("數量不合理");
      return numberAnswer(add(sides, mul(sub(n, num(1)), sub(sides, num(1)))));
    }
  },
  {
    match: (p, f, r) => f?.type === "table" && r.type === "choice" && /算式.*表示\s*x\s*和\s*y/.test(p),
    solve: (p, f, r) => {
      const rs = rows(f);
      if (rs.length < 2 || rs.some(row => !Array.isArray(row) || row.length !== 2))
        throw new Error("表格資料不足");
      const pairs = rs.map(row => row.map(num));
      if (pairs.every(([x]) => eq(x, pairs[0][0]))) throw new Error("x 沒有變化");
      return choose(r, s => {
        const m = requireMatch(s, /^\s*y\s*[＝=]\s*(.+)$/i);
        return pairs.every(([x, y]) => eq(expression(m[1], { x }), y));
      });
    }
  }
];
