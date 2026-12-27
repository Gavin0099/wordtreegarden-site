export function solve(block) {
  const number = value =>
    Number.isSafeInteger(value) ? { kind: 'number', value } : null;

  function choice(response, predicate) {
    if (!Array.isArray(response.options)) return null;
    const indexes = [];
    response.options.forEach((option, index) => {
      if (predicate(String(option))) indexes.push(index);
    });
    return indexes.length && (response.multi || indexes.length === 1)
      ? { kind: 'choice', indexes }
      : null;
  }

  function correspondence(text) {
    const map = new Map();
    for (const match of text.matchAll(/([A-Za-z])\s*對應\s*([A-Za-z])/g)) {
      const a = match[1].toUpperCase();
      const b = match[2].toUpperCase();
      if (
        (map.has(a) && map.get(a) !== b) ||
        (map.has(b) && map.get(b) !== a)
      ) return null;
      map.set(a, b);
      map.set(b, a);
    }
    return map;
  }

  function sameEdge(a, b) {
    return a.length === 2 && b.length === 2 &&
      ((a[0] === b[0] && a[1] === b[1]) ||
       (a[0] === b[1] && a[1] === b[0]));
  }

  function vertical(response) {
    const parse = value => {
      const m = String(value).match(/^([+-]?)(\d+)(?:\.(\d+))?$/);
      if (!m) return null;
      return {
        n: BigInt((m[1] === '-' ? '-' : '') + m[2] + (m[3] || '')),
        scale: (m[3] || '').length
      };
    };
    const x = parse(response.a);
    const y = parse(response.b);
    if (!x || !y) return null;

    const pow = n => 10n ** BigInt(n);
    const format = (n, scale) => {
      const sign = n < 0n ? '-' : '';
      let digits = (n < 0n ? -n : n).toString().padStart(scale + 1, '0');
      if (scale) {
        digits = digits.slice(0, -scale) + '.' + digits.slice(-scale);
        digits = digits.replace(/0+$/, '').replace(/\.$/, '');
      }
      return sign + digits;
    };

    const op = response.op;
    if (op === '÷') {
      if (x.scale || y.scale || y.n <= 0n || x.n < 0n) return null;
      const q = Number(x.n / y.n);
      const r = Number(x.n % y.n);
      return Number.isSafeInteger(q) && Number.isSafeInteger(r)
        ? { kind: 'numbers', values: [q, r] }
        : null;
    }

    let n, scale;
    if (op === '×' || op === '*') {
      n = x.n * y.n;
      scale = x.scale + y.scale;
    } else if (['+', '＋', '-', '－'].includes(op)) {
      scale = Math.max(x.scale, y.scale);
      const a = x.n * pow(scale - x.scale);
      const b = y.n * pow(scale - y.scale);
      n = op === '+' || op === '＋' ? a + b : a - b;
    } else {
      return null;
    }

    if (String(response.a).includes('.') || String(response.b).includes('.')) {
      return { kind: 'decimal', value: format(n, scale) };
    }
    return number(Number(n));
  }

  function triangleType(polygon) {
    const points = polygon?.points;
    if (!Array.isArray(points) || points.length !== 3 ||
        points.some(p => !Array.isArray(p) || p.length < 2 ||
          !Number.isFinite(p[0]) || !Number.isFinite(p[1]))) return null;

    const area = (points[1][0] - points[0][0]) * (points[2][1] - points[0][1]) -
      (points[1][1] - points[0][1]) * (points[2][0] - points[0][0]);
    if (Math.abs(area) < 1e-9) return null;

    if (Array.isArray(polygon.right) && polygon.right.length > 0) {
      if (polygon.right.length !== 1 ||
          !Number.isInteger(polygon.right[0]) ||
          polygon.right[0] < 0 || polygon.right[0] > 2) return null;
      return '直角';
    }

    const dots = points.map((p, i) => {
      const a = points[(i + 1) % 3];
      const b = points[(i + 2) % 3];
      return (a[0] - p[0]) * (b[0] - p[0]) +
        (a[1] - p[1]) * (b[1] - p[1]);
    });
    const scale = Math.max(...points.flat().map(Math.abs), 1);
    const tolerance = 1e-8 * scale * scale;
    if (dots.some(d => Math.abs(d) <= tolerance)) return '直角';
    return dots.some(d => d < 0) ? '鈍角' : '銳角';
  }

  function markedSideAnswer(text, figure) {
    if (figure?.type !== 'polygons' || !Array.isArray(figure.items)) return null;
    const m = text.match(/三角形\s*([^的\s]+)\s*的三條邊合起來長\s*(\d+)\s*公分/);
    if (!m) return null;
    const polygons = figure.items.filter(p => String(p.label) === m[1]);
    if (polygons.length !== 1) return null;
    const polygon = polygons[0];
    if (!Array.isArray(polygon.points) || polygon.points.length !== 3 ||
        !Array.isArray(polygon.ticks) || !Array.isArray(polygon.sides)) return null;

    const marks = new Map();
    for (const tick of polygon.ticks) {
      if (!Array.isArray(tick) || !Number.isInteger(tick[0]) ||
          tick[0] < 0 || tick[0] > 2 || !Number.isInteger(tick[1]) ||
          tick[1] <= 0 || marks.has(tick[0])) return null;
      marks.set(tick[0], tick[1]);
    }

    const groups = new Map();
    for (const [edge, mark] of marks) {
      if (!groups.has(mark)) groups.set(mark, []);
      groups.get(mark).push(edge);
    }
    const equalGroups = [...groups.values()].filter(g => g.length === 2);
    if (equalGroups.length !== 1 || marks.size !== 2) return null;
    const equal = equalGroups[0];
    const other = [0, 1, 2].find(i => !equal.includes(i));

    const known = new Map();
    for (const side of polygon.sides) {
      const value = String(side.text ?? '').match(/^\s*(\d+)\s*公分\s*$/);
      if (!Number.isInteger(side.at) || side.at < 0 || side.at > 2 ||
          !value || known.has(side.at)) return null;
      known.set(side.at, Number(value[1]));
    }

    const perimeter = Number(m[2]);
    const equalKnown = equal.filter(i => known.has(i)).map(i => known.get(i));
    if (equalKnown.length === 2 && equalKnown[0] !== equalKnown[1]) return null;

    let equalLength = equalKnown[0];
    let otherLength = known.get(other);
    if (equalLength === undefined && otherLength !== undefined) {
      equalLength = (perimeter - otherLength) / 2;
    } else if (otherLength === undefined && equalLength !== undefined) {
      otherLength = perimeter - 2 * equalLength;
    }
    if (!Number.isSafeInteger(equalLength) || !Number.isSafeInteger(otherLength) ||
        equalLength <= 0 || otherLength <= 0 ||
        2 * equalLength + otherLength !== perimeter ||
        2 * equalLength <= otherLength) return null;

    if (/沒有記號的那一邊長/.test(text)) return number(otherLength);
    if (/有記號的一邊長/.test(text)) return number(equalLength);
    return null;
  }

  function solveItem(item) {
    const response = item?.response;
    if (!response || typeof response.type !== 'string') return null;

    const prompt = String(item.prompt ?? '').replace(/,/g, '');
    const context = String(block?.context ?? '').replace(/,/g, '');
    const text = `${context}\n${prompt}`;
    const figure = item.figure ?? block?.figure;

    if (response.type === 'vertical') return vertical(response);

    if (response.type === 'number') {
      let m = text.match(/正三角形[^。]*三條邊合起來長\s*(\d+)\s*公分[^。]*每邊長/);
      if (m) {
        const perimeter = Number(m[1]);
        return perimeter % 3 === 0 ? number(perimeter / 3) : null;
      }

      m = text.match(/正三角形[^。]*三邊[^。]*每邊長\s*(\d+)\s*公分/);
      if (m && /至少需要|周長|合起來/.test(text)) {
        return number(Number(m[1]) * 3);
      }

      m = text.match(/兩根各長\s*(\d+)\s*公分[^。]*另一根長\s*(\d+)\s*公分/);
      if (m && /三根[^。]*合起來/.test(text)) {
        return number(2 * Number(m[1]) + Number(m[2]));
      }

      if (/相同記號/.test(text) && /三條邊合起來長/.test(text)) {
        return markedSideAnswer(text, figure);
      }

      if (/全等/.test(text)) {
        const map = correspondence(text);
        if (!map) return null;

        m = text.match(/角\s*([A-Za-z])\s*是\s*(\d+)\s*度[^。]*角\s*([A-Za-z])\s*是幾度/);
        if (m && map.get(m[1].toUpperCase()) === m[3].toUpperCase()) {
          return number(Number(m[2]));
        }

        m = text.match(/([A-Za-z]{2})\s*長\s*(\d+)\s*公分[^。]*([A-Za-z]{2})\s*長幾公分/);
        if (m) {
          const mapped = [...m[1].toUpperCase()].map(c => map.get(c) || '').join('');
          if (sameEdge(mapped, m[3].toUpperCase())) return number(Number(m[2]));
        }

        m = text.match(/找出\s*([A-Za-z]{2})\s*長幾公分/);
        if (m && figure?.type === 'table' && Array.isArray(figure.rows)) {
          const mapped = [...m[1].toUpperCase()].map(c => map.get(c) || '').join('');
          const matches = figure.rows.filter(row =>
            Array.isArray(row) &&
            sameEdge(String(row[0]).trim().toUpperCase(), mapped)
          );
          if (matches.length === 1 && /^\d+$/.test(String(matches[0][1]).trim())) {
            return number(Number(matches[0][1]));
          }
        }
      }

      if (/兩個正三角形/.test(text) && /邊長相差/.test(text) &&
          figure?.type === 'table' && Array.isArray(figure.rows)) {
        const column = Array.isArray(figure.head)
          ? figure.head.findIndex(h => /三邊長/.test(String(h)))
          : -1;
        if (column < 0) return null;
        const sides = [];
        for (const row of figure.rows) {
          if (!Array.isArray(row)) return null;
          const cell = String(row[column] ?? '').trim();
          if (!/^\d+\s*[、，,]\s*\d+\s*[、，,]\s*\d+$/.test(cell)) return null;
          const values = cell.split(/[、，,]/).map(Number);
          if (values[0] === values[1] && values[1] === values[2]) {
            sides.push(values[0]);
          }
        }
        return sides.length === 2 ? number(Math.abs(sides[0] - sides[1])) : null;
      }
      return null;
    }

    if (response.type === 'choice') {
      if (/三個角都是銳角/.test(text) && /哪一種三角形/.test(text)) {
        return choice(response, o => o.trim() === '銳角三角形');
      }

      let m = text.match(/有一個角是\s*(\d+)\s*度[^。]*。?[^。]*哪一種三角形/);
      if (m) {
        const angle = Number(m[1]);
        const name = angle === 90 ? '直角三角形'
          : angle > 90 && angle < 180 ? '鈍角三角形' : null;
        return name ? choice(response, o => o.trim() === name) : null;
      }

      m = text.match(/圖中哪一個是(銳角|直角|鈍角)三角形/);
      if (m && figure?.type === 'polygons' && Array.isArray(figure.items)) {
        const classified = figure.items.map(p => ({
          label: String(p.label ?? '').trim(),
          type: triangleType(p)
        }));
        if (classified.some(p => !p.label || !p.type) ||
            new Set(classified.map(p => p.label)).size !== classified.length) return null;
        const winners = classified.filter(p => p.type === m[1]).map(p => p.label);
        return choice(response, o => winners.includes(o.trim()));
      }

      if (/兩邊各長\s*\d+\s*公分/.test(text) && /同時符合哪兩個名稱/.test(text)) {
        const angleName = /一個鈍角/.test(text) ? '鈍角三角形'
          : /一個直角/.test(text) ? '直角三角形' : null;
        if (angleName) {
          return choice(response, o => {
            const parts = o.split(/[、，,]/).map(s => s.trim());
            return parts.length === 2 &&
              parts.includes('等腰三角形') && parts.includes(angleName);
          });
        }
      }

      if (/說得對嗎/.test(text)) {
        const quote = text.match(/[「『]([^」』]+)[」』]/)?.[1];
        if (!quote) return null;
        let correct = null;
        if (/兩個三角形各有一條邊長\s*\d+\s*公分[^。]*就一定全等/.test(quote)) {
          correct = false;
        } else {
          const statement = quote.match(
            /全等三角形的對應邊一樣長[^。]*。[^。]*一條邊長\s*(\d+)\s*公分[^。]*對應邊也長\s*(\d+)\s*公分/
          );
          if (statement) correct = Number(statement[1]) === Number(statement[2]);
        }
        if (correct !== null) {
          return choice(response, o => o.trim() === (correct ? '對' : '不對'));
        }
      }

      if (/三角形全等/.test(text) && /三邊長分別是/.test(text) &&
          /誰的做法正確/.test(text)) {
        const lengths = text.match(/三邊長分別是\s*(\d+)\s*、\s*(\d+)\s*、\s*(\d+)/);
        if (!lengths || !Array.isArray(response.options)) return null;
        const expected = lengths.slice(1).map(Number).sort((a, b) => a - b);
        const winners = [];
        for (const option of response.options) {
          const escaped = String(option).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const re = new RegExp(
            escaped + '\\s*用\\s*(\\d+(?:\\s*[＋+]\\s*\\d+)+)\\s*算'
          );
          const match = text.match(re);
          if (!match) continue;
          const terms = match[1].split(/[＋+]/)
            .map(s => Number(s.trim())).sort((a, b) => a - b);
          if (terms.length === 3 && terms.every((v, i) => v === expected[i])) {
            winners.push(option);
          }
        }
        return choice(response, o => winners.includes(o));
      }

      if (/再把紙片(翻到背面|轉個方向|移到旁邊)/.test(text) && /誰說得對/.test(text)) {
        if (!Array.isArray(response.options)) return null;
        const winners = [];
        for (const option of response.options) {
          const escaped = String(option).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const re = new RegExp(
            escaped + '\\s*說\\s*[：:]\\s*[「『]\\s*兩個三角形全等\\s*[。！!]?\\s*[」』]'
          );
          if (re.test(text)) winners.push(option);
        }
        return choice(response, o => winners.includes(o));
      }
    }

    return null;
  }

  if (!Array.isArray(block?.items)) return [];
  return block.items.map(item => {
    try {
      return solveItem(item);
    } catch {
      return null;
    }
  });
}
