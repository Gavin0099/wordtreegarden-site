// Original question templates for MATH-300 round 1. The data contract is docs/math-300/CONTRACT.md.
export const MATH_UNITS = [
  {id: 'g1-number', grade: 1, name: '100 以內的數', codes: ['N-1-1']},
  {id: 'g1-addsub', grade: 1, name: '基本加減法', codes: ['N-1-2', 'N-1-3', 'R-1-1']},
  {id: 'g1-money', grade: 1, name: '認識錢幣', codes: ['N-1-4']},
  {id: 'g2-place', grade: 2, name: '1000 以內的數', codes: ['N-2-1', 'R-2-1']},
  {id: 'g2-addsub', grade: 2, name: '加減直式計算', codes: ['N-2-2']},
  {id: 'g2-unknown', grade: 2, name: '找出未知的數', codes: ['N-2-3', 'R-2-4']},
  {id: 'g2-times', grade: 2, name: '乘法', codes: ['N-2-6', 'N-2-7']},
  {id: 'g2-twostep', grade: 2, name: '錢幣與兩步驟問題', codes: ['N-2-5', 'N-2-8']},
];

const digits = (n, size = 4) => Array.from({length: size}, (_, i) => Math.floor(n / 10 ** i) % 10);
export const countCarries = (a, b) => {
  const x = digits(a), y = digits(b);
  let carry = 0, count = 0;
  for (let i = 0; i < 4; i++) { carry = x[i] + y[i] + carry > 9 ? 1 : 0; count += carry; }
  return count;
};
export const countBorrows = (a, b) => {
  const x = digits(a), y = digits(b);
  let borrow = 0, count = 0;
  for (let i = 0; i < 4; i++) { borrow = x[i] - y[i] - borrow < 0 ? 1 : 0; count += borrow; }
  return count;
};
// Redraw until the numbers fit the grade limits; every caller's range has many valid draws.
function until(draw, ok) {
  for (let i = 0; i < 2000; i++) { const value = draw(); if (ok(value)) return value; }
  throw new Error('template range has no valid draw');
}
const sum = list => list.reduce((a, b) => a + b, 0);
const LABELS = ['甲', '乙', '丙'];
const KIDS = ['小安', '小禾', '小宇', '小晴', '阿哲', '小芸'];
const COIN_ORDER = [1000, 500, 100, 50, 10, 5, 1];
// Every distinct way (by number of each coin) to make the target from the printed coins.
export function coinWays(coins, target) {
  const kinds = COIN_ORDER.filter(c => coins.includes(c)).map(c => [c, coins.filter(x => x === c).length]);
  const ways = [];
  const walk = (i, left, used) => {
    if (left === 0) { ways.push(used); return; }
    if (i === kinds.length) return;
    const [coin, have] = kinds[i];
    for (let n = Math.min(have, Math.floor(left / coin)); n >= 0; n--) walk(i + 1, left - n * coin, [...used, ...Array(n).fill(coin)]);
  };
  walk(0, target, []);
  return ways;
}

const cash = value => value >= 100 ? {unit: '張', name: `${value} 元紙鈔`} : {unit: '個', name: `${value} 元硬幣`};
const exchange = (big, small) => `一${cash(big).unit} ${cash(big).name}可以換成幾${cash(small).unit} ${cash(small).name}？`;
const exchangeWork = (big, small) => [`${big / small} ${cash(small).unit} ${cash(small).name}合起來是 ${big} 元。`];
const whole = desc => [{points: 10, desc}];
const steps = [{points: 4, desc: '列式或畫圖能表示題意'}, {points: 4, desc: '計算正確'}, {points: 2, desc: '把結果寫在答的位置'}];
const twoSteps = [{points: 4, desc: '第一步的列式或圖示與結果正確'}, {points: 4, desc: '第二步的列式或圖示與結果正確'}, {points: 2, desc: '把結果寫在答的位置'}];
const carryOn = '第一步算錯、第二步用錯的結果算對時，只扣第一步的分數。';
const anyWay = '可以用算式、畫圖或數一數，方法不限。';
const answerOnly = '只寫正確答案、沒有過程，給 6 分。', answerFull = '只寫正確答案、沒有過程，也給滿分。';
const seenPart = '算式、圖或文字看得出有做到第一項，但合起來算錯，給 6 分；看不出來又答錯，給 0 分。';
const carried = '前面的小題算錯，這一題用錯的數算對，也給滿分。';
// Multi-select items have three options: each wrongly judged option costs two points.
const everyOption = [{points: 5, desc: '三個選項都判斷正確'}], optionScore = '漏圈或多圈合計 1 個給 3 分，2 個給 1 分，3 個或空白給 0 分。不必寫過程。';

const numberItem = (prompt, value, unit, extra = {}) => ({
  prompt, response: {type: 'number', unit, ...(extra.equation ? {equation: true} : {})}, answer: {kind: 'number', value},
  points: 10, rubric: extra.rubric ?? whole('答案正確'), solution: extra.solution, accepts: extra.accepts ?? '只看答案的數是否正確。',
  mistake: extra.mistake, work: extra.work ?? 'none',
});
const word = (prompt, value, unit, solution, mistake, extra = {}) =>
  numberItem(prompt, value, unit, {equation: true, rubric: steps, work: 'large', solution, mistake, ...extra, accepts: `${extra.accepts ?? anyWay}${answerOnly}`});
const choiceItem = (prompt, options, indexes, extra) => ({
  prompt, response: {type: 'choice', options, multi: !!extra.multi, ...(extra.explain ? {explain: true} : {})},
  answer: {kind: 'choice', indexes: [...indexes].sort((a, b) => a - b)}, points: 10, rubric: extra.rubric ?? whole('圈選正確'),
  solution: extra.solution, accepts: extra.accepts ?? '圈選、打勾或寫出選項都可以。', mistake: extra.mistake, work: extra.work ?? 'none',
});
const part = item => ({...item, points: 5, accepts: item.answer.kind === 'number' ? `${item.accepts}${answerFull}` : item.accepts});
const only = item => ({context: null, figure: null, items: [item]});
const pictured = (figure, item) => ({context: null, figure, items: [item]});

const template = (id, grade, unit, kind, codes, prerequisites, evidence, build) => ({
  id, version: 1, family: id.split('-')[0], grade, unit, kind, curriculumCodes: codes, prerequisiteCodes: prerequisites, evidence, build,
});

