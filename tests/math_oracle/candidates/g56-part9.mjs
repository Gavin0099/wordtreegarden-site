// 五、六年級離線候選的獨立求解：由沒看過出題程式的一方只看學生題面寫成。
const N = String.raw`(?:\d+(?:\.\d+)?|\[\s*\d+\s+\d+\s*\/\s*\d+\s*\]|\[\s*\d+\s*\/\s*\d+\s*\])`;

const gcd = (a, b) => b === 0n ? (a < 0n ? -a : a) : gcd(b, a % b);
const rat = (a, b = 1n) => {
  if (b === 0n) throw new Error("分母為零");
  if (b < 0n) [a, b] = [-a, -b];
  const g = gcd(a, b);
  return [a / g, b / g];
};
const add = ([a, b], [c, d]) => rat(a * d + c * b, b * d);
const sub = ([a, b], [c, d]) => rat(a * d - c * b, b * d);
const mul = ([a, b], [c, d]) => rat(a * c, b * d);
const div = ([a, b], [c, d]) => rat(a * d, b * c);
const cmp = ([a, b], [c, d]) => a * d < c * b ? -1 : a * d > c * b ? 1 : 0;
const parse = s => {
  s = s.trim();
  let m = s.match(/^\[\s*(\d+)\s+(\d+)\s*\/\s*(\d+)\s*\]$/);
  if (m) return add(rat(BigInt(m[1])), rat(BigInt(m[2]), BigInt(m[3])));
  m = s.match(/^\[\s*(\d+)\s*\/\s*(\d+)\s*\]$/);
  if (m) return rat(BigInt(m[1]), BigInt(m[2]));
  m = s.match(/^(\d+)(?:\.(\d+))?$/);
  if (!m) throw new Error("無法讀取數字");
  const scale = 10n ** BigInt((m[2] || "").length);
  return rat(BigInt(m[1]) * scale + BigInt(m[2] || "0"), scale);
};
const integer = q => {
  if (q[1] !== 1n || q[0] < 0n || q[0] > BigInt(Number.MAX_SAFE_INTEGER))
    throw new Error("結果不是可表示的非負整數");
  return Number(q[0]);
};
const numberAnswer = (q, response) => {
  if (response?.type !== "number") throw new Error("不支援的作答格式");
  return { kind: "number", value: integer(q) };
};
const choice = (response, test) => {
  if (response?.type !== "choice" || response.multi !== false || !Array.isArray(response.options))
    throw new Error("不支援的選擇題格式");
  const indexes = [];
  response.options.forEach((option, i) => {
    if (test(option)) indexes.push(i);
  });
  if (indexes.length !== 1) throw new Error("答案不是唯一選項");
  return { kind: "choice", indexes };
};

