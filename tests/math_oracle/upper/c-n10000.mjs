export function solve(block) {
  const num = s => Number(String(s).replace(/,/g, ''));
  const number = value => Number.isSafeInteger(value) ? { kind: 'number', value } : null;
  const chinese = s => {
    const digits = { 零: 0, 〇: 0, 一: 1, 二: 2, 兩: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
    const units = { 十: 10, 百: 100, 千: 1000, 萬: 10000 };
    let total = 0, section = 0, digit = null;
    for (const c of s) {
      if (Object.hasOwn(digits, c)) digit = digits[c];
      else if (c === '萬') {
        total += (section + (digit ?? 0)) * 10000;
        section = 0;
        digit = null;
      } else if (Object.hasOwn(units, c)) {
        section += (digit ?? 1) * units[c];
        digit = null;
      } else return null;
    }
    return total + section + (digit ?? 0);
  };
  const placeSum = s => {
    const matches = [...s.matchAll(/([\d,]+)\s*個\s*([萬千百十一])/g)];
    if (!matches.length) return null;
    const weights = { 萬: 10000, 千: 1000, 百: 100, 十: 10, 一: 1 };
    return matches.reduce((sum, m) => sum + num(m[1]) * weights[m[2]], 0);
  };
  const decimalOp = (a, b, op) => {
    const parse = x => {
      const m = String(x).match(/^([+-]?)(\d+)(?:\.(\d+))?$/);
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
    const negative = n < 0n;
    let s = (negative ? -n : n).toString().padStart(scale + 1, '0');
    if (scale) s = s.slice(0, -scale) + '.' + s.slice(-scale);
    s = s.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '');
    return { kind: 'decimal', value: (negative ? '-' : '') + s };
  };

  return (block.items || []).map(item => {
    const p = String(item.prompt || '').replace(/，/g, '，');
    const r = item.response || {};
    const f = item.figure || block.figure;
    let m;

    if (r.type === 'vertical') {
      const op = r.op, a = String(r.a), b = String(r.b);
      if (op === '÷') {
        if (!/^\d+$/.test(a) || !/^\d+$/.test(b) || BigInt(b) === 0n) return null;
        const q = BigInt(a) / BigInt(b), rem = BigInt(a) % BigInt(b);
        if (q > BigInt(Number.MAX_SAFE_INTEGER)) return null;
        return { kind: 'numbers', values: [Number(q), Number(rem)] };
      }
      const result = decimalOp(a, b, op);
      if (!result) return null;
      return a.includes('.') || b.includes('.') ? result : number(Number(result.value));
    }

    if (r.type === 'order') {
      m = p.match(/從(小排到大|大排到小)[：:]\s*([\d,、\s]+)/);
      if (!m) return null;
      const values = m[2].split('、').map(x => num(x.trim()));
      if (values.length !== r.count || values.some(x => !Number.isSafeInteger(x))) return null;
      values.sort((a, b) => m[1] === '小排到大' ? a - b : b - a);
      return { kind: 'order', values };
    }

    if (r.type === 'choice') {
      if ((m = p.match(/「([^」]+)」說得對嗎/))) {
        const sum = placeSum(m[1]);
        const claimed = m[1].match(/合起來是\s*([\d,]+)/);
        if (sum === null || !claimed) return null;
        const label = sum === num(claimed[1]) ? '對' : '不對';
        const indexes = (r.options || []).flatMap((x, i) => x.trim() === label ? [i] : []);
        return indexes.length === 1 ? { kind: 'choice', indexes } : null;
      }
      if (f?.type === 'table' && Array.isArray(f.rows)) {
        const rows = f.rows.filter(x => Array.isArray(x) && x.length >= 2);
        const matches = rows.map(row => ({ name: String(row[0]), value: String(row[1]).match(/[\d,]+/) }))
          .filter(x => x.value).map(x => ({ name: x.name, value: num(x.value[0]) }));
        const found = matches.flatMap(x => {
          const positions = [];
          let at = p.indexOf(x.name);
          while (at >= 0) {
            positions.push({ ...x, at });
            at = p.indexOf(x.name, at + x.name.length);
          }
          return positions;
        }).sort((a, b) => a.at - b.at);
        if (found.length !== 3 || !/合起來.*相比/.test(p)) return null;
        const delta = found[0].value + found[1].value - found[2].value;
        const indexes = (r.options || []).flatMap((option, i) => {
          if (delta === 0) return /一樣多/.test(option) ? [i] : [];
          const amount = option.match(/多\s*([\d,]+)/);
          if (!amount || num(amount[1]) !== Math.abs(delta)) return [];
          const winner = delta > 0
            ? option.includes(found[0].name) && option.includes(found[1].name) && /合起來較多/.test(option)
            : option.includes(found[2].name) && /較多/.test(option);
          return winner ? [i] : [];
        });
        return indexes.length === 1 ? { kind: 'choice', indexes } : null;
      }
      return null;
    }

    if (r.type !== 'number') return null;

    if ((m = p.match(/([\d,]+)\s*的\s*([萬千百十個一])位數字表示多少/))) {
      const weights = { 萬: 10000, 千: 1000, 百: 100, 十: 10, 個: 1, 一: 1 };
      const w = weights[m[2]];
      return number(Math.floor(num(m[1]) / w) % 10 * w);
    }
    if ((m = p.match(/把「([零〇一二兩三四五六七八九十百千萬]+)」用數字寫出來/))) {
      const value = chinese(m[1]);
      return value === null ? null : number(value);
    }
    if ((m = p.match(/([\d,]+)\s*個百再加上幾個百，合起來是([一二三四五六七八九十百千萬零〇兩]+|[\d,]+)/))) {
      const target = /^[\d,]+$/.test(m[2]) ? num(m[2]) : chinese(m[2]);
      return target !== null && target % 100 === 0 ? number(target / 100 - num(m[1])) : null;
    }
    if (/每次往後數\s*1，填出空格的數/.test(p)) {
      const parts = p.split(/[：:]/)[1]?.split('、');
      if (!parts) return null;
      const blank = parts.findIndex(x => /[（(]\s*[）)]/.test(x));
      if (blank < 0 || parts.filter(x => /[（(]\s*[）)]/.test(x)).length !== 1) return null;
      const known = parts.map((x, i) => ({ i, s: x.trim() })).filter(x => /^\d+$/.test(x.s));
      if (!known.length) return null;
      const start = num(known[0].s) - known[0].i;
      return known.every(x => num(x.s) === start + x.i) ? number(start + blank) : null;
    }
    if ((m = p.match(/每大盒裝\s*([\d,]+).*?每小盒裝\s*([\d,]+).*?有\s*([\d,]+)\s*個裝滿的大盒、\s*([\d,]+)\s*個裝滿的小盒，還有散裝的\s*([\d,]+)\s*[^和]+和\s*([\d,]+)/))) {
      return number(num(m[1]) * num(m[3]) + num(m[2]) * num(m[4]) + num(m[5]) + num(m[6]));
    }
    if ((m = p.match(/比前一張多\s*([\d,]+).*?拿到\s*([\d,]+)\s*號，接著發出/))) return number(num(m[1]) + num(m[2]));
    if ((m = p.match(/第一箱有\s*([\d,]+).*?第二箱有\s*([\d,]+).*?第三箱有\s*([\d,]+).*?第一箱和第二箱合起來/))) return number(num(m[1]) + num(m[2]));
    if (f?.type === 'table' && (m = p.match(/比\s*(\d+)\s*人多，又比\s*(\d+)\s*人少的入口有幾個/))) {
      const counts = f.rows.map(row => num(String(row[1]).replace(/\s*人$/, '')));
      return number(counts.filter(n => n > num(m[1]) && n < num(m[2])).length);
    }
    if (f?.type === 'numberline' && (m = p.match(/數線上(.+?)指的是多少/))) {
      const marks = (f.marks || []).filter(x => String(x.text) === m[1]);
      const labels = (f.labels || []).map(x => ({ at: Number(x.at), value: num(x.text) })).filter(x => Number.isFinite(x.at) && Number.isFinite(x.value));
      if (marks.length !== 1 || labels.length < 2) return null;
      const a = labels[0], b = labels.find(x => x.at !== a.at);
      if (!b) return null;
      const step = (b.value - a.value) / (b.at - a.at);
      if (!labels.every(x => a.value + (x.at - a.at) * step === x.value)) return null;
      return number(a.value + (Number(marks[0].at) - a.at) * step);
    }
    if ((m = p.match(/千位是\s*(\d)，百位是\s*(\d)，個位是\s*(\d)。十位的數字比百位的數字多\s*(\d+)/))) {
      const tens = num(m[2]) + num(m[4]);
      return tens < 10 ? number(num(m[1]) * 1000 + num(m[2]) * 100 + tens * 10 + num(m[3])) : null;
    }
    if ((m = p.match(/先往後數\s*([\d,]+)，再往後數\s*([\d,]+)，停在\s*([\d,]+)/))) return number(num(m[3]) - num(m[1]) - num(m[2]));
    if (/合起來是多少/.test(p)) {
      const value = placeSum(p);
      return value === null ? null : number(value);
    }
    return null;
  });
}