const T01 = [
  template('T01-b1', 1, 'g1-number', 'basic', ['N-1-1'], [], '看圖說出數量', rng => {
    const tens = rng.int(1, 9), ones = rng.int(0, 9);
    return pictured({type: 'blocks', hundreds: 0, tens, ones}, numberItem('長條是 10，小方塊是 1。圖中合起來是多少？', tens * 10 + ones, '', {
      solution: [`有 ${tens} 個十和 ${ones} 個一，合起來是 ${tens * 10 + ones}。`], mistake: '把一條長條也當成 1。'}));
  }),
  template('T01-b2', 1, 'g1-number', 'basic', ['N-1-1'], [], '用位值說出數', rng => {
    const tens = rng.int(1, 9), ones = rng.int(0, 9);
    return only(numberItem(`${tens} 個十和 ${ones} 個一合起來是多少？`, tens * 10 + ones, '', {
      solution: [`${tens} 個十是 ${tens * 10}，再加上 ${ones} 個一，是 ${tens * 10 + ones}。`], mistake: '把十位和個位的數字寫反。'}));
  }),
  template('T01-b3', 1, 'g1-number', 'basic', ['N-1-1'], [], '知道數的順序', rng => {
    const start = rng.int(8, 96), hole = rng.int(1, 3), row = [0, 1, 2, 3, 4].map(i => start + i);
    return only(numberItem(`數一個一個變大。空格要填多少？\n${row.map((n, i) => i === hole ? '（　　）' : n).join('、')}`, row[hole], '', {
      solution: [`${row[hole - 1]} 的下一個數是 ${row[hole]}。`], mistake: '跨過整十時數錯，例如 39 的下一個數。'}));
  }),
  template('T01-b4', 1, 'g1-number', 'basic', ['N-1-1'], [], '比較數的大小', rng => {
    const [a, b] = until(() => [rng.int(11, 99), rng.int(11, 99)], ([x, y]) => x !== y);
    return only(choiceItem('哪一個數比較大？圈起來。', [String(a), String(b)], [a > b ? 0 : 1], {
      solution: ['先比十位，十位一樣再比個位。', `${Math.max(a, b)} 比較大。`], mistake: '只看個位的數字。'}));
  }),
  template('T01-b5', 1, 'g1-number', 'basic', ['N-1-1'], [], '把數排出順序', rng => {
    const list = until(() => rng.sample(Array.from({length: 90}, (_, i) => i + 10), 3), v => new Set(v.map(n => Math.floor(n / 10))).size <= 2);
    const values = [...list].sort((a, b) => a - b);
    return only({prompt: `把 ${list.join('、')} 從小排到大。`, response: {type: 'order', count: 3}, answer: {kind: 'order', values}, points: 10,
      rubric: whole('三個數的順序都正確'), solution: ['先比十位，十位一樣再比個位。', `順序是 ${values.join('、')}。`],
      accepts: '三個數都寫對、順序正確才給分。', mistake: '從大排到小。', work: 'none'});
  }),
  template('T01-a1', 1, 'g1-number', 'applied', ['N-1-1'], [], '在生活中比較號碼', rng => {
    const [x, y] = rng.sample(KIDS, 2), [a, b] = until(() => [rng.int(12, 98), rng.int(12, 98)], ([p, q]) => p !== q && Math.abs(p - q) < 25);
    const place = rng.pick(['借書', '領餐點', '玩套圈圈']);
    return only(choiceItem(`${place}要照號碼牌的順序，號碼小的先。${x}拿到 ${a} 號，${y}拿到 ${b} 號。誰先？圈起來。`, [x, y], [a < b ? 0 : 1], {
      solution: [`${Math.min(a, b)} 比 ${Math.max(a, b)} 小，所以${a < b ? x : y}先。`], mistake: '以為號碼大的先。', work: 'small'}));
  }),
  template('T01-a2', 1, 'g1-number', 'applied', ['N-1-1'], [], '用十個一組來數', rng => {
    const [thing, pack, unit] = rng.pick([['貼紙', '包', '張'], ['積木', '袋', '個'], ['色紙', '疊', '張'], ['彈珠', '盒', '顆']]);
    const tens = rng.int(2, 9), ones = rng.int(1, 9);
    return only(numberItem(`${thing}每 10 ${unit}裝成一${pack}。桌上有 ${tens} ${pack}，還有 ${ones} ${unit}沒有裝。一共有幾${unit}${thing}？`, tens * 10 + ones, unit, {
      rubric: [{points: 6, desc: `知道 ${tens} ${pack}是 ${tens} 個十`}, {points: 4, desc: '合起來的數量正確'}],
      accepts: anyWay + answerFull + seenPart, solution: [`${tens} ${pack}是 ${tens} 個十，還有 ${ones} 個一，一共 ${tens * 10 + ones} ${unit}。`], mistake: `把 ${tens} ${pack}當成 ${tens} ${unit}。`, work: 'large'}));
  }),
  template('T01-a3', 1, 'g1-number', 'applied', ['N-1-1'], [], '用數的順序找位置', rng => {
    const n = rng.int(11, 98), after = rng.pick([true, false]);
    const [thing, unit] = rng.pick([['書架上的書，號碼一號接一號，從小排到大', '號'], ['置物櫃的號碼一號接一號，從小排到大', '號']]);
    return only(numberItem(`${thing}。${n} 號的${after ? '後' : '前'}一個是幾號？`, after ? n + 1 : n - 1, unit, {
      solution: [`${after ? n : n - 1}、${after ? n + 1 : n} 是相鄰的兩個數，答案是 ${after ? n + 1 : n - 1} 號。`], mistake: '前一個和後一個弄反。', work: 'small'}));
  }),
];

const facts = rng => { const a = rng.int(1, 10), b = rng.int(1, 10); return {a, b, total: a + b}; };
const T02 = [
  template('T02-b1', 1, 'g1-addsub', 'basic', ['N-1-3', 'R-1-1'], [], '熟練基本加法', rng => {
    const {a, b, total} = facts(rng);
    return only(numberItem(`${a} ＋ ${b} ＝ （　　）`, total, '', {solution: [`${a} ＋ ${b} ＝ ${total}`], mistake: '超過 10 時少數一個。', work: 'small'}));
  }),
  template('T02-b2', 1, 'g1-addsub', 'basic', ['N-1-3', 'R-1-1'], [], '熟練基本減法', rng => {
    const {a, b, total} = facts(rng);
    return only(numberItem(`${total} － ${a} ＝ （　　）`, b, '', {solution: [`${total} － ${a} ＝ ${b}`], mistake: '往回數時多數或少數一個。', work: 'small'}));
  }),
  template('T02-b3', 1, 'g1-addsub', 'basic', ['N-1-2', 'R-1-1'], [], '知道加減 0 的結果', rng => {
    const n = rng.int(1, 10), form = rng.int(0, 2);
    const [text, value] = [[`${n} ＋ 0`, n], [`${n} － 0`, n], [`${n} － ${n}`, 0]][form];
    return only(numberItem(`${text} ＝ （　　）`, value, '', {solution: [`${text} ＝ ${value}`], mistake: '以為加 0 或減 0 會變成 0。', work: 'small'}));
  }),
  template('T02-b4', 1, 'g1-addsub', 'basic', ['N-1-3', 'R-1-1'], [], '由答案找算式', rng => {
    const target = rng.int(6, 14), low = Math.max(1, target - 10), high = Math.min(10, target - 1);
    const a = rng.int(low, high), wrong = until(() => [facts(rng), facts(rng)], ([x, y]) => x.total !== target && y.total !== target && x.total !== y.total);
    const all = rng.shuffle([{a, b: target - a}, ...wrong]);
    return only(choiceItem(`哪一個算式的答案是 ${target}？圈起來。`, all.map(x => `${x.a} ＋ ${x.b}`), [all.findIndex(x => x.a + x.b === target)], {
      solution: [`${a} ＋ ${target - a} ＝ ${target}`], mistake: '沒有把每個算式算完就選。', work: 'small'}));
  }),
  template('T02-a1', 1, 'g1-addsub', 'applied', ['N-1-2', 'N-1-3'], [], '用加法解決「又來了」的問題', rng => {
    const {a, b, total} = facts(rng), [place, who, unit] = rng.pick([['池塘裡', '鴨子', '隻'], ['草地上', '小朋友', '個'], ['樹上', '麻雀', '隻'], ['停車場裡', '腳踏車', '輛']]);
    return only(word(`${place}有 ${a} ${unit}${who}，又來了 ${b} ${unit}。現在有幾${unit}${who}？`, total, unit, [`${a} ＋ ${b} ＝ ${total}`, `現在有 ${total} ${unit}${who}。`], '看到兩個數就相減。'));
  }),
  template('T02-a2', 1, 'g1-addsub', 'applied', ['N-1-2', 'N-1-3'], [], '用減法解決「拿走」的問題', rng => {
    const {a, b, total} = facts(rng), kid = rng.pick(KIDS), [thing, unit, act] = rng.pick([['餅乾', '片', '吃掉'], ['貼紙', '張', '送給同學'], ['氣球', '顆', '分給弟弟'], ['色紙', '張', '用掉']]);
    return only(word(`${kid}有 ${total} ${unit}${thing}，${act} ${a} ${unit}。還剩下幾${unit}？`, b, unit, [`${total} － ${a} ＝ ${b}`, `還剩下 ${b} ${unit}。`], '用加法算成更多。'));
  }),
  template('T02-a3', 1, 'g1-addsub', 'applied', ['N-1-2', 'N-1-3'], [], '用減法比較多多少', rng => {
    const {a, b, total} = facts(rng), [x, y] = rng.sample(KIDS, 2), [thing, unit, act] = rng.pick([['貝殼', '個', '撿到'], ['花', '朵', '畫了'], ['沙包', '個', '丟進'], ['故事書', '本', '看了']]);
    return only(word(`${x}${act} ${total} ${unit}${thing}，${y}${act} ${a} ${unit}。${x}比${y}多幾${unit}？`, b, unit, [`${total} － ${a} ＝ ${b}`, `${x}多 ${b} ${unit}。`], '把兩個數加起來。'));
  }),
  template('T02-a4', 1, 'g1-addsub', 'applied', ['N-1-2', 'N-1-3'], [], '用加法把兩部分合起來', rng => {
    const {a, b, total} = facts(rng), [p, q, unit, all] = rng.pick([['紅蘋果', '青蘋果', '顆', '蘋果'], ['白兔', '灰兔', '隻', '兔子'], ['長尺', '短尺', '支', '尺'], ['圓桌', '方桌', '張', '桌子']]);
    return only(word(`有 ${a} ${unit}${p}和 ${b} ${unit}${q}。${all}一共有幾${unit}？`, total, unit, [`${a} ＋ ${b} ＝ ${total}`, `一共有 ${total} ${unit}。`], '只寫出其中一種的數量。'));
  }),
];

