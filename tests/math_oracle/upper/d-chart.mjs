export function solve(block) {
  const integer = s => {
    const t = String(s).replace(/,/g, '').trim();
    return /^\d+$/.test(t) && Number.isSafeInteger(Number(t))
      ? Number(t)
      : null;
  };

  const answerNumber = n =>
    Number.isSafeInteger(n) ? { kind: 'number', value: n } : null;

  function solveItem(item) {
    const response = item?.response;
    if (!response) return null;

    if (response.type === 'vertical') {
      const op = String(response.op).replace('＋', '+').replace('－', '-');
      const parse = value => {
        const s = String(value).replace(/,/g, '').trim();
        if (!/^-?\d+(?:\.\d+)?$/.test(s)) return null;
        const negative = s.startsWith('-');
        const unsigned = negative ? s.slice(1) : s;
        const [whole, fraction = ''] = unsigned.split('.');
        return {
          n: BigInt((negative ? '-' : '') + whole + fraction),
          scale: fraction.length,
          decimal: s.includes('.')
        };
      };
      const a = parse(response.a);
      const b = parse(response.b);
      if (!a || !b) return null;
      if (op === '÷') {
        if (a.scale || b.scale || b.n <= 0n || a.n < 0n) return null;
        const q = Number(a.n / b.n);
        const r = Number(a.n % b.n);
        return Number.isSafeInteger(q) && Number.isSafeInteger(r)
          ? { kind: 'numbers', values: [q, r] }
          : null;
      }
      let result, scale;
      if (op === '+' || op === '-') {
        scale = Math.max(a.scale, b.scale);
        const x = a.n * 10n ** BigInt(scale - a.scale);
        const y = b.n * 10n ** BigInt(scale - b.scale);
        result = op === '+' ? x + y : x - y;
      } else if (op === '×') {
        result = a.n * b.n;
        scale = a.scale + b.scale;
      } else {
        return null;
      }
      if (a.decimal || b.decimal) {
        const negative = result < 0n;
        let digits = (negative ? -result : result).toString();
        if (scale) {
          digits = digits.padStart(scale + 1, '0');
          digits = digits.slice(0, -scale) + '.' + digits.slice(-scale);
          digits = digits.replace(/0+$/, '').replace(/\.$/, '');
        }
        return { kind: 'decimal', value: (negative ? '-' : '') + digits };
      }
      return answerNumber(Number(result));
    }

    const prompt = String(item.prompt ?? '');
    const figure = block.figure;
    const chart = figure && ['barchart', 'linechart'].includes(figure.type)
      && Array.isArray(figure.items) ? figure : null;

    if (response.type === 'draw') {
      const target = item.figure;
      if (!figure || figure.type !== 'table' || !target ||
          target.type !== 'barchart' || !/從\s*0\s*開始畫出.*長條/.test(prompt) ||
          !Array.isArray(figure.head) || !Array.isArray(figure.rows) ||
          figure.rows.length !== 1 || !Array.isArray(target.items) ||
          figure.rows[0].length !== figure.head.length ||
          !Number.isFinite(target.max) || target.max < 0 ||
          !Number.isFinite(target.step) || target.step <= 0) return null;
      const labels = figure.head.slice(1);
      if (new Set(labels).size !== labels.length ||
          target.items.length !== labels.length ||
          new Set(target.items.map(entry => entry.label)).size !== labels.length) return null;
      const valid = target.items.every(entry => {
        const index = labels.indexOf(entry.label);
        if (index < 0 || entry.value !== null) return false;
        const text = String(figure.rows[0][index + 1]).trim();
        const match = text.match(/^([\d,]+)\s*(.*)$/);
        if (!match) return false;
        const value = integer(match[1]);
        return value !== null && value >= 0 && value <= target.max &&
          match[2] === target.unit;
      });
      return valid ? { kind: 'draw', valid: true } : null;
    }

    if (!chart || chart.items.some(x =>
      typeof x.label !== 'string' ||
      (x.value !== null && !Number.isSafeInteger(x.value))) ||
      new Set(chart.items.map(x => x.label)).size !== chart.items.length) return null;

    const entries = chart.items;
    const mentions = text => entries
      .map((entry, index) => ({ entry, index, pos: text.indexOf(entry.label) }))
      .filter(x => x.pos >= 0)
      .sort((a, b) => a.pos - b.pos);
    const mentioned = mentions(prompt);
    const known = x => x && Number.isSafeInteger(x.entry.value);

    if (response.type === 'number') {
      if (/的數量是多少/.test(prompt) && mentioned.length === 1 && known(mentioned[0])) {
        return answerNumber(mentioned[0].entry.value);
      }
      if (/合起來.*還差/.test(prompt) && mentioned.length === 2 &&
          mentioned.every(known)) {
        const match = prompt.match(/合起來(?:希望)?有\s*([\d,]+)/);
        const target = match && integer(match[1]);
        if (target === null || target === undefined) return null;
        const difference = target - mentioned[0].entry.value - mentioned[1].entry.value;
        return difference >= 0 ? answerNumber(difference) : null;
      }
      if (/合起來.*比.*多多少/.test(prompt) && mentioned.length === 3 &&
          mentioned.every(known)) {
        const difference = mentioned[0].entry.value + mentioned[1].entry.value -
          mentioned[2].entry.value;
        return difference >= 0 ? answerNumber(difference) : null;
      }
      if (/合起來是\s*[\d,]+/.test(prompt) && /長條還沒畫/.test(prompt)) {
        const match = prompt.match(/合起來是\s*([\d,]+)/);
        const total = match && integer(match[1]);
        const missing = entries.filter(x => x.value === null);
        if (total === null || total === undefined || missing.length !== 1 ||
            !prompt.includes(missing[0].label)) return null;
        const value = total - entries.reduce((sum, x) => sum + (x.value ?? 0), 0);
        return value >= 0 && value <= chart.max ? answerNumber(value) : null;
      }
      return null;
    }

    if (response.type !== 'choice' || !Array.isArray(response.options)) return null;
    const options = response.options;
    let correct = [];

    if (/哪一天的數量最(?:多|少)/.test(prompt)) {
      if (entries.some(x => x.value === null)) return null;
      const values = entries.map(x => x.value);
      const extreme = /最多/.test(prompt) ? Math.max(...values) : Math.min(...values);
      correct = options.flatMap((option, i) =>
        entries.some(x => x.label === option && x.value === extreme) ? [i] : []);
    } else if (/相鄰兩天.*相差最多/.test(prompt)) {
      if (entries.length < 2 || entries.some(x => x.value === null)) return null;
      const differences = entries.slice(1).map((x, i) =>
        Math.abs(x.value - entries[i].value));
      const max = Math.max(...differences);
      correct = options.flatMap((option, i) => {
        const text = String(option);
        const found = mentions(text);
        if (found.length !== 2) return [];
        const [a, b] = found.map(x => x.index);
        if (Math.abs(a - b) !== 1 || differences[Math.min(a, b)] !== max) return [];
        const m = text.match(/相差\s*([\d,]+)/);
        if (m && integer(m[1]) !== max) return [];
        return [i];
      });
    } else if (/說得對嗎/.test(prompt)) {
      const m = prompt.match(/長條有\s*([\d,]+)\s*格，?\s*所以數量是\s*([\d,]+)/);
      if (!m || mentioned.length !== 1 || !known(mentioned[0]) ||
          !Number.isFinite(chart.step)) return null;
      const grids = integer(m[1]);
      const claimed = integer(m[2]);
      if (grids === null || claimed === null) return null;
      const value = mentioned[0].entry.value;
      const truth = grids * chart.step === value && claimed === value;
      correct = options.flatMap((option, i) => option === (truth ? '對' : '不對') ? [i] : []);
    } else if (/同時大於/.test(prompt)) {
      const m = prompt.match(/大於\s*([\d,]+).*?小於\s*([\d,]+)/);
      if (!m || entries.some(x => x.value === null)) return null;
      const low = integer(m[1]), high = integer(m[2]);
      if (low === null || high === null) return null;
      correct = options.flatMap((option, i) =>
        entries.some(x => x.label === option &&
          x.value > low && x.value < high) ? [i] : []);
    } else if (/到.*數量怎麼變化/.test(prompt)) {
      if (mentioned.length !== 2 || !mentioned.every(known)) return null;
      const [a, b] = mentioned.map(x => x.entry.value);
      const label = b > a ? '增加' : b < a ? '減少' : '不變';
      correct = options.flatMap((option, i) => option === label ? [i] : []);
    } else {
      return null;
    }

    if (!correct.length || (!response.multi && correct.length !== 1)) return null;
    return { kind: 'choice', indexes: correct };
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
