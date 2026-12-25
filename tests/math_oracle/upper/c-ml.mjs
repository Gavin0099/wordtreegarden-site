export function solve(block) {
  const number = value =>
    Number.isSafeInteger(value) ? { kind: 'number', value } : null;

  const choice = (response, predicate) => {
    if (!Array.isArray(response.options)) return null;
    const indexes = response.options
      .map((option, index) => predicate(String(option).trim()) ? index : -1)
      .filter(index => index >= 0);
    if (!indexes.length || (!response.multi && indexes.length !== 1)) return null;
    return { kind: 'choice', indexes };
  };

  const amount = text => {
    const match = String(text).trim().match(/^([\d,]+)\s*(公升|毫升)$/);
    if (!match) return null;
    const value = Number(match[1].replaceAll(',', ''));
    const result = value * (match[2] === '公升' ? 1000 : 1);
    return Number.isSafeInteger(result) ? result : null;
  };

  const calculateVertical = response => {
    const op = String(response.op).replace('＋', '+').replace('－', '-');
    const aText = String(response.a).replaceAll(',', '');
    const bText = String(response.b).replaceAll(',', '');
    if (!/^-?\d+(?:\.\d+)?$/.test(aText) ||
        !/^-?\d+(?:\.\d+)?$/.test(bText)) return null;

    const decimal = aText.includes('.') || bText.includes('.');
    const parse = text => {
      const negative = text.startsWith('-');
      const parts = (negative ? text.slice(1) : text).split('.');
      const scale = (parts[1] || '').length;
      const value = BigInt(parts[0] + (parts[1] || ''));
      return { value: negative ? -value : value, scale };
    };
    const a = parse(aText);
    const b = parse(bText);

    if (op === '÷') {
      if (b.value === 0n || a.value < 0n || b.value < 0n) return null;
      const scale = Math.max(a.scale, b.scale);
      const left = a.value * 10n ** BigInt(scale - a.scale);
      const right = b.value * 10n ** BigInt(scale - b.scale);
      const quotient = left / right;
      const remainder = left % right;
      const divisor = 10n ** BigInt(scale);
      if (remainder % divisor !== 0n) return null;
      const values = [Number(quotient), Number(remainder / divisor)];
      return values.every(Number.isSafeInteger)
        ? { kind: 'numbers', values }
        : null;
    }

    let result;
    let scale;
    if (op === '+' || op === '-') {
      scale = Math.max(a.scale, b.scale);
      const left = a.value * 10n ** BigInt(scale - a.scale);
      const right = b.value * 10n ** BigInt(scale - b.scale);
      result = op === '+' ? left + right : left - right;
    } else if (op === '×' || op === '*') {
      result = a.value * b.value;
      scale = a.scale + b.scale;
    } else {
      return null;
    }

    if (!decimal) return number(Number(result));
    const negative = result < 0n;
    let digits = (negative ? -result : result).toString().padStart(scale + 1, '0');
    if (scale) {
      digits = digits.slice(0, -scale) + '.' + digits.slice(-scale);
      digits = digits.replace(/0+$/, '').replace(/\.$/, '');
    }
    return { kind: 'decimal', value: (negative ? '-' : '') + digits };
  };

  const solveItem = item => {
    if (!item || !item.response) return null;
    const response = item.response;
    const prompt = String(item.prompt || '').replaceAll(',', '');
    const figure = item.figure || block.figure;
    let match;

    if (response.type === 'vertical') return calculateVertical(response);

    if (response.type === 'number') {
      match = prompt.match(/(\d+)\s*公升\s*(\d+)\s*毫升是幾毫升/);
      if (match) return number(Number(match[1]) * 1000 + Number(match[2]));

      match = prompt.match(/先裝了\s*(\d+)\s*公升[^，。]*，加入\s*(\d+)\s*毫升後，再(?:倒出|取出|舀出)\s*(\d+)\s*毫升/);
      if (match) {
        return number(Number(match[1]) * 1000 + Number(match[2]) - Number(match[3]));
      }

      match = prompt.match(/原有\s*(\d+)\s*公升[^。]*共用掉\s*(\d+)\s*毫升/);
      if (match) return number(Number(match[1]) * 1000 - Number(match[2]));

      match = prompt.match(/先倒出\s*(\d+)\s*毫升，再倒出\s*(\d+)\s*毫升，還剩\s*(\d+)\s*毫升。原來有幾毫升/);
      if (match) return number(Number(match[1]) + Number(match[2]) + Number(match[3]));

      if (figure?.type === 'beakers' && /相差幾毫升/.test(prompt)) {
        const entries = figure.items;
        if (Array.isArray(entries) && entries.length === 2 &&
            entries.every(entry => Number.isSafeInteger(entry.amount))) {
          return number(Math.abs(entries[0].amount - entries[1].amount));
        }
      }

      if (figure?.type === 'table' && Array.isArray(figure.rows)) {
        match = prompt.match(/([^。]+)和([^，。]+)合起來比([^，。]+)多幾毫升/);
        if (match) {
          const names = [match[1].split('。').pop(), match[2], match[3]];
          const values = names.map(name => {
            const rows = figure.rows.filter(row => String(row[0]) === name);
            return rows.length === 1 ? amount(rows[0][1]) : null;
          });
          if (values.every(value => value !== null)) {
            return number(values[0] + values[1] - values[2]);
          }
        }

        match = prompt.match(/^(.+?)還可以裝進幾毫升[^。]*裝滿/);
        if (match) {
          const rows = figure.rows.filter(row => String(row[0]) === match[1]);
          if (rows.length === 1 && rows[0].length >= 3) {
            const capacity = amount(rows[0][1]);
            const current = amount(rows[0][2]);
            if (capacity !== null && current !== null && capacity >= current) {
              return number(capacity - current);
            }
          }
        }
      }
    }

    if (response.type === 'numbers') {
      match = prompt.match(/^(\d+)\s*毫升是幾公升幾毫升/);
      if (match && Array.isArray(response.units)) {
        const total = Number(match[1]);
        if (!Number.isSafeInteger(total)) return null;
        const values = response.units.map(unit =>
          unit === '公升' ? Math.floor(total / 1000) :
          unit === '毫升' ? total % 1000 : null
        );
        if (values.length === 2 && new Set(response.units).size === 2 &&
            values.every(value => value !== null)) {
          return { kind: 'numbers', values };
        }
      }
    }

    if (response.type === 'choice') {
      match = prompt.match(/(\d+)\s*公升\s*(\d+)\s*毫升和\s*(\d+)\s*毫升，哪個容量比較多/);
      if (match) {
        const left = Number(match[1]) * 1000 + Number(match[2]);
        const right = Number(match[3]);
        const answer = left === right ? '一樣多' : left > right ? '前者較多' : '後者較多';
        return choice(response, option => option === answer);
      }

      match = prompt.match(/說[：「」\s]*[「"]?(\d+)\s*公升\s*(\d+)\s*毫升是\s*(\d+)\s*毫升/);
      if (match && /說得對嗎/.test(prompt)) {
        const correct = Number(match[1]) * 1000 + Number(match[2]) === Number(match[3]);
        return choice(response, option => option === (correct ? '對' : '不對'));
      }

      match = prompt.match(/([^；。，\s]+方案)用\s*(\d+)\s*個\s*(\d+)\s*毫升[^；。]*；([^；。，\s]+方案)裝\s*(\d+)\s*公升\s*(\d+)\s*毫升/);
      if (match && /都裝滿/.test(prompt)) {
        const left = Number(match[2]) * Number(match[3]);
        const right = Number(match[5]) * 1000 + Number(match[6]);
        const answer = left === right ? '一樣多' :
          (left > right ? match[1] : match[4]) + '較多';
        return choice(response, option => option === answer);
      }

      match = prompt.match(/比\s*(\d+)\s*毫升多，又比\s*(\d+)\s*毫升少/);
      if (match && figure?.type === 'table' && Array.isArray(figure.rows)) {
        const low = Number(match[1]);
        const high = Number(match[2]);
        const qualifying = figure.rows.filter(row => {
          const value = amount(row[1]);
          return value !== null && value > low && value < high;
        });
        if (qualifying.length) {
          const labels = new Set(qualifying.map(row => String(row[0])));
          return choice(response, option => labels.has(option));
        }
      }

      match = prompt.match(/^一(小瓶|瓶|盒|桶)[^，。]*約有\s*(\d+)\s*[（(]\s*[）)]，選出合適的單位。?$/);
      if (match && response.options?.length === 2 &&
          response.options.includes('公升') && response.options.includes('毫升')) {
        const container = match[1];
        const value = Number(match[2]);
        let unit = null;
        if (container === '桶' && value >= 2 && value <= 20) {
          unit = '公升';
        } else if (container !== '桶' && value >= 5 && value <= 900) {
          unit = '毫升';
        }
        if (unit !== null) return choice(response, option => option === unit);
      }
    }

    return null;
  };

  if (!block || !Array.isArray(block.items)) return [];
  return block.items.map(item => {
    try {
      return solveItem(item);
    } catch {
      return null;
    }
  });
}