export const SOLVERS = [
  {
    match: p => /哪一個單位最合理/.test(p) && /面積|重量/.test(p),
    solve: (p, figure, response) => {
      // 將各單位換成平方公尺或公斤，再檢查物件的合理大小。
      const m = p.match(new RegExp(`大約是\\s*(${N})\\s*[（(]`));
      if (!m) throw new Error("缺少數量");
      const amount = parse(m[1]);
      let range, units;
      if (/面積/.test(p)) {
        units = {
          平方公分: rat(1n, 10000n), 平方公尺: rat(1n),
          公頃: rat(10000n), 平方公里: rat(1000000n)
        };
        if (/教室/.test(p)) range = [20n, 200n];
        else if (/A4|紙/.test(p)) range = [rat(1n, 100n), rat(1n, 5n)];
        else if (/球場/.test(p)) range = [100n, 2000n];
        else if (/校園|學校/.test(p)) range = [3000n, 100000n];
        else if (/臺灣/.test(p)) range = [10000000000n, 100000000000n]; // 由整合者補上：臺灣本島約 3.6 萬平方公里
        else if (/島/.test(p)) range = [100000000n, 1000000000000n];
        else if (/市/.test(p)) range = [10000000n, 2000000000n];
        else if (/桌/.test(p)) range = [rat(1n, 10n), rat(3n)];
        else throw new Error("無法判斷物件大小");
      } else {
        units = { 公克: rat(1n, 1000n), 公斤: rat(1n), 公噸: rat(1000n) };
        if (/卡車|貨車/.test(p)) range = [3000n, 100000n];
        else if (/蛋/.test(p)) range = [rat(1n, 100n), rat(1n, 4n)];
        else if (/大象/.test(p)) range = [1000n, 10000n];
        else if (/客車|汽車/.test(p)) range = [500n, 5000n];
        else if (/便當/.test(p)) range = [rat(1n, 10n), rat(3n)];
        else if (/學生|兒童/.test(p)) range = [15n, 100n];
        else throw new Error("無法判斷物件大小");
      }
      const [lo, hi] = range.map(x => typeof x === "bigint" ? rat(x) : x);
      return choice(response, option => {
        if (!(option in units)) throw new Error("不認得的單位");
        const size = mul(amount, units[option]);
        return cmp(size, lo) >= 0 && cmp(size, hi) <= 0;
      });
    }
  },
  {
    match: p => /最多可以裝滿.*還剩/.test(p),
    solve: (p, figure, response) => {
      // 以整數商求滿瓶數，再用原數量減去已裝入的量。
      const m = p.match(new RegExp(`有\\s*(${N})\\s*公升[\\s\\S]*?每瓶裝滿要\\s*(${N})\\s*公升`));
      if (!m) throw new Error("缺少容量");
      const total = parse(m[1]), bottle = parse(m[2]);
      if (cmp(bottle, rat(0n)) <= 0) throw new Error("容量不合理");
      const quotient = div(total, bottle);
      const count = quotient[0] / quotient[1];
      const remainder = sub(total, mul(rat(count), bottle));
      return choice(response, option => {
        const o = option.match(new RegExp(`^\\s*(\\d+)\\s*瓶\\s*[，,]\\s*剩\\s*(${N})\\s*公升\\s*$`));
        if (!o) throw new Error("不認得的選項");
        return BigInt(o[1]) === count && cmp(parse(o[2]), remainder) === 0;
      });
    }
  },
  {
    match: p => new RegExp(`^\\s*${N}\\s*的\\s*${N}\\s*(?:%|倍)\\s*是\\s*多少`).test(p),
    solve: (p, figure, response) => {
      // 將百分率或倍數轉成分數後相乘。
      const m = p.match(new RegExp(`^\\s*(${N})\\s*的\\s*(${N})\\s*(%|倍)\\s*是\\s*多少`));
      if (!m) throw new Error("題目格式不明");
      const factor = m[3] === "%" ? div(parse(m[2]), rat(100n)) : parse(m[2]);
      return numberAnswer(mul(parse(m[1]), factor), response);
    }
  },
  {
    match: p => /的.+是.+的\s*(?:\d|\[).+倍/.test(p) && /一共有|比.+多/.test(p),
    solve: (p, figure, response) => {
      // 先以基準者為未知數，再根據總和或差求出兩人的數量。
      const m = p.match(new RegExp(`^(.+?)的.+?是(.+?)的\\s*(${N})\\s*倍[，,]`));
      if (!m) throw new Error("無法辨識人物與倍數");
      const [, a, b, factorText] = m;
      if (a === b) throw new Error("人物矛盾");
      const factor = parse(factorText);
      let base;
      const sum = p.match(new RegExp(`一共有\\s*(${N})`));
      const difference = p.match(new RegExp(`([^，。,]+?)比([^，。,]+?)多\\s*(${N})`));
      if (sum && !difference) {
        base = div(parse(sum[1]), add(rat(1n), factor));
      } else if (difference && !sum) {
        const valueOf = name => {
          if (name === a) return factor;
          if (name === b) return rat(1n);
          throw new Error("差量中的人物不明");
        };
        const delta = sub(valueOf(difference[1]), valueOf(difference[2]));
        if (cmp(delta, rat(0n)) <= 0) throw new Error("大小關係矛盾");
        base = div(parse(difference[3]), delta);
      } else throw new Error("缺少或重複條件");
      const query = p.match(/[。！？?]\s*([^，。,！？?]+?)有幾/);
      if (!query) throw new Error("無法辨識所問人物");
      const result = query[1] === a ? mul(base, factor) :
        query[1] === b ? base : null;
      if (!result) throw new Error("所問人物不明");
      integer(base);
      integer(mul(base, factor));
      return numberAnswer(result, response);
    }
  },
  {
    match: p => /原價/.test(p) && /先[漲降]價/.test(p) && /最後的價錢/.test(p),
    solve: (p, figure, response) => {
      // 按先後順序計算兩次調價，再比較最後價格與原價。
      const m = p.match(new RegExp(
        `原價\\s*(${N})\\s*元[，,]\\s*先([漲降])價\\s*(${N})\\s*%[，,]\\s*再照([漲降])價後的價錢([漲降])價\\s*(${N})\\s*%`
      ));
      if (!m || m[2] !== m[4]) throw new Error("調價條件不明");
      const original = parse(m[1]), firstRate = div(parse(m[3]), rat(100n));
      const secondRate = div(parse(m[6]), rat(100n));
      if (cmp(original, rat(0n)) <= 0 ||
          (m[2] === "降" && cmp(firstRate, rat(1n)) > 0) ||
          (m[5] === "降" && cmp(secondRate, rat(1n)) > 0))
        throw new Error("價格或比例不合理");
      const apply = (price, direction, rate) =>
        mul(price, direction === "漲" ? add(rat(1n), rate) : sub(rat(1n), rate));
      const first = apply(original, m[2], firstRate);
      const last = apply(first, m[5], secondRate);
      const statement = p.match(/最後的價錢(?:比原價(便宜|貴)|和原價(一樣))/);
      if (!statement) throw new Error("不認得的敘述");
      const relation = cmp(last, original);
      const truth = statement[1] === "便宜" ? relation < 0 :
        statement[1] === "貴" ? relation > 0 : relation === 0;
      return choice(response, option => {
        if (option !== "對" && option !== "不對") throw new Error("不認得的選項");
        return (option === "對") === truth;
      });
    }
  }
];
