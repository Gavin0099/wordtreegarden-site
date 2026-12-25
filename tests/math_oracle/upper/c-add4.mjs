export function solve(block) {
  const number = value =>
    Number.isSafeInteger(value) ? { kind: 'number', value } : null;

  const parseInteger = value => {
    const s = String(value).replace(/,/g, '').trim();
    if (!/^-?\d+$/.test(s)) return null;
    const n = Number(s);
    return Number.isSafeInteger(n) ? n : null;
  };

  const decimalParts = value => {
    const s = String(value).replace(/,/g, '').trim();
    const m = /^(-?)(\d+)(?:\.(\d+))?$/.exec(s);
    if (!m) return null;
    const scale = (m[3] || '').length;
    const integer = BigInt(m[2] + (m[3] || ''));
    return { value: m[1] ? -integer : integer, scale };
  };

  const formatDecimal = (value, scale) => {
    const sign = value < 0n ? '-' : '';
    let digits = (value < 0n ? -value : value).toString();
    if (!scale) return sign + digits;
    digits = digits.padStart(scale + 1, '0');
    const whole = digits.slice(0, -scale);
    const fraction = digits.slice(-scale).replace(/0+$/, '');
    return sign + whole + (fraction ? '.' + fraction : '');
  };

  const calculate = (a, op, b) => {
    if (op === '+' || op === '＋') return a + b;
    if (op === '-' || op === '－' || op === '−') return a - b;
    if (op === '×' || op === '*') return a * b;
    return null;
  };

  const vertical = r => {
    const a = decimalParts(r.a);
    const b = decimalParts(r.b);
    if (!a || !b) return null;
    const op = r.op;
    if (op === '÷') {
      if (a.scale || b.scale || b.value === 0n || a.value < 0n || b.value < 0n) return null;
      const q = Number(a.value / b.value);
      const rem = Number(a.value % b.value);
      return Number.isSafeInteger(q) && Number.isSafeInteger(rem)
        ? { kind: 'numbers', values: [q, rem] } : null;
    }
    const isDecimal = (typeof r.a === 'string' && r.a.includes('.')) ||
      (typeof r.b === 'string' && r.b.includes('.'));
    let result, scale;
    if (op === '×' || op === '*') {
      result = a.value * b.value;
      scale = a.scale + b.scale;
    } else {
      scale = Math.max(a.scale, b.scale);
      result = calculate(
        a.value * 10n ** BigInt(scale - a.scale),
        op,
        b.value * 10n ** BigInt(scale - b.scale)
      );
    }
    if (result === null) return null;
    if (isDecimal) return { kind: 'decimal', value: formatDecimal(result, scale) };
    const n = Number(result);
    return number(n);
  };

  const nums = s => [...s.matchAll(/\d[\d,]*/g)].map(m => parseInteger(m[0]));

  const solveItem = (item, block) => {
    const r = item?.response;
    if (!r) return null;
    const p = String(item.prompt || '');
    const fig = item.figure || block.figure;
    if (r.type === 'vertical') return vertical(r);

    if (r.type === 'number') {
      let m = /([\d,]+)\s*和\s*([\d,]+)\s*各用最接近的整百表示/.exec(p);
      if (m) {
        const a = parseInteger(m[1]), b = parseInteger(m[2]);
        if (a === null || b === null) return null;
        const x = Math.floor((a + 50) / 100) * 100;
        const y = Math.floor((b + 50) / 100) * 100;
        if (p.includes('再相加')) return number(x + y);
        if (p.includes('較大的結果減較小的結果')) return number(Math.abs(x - y));
        return null;
      }

      if (fig?.type === 'table' && Array.isArray(fig.rows)) {
        if (/最多.*最少.*多幾/.test(p)) {
          const values = fig.rows.map(row => {
            const s = String(row[1] ?? '').trim();
            const match = /^([\d,]+)\s*[^\d]*$/.exec(s);
            return match ? parseInteger(match[1]) : null;
          });
          if (values.length && values.every(v => v !== null))
            return number(Math.max(...values) - Math.min(...values));
        }
        if (/合起來.*比.*多幾/.test(p)) {
          const matches = [];
          for (const row of fig.rows) {
            const label = String(row[0] ?? '');
            if (!label) continue;
            let pos = p.indexOf(label);
            while (pos !== -1) {
              matches.push({ pos, label, row });
              pos = p.indexOf(label, pos + label.length);
            }
          }
          matches.sort ( (a, b) => a.pos - b.pos || b.label.length - a.label.length );
          const unique = matches.filter((entry, i) =>
            !matches.some((other, j) => j !== i && other.pos <= entry.pos &&
              other.pos + other.label.length >= entry.pos + entry.label.length &&
              other.label.length > entry.label.length));
          if (unique.length === 3) {
            const values = unique.map(x => {
              const match = /^([\d,]+)\s*[^\d]*$/.exec(String(x.row[1] ?? '').trim());
              return match ? parseInteger(match[1]) : null;
            });
            if (values.every(v => v !== null))
              return number(values[0] + values[1] - values[2]);
          }
        }
      }

      const ns = nums(p);
      if (ns.some(v => v === null)) return null;
      if (/上午收到/.test(p) && /下午又收到/.test(p) &&
          /後來/.test(p) && /還剩下/.test(p) && ns.length === 3)
        return number(ns[0] + ns[1] - ns[2]);
      if (/原有/.test(p) && /(?:送出|取出)/.test(p) &&
          /還剩下/.test(p) && ns.length === 2)
        return number(ns[0] - ns[1]);
      if (/送出/.test(p) && /又收到/.test(p) && /現在有/.test(p) &&
          /原來有/.test(p) && ns.length === 3)
        return number(ns[2] + ns[0] - ns[1]);
      return null;
    }

    if (r.type === 'choice' && Array.isArray(r.options)) {
      const equation = /([\d,]+)\s*([+＋\-－−×*])\s*([\d,]+)\s*[=＝]\s*([\d,]+)/.exec(p);
      if (equation && /說得對嗎/.test(p)) {
        const a = parseInteger(equation[1]), b = parseInteger(equation[3]);
        const c = parseInteger(equation[4]);
        if (a === null || b === null || c === null) return null;
        const correct = calculate(a, equation[2], b) === c;
        const expected = correct ? '對' : '不對';
        const indexes = r.options.flatMap((option, i) =>
          String(option).trim() === expected ? [i] : []);
        return indexes.length === 1 ? { kind: 'choice', indexes } : null;
      }

      const route = /([^\s，。]+?)路線長\s*([\d,]+)\s*公尺[，,]\s*([^\s，。]+?)路線長\s*([\d,]+)\s*公尺/.exec(p);
      if (route && /較短/.test(p) && /少走/.test(p)) {
        const a = parseInteger(route[2]), b = parseInteger(route[4]);
        if (a === null || b === null || a === b) return null;
        const label = a < b ? route[1] : route[3];
        const diff = Math.abs(a - b);
        const indexes = r.options.flatMap((option, i) => {
          const match = /^(.+?)路線[，,]\s*少走\s*([\d,]+)\s*公尺\s*$/.exec(String(option).trim());
          return match && match[1] === label && parseInteger(match[2]) === diff ? [i] : [];
        });
        return indexes.length === 1 ? { kind: 'choice', indexes } : null;
      }
    }
    return null;
  };

  if (!block || !Array.isArray(block.items)) return [];
  return block.items.map(item => {
    try {
      return solveItem(item, block);
    } catch {
      return null;
    }
  });
}
