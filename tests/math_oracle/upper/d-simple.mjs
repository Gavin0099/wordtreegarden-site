export function solve(block) {
  const normalize = s => String(s ?? "")
    .replace(/,/g, "")
    .replace(/＋/g, "+")
    .replace(/[－−]/g, "-")
    .replace(/[＊×]/g, "*")
    .replace(/÷/g, "/")
    .replace(/＝/g, "=")
    .replace(/（/g, "(")
    .replace(/）/g, ")");

  function expression(text) {
    const s = normalize(text).replace(/\s/g, "");
    if (!s || !/^[\d+*/()-]+$/.test(s)) return null;
    let i = 0;

    function primary() {
      if (s[i] === "+" || s[i] === "-") {
        const sign = s[i++] === "-" ? -1n : 1n;
        const x = primary();
        return x === null ? null : sign * x;
      }
      if (s[i] === "(") {
        i++;
        const x = sum();
        if (s[i] !== ")") return null;
        i++;
        return x;
      }
      const m = s.slice(i).match(/^\d+/);
      if (!m) return null;
      i += m[0].length;
      return BigInt(m[0]);
    }

    function product() {
      let x = primary();
      while (x !== null && (s[i] === "*" || s[i] === "/")) {
        const op = s[i++];
        const y = primary();
        if (y === null || (op === "/" && (y === 0n || x % y !== 0n))) {
          return null;
        }
        x = op === "*" ? x * y : x / y;
      }
      return x;
    }

    function sum() {
      let x = product();
      while (x !== null && (s[i] === "+" || s[i] === "-")) {
        const op = s[i++];
        const y = product();
        if (y === null) return null;
        x = op === "+" ? x + y : x - y;
      }
      return x;
    }

    const result = sum();
    return result !== null && i === s.length ? result : null;
  }

  function safeNumber(x) {
    if (x === null || x < BigInt(Number.MIN_SAFE_INTEGER) ||
        x > BigInt(Number.MAX_SAFE_INTEGER)) return null;
    return Number(x);
  }

  function numberAnswer(x) {
    const value = typeof x === "bigint" ? safeNumber(x) : x;
    return Number.isSafeInteger(value) ? { kind: "number", value } : null;
  }

  function decimalParts(value) {
    const m = normalize(value).trim().match(/^([+-]?)(\d+)(?:\.(\d+))?$/);
    if (!m) return null;
    const digits = m[3] || "";
    return {
      n: BigInt((m[1] === "-" ? "-" : "") + m[2] + digits),
      scale: digits.length
    };
  }

  function decimalText(n, scale) {
    const negative = n < 0n;
    let digits = (negative ? -n : n).toString().padStart(scale + 1, "0");
    if (scale) {
      digits = digits.slice(0, -scale) + "." + digits.slice(-scale);
      digits = digits.replace(/0+$/, "").replace(/\.$/, "");
    }
    return (negative ? "-" : "") + digits;
  }

  function vertical(response) {
    const a = decimalParts(response.a);
    const b = decimalParts(response.b);
    const op = normalize(response.op);
    if (!a || !b) return null;

    if (op === "/") {
      if (a.scale || b.scale || b.n === 0n || a.n < 0n || b.n < 0n) {
        return null;
      }
      const q = safeNumber(a.n / b.n);
      const r = safeNumber(a.n % b.n);
      return q === null || r === null
        ? null
        : { kind: "numbers", values: [q, r] };
    }

    let n;
    let scale;
    if (op === "*") {
      n = a.n * b.n;
      scale = a.scale + b.scale;
    } else if (op === "+" || op === "-") {
      scale = Math.max(a.scale, b.scale);
      const x = a.n * 10n ** BigInt(scale - a.scale);
      const y = b.n * 10n ** BigInt(scale - b.scale);
      n = op === "+" ? x + y : x - y;
    } else {
      return null;
    }

    if (String(response.a).includes(".") || String(response.b).includes(".")) {
      return { kind: "decimal", value: decimalText(n, scale) };
    }
    return numberAnswer(n);
  }

  function solveItem(item) {
    if (!item || !item.response) return null;
    const response = item.response;
    const prompt = normalize(item.prompt);
    const figure = item.figure || block.figure;

    if (response.type === "vertical") return vertical(response);

    if (response.type === "number") {
      let m = prompt.match(/^\s*(\d+(?:\s*[+*-]\s*\d+)+)\s*=\s*\(\s*\)\s*$/);
      if (m) return numberAnswer(expression(m[1]));

      m = prompt.match(/^\s*(\d+)\s*-\s*(\d+)\s*-\s*□\s*=\s*(\d+)\s*[。.?？]/);
      if (m) return numberAnswer(BigInt(m[1]) - BigInt(m[2]) - BigInt(m[3]));

      m = prompt.match(/分三批.*?分別是\s*(\d+)\s*([^\d、，。]+)[、，]\s*(\d+)\s*\2\s*和\s*(\d+)\s*\2/);
      if (m && /一共收到/.test(prompt)) {
        return numberAnswer(BigInt(m[1]) + BigInt(m[3]) + BigInt(m[4]));
      }

      m = prompt.match(/原有\s*(\d+).*?上午[^0-9]*?(\d+).*?下午[^0-9]*?(\d+).*?還剩/);
      if (m) return numberAnswer(BigInt(m[1]) - BigInt(m[2]) - BigInt(m[3]));

      if (figure?.type === "table" && Array.isArray(figure.rows)) {
        m = prompt.match(/([^，。]+?)的書合起來比([^，。]+?)少幾/);
        if (!m) {
          m = prompt.match(/([^，。]+?)兩隊合計比([^，。]+?)兩隊合計少幾/);
        }
        if (m) {
          const first = m[1].replace(/^.*[。]/, "").trim();
          const second = m[2].trim();
          const totals = [0n, 0n];
          const counts = [0, 0];
          for (const row of figure.rows) {
            if (!Array.isArray(row)) return null;
            const cells = row.map(String);
            const indexes = [cells.indexOf(first), cells.indexOf(second)];
            const values = cells
              .map(c => c.match(/^\s*(\d+)\s*\D*$/))
              .filter(Boolean);
            if (values.length !== 1) return null;
            for (let j = 0; j < 2; j++) {
              if (indexes[j] !== -1) {
                totals[j] += BigInt(values[0][1]);
                counts[j]++;
              }
            }
          }
          if (counts[0] && counts[1]) {
            return numberAnswer(totals[1] - totals[0]);
          }
        }
      }
    }

    if (response.type === "choice" && Array.isArray(response.options)) {
      const options = response.options.map(String);

      if (/整百/.test(prompt)) {
        const indexes = [];
        for (let i = 0; i < options.length; i++) {
          const m = normalize(options[i]).match(/先算\s*(\d+\s*\*\s*\d+)/);
          if (!m) return null;
          const value = expression(m[1]);
          if (value === null) return null;
          if (value !== 0n && value % 100n === 0n) indexes.push(i);
        }
        // 單選題若有多個正確選項，無法確定唯一答案。
        if (!response.multi && indexes.length !== 1) return null;
        return { kind: "choice", indexes };
      }

      if (options.includes("對") && options.includes("不對")) {
        const changed = prompt.match(
          /(\d+\s*-\s*\d+\s*-\s*\d+)\s*可以改成\s*(\d+\s*-\s*\([^()]+\))/
        );
        let correct = null;
        if (changed) {
          const left = expression(changed[1]);
          const right = expression(changed[2]);
          if (left !== null && right !== null) correct = left === right;
        } else {
          const m = prompt.match(
            /(\d+)\s*-\s*(\d+)\s*-\s*(\d+)\s*可以先算\s*(\d+)\s*\+\s*(\d+).*?用\s*(\d+)\s*減去這個和/
          );
          if (m) {
            correct = BigInt(m[1]) - BigInt(m[2]) - BigInt(m[3]) ===
              BigInt(m[6]) - (BigInt(m[4]) + BigInt(m[5]));
          }
        }
        if (correct !== null) {
          return {
            kind: "choice",
            indexes: [options.indexOf(correct ? "對" : "不對")]
          };
        }
      }
    }

    return null;
  }

  return Array.isArray(block?.items) ? block.items.map(solveItem) : [];
}
