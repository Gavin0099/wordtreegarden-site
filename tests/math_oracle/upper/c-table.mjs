export function solve(block) {
  const integer = value => {
    if (typeof value === 'number') {
      return Number.isSafeInteger(value) ? value : null;
    }
    if (typeof value !== 'string' || !/^\s*-?\d[\d,]*\s*$/.test(value)) {
      return null;
    }
    const n = Number(value.trim().replace(/,/g, ''));
    return Number.isSafeInteger(n) ? n : null;
  };

  const escape = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  function tableData(figure) {
    if (!figure || figure.type !== 'table' ||
        !Array.isArray(figure.head) || !Array.isArray(figure.rows)) {
      return null;
    }
    const head = figure.head.map(String);
    const rows = figure.rows.filter(Array.isArray);
    if (new Set(head.slice(1)).size !== head.length - 1 ||
        new Set(rows.map(r => String(r[0]))).size !== rows.length) {
      return null;
    }
    return { head, rows };
  }

  function getCell(table, rowName, colName) {
    const col = table.head.indexOf(colName, 1);
    const row = table.rows.find(r => String(r[0]) === rowName);
    return col < 1 || !row ? null : integer(row[col]);
  }

  function oneRowValue(table, colName) {
    return table.rows.length === 1
      ? getCell(table, String(table.rows[0][0]), colName)
      : null;
  }

  function answerNumber(n) {
    return Number.isSafeInteger(n) ? { kind: 'number', value: n } : null;
  }

  function choice(response, indexes) {
    if (!Array.isArray(indexes) || !indexes.length ||
        (!response.multi && indexes.length !== 1)) return null;
    return { kind: 'choice', indexes };
  }

  function solveItem(item) {
    if (!item || !item.response) return null;
    const response = item.response;
    const prompt = String(item.prompt || '');
    const text = [block.context, prompt]
      .filter(x => typeof x === 'string')
      .join('。');
    const table = tableData(item.figure || block.figure);

    if (response.type === 'vertical') {
      const aText = String(response.a);
      const bText = String(response.b);
      const op = String(response.op).replace('＋', '+').replace('－', '-');

      const parse = s => {
        const m = s.trim().replace(/,/g, '').match(/^(-?)(\d+)(?:\.(\d+))?$/);
        if (!m) return null;
        return {
          n: BigInt((m[1] || '') + m[2] + (m[3] || '')),
          scale: (m[3] || '').length
        };
      };

      const a = parse(aText);
      const b = parse(bText);
      if (!a || !b) return null;

      const safe = n =>
        n >= BigInt(Number.MIN_SAFE_INTEGER) &&
        n <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(n) : null;

      if (op === '÷') {
        if (a.scale || b.scale || b.n === 0n || a.n < 0n || b.n < 0n) {
          return null;
        }
        const q = safe(a.n / b.n);
        const r = safe(a.n % b.n);
        return q === null || r === null
          ? null
          : { kind: 'numbers', values: [q, r] };
      }

      let n;
      let scale;

      if (op === '+' || op === '-') {
        scale = Math.max(a.scale, b.scale);
        const x = a.n * 10n ** BigInt(scale - a.scale);
        const y = b.n * 10n ** BigInt(scale - b.scale);
        n = op === '+' ? x + y : x - y;
      } else if (op === '×' || op === '*') {
        n = a.n * b.n;
        scale = a.scale + b.scale;
      } else {
        return null;
      }

      if (aText.includes('.') || bText.includes('.')) {
        const negative = n < 0n;
        let digits = (negative ? -n : n).toString().padStart(scale + 1, '0');
        if (scale) {
          digits = digits.slice(0, -scale) + '.' + digits.slice(-scale);
          digits = digits.replace(/0+$/, '').replace(/\.$/, '');
        }
        return { kind: 'decimal', value: (negative ? '-' : '') + digits };
      }

      const value = safe(n);
      return value === null ? null : { kind: 'number', value };
    }

    if (!table) return null;

    const cols = table.head.slice(1);
    const rowNames = table.rows.map(r => String(r[0]));
    const byLength = xs => [...xs].sort((a, b) => b.length - a.length);
    const namesPattern = xs => byLength(xs).map(escape).join('|');

    if (response.type === 'number') {
      const blanks = [];
      for (const row of table.rows) {
        for (let i = 1; i < table.head.length; i++) {
          if (String(row[i]).trim() === '□') {
            blanks.push({ row: String(row[0]), col: table.head[i] });
          }
        }
      }

      if (blanks.length === 1 && /□/.test(prompt)) {
        const { row, col } = blanks[0];
        const clauses = text.split(/[；;。]/);
        const matches = [];

        for (const clause of clauses) {
          if (!clause.includes(col)) continue;
          if (table.rows.length > 1 && !clause.includes(row)) continue;
          const after = clause.slice(clause.indexOf(col) + col.length);
          const m = after.match(/(?:有|收集)?\s*([\d,]+)\s*/);
          if (m) matches.push(integer(m[1]));
        }

        if (matches.length && matches.every(n => n !== null && n === matches[0])) {
          return answerNumber(matches[0]);
        }

        const total = text.match(
          /(?:一共(?:種了|有|收集了?|共有)?|合起來有)\s*([\d,]+)/
        );
        if (total && table.rows.length === 1) {
          const known = table.rows[0]
            .slice(1, table.head.length)
            .filter(v => String(v).trim() !== '□')
            .map(integer);
          const totalValue = integer(total[1]);
          if (totalValue !== null && known.every(n => n !== null)) {
            return answerNumber(totalValue - known.reduce((a, b) => a + b, 0));
          }
        }
        return null;
      }

      if (!cols.length || !rowNames.length) return null;
      const cp = namesPattern(cols);
      const rp = namesPattern(rowNames);

      let m = prompt.match(
        new RegExp(`(${rp})的(${cp})和(${cp})合起來[，,]?比(${cp})多`)
      );
      if (m) {
        const values = m.slice(2, 5).map(c => getCell(table, m[1], c));
        return values.every(n => n !== null)
          ? answerNumber(values[0] + values[1] - values[2])
          : null;
      }

      m = prompt.match(new RegExp(`(${rp})借的(${cp})比(${cp})多`));
      if (m) {
        const a = getCell(table, m[1], m[2]);
        const b = getCell(table, m[1], m[3]);
        return a === null || b === null ? null : answerNumber(a - b);
      }

      m = prompt.match(new RegExp(`(${cp})比(${cp})多`));
      if (m && table.rows.length === 1) {
        const a = oneRowValue(table, m[1]);
        const b = oneRowValue(table, m[2]);
        return a === null || b === null ? null : answerNumber(a - b);
      }

      m = prompt.match(
        new RegExp(`把(${cp})和(${cp})的.+?放在一起[，,]送出\\s*([\\d,]+)`)
      );
      if (m && table.rows.length === 1) {
        const a = oneRowValue(table, m[1]);
        const b = oneRowValue(table, m[2]);
        const c = integer(m[3]);
        return a === null || b === null || c === null
          ? null
          : answerNumber(a + b - c);
      }
      return null;
    }

    if (response.type === 'choice' && Array.isArray(response.options)) {
      const options = response.options.map(String);
      const cp = namesPattern(cols);
      const rp = namesPattern(rowNames);

      if (options.includes('對') && options.includes('不對') && cols.length === 2) {
        const m = prompt.match(new RegExp(
          `把(${rp})的(${cp})和(?:(${rp})的)?(${cp})相加[，,]得到\\s*([\\d,]+).*?所以(${rp})兩種.+?共有\\s*([\\d,]+)`
        ));
        if (!m) return null;

        const first = getCell(table, m[1], m[2]);
        const second = getCell(table, m[3] || m[1], m[4]);
        const actual = cols.map(c => getCell(table, m[6], c));
        const claimedSum = integer(m[5]);
        const conclusion = integer(m[7]);

        if (first === null || second === null ||
            actual.some(n => n === null) ||
            claimedSum === null || conclusion === null) {
          return null;
        }

        const correct = first + second === claimedSum &&
          actual[0] + actual[1] === conclusion;

        return choice(response, [options.indexOf(correct ? '對' : '不對')]);
      }

      let m = prompt.match(new RegExp(
        `(${cp})超過\\s*([\\d,]+).*?(${cp})也超過\\s*([\\d,]+)`
      ));
      if (m) {
        const a = integer(m[2]);
        const b = integer(m[4]);
        if (a === null || b === null) return null;
        const indexes = [];

        for (let i = 0; i < options.length; i++) {
          const x = getCell(table, options[i], m[1]);
          const y = getCell(table, options[i], m[3]);
          if (x === null || y === null) return null;
          if (x > a && y > b) indexes.push(i);
        }
        return choice(response, indexes);
      }

      if (/最多|最少/.test(prompt)) {
        let values;
        m = prompt.match(new RegExp(`哪一隊(${cp})的次數`));
        if (m) {
          values = options.map(option => getCell(table, option, m[1]));
        } else if (table.rows.length === 1) {
          values = options.map(option => oneRowValue(table, option));
        } else {
          return null;
        }
        if (values.some(n => n === null)) return null;
        const target = /最多/.test(prompt) ? Math.max(...values) : Math.min(...values);
        return choice(response, values.flatMap((n, i) => n === target ? [i] : []));
      }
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
