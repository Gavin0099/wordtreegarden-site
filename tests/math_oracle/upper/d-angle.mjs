export function solve(block) {
  const num = s => {
    const t = String(s).trim().replace(/,/g, '');
    return /^-?\d+$/.test(t) ? Number(t) : null;
  };

  const decimal = (a, b, op) => {
    const parse = x => {
      const s = String(x).trim().replace(/,/g, '');
      if (!/^-?\d+(?:\.\d+)?$/.test(s)) return null;
      const negative = s.startsWith('-');
      const [whole, fractional = ''] = (negative ? s.slice(1) : s).split('.');
      const value = BigInt(whole + fractional) * (negative ? -1n : 1n);
      return { value, scale: fractional.length };
    };
    const x = parse(a), y = parse(b);
    if (!x || !y) return null;
    let value, scale;
    if (op === '×' || op === '*') {
      value = x.value * y.value;
      scale = x.scale + y.scale;
    } else if (op === '+' || op === '＋' || op === '-' || op === '－') {
      scale = Math.max(x.scale, y.scale);
      const xv = x.value * 10n ** BigInt(scale - x.scale);
      const yv = y.value * 10n ** BigInt(scale - y.scale);
      value = op === '+' || op === '＋' ? xv + yv : xv - yv;
    } else {
      return null;
    }
    const sign = value < 0n ? '-' : '';
    let digits = (value < 0n ? -value : value).toString();
    if (scale) {
      digits = digits.padStart(scale + 1, '0');
      digits = digits.slice(0, -scale) + '.' + digits.slice(-scale);
      digits = digits.replace(/0+$/, '').replace(/\.$/, '');
    }
    return sign + digits;
  };

  const choose = (options, predicate, multi) => {
    const indexes = [];
    for (let i = 0; i < options.length; i++) {
      if (predicate(String(options[i]).trim())) indexes.push(i);
    }
    return indexes.length && (multi || indexes.length === 1)
      ? { kind: 'choice', indexes }
      : null;
  };

  const answer = item => {
    if (!item || !item.response) return null;
    const r = item.response;
    const p = String(item.prompt || '').replace(/,/g, '');
    const f = item.figure || block.figure;
    const angles = [...p.matchAll(/(\d+)\s*度/g)].map(m => Number(m[1]));

    if (r.type === 'vertical') {
      const a = String(r.a).replace(/,/g, '');
      const b = String(r.b).replace(/,/g, '');
      if (r.op === '÷') {
        const x = num(a), y = num(b);
        if (x === null || y === null || x < 0 || y <= 0) return null;
        return { kind: 'numbers', values: [Math.floor(x / y), x % y] };
      }
      const value = decimal(a, b, r.op);
      if (value === null) return null;
      if (a.includes('.') || b.includes('.')) return { kind: 'decimal', value };
      const n = Number(value);
      return Number.isSafeInteger(n) ? { kind: 'number', value: n } : null;
    }

    if (r.type === 'draw') {
      if (/畫.*角/.test(p) && angles.length === 1 &&
          angles[0] > 0 && angles[0] <= 180) {
        return { kind: 'draw', valid: true };
      }
      return null;
    }

    if (r.type === 'order' && /從小到大|由小到大|從大到小|由大到小/.test(p)) {
      if (angles.length !== r.count) return null;
      const values = angles.slice().sort((a, b) => a - b);
      if (/從大到小|由大到小/.test(p)) values.reverse();
      return { kind: 'order', values };
    }

    if (r.type === 'number') {
      let value = null;
      if (/平角分成兩個角/.test(p) && angles.length === 1) {
        value = 180 - angles[0];
      } else if (/周角分成兩個角/.test(p) && angles.length === 1) {
        value = 360 - angles[0];
      } else if (/量角器/.test(p) && f?.type === 'protractor' &&
                 Number.isFinite(f.from) && Number.isFinite(f.to)) {
        const difference = Math.abs(f.to - f.from) % 360;
        value = Math.min(difference, 360 - difference);
      } else if (/第一次轉了幾度/.test(p) && /一圈/.test(p) && angles.length === 2) {
        value = 360 - angles[0] - angles[1];
      } else if (/轉完一(?:整)?圈/.test(p) && angles.length > 0) {
        value = 360 - angles.reduce((sum, n) => sum + n, 0);
      } else if (/後來又打開了幾度/.test(p) && angles.length === 2) {
        value = angles[1] - angles[0];
      }
      return Number.isSafeInteger(value) && value >= 0
        ? { kind: 'number', value }
        : null;
    }

    if (r.type === 'numbers' && f?.type === 'numberline' &&
        /相差/.test(p) && Array.isArray(f.labels) && Array.isArray(f.marks)) {
      const labels = f.labels.map(x => ({ at: x.at, value: num(x.text) }))
        .filter(x => Number.isFinite(x.at) && x.value !== null);
      if (labels.length < 2 || labels[0].at === labels[1].at) return null;
      const step = (labels[1].value - labels[0].value) /
        (labels[1].at - labels[0].at);
      if (!labels.every(x => x.value === labels[0].value + (x.at - labels[0].at) * step)) {
        return null;
      }
      const match = p.match(/依序寫出(.+?)各表示/);
      if (!match) return null;
      const names = match[1].split(/[、，,和與及]/).map(x => x.trim()).filter(Boolean);
      if (names.length !== 2) return null;
      const marks = names.map(name => f.marks.filter(x => String(x.text).trim() === name));
      if (marks.some(x => x.length !== 1 || !Number.isFinite(x[0].at))) return null;
      const values = marks.map(x => labels[0].value + (x[0].at - labels[0].at) * step);
      values.push(Math.abs(values[0] - values[1]));
      return values.every(Number.isSafeInteger) && r.units?.length === 3
        ? { kind: 'numbers', values }
        : null;
    }

    if (r.type === 'choice' && Array.isArray(r.options)) {
      if (/是哪一種角/.test(p) && angles.length === 1) {
        const n = angles[0];
        const type = n > 0 && n < 90 ? '比直角小的角'
          : n === 90 ? '直角'
          : n > 90 && n < 180 ? '比直角大、比平角小的角'
          : n === 180 ? '平角'
          : n === 360 ? '周角' : null;
        return type ? choose(r.options, x => x === type, r.multi) : null;
      }

      const bounds = p.match(/比\s*(\d+)\s*度大[、，,]\s*比\s*(\d+)\s*度小/);
      if (bounds) {
        const lo = Number(bounds[1]), hi = Number(bounds[2]);
        return choose(r.options, x => {
          const m = x.match(/^(\d+)\s*度$/);
          return !!m && Number(m[1]) > lo && Number(m[1]) < hi;
        }, r.multi);
      }

      const turns = [...p.matchAll(/(逆時針|順時針)轉(?:了)?\s*(\d+)\s*度/g)];
      if (/最後的位置/.test(p) && turns.length === 3 && /說得對嗎/.test(p)) {
        const signed = m => Number(m[2]) * (m[1] === '順時針' ? 1 : -1);
        const correct = ((signed(turns[0]) + signed(turns[1]) - signed(turns[2])) % 360 + 360) % 360 === 0;
        return choose(r.options, x => x === (correct ? '對' : '不對'), r.multi);
      }

      if (f?.type === 'table' && /原來指向/.test(p)) {
        const m = p.match(/原來指向([^，,。]+)[，,]\s*(逆時針|順時針)轉\s*(\d+)\s*度/);
        if (!m || Number(m[3]) % 90 !== 0 || !Array.isArray(f.rows)) return null;
        const mapping = new Map();
        for (const row of f.rows) {
          if (!Array.isArray(row) || row.length < 2 || mapping.has(String(row[0]))) return null;
          mapping.set(String(row[0]), String(row[1]));
        }
        let direction = m[1].trim();
        const steps = (Number(m[3]) / 90) % 4;
        for (let i = 0; i < steps; i++) {
          if (m[2] === '順時針') {
            direction = mapping.get(direction);
          } else {
            const previous = [...mapping].filter(([, next]) => next === direction);
            direction = previous.length === 1 ? previous[0][0] : undefined;
          }
          if (direction === undefined) return null;
        }
        return choose(r.options, x => x === direction, r.multi);
      }

      if (f?.type === 'table' && /各轉兩次/.test(p) && /哪個轉得較多/.test(p)) {
        const rows = Array.isArray(f.rows) ? f.rows : [];
        const mentioned = rows.filter(row =>
          Array.isArray(row) && typeof row[0] === 'string' && p.includes(row[0]));
        if (mentioned.length !== 2) return null;
        const totals = mentioned.map(row => {
          if (row.length !== 3) return null;
          const values = row.slice(1).map(x => {
            const m = String(x).match(/^\s*(\d+)\s*度\s*$/);
            return m ? Number(m[1]) : null;
          });
          return values.includes(null) ? null : values[0] + values[1];
        });
        if (totals.includes(null) || totals[0] === totals[1]) return null;
        const winner = mentioned[totals[0] > totals[1] ? 0 : 1][0];
        const difference = Math.abs(totals[0] - totals[1]);
        return choose(r.options, x => {
          const m = x.match(/^(.+?)[，,]\s*多\s*(\d+)\s*度$/);
          if (!m) return false;
          const name = m[1].trim();
          return (name === winner || (name.length === 1 && winner.endsWith(name))) &&
            Number(m[2]) === difference;
        }, r.multi);
      }
    }
    return null;
  };

  if (!block || !Array.isArray(block.items)) return [];
  return block.items.map(item => {
    try {
      return answer(item);
    } catch {
      return null;
    }
  });
}
