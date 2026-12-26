// 六年級離線候選（Issue #152 R4-S02）：不在正式題庫、不會發布，未經教師審閱。說明見 docs/math-300/G56-CANDIDATES.md。
import {q, only, pictured, numberItem, wordItem, numbersItem, choiceItem, compareItem, decimalItem, dec, F, KIDS, twoSteps, until, gcd, lcm, claim, share, pickOne, lowest, ends} from './math-g56-kit.mjs';

export const TEMPLATES = [
  q('f-prime-b1', 'basic', ['N-6-1'], '辨認質數', rng => {
    const prime = rng.pick([11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71, 73, 79, 83, 89, 97]);
    const wrong = rng.sample([51, 57, 87, 91], 3);
    const divisors = {51: 3, 57: 3, 87: 3, 91: 7};
    return only(pickOne(rng, '下面哪一個數是質數？', String(prime), wrong.map(String), {
      solution: [`因數會成對出現，兩個因數相乘是 ${prime}，小的那個不會超過 ${Math.floor(Math.sqrt(prime))}，所以只要試比較小的質數。${prime} 不能被 ${[2, 3, 5, 7].filter(x => x * x <= prime).join('、')} 整除，因數只有 1 和 ${prime}，所以是質數。`, `${wrong.map(n => `${n} ＝ ${divisors[n]} × ${n / divisors[n]}`).join('，')}，所以其餘各數都是合數。`],
      mistake: '把個位數是奇數的數都當成質數。',
      work: 'small'
    }));
  }),
  q('f-prime-a1', 'applied', ['N-6-1'], '質因數分解的正確寫法', rng => {
    const f = rng.pick([[2, 2, 3], [2, 2, 5], [2, 2, 7], [2, 3, 3], [2, 2, 2, 3], [2, 2, 3, 3], [2, 2, 2, 5], [2, 3, 3, 3], [2, 2, 2, 7], [2, 2, 3, 5], [2, 3, 3, 5], [2, 2, 3, 7], [2, 5, 5], [3, 3, 5], [3, 5, 5], [2, 3, 5, 5], [2, 2, 3, 11], [2, 3, 3, 7], [3, 3, 7], [2, 7, 7]]), n = f.reduce((a, b) => a * b), text = list => list.join(' × ');
    return only(pickOne(rng, `把 ${n} 做質因數分解，哪一個寫法正確？`, text(f), [text([...new Set(f)]), text([f[0] * f[1], ...f.slice(2)]), text([1, ...f])], {
      solution: [`${text(f)} ＝ ${n}，而且每個數都是質數。`], mistake: '相同的質因數只寫一次、還留著合數，或把 1 寫進去。', work: 'small'}));
  }),
  q('f-prime-r1', 'reason', ['N-6-1'], '判斷質數與合數的性質', rng => {
    const say = rng.int(0, 1) === 1, [text, right, why, mistake] = until(() => rng.pick([
      ['質數都是奇數。', false, '2 是質數，也是偶數。', '忘記 2 也是質數。'], ['1 是質數。', false, '1 的因數只有 1 一個，質數要剛好有兩個因數。', '以為只能被 1 和自己整除就是質數，沒有數因數有幾個。'],
      ['大於 1 的奇數都是質數。', false, '9 ＝ 3 × 3，9 是奇數，但不是質數。', '把奇數和質數當成一樣。'], ['偶數都是合數。', false, '2 是偶數，但 2 的因數只有 1 和 2，是質數。', '忘記 2 是質數。'], ['兩個質數相加，和一定是質數。', false, '3 ＋ 5 ＝ 8，8 不是質數。', '只試了 2 ＋ 3 ＝ 5 這樣的例子就下結論。'],
      ['兩個合數相加，和一定是合數。', false, '4 ＋ 9 ＝ 13，13 是質數。', '只試了兩個偶數就下結論。'], ['兩個不同的質數相乘，積只有兩個因數。', false, '2 × 3 ＝ 6，6 的因數有 1、2、3、6 四個。', '以為質數相乘還是質數。'], ['兩個質數相乘，積一定是合數。', true, '積除了 1 和自己，還可以被原來的質數整除，所以因數超過兩個。', '以為質數相乘還是質數。'],
      ['偶數裡只有 2 是質數。', true, '2 的因數只有 1 和 2，是質數。比 2 大的偶數除了 1 和自己，還有因數 2，所以都是合數。', '以為質數都是奇數。'], ['合數至少有三個因數。', true, '合數除了 1 和自己，還有別的因數，例如 4 的因數有 1、2、4。', '以為合數至少有四個因數，忘記 4、9 這樣的數。'], ['大於 1 的整數，不是質數就是合數。', true, '大於 1 的整數至少有 1 和自己兩個因數：剛好兩個是質數，超過兩個是合數。', '以為還有第三種。'],
      ['合數一定是偶數。', false, '9 的因數有 1、3、9，是合數，也是奇數。', '只想到 4、6、8 這樣的合數。'], ['兩個大於 2 的質數相加，和一定是偶數。', true, '大於 2 的質數都是奇數，奇數加奇數是偶數。', '沒有想到 2 以外的質數都是奇數。'], ['兩個連續的整數不可能都是質數。', false, '2 和 3 是連續的整數，也都是質數。', '忘記 2 是質數。']]), x => x[1] === say);
    return only({...claim(rng.pick(KIDS), text, right, [why], mistake), accepts: right ? '用因數的意思說明就可以。' : '舉出一個正確的反例就可以。'});
  }),
  q('f-gcd-b1', 'basic', ['N-6-2'], '求最大公因數和最小公倍數', rng => {
    const [a, b] = until(() => [rng.int(12, 72), rng.int(12, 72)], ([a, b]) => a !== b && gcd(a, b) > 1 && gcd(a, b) < Math.min(a, b) && lcm(a, b) <= 360), g = gcd(a, b), m = lcm(a, b);
    return only(numbersItem(`求 ${a} 和 ${b} 的最大公因數和最小公倍數。`, [{label: '最大公因數', unit: '', value: g}, {label: '最小公倍數', unit: '', value: m}], {
      solution: [`${a} ＝ ${g} × ${a / g}，${b} ＝ ${g} × ${b / g}，${a / g} 和 ${b / g} 互質，最大公因數是 ${g}。`, `最小公倍數是 ${g} × ${a / g} × ${b / g} ＝ ${m}。`], mistake: '短除法沒有除到底，或把兩個答案寫反。', accepts: '用短除法或質因數分解都可以；兩格都要對。', work: 'large'}));
  }),
  q('f-gcd-a1', 'applied', ['N-6-2'], '用最大公因數決定剪繩段數', rng => {
    const unit = rng.int(5, 15), [a, b] = rng.sample([2, 3, 5, 7], 2);
    const x = unit * a, y = unit * b;
    return only(wordItem(`有兩條繩子，長分別是 ${x} 公分和 ${y} 公分。把它們剪成一樣長的短繩，每條短繩都要一樣長，不能有剩下。每條短繩最長時，一共可以剪成幾條？`, a + b, '條', {
      rubric: twoSteps,
      solution: [`${x} 和 ${y} 的最大公因數是 ${unit}，每條短繩最長是 ${unit} 公分。`, `${x} ÷ ${unit} ＋ ${y} ÷ ${unit} ＝ ${a + b}，一共剪成 ${a + b} 條。`],
      mistake: '求出每條短繩的長度後，把長度當成條數。'
    }));
  }),
  q('f-gcd-a2', 'applied', ['N-6-2'], '用長方形卡片拼成最小的正方形', rng => {
    const [b, a] = rng.pick([[4, 6], [6, 8], [6, 9], [6, 10], [8, 10], [8, 12], [9, 12], [10, 15], [12, 15], [9, 15], [10, 12], [12, 16], [12, 18], [15, 20], [12, 20]]), m = lcm(a, b), thing = rng.pick(['卡片', '色紙', '磁磚']);
    return only(numbersItem(`把許多張長 ${a} 公分、寬 ${b} 公分的長方形${thing}朝同一個方向排，拼成一個最小的正方形，不剪開也不重疊。正方形的邊長是幾公分？要用幾${thing === '磁磚' ? '塊' : '張'}？`.replace('張長', thing === '磁磚' ? '塊長' : '張長'), [{label: '邊長', unit: '公分', value: m}, {label: '數量', unit: thing === '磁磚' ? '塊' : '張', value: m / a * (m / b)}], {equation: true, rubric: twoSteps,
      solution: [`${a} 和 ${b} 的最小公倍數是 ${m}，邊長是 ${m} 公分。`, `（${m} ÷ ${a}）×（${m} ÷ ${b}）＝ ${m / a} × ${m / b} ＝ ${m / a * (m / b)}。`], accepts: '邊長和數量各占一步；作法不限。', mistake: '把兩個方向的數量相加，沒有相乘。', work: 'large'}));
  }),
  q('f-gcd-r1', 'reason', ['N-6-2'], '判斷兩數是否互質', rng => {
    const right = rng.int(0, 1) === 1, [a, b] = rng.pick(right ? [[8, 9], [9, 10], [14, 15], [16, 25], [21, 22], [25, 27], [10, 21], [12, 35], [9, 16], [15, 28], [6, 25], [20, 27]] : [[9, 15], [21, 35], [7, 21], [13, 39], [15, 27], [33, 55], [21, 49], [17, 51], [25, 35], [27, 39], [11, 33], [35, 77]]), g = gcd(a, b);
    return only(claim(rng.pick(KIDS), `${a} 和 ${b} 互質。`, right, [right ? `${a} 和 ${b} 的公因數只有 1，所以互質。${a} 和 ${b} 都不是質數也沒關係。` : `${a} ＝ ${g} × ${a / g}，${b} ＝ ${g} × ${b / g}，還有公因數 ${g}，所以不互質。`], '以為互質的兩個數一定都是質數，或看到都是奇數就說互質。'));
  }),
  q('f-fracdiv-b1', 'basic', ['N-6-3'], '分數除以分數', rng => {
    const [a, b, c, d, w] = until(() => [rng.int(1, 8), rng.int(2, 9), rng.int(1, 8), rng.int(2, 9), rng.int(0, 2)], ([a, b, c, d, w]) => a < b && c < d && gcd(a, b) === 1 && gcd(c, d) === 1 && b * c <= 60 && a * d !== b * c && !(w === 0 && a === c)), n = w * b + a;
    return only(lowest(`${F(a, b, w)} ÷ ${F(c, d)} ＝？`, n * d, b * c, '', {solution: [`${w ? `${F(a, b, w)} ＝ ${F(n, b)}，` : ''}${F(n, b)} ÷ ${F(c, d)} ＝ ${F(n, b)} × ${share(d, c)} ＝ ${ends(n * d, b * c)}。`], mistake: '把被除數顛倒，或兩個分數都沒有顛倒就相乘。', work: 'small'}));
  }),
  q('f-fracdiv-a1', 'applied', ['N-6-3'], '分裝問題：求可以裝幾份', rng => {
    const [c, d] = rng.pick([[1, 4], [1, 3], [2, 5], [3, 10], [3, 8], [1, 5], [3, 4], [2, 3], [5, 6]]), [thing, unit, piece] = rng.pick([['果汁', '公升', '瓶'], ['黏土', '公斤', '份'], ['緞帶', '公尺', '段']]), n = until(() => rng.int(3, 12), n => n * c / d <= 5 && n * c % d !== 0), g = gcd(n * c, d), [x, y] = [n * c / g, d / g], total = x > y ? F(x % y, y, Math.floor(x / y)) : F(x, y);
    return only(wordItem(`有 ${total} ${unit}的${thing}，每${piece}要用 ${F(c, d)} ${unit}，剛好分完。一共分成幾${piece}？`, n, piece, {solution: [`${total} ÷ ${F(c, d)} ＝ ${x > y ? `${F(x, y)} ÷ ${F(c, d)} ＝ ` : ''}${F(x, y)} × ${d / c === Math.floor(d / c) ? d / c : F(d, c)} ＝ ${n}。`], mistake: '用乘法計算，或把除數和被除數寫反。'}));
  }),
  q('f-fracdiv-r1', 'reason', ['N-6-3'], '由除數和 1 的大小判斷商和被除數的大小', rng => {
    const kind = rng.pick([0, 0, 1, 2, 2]), [a, b] = until(() => [rng.int(1, 9), rng.int(2, 9)], ([a, b]) => a !== b && gcd(a, b) === 1), d = rng.int(3, 9), c = kind === 0 ? until(() => rng.int(1, d - 1), c => gcd(c, d) === 1) : kind === 1 ? d : until(() => rng.int(d + 1, d + 5), c => gcd(c, d) === 1), sign = '>=<'[kind], word = ['小於', '等於', '大於'][kind];
    return only(compareItem(`${F(a, b)} ÷ ${F(c, d)}`, F(a, b), {prompt: '在○裡填入＞、＜或＝，並寫出你是怎麼判斷的。', value: sign, rubric: [{points: 5, desc: '符號正確'}, {points: 5, desc: '理由正確，例如說明除數和 1 誰大，或畫圖'}],
      solution: [`除以 ${F(c, d)}，就是看被除數裡有幾個 ${F(c, d)}。除數和 1 一樣大時，商等於被除數；每一份比 1 小，份數就變多；每一份比 1 大，份數就變少。`, `除數 ${F(c, d)} ${word} 1，所以商${['大於', '等於', '小於'][kind]}被除數。`], mistake: '以為除法的商一定比被除數小。', accepts: '算出商再比較，過程正確也得理由的分數；符號的開口方向要正確。', work: 'small'}));
  }),
  q('f-fracdiv-r2', 'reason', ['N-6-3'], '分數除法有剩下時，剩下的是多少', rng => {
    const plain = (n, d) => { const g = gcd(n, d), [x, y] = [n / g, d / g]; return y === 1 ? String(x) : x > y ? F(x % y, y, Math.floor(x / y)) : F(x, y); };
    const [a, b, c, n] = until(() => [rng.int(2, 5), rng.pick([3, 4, 5, 6, 8]), rng.int(1, 4), rng.int(2, 6)], ([a, b, c, n]) => c < a && a < b && gcd(a, b) === 1 && c * 2 !== a && (n * a + c) / b <= 5 && (n * a + c) % b !== 0), total = plain(n * a + c, b), unit = '公尺';
    return only(pickOne(rng, `一條緞帶長 ${total} 公尺，每 ${F(a, b)} 公尺剪成一段，剪到不夠一段為止。最後剩下幾公尺？`, `${plain(c, b)} ${unit}`, [`${plain(c, a)} ${unit}`, `${plain(a - c, b)} ${unit}`], {explain: true,
      solution: [`${total} ÷ ${F(a, b)} ＝ ${F(c, a, n)}，可以剪 ${n} 段。`, `${total} － ${F(a, b)} × ${n} ＝ ${plain(c, b)}，剩下 ${plain(c, b)} 公尺。`], mistake: `把商的分數部分 ${F(c, a)}（段）當成剩下的公尺數。`, work: 'large'}));
  }),
  q('f-decdiv-b1', 'basic', ['N-6-4'], '小數除以小數', rng => {
    const [s, n] = until(() => [rng.int(12, 98), rng.int(2, 45)], ([s, n]) => s % 10 !== 0 && n % 10 !== 0 && s * n % 10 !== 0 && s * n < 3000), total = dec(s * n, 2);
    return only(decimalItem(`${total} ÷ ${dec(n)} ＝？`, dec(s), '', {solution: [`被除數和除數都乘以 10：${dec(s * n, 1)} ÷ ${n} ＝ ${dec(s)}。`], mistake: '只移動除數的小數點，被除數沒有跟著移動。', work: 'large'}));
  }),
  q('f-decdiv-a1', 'applied', ['N-6-4'], '由總價和小數的量求單價', rng => {
    const [thing, unit, low, high] = rng.pick([['蘋果', '公斤', 9, 16], ['葡萄', '公斤', 12, 20], ['香蕉', '公斤', 4, 7], ['花布', '公尺', 12, 25]]), price = rng.int(low, high) * 10, n = until(() => rng.int(8, 36), n => n % 10 !== 0), total = price * n / 10;
    return only(wordItem(`${dec(n)} ${unit}的${thing}賣 ${total} 元。照這樣計算，每${unit}賣多少元？`, price, '元', {solution: [`${total} ÷ ${dec(n)} ＝ ${total * 10} ÷ ${n} ＝ ${price}。`], mistake: '用乘法計算，或把被除數和除數寫反。'}));
  }),
  q('f-decdiv-r1', 'reason', ['N-6-4'], '判斷小數除法的商和餘數', rng => {
    // The mistaken remainder must be less than the juice there is, or it is given away.
    const [divisor, count, remainder] = until(() => [rng.int(3, 9), rng.int(3, 12), rng.int(1, 8)], ([d, c, r]) => r < d && r * 10 < d * c + r);
    const total = divisor * count + remainder;
    const right = `${count} 瓶，剩 ${dec(remainder, 1)} 公升`;
    const wrong = [
      `${count} 瓶，剩 ${remainder} 公升`,
      `${count + 1} 瓶，剩 ${dec(remainder, 1)} 公升`,
      `${count + 1} 瓶，剩 ${remainder} 公升`
    ];
    return only(pickOne(rng, `有 ${dec(total, 1)} 公升果汁。每瓶裝滿要 ${dec(divisor, 1)} 公升。最多可以裝滿幾瓶，還剩多少公升？`, right, wrong, {
      explain: true,
      solution: [`${dec(divisor, 1)} × ${count} ＝ ${dec(divisor * count, 1)}。`, `${dec(total, 1)} － ${dec(divisor * count, 1)} ＝ ${dec(remainder, 1)}，比一瓶的 ${dec(divisor, 1)} 公升少，不夠再裝滿一瓶，所以最多裝滿 ${count} 瓶。`],
      mistake: '把化成整數後的餘數直接當成原題的餘數；或剩下的不夠一瓶，還是多算一瓶。',
      work: 'small'
    }));
  }),
  q('f-mixed-b1', 'basic', ['N-6-5', 'R-6-1'], '分數和小數的兩步驟計算', rng => {
    const [k, a, b, c, d, form] = until(() => [rng.pick([2, 4, 5, 6, 8, 12, 15, 25]), rng.int(1, 7), rng.int(2, 8), rng.int(1, 5), rng.int(2, 6), rng.int(0, 1)], ([k, a, b, c, d, form]) => { if (a >= b || c >= d || gcd(a, b) > 1 || gcd(c, d) > 1) return false; const [n, m] = form ? [k * b, 10 * a] : [k * a, 10 * b], g = gcd(n, m), over = form ? n * d - c * m : n * d + c * m, all = m * d; return m / g <= 12 && over > 0 && all / gcd(over, all) <= 40 && over % all !== 0; });
    const [n, m] = form ? [k * b, 10 * a] : [k * a, 10 * b], g = gcd(n, m), [x, y] = [n / g, m / g], over = form ? x * d - c * y : x * d + c * y, first = `${dec(k)} ${form ? '÷' : '×'} ${F(a, b)}`, sign = form ? '－' : '＋', kg = gcd(k, 10);
    return only(lowest(`${first} ${sign} ${F(c, d)} ＝？用分數表示。`, over, y * d, '', {rubric: twoSteps, solution: [`${dec(k)} ＝ ${F(k / kg, 10 / kg)}，${F(k / kg, 10 / kg)} ${form ? `× ${share(b, a)}` : `× ${F(a, b)}`} ＝ ${share(x, y)}。`, `${share(x, y)} ${sign} ${F(c, d)} ＝ ${share(over / gcd(over, y * d), y * d / gcd(over, y * d))}。`], mistake: '先算後面的加減。', work: 'large'}));
  }),
  q('f-mixed-a1', 'applied', ['N-6-5'], '同時有分率和小數量的兩步驟問題', rng => {
    const [thing, unit, use, more, low, high] = rng.pick([['一瓶果汁有', '公升', '第一天喝掉全部的', '第二天又喝掉', 12, 24], ['一包麵粉重', '公斤', '做麵包用掉全部的', '做餅乾又用掉', 15, 40], ['一條緞帶長', '公尺', '包禮物用掉全部的', '綁蝴蝶結又用掉', 24, 60]]);
    const [t, a, b, c] = until(() => [rng.int(low, high), rng.int(1, 3), rng.pick([3, 4, 5, 6]), rng.int(2, 9)], ([t, a, b, c]) => a < b && gcd(a, b) === 1 && t % 10 !== 0 && t % b === 0 && t - t / b * a - c >= 2), used = t / b * a, left = t - used - c;
    return only(decimalItem(`${thing} ${dec(t)} ${unit}，${use} ${F(a, b)}，${more} ${dec(c)} ${unit}。還剩下多少${unit}？`, dec(left), unit, {equation: true, rubric: twoSteps, solution: [`${dec(t)} × ${F(a, b)} ＝ ${dec(used)}。`, `${dec(t)} － ${dec(used)} － ${dec(c)} ＝ ${dec(left)}。`], mistake: `把 ${F(a, b)} 當成 ${F(a, b)} ${unit}，直接從 ${dec(t)} 減掉。`, accepts: '寫成一樣大的分數也算對，方法不限。', work: 'large'}));
  }),
  q('f-mixed-r1', 'reason', ['R-6-1'], '判斷運算規律能不能用在分數和小數', rng => {
    const [a, b] = until(() => [rng.int(1, 7), rng.int(3, 8)], ([a, b]) => a < b && gcd(a, b) === 1), [x, y] = until(() => [rng.int(2, 18), rng.int(2, 18)], ([x, y]) => x !== y && x !== 10 && y !== 10), f = F(a, b), [u, v] = [dec(x), dec(y)];
    const [text, right, why] = rng.pick([[`${f} × ${u} ＋ ${f} × ${v} ＝ ${f} ×（${u} ＋ ${v}）`, true, `兩個部分都有乘以 ${f}，可以先把 ${u} 和 ${v} 加起來再乘`], [`（${u} ＋ ${v}）÷ ${f} ＝ ${u} ÷ ${f} ＋ ${v} ÷ ${f}`, true, `除以 ${f} 就是乘以 ${F(b, a)}，括號裡的兩個數都要乘`],
      [`${f} ÷（${u} ＋ ${v}）＝ ${f} ÷ ${u} ＋ ${f} ÷ ${v}`, false, `左邊是除以 ${dec(x + y)}，商比 ${f} ÷ ${u} 還小；右邊卻比 ${f} ÷ ${u} 大`], [`${f} ÷ ${u} × ${v} ＝ ${f} ÷（${u} × ${v}）`, false, `左邊最後要乘以 ${v}，右邊是除以 ${v}，不一樣`]]);
    return only({...claim(rng.pick(KIDS), `${text}。`, right, [`${why}。`], '看到數字和符號都一樣，就以為可以任意換順序或拆開。'), accepts: '用規律說明，或兩邊都算出來比較，都可以。'});
  }),
  q('f-base-b1', 'basic', ['N-6-8'], '由基準量和倍數求比較量', rng => {
    const kind = rng.int(0, 2), [d, n] = until(() => [rng.pick([3, 4, 5, 8]), rng.int(2, 11)], ([d, n]) => n % d !== 0 && gcd(n, d) === 1), base = kind === 2 ? d * rng.int(12, 60) : rng.int(8, 40) * 10, k = kind !== 1 ? until(() => rng.int(2, 18), k => k !== 10) : until(() => rng.int(3, 28) * 5, k => k !== 100 && base * k % 100 === 0);
    const text = kind === 0 ? `${dec(k)} 倍` : kind === 1 ? `${k}%` : `${n > d ? F(n % d, d, Math.floor(n / d)) : F(n, d)} 倍`, value = kind === 0 ? base * k / 10 : kind === 1 ? base * k / 100 : base / d * n, by = kind === 0 ? dec(k) : kind === 1 ? F(k, 100) : F(n, d);
    return only(numberItem(`${base} 的 ${text}是多少？`, value, '', {solution: [`${base} × ${by} ＝ ${value}。`], mistake: '用除法計算，把基準量和比較量弄反。', work: 'small'}));
  }),
  q('f-base-a1', 'applied', ['N-6-8'], '由比較量和百分率倒推基準量', rng => {
    const base = rng.int(8, 30) * 10, p = until(() => rng.int(7, 14) * 10, p => p !== 100), now = base * p / 100;
    const [text, unit] = rng.pick([['圖書館今年買了 # 本新書，是去年買的 @%。去年買了多少本新書？', '本'], ['果園今天採了 # 公斤的橘子，是昨天的 @%。昨天採了多少公斤？', '公斤'], ['園遊會下午賣出 # 杯飲料，是上午的 @%。上午賣出多少杯？', '杯']]);
    return only(wordItem(text.replace('#', now).replace('@', p), base, unit, {solution: [`${now} ÷ ${F(p, 100)} ＝ ${base}。`], mistake: `用 ${now} × ${p}%，把已知的量當成基準量。`}));
  }),
  q('f-base-a2', 'applied', ['N-6-8'], '由兩量的和或差求基準量', rng => {
    const base = rng.int(3, 9) * 10, k = rng.pick([3, 4, 6, 7, 8]), other = base * k / 10, add = rng.int(0, 1) === 1, [s, t] = rng.sample(KIDS, 2), n = add ? base + other : base - other, one = add ? 10 + k : 10 - k;
    return only(wordItem(`${t}的貼紙張數是${s}的 ${dec(k)} 倍，${add ? `兩人一共有 ${n} 張` : `${s}比${t}多 ${n} 張`}。${s}有幾張貼紙？`, base, '張', {rubric: twoSteps, solution: [`把${s}的張數當作 1，${add ? `一共是 1 ＋ ${dec(k)}` : `相差 1 － ${dec(k)}`} ＝ ${dec(one)}。`, `${n} ÷ ${dec(one)} ＝ ${base}。`], mistake: `直接用 ${n} ÷ ${dec(k)}，沒有先算${add ? '合起來' : '相差'}是幾倍。`}));
  }),
  q('f-base-r1', 'reason', ['N-6-8'], '兩次改變的基準量不同', rng => {
    const price = rng.int(5, 20) * 100, k = rng.int(1, 4), up = rng.int(0, 1) === 1, first = price * (10 + (up ? k : -k)) / 10, last = first * (10 - (up ? k : -k)) / 10, kind = rng.int(0, 1) ? 1 : rng.pick([0, 2]), what = rng.pick(['一個書包', '一件外套', '一臺電風扇', '一雙運動鞋']);
    const [says, right] = [['和原價一樣', false], ['比原價便宜', true], ['比原價貴', false]][kind], a = up ? '漲價' : '降價', b = up ? '降價' : '漲價';
    return only(claim(rng.pick(KIDS), `${what}原價 ${price} 元，先${a} ${k}0%，再照${a}後的價錢${b} ${k}0%。最後的價錢${says}。`, right, [`${a}後：${price} × ${F(up ? 10 + k : 10 - k, 10)} ＝ ${first} 元。`, `${b}後：${first} × ${F(up ? 10 - k : 10 + k, 10)} ＝ ${last} 元，比原價 ${price} 元便宜。`], `以為${a} ${k}0% 再${b} ${k}0% 會剛好抵消，沒有注意第二次的基準量不同。`));
  }),
  q('f-circle-b1', 'basic', ['S-6-3'], '圓周長和直徑、半徑互求', rng => {
    const kind = rng.int(0, 2), r = rng.int(2, 25), round = dec(628 * r, 2);
    if (kind === 2) return only(numberItem(`一個圓的圓周長是 ${round} 公分。它的直徑是幾公分？圓周率用 3.14。`, r * 2, '公分', {solution: [`圓周長是直徑的 3.14 倍，${round} ÷ 3.14 ＝ ${r * 2}。`], mistake: '算出直徑後又除以 2，回答成半徑。', work: 'large'}));
    return pictured({type: 'circlefigure', kind: 'circle', r, by: kind ? 'r' : 'd', texts: [`${kind ? r : r * 2} 公分`]}, decimalItem('圖中圓的圓周長是多少公分？圓周率用 3.14。', round, '公分', {solution: [`${kind ? `直徑是 ${r} × 2 ＝ ${r * 2} 公分，` : ''}${r * 2} × 3.14 ＝ ${round}。`], mistake: '把半徑當成直徑，或把直徑當成半徑。', work: 'large'}));
  }),
  q('f-circle-b2', 'basic', ['S-6-3'], '從圖辨認半徑或直徑並求圓面積', rng => {
    const r = rng.int(2, 25), by = rng.pick(['r', 'd']), value = dec(314 * r * r, 2);
    return pictured({type: 'circlefigure', kind: 'circle', r, by, texts: [`${by === 'r' ? r : 2 * r} 公分`]}, decimalItem('圖中圓的面積是多少平方公分？圓周率用 3.14。', value, '平方公分', {solution: [`${by === 'd' ? `半徑是 ${2 * r} ÷ 2 ＝ ${r} 公分，` : ''}${r} × ${r} × 3.14 ＝ ${value}。`], mistake: '用直徑乘以直徑，或只乘一次半徑。', work: 'large'}));
  }),
  q('f-circle-a1', 'applied', ['S-6-3'], '車輪滾動的圈數與距離', rng => {
    const d = rng.pick([40, 50, 60, 70]), n = rng.int(2, 30) * 5, far = dec(d * 314 * n, 4), back = rng.int(0, 1) === 1, one = dec(d * 314, 2);
    const head = `一輛腳踏車車輪的直徑是 ${d} 公分，車輪在地上滾動時不會打滑。`;
    return only(back ? wordItem(`${head}腳踏車直直往前騎了 ${far} 公尺，車輪轉了幾圈？圓周率用 3.14。`, n, '圈', {rubric: twoSteps, solution: [`轉一圈前進 ${d} × 3.14 ＝ ${one} 公分，也就是 ${dec(d * 314, 4)} 公尺。`, `${far} ÷ ${dec(d * 314, 4)} ＝ ${n}。`], mistake: '公分和公尺沒有換成一樣的單位。'})
      : decimalItem(`${head}車輪轉 ${n} 圈，腳踏車直直往前進多少公尺？圓周率用 3.14。`, far, '公尺', {equation: true, rubric: twoSteps, solution: [`轉一圈前進 ${d} × 3.14 ＝ ${one} 公分。`, `${one} × ${n} ＝ ${dec(d * 314 * n, 2)} 公分 ＝ ${far} 公尺。`], mistake: '用半徑乘以 3.14，或忘記換成公尺。', work: 'large'}));
  }),
  q('f-circle-d1', 'data', ['S-6-3'], '由圖求塗色部分的面積', rng => {
    const ring = rng.int(0, 1) === 1;
    if (ring) {
      const [r, inner] = until(() => [rng.int(5, 12), rng.int(3, 9)], ([r, i]) => i / r >= .4 && i / r <= .8), area = dec((r * r - inner * inner) * 314, 2);
      return pictured({type: 'circlefigure', kind: 'ring', r, inner, texts: [`小圓半徑 ${inner} 公分`, `大圓半徑 ${r} 公分`]}, decimalItem('圖中兩個圓的圓心相同。塗色部分的面積是多少平方公分？圓周率用 3.14。', area, '平方公分', {rubric: twoSteps, solution: [`大圓 ${r} × ${r} × 3.14 ＝ ${dec(r * r * 314, 2)}，小圓 ${inner} × ${inner} × 3.14 ＝ ${dec(inner * inner * 314, 2)}。`, `${dec(r * r * 314, 2)} － ${dec(inner * inner * 314, 2)} ＝ ${area}。`], mistake: '先把兩個半徑相減，再當成一個圓的半徑。', work: 'large'}));
    }
    const r = rng.int(2, 15), side = r * 2, area = dec(side * side * 100 - r * r * 314, 2);
    return pictured({type: 'circlefigure', kind: 'insquare', r, texts: [`${side} 公分`]}, decimalItem('圖中是正方形和它裡面最大的圓。塗色部分的面積是多少平方公分？圓周率用 3.14。', area, '平方公分', {rubric: twoSteps, solution: [`圓的半徑是 ${side} ÷ 2 ＝ ${r} 公分，圓面積是 ${r} × ${r} × 3.14 ＝ ${dec(r * r * 314, 2)}。`, `${side} × ${side} － ${dec(r * r * 314, 2)} ＝ ${area}。`], mistake: '把正方形的邊長當成圓的半徑。', work: 'large'}));
  }),
  q('f-circle-r1', 'reason', ['S-6-3'], '半徑變成幾倍時，周長和面積各變成幾倍', rng => {
    const r = rng.int(2, 12), k = rng.int(2, 5), area = rng.int(0, 1) === 1, n = area ? k * k : k, right = rng.int(0, 1) === 1, says = right ? n : area ? k : k * k, what = area ? '面積' : '周長';
    return only({...claim(rng.pick(KIDS), `甲圓的半徑是 ${r} 公分，乙圓的半徑是 ${r * k} 公分。乙圓的${what}是甲圓的 ${says} 倍。`, right, [`乙圓的半徑是甲圓的 ${r * k} ÷ ${r} ＝ ${k} 倍。`, area ? `面積是半徑乘半徑乘圓周率，兩個半徑都變成 ${k} 倍，所以是 ${k} × ${k} ＝ ${n} 倍。` : `周長是直徑乘圓周率，直徑變成 ${k} 倍，周長也是 ${k} 倍。`], '把周長的倍數和面積的倍數弄混。'), accepts: '用公式說明，或真的算出來比較，都可以。'});
  }),
  q('f-circle-r2', 'reason', ['S-6-3'], '說明跑道一圈怎麼算', rng => {
    const long = rng.int(10, 18) * 5, wide = rng.pick([30, 40, 50, 60]), arc = wide * 314, right = rng.int(0, 1) === 1, one = dec(200 * long + arc, 2), says = right ? one : dec(200 * long + arc * 2, 2);
    return pictured({type: 'circlefigure', kind: 'track', long, r: wide / 2, texts: [`${long} 公尺`, `${wide} 公尺`]}, claim(rng.pick(KIDS), `跑道由長方形和兩個半圓組成，沿著外圍走一圈是 ${says} 公尺。圓周率用 3.14。`, right,
      [`兩個半圓合起來是一個圓，圓周長 ${wide} × 3.14 ＝ ${dec(arc, 2)}。`, `${long} × 2 ＋ ${dec(arc, 2)} ＝ ${one} 公尺。`], '把兩個半圓算成兩個完整的圓。'));
  }),
  q('f-sectorarea-b1', 'basic', ['S-6-3'], '由圓心角和半徑求扇形面積', rng => {
    const [r, angle] = until(() => [rng.int(2, 20), rng.pick([30, 45, 60, 72, 90, 120, 135, 144, 150, 180, 240, 270])], ([r, a]) => 314 * r * r * a % 3600 === 0 && r * r * a % 360 === 0), g = gcd(angle, 360), part = F(angle / g, 360 / g), value = dec(314 * r * r * angle / 360, 2);
    return pictured({type: 'sector', angle, radius: `${r} 公分`, turn: true}, decimalItem('圖中扇形的面積是多少平方公分？圓周率用 3.14。', value, '平方公分', {solution: [`扇形是圓的 ${part}，${angle} ÷ 360 ＝ ${part}。`, `${r} × ${r} × 3.14 × ${part} ＝ ${value}。`], mistake: '算成整個圓的面積，或用圓周長的公式。', work: 'large'}));
  }),
  q('f-sectorarea-r1', 'reason', ['S-6-3'], '判斷扇形周長是否包含兩條半徑', rng => {
    const [r, angle] = until(() => [rng.int(3, 20), rng.pick([60, 72, 90, 120, 144, 180, 270])], ([r, a]) => 2 * r * a % 360 === 0), arc = 628 * r * angle / 360, right = rng.int(0, 1) === 1, all = dec(arc + 200 * r, 2), g = gcd(angle, 360);
    return pictured({type: 'sector', angle, radius: `${r} 公分`, turn: true}, claim(rng.pick(KIDS), `這個扇形的周長是 ${right ? all : dec(arc, 2)} 公分。圓周率用 3.14。`, right, [`弧長：${r} × 2 × 3.14 × ${F(angle / g, 360 / g)} ＝ ${dec(arc, 2)} 公分。`, `還要加上兩條半徑：${dec(arc, 2)} ＋ ${r} × 2 ＝ ${all} 公分。`], '只算弧長，忘記加上兩條半徑。'));
  }),
  q('f-prism-b1', 'basic', ['S-6-4'], '根據直角三角形底面和柱高求三角柱體積', rng => {
    const a = rng.int(4, 12) * 2;
    const b = rng.int(4, 12);
    const long = rng.int(6, 16);
    const value = a * b * long / 2;
    const fig = {type: 'triprismfigure', a, b, long, texts: [`${a} 公分`, `${b} 公分`, `${long} 公分`]};
    return pictured(fig, numberItem('圖中三角柱的底面是直角三角形。求這個三角柱的體積。', value, '立方公分', {
      solution: [`${a} × ${b} ÷ 2 × ${long} ＝ ${value}，體積是 ${value} 立方公分。`],
      mistake: '求三角形底面積時忘記除以 2。', work: 'small'
    }));
  }),
  q('f-prism-b2', 'basic', ['S-6-4'], '從圖辨認圓柱底面的半徑或直徑並求體積', rng => {
    const r = rng.int(3, 12);
    const h = rng.int(5, 18);
    const by = rng.pick(['r', 'd']);
    const value = dec(314 * r * r * h, 2);
    const fig = {type: 'cylinderfigure', r, h, by, texts: [by === 'r' ? `半徑 ${r} 公分` : `直徑 ${2 * r} 公分`, `高 ${h} 公分`]};
    return pictured(fig, decimalItem('求這個圓柱的體積。圓周率用 3.14。', value, '立方公分', {
      solution: [`${by === 'd' ? `半徑是 ${2 * r} ÷ 2 ＝ ${r} 公分。` : ''}底面積 × 高：${r} × ${r} × 3.14 × ${h} ＝ ${value}，體積是 ${value} 立方公分。`],
      mistake: by === 'd' ? '把底面的直徑當成半徑來求底面積。' : '半徑只乘一次，或先把半徑乘以 2 再求底面積。', work: 'small'
    }));
  }),
  q('f-prism-a1', 'applied', ['S-6-4'], '利用圓柱底面周長和高度求側面面積', rng => {
    const diameter = rng.int(6, 12);
    const height = rng.int(8, 18);
    const value = dec(314 * diameter * height, 2);
    return only(decimalItem(`一個圓柱形罐子的底面直徑是 ${diameter} 公分，高是 ${height} 公分。用一張長方形標籤紙貼滿罐子的側面，剛好繞一圈而且不重疊。標籤紙的面積是多少平方公分？圓周率用 3.14。`, value, '平方公分', {
      solution: [
        `側面剪開攤平是長方形，長是底面周長，寬是罐子的高。`,
        `${diameter} × 3.14 ＝ ${dec(314 * diameter, 2)}，底面周長是 ${dec(314 * diameter, 2)} 公分。`,
        `${dec(314 * diameter, 2)} × ${height} ＝ ${value}，標籤紙面積是 ${value} 平方公分。`
      ],
      mistake: '把底面積乘以高，當成側面標籤紙的面積。', rubric: twoSteps, work: 'large'
    }));
  }),
  q('f-prism-d1', 'data', ['S-6-4'], '由底面積和高比較柱體容器的大小', rng => {
    const big = list => list.indexOf(Math.max(...list)), names = ['甲', '乙', '丙'], [a, h] = until(() => [names.map(() => rng.int(20, 90)), names.map(() => rng.int(6, 30))], ([a, h]) => { const v = a.map((x, i) => x * h[i]), s = [...v].sort((x, y) => y - x); return new Set(a).size === 3 && new Set(h).size === 3 && big(v) !== big(a) && big(v) !== big(h) && s[0] - s[1] >= 60 && s[0] <= 1500; }), v = a.map((x, i) => x * h[i]), i = big(v);
    return pictured({type: 'table', head: ['容器', '底面積（平方公分）', '高（公分）'], rows: names.map((n, k) => [n, a[k], h[k]])}, choiceItem('表中是三個柱體容器內部的尺寸。哪一個容器裝得最多？', names, [i], {explain: true, solution: [`體積是底面積 × 高：${names.map((n, k) => `${n} ${a[k]} × ${h[k]} ＝ ${v[k]}`).join('，')}（立方公分）。`, `${names[i]}的體積最大。`], mistake: '只比底面積或只比高。', work: 'small'}));
  }),
  q('f-prism-r1', 'reason', ['S-6-4'], '比較底面半徑和高度不同的兩個圓柱體積', rng => {
    const r = rng.int(2, 8);
    const h = rng.int(3, 8);
    const taller = rng.pick([2, 3, 5, 6]);
    const right = rng.pick([true, false]);
    const larger = taller < 4 ? '甲' : '乙';
    const stated = right ? larger : larger === '甲' ? '乙' : '甲';
    const fig = {
      type: 'table',
      head: ['圓柱', '底面半徑（公分）', '高（公分）'],
      rows: [['甲', 2 * r, h], ['乙', r, taller * h]]
    };
    return pictured(fig, claim(rng.pick(KIDS), `${stated}圓柱的體積比較大。`, right, [
      '體積是半徑 × 半徑 × 3.14 × 高。兩個都要乘以 3.14，所以先比「半徑 × 半徑 × 高」。',
      `甲：${2 * r} × ${2 * r} × ${h} ＝ ${4 * r * r * h}；乙：${r} × ${r} × ${taller * h} ＝ ${r * r * taller * h}，所以${larger}的體積比較大。`
    ], '比較體積時，只看半徑或只看高度。'));
  }),
  q('f-scale-b1', 'basic', ['S-6-1'], '由對應邊判斷放大的倍數', rng => {
    const k = rng.pick([2, 3]), [w, h] = until(() => [rng.int(2, 5), rng.int(2, 4)], ([w, h]) => w * k <= 12 && h * k <= 10 && w !== h), base = rng.pick([[[0, 0], [w, 0], [w, h], [0, h]], [[0, 0], [w, h], [0, h]], [[0, 0], [1, 0], [1, h - 1], [w, h - 1], [w, h], [0, h]], [[1, 0], [w, 0], [w, h], [0, h]]]);
    const put = (n, x) => base.map(([p, r]) => [x + p * n, 1 + r * n]);
    return pictured({type: 'gridfigure', cols: 4 + w + w * k, rows: 2 + h * k, shapes: [{name: '甲', points: put(1, 1), fill: true}, {name: '乙', points: put(k, w + 3)}]}, numberItem('乙圖是甲圖的放大圖。乙圖的邊長是甲圖對應邊長的幾倍？', k, '倍', {solution: [`甲圖下面的邊是 ${w} 格，乙圖對應的邊是 ${w * k} 格。`, `${w * k} ÷ ${w} ＝ ${k}。`], mistake: '用格數相減，或用面積來比。'}));
  }),
  q('f-scale-d1', 'data', ['S-6-1'], '從方格圖中找出真正的放大圖', rng => {
    // One wrong shape can be larger than the answer, so picking the largest shape does not work.
    const k = rng.pick([2, 3]), more = rng.int(0, 1) ? k + 1 : k - 1, tri = rng.int(0, 1) === 1, wide = rng.int(0, 1) === 1, [kw, kh] = wide ? [more, k] : [k, more];
    // The four shapes stand side by side, so the paper sets the limit: 33 squares.
    const [w, h] = until(() => [rng.int(2, 3), rng.int(2, 4)], ([w, h]) => w !== h && h * Math.max(k, more) <= 12 && w * (2 + k + kw) + 11 <= 33);
    const d = until(() => rng.int(1, 3), d => w + d <= 6 && [[k, k], [kw, kh]].every(([p, r]) => w + d !== w * p || h + d !== h * r)), sizes = [[w * k, h * k], [w * kw, h * kh], [w + d, h + d]], order = rng.sample([0, 1, 2], 3), names = ['乙', '丙', '丁'];
    let x = 1; const put = ([a, b]) => { const from = x; x += a + 2; return tri ? [[from, 1], [from + a, 1 + b], [from, 1 + b]] : [[from, 1], [from + a, 1], [from + a, 1 + b], [from, 1 + b]]; };
    const shapes = [{name: '甲', points: put([w, h]), fill: true}, ...order.map((i, n) => ({name: names[n], points: put(sizes[i])}))], at = order.indexOf(0), other = order.indexOf(2), third = names[order.indexOf(1)];
    return pictured({type: 'gridfigure', cols: x - 1, rows: Math.max(...sizes.map(s => s[1])) + 2, shapes}, choiceItem('哪一個圖形是甲圖的放大圖？', names, [at], {explain: true, solution: [`${names[at]}的底是 ${w * k} ÷ ${w} ＝ ${k} 倍，高是 ${h * k} ÷ ${h} ＝ ${k} 倍，倍數一樣。`, `${names[other]}的底和高都多 ${d} 格，但倍數不一樣。${third}的底是 ${kw} 倍，高是 ${kh} 倍，也不一樣。`], mistake: '以為每邊都加一樣的格數，就是放大圖。'}));
  }),
  q('f-scale-r1', 'reason', ['S-6-1'], '判斷放大後角度、邊長和面積的變化', rng => {
    const k = rng.int(2, 5);
    const angle = rng.pick([30, 45, 60, 90, 120]);
    const cases = [
      [`放大前的一個角是 ${angle} 度，放大後對應的角還是 ${angle} 度。`, true,
        ['放大只改變邊長，對應的角一樣大，所以說法正確。']],
      [`放大前的一個角是 ${angle} 度，放大後對應的角是 ${angle * k} 度。`, false,
        [`放大只改變邊長，對應的角還是 ${angle} 度，所以說法不正確。`]],
      [`放大後的邊長是原來的 ${k} 倍。`, true,
        [`放大成 ${k} 倍的意思，就是每一條邊都變成原來的 ${k} 倍，所以說法正確。`]],
      [`放大後的邊長是原來的 ${k * k} 倍。`, false,
        [`放大成 ${k} 倍的意思，就是每一條邊都變成原來的 ${k} 倍，所以說法不正確。`]],
      [`放大後的面積是原來的 ${k * k} 倍。`, true,
        [`把圖形想成很多小方格，每個小方格的長和寬都變成 ${k} 倍，面積就變成 ${k} × ${k} ＝ ${k * k} 倍，整個圖形也是，所以說法正確。`]],
      [`放大後的面積是原來的 ${k} 倍。`, false,
        [`把圖形想成很多小方格，每個小方格的長和寬都變成 ${k} 倍，面積就變成 ${k} × ${k} ＝ ${k * k} 倍，整個圖形也是，所以說法不正確。`]]
    ];
    const [text, right, solution] = rng.pick(cases);
    return only(claim(rng.pick(KIDS), `把一個圖形放大成 ${k} 倍的放大圖。${text}`, right, solution,
      '把邊長的倍數直接套用到角度或面積。'));
  }),
  q('f-map-b1', 'basic', ['S-6-2'], '由比例尺與圖上距離求實際距離', rng => {
    const scale = rng.pick([10000, 20000, 25000, 50000]);
    const length = rng.int(2, 9);
    const metres = length * scale / 100;
    return only(wordItem(`地圖的比例尺是 1：${scale}。圖上距離是 ${length} 公分。實際距離是多少公尺？`, metres, '公尺', {
      solution: [`${length} × ${scale} ＝ ${length * scale} 公分。`, `${length * scale} ÷ 100 ＝ ${metres} 公尺。`],
      mistake: '忘記把公分換成公尺。', rubric: twoSteps
    }));
  }),
  q('f-map-a1', 'applied', ['S-6-2'], '由實際距離與比例尺倒求圖上距離', rng => {
    const scale = rng.pick([10000, 20000, 25000, 50000]);
    const tenths = rng.int(11, 89);
    const metres = tenths * scale / 1000;
    const answer = dec(tenths, 1);
    return only({
      ...wordItem(`一張地圖的比例尺是 1：${scale}。兩地的實際距離是 ${dec(metres * 10, 1)} 公尺。圖上距離是多少公分？`, 1, '公分', {
        solution: [`先換成公分：${dec(metres * 10, 1)} × 100 ＝ ${metres * 100} 公分。`, `圖上 1 公分是實際 ${scale} 公分，${metres * 100} ÷ ${scale} ＝ ${answer} 公分。`],
        mistake: '把實際距離乘以比例尺的後項。'
      }),
      response: {type: 'decimal', unit: '公分', equation: true},
      answer: {kind: 'decimal', value: answer}
    });
  }),
  q('f-map-r1', 'reason', ['S-6-2'], '比較不同比例尺的地圖', rng => {
    const small = rng.pick([10000, 20000, 25000]);
    const large = small * rng.pick([2, 3, 4]);
    const distance = small / 100 * rng.int(2, 8);
    const right = rng.pick([true, false]);
    const named = right ? '甲' : '乙';
    return only(claim(rng.pick(KIDS),
      `甲地圖的比例尺是 1：${small}，乙地圖的比例尺是 1：${large}。同一段 ${distance} 公尺的路，${named}地圖上的距離比較長。`,
      right,
      [`甲圖每 ${small / 100} 公尺畫成 1 公分，乙圖每 ${large / 100} 公尺畫成 1 公分，${small / 100} ＜ ${large / 100}，所以甲圖上的距離較長。`],
      '以為比例尺後面的數字越大，圖上距離就越長。'));
  }),
  q('f-rel-b1', 'basic', ['R-6-2'], '看出兩個量是和、差、積或倍數固定', rng => {
    const kind = rng.int(0, 3), xs = until(() => rng.sample([2, 3, 4, 5, 6, 8, 9, 10, 12], 4), v => v.every(x => kind !== 2 || 120 % x === 0)).sort((a, b) => a - b), k = kind === 0 ? rng.int(3, 8) : kind === 1 ? rng.int(20, 40) : kind === 2 ? 120 : rng.int(6, 12);
    const [head, f, why] = [[['妹妹的年齡（歲）', '姐姐的年齡（歲）'], x => x + k, `姐姐都比妹妹大 ${k} 歲`], [['用掉的色紙（張）', '剩下的色紙（張）'], x => k - x, `兩個數合起來都是 ${k}`], [['每盒裝的個數', '盒數'], x => k / x, `兩個數相乘都是 ${k}`], [['盒數（每盒一樣多）', '鉛筆（枝）'], x => x * k, `鉛筆的枝數都是盒數的 ${k} 倍`]][kind];
    return pictured({type: 'table', head, rows: xs.map((x, i) => [x, i === 3 ? '？' : f(x)])}, numberItem('表中兩個量的關係一直不變。「？」是多少？', f(xs[3]), '', {solution: [`${why}。`, `${xs[3]} ${['＋', '', '', '×'][kind] ? `${['＋', '', '', '×'][kind]} ${k}` : ''} ＝ ${f(xs[3])}。`.replace(`${xs[3]}  ＝`, kind === 1 ? `${k} － ${xs[3]} ＝` : `${k} ÷ ${xs[3]} ＝`)], mistake: '只看其中一欄怎麼變，沒有比較左右兩個量。', work: 'small'}));
  }),
  q('f-rel-a1', 'applied', ['R-6-3'], '由圖形規律求第 n 個的數量', rng => {
    const n = rng.int(10, 30), [text, unit, first, step, why] = rng.pick([['用一樣長的火柴棒，把正方形一個接一個排成一列，相鄰的兩個正方形共用一根火柴棒。排 # 個正方形要用幾根火柴棒？', '根', 4, 3, '第 1 個正方形用 4 根，以後每多 1 個，共用 1 根，只要再加 3 根。'], ['用一樣長的火柴棒，把正三角形一個接一個排成一列，相鄰的兩個三角形共用一根火柴棒。排 # 個三角形要用幾根火柴棒？', '根', 3, 2, '第 1 個三角形用 3 根，以後每多 1 個，共用 1 根，只要再加 2 根。'], ['一張長方形桌子可以坐 6 人：兩條長邊各坐 2 人，兩條短邊各坐 1 人。把桌子的短邊相接，排成一長列，相接的短邊不坐人。# 張桌子一共可以坐幾人？', '人', 6, 4, '第 1 張桌子坐 6 人，以後每多 1 張，只多了兩條長邊的 4 人。'], ['在直線步道的一邊種樹，兩端都要種。每兩棵樹之間放 2 張椅子。種 # 棵樹時，樹和椅子一共有幾個？', '個', 1, 3, '先種 1 棵樹，以後每多種 1 棵，就多 1 棵樹和 2 張椅子，共 3 個。']]);
    return only(wordItem(text.replace('#', n), first + step * (n - 1), unit, {rubric: twoSteps, solution: [why, `後面還有 ${n} － 1 ＝ ${n - 1} 個，${first} ＋ ${step} × ${n - 1} ＝ ${first + step * (n - 1)}。`], mistake: `算成 ${first} × ${n}，沒有想到相接的部分。`.replace(`算成 1 × ${n}，沒有想到相接的部分`, `算成 ${step} × ${n}，沒有注意間隔比樹少 1 個`)}));
  }),
  q('f-rel-r1', 'reason', ['R-6-3', 'R-6-4'], '由表格選出表示兩量關係的算式', rng => {
    const [a, b, text, one] = until(() => rng.pick([[rng.int(6, 12) * 10, rng.int(2, 5) * 10, '便當店外送的份數 x 和總價 y（元）', '每份的價錢乘以份數，再加上一次外送費'], [rng.int(3, 8) * 10, rng.int(10, 20) * 10, '會員進游泳池的次數 x 和全部的費用 y（元）', '每次的費用乘以次數，再加上一次會員費'], [rng.int(2, 5) * 10, rng.int(8, 20) * 10, '盒子裡的蠟燭枝數 x 和總重量 y（公克）', '每枝的重量乘以枝數，再加上盒子的重量']]), ([a, b]) => a !== b);
    return pictured({type: 'table', head: ['x', 'y'], rows: [1, 2, 3].map(x => [x, a * x + b])}, pickOne(rng, `表中是${text}。哪一個算式能表示 x 和 y 的關係？`, `y ＝ ${a} × x ＋ ${b}`, [`y ＝ ${a + b} × x`, `y ＝ ${b} × x ＋ ${a}`, `y ＝ ${a} × x`], {explain: true, solution: [`x 每多 1，y 就多 ${a}，所以有 ${a} × x；x 是 1 時 y 是 ${a + b}，要再加 ${b}。`, `代入 x ＝ 3：${a} × 3 ＋ ${b} ＝ ${a * 3 + b}，和表相同。`], mistake: '只用 x ＝ 1 的那一列檢查。', accepts: `說出「${one}」的意思，或把每一列代進去檢查，都可以。`}));
  }),
  q('f-prop-r1', 'reason', ['N-6-9'], '用比值判斷兩個量是否成正比', rng => {
    const xs = rng.sample([1, 2, 3, 4, 5, 6, 8, 10], 4).sort((a, b) => a - b), right = rng.int(0, 1) === 1, k = rng.int(6, 15), [head, f] = rng.pick(right ? [[['鉛筆（枝）', '總價（元）'], x => x * k], [['放水時間（分鐘）', '放出的水（公升）'], x => x * k], [['影印張數', '費用（元）'], x => x * 2], [['果汁（瓶）', '總價（元）'], x => x * (k + 20)]]
      : [[['便當（個）', '外送的總價（元）'], x => x * k * 10 + 30], [['弟弟的年齡（歲）', '哥哥的年齡（歲）'], x => x + k % 5 + 3], [['停車時間（小時）', '停車費（元）'], x => x * 20 + 10], [['已經看完的頁數', '還沒看的頁數'], x => 60 + k - x]]), v = xs.map(f), what = head.map(h => h.replace(/（.*/, ''));
    return pictured({type: 'table', head, rows: xs.map((x, i) => [x, v[i]])}, {...claim(rng.pick(KIDS), `表中的${what[0]}和${what[1]}成正比。`, right, [right ? `每一列的 ${what[1]} ÷ ${what[0]} 都是 ${v[0] / xs[0]}，比值一樣。`.replace('列的 ', '列的') : `第一列的比值是 ${share(v[0], xs[0])}，第二列的比值是 ${share(v[1], xs[1])}，比值不一樣。`], v[1] < v[0] ? '看到兩個量合起來一樣多，就說成正比，沒有比較比值。' : '看到兩個量一起變多就說成正比，沒有比較比值。'), accepts: '說明「一個量變成幾倍，另一個量也變成幾倍」是否成立，也可以。'});
  }),
  q('f-chance-b1', 'basic', ['D-6-2'], '由個數判斷抽到的可能性', rng => {
    const n = rng.sample([1, 2, 3, 4, 5, 6, 7, 8, 9], 3), names = rng.sample(['紅球', '藍球', '黃球', '綠球', '白球'], 4), ask = rng.int(0, 2), i = ask === 2 ? 3 : n.indexOf(ask ? Math.min(...n) : Math.max(...n)), options = ask === 2 ? names : names.slice(0, 3), order = rng.sample(options, options.length);
    return only(choiceItem(`袋子裡只有${[0, 1, 2].map(k => `${names[k]} ${n[k]} 顆`).join('、')}，球的大小和重量都一樣。不看袋子，隨意拿出一顆球，${['最可能拿到哪一種球', '最不容易拿到哪一種球', '不可能拿到哪一種球'][ask]}？`, order, [order.indexOf(names[i])], {solution: [ask === 2 ? `袋子裡沒有${names[3]}，所以不可能拿到。` : `三種球的顆數是 ${n.join('、')}，${names[i]}有 ${n[i]} 顆，${ask ? '最少' : '最多'}。`], mistake: ask === 2 ? '選了個數最少的球，但是袋子裡有那種球，還是可能拿到。' : '以為每種顏色拿到的可能性都一樣。'}));
  }),
  q('f-chance-r1', 'reason', ['D-6-2'], '比較總數不同的兩袋中抽到紅球的可能性', rng => {
    const [a, m, b, n] = until(() => [rng.int(2, 9), rng.int(2, 15), rng.int(2, 9), rng.int(2, 15)], ([a, m, b, n]) => a !== b && a * n !== b * m && (a > b) !== (a * n > b * m) && (a + m) <= 20 && (b + n) <= 20 && lcm(a + m, b + n) <= 60), L = lcm(a + m, b + n), more = a * n > b * m, right = rng.int(0, 1) === 1, name = right === more ? '甲' : '乙';
    return pictured({type: 'table', head: ['袋子', '紅球（顆）', '白球（顆）'], rows: [['甲', a, m], ['乙', b, n]]}, claim(rng.pick(KIDS), `袋子裡只有表中的球，大小和重量都一樣。不看袋子，從一個袋子隨意拿出一顆球，想拿到紅球，選${name}袋比較有利。`, right,
      [`甲袋的紅球占 ${F(a, a + m)}，乙袋的紅球占 ${F(b, b + n)}。`, `通分後是 ${F(a * L / (a + m), L)} 和 ${F(b * L / (b + n), L)}，${more ? '甲' : '乙'}袋比較大。`], '只比紅球的顆數，沒有看紅球占全部的幾分之幾。'));
  }),
  q('f-solve-a1', 'applied', ['N-6-9'], '假設全部都是同一種來解題', rng => {
    const [n, m] = [rng.int(5, 20), rng.int(4, 18)], all = n + m, [text, x, y, ux, lx, ly] = rng.pick([['籠子裡的雞和兔子一共有 # 隻，合起來有 @ 隻腳。雞和兔子各有幾隻？', 2, 4, '隻', '雞', '兔子'], ['腳踏車和三輪車一共有 # 輛，合起來有 @ 個輪子。腳踏車和三輪車各有幾輛？', 2, 3, '輛', '腳踏車', '三輪車'], ['50 元和 10 元的硬幣一共有 # 個，合起來是 @ 元。10 元和 50 元的硬幣各有幾個？', 10, 50, '個', ' 10 元硬幣', ' 50 元硬幣'], ['全票每張 80 元，半票每張 40 元。老師買了 # 張票，一共付 @ 元。半票和全票各買了幾張？', 40, 80, '張', '半票', '全票']]), total = n * x + m * y;
    return only(numbersItem(text.replace('#', all).replace('@', total), [{label: lx.trim(), unit: ux, value: n}, {label: ly.trim(), unit: ux, value: m}], {equation: true, rubric: twoSteps,
      solution: [`假設全部都是${lx}：${x} × ${all} ＝ ${x * all}，比實際少 ${total} － ${x * all} ＝ ${total - x * all}。`, `每換成 1 ${ux}${ly}多 ${y - x}，${total - x * all} ÷ ${y - x} ＝ ${m}，所以${ly}有 ${m} ${ux}，${lx}有 ${all} － ${m} ＝ ${n} ${ux}。`], mistake: `除以 ${y}，沒有想到每換一${ux === '隻' ? '隻' : '個'}只多 ${y - x}。`, accepts: '列表、畫圖或列式都可以；兩格都要對。', work: 'large'}));
  }),
];
