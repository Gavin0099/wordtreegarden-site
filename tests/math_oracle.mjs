// Only student-visible information is used.
function checkStep(a, b, op, limits) {
  if (a < 0 || b < 0 || (op === '-' && a < b)) {
    limits.push('生活數量為負');
    return;
  }
  let x = a, y = b, carry = 0, count = 0;
  while (x || y) {
    carry = op === '+' ? Number(x % 10 + y % 10 + carry >= 10) : Number(x % 10 - carry < y % 10);
    count += carry;
    x = Math.floor(x / 10);
    y = Math.floor(y / 10);
  }
  if (count > (op === '+' ? 2 : 1)) limits.push('進位或退位次數超綱');
}

export function solveBlock(block, templateId, grade) {
  if (!block || !Array.isArray(block.items) || ![1, 2].includes(grade)) throw new Error('invalid block or grade');
  return block.items.map((item, index) => {
    const r = item.response || {};
    const f = item.figure || block.figure;
    const p = item.prompt || '';
    const limits = [];
    const visible = JSON.stringify({context: block.context, figure: block.figure, item});
    const ceiling = grade === 1 ? 100 : 1000;
    for (const n of visible.match(/\d+/g) || []) if (+n > ceiling) limits.push(`數字 ${n} 超過上限`);
    if (grade === 1 && /[＞＜□]/.test(visible)) limits.push('一年級出現禁止符號');
    if (grade === 2 && /除/.test(visible)) limits.push('二年級出現除字');
    let expected, a, b, op;
    if (r.type === 'vertical' && Number.isInteger(r.a) && Number.isInteger(r.b) && ['+', '-'].includes(r.op)) {
      ({a, b, op} = r);
      expected = {kind: 'number', value: op === '+' ? a + b : a - b};
    } else if (r.type === 'compare' && Number.isInteger(r.left) && Number.isInteger(r.right)) {
      expected = {kind: 'compare', value: r.left > r.right ? '>' : r.left < r.right ? '<' : '='};
    } else if (r.type === 'number' && f?.type === 'blocks' && p.includes('圖中合起來是多少')) {
      expected = {kind: 'number', value: 100 * f.hundreds + 10 * f.tens + f.ones};
    } else if (r.type === 'number' && f?.type === 'coins' && p.includes('圖中一共有多少元')) {
      expected = {kind: 'number', value: f.coins.reduce((x, y) => x + y, 0)};
    } else if (r.type === 'number' && f?.type === 'groups' && p.includes('一共有幾個點')) {
      expected = {kind: 'number', value: f.groups * f.each};
    } else if (r.type === 'number' && /^(\d+) 個十和 (\d+) 個一合起來是多少？$/.test(p)) {
      const m = p.match(/^(\d+) 個十和 (\d+) 個一/);
      expected = {kind: 'number', value: 10 * +m[1] + +m[2]};
    } else if (r.type === 'number' && /^(\d+) 個百、(\d+) 個十、(\d+) 個一合起來是多少？$/.test(p)) {
      const m = p.match(/^(\d+) 個百、(\d+) 個十、(\d+) 個一/);
      expected = {kind: 'number', value: 100 * +m[1] + 10 * +m[2] + +m[3]};
    } else if (r.type === 'number' && /^(\d+) [＋－×] (\d+) ＝ （　　）$/.test(p)) {
      const m = p.match(/^(\d+) ([＋－×]) (\d+)/);
      a = +m[1]; b = +m[3]; op = {'＋': '+', '－': '-', '×': '*'}[m[2]];
      expected = {kind: 'number', value: op === '+' ? a + b : op === '-' ? a - b : a * b};
    } else if (r.type === 'order' && /^把 [\d、]+ 從小排到大。$/.test(p)) {
      expected = {kind: 'order', values: p.match(/\d+/g).map(Number).sort((x, y) => x - y)};
      if (expected.values.length !== r.count) limits.push('排序數量不符');
    } else if (r.type === 'choice' && p === '哪一個數比較大？圈起來。' && r.options.every(x => /^\d+$/.test(x))) {
      const values = r.options.map(Number), max = Math.max(...values);
      expected = {kind: 'choice', indexes: values.flatMap((x, i) => x === max ? [i] : [])};
      if (expected.indexes.length !== 1 || r.multi) limits.push('選項答案數不符');
    } else if (r.type === 'number' && /^數一個一個變大。空格要填多少？/.test(p)) {
      const sequence = p.split('\n')[1].split('、');
      const blank = sequence.findIndex(x => x.includes('（'));
      const first = sequence.findIndex(x => /^\d+$/.test(x));
      if (blank < 0 || first < 0 || sequence.some((x, i) => i !== blank && +x !== +sequence[first] + i - first)) throw new Error('invalid sequence');
      expected = {kind: 'number', value: +sequence[first] + blank - first};
    } else if (r.type === 'number' && /^(\d+) 的 (\d+) 倍是多少？$/.test(p)) {
      const m = p.match(/^(\d+) 的 (\d+) 倍/);
      expected = {kind: 'number', value: +m[1] * +m[2]};
    } else if (r.type === 'number' && /^一[個張] (\d+) 元(?:硬幣|紙鈔)?可以換成幾[個張] (\d+) 元(?:硬幣|紙鈔)?？$/.test(p)) {
      const m = p.match(/^一[個張] (\d+) 元(?:硬幣|紙鈔)?可以換成幾[個張] (\d+) 元/);
      if (+m[1] % +m[2]) throw new Error('invalid exchange');
      expected = {kind: 'number', value: +m[1] / +m[2]};
    } else if (r.type === 'number' && /^買 (\d+) 元的東西，付 (\d+) 元，要找回多少元？$/.test(p)) {
      const m = p.match(/^買 (\d+) 元的東西，付 (\d+) 元/);
      a = +m[2]; b = +m[1]; op = '-';
      expected = {kind: 'number', value: a - b};
    } else if (r.type === 'number' && /^(\d+) ＋ □ ＝ (\d+)，□ 是多少？$/.test(p)) {
      const m = p.match(/^(\d+) ＋ □ ＝ (\d+)/);
      a = +m[2]; b = +m[1]; op = '-';
      expected = {kind: 'number', value: a - b};
    } else if (r.type === 'number' && /^(\d+) － □ ＝ (\d+)，□ 是多少？$/.test(p)) {
      const m = p.match(/^(\d+) － □ ＝ (\d+)/);
      a = +m[1]; b = +m[2]; op = '-';
      expected = {kind: 'number', value: a - b};
    } else if (r.type === 'number' && /^□ － (\d+) ＝ (\d+)，□ 是多少？$/.test(p)) {
      const m = p.match(/^□ － (\d+) ＝ (\d+)/);
      a = +m[1]; b = +m[2]; op = '+';
      expected = {kind: 'number', value: a + b};
    } else if (r.type === 'choice' && f?.type === 'coinsets' && p === '哪一堆的錢比較多？圈起來。') {
      const sums = f.sets.map(x => x.coins.reduce((a, b) => a + b, 0));
      const max = Math.max(...sums);
      expected = {kind: 'choice', indexes: r.options.flatMap((label, i) => f.sets.some((x, j) => x.label === label && sums[j] === max) ? [i] : [])};
      if (expected.indexes.length !== 1) limits.push('選項答案數不符');
    } else if (templateId === 'T03-l1' && f?.type === 'prices' && r.type === 'coins' && /不用找錢|剛剛好/.test(p)) {
      const named = f.items.filter(x => p.includes(x.name));
      let target;
      if (named.length === 1) target = named[0].price;
      else if (index > 0 && /同樣買/.test(p)) {
        const previous = f.items.filter(x => block.items[index - 2]?.prompt.includes(x.name));
        if (previous.length === 1) target = previous[0].price;
      }
      if (!Number.isInteger(target)) throw new Error('UNSUPPORTED coin target: ' + p);
      const ways = new Set();
      function enumerate(i, sum, selected) {
        if (i === r.coins.length) {
          if (sum === target) ways.add(JSON.stringify([...selected].sort((a, b) => a - b)));
          return;
        }
        enumerate(i + 1, sum, selected);
        if (sum + r.coins[i] <= target) enumerate(i + 1, sum + r.coins[i], [...selected, r.coins[i]]);
      }
      enumerate(0, 0, []);
      const different = /另一種拿法|不一樣的拿法/.test(p);
      if (ways.size < (different ? 2 : 1)) limits.push('付錢拿法不足');
      expected = {kind: 'coinsum', target, differentFromPrevious: different};
      const accept = (actual, previous) => {
        if (actual?.kind !== 'coinsum' || actual.target !== target || !Array.isArray(actual.example)) return false;
        const key = JSON.stringify([...actual.example].sort((a, b) => a - b));
        if (!ways.has(key)) return false;
        if (!different) return true;
        if (!Array.isArray(previous?.example)) return false;
        return key !== JSON.stringify([...previous.example].sort((a, b) => a - b));
      };
      return {expected, limits, accept};
    } else if (/^T04-l[12]$/.test(templateId) && f?.type === 'rows') {
      const counts = f.rows.map(x => x.count);
      const named = text => f.rows.filter(x => text.includes(x.label));
      const choose = truth => ({kind: 'choice', indexes: r.options.flatMap((x, i) => x === truth ? [i] : [])});
      if (r.type === 'number' && /最多的一盒比最少的一盒多/.test(p)) {
        a = Math.max(...counts); b = Math.min(...counts); op = '-';
        expected = {kind: 'number', value: a - b};
      } else if (r.type === 'choice' && /拿哪兩盒/.test(p)) {
        const m = p.match(/需要 (\d+)/);
        if (!m) throw new Error('UNSUPPORTED ' + p);
        expected = {kind: 'choice', indexes: r.options.flatMap((x, i) => {
          const rows = named(x);
          if (rows.length !== 2) throw new Error('UNSUPPORTED ' + x);
          return rows[0].count + rows[1].count === +m[1] ? [i] : [];
        })};
      } else if (r.type === 'choice' && /再放進/.test(p)) {
        const rows = named(p), m = p.match(/再放進 (\d+)/);
        if (rows.length !== 2 || !m) throw new Error('UNSUPPORTED ' + p);
        const ordered = rows.sort((x, y) => p.indexOf(x.label) - p.indexOf(y.label));
        expected = choose(ordered[0].count + +m[1] === ordered[1].count ? '對' : '不對');
      } else if (r.type === 'choice' && /哪些隊的人數還不夠/.test(p)) {
        const m = p.match(/至少要有 (\d+)/);
        if (!m) throw new Error('UNSUPPORTED ' + p);
        expected = {kind: 'choice', indexes: r.options.flatMap((x, i) => {
          const row = f.rows.find(row => row.label === x);
          if (!row) throw new Error('UNSUPPORTED ' + x);
          return row.count < +m[1] ? [i] : [];
        })};
      } else if (r.type === 'choice' && /坐得下嗎/.test(p)) {
        const rows = named(p), m = p.match(/可以坐 (\d+)/);
        if (rows.length !== 2 || !m) throw new Error('UNSUPPORTED ' + p);
        expected = choose(rows[0].count + rows[1].count <= +m[1] ? '坐得下' : '坐不下');
      } else if (r.type === 'number' && /人數最多的一隊比/.test(p)) {
        const rows = named(p);
        if (rows.length !== 1) throw new Error('UNSUPPORTED ' + p);
        a = Math.max(...counts); b = rows[0].count; op = '-';
        expected = {kind: 'number', value: a - b};
      } else throw new Error('UNSUPPORTED ' + p);
      if (expected.kind === 'choice' && (r.multi ? !expected.indexes.length || expected.indexes.length === r.options.length : expected.indexes.length !== 1)) limits.push('選項答案數不符');
    } else if (templateId === 'T02-b4' && r.type === 'choice') {
      const target = p.match(/^哪一個算式的答案是 (\d+)？圈起來。$/);
      if (!target) throw new Error('UNSUPPORTED ' + p);
      expected = {kind: 'choice', indexes: r.options.flatMap((x, i) => {
        const m = x.match(/^(\d+) ([＋－]) (\d+)$/);
        if (!m) throw new Error('UNSUPPORTED option ' + x);
        const left = +m[1], right = +m[3];
        const result = m[2] === '＋' ? left + right : left - right;
        if (m[2] === '＋' && !(left >= 1 && left <= 10 && right >= 1 && right <= 10)) limits.push('一年級加法超綱');
        if (m[2] === '－' && !(right <= 10 && result >= 0 && result <= 10 && left <= 20)) limits.push('一年級減法超綱');
        return result === +target[1] ? [i] : [];
      })};
      if (expected.indexes.length !== 1 || r.multi) limits.push('選項答案數不符');
    } else if (templateId === 'T03-l1' && f?.type === 'coins' && r.type === 'choice' && block.figure?.type === 'prices') {
      if (!/夠買哪些東西/.test(p)) throw new Error('UNSUPPORTED ' + p);
      const total = f.coins.reduce((x, y) => x + y, 0);
      expected = {kind: 'choice', indexes: r.options.flatMap((name, i) => {
        const match = block.figure.items.filter(x => x.name === name);
        if (match.length !== 1) throw new Error('UNSUPPORTED item ' + name);
        return match[0].price <= total ? [i] : [];
      })};
      if (!expected.indexes.length || expected.indexes.length === r.options.length) limits.push('複選答案數不符');
    } else if (templateId === 'T08-l1' && f?.type === 'prices') {
      const money = (block.context || '').match(/可以用 (\d+) 元/);
      if (!money) throw new Error('UNSUPPORTED ' + block.context);
      const pairCost = text => {
        const names = f.items.filter(x => text.includes(x.name));
        if (names.length !== 2) throw new Error('UNSUPPORTED pair ' + text);
        return names[0].price + names[1].price;
      };
      if (r.type === 'number' && /一共要多少元/.test(p)) {
        expected = {kind: 'number', value: pairCost(p)};
      } else if (r.type === 'choice' && /哪些買法不會超過/.test(p)) {
        expected = {kind: 'choice', indexes: r.options.flatMap((x, i) => pairCost(x) <= +money[1] ? [i] : [])};
        if (!expected.indexes.length || expected.indexes.length === r.options.length) limits.push('複選答案數不符');
      } else if (r.type === 'number' && /最多會剩下多少元/.test(p)) {
        const prices = f.items.map(x => x.price).sort((a, b) => a - b);
        if (prices.length < 2 || prices[0] + prices[1] > +money[1]) throw new Error('UNSUPPORTED affordable pair');
        expected = {kind: 'number', value: +money[1] - prices[0] - prices[1]};
      } else throw new Error('UNSUPPORTED ' + p);
      if (r.type === 'number' && /一共要多少元/.test(p)) {
        const pair = f.items.filter(x => p.includes(x.name));
        checkStep(pair[0].price, pair[1].price, '+', limits);
      } else if (r.type === 'choice') {
        for (const option of r.options) {
          const pair = f.items.filter(x => option.includes(x.name));
          checkStep(pair[0].price, pair[1].price, '+', limits);
        }
      } else {
        const prices = f.items.map(x => x.price).sort((a, b) => a - b);
        checkStep(prices[0], prices[1], '+', limits);
        checkStep(+money[1], prices[0] + prices[1], '-', limits);
      }
    } else if (templateId === 'T08-l2' && f?.type === 'plans') {
      const people = (block.context || '').match(/有 (\d+) 人參加/);
      if (!people) throw new Error('UNSUPPORTED ' + block.context);
      const plans = f.plans.map(x => {
        const m = x.text.match(/^(\d+) .+，每. (\d+) .(?:，再加 (\d+) .)?$/);
        if (!m) throw new Error('UNSUPPORTED plan ' + x.text);
        return {label: x.label, value: +m[1] * +m[2] + +(m[3] || 0)};
      });
      const first = plans.find(x => x.label === '甲'), second = plans.find(x => x.label === '乙');
      if (!first || !second) throw new Error('UNSUPPORTED plans');
      if (r.type === 'number' && /用甲方法，一共準備了/.test(p)) expected = {kind: 'number', value: first.value};
      else if (r.type === 'number' && /忘了再加.*會少幾/.test(p)) {
        // Only the packs printed in the question count here; the extra pieces are left out.
        const packs = p.match(/只準備 (\d+) /), each = f.plans.find(x => x.label === '甲').text.match(/每. (\d+) /);
        const have = +packs[1] * +each[1];
        expected = {kind: 'number', value: +people[1] - have};
        checkStep(+people[1], have, '-', limits);
        if (expected.value <= 0) limits.push('不會少，題目不成立');
      }
      else if (r.type === 'choice' && /用乙方法，每個人都拿得到/.test(p)) {
        expected = {kind: 'choice', indexes: r.options.flatMap((x, i) => x === (second.value >= +people[1] ? '對' : '不對') ? [i] : [])};
        if (expected.indexes.length !== 1) limits.push('選項答案數不符');
      } else throw new Error('UNSUPPORTED ' + p);
      if (first.value < +people[1]) limits.push('生活數量為負');
      const firstPlan = f.plans.find(x => x.label === '甲').text.match(/^(\d+) .+，每. (\d+) .(?:，再加 (\d+) .)?$/);
      if (firstPlan[3]) checkStep(+firstPlan[1] * +firstPlan[2], +firstPlan[3], '+', limits);
    } else if (templateId === 'T07-l1' && f?.type === 'plans') {
      const need = (block.context || '').match(/需要 (\d+)/);
      if (!need) throw new Error('UNSUPPORTED ' + block.context);
      const values = f.plans.map(x => {
        const m = x.text.match(/^(\d+) .+，每. (\d+) /);
        if (!m) throw new Error('UNSUPPORTED plan ' + x.text);
        return +m[1] * +m[2];
      });
      if (r.type === 'number' && /甲組合一共有/.test(p)) {
        const i = f.plans.findIndex(x => x.label === '甲');
        if (i < 0) throw new Error('UNSUPPORTED ' + p);
        expected = {kind: 'number', value: values[i]};
      } else if (r.type === 'choice' && /哪些組合的數量夠用/.test(p)) {
        expected = {kind: 'choice', indexes: r.options.flatMap((x, i) => f.plans.some((plan, j) => plan.label === x && values[j] >= +need[1]) ? [i] : [])};
      } else if (r.type === 'choice' && /剩下最少/.test(p)) {
        const eligible = values.filter(x => x >= +need[1]);
        const best = Math.min(...eligible);
        expected = {kind: 'choice', indexes: r.options.flatMap((x, i) => f.plans.some((plan, j) => plan.label === x && values[j] === best) ? [i] : [])};
      } else throw new Error('UNSUPPORTED ' + p);
      if (expected.kind === 'choice' && (r.multi ? !expected.indexes.length || expected.indexes.length === r.options.length : expected.indexes.length !== 1)) limits.push('選項答案數不符');
    } else if (templateId === 'T07-l2' && f?.type === 'array') {
      if (r.type === 'number' && /一共有幾棵/.test(p)) {
        expected = {kind: 'number', value: f.rows * f.cols};
      } else if (r.type === 'choice' && /全部只會多 1 棵/.test(p)) {
        expected = {kind: 'choice', indexes: r.options.flatMap((x, i) => x === (f.rows === 1 ? '對' : '不對') ? [i] : [])};
      } else if (r.type === 'choice' && /哪一個會多種比較多棵/.test(p)) {
        const name = f.cols > f.rows ? '甲' : '乙';
        expected = {kind: 'choice', indexes: r.options.flatMap((x, i) => x === name ? [i] : [])};
        if (f.rows === f.cols) limits.push('選項答案不唯一');
      } else throw new Error('UNSUPPORTED ' + p);
      if (expected.kind === 'choice' && expected.indexes.length !== 1) limits.push('選項答案數不符');
    } else if (templateId === 'T03-a1' && r.type === 'number') {
      const m = p.match(/賣 (\d+) 元。.*付了一個 (\d+) 元(?:硬幣|紙鈔)?。要找回多少元/);
      if (!m) throw new Error('UNSUPPORTED ' + p);
      a = +m[2]; b = +m[1]; op = '-';
      expected = {kind: 'number', value: a - b};
      if (a - b > 9) limits.push('錢數之差超過 9');
    } else if (templateId === 'T03-a2' && r.type === 'number') {
      const n = [...p.matchAll(/(\d+) 元/g)].map(x => +x[1]);
      if (n.length !== 2 || !/各買一[個張份]/.test(p)) throw new Error('UNSUPPORTED ' + p);
      a = n[0]; b = n[1]; op = '+';
      expected = {kind: 'number', value: a + b};
    } else if (templateId === 'T03-a3' && f?.type === 'coins' && r.type === 'choice') {
      const m = p.match(/想買一個 (\d+) 元/);
      if (!m || !/錢夠不夠/.test(p)) throw new Error('UNSUPPORTED ' + p);
      const enough = f.coins.reduce((x, y) => x + y, 0) >= +m[1];
      expected = {kind: 'choice', indexes: r.options.flatMap((x, i) => x === (enough ? '夠' : '不夠') ? [i] : [])};
      if (expected.indexes.length !== 1) limits.push('選項答案數不符');
    } else if (templateId === 'T03-l2' && f?.type === 'coinsets') {
      const totals = f.sets.map(x => x.coins.reduce((a, b) => a + b, 0));
      if (f.sets.length !== 2) throw new Error('UNSUPPORTED sets');
      if (r.type === 'number' && /存錢筒裡有多少元/.test(p)) {
        const matches = f.sets.flatMap((x, i) => p.includes(x.label) ? [i] : []);
        if (matches.length !== 1) throw new Error('UNSUPPORTED ' + p);
        expected = {kind: 'number', value: totals[matches[0]]};
      } else if (r.type === 'number' && /多幾元/.test(p)) {
        const names = f.sets.flatMap((x, i) => p.includes(x.label) ? [i] : []);
        if (names.length !== 2) throw new Error('UNSUPPORTED ' + p);
        const first = p.indexOf(f.sets[0].label) < p.indexOf(f.sets[1].label) ? 0 : 1;
        expected = {kind: 'number', value: totals[first] - totals[1 - first]};
        if (expected.value < 0 || expected.value > 9) limits.push('錢數之差不符範圍');
      } else if (r.type === 'choice' && /硬幣比較(多|少)個，(所以|但是)我的錢比較多/.test(p)) {
        const who = f.sets.flatMap((x, i) => p.includes(x.label + '說') ? [i] : []);
        if (who.length !== 1) throw new Error('UNSUPPORTED ' + p);
        const other = 1 - who[0], pieces = f.sets.map(x => x.coins.length);
        const more = /比較多個/.test(p);
        if (more ? pieces[who[0]] <= pieces[other] : pieces[who[0]] >= pieces[other]) limits.push('硬幣個數和說法不符');
        const truth = totals[who[0]] > totals[other];
        expected = {kind: 'choice', indexes: r.options.flatMap((x, i) => x === (truth ? '對' : '不對') ? [i] : [])};
        if (expected.indexes.length !== 1) limits.push('選項答案數不符');
      } else throw new Error('UNSUPPORTED ' + p);
    } else if (templateId === 'T01-a1' && r.type === 'choice' && /號碼小的先/.test(p)) {
      const matches = [...p.matchAll(/([小阿][^，。 ]+)拿到 (\d+) 號/g)];
      if (matches.length !== 2) throw new Error('UNSUPPORTED ' + p);
      const min = Math.min(...matches.map(x => +x[2]));
      expected = {kind: 'choice', indexes: r.options.flatMap((x, i) => matches.some(m => m[1] === x && +m[2] === min) ? [i] : [])};
      if (expected.indexes.length !== 1) limits.push('選項答案數不符');
    } else if (templateId === 'T05-a2' && r.type === 'choice' && /誰跳得最多/.test(p)) {
      const values = r.options.map(name => {
        const m = p.match(new RegExp(name + ' (\\d+) 下'));
        if (!m) throw new Error('UNSUPPORTED ' + p);
        return +m[1];
      });
      const max = Math.max(...values);
      expected = {kind: 'choice', indexes: values.flatMap((x, i) => x === max ? [i] : [])};
      if (expected.indexes.length !== 1) limits.push('選項答案數不符');
    } else if (templateId === 'T01-a3' && r.type === 'number') {
      const m = p.match(/(\d+) 號的(前|後)一個是幾號/);
      if (!m) throw new Error('UNSUPPORTED ' + p);
      expected = {kind: 'number', value: +m[1] + (m[2] === '前' ? -1 : 1)};
    } else if (templateId === 'T05-b2' && r.type === 'number' && /個百/.test(p)) {
      const hundreds = p.match(/(\d+) 個百/), tens = p.match(/(\d+) 個十/), ones = p.match(/(\d+) 個一/);
      expected = {kind: 'number', value: 100 * +(hundreds?.[1] || 0) + 10 * +(tens?.[1] || 0) + +(ones?.[1] || 0)};
    } else if (templateId === 'T06-b1' && /^□ ＋ (\d+) ＝ (\d+)/.test(p)) {
      const m = p.match(/^□ ＋ (\d+) ＝ (\d+)/);
      expected = {kind: 'number', value: +m[2] - +m[1]};
    } else if (/^T(01-a2|02-a[124]|05-a[13]|06-a2|07-a[123]|08-a[123])$/.test(templateId) && r.type === 'number') {
      const n = (p.match(/\d+/g) || []).map(Number);
      let value;
      if (templateId === 'T01-a2' && n.length === 3 && /每 10/.test(p)) value = n[0] * n[1] + n[2];
      else if (templateId === 'T05-a1' && n.length === 5 && n[0] === 100 && n[1] === 10) value = 100 * n[2] + 10 * n[3] + n[4];
      else if (templateId === 'T05-a1' && n.length === 4 && n[0] === 100 && n[1] === 10) value = 100 * n[2] + n[3]; // no packs of ten
      else if (['T02-a1','T02-a4','T05-a3','T06-a2'].includes(templateId) && n.length === 2) value = n[0] + n[1];
      else if (templateId === 'T02-a2' && n.length === 2) value = n[0] - n[1];
      else if (/^T07-a[123]$/.test(templateId) && n.length === 2) value = n[0] * n[1];
      else if (templateId === 'T08-a1' && n.length === 3) value = n[0] - n[1] + n[2];
      else if (templateId === 'T08-a2' && n.length === 3) value = n[0] * n[1] + n[2];
      else if (templateId === 'T08-a3' && n.length === 3) value = n[0] * n[1] - n[2];
      if (value === undefined) throw new Error('UNSUPPORTED wording ' + templateId + ': ' + p);
      expected = {kind: 'number', value};
      if (['T02-a1', 'T02-a4', 'T05-a3', 'T06-a2'].includes(templateId)) {
        a = n[0]; b = n[1]; op = '+';
      } else if (templateId === 'T02-a2') {
        a = n[0]; b = n[1]; op = '-';
      } else if (templateId === 'T08-a1') {
        checkStep(n[0], n[1], '-', limits);
        checkStep(n[0] - n[1], n[2], '+', limits);
      } else if (templateId === 'T08-a2') {
        checkStep(n[0] * n[1], n[2], '+', limits);
      } else if (templateId === 'T08-a3') {
        checkStep(n[0] * n[1], n[2], '-', limits);
      } else if (!/^T(01-a2|05-a1|07-a[123])$/.test(templateId)) {
        limits.push('尚未完整驗證運算的年級界線');
      }
    } else if (/^T(02-a3|05-a4|06-a[13])$/.test(templateId) && r.type === 'number') {
      const n = (p.match(/\d+/g) || []).map(Number);
      if (n.length !== 2) throw new Error('UNSUPPORTED wording ' + p);
      a = templateId === 'T06-a1' ? n[1] : n[0];
      b = templateId === 'T06-a1' ? n[0] : n[1];
      op = '-';
      expected = {kind: 'number', value: a - b};
    } else {
      throw new Error(`UNSUPPORTED ${templateId || '?'} item ${index + 1}: ${p}`);
    }
    if (op && grade === 1) {
      // N-1-2 asks for adding 0; N-1-3 limits both addends to 10.
      if (op === '+' && !(a >= 0 && a <= 10 && b >= 0 && b <= 10)) limits.push('一年級加法超綱');
      if (op === '-' && !(b >= 0 && b <= 10 && a - b >= 0 && a - b <= 10 && a <= 20)) limits.push('一年級減法超綱');
      if (op === '*') limits.push('一年級乘法超綱');
    }
    if (op && grade === 2 && op !== '*') {
      let x = a, y = b, carry = 0, count = 0;
      while (x || y) {
        carry = op === '+' ? Number(x % 10 + y % 10 + carry >= 10) : Number(x % 10 - carry < y % 10);
        count += carry; x = Math.floor(x / 10); y = Math.floor(y / 10);
      }
      if (count > (op === '+' ? 2 : 1)) limits.push('進位或退位次數超綱');
    }
    if (expected.kind === 'number' && (expected.value < 0 || expected.value > ceiling)) limits.push('答案超出範圍');
    const accept = actual => {
      if (!actual || actual.kind !== expected.kind) return false;
      if (expected.kind === 'order') return JSON.stringify(actual.values) === JSON.stringify(expected.values);
      if (expected.kind === 'choice') return JSON.stringify(actual.indexes) === JSON.stringify(expected.indexes);
      return actual.value === expected.value;
    };
    return {expected, limits, accept};
  });
}