const coinPile = (rng, max) => until(() => {
  const coins = [...Array(rng.int(0, 1)).fill(50), ...Array(rng.int(1, 4)).fill(10), ...Array(rng.int(0, 3)).fill(5), ...Array(rng.int(0, 4)).fill(1)];
  return coins;
}, c => c.length >= 3 && c.length <= 9 && sum(c) <= max);
const T03 = [
  template('T03-b1', 1, 'g1-money', 'basic', ['N-1-4'], ['N-1-1'], '數出錢的總數', rng => {
    const coins = coinPile(rng, 100);
    return pictured({type: 'coins', coins}, numberItem('數一數，圖中一共有多少元？', sum(coins), '元', {
      solution: ['從面額大的開始數。', `一共 ${sum(coins)} 元。`], mistake: '數成硬幣的個數。', work: 'small'}));
  }),
  template('T03-b2', 1, 'g1-money', 'basic', ['N-1-4'], ['N-1-1'], '知道錢幣怎麼換', rng => {
    const [big, small] = rng.pick([[5, 1], [10, 5], [10, 1], [50, 10], [100, 50], [100, 10]]);
    return only(numberItem(exchange(big, small), big / small, cash(small).unit, {
      solution: exchangeWork(big, small), mistake: '以為一個換一個。', work: 'small'}));
  }),
  template('T03-b3', 1, 'g1-money', 'basic', ['N-1-4'], ['N-1-1'], '比較兩堆錢的多少', rng => {
    const [a, b] = until(() => [coinPile(rng, 100), coinPile(rng, 100)], ([x, y]) => sum(x) !== sum(y));
    return pictured({type: 'coinsets', sets: [{label: '甲', coins: a}, {label: '乙', coins: b}]}, choiceItem('哪一堆的錢比較多？圈起來。', ['甲', '乙'], [sum(a) > sum(b) ? 0 : 1], {
      solution: [`甲有 ${sum(a)} 元，乙有 ${sum(b)} 元，${sum(a) > sum(b) ? '甲' : '乙'}比較多。`], mistake: '用硬幣的個數比較。', work: 'small'}));
  }),
  template('T03-a1', 1, 'g1-money', 'applied', ['N-1-4', 'N-1-3'], ['N-1-1'], '算出找回的錢', rng => {
    const price = rng.int(1, 9), [thing, unit] = rng.pick([['鉛筆', '支'], ['橡皮擦', '個'], ['貼紙', '張'], ['糖果', '顆']]), kid = rng.pick(KIDS);
    return only(word(`一${unit}${thing}賣 ${price} 元。${kid}買一${unit}，付了一個 10 元硬幣。要找回多少元？`, 10 - price, '元', [`10 － ${price} ＝ ${10 - price}`, `要找回 ${10 - price} 元。`], '寫成東西的價錢。'));
  }),
  template('T03-a2', 1, 'g1-money', 'applied', ['N-1-4', 'N-1-3'], ['N-1-1'], '算出一共要付的錢', rng => {
    const {a, b, total} = until(() => facts(rng), v => v.a > 1 && v.b > 1), [[p, pu], [q, qu]] = rng.sample([['小卡片', '張'], ['橡皮擦', '個'], ['鉛筆', '支'], ['貼紙', '張'], ['筆套', '個']], 2), kid = rng.pick(KIDS);
    return only(word(`一${pu}${p} ${a} 元，一${qu}${q} ${b} 元。${kid}兩樣各買一${pu === qu ? pu : '份'}，一共要付多少元？`, total, '元', [`${a} ＋ ${b} ＝ ${total}`, `一共要付 ${total} 元。`], '只算其中一樣。'));
  }),
  template('T03-a3', 1, 'g1-money', 'applied', ['N-1-4'], ['N-1-1'], '判斷帶的錢夠不夠', rng => {
    const coins = coinPile(rng, 100), have = sum(coins), price = until(() => have + rng.pick([-1, 0, 1]) * rng.int(1, 12), v => v > 5 && v <= 100), thing = rng.pick(['繪本', '跳繩', '水壺', '帽子', '拼圖']);
    return pictured({type: 'coins', coins}, choiceItem(`${rng.pick(KIDS)}帶了圖中的錢，想買一個 ${price} 元的${thing}。錢夠不夠？圈起來。`, ['夠', '不夠'], [have >= price ? 0 : 1], {
      rubric: whole('判斷正確'),
      solution: [`帶了 ${have} 元，${have >= price ? `不比 ${price} 元少，夠` : `比 ${price} 元少，不夠`}。`], mistake: '用硬幣的個數和價錢比。', work: 'small'}));
  }),
  template('T03-l1', 1, 'g1-money', 'literacy', ['N-1-4'], ['N-1-1'], '選擇付錢的方法，並檢查錢夠不夠', rng => {
    const names = rng.sample(['小鏟子', '筆記本', '玩具車', '髮夾', '小手電筒', '明信片'], 3), kid = rng.pick(KIDS);
    const draw = until(() => {
      const coins = [...Array(rng.int(2, 3)).fill(10), ...Array(rng.int(2, 3)).fill(5), ...Array(rng.int(3, 5)).fill(1)];
      return {coins, prices: rng.sample(Array.from({length: 60}, (_, i) => i + 10), 3)};
    }, ({coins, prices}) => coinWays(coins, prices[0]).length >= 2 && prices.filter(p => p <= sum(coins)).length === 2 && prices.every(p => Math.abs(p - sum(coins)) >= 2));
    const {coins, prices} = draw, have = sum(coins), ways = coinWays(coins, prices[0]);
    const show = way => way.map(c => `${c} 元`).join('、');
    const rubric = [{points: 5, desc: '圈出的錢合起來剛好'}];
    const shelf = rng.shuffle(names.map((name, i) => ({name, price: prices[i]})));
    return {context: `${kid}帶了一些硬幣去雜貨店。三樣東西的價錢如下。`, figure: {type: 'prices', items: shelf}, items: [
      part({prompt: `${kid}想買${names[0]}，而且付的錢要剛剛好。可以拿哪些硬幣？圈出一種拿法。`, response: {type: 'coins', coins}, answer: {kind: 'coinsum', target: prices[0], example: ways[0]}, rubric,
        solution: [`${names[0]} ${prices[0]} 元。其中一種拿法：${show(ways[0])}。`], accepts: `合起來剛好 ${prices[0]} 元的拿法都對；不是 ${prices[0]} 元或空白，給 0 分。`, mistake: '圈出的錢比價錢多，需要找錢。', work: 'none'}),
      part({figure: {type: 'coins', coins}, ...choiceItem('帶的錢如圖。如果只買一樣，夠買哪些東西？全部圈起來。', shelf.map(s => s.name), shelf.flatMap((s, i) => s.price <= have ? [i] : []), {multi: true,
        rubric: everyOption, accepts: optionScore,
        solution: [`一共帶了 ${have} 元，價錢不超過 ${have} 元的都買得起。`], mistake: '只圈最便宜的一樣。', work: 'small'})}),
      part({prompt: `同樣買${names[0]}，付的錢也要剛剛好。圈出和第（1）小題不一樣的拿法。`, response: {type: 'coins', coins}, answer: {kind: 'coinsum', target: prices[0], example: ways[1], differentFromPrevious: true},
        rubric: [{points: 3, desc: '圈出的錢合起來剛好'}, {points: 2, desc: '和第一種拿法不同'}], solution: [`例如：${show(ways[1])}。`],
        accepts: `合起來剛好 ${prices[0]} 元，而且各種硬幣的枚數和前面不同就對。只是換一枚相同的硬幣，不算另一種，給 3 分。第（1）小題錯了，這一題的錢剛剛好就給滿分；錢不對給 0 分。`, mistake: '圈出相同面額、相同枚數的硬幣。', work: 'none'}),
    ]};
  }),
  template('T03-l2', 1, 'g1-money', 'literacy', ['N-1-4', 'N-1-2'], ['N-1-1', 'N-1-3'], '檢查別人的說法，並說明理由', rng => {
    const [x, y] = rng.sample(KIDS, 2);
    const small = (tens, fives, ones) => [...Array(tens).fill(10), ...Array(fives).fill(5), ...Array(ones).fill(1)];
    const {a, b} = until(() => ({a: small(1, rng.int(0, 1), rng.int(0, 3)), b: small(0, rng.int(0, 1), rng.int(2, 9))}),
      v => v.a.length < v.b.length && sum(v.b) <= 9 && sum(v.a) - sum(v.b) <= 9);
    const wrong = rng.pick([true, false]);
    const A = sum(a), B = sum(b);
    return {context: `${x}和${y}各有一個存錢筒，裡面的錢如下圖。`, figure: {type: 'coinsets', sets: [{label: x, coins: a}, {label: y, coins: b}]}, items: [
      part(numberItem(`${x}的存錢筒裡有多少元？`, A, '元', {rubric: [{points: 5, desc: '錢數正確'}], accepts: '可以在圖上做記號來數。',
        solution: ['從面額大的開始數。', `一共 ${A} 元。`], mistake: '數成硬幣的個數。', work: 'small'})),
      part(choiceItem(wrong ? `${y}說：「我的硬幣比較多個，所以我的錢比較多。」${y}說得對嗎？圈起來，再說明理由。` : `${x}說：「我的硬幣比較少個，但是我的錢比較多。」${x}說得對嗎？圈起來，再說明理由。`, ['對', '不對'], [wrong ? 1 : 0], {explain: true,
        rubric: [{points: 2, desc: '判斷正確'}, {points: 3, desc: '用錢數或面額說明理由'}], accepts: '寫字、寫算式、寫出兩人的錢數或畫圖說明都可以。',
        solution: [`${x}有 ${A} 元，${y}有 ${B} 元。硬幣個數多，錢不一定多，還要看面額。`], mistake: '只比較硬幣的個數。', work: 'small'})),
      part(numberItem(`${x}的錢比${y}多幾元？`, A - B, '元', {equation: true, rubric: [{points: 3, desc: '能用數的、畫的或算式表示兩人的差'}, {points: 2, desc: '答案正確'}], accepts: `${anyWay}${carried}`,
        solution: [`${x}有 ${A} 元，${y}有 ${B} 元。`, `${A} － ${B} ＝ ${A - B}`], mistake: '算成硬幣的個數差。', work: 'small'})),
    ]};
  }),
];

