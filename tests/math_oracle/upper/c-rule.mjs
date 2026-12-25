export function solve(block) {
  const integer = s => Number(String(s).replace(/,/g, ''));
  const ordinal = s => {
    if (/^\d+$/.test(s)) return Number(s);
    const d = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
    if (s === '十') return 10;
    if (s.includes('十')) {
      const [a, b] = s.split('十');
      if ((a && !d[a]) || (b && !d[b])) return null;
      return (a ? d[a] : 1) * 10 + (b ? d[b] : 0);
    }
    return d[s] || null;
  };
  const period = a => {
    for (let p = 1; p * 2 <= a.length; p++) {
      if (a.every((x, i) => x === a[i % p])) return p;
    }
    return null;
  };
  const choose = (r, answer) => {
    const indexes = r.options.flatMap((x, i) =>
      String(x).trim() === String(answer).trim() ? [i] : []
    );
    return indexes.length === 1 ? { kind: 'choice', indexes } : null;
  };
  const num = value =>
    Number.isSafeInteger(value) ? { kind: 'number', value } : null;

  return (block.items || []).map(item => {
    const p = String(item.prompt || '');
    const r = item.response || {};
    const f = item.figure || block.figure;
    let m;

    if (r.type === 'number' && /每次都(?:增加|減少)同樣多/.test(p)) {
      const parts = p.split('\n').pop().split('、').map(x => x.trim());
      const blanks = parts.flatMap((x, i) => /^[（(]\s*[）)]$/.test(x) ? [i] : []);
      const known = parts.map((x, i) => ({
        i,
        n: /^\d[\d,]*$/.test(x) ? integer(x) : null
      })).filter(x => x.n !== null);

      if (blanks.length === 1 && known.length >= 2 && known.length + 1 === parts.length) {
        const step = (known[1].n - known[0].n) / (known[1].i - known[0].i);
        const directionOK = /增加/.test(p) ? step > 0 : step < 0;
        if (Number.isSafeInteger(step) && directionOK &&
            known.every(x => x.n === known[0].n + (x.i - known[0].i) * step)) {
          return num(known[0].n + (blanks[0] - known[0].i) * step);
        }
      }
    }

    if (r.type === 'number' && /每一組都比前一組多同樣多/.test(p)) {
      const groups = [...p.matchAll(/第\s*(\d+)\s*組[：:]\s*([^\n]+)/g)];
      const target = p.match(/第\s*(\d+)\s*組有幾個/);
      if (groups.length >= 3 && target) {
        const a = groups.map(x => ({
          i: Number(x[1]),
          n: Array.from(x[2].trim().replace(/\s/g, '')).length
        }));
        const step = (a[1].n - a[0].n) / (a[1].i - a[0].i);
        if (Number.isSafeInteger(step) && step > 0 &&
            a.every(x => x.n === a[0].n + (x.i - a[0].i) * step)) {
          return num(a[0].n + (Number(target[1]) - a[0].i) * step);
        }
      }
    }

    if (r.type === 'number') {
      const forward = p.match(
        /第([一二三四五六七八九十\d]+)天有\s*([\d,]+)[^。；;]*?[，,。；;]\s*之後每天比前一天(多|少)\s*([\d,]+)[^。]*。第([一二三四五六七八九十\d]+)天有幾/
      );
      if (forward) {
        const a = ordinal(forward[1]);
        const b = ordinal(forward[5]);
        if (a && b) {
          return num(integer(forward[2]) + (b - a) * integer(forward[4]) *
            (forward[3] === '多' ? 1 : -1));
        }
      }

      const reverse = p.match(
        /第([一二三四五六七八九十\d]+)天有一些[^。；;]*?[，,。；;]\s*之後每天(增加|減少)\s*([\d,]+)[^。]*。第([一二三四五六七八九十\d]+)天有\s*([\d,]+)[^。]*。第([一二三四五六七八九十\d]+)天有幾/
      );
      if (reverse) {
        const known = ordinal(reverse[4]);
        const target = ordinal(reverse[6]);
        if (known && target && ordinal(reverse[1]) === target) {
          return num(integer(reverse[5]) + (target - known) * integer(reverse[3]) *
            (reverse[2] === '增加' ? 1 : -1));
        }
      }
    }

    if (r.type === 'numbers' && f?.type === 'table' &&
        /前兩天共新增/.test(p) && /第二天新增後共有/.test(p)) {
      const original = p.match(/原有\s*([\d,]+)/);
      const rows = (f.rows || []).filter(x => String(x[0]).startsWith('新增'));
      const i1 = f.head?.findIndex(x => String(x).trim() === '第一天');
      const i2 = f.head?.findIndex(x => String(x).trim() === '第二天');
      if (original && rows.length === 1 && i1 >= 0 && i2 >= 0) {
        const a = String(rows[0][i1]).match(/^\s*([\d,]+)\s*\D*$/);
        const b = String(rows[0][i2]).match(/^\s*([\d,]+)\s*\D*$/);
        if (a && b) {
          const added = integer(a[1]) + integer(b[1]);
          const total = integer(original[1]) + added;
          if (Number.isSafeInteger(added) && Number.isSafeInteger(total)) {
            return { kind: 'numbers', values: [added, total] };
          }
        }
      }
    }

    if (r.type === 'choice' && Array.isArray(r.options)) {
      if (/圖形照下面的順序一直重複/.test(p)) {
        const line = p.split('\n').pop().trim();
        if (/^[^？?]+[？?]$/.test(line)) {
          const seq = Array.from(line.replace(/\s/g, '').slice(0, -1));
          const k = period(seq);
          if (k) return choose(r, seq[seq.length % k]);
        }
      }

      m = p.match(/依序做一種活動[：:]([^。]+)。.*第\s*(\d+)\s*天做哪種活動/);
      if (m) {
        const activities = m[1].split('、').map(x => x.trim());
        if (activities.length && activities.every(Boolean) && Number(m[2]) > 0) {
          return choose(r, activities[(Number(m[2]) - 1) % activities.length]);
        }
      }

      m = p.match(/([^。]+?)的第\s*(\d+)\s*個圖形是什麼/);
      if (m && f?.type === 'table') {
        const label = m[1].split('。').pop().trim();
        const rows = (f.rows || []).filter(x => String(x[0]).trim() === label);
        if (rows.length === 1) {
          const seq = rows[0].slice(1).map(String);
          const k = period(seq);
          if (k && Number(m[2]) > 0) return choose(r, seq[(Number(m[2]) - 1) % k]);
        }
      }

      m = p.match(/這列數\s*([\d,、\s]+)[，,]\s*每次都(多|少)\s*([\d,]+)/);
      if (m) {
        const parts = m[1].split('、').map(x => x.trim());
        if (parts.length >= 2 && parts.every(x => /^\d[\d,]*$/.test(x))) {
          const seq = parts.map(integer);
          const step = integer(m[3]) * (m[2] === '多' ? 1 : -1);
          if (seq.every(Number.isSafeInteger) && Number.isSafeInteger(step)) {
            return choose(r, seq.slice(1).every((x, i) => x - seq[i] === step) ? '對' : '不對');
          }
        }
      }

      m = p.match(/第一個數是\s*([\d,]+)[；;，,]\s*每次(多|少)\s*([\d,]+)/);
      if (m) {
        const start = integer(m[1]);
        const step = integer(m[3]) * (m[2] === '多' ? 1 : -1);
        if (!Number.isSafeInteger(start) || !Number.isSafeInteger(step)) return null;
        const indexes = [];
        for (let i = 0; i < r.options.length; i++) {
          const parts = String(r.options[i]).split('、').map(x => x.trim());
          if (parts.length < 2 || parts.some(x => !/^\d[\d,]*$/.test(x))) return null;
          const a = parts.map(integer);
          if (!a.every(Number.isSafeInteger)) return null;
          if (a[0] === start && a.every((x, j) => x === start + j * step)) indexes.push(i);
        }
        if (r.multi || indexes.length === 1) return { kind: 'choice', indexes };
      }
    }

    return null;
  });
}
