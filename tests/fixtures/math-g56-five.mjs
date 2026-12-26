// 五年級離線候選（Issue #152 R4-S02）：不在正式題庫、不會發布，未經教師審閱。說明見 docs/math-300/G56-CANDIDATES.md。
import {q, only, pictured, numberItem, wordItem, numbersItem, choiceItem, compareItem, decimalItem, fracItem, dec, F, KIDS, steps, twoSteps, until, sum, gcd, lcm, claim, EQUAL, pickOne, lowest, ends} from './math-g56-kit.mjs';

export const TEMPLATES = [
  q('e-place-b1', 'basic', ['N-5-1'], '理解多位小數的位值與進位', rng => {
    const ones = rng.int(1, 8);
    const over = rng.int(0, 2), tenths = over === 0 ? rng.int(11, 18) : rng.int(0, 8), hundredths = over === 1 ? rng.int(11, 29) : rng.int(0, 9), thousandths = over === 2 ? rng.int(11, 29) : rng.int(1, 9);
    const scaled = ones * 1000 + tenths * 100 + hundredths * 10 + thousandths;
    const result = dec(scaled, 3);

    return only(decimalItem(
      `有 ${ones} 個 1、${tenths} 個 0.1、${hundredths} 個 0.01 和 ${thousandths} 個 0.001。這個數是多少？`,
      result,
      '',
      {
        solution: [`10 個 0.1 是 1，10 個 0.01 是 0.1，10 個 0.001 是 0.01。`, `${ones} ＋ ${dec(tenths * 100, 3)} ＋ ${dec(hundredths * 10, 3)} ＋ ${dec(thousandths, 3)} ＝ ${result}。`],
        mistake: '把各位的個數直接依序排列，忘記個數超過 9 時要進位。',
        work: 'small'
      }
    ));
  }),
  q('e-place-a1', 'applied', ['N-5-1'], '在實際的量中乘以或除以 100、1000', rng => {
    const [many, one, unit, n, low, high, places] = rng.pick([
      ['一疊 100 張的影印紙，厚 # 毫米。平均每張紙厚多少毫米？', null, '毫米', 100, 9, 12, 2], ['100 個一樣的迴紋針共重 # 公克。每個迴紋針重多少公克？', null, '公克', 100, 38, 55, 2], ['1000 粒白米共重 # 公克。平均每粒白米重多少公克？', null, '公克', 1000, 18, 26, 3],
      [null, '一張卡片厚 # 毫米。1000 張一樣的卡片疊起來，厚多少毫米？', '毫米', 1000, 21, 38, 2], [null, '一枝鉛筆重 # 公克。100 枝一樣的鉛筆共重多少公克？', '公克', 100, 41, 68, 1], [null, '一顆綠豆重 # 公克。1000 顆一樣重的綠豆共重多少公克？', '公克', 1000, 51, 68, 3]]);
    const v = until(() => rng.int(low, high), v => v % 10 !== 0), given = many ? v : dec(v, places), result = many ? dec(v, places) : String(v * n / 10 ** places);
    return only(decimalItem((many ?? one).replace('#', given), result, unit, {
      solution: [`${given} ${many ? '÷' : '×'} ${n} ＝ ${result}。`, `小數點的位置不動。${many ? '除以' : '乘以'} 10，每個數字代表的數都變成原來的 ${many ? F(1, 10) : '10 倍'}，要改寫到${many ? '右' : '左'}邊 1 位；${many ? '除以' : '乘以'} ${n} 就改寫到${many ? '右' : '左'}邊 ${String(n).length - 1} 位。`], mistake: `小數點移動的位數和 ${n} 的 0 的個數不一樣。`, equation: true, rubric: steps, work: 'large'}));
  }),
  q('e-place-r1', 'reason', ['N-5-1'], '比較同一個數字在不同位置代表的數', rng => {
    const v = rng.int(2, 9), [p, r] = until(() => [rng.int(0, 2), rng.int(1, 3)], ([p, r]) => p < r), names = ['個位', '十分位', '百分位', '千分位'];
    const digits = [0, 1, 2, 3].map(i => i === p || i === r ? v : until(() => rng.int(1, 9), d => d !== v)), value = i => dec(v, i), gap = r - p, right = rng.int(0, 1) === 1, says = right ? gap : gap === 3 ? 2 : gap === 1 ? 2 : rng.pick([1, 3]);
    return only(claim(rng.pick(KIDS), `在 ${digits[0]}.${digits.slice(1).join('')} 裡，${names[p]}的 ${v} 代表的數，是${names[r]}的 ${v} 代表的數的 ${10 ** says} 倍。`, right,
      [`${names[p]}的 ${v} 代表 ${value(p)}，${names[r]}的 ${v} 代表 ${value(r)}。`, `${value(r)} × ${10 ** gap} ＝ ${value(p)}，是 ${10 ** gap} 倍。`], '以為不管隔幾位都是 10 倍，或把隔幾位數錯。'));
  }),
  q('e-factor-b1', 'basic', ['N-5-3'], '列出因數並找出最大公因數', rng => {
    const kind = rng.int(0, 3), [a, b] = until(() => [rng.int(12, 60), rng.int(12, 60)], ([a, b]) => a !== b && gcd(a, b) >= (kind === 1 ? 2 : 3) && (gcd(a, b) === Math.min(a, b)) === (kind === 1));
    const factors = n => {
      const result = [];
      for (let i = 1; i <= n; i++) {
        if (n % i === 0) result.push(i);
      }
      return result;
    };
    const fa = factors(a);
    const fb = factors(b);
    const common = fa.filter(n => b % n === 0);
    const answer = gcd(a, b);

    return only(numberItem(
      `${a} 和 ${b} 的最大公因數是多少？`,
      answer,
      '',
      {
        solution: [
          `${a} 的因數：${fa.join('、')}；${b} 的因數：${fb.join('、')}。`,
          `公因數有 ${common.join('、')}，最大的是 ${answer}。`
        ],
        mistake: '把公倍數當成公因數，或只找其中一個數的因數。',
        accepts: '列出因數、用短除法或其他作法都可以。',
        work: 'large'
      }
    ));
  }),
  q('e-factor-a1', 'applied', ['N-5-3'], '在均分情境中求最大公因數', rng => {
    const [a, b] = until(
      () => [rng.int(12, 48), rng.int(12, 48)],
      ([x, y]) => x !== y && gcd(x, y) >= 2
    );
    const answer = gcd(a, b);

    return only(wordItem(
      `有 ${a} 枝鉛筆和 ${b} 塊橡皮擦，要分成若干份。每份的鉛筆數相同，橡皮擦數也相同，而且都剛好分完。最多可以分成幾份？`,
      answer,
      '份',
      {
        solution: [
          `份數要能整除 ${a}，也要能整除 ${b}，所以是公因數：${Array.from({length: answer}, (_, i) => i + 1).filter(i => answer % i === 0).join('、')}。最大的是 ${answer}。`,
          `${a} ÷ ${answer} ＝ ${a / answer}，${b} ÷ ${answer} ＝ ${b / answer}，每份有 ${a / answer} 枝鉛筆和 ${b / answer} 塊橡皮擦，最多分成 ${answer} 份。`
        ],
        mistake: '把兩種物品的數量相加後，當作最多可以分的份數。',
        work: 'large'
      }
    ));
  }),
  q('e-factor-a2', 'applied', ['N-5-3'], '用最小公倍數求下一次同時發生', rng => {
    const list = [6, 8, 10, 12, 15, 18, 20], [a, b] = until(() => rng.sample(list, 2), ([a, b]) => lcm(a, b) <= 90 && lcm(a, b) > Math.max(a, b)), m = lcm(a, b), [s, t] = rng.sample(['紅線', '藍線', '綠線', '橘線'], 2);
    return only(wordItem(`${s}公車每 ${a} 分鐘開出一班，${t}公車每 ${b} 分鐘開出一班。兩種公車剛剛同時開出。最少再過幾分鐘，兩種公車會再同時開出？`, m, '分鐘', {
      solution: [`${a} 的倍數：${Array.from({length: m / a}, (_, k) => a * (k + 1)).join('、')}；${b} 的倍數：${Array.from({length: m / b}, (_, k) => b * (k + 1)).join('、')}。`, `第一個一樣的倍數是 ${m}，也就是最小公倍數，所以再過 ${m} 分鐘。`], mistake: `把兩個時間相乘，算成 ${a * b} 分鐘。`}));
  }),
  q('e-factor-r1', 'reason', ['N-5-3'], '用公因數判斷磁磚能不能剛好鋪滿', rng => {
    const s = rng.pick([6, 8, 9, 12, 15]), m = rng.int(6, 12), n = rng.int(3, 5), right = rng.int(0, 1) === 1, d = right ? 0 : until(() => rng.int(1, s - 1), d => s * m % d === 0 || d === 1), long = s * m, wide = s * n + d;
    return only(claim(rng.pick(KIDS), `用邊長 ${s} 公分的正方形磁磚，不切割，可以剛好鋪滿長 ${long} 公分、寬 ${wide} 公分的長方形牆面。`, right,
      [`${long} ÷ ${s} ＝ ${m}，長可以剛好排滿。`, right ? `${wide} ÷ ${s} ＝ ${n}，寬也可以剛好排滿，所以可以。` : `${wide} ÷ ${s} ＝ ${n} 餘 ${d}，寬不能剛好排滿，所以不可以。`], '只檢查長，或只檢查面積能不能整除，沒有檢查長和寬都要整除。'));
  }),
  q('e-steps-b1', 'basic', ['R-5-1'], '依四則運算順序完成三步驟計算', rng => {
    const a = rng.int(12, 48), b = rng.int(6, 29), c = rng.int(3, 9), d = rng.int(11, 59), k = rng.int(3, 9), m = rng.int(12, 36);
    const [text, value, ...solution] = rng.pick([
      [`（${a} ＋ ${b}）× ${c} － ${d}`, (a + b) * c - d, `先算括號：${a} ＋ ${b} ＝ ${a + b}，再算 ${a + b} × ${c} ＝ ${(a + b) * c}。`, `${(a + b) * c} － ${d} ＝ ${(a + b) * c - d}。`],
      [`${m * c + d} － ${m * k} ÷ ${k} × ${c}`, d, `乘除由左到右先算：${m * k} ÷ ${k} ＝ ${m}，${m} × ${c} ＝ ${m * c}。`, `${m * c + d} － ${m * c} ＝ ${d}。`],
      [`${m * k} ÷（${k * 3} － ${k * 2}）＋ ${a}`, m + a, `先算括號：${k * 3} － ${k * 2} ＝ ${k}，再算 ${m * k} ÷ ${k} ＝ ${m}。`, `${m} ＋ ${a} ＝ ${m + a}。`],
      [`${a} × ${c} ＋ ${m * k} ÷ ${k}`, a * c + m, `先算乘和除：${a} × ${c} ＝ ${a * c}，${m * k} ÷ ${k} ＝ ${m}。`, `${a * c} ＋ ${m} ＝ ${a * c + m}。`]]);
    return only(numberItem(`${text} ＝？`, value, '', {solution, mistake: '從左邊一路算到右邊，沒有先算括號或乘除。', work: 'large'}));
  }),
  q('e-steps-a1', 'applied', ['N-5-2'], '三步驟的購物問題', rng => {
    const [[x, xu, xl, xh], [y, yu, yl, yh]] = rng.pick([[['鉛筆', '枝', 8, 15], ['筆記本', '本', 25, 45]], [['麵包', '個', 25, 40], ['牛奶', '瓶', 30, 45]], [['飯糰', '個', 30, 45], ['果汁', '瓶', 25, 40]]]), a = rng.int(xl, xh), b = rng.int(yl, yh), m = rng.int(2, 6), n = rng.int(2, 5);
    const total = a * m + b * n, pay = (Math.floor(total / 100) + 1) * 100;
    return only(wordItem(`一${xu}${x} ${a} 元，一${yu}${y} ${b} 元。${rng.pick(KIDS)}買了 ${m} ${xu}${x}和 ${n} ${yu}${y}，付 ${pay} 元，應該找回多少元？`, pay - total, '元', {
      solution: [`${x}：${a} × ${m} ＝ ${a * m}；${y}：${b} × ${n} ＝ ${b * n}。`, `${pay} －（${a * m} ＋ ${b * n}）＝ ${pay - total}。`], mistake: '只減掉其中一種東西的錢。'}));
  }),
  q('e-steps-a2', 'applied', ['N-5-2'], '讀取表格並倒推達到指定平均所需的數量', rng => {
    const target = rng.int(6, 12);
    const a = target - rng.int(1, 3);
    const b = target + rng.int(1, 3);
    const c = target - rng.int(1, 3);
    const total = target * 4;
    const known = a + b + c;
    const answer = total - known;
    const figure = {
      type: 'table',
      head: ['次數', '閱讀頁數'],
      rows: [['第 1 次', a], ['第 2 次', b], ['第 3 次', c]]
    };
    return pictured(figure, wordItem(
      `下表記錄${rng.pick(KIDS)}前 3 次閱讀的頁數。要讓 4 次平均每次閱讀 ${target} 頁，第 4 次要閱讀多少頁？`,
      answer, '頁', {
        solution: [
          `4 次平均 ${target} 頁，總共要 ${target} × 4 ＝ ${total} 頁。前 3 次已經讀了 ${a} ＋ ${b} ＋ ${c} ＝ ${known} 頁。`,
          `第 4 次要讀 ${total} － ${known} ＝ ${answer} 頁。`
        ],
        mistake: '把前 3 次的頁數總和除以 4，當成第 4 次的頁數。',
        rubric: twoSteps
      }
    ));
  }),
  q('e-steps-r1', 'reason', ['R-5-1'], '根據情境選擇正確的三步驟併式', rng => {
    const a = rng.int(2, 4);
    const b = rng.int(5, 7);
    const c = rng.int(4, 8);
    const d = rng.int(1, 3);
    const group = a + b;
    const total = group * c;
    const answer = total - d;
    const prompt = `有 ${c} 個一樣的袋子。每個袋子裡有 ${a} 枝紅色鉛筆和 ${b} 枝藍色鉛筆。取出 ${d} 枝鉛筆後，剩下多少枝？哪一個併式正確？`;
    return only(pickOne(rng, prompt,
      `（${a} ＋ ${b}）× ${c} － ${d}`,
      [
        `${a} ＋ ${b} × ${c} － ${d}`,
        `（${a} ＋ ${b}）×（${c} － ${d}）`,
        `（${a} ＋ ${b}）× ${c}`
      ], {
        explain: true,
        solution: [
          `${a} ＋ ${b} ＝ ${group}，${group} × ${c} ＝ ${total}。`,
          `${total} － ${d} ＝ ${answer}。`
        ],
        mistake: '把兩種鉛筆的數量相加時漏掉括號。',
        work: 'small'
      }
    ));
  }),
  q('e-laws-b1', 'basic', ['R-5-2'], '利用運算規律簡便計算', rng => {
    const a = rng.int(21, 79), c = rng.int(12, 35), n = rng.int(12, 48), odd = rng.pick([13, 17, 19, 23, 27, 29, 31, 33, 37]);
    const [text, value, mistake, ...solution] = rng.pick([
      [`${a} × ${c} ＋ ${100 - a} × ${c}`, 100 * c, `把 ${c} 加了兩次，算成 100 × ${2 * c}。`, `兩個部分都乘以 ${c}，所以是（${a} ＋ ${100 - a}）× ${c} ＝ 100 × ${c} ＝ ${100 * c}。`], [`25 × ${odd} × 4`, odd * 100, `把 25 × 4 算成 1000，或漏乘 ${odd}。`, `先算 25 × 4 ＝ 100，再算 100 × ${odd} ＝ ${odd * 100}。`],
      [`99 × ${n}`, 99 * n, `算完 100 × ${n} 以後，忘記減掉多算的 ${n}。`, `99 ＝ 100 － 1，所以是 100 × ${n} － ${n} ＝ ${100 * n} － ${n} ＝ ${99 * n}。`], [`102 × ${n}`, 102 * n, `只多加 2，沒有加 2 × ${n}。`, `102 ＝ 100 ＋ 2，所以是 100 × ${n} ＋ 2 × ${n} ＝ ${100 * n} ＋ ${2 * n} ＝ ${102 * n}。`],
      [`${n * 100} ÷ 25 ÷ 4`, n, `先算 25 ÷ 4，或改成除以 25 ＋ 4。`, `連續除以 25 和 4，就是除以 25 × 4 ＝ 100，${n * 100} ÷ 100 ＝ ${n}。`]]);
    return only(numberItem(`用簡便的方法計算，並寫出你的作法：${text} ＝？`, value, '', {solution, mistake, rubric: [{points: 5, desc: '寫出簡便的作法'}, {points: 5, desc: '答案正確'}], accepts: '簡便的作法不限一種。只有直接計算而答案正確，得答案的分數。', work: 'large'}));
  }),
  q('e-laws-r1', 'reason', ['R-5-2'], '判斷兩個算式的結果是否一樣', rng => {
    const [b, c] = until(() => [rng.int(3, 9), rng.int(3, 9)], ([b, c]) => b !== c), k = rng.int(3, 9), a = b * c * k, big = rng.int(20, 60) * 10, x = rng.int(12, 48), y = rng.int(12, 48);
    const [left, other, right, why] = rng.pick([
      [`${a} ÷ ${b} ÷ ${c}`, `${a} ÷（${b} × ${c}）`, true, `連續除以 ${b} 和 ${c}，就是除以 ${b * c}，結果都是 ${k}。`], [`${a} ÷ ${b} ÷ ${c}`, `${a} ÷（${b} ＋ ${c}）`, false, `連續除以 ${b} 和 ${c}，是除以 ${b} × ${c} ＝ ${b * c}，不是除以 ${b + c}。`],
      [`${big} － ${x} － ${y}`, `${big} －（${x} ＋ ${y}）`, true, `先減 ${x} 再減 ${y}，一共減去 ${x + y}，結果都是 ${big - x - y}。`], [`${big} － ${x} － ${y}`, `${big} －（${x} － ${y}）`, false, `先減 ${x} 再減 ${y}，一共減去 ${x} ＋ ${y} ＝ ${x + y}，不是減去兩數的差。`],
      [`${k} ×（${x} ＋ ${y}）`, `${k} × ${x} ＋ ${k} × ${y}`, true, `括號裡的兩個數都要乘以 ${k}，結果都是 ${k * (x + y)}。`], [`${k} ×（${x} ＋ ${y}）`, `${k} × ${x} ＋ ${y}`, false, `括號裡的 ${y} 也要乘以 ${k}，少乘了一次。`]]);
    return only(claim(rng.pick(KIDS), `${left} 和 ${other} 的結果一樣。`.replace('） 的', '）的').replace('） 和', '）和'), right, [why], '只看數字一樣就認為結果一樣，沒有想每個數要怎麼算。'));
  }),
  q('e-formula-b1', 'basic', ['R-5-3'], '將底和高代入三角形面積公式', rng => {
    const a = rng.int(3, 12) * 2;
    const h = rng.int(3, 12);
    const answer = a * h / 2;
    return only(numberItem(
      `三角形的底用 a 表示，高用 h 表示。面積公式是 a × h ÷ 2。底是 ${a} 公分，高是 ${h} 公分。面積是多少平方公分？`,
      answer, '平方公分', {
        solution: [
          `${a} × ${h} ＝ ${a * h}。`,
          `${a * h} ÷ 2 ＝ ${answer}。`
        ],
        mistake: '把底乘以高後，忘記除以 2。',
        work: 'small'
      }
    ));
  }),
  q('e-formula-r1', 'reason', ['R-5-3'], '用符號公式說明邊長改變後的倍數', rng => {
    const k = rng.pick([3, 5, 6]), RECT = '長方形的長是 a 公分、寬是 b 公分', SQUARE = '正方形的邊長是 a 公分', both = `長和寬都變成原來的 ${k} 倍`, side = `邊長變成原來的 ${k} 倍`;
    // Each wrong answer belongs to one mistake: [times, how it comes about].
    const area = [[k, `只算到一邊變成 ${k} 倍`], [k * 2, `把兩邊的 ${k} 倍加起來，成為 ${k * 2} 倍`]];
    const [figure, change, ask, n, why, slips] = rng.pick([
      [RECT, `長變成原來的 ${k} 倍，寬不變`, '面積', k, `新的面積是 a × ${k} × b ＝ a × b × ${k}`, [[k * k, `以為寬也變成 ${k} 倍`], [k * 2, `以為長方形有 2 條長，就再乘以 2`]]],
      [RECT, both, '面積', k * k, `新的面積是 a × ${k} × b × ${k} ＝ a × b × ${k * k}`, area], [RECT, both, '面積', k * k, `新的面積是 a × ${k} × b × ${k} ＝ a × b × ${k * k}`, area],
      [RECT, both, '周長', k, `新的周長是（a × ${k} ＋ b × ${k}）× 2 ＝（a ＋ b）× 2 × ${k}`, [[k * k, '求成面積的倍數'], [k * 2, `把長和寬的 ${k} 倍加起來，成為 ${k * 2} 倍`]]],
      [SQUARE, side, '面積', k * k, `新的面積是 a × ${k} × a × ${k} ＝ a × a × ${k * k}`, area],
      [SQUARE, side, '周長', k, `新的周長是 a × ${k} × 4 ＝ a × 4 × ${k}`, [[k * k, '求成面積的倍數'], [k * 4, `以為有 4 條邊，就再乘以 4`]]]]);
    return only(pickOne(rng, `${figure}。${change}，${ask}會變成原來的幾倍？`, `${n} 倍`, slips.map(x => `${x[0]} 倍`), {explain: true, solution: [`${why}，是原來的 ${n} 倍。`], mistake: `${slips.map(x => x[1]).join('；或')}。`, accepts: '可以用符號說明；代數字的話，要說出換成別的數字也一樣。'}));
  }),
  q('e-fracmul-b1', 'basic', ['N-5-5'], '分數乘以分數', rng => {
    const [a, b, c, d, w] = until(() => [rng.int(1, 8), rng.int(2, 9), rng.int(1, 8), rng.int(2, 9), rng.int(0, 2)], ([a, b, c, d]) => a < b && c < d && gcd(a, b) === 1 && gcd(c, d) === 1 && b * d <= 60), n = (w * b + a) * c;
    return only(lowest(`${F(a, b, w)} × ${F(c, d)} ＝？`, n, b * d, '', {solution: [`${w ? `${F(a, b, w)} ＝ ${F(w * b + a, b)}，` : ''}分子乘分子、分母乘分母：${ends(n, b * d)}。`], mistake: w ? '只把整數部分或只把分數部分相乘。' : '先通分，再只把分子相乘。', work: 'small'}));
  }),
  q('e-fracmul-a1', 'applied', ['N-5-5'], '求部分的部分占全部的幾分之幾', rng => {
    const [a, b, c, d] = until(() => [rng.int(1, 5), rng.int(2, 6), rng.int(1, 5), rng.int(2, 6)], ([a, b, c, d]) => a < b && c < d && gcd(a, b) === 1 && gcd(c, d) === 1), [x, y] = [F(a, b), F(c, d)];
    const text = rng.pick([`菜園的 ${x} 種菜，種菜的部分有 ${y} 種番茄。種番茄的部分占整個菜園的幾分之幾？`, `圖書角的書有 ${x} 是故事書，故事書裡有 ${y} 是新書。新的故事書占圖書角全部的書的幾分之幾？`, `一面牆的 ${x} 漆了油漆，漆油漆的部分有 ${y} 是藍色。藍色的部分占整面牆的幾分之幾？`]);
    return only(lowest(text, a * c, b * d, '', {equation: true, rubric: steps, solution: [`${x} 的 ${y} 是 ${x} × ${y} ＝ ${ends(a * c, b * d)}。`], mistake: `直接回答 ${y}，沒有想到那是「部分」的 ${y}。`, work: 'large'}));
  }),
  q('e-fracmul-r1', 'reason', ['N-5-5'], '判斷乘以分數後與原數的大小關係', rng => {
    const baseDen = rng.int(2, 12);
    const baseNum = until(() => rng.int(1, baseDen - 1), n => gcd(n, baseDen) === 1);
    const d = rng.int(2, 12);
    const relation = rng.pick(['small', 'equal', 'large']);
    const n = relation === 'small' ? rng.int(1, d - 1)
      : relation === 'equal' ? d : rng.int(d + 1, d * 2);
    const base = F(baseNum, baseDen);
    const factor = F(n, d);
    const sign = relation === 'small' ? '<' : relation === 'equal' ? '=' : '>';

    return only(compareItem(`${base} × ${factor}`, base, {
      prompt: '不用算出積，在○裡填入＞、＜或＝，並寫出你是怎麼判斷的。', rubric: [{points: 5, desc: '符號正確'}, {points: 5, desc: '理由正確，例如說明乘數和 1 誰大，或畫圖'}],
      value: sign,
      solution: [
        `乘數 ${factor} ${{'<': '小於', '=': '等於', '>': '大於'}[sign]} 1，所以積${{'<': '小於', '=': '等於', '>': '大於'}[sign]} ${base}。`
      ],
      mistake: '以為乘法的結果一定比原數大。',
      work: 'small'
    }));
  }),
  q('e-fracdiv-a1', 'applied', ['N-5-6'], '整數平分後每份是多少', rng => {
    const [thing, unit, low, high, piece, m] = rng.pick([['果汁', '公升', 2, 5, '瓶', '每瓶裝幾公升'], ['緞帶', '公尺', 2, 9, '段', '每段長幾公尺'], ['黏土', '公斤', 1, 5, '份', '每份重幾公斤']]), [n, k] = until(() => [rng.int(low, high), rng.int(3, 12)], ([n, k]) => n % k !== 0);
    return only(lowest(`把 ${n} ${unit}的${thing}平分成 ${k} ${piece}，${m}？用分數表示。`, n, k, unit, {equation: true, rubric: steps, solution: [`${n} ÷ ${k} ＝ ${ends(n, k)}。`], mistake: `寫成 ${F(1, k)}，那是每份占全部的幾分之幾。`, work: 'small'}));
  }),
  q('e-fracdiv-r1', 'reason', ['N-5-6'], '分辨每份的長度與每份占全部的分數', rng => {
    const length = rng.int(2, 8);
    const parts = until(() => rng.int(length + 1, 13), n => gcd(n, length) === 1);
    const askLength = rng.pick([true, false]);
    const right = askLength ? F(length, parts) : F(1, parts);
    const wrong = askLength
      ? [F(1, parts), F(parts, length), F(1, length)]
      : [F(length, parts), F(parts, length), F(1, length)];

    return only(pickOne(
      rng,
      `把 ${length} 公尺長的繩子平分成 ${parts} 段。${askLength ? '每段長多少公尺？' : '每段占全長的幾分之幾？'}`,
      right, wrong, {
        explain: true,
        solution: askLength
          ? [`${length} ÷ ${parts} ＝ ${F(length, parts)}，每段長 ${F(length, parts)} 公尺。`]
          : [`1 ÷ ${parts} ＝ ${F(1, parts)}，每段占全長的 ${F(1, parts)}。`],
        mistake: askLength
          ? '把每段占全長的分數當成每段的長度。'
          : '把每段的長度當成每段占全長的分數。',
        work: 'small'
      }
    ));
  }),
  q('e-fracdiv-a2', 'applied', ['N-5-7'], '分數除以整數', rng => {
    const [thing, unit, piece, m] = rng.pick([['果汁', '公升', '杯', '每杯有幾公升'], ['緞帶', '公尺', '段', '每段長幾公尺'], ['麵團', '公斤', '份', '每份重幾公斤']]), [a, b, k] = until(() => [rng.int(1, 8), rng.int(2, 9), rng.int(2, 6)], ([a, b, k]) => a < b && gcd(a, b) === 1);
    return only(lowest(`把 ${F(a, b)} ${unit}的${thing}平分成 ${k} ${piece}，${m}？`, a, b * k, unit, {equation: true, rubric: steps, solution: [`${F(a, b)} ÷ ${k} ＝ ${F(a, b)} × ${F(1, k)} ＝ ${ends(a, b * k)}。`], mistake: `把分子乘以 ${k}，算出來反而變多。`, work: 'large'}));
  }),
  q('e-decmul-b1', 'basic', ['N-5-8'], '小數乘以小數', rng => {
    const two = rng.int(0, 1), a = until(() => two ? rng.int(105, 480) : rng.int(12, 98), v => v % 10 !== 0), b = until(() => rng.int(two ? 2 : 12, two ? 9 : 98), v => v % 10 !== 0), places = two + 2;
    return only(decimalItem(`${dec(a, two + 1)} × ${dec(b, 1)} ＝？`, dec(a * b, places), '', {solution: [`先算 ${a} × ${b} ＝ ${a * b}。`, `兩個乘數一共有 ${places} 位小數，所以積是 ${dec(a * b, places)}。`], mistake: '小數點只照其中一個乘數的位數來點。', work: 'large'}));
  }),
  q('e-decmul-a1', 'applied', ['N-5-8'], '單價乘以小數的量', rng => {
    const [thing, unit, low, high] = rng.pick([['蘋果', '公斤', 9, 16], ['香蕉', '公斤', 4, 7], ['花布', '公尺', 12, 25]]), price = rng.int(low, high) * 10, n = until(() => rng.int(12, 38), n => n % 10 !== 0);
    return only(wordItem(`${thing}每${unit} ${price} 元。買 ${dec(n)} ${unit}要付多少元？`, price * n / 10, '元', {solution: [`${price} × ${dec(n)} ＝ ${price * n / 10}。`], mistake: `小數點位置錯，算成 ${price * n} 元。`}));
  }),
  q('e-decmul-r1', 'reason', ['N-5-8'], '由整數的積判斷小數的積', rng => {
    const [a, b] = until(() => [rng.int(12, 89), rng.int(12, 89)], ([a, b]) => a * b % 10 !== 0), [p, r] = rng.pick([[1, 1], [2, 1], [1, 0]]), n = p + r, right = rng.int(0, 1) === 1, says = right ? n : n === 1 ? 2 : n - 1;
    const x = dec(a, p), y = r ? dec(b, r) : String(b);
    return only(claim(rng.pick(KIDS), `已經知道 ${a} × ${b} ＝ ${a * b}，所以 ${x} × ${y} ＝ ${dec(a * b, says)}。`, right, [`${x} 是 ${a} 的 ${F(1, 10 ** p)}${r ? `，${y} 是 ${b} 的 ${F(1, 10 ** r)}` : ''}，所以積是 ${a * b} 的 ${F(1, 10 ** n)}。`, `${x} × ${y} ＝ ${dec(a * b, n)}。`], '小數點的位數沒有把兩個乘數合起來看。'));
  }),
  q('e-decdiv-b1', 'basic', ['N-5-9'], '除以整數，商是小數', rng => {
    const [s, n] = rng.int(0, 2) === 0 ? [(rng.int(1, 19) * 2 + 1) * 25, rng.pick([4, 8])] : until(() => [rng.int(105, 960), rng.int(2, 9)], ([s, n]) => s % 10 !== 0 && s * n % 100 !== 0), t = s * n, given = dec(t, 2), result = dec(s, 2);
    return only(decimalItem(`${given} ÷ ${n} ＝？`, result, '', {solution: [`${given} 是 ${t} 個 0.01，${t} ÷ ${n} ＝ ${s}。`, `${s} 個 0.01 是 ${result}。`], mistake: '商的小數點沒有對齊被除數的小數點。', work: 'large'}));
  }),
  q('e-decdiv-a1', 'applied', ['N-5-9'], '平分一個量，每份是小數', rng => {
    const [thing, unit, low, high, piece, ask, a, b] = rng.pick([['果汁', '公升', 21, 38, '杯', '每杯有多少公升', 5, 8], ['緞帶', '公尺', 65, 240, '段', '每段長多少公尺', 3, 6], ['白米', '公斤', 55, 190, '袋', '每袋重多少公斤', 3, 6]]), [s, n] = until(() => [rng.int(low, high), rng.int(a, b)], ([s, n]) => s * n % 10 === 0 && s * n % 100 !== 0);
    return only(decimalItem(`把 ${dec(s * n, 2)} ${unit}的${thing}平分成 ${n} ${piece}，${ask}？`, dec(s, 2), unit, {equation: true, rubric: steps, solution: [`${dec(s * n, 2)} ÷ ${n} ＝ ${dec(s, 2)}。`], mistake: '商的小數點點錯位置。', accepts: '寫成一樣大的分數也算對，方法不限。', work: 'large'}));
  }),
  q('e-round-a1', 'applied', ['N-5-11'], '除不盡時用四捨五入法取概數', rng => {
    const places = rng.int(1, 2), [thing, unit, ask] = rng.pick([['公尺長的緞帶', '公尺', '每人大約分到幾公尺'], ['公斤的黏土', '公斤', '每人大約分到幾公斤'], ['公升的果汁', '公升', '每人大約分到幾公升']]);
    const [n, k] = until(() => [rng.int(2, 20), rng.pick([3, 6, 7, 9, 11])], ([n, k]) => { const far = Math.floor(n * 10 ** (places + 1) / k), near = Math.floor((2 * n * 10 ** places + k) / (2 * k)); return n * 1000 % k !== 0 && n > k / 3 && far % 10 !== 0 && near % 10 !== 0; });
    const far = Math.floor(n * 10 ** (places + 1) / k), near = Math.floor((2 * n * 10 ** places + k) / (2 * k)), last = far % 10, at = ['一', '二', '三'];
    return only(decimalItem(`把 ${n} ${thing}平分給 ${k} 人，${ask}？用四捨五入法取到小數第${at[places - 1]}位。`, dec(near, places), unit, {rubric: twoSteps, solution: [`${n} ÷ ${k} ＝ ${dec(far, places + 1)}……。`, `小數第${at[places]}位是 ${last}，${last > 4 ? '要進 1' : '直接捨去'}，大約是 ${dec(near, places)}。`], mistake: `只除到小數第${at[places - 1]}位就停下來，沒有看下一位。`, accepts: '要取到題目指定的位數。', work: 'large'}));
  }),
  q('e-round-r1', 'reason', ['N-5-11'], '用估算判斷錢夠不夠', rng => {
    const less = rng.int(0, 1) === 1, list = rng.sample([['鉛筆盒', 1, 2], ['水壺', 2, 4], ['故事書', 2, 3], ['外套', 6, 9], ['書包', 7, 9]], 3).map(([name, a, b]) => { const h = rng.int(a, b) * 100, d = rng.int(2, 12); return {name, near: h, price: less ? h - d : h + d}; });
    const money = sum(list.map(x => x.near)), says = rng.int(0, 1) === 1;
    return pictured({type: 'table', head: ['商品', '價錢（元）'], rows: list.map(x => [x.name, x.price])}, {...claim(rng.pick(KIDS), `我帶 ${money} 元，表中的三樣東西各買一個，錢${says ? '夠' : '不夠'}。`, says === less,
      [`把價錢看成整百的數：${list.map(x => x.near).join(' ＋ ')} ＝ ${money}。`, `每樣東西的價錢都比整百的數${less ? '少' : '多'}一點，所以總價比 ${money} 元${less ? '少，錢夠' : '多，錢不夠'}。`], '估算後剛好相等就停下來，沒有想實際的價錢是比較多還是比較少。'), accepts: '用估算或算出實際的總價來說明都可以。'});
  }),
  q('e-area-unit-a1', 'applied', ['N-5-12'], '換算農地的面積單位', rng => {
    const hectares = rng.int(1, 9);
    const ares = rng.int(1, 99);
    const area = hectares * 10000 + ares * 100;
    return only(wordItem(`一塊農地的面積是 ${hectares} 公頃 ${ares} 公畝。這塊農地有多少平方公尺？`, area, '平方公尺', {
      rubric: twoSteps,
      solution: [
        `1 公頃是 10000 平方公尺，${hectares} × 10000 ＝ ${hectares * 10000}。`,
        `1 公畝是 100 平方公尺，${ares} × 100 ＝ ${ares * 100}。${hectares * 10000} ＋ ${ares * 100} ＝ ${area} 平方公尺。`
      ],
      mistake: '把 1 公畝誤當成 1000 平方公尺。'
    }));
  }),
  q('e-weight-a1', 'applied', ['N-5-13'], '貨車還能載幾箱', rng => {
    const t = rng.int(2, 5), [thing, w] = rng.pick([['蘋果', 12], ['水梨', 15], ['高麗菜', 18], ['香蕉', 16], ['鳳梨', 20]]), [n, r] = [rng.int(12, 45), rng.int(1, 11)], left = w * n + r, on = t * 1000 - left;
    return only(wordItem(`一輛貨車最多可以載 ${t} 公噸的貨物，現在已經載了 ${on} 公斤。一箱${thing}重 ${w} 公斤，最多還可以再載幾箱？`, n, '箱', {rubric: twoSteps,
      solution: [`${t} 公噸 ＝ ${t * 1000} 公斤，還可以載 ${t * 1000} － ${on} ＝ ${left} 公斤。`, `${left} ÷ ${w} ＝ ${n} 餘 ${r}，最多再載 ${n} 箱。`], mistake: '有剩下就多算一箱，結果超重。'}));
  }),
  q('e-unit-r1', 'reason', ['N-5-12', 'N-5-13'], '依實際大小選出合理的單位', rng => {
    const AREA = ['平方公分', '平方公尺', '公頃', '平方公里'], WEIGHT = ['公克', '公斤', '公噸'];
    const [thing, n, unit, why] = rng.pick([
      ['一間普通教室的地板', 64, '平方公尺', '長和寬都大約 8 公尺，8 × 8 ＝ 64'], ['一個籃球場', 420, '平方公尺', '長大約 28 公尺、寬大約 15 公尺，28 × 15 ＝ 420'], ['一張單人課桌的桌面', 2400, '平方公分', '長大約 60 公分、寬大約 40 公分，60 × 40 ＝ 2400'], ['一張 A4 紙', 620, '平方公分', '長大約 30 公分、寬大約 21 公分，相乘大約是 620'],
      ['一所國小的校園', 2, '公頃', '1 公頃是邊長 100 公尺的正方形，校園大約有兩個這麼大'], ['臺北市', 270, '平方公里', '1 平方公里是邊長 1 公里的正方形，臺北市從南到北有二十多公里；270 公頃只有 2.7 平方公里，太小了'], ['臺灣本島', 36000, '平方公里', '臺灣從南到北將近 400 公里；36000 公頃只有 360 平方公里，和一個城市差不多大'],
      ['一頭成年的大象', 5, '公噸', '大象比很多大人加起來還重，大約是 5000 公斤'], ['一輛小客車', 1500, '公斤', '小客車大約是 1.5 公噸，也就是 1500 公斤'], ['一個便當', 600, '公克', '便當可以用一隻手拿，比 1 公斤輕'], ['一位五年級學生', 38, '公斤', '38 公克比一顆雞蛋還輕，38 公噸比大象還重'], ['一顆雞蛋', 60, '公克', '雞蛋很輕，60 公斤和一個大人差不多重'], ['一臺裝滿貨物的大卡車', 25, '公噸', '25 公斤和一個小孩差不多重，卡車重得多']]);
    const options = AREA.includes(unit) ? AREA : WEIGHT;
    return only(choiceItem(`${thing}的${options === AREA ? '面積' : '重量'}大約是 ${n}（　　）。哪一個單位最合理？`, options, [options.indexOf(unit)], {explain: true, solution: [`${why}。所以是 ${n} ${unit}。`], mistake: '只看數字大小，沒有想單位的實際大小。', accepts: '理由能和一個熟悉的東西比較就可以。'}));
  }),
  q('e-time-b1', 'basic', ['N-5-16'], '計算時間乘法並換算分與秒', rng => {
    const [m, s, n] = until(() => [rng.int(1, 9), rng.int(15, 58), rng.int(2, 8)], ([, s, n]) => s * n > 60 && s * n % 60 !== 0), over = s * n;
    return only(numbersItem(`${m} 分 ${s} 秒 × ${n} ＝ 幾分幾秒？`, [{unit: '分', value: m * n + Math.floor(over / 60)}, {unit: '秒', value: over % 60}], {
      solution: [`${s} × ${n} ＝ ${over} 秒，${over} 秒是 ${Math.floor(over / 60)} 分 ${over % 60} 秒。`, `${m} × ${n} ＝ ${m * n} 分，${m * n} 分加 ${Math.floor(over / 60)} 分是 ${m * n + Math.floor(over / 60)} 分，所以是 ${m * n + Math.floor(over / 60)} 分 ${over % 60} 秒。`], mistake: '把 100 秒當成 1 分鐘，或忘記加上進位的分。', accepts: '分和秒都要對。', work: 'large'}));
  }),
  q('e-time-a1', 'applied', ['N-5-16'], '時間的乘法與除法應用', rng => {
    const many = rng.int(0, 1) === 1, [one, all, low, high] = rng.pick([['摺一隻紙鶴', n => `摺 ${n} 隻紙鶴`, 75, 170], ['沿著操場走一圈', n => `沿著操場走 ${n} 圈`, 160, 290], ['洗好一輛腳踏車', n => `洗好 ${n} 輛腳踏車`, 310, 590]]), [s, n] = until(() => [rng.int(low, high), rng.int(3, 8)], ([s, n]) => s % 60 >= 5 && s * n % 60 !== 0), t = s * n, text = v => `${Math.floor(v / 60)} 分 ${v % 60} 秒`, goal = many ? t : s;
    return only(numbersItem(many ? `${one}要 ${text(s)}。照這樣的速度，${all(n)}要多久？` : `${all(n)}一共用了 ${text(t)}。平均${one}要多久？`, [{unit: '分', value: Math.floor(goal / 60)}, {unit: '秒', value: goal % 60}], {equation: true, rubric: twoSteps,
      solution: many ? [`${text(s)} ＝ ${s} 秒，${s} × ${n} ＝ ${t} 秒。`, `${t} ÷ 60 ＝ ${Math.floor(t / 60)} 餘 ${t % 60}，是 ${text(t)}。`] : [`${text(t)} ＝ ${t} 秒，${t} ÷ ${n} ＝ ${s} 秒。`, `${s} 秒 ＝ ${text(s)}。`], mistake: '把 100 秒當成 1 分鐘。', accepts: '分和秒分開算也可以；分和秒都要對。', work: 'large'}));
  }),
  q('e-time-r1', 'reason', ['N-5-16'], '讀表計算並比較平均完成一件的時間', rng => {
    const [first, second, speaker] = rng.sample(KIDS, 3);
    const startMinute = rng.int(0, 9);
    const firstCount = rng.int(2, 4);
    const secondCount = rng.int(2, 4);
    const fast = rng.int(3, 5);
    const slow = fast + rng.int(1, 3);
    const firstFast = rng.int(0, 1) === 1;
    const firstRate = firstFast ? fast : slow;
    const secondRate = firstFast ? slow : fast;
    const firstEnd = startMinute + firstCount * firstRate;
    const secondEnd = startMinute + secondCount * secondRate;
    const saysFirst = rng.int(0, 1) === 1;
    const time = minute => `9 時 ${minute} 分`;
    const figure = {
      type: 'table',
      head: ['姓名', '開始時刻', '結束時刻', '完成紙花數'],
      rows: [
        [first, time(startMinute), time(firstEnd), `${firstCount} 朵`],
        [second, time(startMinute), time(secondEnd), `${secondCount} 朵`]
      ]
    };
    return pictured(figure, claim(speaker,
      `根據表中的紀錄，${saysFirst ? first : second}平均做一朵紙花比較快。`,
      saysFirst === firstFast,
      [
        `${first}用了 ${firstEnd} － ${startMinute} ＝ ${firstCount * firstRate} 分，平均 ${firstCount * firstRate} ÷ ${firstCount} ＝ ${firstRate} 分。`,
        `${second}用了 ${secondEnd} － ${startMinute} ＝ ${secondCount * secondRate} 分，平均 ${secondCount * secondRate} ÷ ${secondCount} ＝ ${secondRate} 分。`,
        `${fast} ＜ ${slow}，${firstFast ? first : second}平均做一朵比較快。`
      ],
      '只比較完成的朵數，沒有比較平均做一朵所需的時間。'));
  }),
  q('e-line-d1', 'data', ['D-5-1'], '由折線圖找出增加最多的時段', rng => {
    const at = [9, 10, 11, 12, 13, 14, 15], rise = v => v.slice(1).map((x, i) => x - v[i]);
    const v = until(() => at.map(() => rng.int(1, 9) * 5), v => { const r = rise(v), top = Math.max(...r); return top >= 10 && r.filter(x => x === top).length === 1 && Math.min(...r) < 0 && !r.includes(0); }), r = rise(v), top = Math.max(...r), i = r.indexOf(top);
    return pictured({type: 'linechart', title: '圖書館各時刻的人數', unit: '人', step: 5, max: 50, items: at.map((h, k) => ({label: `${h} 時`, value: v[k]}))}, numberItem('在圖中相鄰的兩個時刻之間，人數增加最多的那一段，增加了幾人？', top, '人', {
      solution: [`線往上最陡的是 ${at[i]} 時到 ${at[i + 1]} 時，從 ${v[i]} 人增加到 ${v[i + 1]} 人。`, `${v[i + 1]} － ${v[i]} ＝ ${top}。`], rubric: twoSteps, mistake: '回答人數最多的時刻有幾人，或把減少最多的一段當成增加。', work: 'small'}));
  }),
  q('e-line-d2', 'data', ['D-5-1'], '讀有省略符號的折線圖並求平均', rng => {
    const more = rng.pick([1, 2]), big = rng.sample([0, 1, 2, 3, 4], more), v = [rng.int(21, 23) * 5];
    for (let i = 0; i < 5; i++) v.push(v[i] + (big.includes(i) ? 10 : 5));
    const who = rng.pick(KIDS), total = v[5] - v[0];
    return pictured({type: 'linechart', title: `${who} 6 歲到 11 歲的身高`, unit: '公分', start: 100, step: 5, max: 155, items: v.map((value, i) => ({label: `${i + 6} 歲`, value}))}, numberItem(`${who}從 6 歲到 11 歲，平均每年長高幾公分？`, total / 5, '公分', {rubric: twoSteps,
      solution: [`6 歲是 ${v[0]} 公分，11 歲是 ${v[5]} 公分，5 年長高 ${v[5]} － ${v[0]} ＝ ${total} 公分。`, `${total} ÷ 5 ＝ ${total / 5}。`], mistake: '圖上有 6 個點，就除以 6；或從 0 數格子，沒有看到省略符號。', work: 'small'}));
  }),
  q('e-line-r1', 'reason', ['D-5-1'], '省略刻度的折線圖不能用高度比倍數', rng => {
    const [start, step] = rng.pick([[20, 5], [40, 10]]), up = rng.int(1, 2), low = start + step * up, right = rng.int(0, 1) === 1, high = right ? low * 2 : start + step * up * 2, [i, j] = rng.sample([0, 1, 2, 3, 4], 2), max = start + step * 9;
    const v = [0, 1, 2, 3, 4].map(k => k === i ? low : k === j ? high : start + step * rng.int(1, 8));
    return pictured({type: 'linechart', title: '全校每週回收的紙類', unit: '公斤', start, step, max, items: v.map((value, k) => ({label: `第 ${k + 1} 週`, value}))}, claim(rng.pick(KIDS), `第 ${j + 1} 週回收的重量是第 ${i + 1} 週的 2 倍。`, right,
      [`第 ${i + 1} 週是 ${low} 公斤，第 ${j + 1} 週是 ${high} 公斤。`, `${low} × 2 ＝ ${low * 2}，${right ? '剛好是 2 倍。' : `不是 ${high}。圖的下面省略了一段，不能只比點的高度。`}`], '只比兩個點離橫軸的高度，沒有看縱軸的刻度。'));
  }),
  q('e-sym-b1', 'basic', ['S-5-4'], '對稱點到對稱軸的距離相等', rng => {
    const k = rng.int(2, 6), m = rng.int(1, k), y = rng.int(2, 3), z = rng.int(5, 6), side = rng.pick([-1, 1]), points = [[7, 1], [7 + side * k, y], [7 + side * m, z], [7, 7]];
    return pictured({type: 'gridfigure', cols: 14, rows: 8, shapes: [{points}], marks: [{at: points[1], text: 'A', ...side < 0 ? {side: 'l'} : {}}], axis: [[7, 0], [7, 8]], note: '每一小格的邊長是 1 公分，虛線是對稱軸。'}, numberItem('圖中只畫出線對稱圖形的一半。把另一半畫完整後，A 點和它的對稱點相距幾公分？', k * 2, '公分', {
      solution: [`A 點到對稱軸是 ${k} 公分，它的對稱點到對稱軸也是 ${k} 公分。`, `${k} ＋ ${k} ＝ ${k * 2}。`], rubric: [{points: 4, desc: '畫出正確的另一半'}, {points: 6, desc: '距離正確'}], accepts: '沒有畫但距離正確，得距離的分數。', mistake: '只數 A 點到對稱軸的距離。'}));
  }),
  q('e-sym-d1', 'data', ['S-5-4'], '由半個圖形求整個線對稱圖形的面積', rng => {
    const [a, b, h] = until(() => [rng.int(0, 5), rng.int(2, 6), rng.int(3, 6)], ([a, b, h]) => a !== b && (a + b) * h % 2 === 0), side = rng.pick([-1, 1]), points = [[7, 1], ...a ? [[7 + side * a, 1]] : [], [7 + side * b, 1 + h], [7, 1 + h]], half = (a + b) * h / 2;
    return pictured({type: 'gridfigure', cols: 14, rows: 8, shapes: [{points, fill: true}], axis: [[7, 0], [7, 8]], note: '每一小格的邊長是 1 公分，虛線是對稱軸。'}, numberItem('圖中只畫出線對稱圖形的一半。整個圖形的面積是多少平方公分？', half * 2, '平方公分', {rubric: twoSteps,
      solution: [a ? `畫出的一半是梯形：（${a} ＋ ${b}）× ${h} ÷ 2 ＝ ${half}。` : `畫出的一半是三角形：${b} × ${h} ÷ 2 ＝ ${half}。`, `另一半一樣大，${half} × 2 ＝ ${half * 2}。`], mistake: '只算畫出來的一半。', work: 'small'}));
  }),
  q('e-sym-r1', 'reason', ['S-5-4'], '判斷常見圖形有幾條對稱軸', rng => {
    const [name, n, wrong, why] = rng.pick([['正方形', 4, 2, '兩條通過對邊的中點，兩條是對角線'], ['長和寬不一樣長的長方形', 2, 4, '兩條都通過對邊的中點；沿對角線對摺不會重合'], ['正三角形', 3, 1, '每個頂點和對邊中點的連線都是對稱軸'], ['四個角都不是直角的菱形', 2, 4, '兩條對角線是對稱軸；通過對邊中點的線不是'], ['只有兩邊一樣長的三角形', 1, 3, '只有頂角和底邊中點的連線是對稱軸'],
      ['正五邊形', 5, 1, '每個頂點和對邊中點的連線都是對稱軸'], ['正六邊形', 6, 3, '三條通過相對的頂點，三條通過對邊的中點'], ['等腰梯形', 1, 2, '只有上底中點和下底中點的連線是對稱軸'], ['相鄰的邊不一樣長、角也不是直角的平行四邊形', 0, 2, '對摺時，頂點要疊在頂點上才會重合；沿對角線或中間的線對摺，頂點都疊不到']]), right = rng.int(0, 1) === 1, says = right ? n : wrong;
    return only({...claim(rng.pick(KIDS), `${name}${says ? `有 ${says} 條對稱軸` : '沒有對稱軸'}。`, right, [`${why}，${n ? `所以有 ${n} 條` : '所以沒有對稱軸'}。`], says < n ? '只找到一部分的對稱軸，漏掉通過頂點或通過對邊中點的線。' : '把圖形分成一樣大的兩半，就當成對稱軸，沒有想對摺後會不會重合。'), accepts: '畫圖或說明怎麼對摺都可以。'});
  }),
  q('e-sector-b1', 'basic', ['S-5-3'], '圓心角和占圓的幾分之幾互換', rng => {
    const angle = rng.pick([30, 36, 40, 45, 60, 72, 90, 120, 135, 144, 150, 210, 225, 240, 270, 300]), g = gcd(angle, 360), part = F(angle / g, 360 / g), back = rng.int(0, 1) === 1;
    return back ? only(numberItem(`一個扇形占整個圓的 ${part}。這個扇形的圓心角是幾度？`, angle, '度', {solution: [`整個圓是 360 度，360 × ${part} ＝ ${angle}。`], mistake: '用 180 度當成整個圓。', accepts: '列式的順序不同也可以。', work: 'small'}))
      : pictured({type: 'sector', angle, whole: true, turn: true}, fracItem('圖中塗色的扇形占整個圓的幾分之幾？', 'fraction', {numerator: angle / g, denominator: 360 / g}, '', {solution: [`整個圓是 360 度，${angle} ÷ 360 ＝ ${part}。`], mistake: '用 180 度當成整個圓。', accepts: EQUAL, work: 'small'}));
  }),
  q('e-sector-r1', 'reason', ['S-5-3'], '由剩餘份數倒推圓心角', rng => {
    const total = rng.pick([6, 8, 9, 10, 12]);
    const removed = rng.int(1, total - 2);
    const remaining = total - removed;
    const angle = 360 / total;
    return only(wordItem(`一個圓形紙片平分成 ${total} 份。拿走其中 ${removed} 份。剩下每一份的圓心角加起來是多少度？`, remaining * angle, '度', {
      solution: [`360 ÷ ${total} ＝ ${angle} 度。`, `（${total} － ${removed}）× ${angle} ＝ ${remaining * angle} 度。`],
      mistake: '把拿走的部分的圓心角當成剩下部分的圓心角。',
      rubric: twoSteps
    }));
  }),
  q('e-tri-a1', 'applied', ['S-5-1'], '由等腰三角形的已知角求另一個角', rng => {
    const base = rng.int(25, 80);
    const vertex = 180 - base * 2;
    const giveVertex = rng.pick([true, false]);
    if (giveVertex) {
      return only(wordItem(`一個等腰三角形的頂角是 ${vertex} 度。一個底角是多少度？`, base, '度', {
        solution: [`三角形三個角加起來是 180 度，180 － ${vertex} ＝ ${180 - vertex}，是兩個底角的和。`, `等腰三角形的兩個底角一樣大，${180 - vertex} ÷ 2 ＝ ${base} 度。`],
        mistake: '忘記兩個底角一樣大，把扣掉頂角後的度數直接當成一個底角。'
      }));
    }
    return only(wordItem(`一個等腰三角形的一個底角是 ${base} 度。頂角是多少度？`, vertex, '度', {
      solution: [`等腰三角形的兩個底角一樣大，合起來是 ${base} × 2 ＝ ${base * 2} 度。`, `三角形三個角加起來是 180 度，180 － ${base * 2} ＝ ${vertex} 度。`],
      mistake: '忘記有兩個相等的底角，只從 180 度減去一個底角。'
    }));
  }),
  q('e-tri-r1', 'reason', ['S-5-1'], '判斷三段線段能否圍成三角形', rng => {
    const right = rng.int(0, 1) === 1, [a, b] = until(() => [rng.int(3, 12), rng.int(3, 15)], ([a, b]) => a <= b), c = right ? rng.int(b, a + b - 1) : a + b + rng.int(0, 3), order = rng.sample([a, b, c], 3);
    return only(claim(rng.pick(KIDS), `用長 ${order[0]} 公分、${order[1]} 公分和 ${order[2]} 公分的三根直直的吸管當三個邊，可以圍成一個三角形。`, right,
      [`比較短的兩邊相加：${a} ＋ ${b} ＝ ${a + b}，${a + b > c ? '大於' : a + b === c ? '等於' : '小於'}最長的 ${c}。`, right ? '兩邊的和大於第三邊，所以可以圍成。' : '兩邊的和要大於第三邊才圍得成，所以不可以。'], '以為兩邊的和等於第三邊也可以，或拿最長的邊去加。'));
  }),
  q('e-solid-b1', 'basic', ['S-5-7'], '依構成要素認出立體圖形', rng => {
    const clues = {cuboid: ['六個面都是四邊形', '長方體'], triprism: ['有兩個一樣的三角形底面，側面是長方形', '三角柱'], pentaprism: ['有兩個一樣的五邊形底面，側面是長方形', '五角柱'], pyramid: ['底面是四邊形，側面都是三角形', '四角錐'], tripyramid: ['全部的面都是三角形', '三角錐'], cylinder: ['有兩個一樣大的圓形底面', '圓柱'], cone: ['只有一個圓形底面，還有一個尖尖的頂點', '圓錐'], sphere: ['沒有平平的面', '球']};
    const four = rng.sample(Object.keys(clues), 4), i = rng.int(0, 3), [clue, name] = clues[four[i]], names = ['甲', '乙', '丙', '丁'];
    return pictured({type: 'solidrow', items: four.map((solid, k) => ({solid, label: names[k]}))}, choiceItem(`哪一個立體圖形${clue}？`, names, [i], {solution: [`${names[i]}是${name}，${clue}。`], mistake: '把柱體和錐體弄混，或只看其中一個面。'}));
  }),
  q('e-solid-r1', 'reason', ['S-5-7'], '由頂點數和面數辨認柱體或錐體', rng => {
    const n = rng.int(3, 6), prism = rng.int(0, 1) === 1, C = '　　　三四五六七', name = (k, p) => `${C[k]}角${p ? '柱' : '錐'}`, v = prism ? n * 2 : n + 1, f = prism ? n + 2 : n + 1;
    return only(pickOne(rng, `一個柱體或錐體有 ${v} 個頂點、${f} 個面。它是哪一種立體圖形？`, name(n, prism), [name(n, !prism), name(n + 1, prism), n > 3 ? name(n - 1, prism) : name(n + 1, !prism)], {explain: true,
      solution: [`${name(n, prism)}的底面有 ${n} 個頂點，${prism ? `兩個底面一共 ${n} × 2 ＝ ${v} 個頂點` : `加上最上面的 1 個，一共 ${v} 個頂點`}。`, `側面有 ${n} 個，加上 ${prism ? 2 : 1} 個底面，一共 ${f} 個面。`], mistake: '沒有分清楚柱體有兩個底面、錐體只有一個底面。'}));
  }),
  q('e-solid-a1', 'applied', ['S-5-7'], '計算立體模型的邊數與頂點數', rng => {
    const n = rng.int(3, 6);
    const prism = rng.int(0, 1) === 1;
    const names = ['三', '四', '五', '六'];
    const name = `${names[n - 3]}角${prism ? '柱' : '錐'}`;
    const count = rng.int(2, 6);
    const edges = prism ? 3 * n : 2 * n;
    const vertices = prism ? 2 * n : n + 1;
    return only(numbersItem(
      `要做 ${count} 個一樣的${name}模型。每條邊用 1 枝竹籤，每個頂點用 1 顆黏土球。共要幾枝竹籤、幾顆黏土球？`,
      [
        {label: '竹籤', unit: '枝', value: edges * count},
        {label: '黏土球', unit: '顆', value: vertices * count}
      ],
      {
        solution: [
          `${prism ? `上、下底面各 ${n} 條邊，側面還有 ${n} 條` : `底面有 ${n} 條邊，側面還有 ${n} 條`}，一共 ${edges} 條邊，${edges} × ${count} ＝ ${edges * count} 枝。`,
          `${prism ? `上、下底面各 ${n} 個頂點` : `底面有 ${n} 個頂點，加上最上面的 1 個`}，一共 ${vertices} 個頂點，${vertices} × ${count} ＝ ${vertices * count} 顆。`
        ],
        rubric: [{points: 5, desc: '竹籤的枝數正確'}, {points: 5, desc: '黏土球的顆數正確'}], accepts: '算法不限。', mistake: '只數看得見的邊和頂點，或把面數當成邊數。',
        work: 'large'
      }
    ));
  }),
  q('e-surface-b1', 'basic', ['S-5-5'], '計算長方體表面積', rng => {
    const [w, d, h] = until(() => [rng.int(6, 20), rng.int(3, 12), rng.int(3, 15)], ([w, d, h]) => w > d && new Set([w, d, h]).size === 3 && w <= h * 4), all = 2 * (w * d + w * h + d * h);
    return pictured({type: 'cuboidfigure', w, d, h, texts: [`${w} 公分`, `${d} 公分`, `${h} 公分`]}, numberItem('圖中長方體的表面積是多少平方公分？', all, '平方公分', {
      solution: [`三種面：${w} × ${d} ＝ ${w * d}，${w} × ${h} ＝ ${w * h}，${d} × ${h} ＝ ${d * h}。`, `（${w * d} ＋ ${w * h} ＋ ${d * h}）× 2 ＝ ${all}。`], mistake: '只加了三個面，忘記相對的面也要算；或把體積當成表面積。', work: 'large'}));
  }),
  q('e-surface-a1', 'applied', ['S-5-5'], '沒有蓋子的盒子的表面積', rng => {
    const [w, d, h] = until(() => [rng.int(8, 20), rng.int(5, 15), rng.int(4, 12)], ([w, d, h]) => w > d && d !== h && w !== h && w <= h * 4), base = w * d, sides = (w + d) * 2 * h;
    return pictured({type: 'cuboidfigure', w, d, h, open: true, texts: [`${w} 公分`, `${d} 公分`, `${h} 公分`]}, wordItem('一個沒有蓋子的長方體紙盒，尺寸如圖。盒子的外面（包括底部）都要貼上色紙，不重疊。需要多少平方公分的色紙？', base + sides, '平方公分', {rubric: twoSteps,
      solution: [`四個側面：（${w} ＋ ${d}）× 2 × ${h} ＝ ${sides}；底面：${w} × ${d} ＝ ${base}。`, `${sides} ＋ ${base} ＝ ${base + sides}。`], mistake: '算了六個面，多算一個蓋子。'}));
  }),
  q('e-surface-r1', 'reason', ['S-5-5'], '兩個積木黏起來後減少的表面積', rng => {
    const [w, d, h] = until(() => [rng.int(7, 15), rng.int(3, 9), rng.int(3, 9)], ([w, d, h]) => w > d && d !== h && w !== h), [x, y] = rng.pick([[w, d], [w, h], [d, h]]), right = rng.int(0, 1) === 1;
    return only(claim(rng.pick(KIDS), `兩個一樣的長方體積木，長 ${w} 公分、寬 ${d} 公分、高 ${h} 公分。把兩個 ${x} 公分 × ${y} 公分的面完全黏在一起，表面積比黏之前兩個積木的總和少 ${x * y * (right ? 2 : 1)} 平方公分。`, right,
      [`一個黏住的面是 ${x} × ${y} ＝ ${x * y} 平方公分。`, `兩個積木各有一個面被黏住，一共少了 ${x * y} × 2 ＝ ${x * y * 2} 平方公分。`], '只扣掉一個黏住的面。'));
  }),
  q('e-volume-b1', 'basic', ['N-5-14'], '計算長方體體積', rng => {
    const w = rng.int(6, 12);
    const d = rng.int(3, 6);
    const h = rng.int(2, 5);
    const volume = w * d * h;
    const figure = {
      type: 'cuboidfigure', w, d, h,
      texts: [`${w} 公分`, `${d} 公分`, `${h} 公分`]
    };
    return pictured(figure, numberItem(
      '這個長方體的體積是多少立方公分？',
      volume, '立方公分',
      {
        solution: [`${w} × ${d} × ${h} ＝ ${volume} 立方公分。`],
        mistake: '只算長乘以寬，忘記乘以高。',
        work: 'small'
      }
    ));
  }),
  q('e-volume-a1', 'applied', ['N-5-14'], '用小正方體的體積求裝滿盒子所需數量', rng => {
    const a = rng.int(4, 8);
    const b = rng.int(3, 6);
    const c = rng.int(2, 5);
    const side = rng.int(2, 3);
    const count = a * b * c;
    return only(wordItem(
      `一個長方體盒子的內部長 ${a * side} 公分、寬 ${b * side} 公分、高 ${c * side} 公分。用邊長 ${side} 公分的小正方體積木裝滿盒子，積木不留空隙，也不超出盒子。需要幾個積木？`,
      count, '個',
      {
        solution: [
          `盒子的內部體積是 ${a * side} × ${b * side} × ${c * side} ＝ ${count * side * side * side} 立方公分。`,
          `每個積木的體積是 ${side} × ${side} × ${side} ＝ ${side * side * side} 立方公分，${count * side * side * side} ÷ ${side * side * side} ＝ ${count} 個。`
        ],
        mistake: '把盒子的體積直接當成積木的個數。',
        rubric: twoSteps
      }
    ));
  }),
  q('e-volume-r1', 'reason', ['N-5-14'], '切掉一角後剩下的體積', rng => {
    const [a, b, c, x, y, z] = until(() => [rng.int(8, 15), rng.int(6, 12), rng.int(5, 10), rng.int(2, 5), rng.int(2, 4), rng.int(2, 4)], ([a, b, c, x, y, z]) => a > b && x < a / 2 && y < b / 2 && z < c && a * b * c - x * y * z !== (a - x) * (b - y) * (c - z)), whole = a * b * c, cut = x * y * z, right = rng.int(0, 1) === 1, says = right ? whole - cut : (a - x) * (b - y) * (c - z);
    return only(claim(rng.pick(KIDS), `一塊長方體豆腐長 ${a} 公分、寬 ${b} 公分、高 ${c} 公分。從一個角切掉長 ${x} 公分、寬 ${y} 公分、高 ${z} 公分的小長方體，剩下的體積是 ${says} 立方公分。`, right,
      [`原來的體積：${a} × ${b} × ${c} ＝ ${whole}；切掉的體積：${x} × ${y} × ${z} ＝ ${cut}。`, `剩下 ${whole} － ${cut} ＝ ${whole - cut} 立方公分。`], '把長、寬、高分別相減後再相乘。'));
  }),
  q('e-capacity-a1', 'applied', ['N-5-15'], '由內部的長寬與水深求公升數', rng => {
    const l = rng.int(4, 9) * 10, w = until(() => rng.int(4, 8) * 5, w => w < l), h = rng.int(12, 30), v = l * w * h;
    return only(decimalItem(`長方體魚缸的內部長 ${l} 公分、寬 ${w} 公分，水深 ${h} 公分。魚缸裡有多少公升的水？`, dec(v, 3), '公升', {equation: true, rubric: twoSteps, solution: [`${l} × ${w} × ${h} ＝ ${v} 立方公分。`, `1000 立方公分的水是 1 公升，${v} ÷ 1000 ＝ ${dec(v, 3)}。`], mistake: '用 100 立方公分當成 1 公升。', work: 'large'}));
  }),
  q('e-capacity-r1', 'reason', ['N-5-15'], '比較水面上升的高度並求石頭體積', rng => {
    const length = rng.int(6, 12) * 5;
    const width = rng.int(4, 7) * 5;
    const before = rng.int(10, 15);
    const rise = rng.int(2, 5);
    const after = before + rise;
    const volume = length * width * rise;
    return only(wordItem(
      `一個長方體水族箱的內部長 ${length} 公分、寬 ${width} 公分、高 30 公分。放入石頭前，水深 ${before} 公分。石頭完全浸在水中後，水深 ${after} 公分，水沒有溢出。石頭的體積是多少立方公分？`,
      volume, '立方公分',
      {
        solution: [
          `水面上升 ${after} － ${before} ＝ ${rise} 公分。`,
          `石頭占了水原來的位置，把一樣多的水往上推，所以上升的那一層水和石頭的體積一樣大：${length} × ${width} × ${rise} ＝ ${volume} 立方公分。`
        ],
        mistake: '用放入石頭後的水深計算石頭的體積。',
        rubric: twoSteps
      }
    ));
  }),
  q('e-plane-r1', 'reason', ['S-5-6'], '長方體中面和面、面和邊的關係', rng => {
    const f = rng.pick(['上面', '下面', '前面', '後面', '左面', '右面']), across = {上面: '下面', 下面: '上面', 前面: '後面', 後面: '前面', 左面: '右面', 右面: '左面'}[f];
    const missed = t => t.includes('條邊') ? `把${f}和${across}四周的邊也算進去，或只數看得見的邊。` : '把相鄰的面和相對的面弄混。';
    const [text, right, why] = rng.pick([[`有 4 個面和${f}互相垂直`, true, `和${f}相鄰的 4 個面都和它垂直`], [`只有 2 個面和${f}互相垂直`, false, `和${f}相鄰的面有 4 個，都和它垂直`], [`只有 1 個面和${f}互相平行`, true, `只有相對的${across}和它平行`], [`有 2 個面和${f}互相平行`, false, `只有相對的${across}和它平行，${f}不算自己`], [`有 4 條邊和${f}互相垂直`, true, `${f}的 4 個頂點各連著 1 條和它垂直的邊`], [`有 8 條邊和${f}互相垂直`, false, `和${f}垂直的邊只有連接${f}和${across}的 4 條`], [`${f}和${across}互相垂直`, false, `${f}和${across}是相對的面，互相平行`], [`${f}和${across}互相平行`, true, `相對的兩個面之間，距離處處一樣`]]);
    return only({...claim(rng.pick(KIDS), `在長方體中，${text}。`, right, [`${why}。`], missed(text)), accepts: '畫圖、用盒子比畫或寫字說明都可以。'});
  }),
];