const T04 = [
  template('T04-l1', 1, 'g1-addsub', 'literacy', ['N-1-2', 'N-1-3'], ['N-1-1'], '從圖中找資料，選出符合條件的組合', rng => {
    const [thing, unit, use] = rng.pick([['彩色筆', '支', '畫海報'], ['積木', '個', '蓋城堡'], ['貝殼', '個', '做相框']]), names = rng.sample(['紅盒', '藍盒', '黃盒', '綠盒'], 3);
    const counts = until(() => [rng.int(2, 9), rng.int(2, 9), rng.int(2, 9)], c => new Set(c).size === 3);
    const pairs = [[0, 1], [0, 2], [1, 2]], chosen = rng.pick(pairs), need = counts[chosen[0]] + counts[chosen[1]];
    const max = Math.max(...counts), min = Math.min(...counts), top = names[counts.indexOf(max)], low = names[counts.indexOf(min)];
    return {context: `教室裡有三盒${thing}，要用來${use}。`, figure: {type: 'rows', unit, rows: names.map((label, i) => ({label, count: counts[i]}))}, items: [
      part(numberItem(`最多的一盒比最少的一盒多幾${unit}？`, max - min, unit, {equation: true, rubric: [{points: 2, desc: '從圖中找出最多和最少的盒子'}, {points: 3, desc: '算出相差的數量'}], accepts: anyWay,
        solution: [`最多的是${top} ${max} ${unit}，最少的是${low} ${min} ${unit}。`, `${max} － ${min} ＝ ${max - min}`], mistake: '拿旁邊的兩盒來比。', work: 'small'})),
      part(choiceItem(`${use}剛好需要 ${need} ${unit}，而且要整盒拿。拿哪兩盒，合起來剛好 ${need} ${unit}？圈起來。`, pairs.map(([i, j]) => `${names[i]}和${names[j]}`), pairs.flatMap(([i, j], k) => counts[i] + counts[j] === need ? [k] : []), {
        rubric: [{points: 3, desc: '用算式、圖或數一數檢查兩盒合起來的數量'}, {points: 2, desc: '選出正確的兩盒'}], accepts: '沒有寫出過程，但選對，也給滿分。',
        solution: [`${counts[chosen[0]]} ＋ ${counts[chosen[1]]} ＝ ${need}，拿${names[chosen[0]]}和${names[chosen[1]]}。`], mistake: '選了最多的兩盒，沒有檢查是不是剛好。', work: 'small'})),
      part(choiceItem(`${rng.pick(KIDS)}說：「${low}再放進 1 ${unit}，就和${top}一樣多。」說得對嗎？圈起來，再說明理由。`, ['對', '不對'], [max - min === 1 ? 0 : 1], {explain: true,
        rubric: [{points: 2, desc: '判斷正確'}, {points: 3, desc: '用數量、算式或圖說明理由'}], accepts: '寫字、寫算式或畫圖都可以。',
        solution: [`${low}有 ${min} ${unit}，再放 1 ${unit}是 ${min + 1} ${unit}；${top}有 ${max} ${unit}。所以${max - min === 1 ? '對' : '不對'}。`], mistake: '沒有回到圖中數一數。', work: 'small'})),
    ]};
  }),
  template('T04-l2', 1, 'g1-addsub', 'literacy', ['N-1-2', 'N-1-3'], ['N-1-1'], '用條件檢查資料，並說明判斷', rng => {
    const teams = rng.sample(['紅隊', '藍隊', '黃隊', '綠隊'], 3), game = rng.pick(['拔河', '接力賽', '跳大繩']);
    const {counts, need} = until(() => ({counts: [rng.int(3, 10), rng.int(3, 10), rng.int(3, 10)], need: rng.int(5, 9)}),
      v => new Set(v.counts).size === 3 && [1, 2].includes(v.counts.filter(c => c < v.need).length));
    const limit = counts[0] + counts[1] + rng.pick([-1, 0, 1]), over = counts[0] + counts[1] > limit;
    const shortest = Math.min(...counts), team = teams[counts.indexOf(shortest)];
    return {context: `要比賽${game}了。每一隊現在的人數如下圖。`, figure: {type: 'rows', unit: '人', rows: teams.map((label, i) => ({label, count: counts[i]}))}, items: [
      part(choiceItem(`老師說每一隊至少要有 ${need} 人才能比賽。哪些隊的人數還不夠？全部圈起來。`, teams, counts.flatMap((c, i) => c < need ? [i] : []), {multi: true,
        rubric: everyOption, accepts: optionScore, solution: [counts.map((c, i) => `${teams[i]} ${c} 人`).join('，') + '。', `比 ${need} 人少的就是不夠。`], mistake: '「至少」弄成要比這個數多。', work: 'small'})),
      part(choiceItem(`${teams[0]}和${teams[1]}要一起坐車，車上還可以坐 ${limit} 位小朋友。坐得下嗎？圈起來，再說明理由。`, ['坐得下', '坐不下'], [over ? 1 : 0], {explain: true,
        rubric: [{points: 3, desc: '用算式、圖或數一數得到兩隊一共的人數'}, {points: 2, desc: '判斷正確'}], accepts: '寫字、寫算式或畫圖都可以。',
        solution: [`${counts[0]} ＋ ${counts[1]} ＝ ${counts[0] + counts[1]}`, `${over ? `比 ${limit} 人多，坐不下` : `沒有超過 ${limit} 人，坐得下`}。`], mistake: '把剛好坐滿當成坐不下。', work: 'small'})),
      part(numberItem(`人數最多的一隊比${team}多幾人？`, Math.max(...counts) - shortest, '人', {equation: true, rubric: [{points: 2, desc: '從圖中找出兩隊的人數'}, {points: 3, desc: '算出相差的人數'}], accepts: anyWay,
        solution: [`${Math.max(...counts)} － ${shortest} ＝ ${Math.max(...counts) - shortest}`], mistake: '把兩隊的人數加起來。', work: 'small'})),
    ]};
  }),
];

