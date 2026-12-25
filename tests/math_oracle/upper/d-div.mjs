export function solve(block) {
  const integer = s => {
    const t = String(s).replace(/,/g, '').trim();
    if (!/^\d+$/.test(t)) return null;
    const n = Number(t);
    return Number.isSafeInteger(n) ? n : null;
  };

  const div = (a, b) => {
    if (!Number.isSafeInteger(a) || !Number.isSafeInteger(b) ||
        a < 0 || b <= 0) return null;
    const q = Math.floor(a / b);
    return [q, a - q * b];
  };

  const decimalCalc = (a, b, op) => {
    const parse = x => {
      const s = String(x).replace(/,/g, '').trim();
      const m = /^([+-]?)(\d+)(?:\.(\d+))?$/.exec(s);
      if (!m) return null;
      return {
        n: BigInt((m[1] === '-' ? '-' : '') + m[2] + (m[3] || '')),
        scale: (m[3] || '').length
      };
    };
    const x = parse(a), y = parse(b);
    if (!x || !y) return null;
    let n, scale;
    if (op === '×' || op === '*') {
      n = x.n * y.n;
      scale = x.scale + y.scale;
    } else if (op === '+' || op === '＋' || op === '-' || op === '－') {
      scale = Math.max(x.scale, y.scale);
      const p = x.n * 10n ** BigInt(scale - x.scale);
      const q = y.n * 10n ** BigInt(scale - y.scale);
      n = op === '+' || op === '＋' ? p + q : p - q;
    } else return null;
    const sign = n < 0n ? '-' : '';
    let digits = (n < 0n ? -n : n).toString().padStart(scale + 1, '0');
    if (scale) {
      digits = digits.slice(0, -scale) + '.' + digits.slice(-scale);
      digits = digits.replace(/0+$/, '').replace(/\.$/, '');
    }
    return sign + digits;
  };

  const num = String.raw`(\d[\d,]*)`;
  const division = new RegExp(num + String.raw`\s*(?:÷|除以)\s*` + num);
  const per = new RegExp(String.raw`每\s*` + num);
  const matches = (text, re) => text.match(re);

  function solveItem(item) {
    if (!item || !item.response) return null;
    const r = item.response;
    const p = String(item.prompt || '').replace(/[０-９]/g, c =>
      String.fromCharCode(c.charCodeAt(0) - 0xfee0)
    );
    const figure = item.figure || block.figure;

    if (r.type === 'vertical') {
      const op = r.op;
      if (op === '÷') {
        const result = div(integer(r.a), integer(r.b));
        return result ? { kind: 'numbers', values: result } : null;
      }
      const result = decimalCalc(r.a, r.b, op);
      if (result === null) return null;
      if (String(r.a).includes('.') || String(r.b).includes('.')) {
        return { kind: 'decimal', value: result };
      }
      const value = Number(result);
      return Number.isSafeInteger(value) ? { kind: 'number', value } : null;
    }

    if (r.type === 'numbers' && Array.isArray(r.labels) &&
        r.labels.includes('商') && r.labels.includes('餘數')) {
      const m = matches(p, division);
      if (!m) return null;
      const result = div(integer(m[1]), integer(m[2]));
      if (!result || r.labels.some(x => x !== '商' && x !== '餘數')) return null;
      return {
        kind: 'numbers',
        values: r.labels.map(x => x === '商' ? result[0] : result[1])
      };
    }

    if (r.type === 'choice' && Array.isArray(r.options)) {
      let m = p.match(new RegExp(
        num + String.raw`\s*÷\s*` + num +
        String.raw`\s*的商是\s*` + num +
        String.raw`\s*，?\s*餘數是\s*` + num
      ));
      if (m) {
        const [a, b, q, rem] = m.slice(1).map(integer);
        const actual = div(a, b);
        if (!actual) return null;
        const correct = actual[0] === q && actual[1] === rem;
        const indexes = r.options.flatMap((o, i) =>
          String(o).trim() === (correct ? '對' : '不對') ? [i] : []
        );
        return indexes.length === 1 ? { kind: 'choice', indexes } : null;
      }
      m = p.match(new RegExp(
        num + String.raw`\s*除以哪個數，?\s*商是\s*` + num +
        String.raw`\s*，?\s*餘數是\s*` + num
      ));
      if (m) {
        const [a, q, rem] = m.slice(1).map(integer);
        if ([a, q, rem].some(x => x === null)) return null;
        const indexes = r.options.flatMap((o, i) => {
          const b = integer(o);
          const result = div(a, b);
          return result && result[0] === q && result[1] === rem ? [i] : [];
        });
        return indexes.length === 1 ? { kind: 'choice', indexes } : null;
      }
      return null;
    }

    if (r.type === 'number') {
      const count = s => {
        const m = String(s).match(/^\s*(\d[\d,]*)\s*\D*$/);
        return m ? integer(m[1]) : null;
      };
      if (figure && figure.type === 'table' && Array.isArray(figure.rows)) {
        const divisorMatch = p.match(per);
        const b = divisorMatch && integer(divisorMatch[1]);
        if (!b) return null;
        const prefix = p.split('每')[0];
        const selected = figure.rows.filter(row =>
          Array.isArray(row) && row.length >= 2 &&
          row.slice(0, -1).every(cell => {
            const text = String(cell).trim();
            return text && prefix.includes(text);
          })
        );
        const values = selected.map(row => count(row[row.length - 1]));
        const expected = /合起來/.test(prefix) ? 2 : 1;
        if (values.length !== expected || values.some(v => v === null)) return null;
        const total = values.reduce((a, v) => a + v, 0);
        const result = div(total, b);
        if (!result || (/剛好/.test(p) && result[1] !== 0)) return null;
        return { kind: 'number', value: result[0] };
      }

      let m = p.match(new RegExp(
        String.raw`每\s*` + num + String.raw`[^，。]*?裝一[^，。]*，\s*裝了\s*` +
        num + String.raw`[^，。]*，\s*還剩\s*` + num
      ));
      if (m && /原來有/.test(p)) {
        const [a, b, c] = m.slice(1).map(integer);
        if ([a, b, c].some(x => x === null) || c >= a) return null;
        const value = a * b + c;
        return Number.isSafeInteger(value) ? { kind: 'number', value } : null;
      }

      m = p.match(new RegExp(
        String.raw`有\s*` + num + String.raw`[^，。]*，\s*每\s*` + num
      ));
      if (m && /最多可以裝成幾/.test(p)) {
        const result = div(integer(m[1]), integer(m[2]));
        return result ? { kind: 'number', value: result[0] } : null;
      }

      m = p.match(new RegExp(
        String.raw`有\s*` + num + String.raw`[^，。]*，\s*每輛[^，。]*最多坐\s*` + num
      ));
      if (m && /每個人都要有座位/.test(p) && /至少需要幾輛/.test(p)) {
        const result = div(integer(m[1]), integer(m[2]));
        return result ? { kind: 'number', value: result[0] + (result[1] > 0 ? 1 : 0) } : null;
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
