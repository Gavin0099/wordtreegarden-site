export function solve(block) {
  const integer = s => {
    const t = String(s).trim().replace(/,/g, '');
    return /^[+-]?\d+$/.test(t) ? Number(t) : null;
  };

  function calculate(text) {
    const tokens = String(text).replace(/,/g, '').replace(/[＋]/g, '+')
      .replace(/[－−]/g, '-').replace(/[×]/g, '*')
      .replace(/[÷]/g, '/').match(/\d+|[()+*/-]|\S/g);
    if (!tokens) return null;
    let i = 0;
    function atom() {
      if (tokens[i] === '(') {
        i++;
        const n = sum();
        if (tokens[i++] !== ')') throw 0;
        return n;
      }
      if (tokens[i] === '-') {
        i++;
        return -atom();
      }
      if (!/^\d+$/.test(tokens[i] || '')) throw 0;
      return Number(tokens[i++]);
    }
    function product() {
      let n = atom();
      while (tokens[i] === '*' || tokens[i] === '/') {
        const op = tokens[i++];
        const b = atom();
        if (op === '/' && b === 0) throw 0;
        n = op === '*' ? n * b : n / b;
      }
      return n;
    }
    function sum() {
      let n = product();
      while (tokens[i] === '+' || tokens[i] === '-') {
        const op = tokens[i++];
        const b = product();
        n = op === '+' ? n + b : n - b;
      }
      return n;
    }
    try {
      const n = sum();
      return i === tokens.length && Number.isFinite(n) ? n : null;
    } catch {
      return null;
    }
  }

  function decimalVertical(op, a, b) {
    const parse = x => {
      const m = String(x).match(/^(-?)(\d+)(?:\.(\d+))?$/);
      if (!m) return null;
      return { n: BigInt((m[1] || '') + m[2] + (m[3] || '')), scale: (m[3] || '').length };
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
    if (scale) digits = digits.slice(0, -scale) + '.' + digits.slice(-scale);
    digits = digits.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '');
    return { kind: 'decimal', value: sign + digits };
  }

  function tableValue(figure, prompt) {
    if (!figure || figure.type !== 'table' || !Array.isArray(figure.rows)) return null;
    const rows = figure.rows;
    if (/各照原來的規律/.test(prompt)) {
      const names = [...prompt.matchAll(/第[一二三四五六七八九十\d]+組/g)].map(m => m[0]);
      const target = prompt.match(/第\s*(\d+)\s*個數相差/);
      if (names.length !== 2 || !target) return null;
      const values = names.map(name => {
        const row = rows.find(r => String(r[0]) === name);
        if (!row) return null;
        const nums = row.slice(1).map(integer);
        if (nums.length < 3 || nums.some(n => n === null)) return null;
        const d = nums[1] - nums[0];
        if (!nums.every((n, i) => n === nums[0] + i * d)) return null;
        return nums[0] + (Number(target[1]) - 1) * d;
      });
      return values.includes(null) ? null : Math.abs(values[0] - values[1]);
    }
    const grid = rows.map(r => r.slice(1).map(integer));
    if (grid.length < 2 || grid.some(r => r.length !== grid[0].length)) return null;
    const known = [];
    grid.forEach((row, y) => row.forEach((v, x) => {
      if (v !== null) known.push({ x, y, v });
    }));
    let dx = null, dy = null;
    for (const a of known) for (const b of known) {
      if (a.y === b.y && a.x !== b.x) {
        const d = (b.v - a.v) / (b.x - a.x);
        if (dx !== null && dx !== d) return null;
        dx = d;
      }
      if (a.x === b.x && a.y !== b.y) {
        const d = (b.v - a.v) / (b.y - a.y);
        if (dy !== null && dy !== d) return null;
        dy = d;
      }
    }
    if (dx === null || dy === null || !known.length) return null;
    const origin = known[0].v - known[0].x * dx - known[0].y * dy;
    if (!known.every(p => p.v === origin + p.x * dx + p.y * dy)) return null;
    const at = (r, c) => origin + c * dx + r * dy;
    const comparison = prompt.match(/第\s*(\d+)\s*[排列]\s*第\s*(\d+)\s*欄.*?比第\s*(\d+)\s*[排列]同一欄/);
    if (comparison) {
      const [, r, c, base] = comparison.map(Number);
      if (r < 1 || r > grid.length || base < 1 || base > grid.length || c < 1 || c > grid[0].length) return null;
      return at(r - 1, c - 1) - at(base - 1, c - 1);
    }
    if (/□.*多少/.test(prompt)) {
      const blanks = [];
      rows.forEach((row, y) => row.slice(1).forEach((v, x) => {
        if (String(v).includes('□')) blanks.push(at(y, x));
      }));
      return blanks.length === 1 ? blanks[0] : null;
    }
    return null;
  }

  function one(item) {
    const r = item.response || {};
    const p = [block.context, item.prompt].filter(x => typeof x === 'string').join('\n');
    const figure = item.figure || block.figure;
    let m;

    if (r.type === 'vertical') {
      if (String(r.a).includes('.') || String(r.b).includes('.')) return decimalVertical(r.op, r.a, r.b);
      const a = integer(r.a), b = integer(r.b);
      if (a === null || b === null) return null;
      if (r.op === '÷') {
        if (b <= 0 || a < 0) return null;
        return { kind: 'numbers', values: [Math.floor(a / b), a % b] };
      }
      const n = calculate(`${a}${r.op}${b}`);
      return Number.isSafeInteger(n) ? { kind: 'number', value: n } : null;
    }

    if (r.type === 'number') {
      const t = tableValue(figure, p);
      if (t !== null && Number.isSafeInteger(t)) return { kind: 'number', value: t };

      m = p.match(/每天放入\s*(\d+)\s*[^，。]*[，。]\s*放了\s*(\d+)\s*天後共有\s*(\d+)[^。]*。\s*第\s*(\d+)\s*天放完後/);
      if (m) {
        const [, step, days, total, target] = m.map(Number);
        if (target > days || total - step * days < 0) return null;
        return { kind: 'number', value: total - (days - target) * step };
      }

      m = p.match(/第\s*1\s*(天|排)(?:有|完成|收集|回收)\s*(\d+)[^。]*。?[^。]*?比前一(?:天|排)多(?:完成|收集|回收)?\s*(\d+)[^。]*。\s*第\s*(\d+)\s*(?:天|排)(?:和第\s*(\d+)\s*(?:天|排))?/);
      if (m) {
        const start = Number(m[2]), step = Number(m[3]), n = Number(m[4]);
        const value = start + (n - 1) * step;
        return { kind: 'number', value: m[5] ? value + start + (Number(m[5]) - 1) * step : value };
      }

      if (/加、減、加、減/.test(p)) {
        const line = p.split('\n').pop();
        const nums = (line.match(/\d+/g) || []).map(Number);
        if (nums.length === 4 && nums[1] > nums[0] && nums[2] < nums[1] &&
            nums[3] - nums[2] === nums[1] - nums[0]) {
          return { kind: 'number', value: nums[3] + nums[2] - nums[1] };
        }
      }
      return null;
    }

    if (r.type === 'numbers' && /每次減去相同的數/.test(p)) {
      const nums = (p.split('\n').pop().match(/\d+/g) || []).map(Number);
      const count = (r.labels || r.units || []).length;
      if (nums.length >= 3 && count > 0) {
        const d = nums[1] - nums[0];
        if (d < 0 && nums.every((n, i) => n === nums[0] + i * d)) {
          return { kind: 'numbers', values: Array.from({ length: count }, (_, i) => nums[nums.length - 1] + (i + 1) * d) };
        }
      }
      return null;
    }

    if (r.type === 'choice' && Array.isArray(r.options)) {
      const options = r.options;
      let correct = null;
      m = p.match(/(\d[\d,]*)\s*([＋+\-－×*])\s*(\d[\d,]*)\s*的答案是奇數還是偶數/);
      if (m) {
        const v = calculate(m[1] + m[2] + m[3]);
        if (Number.isSafeInteger(v)) correct = options.map(o => o === (v % 2 ? '奇數' : '偶數'));
      }

      m = p.match(/(\d+)\s*和\s*(\d+)\s*都是(奇數|偶數)，所以相(加|乘)的答案是(奇數|偶數)/);
      if (m && /說得對嗎/.test(p)) {
        const a = Number(m[1]), b = Number(m[2]);
        const parity = n => n % 2 ? '奇數' : '偶數';
        const truth = parity(a) === m[3] && parity(b) === m[3] &&
          parity(m[4] === '加' ? a + b : a * b) === m[5];
        correct = options.map(o => o === (truth ? '對' : '不對'));
      }

      m = p.match(/第\s*1\s*個數是\s*(\d+)[，,]\s*之後每次(加|減)\s*(\d+).*?第\s*(\d+)\s*個數/s);
      if (m && /誰的做法正確/.test(p)) {
        const expected = Number(m[1]) + (m[2] === '加' ? 1 : -1) * Number(m[3]) * (Number(m[4]) - 1);
        correct = options.map(name => {
          const escaped = String(name).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const found = p.match(new RegExp(escaped + '[:：]\\s*先算\\s*(\\d+)\\s*×\\s*(\\d+)，再加\\s*(\\d+)'));
          return found ? Number(found[1]) * Number(found[2]) + Number(found[3]) === expected : false;
        });
      }

      if (/哪一句說明符合這列數/.test(p)) {
        const nums = (p.split('\n').pop().match(/\d+/g) || []).map(Number);
        if (nums.length >= 3) {
          const diffs = nums.slice(1).map((n, i) => n - nums[i]);
          correct = options.map(o => {
            const actions = [...String(o).matchAll(/(加|減)\s*(\d+)/g)]
              .map(x => (x[1] === '加' ? 1 : -1) * Number(x[2]));
            if (/每次都/.test(o) && actions.length === 1) return diffs.every(d => d === actions[0]);
            if (/交替/.test(o) && actions.length === 2) return diffs.every((d, i) => d === actions[i % 2]);
            return false;
          });
        }
      }
      if (correct) {
        const indexes = correct.flatMap((v, i) => v ? [i] : []);
        if (indexes.length && (r.multi || indexes.length === 1)) return { kind: 'choice', indexes };
      }
    }
    return null;
  }

  return Array.isArray(block?.items) ? block.items.map(item => {
    try { return one(item); } catch { return null; }
  }) : [];
}