const addPair = (rng, low, high, limit = 1000) => until(() => [rng.int(low, high), rng.int(low, high)], ([a, b]) => a + b <= limit && countCarries(a, b) <= 2);
const subPair = (rng, low, high) => until(() => { const a = rng.int(low, high); return [a, rng.int(Math.min(low, 11), a - 1)]; }, ([a, b]) => b > 0 && a - b >= 5 && countBorrows(a, b) <= 1);
const T05 = [
  template('T05-b1', 2, 'g2-place', 'basic', ['N-2-1'], [], '看圖說出三位數', rng => {
    const hundreds = rng.int(1, 5), tens = rng.int(0, 9), ones = rng.int(0, 9), n = hundreds * 100 + tens * 10 + ones;
    return pictured({type: 'blocks', hundreds, tens, ones}, numberItem('大方板是 100，長條是 10，小方塊是 1。圖中合起來是多少？', n, '', {
      solution: [`${hundreds} 個百、${tens} 個十、${ones} 個一，是 ${n}。`], mistake: '沒有長條時，忘了在十位寫 0。'}));
  }),
  template('T05-b2', 2, 'g2-place', 'basic', ['N-2-1'], [], '用位值說出三位數', rng => {
    const h = rng.int(1, 9), t = rng.int(0, 9), o = t === 0 ? rng.int(1, 9) : rng.int(0, 9), n = h * 100 + t * 10 + o;
    const text = [`${h} 個百`, t ? `${t} 個十` : '', o ? `${o} 個一` : ''].filter(Boolean).join('、');
    return only(numberItem(`${text}合起來是多少？`, n, '', {solution: [`百位 ${h}、十位 ${t}、個位 ${o}，是 ${n}。`], mistake: '沒有說到的位值忘了寫 0。'}));
  }),
  template('T05-b3', 2, 'g2-place', 'basic', ['N-2-1', 'R-2-1'], [], '用 ＞、＜ 比較大小', rng => {
    const [a, b] = until(() => { const x = rng.int(101, 989); return [x, rng.pick([x + rng.pick([-9, -1, 1, 10]), rng.int(101, 989), Number(String(x).split('').reverse().join(''))])]; }, ([x, y]) => x !== y && y > 100 && y < 1000);
    return only({prompt: '在○裡填入＞或＜。', response: {type: 'compare', left: a, right: b}, answer: {kind: 'compare', value: a > b ? '>' : '<'}, points: 10, rubric: whole('符號正確'),
      solution: ['從百位開始比，一樣再比下一位。', `${a} ${a > b ? '＞' : '＜'} ${b}`], accepts: '符號的開口要朝向比較大的數。', mistake: '符號的方向寫反。', work: 'none'});
  }),
  template('T05-b4', 2, 'g2-addsub', 'basic', ['N-2-2'], ['N-2-1'], '用直式算加法', rng => {
    const [a, b] = until(() => addPair(rng, 25, 680, 999), ([x, y]) => countCarries(x, y) >= 1);
    return only({prompt: `用直式算算看：${a} ＋ ${b} ＝ （　　）`, response: {type: 'vertical', op: '+', a, b}, answer: {kind: 'number', value: a + b}, points: 10,
      rubric: [{points: 3, desc: '直式的位值對齊'}, {points: 7, desc: '計算正確'}], solution: [`${a} ＋ ${b} ＝ ${a + b}`], accepts: '進位的記號寫在哪裡都可以。', mistake: '忘了加上進位的 1。', work: 'none'});
  }),
  template('T05-b5', 2, 'g2-addsub', 'basic', ['N-2-2'], ['N-2-1'], '用直式算減法', rng => {
    const [a, b] = until(() => subPair(rng, 60, 990), ([x, y]) => countBorrows(x, y) === 1);
    return only({prompt: `用直式算算看：${a} － ${b} ＝ （　　）`, response: {type: 'vertical', op: '-', a, b}, answer: {kind: 'number', value: a - b}, points: 10,
      rubric: [{points: 3, desc: '直式的位值對齊'}, {points: 7, desc: '計算正確'}], solution: [`${a} － ${b} ＝ ${a - b}`], accepts: '退位的記號寫在哪裡都可以。', mistake: '不夠減時，用下面的數減上面的數。', work: 'none'});
  }),
  template('T05-a1', 2, 'g2-place', 'applied', ['N-2-1'], [], '用百、十、一數生活中的數量', rng => {
    const [thing, big, small, unit] = rng.pick([['迴紋針', '盒', '串', '個'], ['吸管', '箱', '把', '支'], ['圖畫紙', '疊', '包', '張']]), h = rng.int(1, 8), t = rng.pick([0, rng.int(1, 9), rng.int(1, 9)]), o = rng.int(1, 9), n = h * 100 + t * 10 + o;
    return only(numberItem(`${thing}一${big}有 100 ${unit}，一${small}有 10 ${unit}。現在有 ${h} ${big}${t ? `、${t} ${small}` : ''}，還有 ${o} ${unit}。一共有幾${unit}？`, n, unit, {
      rubric: [{points: 3, desc: `表示出 ${h} ${big}是 ${h * 100} ${unit}`}, {points: 3, desc: t ? `表示出 ${t} ${small}是 ${t * 10} ${unit}` : `知道沒有整${small}，十位是 0`}, {points: 4, desc: '合起來的數量正確'}],
      accepts: `${anyWay}${answerFull}前面錯一項，但用自己的數合起來算對，仍給 4 分；只有錯誤答案，給 0 分。`,
      solution: [`${h} 個百、${t} 個十、${o} 個一，一共 ${n} ${unit}。`], mistake: t ? '把三個數直接加起來。' : '漏掉十位的 0，寫成兩位數。', work: 'large'}));
  }),
  template('T05-a2', 2, 'g2-place', 'applied', ['N-2-1', 'R-2-1'], [], '在生活中比較三位數', rng => {
    const names = rng.sample(KIDS, 3), base = rng.int(1, 8) * 100, list = until(() => names.map(() => base + rng.int(0, 199)), v => new Set(v).size === 3 && v.every(n => n > 100));
    const top = Math.max(...list);
    return only(choiceItem(`跳繩活動累計次數：${names.map((k, i) => `${k} ${list[i]} 下`).join('，')}。誰跳得最多？圈起來。`, names, [list.indexOf(top)], {
      rubric: [{points: 10, desc: '選出次數最多的人'}], solution: ['從百位開始比，一樣再比十位、個位。', `${top} 最大，是${names[list.indexOf(top)]}。`], mistake: '只看個位或十位。', work: 'small'}));
  }),
  template('T05-a3', 2, 'g2-addsub', 'applied', ['N-2-2'], ['N-2-1'], '用加法解決生活問題', rng => {
    const [a, b] = addPair(rng, 45, 480), [text, unit] = rng.pick([[(x, y) => `圖書館上午借出 ${x} 本書，下午借出 ${y} 本書。一天一共借出幾本書？`, '本'], [(x, y) => `農場有白色的雞 ${x} 隻，棕色的雞 ${y} 隻。雞一共有幾隻？`, '隻'], [(x, y) => `回收站原來有 ${x} 個瓶子，又收到 ${y} 個。現在有幾個瓶子？`, '個']]);
    return only(word(text(a, b), a + b, unit, [`${a} ＋ ${b} ＝ ${a + b}`, `答案是 ${a + b} ${unit}。`], '忘了加上進位的 1。'));
  }),
  template('T05-a4', 2, 'g2-addsub', 'applied', ['N-2-2'], ['N-2-1'], '用減法解決生活問題', rng => {
    const [a, b] = subPair(rng, 90, 800), [text, unit] = rng.pick([[(x, y) => `學校有 ${x} 張圖畫紙，用掉 ${y} 張。還剩下幾張？`, '張'], [(x, y) => `步道全程有 ${x} 個階梯，已經走了 ${y} 個。還有幾個階梯沒走？`, '個'], [(x, y) => `上週有 ${x} 人參觀展覽，這週有 ${y} 人。上週比這週多幾人？`, '人']]);
    return only(word(text(a, b), a - b, unit, [`${a} － ${b} ＝ ${a - b}`, `答案是 ${a - b} ${unit}。`], '不夠減時，用下面的數減上面的數。'));
  }),
];

