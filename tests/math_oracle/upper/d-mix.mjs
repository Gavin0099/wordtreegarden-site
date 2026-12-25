export function solve(block) {
  const integer = value => {
    const text = String(value).replace(/,/g, "").trim();
    if (!/^-?\d+$/.test(text)) return null;
    const n = Number(text);
    return Number.isSafeInteger(n) ? n : null;
  };

  function expression(source) {
    const text = String(source)
      .replace(/,/g, "")
      .replace(/（/g, "(")
      .replace(/）/g, ")")
      .replace(/＋/g, "+")
      .replace(/－/g, "-")
      .replace(/×/g, "*")
      .replace(/÷/g, "/")
      .replace(/\s/g, "");

    const tokens = text.match(/\d+|[()+*/-]/g);
    if (!tokens || tokens.join("") !== text) return null;
    let position = 0;

    function primary() {
      if (tokens[position] === "(") {
        position++;
        const value = sum();
        if (tokens[position++] !== ")") throw new Error();
        return value;
      }
      if (tokens[position] === "-") {
        position++;
        return -primary();
      }
      if (!/^\d+$/.test(tokens[position] || "")) throw new Error();
      return BigInt(tokens[position++]);
    }

    function product() {
      let value = primary();
      while (tokens[position] === "*" || tokens[position] === "/") {
        const op = tokens[position++];
        const right = primary();
        if (op === "*") {
          value *= right;
        } else {
          if (right === 0n || value % right !== 0n) throw new Error();
          value /= right;
        }
      }
      return value;
    }

    function sum() {
      let value = product();
      while (tokens[position] === "+" || tokens[position] === "-") {
        const op = tokens[position++];
        const right = product();
        value = op === "+" ? value + right : value - right;
      }
      return value;
    }

    try {
      const value = sum();
      if (position !== tokens.length) return null;
      const result = Number(value);
      return Number.isSafeInteger(result) ? result : null;
    } catch {
      return null;
    }
  }

  function decimalOperation(a, b, op) {
    function parse(value) {
      const match = String(value)
        .replace(/,/g, "")
        .trim()
        .match(/^(-?)(\d+)(?:\.(\d+))?$/);
      if (!match) return null;
      return {
        value: BigInt((match[1] || "") + match[2] + (match[3] || "")),
        scale: (match[3] || "").length
      };
    }

    const x = parse(a);
    const y = parse(b);
    if (!x || !y) return null;

    let value;
    let scale;
    if (op === "+" || op === "-") {
      scale = Math.max(x.scale, y.scale);
      const left = x.value * 10n ** BigInt(scale - x.scale);
      const right = y.value * 10n ** BigInt(scale - y.scale);
      value = op === "+" ? left + right : left - right;
    } else if (op === "×" || op === "*") {
      value = x.value * y.value;
      scale = x.scale + y.scale;
    } else {
      return null;
    }

    const negative = value < 0n;
    let digits = (negative ? -value : value).toString().padStart(scale + 1, "0");
    if (scale > 0) {
      digits = digits.slice(0, -scale) + "." + digits.slice(-scale);
      digits = digits.replace(/0+$/, "").replace(/\.$/, "");
    }
    return (negative ? "-" : "") + digits;
  }

  function answer(item) {
    const prompt = String(item?.prompt ?? "");
    const response = item?.response || {};
    const figure = item?.figure ?? block?.figure;
    let match;

    if (response.type === "vertical") {
      const op = String(response.op)
        .replace("＋", "+")
        .replace("－", "-")
        .replace("/", "÷");

      if (op === "÷") {
        const a = integer(response.a);
        const b = integer(response.b);
        if (a === null || b === null || a < 0 || b <= 0) return null;
        return { kind: "numbers", values: [Math.floor(a / b), a % b] };
      }

      const value = decimalOperation(response.a, response.b, op);
      if (value === null) return null;
      if (String(response.a).includes(".") || String(response.b).includes(".")) {
        return { kind: "decimal", value };
      }
      const n = integer(value);
      return n === null ? null : { kind: "number", value: n };
    }

    if (response.type === "number") {
      match = prompt.match(
        /^\s*([0-9,＋－+\-×÷*\/（）()\s]+?)\s*[＝=]\s*[（(]\s*[　\s]*[）)]/
      );
      if (match) {
        const value = expression(match[1]);
        return value === null ? null : { kind: "number", value };
      }

      match = prompt.match(
        /^\s*□\s*[＋+]\s*([\d,]+)\s*[×*]\s*([\d,]+)\s*[＝=]\s*([\d,]+)/
      );
      if (match) {
        const values = match.slice(1).map(integer);
        if (values.some(value => value === null)) return null;
        const value = values[2] - values[0] * values[1];
        return Number.isSafeInteger(value) ? { kind: "number", value } : null;
      }

      match = prompt.match(
        /整理\s*([\d,]+)\s*盒[^，。]*，每盒有\s*([\d,]+)\s*[^，。]+。送出\s*([\d,]+)/
      );
      if (match) {
        const values = match.slice(1).map(integer);
        if (values.some(value => value === null)) return null;
        const value = values[0] * values[1] - values[2];
        return Number.isSafeInteger(value) ? { kind: "number", value } : null;
      }

      match = prompt.match(
        /準備了\s*([\d,]+)\s*[^，。]+，又準備了\s*([\d,]+)\s*[^，。]+。平均分給\s*([\d,]+)\s*班/
      );
      if (match) {
        const values = match.slice(1).map(integer);
        if (values.some(value => value === null)) return null;
        const total = values[0] + values[1];
        const divisor = values[2];
        if (!Number.isSafeInteger(total) || divisor <= 0 || total % divisor !== 0) {
          return null;
        }
        return { kind: "number", value: total / divisor };
      }

      if (figure?.type === "table" && Array.isArray(figure.rows)) {
        match = prompt.match(
          /每天借出超過\s*([\d,]+)\s*[^，。]*，在\s*([\d,]+)\s*天共借出/
        );
        if (match && figure.rows.length === 1 && Array.isArray(figure.rows[0])) {
          const limit = integer(match[1]);
          const days = integer(match[2]);
          const values = figure.rows[0].slice(1).map(cell => {
            const found = String(cell).match(/^\s*([\d,]+)\s*[^\d,]*$/);
            return found ? integer(found[1]) : null;
          });
          if (
            limit !== null &&
            days !== null &&
            values.length > 0 &&
            values.every(value => value !== null)
          ) {
            const value = values
              .filter(n => n > limit)
              .reduce((sum, n) => sum + n, 0) * days;
            return Number.isSafeInteger(value) ? { kind: "number", value } : null;
          }
        }

        match = prompt.match(
          /([^，。]+?)和([^，。]+?)(上午|下午)[^，。]*合起來，比([^，。]+?)(上午|下午)[^，。]*多幾/
        );
        if (match && Array.isArray(figure.head)) {
          const labels = figure.rows
            .filter(row => Array.isArray(row) && row.length)
            .map(row => String(row[0]));
          const findLabel = text => {
            const matches = labels.filter(label => text.endsWith(label));
            return matches.length === 1 ? matches[0] : null;
          };
          const selected = [
            findLabel(match[1]),
            findLabel(match[2]),
            findLabel(match[4])
          ];
          const firstColumn = figure.head.indexOf(match[3]);
          const secondColumn = figure.head.indexOf(match[5]);

          function cellValue(label, column) {
            const rows = figure.rows.filter(
              row => Array.isArray(row) && String(row[0]) === label
            );
            if (rows.length !== 1 || column < 0 || column >= rows[0].length) {
              return null;
            }
            const found = String(rows[0][column]).match(
              /^\s*([\d,]+)\s*[^\d,]*$/
            );
            return found ? integer(found[1]) : null;
          }

          if (selected.every(label => label !== null)) {
            const values = [
              cellValue(selected[0], firstColumn),
              cellValue(selected[1], firstColumn),
              cellValue(selected[2], secondColumn)
            ];
            if (values.every(value => value !== null)) {
              const value = values[0] + values[1] - values[2];
              return Number.isSafeInteger(value) ? { kind: "number", value } : null;
            }
          }
        }
      }
    }

    if (response.type === "choice" && Array.isArray(response.options)) {
      match = prompt.match(
        /「\s*([\d,]+\s*[＋+]\s*[\d,]+\s*[×*]\s*[\d,]+)\s*要先算(加法|乘法)，答案是\s*([\d,]+)\s*[。.]?」/
      );
      if (match) {
        const actual = expression(match[1]);
        const claimed = integer(match[3]);
        if (actual === null || claimed === null) return null;
        const correct = match[2] === "乘法" && actual === claimed;
        const index = response.options.indexOf(correct ? "對" : "不對");
        return index < 0 ? null : { kind: "choice", indexes: [index] };
      }

      match = prompt.match(
        /甲方案準備\s*([\d,]+)\s*份，每份有\s*([\d,]+)\s*[^和，。]+和\s*([\d,]+)\s*[^。]+。乙方案準備\s*([\d,]+)\s*份，每份有\s*([\d,]+)\s*[^，。]+，全部另外再放\s*([\d,]+)/
      );
      if (match) {
        const values = match.slice(1).map(integer);
        if (values.some(value => value === null)) return null;
        const first = values[0] * (values[1] + values[2]);
        const second = values[3] * values[4] + values[5];
        if (!Number.isSafeInteger(first) || !Number.isSafeInteger(second)) {
          return null;
        }
        const label = first > second ? "甲方案" : first < second ? "乙方案" : "一樣多";
        const index = response.options.indexOf(label);
        return index < 0 ? null : { kind: "choice", indexes: [index] };
      }
    }

    return null;
  }

  if (!Array.isArray(block?.items)) return [];
  return block.items.map(item => {
    try {
      return answer(item);
    } catch {
      return null;
    }
  });
}
