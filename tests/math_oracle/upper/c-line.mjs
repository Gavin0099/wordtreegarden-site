export function solve(block) {
  const parse = s => {
    if (typeof s !== 'string' && typeof s !== 'number') return null;
    s = String(s).replace(/,/g, '').trim();
    return /^-?\d+$/.test(s) ? Number(s) : null;
  };

  const line = f => {
    if (!f || f.type !== 'numberline' || !Array.isArray(f.labels)) return null;
    const labels = f.labels.map(x => ({ at: x.at, value: parse(x.text) }));
    if (labels.length < 2 || labels.some(x => !Number.isFinite(x.at) || x.value === null)) return null;
    const a = labels[0];
    const b = labels.find(x => x.at !== a.at);
    if (!b) return null;
    const delta = b.value - a.value;
    const span = b.at - a.at;
    if (!labels.every(x => (x.value - a.value) * span === (x.at - a.at) * delta)) return null;
    return {
      at: x => a.value + (x - a.at) * delta / span,
      step: delta / span,
      labels,
      marks: Array.isArray(f.marks) ? f.marks : []
    };
  };

  const number = n => Number.isSafeInteger(n) ? { kind: 'number', value: n } : null;
  const choice = (options, selected, multi) => {
    const indexes = options.flatMap((x, i) => selected.includes(x) ? [i] : []);
    return indexes.length === selected.length && (multi || indexes.length === 1)
      ? { kind: 'choice', indexes }
      : null;
  };

  return (block.items || []).map(item => {
    const p = String(item.prompt || '').replace(/,/g, '');
    const r = item.response || {};
    const f = item.figure || block.figure;
    const l = line(f);
    let m;

    if (r.type === 'vertical') {
      const a = String(r.a).replace(/,/g, '');
      const b = String(r.b).replace(/,/g, '');
      const op = String(r.op).replace('＋', '+').replace('－', '-');
      if (!/^-?\d+(?:\.\d+)?$/.test(a) || !/^-?\d+(?:\.\d+)?$/.test(b)) return null;
      if (op === '÷') {
        if (a.includes('.') || b.includes('.')) return null;
        const x = Number(a), y = Number(b);
        if (!Number.isSafeInteger(x) || !Number.isSafeInteger(y) || x < 0 || y <= 0) return null;
        return { kind: 'numbers', values: [Math.floor(x / y), x % y] };
      }
      if (!['+', '-', '×', '*'].includes(op)) return null;
      const scaleA = (a.split('.')[1] || '').length;
      const scaleB = (b.split('.')[1] || '').length;
      const x = BigInt(a.replace('.', '')), y = BigInt(b.replace('.', ''));
      let v, scale;
      if (op === '×' || op === '*') {
        v = x * y;
        scale = scaleA + scaleB;
      } else {
        scale = Math.max(scaleA, scaleB);
        const xx = x * 10n ** BigInt(scale - scaleA);
        const yy = y * 10n ** BigInt(scale - scaleB);
        v = op === '+' ? xx + yy : xx - yy;
      }
      if (a.includes('.') || b.includes('.')) {
        const sign = v < 0n ? '-' : '';
        let s = (v < 0n ? -v : v).toString().padStart(scale + 1, '0');
        if (scale) s = s.slice(0, -scale) + '.' + s.slice(-scale);
        s = s.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '');
        return { kind: 'decimal', value: sign + s };
      }
      return number(Number(v));
    }

    if (l && r.type === 'draw') {
      m = p.match(/標出\s*(-?\d+)/);
      if (!m || !/箭頭/.test(p) || !Number.isFinite(f.ticks) || !l.step) return null;
      const pos = l.labels[0].at + (Number(m[1]) - l.labels[0].value) / l.step;
      return pos >= 0 && pos <= f.ticks ? { kind: 'draw', valid: true } : null;
    }

    if (l && r.type === 'number') {
      const marks = l.marks.filter(x => x.text && p.includes(x.text));
      return marks.length === 1 ? number(l.at(marks[0].at)) : null;
    }

    if (l && r.type === 'choice') {
      const options = r.options || [];
      const marks = new Map(l.marks.map(x => [x.text, l.at(x.at)]));
      m = p.match(/從\s*(-?\d+)\s*到\s*(-?\d+)\s*相差\s*(-?\d+).*?每一格表示\s*(-?\d+)/);
      if (m) {
        const a = Number(m[1]), b = Number(m[2]), diff = Number(m[3]), step = Number(m[4]);
        const la = l.labels.find(x => x.value === a);
        const lb = l.labels.find(x => x.value === b);
        if (!la || !lb || la.at === lb.at) return null;
        const correct = Math.abs(b - a) === diff &&
          Math.abs((b - a) / (lb.at - la.at)) === step;
        return choice(options, [correct ? '對' : '不對'], r.multi);
      }
      m = p.match(/比\s*(-?\d+)\s*大.*?比\s*(-?\d+)\s*小/);
      if (m && options.every(x => marks.has(x))) {
        const lo = Number(m[1]), hi = Number(m[2]);
        return choice(options, options.filter(x => marks.get(x) > lo && marks.get(x) < hi), r.multi);
      }
      if (/相差比較多/.test(p)) {
        const segments = options.map(x => {
          const parts = x.split('到');
          return parts.length === 2 && parts.every(y => marks.has(y))
            ? Math.abs(marks.get(parts[0]) - marks.get(parts[1])) : null;
        });
        const indices = segments.flatMap((x, i) => x === null ? [] : [i]);
        if (indices.length !== 2) return null;
        const [i, j] = indices;
        if (segments[i] === segments[j]) {
          const equal = options.filter(x => /一樣多|相等/.test(x));
          return equal.length === 1 ? choice(options, equal, r.multi) : null;
        }
        return choice(options, [options[segments[i] > segments[j] ? i : j]], r.multi);
      }
      if (/比較大|較大/.test(p) && options.length && options.every(x => marks.has(x))) {
        const max = Math.max(...options.map(x => marks.get(x)));
        const selected = options.filter(x => marks.get(x) === max);
        return selected.length === 1 ? choice(options, selected, r.multi) : null;
      }
    }

    if (r.type === 'number') {
      m = p.match(/從\s*(-?\d+)\s*向([左右])移動\s*(\d+)\s*格.*?每格表示\s*(\d+)/);
      if (m) return number(Number(m[1]) + (m[2] === '右' ? 1 : -1) * Number(m[3]) * Number(m[4]));

      m = p.match(/每格表示\s*(\d+).*?從某個數.*?向([左右])移動\s*(\d+)\s*格.*?向([左右])移動\s*(\d+)\s*格.*?到達\s*(-?\d+)/);
      if (m) {
        const sign = d => d === '右' ? 1 : -1;
        return number(Number(m[6]) - Number(m[1]) * (sign(m[2]) * Number(m[3]) + sign(m[4]) * Number(m[5])));
      }

      m = p.match(/原來是\s*(\d+)\s*公尺.*?先騎了\s*(\d+)\s*公尺.*?又騎了\s*(\d+)\s*公尺/);
      if (m) return number(Number(m[1]) + Number(m[2]) + Number(m[3]));

      m = p.match(/從\s*(\d+)\s*公尺標示走到(?:前方的)?\s*(\d+)\s*公尺標示/);
      if (m) return number(Math.abs(Number(m[2]) - Number(m[1])));
    }

    if (r.type === 'choice' && /都從數線上/.test(p)) {
      m = p.match(/出發.*?。([^；;]+)[；;]([^。]+)。/);
      if (!m) return null;
      const displacement = s => {
        const moves = [...s.matchAll(/向([左右])\s*(\d+)\s*格/g)];
        if (!moves.length) return null;
        return moves.reduce((sum, x) => sum + (x[1] === '右' ? 1 : -1) * Number(x[2]), 0);
      };
      const first = m[1].trim(), second = m[2].trim();
      const nameA = first[0], nameB = second[0];
      const a = displacement(first), b = displacement(second);
      if (a === null || b === null || nameA === nameB) return null;
      const options = r.options || [];
      const selected = a === b
        ? options.filter(x => /一樣大|相等/.test(x))
        : options.filter(x => x.startsWith(a > b ? nameA : nameB) && /較大|比較大/.test(x));
      return selected.length === 1 ? choice(options, selected, r.multi) : null;
    }

    return null;
  });
}
