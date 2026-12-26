export function solve(block) {
  const fractionPattern = /\[\s*(?:(\d+)\s+)?(\d+)\s*\/\s*(\d+)\s*\]/g;

  function fractions(text) {
    return Array.from(text.matchAll(fractionPattern), m => {
      const whole = Number(m[1] || 0);
      const numerator = Number(m[2]);
      const denominator = Number(m[3]);
      return {
        whole,
        numerator,
        denominator,
        total: whole * denominator + numerator,
        index: m.index,
        end: m.index + m[0].length
      };
    }).filter(f => f.denominator > 0);
  }

  function compare(a, b) {
    const x = BigInt(a.total) * BigInt(b.denominator);
    const y = BigInt(b.total) * BigInt(a.denominator);
    return x < y ? -1 : x > y ? 1 : 0;
  }

  function choice(response, indexes) {
    indexes = [...new Set(indexes)].sort((a, b) => a - b);
    if (!response.multi && indexes.length !== 1) return null;
    return { kind: "choice", indexes };
  }

  function one(item) {
    if (!item || !item.response) return null;
    const r = item.response;
    const p = String(item.prompt || "");
    const f = item.figure || block.figure;
    const fs = fractions(p);

    if (r.type === "vertical") {
      const a = String(r.a).trim();
      const b = String(r.b).trim();
      const op = String(r.op).replace("＋", "+").replace("－", "-");
      if (!/^-?\d+(?:\.\d+)?$/.test(a) || !/^-?\d+(?:\.\d+)?$/.test(b)) return null;
      const places = Math.max((a.split(".")[1] || "").length, (b.split(".")[1] || "").length);
      const scale = 10n ** BigInt(places);
      const scaled = s => {
        const negative = s.startsWith("-");
        if (negative) s = s.slice(1);
        const [i, d = ""] = s.split(".");
        const n = BigInt(i) * scale + BigInt((d + "0".repeat(places)).slice(0, places) || "0");
        return negative ? -n : n;
      };
      const x = scaled(a), y = scaled(b);
      if (op === "÷") {
        if (places || y <= 0n || x < 0n) return null;
        return { kind: "numbers", values: [Number(x / y), Number(x % y)] };
      }
      let value, divisor;
      if (op === "+") { value = x + y; divisor = scale; }
      else if (op === "-") { value = x - y; divisor = scale; }
      else if (op === "×" || op === "*") { value = x * y; divisor = scale * scale; }
      else return null;
      if (!a.includes(".") && !b.includes(".")) return { kind: "number", value: Number(value / divisor) };
      const negative = value < 0n;
      if (negative) value = -value;
      const digits = divisor.toString().length - 1;
      const integer = value / divisor;
      const decimal = digits ? (value % divisor).toString().padStart(digits, "0").replace(/0+$/, "") : "";
      return { kind: "decimal", value: (negative && value !== 0n ? "-" : "") + integer + (decimal ? "." + decimal : "") };
    }

    if (r.type === "fraction") {
      if (/分子是雙數/.test(p) && fs.length === 2) {
        const m = p.match(/分母是\s*(\d+)/);
        if (!m) return null;
        const d = Number(m[1]);
        const candidates = [];
        for (let n = 2; n < d; n += 2) {
          const candidate = { total: n, denominator: d };
          if (compare(candidate, fs[0]) > 0 && compare(candidate, fs[1]) < 0) candidates.push(n);
        }
        return candidates.length ? { kind: "fraction", numerator: candidates[0], denominator: d } : null;
      }
      if (fs.length !== 1) return null;
      const v = fs[0];
      if (r.form === "mixed" && /帶分數/.test(p)) {
        return { kind: "fraction", whole: Math.floor(v.total / v.denominator), numerator: v.total % v.denominator, denominator: v.denominator };
      }
      if (r.form === "fraction" && /假分數/.test(p)) {
        return { kind: "fraction", numerator: v.total, denominator: v.denominator };
      }
      return null;
    }

    if (r.type === "number") {
      if (/有一個的塗色部分剛好可以用整數表示/.test(p)) {
        const whole = (block.figure?.items ?? []).filter(bar => bar.shaded % bar.of === 0);
        return whole.length === 1 ? { kind: "number", value: whole[0].shaded / whole[0].of } : null;
      }
      if (/至少需要/.test(p) && /每杯/.test(p) && fs.length === 1) {
        const count = p.match(/(\d+)\s*杯[^。]*，每杯/);
        const capacity = p.match(/每個容器最多裝\s*(\d+)\s*公升/);
        if (!count || !capacity || Number(capacity[1]) <= 0) return null;
        return { kind: "number", value: Math.ceil(Number(count[1]) * fs[0].total / (fs[0].denominator * Number(capacity[1]))) };
      }
      if (/裝滿\s*\d+\s*杯後，還剩/.test(p) && /幾個/.test(p) && fs.length === 3) {
        const count = p.match(/裝滿\s*(\d+)\s*杯/);
        if (!count || fs[0].total === 0 || compare(fs[0], fs[2]) !== 0) return null;
        const n = fs[1].total * fs[0].denominator;
        const d = fs[1].denominator * fs[0].total;
        if (n % d) return null;
        return { kind: "number", value: Number(count[1]) + n / d };
      }
      if (fs.length === 1 && /等於多少|用整數幾表示/.test(p)) {
        const v = fs[0];
        if (v.total % v.denominator === 0) return { kind: "number", value: v.total / v.denominator };
      }
      return null;
    }

    if (r.type === "choice" && Array.isArray(r.options)) {
      if (fs.length === 1 && /哪一種分數/.test(p)) {
        const v = fs[0];
        const answer = v.total < v.denominator ? "真分數" : "假分數";
        const index = r.options.indexOf(answer);
        return index < 0 ? null : choice(r, [index]);
      }
      if (fs.length === 2 && /可以寫成/.test(p) && /說得對嗎/.test(p)) {
        const answer = compare(fs[0], fs[1]) === 0 ? "對" : "不對";
        const index = r.options.indexOf(answer);
        return index < 0 ? null : choice(r, [index]);
      }
      if (f && f.type === "numberline" && /位置表示的數比較大/.test(p)) {
        const labels = (f.labels || []).filter(x => Number.isFinite(Number(x.text)));
        if (labels.length < 2 || labels[0].at === labels[1].at) return null;
        const direction = (Number(labels[1].text) - Number(labels[0].text)) / (labels[1].at - labels[0].at);
        if (!direction) return null;
        const marks = r.options.map(o => (f.marks || []).find(m => m.text === o));
        if (marks.some(m => !m)) return null;
        const values = marks.map(m => m.at * direction);
        const max = Math.max(...values);
        return choice(r, values.flatMap((v, i) => v === max ? [i] : []));
      }
      if (f && f.type === "table" && fs.length === 2 && /比.*多.*比.*少/.test(p)) {
        const indexes = [];
        for (const row of f.rows || []) {
          const values = row.flatMap(cell => fractions(String(cell)));
          if (values.length !== 1) continue;
          if (compare(values[0], fs[0]) > 0 && compare(values[0], fs[1]) < 0) {
            const index = r.options.indexOf(String(row[0]));
            if (index >= 0) indexes.push(index);
          }
        }
        return choice(r, indexes);
      }
      if (fs.length === 2 && /誰的比較長/.test(p)) {
        const c = compare(fs[0], fs[1]);
        if (!c) return null;
        const segments = [p.slice(0, fs[0].index), p.slice(fs[0].end, fs[1].index)];
        const indexes = segments.map(segment => {
          const found = r.options.map((option, i) => ({ i, pos: segment.lastIndexOf(option) })).filter(x => x.pos >= 0);
          found.sort((a, b) => b.pos - a.pos);
          return found.length ? found[0].i : -1;
        });
        if (indexes.some(i => i < 0) || indexes[0] === indexes[1]) return null;
        return choice(r, [indexes[c > 0 ? 0 : 1]]);
      }
    }
    return null;
  }

  if (!block || !Array.isArray(block.items)) return [];
  return block.items.map(item => {
    try {
      return one(item);
    } catch {
      return null;
    }
  });
}