// known + missing = total, with both directions inside the grade 2 carry and borrow limits.
const unknown = rng => until(() => { const x = rng.int(12, 88), y = rng.int(12, 88); return {x, y, total: x + y}; }, v => v.x !== v.y && v.total <= 160 && countCarries(v.x, v.y) <= 2 && countBorrows(v.total, v.x) <= 1 && countBorrows(v.total, v.y) <= 1);
const T06 = [
  template('T06-b1', 2, 'g2-unknown', 'basic', ['N-2-3', 'R-2-4'], ['N-2-2'], '找出加法中未知的數', rng => {
    const {x, y, total} = unknown(rng), first = rng.pick([true, false]);
    return only(numberItem(first ? `□ ＋ ${x} ＝ ${total}，□ 是多少？` : `${x} ＋ □ ＝ ${total}，□ 是多少？`, y, '', {
      solution: [`${total} － ${x} ＝ ${y}`], accepts: '可以用減法，也可以往上加，答案正確就給分。', mistake: '把兩個看到的數加起來。', work: 'small'}));
  }),
  template('T06-b2', 2, 'g2-unknown', 'basic', ['N-2-3', 'R-2-4'], ['N-2-2'], '找出減去多少', rng => {
    const {x, y, total} = unknown(rng);
    return only(numberItem(`${total} － □ ＝ ${x}，□ 是多少？`, y, '', {solution: [`${total} － ${x} ＝ ${y}`], accepts: '方法不限，答案正確就給分。', mistake: '把兩個看到的數加起來。', work: 'small'}));
  }),
  template('T06-b3', 2, 'g2-unknown', 'basic', ['N-2-3', 'R-2-4'], ['N-2-2'], '找出原來的數', rng => {
    const {x, y, total} = unknown(rng);
    return only(numberItem(`□ － ${x} ＝ ${y}，□ 是多少？`, total, '', {solution: [`${y} ＋ ${x} ＝ ${total}`], accepts: '方法不限，答案正確就給分。', mistake: '看到減號就相減。', work: 'small'}));
  }),
  template('T06-a1', 2, 'g2-unknown', 'applied', ['N-2-3', 'R-2-4'], ['N-2-2'], '由結果找出增加了多少', rng => {
    const {x, y, total} = unknown(rng), [place, thing, unit] = rng.pick([['班上的圖書角', '書', '本'], ['魚池裡', '魚', '條'], ['美勞櫃裡', '色紙', '張']]);
    return only(word(`${place}原來有 ${x} ${unit}${thing}，放進一些以後，變成 ${total} ${unit}。放進了幾${unit}？`, y, unit, [`${total} － ${x} ＝ ${y}`, `放進了 ${y} ${unit}。`], '把兩個看到的數加起來。'));
  }),
  template('T06-a2', 2, 'g2-unknown', 'applied', ['N-2-3', 'R-2-4'], ['N-2-2'], '由剩下的找出原來有多少', rng => {
    const {x, y, total} = unknown(rng), kid = rng.pick(KIDS), [thing, unit, act] = rng.pick([['彈珠', '顆', '送給同學'], ['貼紙', '張', '用掉'], ['種子', '顆', '種下']]);
    return only(word(`${kid}有一些${thing}，${act} ${x} ${unit}以後，還剩下 ${y} ${unit}。${kid}原來有幾${unit}？`, total, unit, [`${y} ＋ ${x} ＝ ${total}`, `原來有 ${total} ${unit}。`], '看到「剩下」就相減。'));
  }),
  template('T06-a3', 2, 'g2-unknown', 'applied', ['N-2-3', 'R-2-4'], ['N-2-2'], '由剩下的找出減少了多少', rng => {
    const {x, y, total} = unknown(rng), [who, unit, act] = rng.pick([['車上的乘客', '人', '下車'], ['樹上的橘子', '顆', '被摘走'], ['架上的麵包', '個', '賣出']]);
    return only(word(`${who}原來有 ${total} ${unit}，${act}一些以後，還有 ${x} ${unit}。${act}的有幾${unit}？`, y, unit, [`${total} － ${x} ＝ ${y}`, `${act}的有 ${y} ${unit}。`], '把兩個看到的數加起來。'));
  }),
];

