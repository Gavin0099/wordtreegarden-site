const places = {
  個: 1, 十: 10, 百: 100, 千: 1000, 萬: 10000,
  十萬: 100000, 百萬: 1000000, 千萬: 10000000, 億: 100000000
};

function chineseNumber(s) {
  const digits = { 零: 0, 〇: 0, 一: 1, 二: 2, 兩: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
  const small = { 十: 10, 百: 100, 千: 1000 };
  if (!s || !/^[零〇一二兩三四五六七八九十百千萬億]+$/.test(s)) return null;
  let total = 0, section = 0, digit = null;
  for (const c of s) {
    if (Object.hasOwn(digits, c)) digit = digits[c];
    else if (small[c]) {
      section += (digit === null ? 1 : digit) * small[c];
      digit = null;
    } else {
      section += digit ?? 0;
      digit = null;
      if (c === '萬') {
        total += section * 10000;
        section = 0;
      } else {
        total = (total + section) * 100000000;
        section = 0;
      }
    }
  }
  return total + section + (digit ?? 0);
}

function decimalParts(s) {
  const m = String(s).replace(/,/g, '').match(/^([+-]?)(\d+)(?:\.(\d+))?$/);
  if (!m) return null;
  return { n: BigInt((m[1] === '-' ? '-' : '') + m[2] + (m[3] || '')), scale: (m[3] || '').length };
}

function decimalCalc(a, b, op) {
  const x = decimalParts(a), y = decimalParts(b);
  if (!x || !y) return null;
  let n, scale;
  if (op === '×' || op === '*') {
    n = x.n * y.n;
    scale = x.scale + y.scale;
  } else {
    scale = Math.max(x.scale, y.scale);
    const xx = x.n * 10n ** BigInt(scale - x.scale);
    const yy = y.n * 10n ** BigInt(scale - y.scale);
    if (op === '+' || op === '＋') n = xx + yy;
    else if (op === '-' || op === '－') n = xx - yy;
    else return null;
  }
  const sign = n < 0n ? '-' : '';
  let text = (n < 0n ? -n : n).toString().padStart(scale + 1, '0');
  if (scale) text = text.slice(0, -scale) + '.' + text.slice(-scale);
  text = text.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '');
  return sign + text;
}

