export function solve(block) {
  const number = value => Number.isSafeInteger(value)
    ? { kind: 'number', value }
    : null;

  const choice = (response, predicate) => {
    const indexes = response.options
      .map((option, index) => predicate(option) ? index : -1)
      .filter(index => index >= 0);
    if (!response.multi && indexes.length !== 1) return null;
    return { kind: 'choice', indexes };
  };

  const integer = text => Number(text.replace(/,/g, ''));
  const amount = '(\\d[\\d,]*)';

  function solveItem(item) {
    const response = item.response || {};
    const p = (item.prompt || '').replace(/[０-９]/g, c =>
      String.fromCharCode(c.charCodeAt(0) - 0xFEE0)
    );
    const figure = item.figure || block.figure;
    let m;

    if (response.type === 'vertical') {
      const { op, a, b } = response;
      const parse = x => {
        const s = String(x).replace(/,/g, '');
        const match = /^(-?)(\d+)(?:\.(\d+))?$/.exec(s);
        if (!match) return null;
        return {
          value: BigInt((match[1] || '') + match[2] + (match[3] || '')),
          scale: (match[3] || '').length
        };
      };
      const x = parse(a), y = parse(b);
      if (!x || !y) return null;

      if (op === '÷') {
        if (x.scale || y.scale || y.value === 0n || x.value < 0n || y.value < 0n) return null;
        const q = Number(x.value / y.value);
        const r = Number(x.value % y.value);
        return Number.isSafeInteger(q) && Number.isSafeInteger(r)
          ? { kind: 'numbers', values: [q, r] }
          : null;
      }

      const scale = op === '×' ? x.scale + y.scale : Math.max(x.scale, y.scale);
      let result;
      if (op === '×') {
        result = x.value * y.value;
      } else {
        const xv = x.value * 10n ** BigInt(scale - x.scale);
        const yv = y.value * 10n ** BigInt(scale - y.scale);
        if (op === '+' || op === '＋') result = xv + yv;
        else if (op === '-' || op === '－') result = xv - yv;
        else return null;
      }

      const hasDecimal = String(a).includes('.') || String(b).includes('.');
      if (!hasDecimal) return number(Number(result));

      const negative = result < 0n;
      let digits = (negative ? -result : result).toString().padStart(scale + 1, '0');
      if (scale) digits = digits.slice(0, -scale) + '.' + digits.slice(-scale);
      digits = digits.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '');
      return { kind: 'decimal', value: (negative && result !== 0n ? '-' : '') + digits };
    }

    if (figure?.type === 'mmruler' && response.type === 'number') {
      const entries = figure.items || [];
      const length = label => {
        const matches = entries.filter(x => x.label === label);
        return matches.length === 1 &&
          Number.isFinite(matches[0].from) && Number.isFinite(matches[0].to)
          ? Math.abs(matches[0].to - matches[0].from)
          : null;
      };

      m = /([^，。、\s]+)比([^，。、\s]+)長幾毫米/.exec(p);
      if (m) {
        const a = length(m[1]), b = length(m[2]);
        return a !== null && b !== null && a >= b ? number(a - b) : null;
      }

      m = /(?:量量看[，,]\s*)?([^，。、\s]+)長幾毫米/.exec(p);
      if (m) {
        const value = length(m[1]);
        return value === null ? null : number(value);
      }
    }

    if (figure?.type === 'table' && response.type === 'number') {
      m = new RegExp('長度超過\\s*' + amount + '\\s*毫米的兩項，合起來長幾毫米').exec(p);
      if (m) {
        const col = (figure.head || []).indexOf('長度');
        if (col < 0) return null;
        const values = (figure.rows || []).map(row => {
          const match = new RegExp('^\\s*' + amount + '\\s*毫米\\s*$').exec(String(row[col]));
          return match ? integer(match[1]) : null;
        });
        if (values.some(v => v === null)) return null;
        const selected = values.filter(v => v > integer(m[1]));
        return selected.length === 2 ? number(selected[0] + selected[1]) : null;
      }
    }

    if (response.type === 'numbers') {
      m = new RegExp('^\\s*' + amount + '\\s*毫米是幾公分幾毫米').exec(p);
      if (m) {
        const n = integer(m[1]);
        const byUnit = { 公分: Math.floor(n / 10), 毫米: n % 10 };
        const units = response.units || [];
        if (units.length !== 2 || new Set(units).size !== 2 ||
            units.some(u => !Object.hasOwn(byUnit, u))) return null;
        return { kind: 'numbers', values: units.map(u => byUnit[u]) };
      }
    }

    if (response.type === 'number') {
      m = new RegExp('^\\s*' + amount + '\\s*公分是幾毫米').exec(p);
      if (m) return number(integer(m[1]) * 10);

      m = new RegExp('分別長\\s*' + amount + '\\s*毫米和\\s*' + amount +
        '\\s*毫米.*接起來長幾毫米').exec(p);
      if (m && /首尾接起來/.test(p) && /沒有重疊/.test(p)) {
        return number(integer(m[1]) + integer(m[2]));
      }

      m = new RegExp('一段長\\s*' + amount + '\\s*公分，另一段長\\s*' + amount +
        '\\s*毫米.*較長的那段剪掉\\s*' + amount + '\\s*毫米').exec(p);
      if (m) {
        const longest = Math.max(integer(m[1]) * 10, integer(m[2]));
        const cut = integer(m[3]);
        return cut <= longest ? number(longest - cut) : null;
      }

      m = new RegExp('先剪掉\\s*' + amount + '\\s*毫米，又剪掉\\s*' + amount +
        '\\s*毫米，還剩\\s*' + amount + '\\s*毫米.*原來長幾毫米').exec(p);
      if (m) return number(integer(m[1]) + integer(m[2]) + integer(m[3]));

      m = new RegExp('比\\s*' + amount + '\\s*公分長，又比\\s*' + amount +
        '\\s*公分短.*個位數是\\s*([0-9])').exec(p);
      if (m) {
        const lo = integer(m[1]) * 10;
        const hi = integer(m[2]) * 10;
        const digit = Number(m[3]);
        const first = lo + 1 + ((digit - (lo + 1) % 10 + 10) % 10);
        return first < hi && first + 10 >= hi ? number(first) : null;
      }
    }

    if (response.type === 'choice' && Array.isArray(response.options)) {
      m = new RegExp(amount + '\\s*公分\\s*' + amount + '\\s*毫米是\\s*' +
        amount + '\\s*毫米').exec(p);
      if (m && /說得對嗎/.test(p)) {
        const correct = integer(m[1]) * 10 + integer(m[2]) === integer(m[3]);
        return choice(response, option => option.trim() === (correct ? '對' : '不對'));
      }

      m = new RegExp(amount + '\\s*公分和\\s*' + amount + '\\s*毫米相比').exec(p);
      if (m) {
        const a = integer(m[1]) * 10, b = integer(m[2]);
        return choice(response, option => {
          if (a === b) return /一樣長/.test(option);
          const match = new RegExp(amount + '\\s*(公分|毫米)較長').exec(option);
          return !!match &&
            integer(match[1]) === (a > b ? integer(m[1]) : integer(m[2])) &&
            match[2] === (a > b ? '公分' : '毫米');
        });
      }

      m = new RegExp('一(?:支|張|本|枚)(鉛筆|桌子|紙|書|硬幣)的(長度|高度|厚度|粗細)大約是\\s*' +
        amount + '\\s*什麼').exec(p);
      if (m) {
        const ranges = {
          '鉛筆:長度': [80, 250],
          '鉛筆:粗細': [4, 12],
          '桌子:高度': [400, 1000],
          '紙:厚度': [0.05, 2],
          '書:長度': [100, 400],
          '硬幣:厚度': [1, 4]
        };
        const range = ranges[m[1] + ':' + m[2]];
        if (!range) return null;
        const n = integer(m[3]);
        const candidates = response.options.filter(option => {
          const unit = option.trim();
          const factor = unit === '毫米' ? 1 : unit === '公分' ? 10 : null;
          return factor !== null && n * factor >= range[0] && n * factor <= range[1];
        });
        if (candidates.length !== 1) return null;
        return choice(response, option => option === candidates[0]);
      }
    }

    return null;
  }

  return Array.isArray(block?.items) ? block.items.map(solveItem) : [];
}