const planText = (rows, each, group, unit) => `${rows} ${group}，每${group} ${each} ${unit}`;
const T07 = [
  template('T07-b1', 2, 'g2-times', 'basic', ['N-2-7'], ['N-2-6'], '熟練十十乘法', rng => {
    const a = rng.int(2, 9), b = rng.int(1, 10);
    return only(numberItem(`${a} × ${b} ＝ （　　）`, a * b, '', {solution: [`${a} × ${b} ＝ ${a * b}`], mistake: '用加法算成兩個數的和。', work: 'small'}));
  }),
  template('T07-b2', 2, 'g2-times', 'basic', ['N-2-6', 'N-2-7'], [], '看圖用乘法算總數', rng => {
    const groups = rng.int(2, 6), each = until(() => rng.int(2, 6), v => v !== groups);
    return pictured({type: 'groups', groups, each}, numberItem('每一圈裡的點一樣多。一共有幾個點？', groups * each, '個', {rubric: whole('總數正確'), accepts: '用乘法、連加或數一數都可以。',
      solution: [`每圈 ${each} 個，有 ${groups} 圈，${each} × ${groups} ＝ ${groups * each}。`], mistake: '把圈數和每圈的個數加起來。', work: 'small'}));
  }),
  template('T07-b3', 2, 'g2-times', 'basic', ['N-2-6', 'N-2-7'], [], '知道「幾倍」的意思', rng => {
    const a = rng.int(2, 9), b = rng.int(2, 9);
    return only(numberItem(`${a} 的 ${b} 倍是多少？`, a * b, '', {solution: [`${a} × ${b} ＝ ${a * b}`], mistake: '把「倍」當成多幾個。', work: 'small'}));
  }),
  template('T07-a1', 2, 'g2-times', 'applied', ['N-2-6', 'N-2-7'], [], '用乘法算幾個一組的總數', rng => {
    const each = rng.int(2, 9), groups = until(() => rng.int(2, 9), v => v !== each), [pack, thing, unit] = rng.pick([['盒', '蠟筆', '支'], ['袋', '橘子', '顆'], ['串', '丸子', '個'], ['包', '餅乾', '片']]);
    return only(word(`一${pack}有 ${each} ${unit}${thing}，${groups} ${pack}一共有幾${unit}？`, each * groups, unit, [`${each} × ${groups} ＝ ${each * groups}`, `一共有 ${each * groups} ${unit}。`], '把兩個數加起來。', {accepts: '用乘法、連加或畫圖都可以。乘號兩邊的數交換位置，不扣分。'}));
  }),
  template('T07-a2', 2, 'g2-times', 'applied', ['N-2-6', 'N-2-7'], [], '用乘法算排列整齊的總數', rng => {
    const rows = rng.int(2, 9), cols = until(() => rng.int(2, 9), v => v !== rows), [place, unit] = rng.pick([['表演場的椅子', '張'], ['菜園裡的菜苗', '棵'], ['牆上的磁磚', '塊']]);
    return only(word(`${place}排了 ${rows} 排，每排 ${cols} ${unit}。一共有幾${unit}？`, rows * cols, unit, [`${cols} × ${rows} ＝ ${rows * cols}`, `一共有 ${rows * cols} ${unit}。`], '把兩個數加起來。', {accepts: '用乘法、連加或畫圖都可以。乘號兩邊的數交換位置，不扣分。'}));
  }),
  template('T07-a3', 2, 'g2-times', 'applied', ['N-2-6', 'N-2-7'], [], '用乘法解決「幾倍」的問題', rng => {
    const a = rng.int(2, 9), b = rng.int(2, 9), [x, y] = rng.sample(KIDS, 2), [thing, unit, act] = rng.pick([['紙鶴', '隻', '摺了'], ['落葉', '片', '撿了'], ['球', '顆', '投進']]);
    return only(word(`${x}${act} ${a} ${unit}${thing}，${y}的數量是${x}的 ${b} 倍。${y}${act}幾${unit}？`, a * b, unit, [`${a} × ${b} ＝ ${a * b}`, `${y}${act} ${a * b} ${unit}。`], '把「幾倍」當成「多幾個」。', {accepts: '用乘法、連加或畫圖都可以。乘號兩邊的數交換位置，不扣分。'}));
  }),
  template('T07-l1', 2, 'g2-times', 'literacy', ['N-2-6', 'N-2-7'], ['N-2-1'], '比較不同方案，選出符合條件的一個', rng => {
    const [thing, group, unit, use] = rng.pick([['小番茄', '盒', '顆', '做點心'], ['瓶蓋', '袋', '個', '做美勞'], ['竹籤', '包', '支', '做風車']]);
    const {plans, need} = until(() => ({plans: LABELS.map(() => [rng.int(2, 6), rng.int(3, 9)]), need: rng.int(12, 36)}), v => {
      const t = v.plans.map(([n, e]) => n * e), enough = t.filter(x => x >= v.need);
      return new Set(t).size === 3 && enough.length === 2 && v.plans.every(([n, e]) => n !== e);
    });
    const totals = plans.map(([n, e]) => n * e), enough = totals.flatMap((t, i) => t >= need ? [i] : []);
    const best = enough.reduce((a, b) => totals[a] < totals[b] ? a : b);
    return {context: `班上要${use}，需要 ${need} ${unit}${thing}。商店有三種組合，只能選一種。`, figure: {type: 'plans', plans: plans.map(([n, e], i) => ({label: LABELS[i], text: planText(n, e, group, unit)}))}, items: [
      part(numberItem(`甲組合一共有幾${unit}？`, totals[0], unit, {equation: true, rubric: [{points: 2, desc: '列式或圖示能表示每份和份數'}, {points: 3, desc: '答案正確'}], accepts: '用乘法、連加或畫圖都可以。乘號兩邊的數交換位置，不扣分。',
        solution: [`${plans[0][1]} × ${plans[0][0]} ＝ ${totals[0]}`], mistake: '把兩個數加起來。', work: 'small'})),
      part(choiceItem('哪些組合的數量夠用？全部圈起來。', [...LABELS], enough, {multi: true, rubric: everyOption, accepts: `剛好等於需要的數量也算夠用。${optionScore}`,
        solution: [LABELS.map((l, i) => `${l} ${totals[i]} ${unit}`).join('，') + '。', `不比 ${need} ${unit}少的就夠用。`], mistake: '只看盒數或袋數多不多。', work: 'small'})),
      part(choiceItem('想要夠用，而且剩下最少，應該選哪一個？圈起來，再說明理由。', [...LABELS], [best], {explain: true, rubric: [{points: 2, desc: '選出正確的組合'}, {points: 3, desc: '用數量比較說明夠用而且剩下最少'}], accepts: '寫字、寫算式或畫圖說明都可以。',
        solution: [`夠用的有${enough.map(i => LABELS[i]).join('、')}，其中${LABELS[best]}有 ${totals[best]} ${unit}，最接近 ${need} ${unit}。`], mistake: '選了數量最少但不夠用的組合。', work: 'small'})),
    ]};
  }),
  template('T07-l2', 2, 'g2-times', 'literacy', ['N-2-6', 'N-2-7'], [], '用排列圖檢查想法，並說明理由', rng => {
    const rows = rng.int(3, 6), cols = until(() => rng.int(3, 8), v => v !== rows), [x, y] = rng.sample(KIDS, 2), [place, thing] = rng.pick([['菜園', '菜苗'], ['花圃', '花苗'], ['校園角落', '小樹苗']]);
    const moreByRow = cols > rows;
    return {context: `${place}裡的${thing}排得很整齊，像圖中這樣。一個點代表一棵。`, figure: {type: 'array', rows, cols}, items: [
      part(numberItem(`${place}裡一共有幾棵${thing}？`, rows * cols, '棵', {equation: true, rubric: [{points: 2, desc: '看出有幾排、每排幾棵'}, {points: 3, desc: '答案正確'}], accepts: '用乘法、連加或數一數都可以。乘號兩邊的數交換位置，不扣分。',
        solution: [`${cols} × ${rows} ＝ ${rows * cols}`], mistake: '把排數和每排的棵數加起來。', work: 'small'})),
      part(choiceItem(`${x}說：「每一橫排都多種 1 棵，全部只會多 1 棵。」${x}說得對嗎？圈起來，再說明理由。`, ['對', '不對'], [1], {explain: true, rubric: [{points: 2, desc: '判斷正確'}, {points: 3, desc: '說出或畫出每一橫排都多 1 棵，所以不只多 1 棵'}], accepts: '在圖上補點、寫字或寫算式都可以。',
        solution: [`圖中有 ${rows} 個橫排，每排多 1 棵，全部會多 ${rows} 棵。`], mistake: '只想到其中一排。', work: 'small'})),
      part(choiceItem(`${y}有兩個想法。甲：在最下面多種一個橫排，棵數和其他橫排一樣。乙：在最右邊多種一個直排，棵數和其他直排一樣。哪一個會多種比較多棵？圈起來，再說明理由。`, ['甲', '乙'], [moreByRow ? 0 : 1], {explain: true, rubric: [{points: 2, desc: '選出正確的想法'}, {points: 2, desc: '說出或畫出甲、乙各多幾棵'}, {points: 1, desc: '比較兩個數量'}], accepts: '在圖上補點、寫字或寫算式都可以。',
        solution: [`甲多 ${cols} 棵，乙多 ${rows} 棵，${moreByRow ? '甲' : '乙'}比較多。`], mistake: '以為多一排都一樣多。', work: 'small'})),
    ]};
  }),
];