function solveItem(item, block) {
  const r = item.response || {};
  const p = String(item.prompt || '').replace(/,/g, '');
  const f = item.figure || block.figure;
  const number = value => Number.isSafeInteger(value) ? { kind: 'number', value } : null;
  let m;

  if (r.type === 'vertical') {
    const a = String(r.a), b = String(r.b), op = r.op;
    if (op === '÷') {
      if (!/^-?\d+$/.test(a) || !/^\d+$/.test(b) || Number(b) === 0) return null;
      const x = Number(a), y = Number(b);
      if (!Number.isSafeInteger(x) || !Number.isSafeInteger(y) || x < 0) return null;
      return { kind: 'numbers', values: [Math.floor(x / y), x % y] };
    }
    const result = decimalCalc(a, b, op);
    if (result === null) return null;
    if (a.includes('.') || b.includes('.')) return { kind: 'decimal', value: result };
    return number(Number(result));
  }

  if (r.type === 'order') {
    const nums = (p.match(/\d+/g) || []).map(Number);
    if (nums.length !== r.count || !nums.every(Number.isSafeInteger)) return null;
    if (p.includes('從小到大')) return { kind: 'order', values: nums.sort((a, b) => a - b) };
    if (p.includes('從大到小')) return { kind: 'order', values: nums.sort((a, b) => b - a) };
    return null;
  }

  if (r.type === 'choice') {
    m = p.match(/(\d+)\s*的\s*(十萬|百萬|千萬|萬|千|百|十|個)位上的\s*(\d+)\s*表示\s*(\d+)\s*個\s*(十萬|百萬|千萬|萬|千|百|十|個)/);
    if (m && Array.isArray(r.options)) {
      const [, n, place, digit, count, unit] = m;
      const actualDigit = Math.floor(Number(n) / places[place]) % 10;
      const correct = actualDigit === Number(digit) &&
        actualDigit * places[place] === Number(count) * places[unit];
      const target = correct ? '對' : '不對';
      const index = r.options.findIndex(x => String(x).trim() === target);
      return index < 0 ? null : { kind: 'choice', indexes: [index] };
    }
    return null;
  }

  if (r.type !== 'number') return null;

  m = p.match(/(\d+)\s*的\s*(十萬|百萬|千萬|萬|千|百|十|個)位數字表示多少/);
  if (m) return number(Math.floor(Number(m[1]) / places[m[2]]) % 10 * places[m[2]]);

  m = p.match(/(\d+)\s*萬\s*(\d+)\s*寫成數字/);
  if (m) return number(Number(m[1]) * 10000 + Number(m[2]));

  m = p.match(/[「『]([零〇一二兩三四五六七八九十百千萬億]+)[」』]\s*寫成數字/);
  if (m) {
    const value = chineseNumber(m[1]);
    return value === null ? null : number(value);
  }

  m = p.match(/(\d+)\s*萬\s*([＋+－-])\s*(\d+)\s*萬是多少萬/);
  if (m) return number(Number(m[1]) + (m[2] === '＋' || m[2] === '+' ? 1 : -1) * Number(m[3]));

  m = p.match(/(\d+)\s*萬再加多少萬會是一億/);
  if (m) return number(10000 - Number(m[1]));

  m = p.match(/去年有\s*(\d+)\s*萬人次.*?今年有\s*(\d+)\s*萬人次.*?兩年合計距離\s*(\d+)\s*萬人次還差/);
  if (m) return number(Number(m[3]) - Number(m[1]) - Number(m[2]));

  m = p.match(/今年培育\s*(\d+)\s*萬.*?去年培育\s*(\d+)\s*萬.*?今年比去年多/);
  if (m) return number(Number(m[1]) - Number(m[2]));

  m = p.match(/送出\s*(\d+)\s*萬.*?又培育\s*(\d+)\s*萬.*?現在有\s*(\d+)\s*萬.*?原來有/);
  if (m) return number(Number(m[3]) + Number(m[1]) - Number(m[2]));

  m = p.match(/萬位以上的數是\s*(\d+).*?千位是\s*(\d+).*?個位是\s*(\d+).*?其餘各位都是\s*0/);
  if (m) return number(Number(m[1]) * 10000 + Number(m[2]) * 1000 + Number(m[3]));

  if (f && f.type === 'numberline' && Array.isArray(f.labels) && Array.isArray(f.marks)) {
    const marks = f.marks.filter(x => p.includes(String(x.text)));
    const labels = f.labels.filter(x => /^-?\d+$/.test(String(x.text).replace(/,/g, '')));
    if (marks.length === 1 && labels.length >= 2) {
      const a = labels[0], b = labels.find(x => x.at !== a.at);
      if (!b) return null;
      const av = Number(String(a.text).replace(/,/g, ''));
      const bv = Number(String(b.text).replace(/,/g, ''));
      const step = (bv - av) / (b.at - a.at);
      if (!labels.every(x => Number(String(x.text).replace(/,/g, '')) === av + (x.at - a.at) * step)) return null;
      return number(av + (marks[0].at - a.at) * step);
    }
  }

  if (f && f.type === 'table' && Array.isArray(f.rows)) {
    m = p.match(/^(.+?)和(.+?)全年參觀人次合計，比(.+?)多多少萬人次/);
    if (m) {
      const get = name => {
        const rows = f.rows.filter(row => String(row[0]).trim() === name.trim());
        if (rows.length !== 1) return null;
        const v = String(rows[0][1]).replace(/,/g, '').match(/^\s*(\d+)\s*萬人次\s*$/);
        return v ? Number(v[1]) : null;
      };
      const values = m.slice(1).map(get);
      if (values.some(x => x === null)) return null;
      return number(values[0] + values[1] - values[2]);
    }
  }
  return null;
}

export function solve(block) {
  if (!block || !Array.isArray(block.items)) return [];
  return block.items.map(item => {
    try {
      return solveItem(item || {}, block);
    } catch {
      return null;
    }
  });
}
