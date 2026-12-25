export function solve(block) {
  const num = s => Number(String(s).replace(/,/g, ""));
  const clockPattern = /(上午|下午|晚上|凌晨|中午)\s*(\d[\d,]*)\s*時\s*(\d[\d,]*)\s*分/g;

  function clocks(text) {
    return [...text.matchAll(clockPattern)].map(m => {
      let h = num(m[2]), minute = num(m[3]);
      if (h < 1 || h > 12 || minute > 59) return null;
      h %= 12;
      if (["下午", "晚上", "中午"].includes(m[1])) h += 12;
      return h * 60 + minute;
    });
  }

  function pair(total, units) {
    if (!Number.isSafeInteger(total) || total < 0) return null;
    if (units.join("|") === "小時|分鐘" || units.join("|") === "分|秒") {
      return { kind: "numbers", values: [Math.floor(total / 60), total % 60] };
    }
    return null;
  }

  function clockAnswer(total, units, expectedPeriod) {
    if (units.join("|") !== "時|分" || !Number.isSafeInteger(total)) return null;
    total = ((total % 1440) + 1440) % 1440;
    const h = Math.floor(total / 60);
    if (expectedPeriod === "上午" && h >= 12) return null;
    if (expectedPeriod === "下午" && (h < 12 || h >= 18)) return null;
    return { kind: "numbers", values: [h % 12 || 12, total % 60] };
  }

  function solveItem(item) {
    if (!item || !item.response || typeof item.prompt !== "string") return null;
    const p = item.prompt;
    const r = item.response;
    const figure = item.figure || block.figure;
    const n = "(\\d[\\d,]*)";
    let m;

    if (r.type === "vertical") {
      const a = String(r.a), b = String(r.b), op = r.op;
      if (!/^\d+(?:\.\d+)?$/.test(a) || !/^\d+(?:\.\d+)?$/.test(b)) return null;
      const scale = Math.max((a.split(".")[1] || "").length, (b.split(".")[1] || "").length);
      const toInt = s => BigInt(s.replace(".", "") + "0".repeat(scale - (s.split(".")[1] || "").length));
      const x = toInt(a), y = toInt(b);
      if (op === "÷") {
        if (scale || y === 0n) return null;
        const q = Number(x / y), rem = Number(x % y);
        return Number.isSafeInteger(q) && Number.isSafeInteger(rem)
          ? { kind: "numbers", values: [q, rem] } : null;
      }
      let z, places = scale;
      if (op === "+" || op === "＋") z = x + y;
      else if (op === "-" || op === "－") z = x - y;
      else if (op === "×") { z = x * y; places *= 2; }
      else return null;
      if (a.includes(".") || b.includes(".")) {
        const neg = z < 0n;
        let s = (neg ? -z : z).toString().padStart(places + 1, "0");
        if (places) s = s.slice(0, -places) + "." + s.slice(-places);
        s = s.replace(/\.?0+$/, match => match.includes(".") ? "" : match);
        return { kind: "decimal", value: (neg ? "-" : "") + s };
      }
      const value = Number(z);
      return Number.isSafeInteger(value) ? { kind: "number", value } : null;
    }

    if (r.type === "choice" && Array.isArray(r.options)) {
      m = p.match(new RegExp(n + "\\s*小時\\s*" + n + "\\s*分鐘\\s*(?:等於|＝|=)\\s*" + n + "\\s*分鐘"));
      if (m && r.options.includes("對") && r.options.includes("不對")) {
        const correct = num(m[1]) * 60 + num(m[2]) === num(m[3]);
        return { kind: "choice", indexes: [r.options.indexOf(correct ? "對" : "不對")] };
      }
      m = p.match(new RegExp("至少要做\\s*" + n + "\\s*分鐘"));
      const times = clocks(p);
      if (m && times.length === 2 && times.every(x => x !== null) && /以前或當時完成/.test(p)) {
        const limit = times[1] - times[0];
        const indexes = [];
        for (let i = 0; i < r.options.length; i++) {
          const duration = String(r.options[i]).match(new RegExp(n + "\\s*分鐘"));
          if (!duration) return null;
          const value = num(duration[1]);
          if (value >= num(m[1]) && value <= limit) indexes.push(i);
        }
        if (!r.multi && indexes.length !== 1) return null;
        return { kind: "choice", indexes };
      }
      return null;
    }

    if (figure?.type === "table" && Array.isArray(figure.rows) && r.type === "number") {
      m = p.match(/從到達(.+?)到到達(.+?)[，,]/);
      if (m) {
        const find = label => figure.rows.filter(row => String(row[0]) === label);
        const a = find(m[1]), b = find(m[2]);
        if (a.length !== 1 || b.length !== 1) return null;
        const x = clocks(String(a[0][1])), y = clocks(String(b[0][1]));
        if (x.length !== 1 || y.length !== 1 || x[0] === null || y[0] === null || y[0] < x[0]) return null;
        return { kind: "number", value: y[0] - x[0] };
      }
      if (/的時間合起來，比.+多幾分鐘/.test(p)) {
        const labels = figure.rows.map(row => String(row[0]));
        const matches = [];
        for (let i = 0; i < labels.length; i++) {
          for (let j = 0; j < labels.length; j++) {
            for (let k = 0; k < labels.length; k++) {
              if (i === j || i === k || j === k) continue;
              if (p.includes(labels[i] + "和" + labels[j] + "的時間合起來，比" + labels[k] + "多幾分鐘")) {
                matches.push([i, j, k]);
              }
            }
          }
        }
        if (matches.length !== 1) return null;
        const values = matches[0].map(i => String(figure.rows[i][1]).match(/^(\d[\d,]*)\s*分鐘$/));
        if (values.some(x => !x)) return null;
        return { kind: "number", value: num(values[0][1]) + num(values[1][1]) - num(values[2][1]) };
      }
    }

    if (r.type === "numbers" && Array.isArray(r.units)) {
      m = p.match(new RegExp("^\\s*" + n + "\\s*小時\\s*" + n + "\\s*分鐘\\s*([+＋\\-－])\\s*" + n + "\\s*小時\\s*" + n + "\\s*分鐘"));
      if (m) {
        const a = num(m[1]) * 60 + num(m[2]), b = num(m[4]) * 60 + num(m[5]);
        return pair(m[3] === "+" || m[3] === "＋" ? a + b : a - b, r.units);
      }
      m = p.match(new RegExp("^\\s*" + n + "\\s*分鐘是幾小時幾分鐘"));
      if (m) return pair(num(m[1]), r.units);
      m = p.match(new RegExp("^\\s*" + n + "\\s*秒是幾分幾秒"));
      if (m) return pair(num(m[1]), r.units);

      const times = clocks(p);
      if (times.some(x => x === null)) return null;
      if (times.length === 2 && /隔天/.test(p) && /幾小時幾分鐘/.test(p)) {
        return pair(times[1] + 1440 - times[0], r.units);
      }
      m = p.match(new RegExp("經過\\s*" + n + "\\s*分鐘"));
      if (times.length === 1 && m && /結束時是/.test(p)) {
        const period = (p.match(/結束時是(上午|下午)/) || [])[1];
        return clockAnswer(times[0] + num(m[1]), r.units, period);
      }
      const durations = [...p.matchAll(/(\d[\d,]*)\s*分鐘/g)].map(x => num(x[1]));
      if (times.length === 1 && durations.length === 2 && /開始製作是/.test(p)) {
        const period = (p.match(/開始製作是(上午|下午)/) || [])[1];
        return clockAnswer(times[0] - durations[0] - durations[1], r.units, period);
      }
    }

    if (r.type === "number") {
      m = p.match(new RegExp("^\\s*" + n + "\\s*小時\\s*" + n + "\\s*分鐘是幾分鐘"));
      if (m) return { kind: "number", value: num(m[1]) * 60 + num(m[2]) };
      m = p.match(new RegExp("^\\s*" + n + "\\s*分\\s*" + n + "\\s*秒是幾秒"));
      if (m) return { kind: "number", value: num(m[1]) * 60 + num(m[2]) };
      const times = clocks(p);
      if (times.length === 2 && times.every(x => x !== null) && /經過幾分鐘/.test(p) && times[1] >= times[0]) {
        return { kind: "number", value: times[1] - times[0] };
      }
    }
    return null;
  }

  if (!block || !Array.isArray(block.items)) return [];
  return block.items.map(item => {
    try { return solveItem(item); } catch { return null; }
  });
}