const T08 = [
  template('T08-b1', 2, 'g2-twostep', 'basic', ['N-2-5'], ['N-2-1'], '數出 1000 元以內的錢', rng => {
    const coins = until(() => [...Array(rng.int(0, 1)).fill(500), ...Array(rng.int(1, 4)).fill(100), ...Array(rng.int(0, 1)).fill(50), ...Array(rng.int(0, 3)).fill(10), ...Array(rng.int(0, 1)).fill(5), ...Array(rng.int(0, 2)).fill(1)], c => c.length >= 4 && c.length <= 9 && sum(c) <= 1000);
    return pictured({type: 'coins', coins}, numberItem('數一數，圖中一共有多少元？', sum(coins), '元', {solution: ['從面額大的開始數。', `一共 ${sum(coins)} 元。`], mistake: '漏數不同面額的錢。', work: 'small'}));
  }),
  template('T08-b2', 2, 'g2-twostep', 'basic', ['N-2-5'], ['N-2-1'], '知道大面額怎麼換', rng => {
    const [big, small] = rng.pick([[500, 100], [1000, 500], [1000, 100], [100, 50], [100, 10], [50, 10]]);
    return only(numberItem(exchange(big, small), big / small, cash(small).unit, {solution: exchangeWork(big, small), mistake: '以為一個換一個。', work: 'small'}));
  }),
  template('T08-b3', 2, 'g2-twostep', 'basic', ['N-2-5', 'N-2-2'], ['N-2-1'], '算出找回的錢', rng => {
    const pay = rng.pick([100, 500, 1000]), price = pay === 100 ? rng.int(1, 9) * 10 : rng.int(1, pay / 100 - 1) * 100;
    return only(numberItem(`買 ${price} 元的東西，付 ${pay} 元，要找回多少元？`, pay - price, '元', {solution: [`${pay} － ${price} ＝ ${pay - price}`], mistake: '寫成東西的價錢。', work: 'small'}));
  }),
  template('T08-a1', 2, 'g2-twostep', 'applied', ['N-2-8'], ['N-2-2'], '用加和減解決兩步驟問題', rng => {
    const v = until(() => { const a = rng.int(40, 180), b = rng.int(12, 90), c = rng.int(12, 90); return {a, b, c}; }, ({a, b, c}) => a - b > 5 && b !== c && countBorrows(a, b) <= 1 && countCarries(a - b, c) <= 2);
    const [text, unit] = rng.pick([[({a, b, c}) => `美勞櫃有 ${a} 張色紙，用掉 ${b} 張，又補進 ${c} 張。現在有幾張色紙？`, '張'], [({a, b, c}) => `圖書角的架上有 ${a} 本書。今天借出 ${b} 本，又有人還回以前借的 ${c} 本。現在架上有幾本書？`, '本'], [({a, b, c}) => `水果攤有 ${a} 顆芭樂，賣出 ${b} 顆，又送來 ${c} 顆。現在有幾顆芭樂？`, '顆']]);
    const left = v.a - v.b;
    return only(word(text(v), left + v.c, unit, [`${v.a} － ${v.b} ＝ ${left}`, `${left} ＋ ${v.c} ＝ ${left + v.c}`, `現在有 ${left + v.c} ${unit}。`], '只做第一步就寫答案。', {rubric: twoSteps, accepts: `先加再減也可以，答案相同。${carryOn}`}));
  }),
  template('T08-a2', 2, 'g2-twostep', 'applied', ['N-2-8', 'N-2-7'], ['N-2-2', 'N-2-6'], '用乘和加解決兩步驟問題', rng => {
    const each = rng.int(3, 9), groups = rng.int(2, 9), more = rng.int(2, 18), [pack, thing, unit] = rng.pick([['盒', '雞蛋', '顆'], ['包', '貼紙', '張'], ['籃', '桃子', '顆'], ['捆', '鉛筆', '支']]);
    return only(word(`${thing}一${pack}有 ${each} ${unit}。買了 ${groups} ${pack}，又拿到 ${more} ${unit}。一共有幾${unit}？`, each * groups + more, unit, [`${each} × ${groups} ＝ ${each * groups}`, `${each * groups} ＋ ${more} ＝ ${each * groups + more}`, `一共有 ${each * groups + more} ${unit}。`], '三個數直接加起來。', {rubric: twoSteps, accepts: `第一步用連加或畫圖也可以。${carryOn}`}));
  }),
  template('T08-a3', 2, 'g2-twostep', 'applied', ['N-2-8', 'N-2-7'], ['N-2-2', 'N-2-6'], '用乘和減解決兩步驟問題', rng => {
    const {each, groups, less} = until(() => ({each: rng.int(3, 9), groups: rng.int(3, 9), less: rng.int(2, 25)}), v => v.each * v.groups - v.less >= 3 && countBorrows(v.each * v.groups, v.less) <= 1);
    const [pack, thing, unit, act] = rng.pick([['排', '椅子', '張', '搬走'], ['盤', '餃子', '顆', '吃掉'], ['袋', '麵包', '個', '送出']]);
    return only(word(`${thing}有 ${groups} ${pack}，每${pack} ${each} ${unit}。${act} ${less} ${unit}以後，還剩下幾${unit}？`, each * groups - less, unit, [`${each} × ${groups} ＝ ${each * groups}`, `${each * groups} － ${less} ＝ ${each * groups - less}`, `還剩下 ${each * groups - less} ${unit}。`], '只算出全部有多少就停下來。', {rubric: twoSteps, accepts: `第一步用連加或畫圖也可以。${carryOn}`}));
  }),
  template('T08-l1', 2, 'g2-twostep', 'literacy', ['N-2-5', 'N-2-8'], ['N-2-1', 'N-2-2'], '在預算內選擇組合，並比較結果', rng => {
    const goods = rng.sample(['紅豆餅', '蔥油餅', '果汁', '玉米', '仙草', '米糕'], 3), pairs = [[0, 1], [0, 2], [1, 2]];
    const {prices, budget} = until(() => ({prices: rng.sample([15, 18, 20, 24, 25, 28, 30, 32, 35, 40, 42, 45], 3), budget: rng.int(5, 8) * 10}), v => {
      const t = pairs.map(([i, j]) => v.prices[i] + v.prices[j]), ok = t.filter(x => x <= v.budget);
      return new Set(t).size === 3 && ok.length === 2 && countBorrows(v.budget, Math.min(...t)) <= 1;
    });
    const totals = pairs.map(([i, j]) => prices[i] + prices[j]), ok = totals.flatMap((t, k) => t <= budget ? [k] : []), names = pairs.map(([i, j]) => `${goods[i]}和${goods[j]}`), low = Math.min(...totals), kid = rng.pick(KIDS);
    return {context: `園遊會的點心價錢如下。${kid}可以用 ${budget} 元，想買兩種不同的點心，每種一份。`, figure: {type: 'prices', items: goods.map((name, i) => ({name, price: prices[i]}))}, items: [
      part(numberItem(`買${names[0]}，一共要多少元？`, totals[0], '元', {equation: true, rubric: [{points: 2, desc: '從價目牌選出正確的兩個價錢'}, {points: 3, desc: '答案正確'}], accepts: anyWay,
        solution: [`${prices[0]} ＋ ${prices[1]} ＝ ${totals[0]}`], mistake: '三種點心都加起來。', work: 'small'})),
      part(choiceItem(`哪些買法不會超過 ${budget} 元？全部圈起來。`, names, ok, {multi: true, rubric: everyOption, accepts: `剛好用完也可以。${optionScore}`,
        solution: [names.map((n, i) => `${n} ${totals[i]} 元`).join('；') + '。'], mistake: '只找到一組就停下來。', work: 'small'})),
      part(numberItem(`${kid}想買兩種點心，又想剩下最多錢。最多會剩下多少元？`, budget - low, '元', {equation: true, rubric: [{points: 2, desc: '選出最便宜的買法'}, {points: 3, desc: '算出剩下的錢'}], accepts: `用畫的、往上數或列式都可以。選錯買法，但剩下的錢算對，給 3 分。`,
        solution: [`最便宜的買法是 ${low} 元。`, `${budget} － ${low} ＝ ${budget - low}`], mistake: '只減去一種點心的價錢。', work: 'small'})),
    ]};
  }),
  template('T08-l2', 2, 'g2-twostep', 'literacy', ['N-2-8', 'N-2-7'], ['N-2-1', 'N-2-2', 'N-2-6'], '整理資料，檢查方案是否符合需要', rng => {
    const [thing, pack, unit, event] = rng.pick([['果凍', '盒', '個', '同樂會'], ['毛巾', '包', '條', '游泳課'], ['徽章', '袋', '個', '闖關活動']]);
    const v = until(() => ({n: rng.int(3, 6), e: rng.int(4, 8), more: rng.int(2, 9), n2: rng.int(3, 7), e2: rng.int(4, 9), people: rng.int(20, 45)}), x => {
      const a = x.n * x.e + x.more, b = x.n2 * x.e2;
      return a !== b && a > x.people && x.n * x.e < x.people && Math.abs(b - x.people) <= 8 && b !== x.people && x.n !== x.e && x.n2 !== x.e2 && countBorrows(x.people, x.n * x.e) <= 1;
    });
    const a = v.n * v.e + v.more, b = v.n2 * v.e2, enough = b >= v.people, kid = rng.pick(KIDS);
    return {context: `${event}有 ${v.people} 人參加，每人要拿到 1 ${unit}${thing}。老師想了兩個準備方法。`, figure: {type: 'plans', plans: [{label: '甲', text: `${planText(v.n, v.e, pack, unit)}，再加 ${v.more} ${unit}`}, {label: '乙', text: planText(v.n2, v.e2, pack, unit)}]}, items: [
      part(numberItem(`用甲方法，一共準備了幾${unit}${thing}？`, a, unit, {equation: true, rubric: [{points: 2, desc: `算出 ${v.n} ${pack}的數量`}, {points: 3, desc: '加上另外的數量，答案正確'}], accepts: `第一步用連加或畫圖也可以。${carryOn}`,
        solution: [`${v.e} × ${v.n} ＝ ${v.n * v.e}`, `${v.n * v.e} ＋ ${v.more} ＝ ${a}`], mistake: `忘了再加的 ${v.more} ${unit}。`, work: 'small'})),
      part(choiceItem(`${kid}說：「用乙方法，每個人都拿得到。」說得對嗎？圈起來，再說明理由。`, ['對', '不對'], [enough ? 0 : 1], {explain: true, rubric: [{points: 2, desc: '算出或畫出乙方法的數量'}, {points: 1, desc: '和人數比較'}, {points: 2, desc: '判斷正確'}], accepts: '寫字、寫算式或畫圖都可以。沒寫總數，但圖或說明看得出夠不夠，也給數量的分數。',
        solution: [`${v.e2} × ${v.n2} ＝ ${b}`, `有 ${v.people} 人，${enough ? '夠，所以對' : '不夠，所以不對'}。`], mistake: `用${pack}數和人數比較。`, work: 'small'})),
      part(numberItem(`甲方法如果只準備 ${v.n} ${pack}，忘了再加 ${v.more} ${unit}，每人發 1 ${unit}會少幾${unit}？`, v.people - v.n * v.e, unit, {equation: true, rubric: [{points: 2, desc: `算出 ${v.n} ${pack}的數量`}, {points: 3, desc: '算出和人數相差的數量'}], accepts: `用乘法、連加、畫圖或往上數都可以。${carryOn}`,
        solution: [`${v.e} × ${v.n} ＝ ${v.n * v.e}`, `${v.people} － ${v.n * v.e} ＝ ${v.people - v.n * v.e}`], mistake: `用再加的 ${v.more} ${unit}當答案。`, work: 'small'})),
    ]};
  }),
];

export const MATH_TEMPLATES = [...T01, ...T02, ...T03, ...T04, ...T05, ...T06, ...T07, ...T08];
