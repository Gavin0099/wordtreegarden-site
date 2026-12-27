// 四年級題型：分數、小數、規律與統計。每個主題各自一段，寫法見 docs/math-300/CONTRACT.md。
import {template, only, pictured, group, numberItem, wordItem, numbersItem, verticalItem, choiceItem, fracItem, decimalItem, drawItem, dec, F, until, sum, range, whole, steps, twoSteps, KIDS} from './math-kit.js';

const q = (id, evidence, build, codes = null) => template(id, id.slice(0, id.lastIndexOf('-')), {b: 'basic', a: 'applied', d: 'data', r: 'reason'}[id.split('-').at(-1)[0]], evidence, build, codes);
// A kind whose questions changed after release gets the next version.
const revised = (version, ...rest) => ({...q(...rest), version});
const claim = (who, text, right, solution, mistake, accepts = '寫字、寫算式或畫圖說明都可以。') => choiceItem(`${who}說：「${text}」說得對嗎？圈起來，再寫出理由。`, ['對', '不對'], [right ? 0 : 1], {explain: true, solution, mistake, accepts, work: 'small'});
const table = (head, rows) => ({type: 'table', head, rows});

// d-frac
const dFrac = (() => {
  const fracData = (rng, max = 20) => {
    const d = rng.int(3, max);
    const w = rng.int(1, 5);
    const n = rng.int(1, d - 1);
    return {d, w, n, improper: w * d + n};
  };

  const TEMPLATES = [
    q('d-frac-b1', '把假分數化成帶分數', rng => {
      const {d, w, n, improper} = fracData(rng, 9);
      return only(fracItem(
        `把 ${F(improper, d)} 化成帶分數，分母保持 ${d}。`,
        'mixed', {whole: w, numerator: n, denominator: d}, '', {
          solution: [`${improper} ÷ ${d} ＝ ${w} 餘 ${n}。`, `所以是 ${F(n, d, w)}。`],
          mistake: '把餘數當成分母，或忘記寫整數部分。',
          accepts: `答案寫成 ${F(n, d, w)}，分母保持 ${d}。`,
          work: 'small'
        }
      ));
    }),

    q('d-frac-b2', '把帶分數化成假分數', rng => {
      const {d, w, n, improper} = fracData(rng);
      return only(fracItem(
        `把 ${F(n, d, w)} 化成假分數。`, 'fraction',
        {numerator: improper, denominator: d}, '', {
          solution: [
            `${w} 個 1 是 ${w * d} 個 ${F(1, d)}。`,
            `合起來是 ${improper} 個 ${F(1, d)}，所以是 ${F(improper, d)}。`
          ],
          mistake: '只把整數部分和分子相加。',
          accepts: `寫成 ${F(improper, d)}，分母保持 ${d}。`,
          work: 'small'
        }
      ));
    }),

    q('d-frac-b3', '判斷真分數和假分數', rng => {
      const d = rng.int(3, 20);
      const kind = rng.pick(['小於', '等於', '大於']);
      const value = kind === '小於' ? rng.int(1, d - 1)
        : kind === '等於' ? d : rng.int(d + 1, d * 2);
      const proper = kind === '小於';
      return only(choiceItem(
        `${F(value, d)} 是哪一種分數？`, ['真分數', '假分數'],
        [proper ? 0 : 1], {
          solution: [`分子 ${value} ${kind}分母 ${d}，是${proper ? '真分數' : '假分數'}。`],
          mistake: '以為分子等於分母時不是假分數，或只看分子是不是大於 1。'
        }
      ));
    }),

    q('d-frac-b4', '把假分數化成整數', rng => {
      const d = rng.int(2, 9);
      const w = rng.int(1, 8);
      const numerator = d * w;
      return only(numberItem(
        `${F(numerator, d)} 等於多少？`, w, '', {
          solution: [`${d} 個 ${F(1, d)} 是 1。`, `${numerator} ÷ ${d} ＝ ${w}，所以是 ${w}。`],
          mistake: '把分子直接當成整數。',
          work: 'small'
        }
      ));
    }),

    q('d-frac-a1', '把測量結果改寫成帶分數', rng => {
      const {d, w, n, improper} = fracData(rng, 9);
      const [thing, unit, measure] = rng.pick([
        ['緞帶', '公尺', '長'],
        ['繩子', '公尺', '長'],
        ['布', '公尺', '長'],
        ['水', '公升', '有']
      ]);
      const who = rng.pick(KIDS);
      return only(fracItem(
        `${who}量得${thing}${measure} ${F(improper, d)} ${unit}。把測量結果改寫成帶分數，分母保持 ${d}，是幾${unit}？`,
        'mixed', {whole: w, numerator: n, denominator: d}, unit, {
          rubric: steps, work: 'large', equation: true,
          solution: [`${improper} ÷ ${d} ＝ ${w} 餘 ${n}。`, `所以是 ${F(n, d, w)} ${unit}。`],
          mistake: '把餘數當成分母，或把整數部分和分子寫反。',
          accepts: `可以用算式、畫圖或文字說明；答案寫成 ${F(n, d, w)} ${unit}。`
        }
      ));
    }),

    q('d-frac-a2', '比較同分母的生活測量結果', rng => {
      const d = rng.int(4, 20);
      const [a, b] = rng.sample(range(1, d - 1), 2);
      const [x, y] = rng.sample(KIDS, 2);
      const [activity, unit] = rng.pick([
        ['的緞帶長', '公尺'], ['的繩子長', '公尺'],
        ['的紙條長', '公尺'], ['的彩帶長', '公尺']
      ]);
      return only(choiceItem(
        `${x}${activity} ${F(a, d)} ${unit}，${y}${activity} ${F(b, d)} ${unit}。誰的比較長？圈起來，再說明理由。`,
        [x, y], [a > b ? 0 : 1], {
          explain: true, rubric: steps, work: 'large',
          solution: [
            `分母相同，${a} 和 ${b} 中，${Math.max(a, b)} 較大。`,
            `${a > b ? x : y}的比較長。`
          ],
          mistake: '分母相同時，選了分子較小的人。',
          accepts: '可以用算式、畫圖或文字說明比較的方法。'
        }
      ));
    }),

    q('d-frac-a3', '決定是否需要另一個容器', rng => {
      const d = rng.int(3, 9);
      const w = rng.int(1, 3);
      const n = rng.int(1, d - 1);
      const count = w * d + n;
      const who = rng.pick(KIDS);
      const material = rng.pick(['果汁', '豆漿', '茶', '水']);
      return only(numberItem(
        `${who}準備了 ${count} 杯${material}，每杯是 ${F(1, d)} 公升。每個容器最多裝 1 公升。全部裝完，至少需要幾個這樣的容器？`,
        w + 1, '個', {
          rubric: steps, equation: true, work: 'large',
          solution: [
            `${count} ÷ ${d} ＝ ${w} 餘 ${n}，可以裝滿 ${w} 個容器，還剩 ${n} 杯。`,
            `剩下的也需要一個容器，所以至少需要 ${w + 1} 個容器。`
          ],
          mistake: '只算裝滿的容器，忘了剩下的也需要容器。',
          accepts: '可以用算式、畫圖或文字說明。'
        }
      ));
    }),

    revised(2, 'd-frac-d1', '判讀數線並比較帶分數', rng => {
      const d = rng.int(3, 5);
      const w = rng.int(1, 4);
      const [a, b] = rng.sample(range(1, d - 1), 2);
      const figure = {
        type: 'numberline', ticks: d, width: 70,
        labels: [{at: 0, text: String(w)}, {at: d, text: String(w + 1)}],
        marks: [{at: a, text: '甲'}, {at: b, text: '乙'}]
      };
      return pictured(figure, choiceItem(
        '數線上，甲和乙哪一個位置表示的數比較大？圈起來，再說明理由。',
        ['甲', '乙'], [a > b ? 0 : 1], {
          explain: true, work: 'small',
          solution: [
            `${w} 到 ${w + 1} 平分成 ${d} 格。甲是 ${F(a, d, w)}，乙是 ${F(b, d, w)}。`,
            `整數部分和分母相同，${Math.max(a, b)} 較大，所以${a > b ? '甲' : '乙'}表示的數比較大。`
          ],
          mistake: '把刻度線的條數當成平分的格數，或只看箭頭名稱。',
          accepts: '可以讀出兩個數再比較，也可以說明數線上右邊的數較大。'
        }
      ));
    }),

    q('d-frac-d2', '從表格找出符合兩個條件的分數', rng => {
      const d = rng.int(5, 20);
      const target = rng.int(2, d - 2);
      const values = rng.shuffle([
        target,
        target - 1,
        target + 1,
        rng.pick(range(1, d - 1).filter(v => v !== target && v !== target - 1 && v !== target + 1))
      ]);
      const names = rng.sample(KIDS, 4);
      const answer = values.indexOf(target);
      const rows = rng.shuffle(names.map((name, i) => [name, F(values[i], d)]));
      return pictured(table(['姓名', '已讀頁數占整本書的幾分之幾'], rows),
        choiceItem(
          `表中哪一人的閱讀進度比 ${F(target - 1, d)} 多，又比 ${F(target + 1, d)} 少？`,
          names, [answer], {
            solution: [
              `分母相同，分子要比 ${target - 1} 大，又比 ${target + 1} 小，只能是 ${target}。`,
              `表中是${names[answer]}。`
            ],
            mistake: '把剛好等於其中一個界線的進度也算進去。',
            work: 'small'
          }
        )
      );
    }),

    q('d-frac-d3', '從圖中連結假分數和整數', rng => {
      const d = rng.int(2, 8);
      const w = rng.int(1, 2);
      const n = w * d;
      const other = until(() => rng.int(1, 3 * d - 1), v => v !== n && v % d !== 0), first = rng.pick([true, false]);
      const figure = {
        type: 'fractionbars',
        items: [
          {label: '甲', wholes: 3, of: d, shaded: first ? n : other},
          {label: '乙', wholes: 3, of: d, shaded: first ? other : n}
        ]
      };
      return pictured(figure, numberItem(
        '每一條長條代表 1。甲、乙之中，有一個的塗色部分剛好可以用整數表示。這個整數是幾？',
        w, '', {
          solution: [`每 ${d} 格合成 1。`, `${first ? '甲' : '乙'}塗了 ${n} 格，合成 ${w} 個 1；${first ? '乙' : '甲'}塗了 ${other} 格，不能剛好合成幾個 1。`],
          mistake: '把塗色的小格數直接當成整數。',
          work: 'small'
        }
      ));
    }),

    q('d-frac-r1', '檢查帶分數化成假分數的常見錯誤', rng => {
      const {d, w, n, improper} = fracData(rng);
      const right = rng.pick([true, false]);
      const shown = right ? improper : w + n;
      return only(claim(
        rng.pick(KIDS), `${F(n, d, w)} 可以寫成 ${F(shown, d)}。`, right,
        [
          `${w} 個 1 是 ${w * d} 個 ${F(1, d)}。`,
          `再合起來是 ${improper} 個 ${F(1, d)}，所以是 ${F(improper, d)}。`
        ],
        '把整數部分直接加到分子，忘記先換成同分母的分數。'
      ));
    }),

    q('d-frac-r2', '依多個條件找分數', rng => {
      const d = rng.int(5, 20);
      const n = rng.pick(range(4, d - 1).filter(v => v % 2 === 0));
      const lower = n - 2;
      return only(fracItem(
        `找一個分母是 ${d} 的真分數。它比 ${F(lower, d)} 大，又比 ${F(n + 1, d)} 小，分子是雙數。這個分數是多少？`,
        'fraction', {numerator: n, denominator: d}, '', {
          solution: [
            `分子比 ${lower} 大，又比 ${n + 1} 小，可能是 ${n - 1} 或 ${n}。`,
            `${n} 是雙數，所以答案是 ${F(n, d)}。`
          ],
          mistake: '只看大小，沒有檢查分子是不是雙數。',
          accepts: `分母要是 ${d}，答案是 ${F(n, d)}。`,
          work: 'small'
        }
      ));
    }),

    q('d-frac-r3', '依照分裝結果倒推原來的數量', rng => {
      const d = rng.int(3, 20);
      const w = rng.int(1, 5);
      const n = rng.int(1, d - 1);
      const who = rng.pick(KIDS);
      const [thing, unit] = rng.pick([
        ['果汁', '公升'], ['豆漿', '公升'], ['茶', '公升'], ['水', '公升']
      ]);
      return only(numberItem(
        `${who}把${thing}分裝成每杯 ${F(1, d)} ${unit}。裝滿 ${w} 杯後，還剩 ${F(n, d)} ${unit}。原來的${thing}是幾個 ${F(1, d)} ${unit}？`,
        w + n, '個', {
          solution: [
            `裝滿的 ${w} 杯是 ${w} 個 ${F(1, d)} ${unit}。`,
            `剩下的 ${F(n, d)} ${unit} 是 ${n} 個 ${F(1, d)} ${unit}。`,
            `原來共有 ${w} ＋ ${n} ＝ ${w + n} 個。`
          ],
          mistake: '只算裝滿的杯數，忘記把剩下的量也算進去。',
          work: 'small'
        }
      ));
    })
  ];
  return TEMPLATES;
})();

// d-fracadd
const dFracadd = (() => {
  const TEMPLATES = [
    q('d-fracadd-b1', '計算同分母分數加法', rng => {
      const {d, a, b} = until(
        () => ({d: rng.int(5, 20), a: rng.int(1, 9), b: rng.int(1, 9)}),
        v => v.a < v.d && v.b < v.d && v.a + v.b < v.d
      );
      return only(fracItem(`${F(a, d)} ＋ ${F(b, d)} ＝多少？分母不變。`, 'fraction',
        {numerator: a + b, denominator: d}, '', {
          solution: [`${a} 個 ${F(1, d)} 加上 ${b} 個 ${F(1, d)}，是 ${a + b} 個 ${F(1, d)}。`, `${F(a, d)} ＋ ${F(b, d)} ＝ ${F(a + b, d)}。`],
          mistake: '把分子和分母分別相加。',
          accepts: '分母用題目給的數，不約分。',
          work: 'small'
        }));
    }),

    q('d-fracadd-b2', '計算同分母分數減法', rng => {
      const d = rng.int(4, 20), a = rng.int(2, d - 1), b = rng.int(1, a - 1);
      return only(fracItem(`${F(a, d)} － ${F(b, d)} ＝多少？分母不變。`, 'fraction',
        {numerator: a - b, denominator: d}, '', {
          solution: [`${a} 個 ${F(1, d)} 減去 ${b} 個 ${F(1, d)}，剩下 ${a - b} 個 ${F(1, d)}。`, `${F(a, d)} － ${F(b, d)} ＝ ${F(a - b, d)}。`],
          mistake: '把分母也相減。',
          accepts: '分母用題目給的數，不約分。',
          work: 'small'
        }));
    }),

    q('d-fracadd-b3', '計算分數的整數倍', rng => {
      const {d, a, k} = until(
        () => ({d: rng.int(3, 20), a: rng.int(1, 9), k: rng.int(2, 6)}),
        v => v.a < v.d && v.a * v.k < v.d
      );
      return only(fracItem(`${F(a, d)} 的 ${k} 倍是多少？分母不變。`, 'fraction',
        {numerator: a * k, denominator: d}, '', {
          solution: [`${F(a, d)} 的 ${k} 倍是 ${a * k} 個 ${F(1, d)}。`, `${F(a, d)} × ${k} ＝ ${F(a * k, d)}。`],
          mistake: '分子和分母都乘以整數。',
          accepts: '分母用題目給的數，不約分。',
          work: 'small'
        }));
    }),

    q('d-fracadd-b4', '計算帶分數加法', rng => {
      const d = rng.int(4, 20), w = rng.int(1, 4), x = rng.int(1, 4);
      const mode = rng.pick(['進位', '不進位', '剛好']);
      const {a, b} = until(
        () => ({a: rng.int(1, d - 1), b: rng.int(1, d - 1)}),
        v => mode === '進位' ? v.a + v.b > d
          : mode === '不進位' ? v.a + v.b < d
          : v.a + v.b === d
      );
      const n = a + b, carry = n >= d ? 1 : 0, rest = n % d;
      const prompt = `${F(a, d, w)} ＋ ${F(b, d, x)} ＝多少？${rest ? '用帶分數表示，分母不變。' : '用整數表示。'}`;
      const extra = {
        solution: [
          `整數部分相加是 ${w + x}，分數部分相加是 ${F(n, d)}。`,
          rest
            ? `${carry ? `${F(n, d)} 是 ${F(rest, d, 1)}，` : ''}合起來是 ${F(rest, d, w + x + carry)}。`
            : `${F(n, d)} 是 1，合起來是 ${w + x + 1}。`
        ],
        mistake: carry ? '分數部分滿 1 時，忘了加到整數部分。' : '把分母也相加。',
        work: 'small'
      };
      return only(rest
        ? fracItem(prompt, 'mixed', {whole: w + x + carry, numerator: rest, denominator: d}, '', {
            ...extra, accepts: '用帶分數表示，分母用題目給的數，不約分。'
          })
        : numberItem(prompt, w + x + 1, '', extra));
    }),

    q('d-fracadd-b5', '計算需要退位的帶分數減法', rng => {
      const d = rng.int(4, 20), a = rng.int(1, d - 2), b = rng.int(a + 1, d - 1);
      const w = rng.int(2, 5), x = rng.int(1, w - 1), n = d + a - b;
      const resultWhole = w - x - 1;
      const prompt = `${F(a, d, w)} － ${F(b, d, x)} ＝多少？分母不變${resultWhole ? '，用帶分數表示' : ''}。`;
      const extra = {
        solution: [
          `從 ${w} 拿出 1，和 ${F(a, d)} 合起來是 ${F(d + a, d)}。`,
          `整數部分剩下 ${w - 1}；減去 ${F(b, d, x)}，得到 ${resultWhole ? F(n, d, resultWhole) : F(n, d)}。`
        ],
        mistake: '分數部分不夠減時，直接用較大的分子減較小的分子。',
        accepts: resultWhole ? '用帶分數表示，分母用題目給的數，不約分。' : '分母用題目給的數，不約分。',
        work: 'small'
      };
      return only(fracItem(prompt, resultWhole ? 'mixed' : 'fraction',
        resultWhole ? {whole: resultWhole, numerator: n, denominator: d} : {numerator: n, denominator: d},
        '', extra));
    }),

    q('d-fracadd-b6', '計算整數與分數的加減', rng => {
      const d = rng.int(3, 20), a = rng.int(1, d - 1), w = rng.int(2, 6);
      const add = rng.pick([true, false]);
      const n = add ? a : d - a, resultWhole = add ? w : w - 1;
      return only(fracItem(`${w} ${add ? '＋' : '－'} ${F(a, d)} ＝多少？用帶分數表示，分母不變。`,
        'mixed', {whole: resultWhole, numerator: n, denominator: d}, '', {
          solution: add
            ? [`${w} 加上 ${F(a, d)}，是 ${F(a, d, w)}。`]
            : [`從 ${w} 拿出 1，換成 ${F(d, d)}。`, `${F(d, d)} － ${F(a, d)} ＝ ${F(n, d)}，所以是 ${F(n, d, resultWhole)}。`],
          mistake: add ? '把整數加到分母。' : '減去分數時忘了從整數拿出 1。',
          accepts: '用帶分數表示，分母用題目給的數，不約分。',
          work: 'small'
        }));
    }),

    q('d-fracadd-b7', '計算結果大於 1 的分數整數倍', rng => {
      const {d, a, k} = until(
        () => ({d: rng.int(4, 20), a: rng.int(1, 19), k: rng.int(2, 5)}),
        v => v.a < v.d && v.a * v.k > v.d && v.a * v.k % v.d !== 0
      );
      const n = a * k, w = Math.floor(n / d), rest = n % d;
      return only(fracItem(`${F(a, d)} 的 ${k} 倍是多少？用帶分數表示，分母不變。`,
        'mixed', {whole: w, numerator: rest, denominator: d}, '', {
          solution: [`${F(a, d)} × ${k} ＝ ${F(n, d)}。`, `${F(n, d)} ＝ ${F(rest, d, w)}。`],
          mistake: '分子乘以整數後，忘了換成帶分數。',
          accepts: '用帶分數表示，分母用題目給的數，不約分。',
          work: 'small'
        }));
    }),

    q('d-fracadd-a1', '合併兩段長度', rng => {
      const {d, a, b} = until(
        () => ({d: rng.int(5, 20), a: rng.int(1, 9), b: rng.int(1, 9)}),
        v => v.a < v.d && v.b < v.d && v.a + v.b < v.d
      );
      const material = rng.pick(['緞帶', '繩子', '紙條', '毛線']);
      return only(fracItem(`${rng.pick(KIDS)}有兩段${material}，分別長 ${F(a, d)} 公尺和 ${F(b, d)} 公尺。兩段合起來長幾公尺？分母不變。`, 'fraction',
        {numerator: a + b, denominator: d}, '公尺', {
          equation: true, rubric: steps, work: 'large',
          solution: [`把兩段長度相加：${F(a, d)} ＋ ${F(b, d)} ＝ ${F(a + b, d)}。`],
          mistake: '把分母也加起來。',
          accepts: '可用算式、畫圖或文字表示；答案分母用題目給的數，不約分。'
        }));
    }),

    q('d-fracadd-a2', '用加減計算最後的水量', rng => {
      const {d, a, b, c} = until(
        () => ({d: rng.int(6, 20), a: rng.int(2, 19), b: rng.int(1, 18), c: rng.int(1, 18)}),
        v => v.a < v.d && v.b < v.a && v.c < v.d && v.a - v.b + v.c < v.d
      );
      const liquid = rng.pick(['水', '果汁', '豆漿', '牛奶']);
      return only(fracItem(`${rng.pick(KIDS)}在容量 1 公升的瓶子裡裝了 ${F(a, d)} 公升${liquid}，先倒出 ${F(b, d)} 公升，再加入 ${F(c, d)} 公升。瓶中最後有幾公升${liquid}？分母不變。`,
        'fraction', {numerator: a - b + c, denominator: d}, '公升', {
          equation: true, rubric: twoSteps, work: 'large',
          solution: [
            `倒出後剩下 ${F(a, d)} － ${F(b, d)} ＝ ${F(a - b, d)} 公升。`,
            `再加入後有 ${F(a - b, d)} ＋ ${F(c, d)} ＝ ${F(a - b + c, d)} 公升。`
          ],
          mistake: '倒出和加入的量都用減法計算。',
          accepts: '可用算式、畫圖或文字表示；答案分母用題目給的數，不約分。'
        }));
    }),

    q('d-fracadd-d1', '從表中合併兩項資料再比較', rng => {
      const {d, a, b, c} = until(
        () => ({d: rng.int(7, 20), a: rng.int(1, 19), b: rng.int(1, 19), c: rng.int(1, 19)}),
        v => v.a < v.d && v.b < v.d && v.c < v.d &&
          v.a + v.c < v.d && v.a + v.c > v.b &&
          new Set([v.a, v.b, v.c]).size === 3 &&
          v.b !== v.a + v.c &&
          ![v.a, v.b, v.c].includes(v.a + v.c - v.b)
      );
      return pictured(table(['時間', '澆花用水'], [
        ['上午', `${F(a, d)} 公升`],
        ['下午', `${F(b, d)} 公升`],
        ['晚上', `${F(c, d)} 公升`]
      ]), fracItem('表中記錄三個時段澆花的用水量。上午和晚上合起來，比下午多用幾公升？分母不變。',
        'fraction', {numerator: a + c - b, denominator: d}, '公升', {
          equation: true, work: 'large',
          solution: [
            `上午和晚上合起來：${F(a, d)} ＋ ${F(c, d)} ＝ ${F(a + c, d)} 公升。`,
            `再減去下午的用水量：${F(a + c, d)} － ${F(b, d)} ＝ ${F(a + c - b, d)} 公升。`
          ],
          mistake: '只比較上午和下午，忘了加上晚上的用水量。',
          accepts: '分母用題目給的數，不約分。'
        }));
    }),

    q('d-fracadd-d2', '讀取分數圖並比較長度差', rng => {
      const {d, a, b, c} = until(
        () => {
          const d = rng.int(5, 12), a = rng.int(2, d - 1), b = rng.int(1, a - 1);
          return {d, a, b, c: rng.int(1, d - 1)};
        },
        v => v.c !== v.a - v.b
      );
      return pictured({type: 'fractionbars', items: [
        {label: '甲', wholes: 1, of: d, shaded: a},
        {label: '乙', wholes: 1, of: d, shaded: b},
        {label: '丙', wholes: 1, of: d, shaded: c}
      ]}, fracItem('每條長條代表 1 公尺。甲的灰色部分比乙的灰色部分長幾公尺？分母用每條平分的份數。',
        'fraction', {numerator: a - b, denominator: d}, '公尺', {
          equation: true, work: 'large',
          solution: [`每條平分成 ${d} 份，甲有 ${a} 份，乙有 ${b} 份。`, `${F(a, d)} － ${F(b, d)} ＝ ${F(a - b, d)}。`],
          mistake: '把分母也相減。',
          accepts: '分母用每條平分的份數，不約分。'
        }));
    }),

    q('d-fracadd-r1', '檢查分母相加的錯誤', rng => {
      const {d, a, b} = until(
        () => ({d: rng.int(4, 20), a: rng.int(1, 9), b: rng.int(1, 9)}),
        v => v.a < v.d && v.b < v.d && v.a + v.b < v.d
      );
      const right = rng.pick([true, false]);
      return only(claim(rng.pick(KIDS),
        `${F(a, d)} ＋ ${F(b, d)} ＝ ${right ? F(a + b, d) : F(a + b, 2 * d)}`,
        right,
        [`每一份都是 ${F(1, d)}，合起來有 ${a + b} 份。`, `所以結果是 ${F(a + b, d)}。`],
        '以為相加時分母也要相加。',
        '用文字、算式或畫圖說明每一份的大小與份數都可以。'));
    }),

    q('d-fracadd-r2', '從最後的水量倒推原來的水量', rng => {
      const {d, original, added, poured} = until(
        () => ({
          d: rng.int(7, 20),
          original: rng.int(2, 19),
          added: rng.int(1, 9),
          poured: rng.int(1, 9)
        }),
        v => v.original < v.d && v.added < v.d && v.poured < v.d &&
          v.original + v.added < v.d &&
          v.poured < v.original + v.added &&
          v.added !== v.poured
      );
      const final = original + added - poured;
      const liquid = rng.pick(['水', '果汁', '豆漿', '牛奶']);
      return only(fracItem(`${rng.pick(KIDS)}的瓶中原有一些${liquid}。加入 ${F(added, d)} 公升，又倒出 ${F(poured, d)} 公升，最後有 ${F(final, d)} 公升。原來有幾公升？分母不變。`,
        'fraction', {numerator: original, denominator: d}, '公升', {
          solution: [
            `倒出前有 ${F(final, d)} ＋ ${F(poured, d)} ＝ ${F(final + poured, d)} 公升。`,
            `加入前有 ${F(final + poured, d)} － ${F(added, d)} ＝ ${F(original, d)} 公升。`
          ],
          mistake: '倒推時仍依照原來的順序，先加上加入的量。',
          accepts: '可用算式、畫圖或文字說明；答案分母用題目給的數，不約分。',
          work: 'large'
        }));
    }),

    q('d-fracadd-r3', '比較兩種方案的長度', rng => {
      const same = rng.pick([true, false]);
      const {d, a, b, c, k} = until(
        () => ({
          d: rng.int(8, 20),
          a: rng.int(1, 9),
          b: rng.int(1, 9),
          c: rng.int(1, 9),
          k: rng.int(2, 3)
        }),
        v => v.a < v.d && v.b < v.d && v.c < v.d &&
          v.a + v.b < v.d && v.c * v.k < v.d &&
          (same ? v.a + v.b === v.c * v.k : v.a + v.b !== v.c * v.k)
      );
      return only(choiceItem(
        `甲方案用兩段紙條，長分別是 ${F(a, d)} 公尺和 ${F(b, d)} 公尺。乙方案用 ${k} 段紙條，每段長 ${F(c, d)} 公尺。兩個方案用的紙條一樣長嗎？圈起來，再寫出理由。`,
        ['一樣長', '不一樣長'], [same ? 0 : 1], {
          explain: true,
          solution: [
            `甲方案：${F(a, d)} ＋ ${F(b, d)} ＝ ${F(a + b, d)} 公尺。`,
            `乙方案：${F(c, d)} × ${k} ＝ ${F(c * k, d)} 公尺。`,
            same ? '兩個結果相同，所以一樣長。' : '兩個結果不同，所以不一樣長。'
          ],
          mistake: '比較乙方案時，只算一段紙條的長度。',
          accepts: '圈選、打勾或寫出選項都可以；理由可用文字、算式或畫圖。',
          work: 'small'
        }));
    })
  ];
  return TEMPLATES;
})();

// d-eqfrac
const dEqfrac = (() => {
  const TEMPLATES = [
    q('d-eqfrac-b1', '找出等值分數的分子', rng => {
      const d = rng.int(2, 9);
      const k = rng.int(2, Math.floor(20 / d));
      const n = rng.int(1, d - 1);
      return only(numberItem(
        `一個分數和 ${F(n, d)} 一樣大，分母是 ${d * k}。這個分數的分子是多少？`,
        n * k, '',
        {
          solution: [
            `分母 ${d} 乘以 ${k} 變成 ${d * k}。`,
            `分子也乘以 ${k}：${n} × ${k} ＝ ${n * k}。`
          ],
          mistake: n * k === n + k
            ? `分母變大後，分子仍寫成 ${n}。`
            : '分母乘以一個數，分子卻加上同一個數。',
          work: 'small'
        }
      ));
    }),

    q('d-eqfrac-b2', '比較簡單異分母分數', rng => {
      const d = rng.int(2, 9);
      const k = rng.int(2, Math.floor(20 / d));
      const n = rng.int(1, d - 1);
      const relation = rng.pick(['＞', '＜', '＝']);
      const target = n * k;
      const m = relation === '＝'
        ? target
        : relation === '＞'
          ? rng.int(1, target - 1)
          : rng.int(target + 1, d * k - 1);
      const options = ['＞', '＜', '＝'];
      return only(choiceItem(
        `${F(n, d)} ○ ${F(m, d * k)}，○裡應該填入哪個符號？`,
        options, [options.indexOf(relation)],
        {
          solution: [
            `${F(n, d)} ＝ ${F(target, d * k)}。`,
            `比較分子，${F(n, d)} ${relation} ${F(m, d * k)}。`
          ],
          mistake: '分母不同時，直接比較分子。',
          work: 'small'
        }
      ));
    }),

    q('d-eqfrac-b3', '把分母是 100 的分數寫成小數', rng => {
      const n = rng.int(1, 99);
      return only(decimalItem(
        `把 ${F(n, 100)} 寫成小數。`,
        dec(n, 2), '',
        {
          solution: [`${F(n, 100)} 是 ${n} 個 0.01，寫成 ${dec(n, 2)}。`],
          mistake: n < 10
            ? '漏寫十分位的 0。'
            : '把百分位的數誤當成十分位的數。',
          work: 'small'
        }
      ));
    }),

    q('d-eqfrac-a1', '解決不同分法的長度合計問題', rng => {
      const {d, k, n, m} = until(() => {
        const d = rng.int(2, 8);
        const k = rng.int(2, Math.floor(20 / d));
        const n = rng.int(1, d - 1);
        return {d, k, n, m: rng.int(1, d * k - n * k)};
      }, v => v.m !== v.n * v.k);
      const thing = rng.pick(['緞帶', '繩子', '紙帶', '布條']);
      const who = rng.pick(KIDS);
      return only(fracItem(
        `${who}剪下兩段${thing}，一段長 ${F(n, d)} 公尺，另一段長 ${F(m, d * k)} 公尺。兩段${thing}合起來長幾公尺？請用分母 ${d * k} 作答。`,
        'fraction', {numerator: n * k + m, denominator: d * k}, '公尺',
        {
          rubric: steps, equation: true, work: 'large',
          solution: [
            `${F(n, d)} ＝ ${F(n * k, d * k)}。`,
            `${F(n * k, d * k)} ＋ ${F(m, d * k)} ＝ ${F(n * k + m, d * k)}。`
          ],
          mistake: '把兩個分母直接相加。',
          accepts: `答案用分母 ${d * k} 表示；可以用算式、畫圖或文字說明。`
        }
      ));
    }),

    q('d-eqfrac-a2', '比較活動進度並求相差多少', rng => {
      const d = rng.int(2, 8);
      const k = rng.int(2, Math.floor(20 / d));
      const n = rng.int(1, d - 1);
      const m = rng.int(1, n * k - 1);
      const [first, second] = rng.sample(KIDS, 2);
      const route = rng.pick(['步道', '跑道', '登山路線', '自行車路線']);
      return only(fracItem(
        `${first}走完一條${route}全程的 ${F(n, d)}，${second}走完同一條路線全程的 ${F(m, d * k)}。${first}比${second}多走完全程的幾分之幾？請用分母 ${d * k} 作答。`,
        'fraction', {numerator: n * k - m, denominator: d * k}, '',
        {
          rubric: steps, equation: true, work: 'large',
          solution: [
            `${F(n, d)} ＝ ${F(n * k, d * k)}。`,
            `${F(n * k, d * k)} － ${F(m, d * k)} ＝ ${F(n * k - m, d * k)}。`
          ],
          mistake: '分子、分母分別相減。',
          accepts: `答案用分母 ${d * k} 表示；可以用算式、畫圖或文字說明。`
        }
      ));
    }),

    q('d-eqfrac-d1', '從表中合併用量再比較差距', rng => {
      const {d, k, n, m, other} = until(() => {
        const d = rng.int(2, 8);
        const k = rng.int(2, Math.floor(20 / d));
        const n = rng.int(1, d - 1);
        const m = rng.int(1, d * k - n * k);
        const other = rng.int(1, d * k - 1);
        return {d, k, n, m, other};
      }, v => {
        const combined = v.n * v.k + v.m;
        return combined + v.other <= v.d * v.k && combined > v.other;
      });
      const names = rng.sample(['上午', '下午', '傍晚'], 3);
      const combined = n * k + m;
      const difference = combined - other;
      const figure = table(
        ['時段', '用掉全卷的幾分之幾'],
        [[names[0], F(n, d)], [names[1], F(m, d * k)], [names[2], F(other, d * k)]]
      );
      return pictured(figure, fracItem(
        `表中記錄一卷紙帶各時段的用量。${names[0]}和${names[1]}合計用掉的紙帶，比${names[2]}多了全卷的幾分之幾？用分母 ${d * k} 作答。`,
        'fraction', {numerator: difference, denominator: d * k}, '',
        {
          solution: [
            `${names[0]}用掉 ${F(n, d)} ＝ ${F(n * k, d * k)}。`,
            `${names[0]}和${names[1]}合計 ${F(n * k, d * k)} ＋ ${F(m, d * k)} ＝ ${F(combined, d * k)}。`,
            `${F(combined, d * k)} － ${F(other, d * k)} ＝ ${F(difference, d * k)}。`
          ],
          rubric: [
            {points: 4, desc: '正確合計兩個指定時段的用量'},
            {points: 4, desc: '正確比較並求出相差多少'},
            {points: 2, desc: '用指定分母作答'}
          ],
          mistake: '只比較其中一個時段和第三個時段。',
          accepts: '可以用算式、畫圖或文字說明。',
          work: 'large'
        }
      ));
    }),

    q('d-eqfrac-d2', '判讀長條並依條件找出等值分數', rng => {
      const {d, k, n, other} = until(() => {
        const d = rng.int(3, 8);
        const k = rng.int(2, Math.floor(20 / d));
        const n = rng.int(1, d - 1);
        const other = rng.int(1, d * k - 1);
        return {d, k, n, other};
      }, v => v.n * 2 > v.d && v.other * 2 > v.d * v.k && v.other !== v.n * v.k);
      const [right, near, small] = rng.shuffle(['乙', '丙', '丁']);
      const candidates = [
        {label: right, wholes: 1, of: d * k, shaded: n * k},
        {label: near, wholes: 1, of: d * k, shaded: other},
        {label: small, wholes: 1, of: d * k, shaded: rng.int(1, Math.floor(d * k / 2))}
      ].sort((x, y) => '乙丙丁'.indexOf(x.label) - '乙丙丁'.indexOf(y.label));
      const figure = {
        type: 'fractionbars',
        items: [{label: '甲', wholes: 1, of: d, shaded: n}, ...candidates]
      };
      const options = ['乙', '丙', '丁'];
      return pictured(figure, choiceItem(
        '四個長條一樣長。在乙、丙、丁之中，找出塗色超過全長一半，而且塗色部分和甲一樣多的長條。圈起來。',
        options, [options.indexOf(right)],
        {
          solution: [
            `甲塗了 ${F(n, d)}，等於 ${F(n * k, d * k)}，超過全長的一半。`,
            `${right}塗了 ${F(n * k, d * k)}，符合兩個條件。`
          ],
          mistake: '只看塗色超過一半，沒有再和甲比較。',
          work: 'small'
        }
      ));
    }),

    q('d-eqfrac-r1', '檢查等值分數的常見錯誤', rng => {
      const {d, k, n} = until(
        () => {
          const d = rng.int(2, 8);
          const k = rng.int(2, Math.floor(20 / d));
          return {d, k, n: rng.int(1, d - 1)};
        },
        v => v.n * v.k !== v.n + v.k
      );
      const right = rng.pick([true, false]);
      const shown = right ? n * k : n + k;
      return only(claim(
        rng.pick(KIDS),
        `${F(n, d)} ＝ ${F(shown, d * k)}。`,
        right,
        [
          `分母 ${d} 乘以 ${k}，分子也要乘以 ${k}。`,
          `${F(n, d)} ＝ ${F(n * k, d * k)}，所以說得${right ? '對' : '不對'}。`
        ],
        right
          ? '只看分子和分母不同，就認為兩個分數不一樣大。'
          : '分母乘以一個數，分子卻加上同一個數。'
      ));
    }),

    q('d-eqfrac-r2', '用平分長條說明等值分數並求剩餘部分', rng => {
      const d = rng.int(2, 8);
      const k = rng.int(2, Math.floor(20 / d));
      const n = rng.int(1, d - 1);
      const thing = rng.pick(['紙帶', '緞帶', '布條', '繩子']);
      const figure = {
        type: 'fractionbars',
        items: [{label: thing, wholes: 1, of: d * k, shaded: n * k}]
      };
      return pictured(figure, numbersItem(
        `圖中塗色部分是用掉的${thing}。把每 ${k} 小格合成一大格。\n用掉全長的 ${F(n * k, d * k)}，也就是全長的（　　）分之（　　）。\n剩下全長的（　　）分之（　　）。`,
        [
          {unit: '', value: d},
          {unit: '', value: n},
          {unit: '', value: d},
          {unit: '', value: d - n}
        ],
        {
          rubric: twoSteps,
          solution: [
            `每 ${k} 小格合成一大格，全長從 ${d * k} 小格變成 ${d} 大格；塗色的 ${n * k} 小格變成 ${n} 大格。`,
            `合併前後塗色部分一樣長，所以 ${F(n * k, d * k)} ＝ ${F(n, d)}。`,
            `剩下 ${d} － ${n} ＝ ${d - n} 大格，是全長的 ${F(d - n, d)}。`
          ],
          mistake: '合併小格時，只改變分母，沒有一起改變塗色的格數。',
          accepts: '依序填入用掉部分的分母、分子，以及剩下部分的分母、分子；可以用圖或算式說明。',
          work: 'large'
        }
      ));
    }),

    q('d-eqfrac-r3', '同時依分母和大小兩個條件選分數', rng => {
      const d = rng.int(2, 8);
      const k = rng.int(2, Math.floor(20 / d));
      const n = rng.int(1, d - 1);
      const target = n * k;
      const options = rng.shuffle([
        F(target, d * k),
        F(target - 1, d * k),
        F(n, d)
      ]);
      return only(choiceItem(
        `哪個分數同時符合兩個條件？\n① 和 ${F(n, d)} 一樣大。\n② 分母是 ${d * k}。`,
        options, [options.indexOf(F(target, d * k))],
        {
          explain: true,
          solution: [
            `分母 ${d} 乘以 ${k} 得到 ${d * k}。`,
            `分子也乘以 ${k}，所以符合兩個條件的是 ${F(target, d * k)}。`
          ],
          mistake: '只看分數是否一樣大，忘了指定的分母。',
          work: 'small'
        }
      ));
    })
  ];
  return TEMPLATES;
})();

// d-dec2
const dDec2 = (() => {
  const TEMPLATES = [
    q('d-dec2-b1', '認識百分位的位值', rng => {
      const a = rng.int(1, 9), b = rng.int(1, 9), c = rng.int(0, 9);
      const n = a * 100 + b * 10 + c;
      const shown = c === 0 ? `${dec(n, 2)}0` : dec(n, 2);
      return only(decimalItem(`${shown} 的百分位數字表示多少？`, dec(c, 2), '', {
        solution: [`百分位的數字是 ${c}，表示 ${c} 個 0.01，也就是 ${dec(c, 2)}。`],
        mistake: '把十分位的數字當成百分位的數字。'
      }));
    }),
    q('d-dec2-b2', '計算二位小數加法', rng => {
      const {a, b} = until(
        () => ({a: rng.int(101, 999), b: rng.int(101, 999)}),
        v => v.a % 10 + v.b % 10 >= 10
      );
      return only(verticalItem(dec(a, 2), '+', dec(b, 2), {
        solution: ['小數點對齊，從百分位開始算。', `${dec(a, 2)} ＋ ${dec(b, 2)} ＝ ${dec(a + b, 2)}`],
        mistake: '百分位滿十時忘了進位。',
        accepts: '末尾加 0 表示相同大小的小數也算對。'
      }));
    }),
    q('d-dec2-b3', '計算二位小數減法', rng => {
      const {a, b} = until(
        () => ({a: rng.int(201, 999), b: rng.int(101, 900)}),
        v => v.a > v.b && v.a % 10 < v.b % 10
      );
      const borrow = Math.floor(a / 10) % 10 === 0
        ? '先從個位借到十分位，再從十分位借到百分位。'
        : '百分位不夠減，先從十分位借。';
      return only(verticalItem(dec(a, 2), '-', dec(b, 2), {
        solution: ['小數點對齊。', borrow, `${dec(a, 2)} － ${dec(b, 2)} ＝ ${dec(a - b, 2)}`],
        mistake: '百分位不夠減時，把兩個數字反過來減。',
        accepts: '末尾加 0 表示相同大小的小數也算對。'
      }));
    }),
    q('d-dec2-b4', '比較二位小數大小', rng => {
      const a = rng.int(101, 990);
      const b = until(() => a + rng.int(-9, 9), v => v > 0 && v !== a);
      const options = rng.shuffle([dec(a, 2), dec(b, 2)]);
      return only(choiceItem('哪個數比較大？圈起來。', options, [options.indexOf(dec(Math.max(a, b), 2))], {
        solution: ['從個位、十分位依序比較，再比較百分位；位數不同時，可以在末尾補 0。', `${dec(Math.max(a, b), 2)} 比較大。`],
        mistake: '比較到不同的數字時，把大小看反。'
      }));
    }),
    q('d-dec2-b5', '讀寫二位小數', rng => {
      const a = rng.int(1, 9), b = rng.int(0, 9), c = rng.int(1, 9);
      return only(decimalItem(`${a} 個一、${b} 個 0.1 和 ${c} 個 0.01 合起來是多少？用小數寫出來。`, dec(a * 100 + b * 10 + c, 2), '', {
        solution: [`個位寫 ${a}，十分位寫 ${b}，百分位寫 ${c}。`, `這個數是 ${dec(a * 100 + b * 10 + c, 2)}。`],
        mistake: '十分位是 0 時漏寫 0。'
      }));
    }),
    q('d-dec2-b6', '換算十分位和百分位', rng => {
      const n = rng.int(2, 99);
      return only(numberItem(`${dec(n, 1)} 裡面有幾個 0.01？`, n * 10, '個', {
        solution: [`1 個 0.1 是 10 個 0.01。`, `${dec(n, 1)} 是 ${n} 個 0.1，也就是 ${n * 10} 個 0.01。`],
        mistake: '把 0.1 的個數直接當成 0.01 的個數。'
      }));
    }),
    q('d-dec2-b7', '認識等值小數', rng => {
      const a = rng.int(1, 9), b = rng.int(1, 9);
      const base = dec(a * 10 + b, 1);
      const options = rng.shuffle([`${base}0`, dec(a * 100 + b, 2), dec(a * 10 + b + 1, 1)]);
      return only(choiceItem(`哪個數和 ${base} 一樣大？圈起來。`, options, [options.indexOf(`${base}0`)], {
        solution: [`在小數末尾加 0，大小不變。`, `${base} ＝ ${base}0。`],
        mistake: '把 0 加在十分位前面，改變了原來的位值。'
      }));
    }),
    q('d-dec2-a1', '合併兩段長度', rng => {
      const a = rng.int(105, 450), b = rng.int(105, 450);
      const thing = rng.pick(['緞帶', '繩子', '紙帶']);
      return only(decimalItem(`${rng.pick(KIDS)}把兩段${thing}接起來，接頭不重疊。第一段長 ${dec(a, 2)} 公尺，第二段長 ${dec(b, 2)} 公尺。接起來共長幾公尺？`, dec(a + b, 2), '公尺', {
        equation: true, rubric: steps, work: 'large',
        solution: [`兩段長度相加：${dec(a, 2)} ＋ ${dec(b, 2)} ＝ ${dec(a + b, 2)}。`],
        mistake: '小數點沒有對齊，導致位值不同的數字相加。'
      }));
    }),
    q('d-dec2-a2', '求剩下的容量', rng => {
      const a = rng.int(500, 800), b = rng.int(101, 200), c = rng.int(51, 150);
      const liquid = rng.pick(['水', '果汁', '茶']);
      return only(decimalItem(`大水桶裡有 ${dec(a, 2)} 公升${liquid}。${rng.pick(KIDS)}先倒出 ${dec(b, 2)} 公升，又倒出 ${dec(c, 2)} 公升。桶裡最後還有幾公升${liquid}？`, dec(a - b - c, 2), '公升', {
        equation: true, rubric: twoSteps, work: 'large',
        solution: [`第一次倒出後剩 ${dec(a, 2)} － ${dec(b, 2)} ＝ ${dec(a - b, 2)} 公升。`, `再減去第二次倒出的量：${dec(a - b, 2)} － ${dec(c, 2)} ＝ ${dec(a - b - c, 2)} 公升。`],
        mistake: '只減去第一次倒出的量，忘了第二次也倒出一些。'
      }));
    }),
    q('d-dec2-d1', '從表中合併資料再比較', rng => {
      const names = rng.sample(KIDS, 3);
      const {a, b, c} = until(
        () => ({a: rng.int(110, 180), b: rng.int(110, 180), c: rng.int(200, 280)}),
        v => v.a + v.b > v.c && new Set([v.a, v.b, v.c]).size === 3
      );
      return pictured(table(['姓名', '緞帶的長度（公尺）'], [[names[0], dec(a, 2)], [names[1], dec(b, 2)], [names[2], dec(c, 2)]]),
        decimalItem(`表中是三人的緞帶長度。${names[0]}和${names[1]}的緞帶合起來，比${names[2]}的長幾公尺？`, dec(a + b - c, 2), '公尺', {
          equation: true, rubric: twoSteps, work: 'large',
          solution: [`${names[0]}和${names[1]}合起來 ${dec(a, 2)} ＋ ${dec(b, 2)} ＝ ${dec(a + b, 2)} 公尺。`, `再比較：${dec(a + b, 2)} － ${dec(c, 2)} ＝ ${dec(a + b - c, 2)} 公尺。`],
          mistake: '只比較其中一人和第三人的距離，忘了先合併兩人的長度。'
        }));
    }),
    revised(2, 'd-dec2-d2', '在一位小數的數線上找出二位小數的位置', rng => {
      const w = rng.int(1, 30), first = rng.int(1, 6), gap = rng.int(0, 2), tenth = first + gap;
      const value = dec(w * 100 + tenth * 10 + rng.int(1, 9), 2), low = dec(w * 10 + tenth), high = dec(w * 10 + tenth + 1);
      const options = ['甲和乙之間', '乙和丙之間', '丙和丁之間'];
      return pictured({
        type: 'numberline', ticks: 10, width: 120,
        labels: [{at: 0, text: String(w)}, {at: 10, text: String(w + 1)}],
        marks: ['甲', '乙', '丙', '丁'].map((text, i) => ({at: first + i, text}))
      }, choiceItem(`數線上相鄰兩小格的距離都一樣。${value} 在哪兩個位置之間？圈起來，再寫出理由。`, options, [gap], {
        explain: true, work: 'small',
        solution: [`${w} 到 ${w + 1} 平分成 10 格，每格是 0.1。`, `${value} 比 ${low} 大，比 ${high} 小，所以在${options[gap]}。`],
        mistake: '只看小數點後面第二位，沒有先看十分位。'
      }));
    }),
    q('d-dec2-d3', '從表中選出符合條件的資料再合併', rng => {
      const names = rng.sample(KIDS, 3);
      const values = rng.shuffle([
        rng.int(101, 150),
        rng.int(151, 200),
        rng.int(40, 99)
      ]);
      const selected = values.filter(v => v > 100);
      return pictured(table(['姓名', '閱讀時間（小時）'], names.map((name, i) => [name, dec(values[i], 2)])),
        decimalItem('表中記錄三人今天的閱讀時間。讀超過 1 小時的人，合起來讀了幾小時？', dec(sum(selected), 2), '小時', {
          equation: true, rubric: twoSteps, work: 'large',
          solution: [`超過 1 小時的兩筆是 ${dec(selected[0], 2)} 和 ${dec(selected[1], 2)} 小時。`, `${dec(selected[0], 2)} ＋ ${dec(selected[1], 2)} ＝ ${dec(sum(selected), 2)} 小時。`],
          mistake: '把沒有超過 1 小時的閱讀時間也加進去。'
        }));
    }),
    q('d-dec2-r1', '檢查小數加法對位的錯誤', rng => {
      const wholePart = rng.int(1, 8), tenth = rng.int(1, 9);
      const a = wholePart * 100 + tenth * 10;
      const b = rng.int(11, 99);
      const right = rng.pick([true, false]);
      const wrong = wholePart * 100 + tenth + b;
      return only(claim(rng.pick(KIDS), `${dec(a, 2)} ＋ ${dec(b, 2)} ＝ ${dec(right ? a + b : wrong, 2)}`, right,
        [`${dec(a, 2)} 可以寫成 ${dec(a, 2)}0，小數點和相同位值要對齊。`, `${dec(a, 2)} ＋ ${dec(b, 2)} ＝ ${dec(a + b, 2)}，所以說得${right ? '對' : '不對'}。`],
        `把 ${dec(a, 2)} 誤寫成 ${dec(wholePart * 100 + tenth, 2)}，使十分位變成百分位。`));
    }),
    q('d-dec2-r2', '倒推原來的長度', rng => {
      const left = rng.int(101, 400), first = rng.int(101, 300), second = rng.int(51, 200);
      return only(decimalItem(`一條繩子先剪掉 ${dec(first, 2)} 公尺，又剪掉 ${dec(second, 2)} 公尺，剩下 ${dec(left, 2)} 公尺。原來長幾公尺？`, dec(left + first + second, 2), '公尺', {
        equation: true, rubric: twoSteps, work: 'large',
        solution: [`先把第二次剪掉的接回去：${dec(left, 2)} ＋ ${dec(second, 2)} ＝ ${dec(left + second, 2)} 公尺。`, `再接回第一次剪掉的：${dec(left + second, 2)} ＋ ${dec(first, 2)} ＝ ${dec(left + first + second, 2)} 公尺。`],
        mistake: '只把一次剪掉的長度加回去。'
      }));
    }),
    q('d-dec2-r3', '依兩個條件找出小數', rng => {
      const low = rng.int(110, 880);
      const gap = rng.int(6, 9);
      const middle = rng.int(1, gap - 1);
      const target = dec(low + middle, 2);
      const options = rng.shuffle([
        dec(low, 2),
        target,
        dec(low + gap, 2),
        dec(low + gap + rng.int(1, 5), 2)
      ]);
      return only(choiceItem(`哪個數同時比 ${dec(low, 2)} 大，又比 ${dec(low + gap, 2)} 小？圈起來。`, options, [options.indexOf(target)], {
        solution: [`要比 ${dec(low, 2)} 大，也要比 ${dec(low + gap, 2)} 小。`, `只有 ${target} 同時符合兩個條件。`],
        mistake: '只看是否比第一個數大，忘了第二個條件。',
        work: 'small'
      }));
    })
  ];
  return TEMPLATES;
})();

// d-decmul
const dDecmul = (() => {
  const dm = n => dec(n, 2);

  const TEMPLATES = [
    q('d-decmul-b1', '計算一位小數乘以一位整數', rng => {
      const a = until(() => rng.int(11, 99), n => n % 10 !== 0);
      const b = rng.int(2, 9);
      return only(decimalItem(`${dec(a, 1)} × ${b} ＝（　　）`, dec(a * b, 1), '', {
        solution: [`${a} 個 0.1 乘以 ${b} 是 ${a * b} 個 0.1。`, `答案是 ${dec(a * b, 1)}。`],
        mistake: '算出整數乘積後，忘了點上小數點。',
        work: 'small'
      }));
    }),

    q('d-decmul-b2', '用直式計算二位小數乘以整數', rng => {
      const {a, b} = until(
        () => ({a: rng.int(101, 499), b: rng.int(2, 9)}),
        v => v.a % 10 !== 0 && v.a * v.b <= 1000
      );
      return only(verticalItem(dm(a), '×', b, {
        solution: [`先算 ${a} × ${b} ＝ ${a * b}。`, `${a * b} 個 0.01 是 ${dm(a * b)}。`],
        mistake: '積的小數點只往左點一位。'
      }));
    }),

    q('d-decmul-b3', '計算小數乘以二位整數', rng => {
      const {a, b} = until(
        () => ({a: rng.int(11, 99), b: rng.int(10, 29)}),
        v => v.a % 10 !== 0 && v.a * v.b <= 1000
      );
      return only(decimalItem(`${dec(a, 1)} × ${b} ＝（　　）`, dec(a * b, 1), '', {
        solution: [`${a} × ${b} ＝ ${a * b}。`, `積是 ${dec(a * b, 1)}。`],
        mistake: '乘以十位上的數時，忘了它表示幾十。',
        work: 'large'
      }));
    }),

    q('d-decmul-b4', '計算積小於 1 的小數乘法', rng => {
      const {a, b} = until(
        () => ({a: rng.int(11, 32), b: rng.int(2, 6)}),
        v => v.a % 10 !== 0 && v.a * v.b < 100
      );
      return only(decimalItem(`${dm(a)} × ${b} ＝（　　）`, dm(a * b), '', {
        solution: [`${a} 個 0.01 乘以 ${b} 是 ${a * b} 個 0.01。`, `答案是 ${dm(a * b)}。`],
        mistake: '積不到 1，忘了在小數點前寫 0。',
        work: 'small'
      }));
    }),

    q('d-decmul-a1', '計算剪下緞帶後的剩餘長度', rng => {
      const {a, b, total} = until(
        () => ({a: rng.int(4, 18), b: rng.int(3, 8), total: rng.int(4, 16)}),
        v => v.a % 10 !== 0 && v.a * v.b < v.total * 10
      );
      const thing = rng.pick(['緞帶', '繩子', '花邊']);
      return only(decimalItem(`${rng.pick(KIDS)}有 ${total} 公尺${thing}，剪下 ${b} 段，每段長 ${dec(a, 1)} 公尺。還剩幾公尺？`, dec(total * 10 - a * b, 1), '公尺', {
        equation: true, rubric: twoSteps, work: 'large',
        solution: [`剪下 ${dec(a, 1)} × ${b} ＝ ${dec(a * b, 1)} 公尺。`, `剩下 ${total} － ${dec(a * b, 1)} ＝ ${dec(total * 10 - a * b, 1)} 公尺。`],
        mistake: '算出剪下的總長後，忘了從原長減掉。'
      }));
    }),

    q('d-decmul-a2', '計算多次倒入的水量', rng => {
      const a = until(() => rng.int(15, 75), n => n % 10 !== 0);
      const b = rng.int(3, 12);
      const spare = rng.int(2, 8);
      const container = rng.pick(['水桶', '水盆', '水壺']);
      return only(decimalItem(`${rng.pick(KIDS)}用量杯把水倒入${container}。每次倒入 ${dm(a)} 公升，共倒了 ${b} 次，每次都一樣多。旁邊還有 ${spare} 個空杯子。一共倒入幾公升水？`, dm(a * b), '公升', {
        equation: true, rubric: steps, work: 'large',
        solution: ['把每次的水量乘以次數，空杯子的個數用不到。', `${dm(a)} × ${b} ＝ ${dm(a * b)}（公升）`],
        mistake: '把旁邊空杯子的個數也算進倒水次數。'
      }));
    }),

    q('d-decmul-d1', '從表中依條件選出材料再計算', rng => {
      const names = rng.sample(['紅緞帶', '藍緞帶', '黃緞帶', '綠緞帶', '白緞帶'], 3);
      const base = rng.int(10, 30);
      const lengths = until(() => [base - rng.int(1, 6), base + rng.int(1, 5), base + rng.int(6, 10)], v => v[1] % 10 > 0);
      const b = rng.int(3, 9);
      const rows = rng.shuffle(names.map((name, i) => [name, `${dec(lengths[i], 1)} 公尺`]));
      return pictured(table(['材料', '每段長度'], rows),
        decimalItem(`${rng.pick(KIDS)}要選每段超過 ${dec(base, 1)} 公尺，而且在符合條件的材料中最短的緞帶。剪下 ${b} 段，共長幾公尺？`, dec(lengths[1] * b, 1), '公尺', {
          equation: true, work: 'large',
          solution: [`超過 ${dec(base, 1)} 公尺的有 ${dec(lengths[1], 1)} 和 ${dec(lengths[2], 1)} 公尺，較短的是 ${dec(lengths[1], 1)} 公尺。`, `${dec(lengths[1], 1)} × ${b} ＝ ${dec(lengths[1] * b, 1)}（公尺）`],
          mistake: '只選最短的緞帶，沒有檢查是否超過指定長度。'
        }));
    }),

    q('d-decmul-d2', '從表中合併兩種物品的重量', rng => {
      const names = rng.sample(['蘋果', '梨子', '芭樂', '橘子', '番茄'], 3);
      const weights = rng.sample(range(11, 45), 3), b = rng.int(2, 8);
      return pictured(table(['水果', '每袋重量'], names.map((name, i) => [name, `${dm(weights[i])} 公斤`])),
        decimalItem(`每種水果的每袋重量如表。${names[0]}和${names[1]}各有 ${b} 袋，合起來重幾公斤？`, dm((weights[0] + weights[1]) * b), '公斤', {
          equation: true, work: 'large',
          solution: [`各取一袋共重 ${dm(weights[0])} ＋ ${dm(weights[1])} ＝ ${dm(weights[0] + weights[1])} 公斤。`, `${dm(weights[0] + weights[1])} × ${b} ＝ ${dm((weights[0] + weights[1]) * b)}（公斤）`],
          mistake: '只算其中一種水果的重量。',
          accepts: '先分別算出兩種水果的重量，再相加也可以。'
        }));
    }),

    q('d-decmul-r1', '檢查小數點位置的錯誤', rng => {
      const a = until(() => rng.int(11, 99), n => n % 10 !== 0);
      const b = rng.int(2, 9), right = rng.pick([true, false]);
      const correct = dec(a * b, 1), wrong = String(a * b);
      return only(claim(rng.pick(KIDS), `${dec(a, 1)} × ${b} ＝ ${right ? correct : wrong}`, right,
        [`${a} 個 0.1 乘以 ${b} 是 ${a * b} 個 0.1，也就是 ${correct}。`, right ? '所以說得對。' : '把積當成整數，忘了點小數點。'],
        '只算整數乘積，沒有注意小數點的位置。'));
    }),

    q('d-decmul-r2', '根據用掉的長度推算段數', rng => {
      const a = until(() => rng.int(4, 20), n => n % 10 !== 0);
      const b = rng.int(3, 8), more = rng.int(2, 4);
      const thing = rng.pick(['緞帶', '繩子', '花邊']);
      return only(numberItem(`每段${thing}長 ${dec(a, 1)} 公尺。${rng.pick(KIDS)}先剪了幾段，共用掉 ${dec(a * b, 1)} 公尺；後來又剪了 ${more} 段一樣長的${thing}。一共剪了幾段？`, b + more, '段', {
        rubric: twoSteps, equation: true, work: 'large',
        solution: [`因為 ${dec(a, 1)} × ${b} ＝ ${dec(a * b, 1)}，先剪了 ${b} 段。`, `${b} ＋ ${more} ＝ ${b + more}，一共剪了 ${b + more} 段。`],
        mistake: '找出先剪的段數後，忘了加上後來剪的段數。'
      }));
    }),

    q('d-decmul-r3', '依兩個條件選出適合的倍數', rng => {
      const a = until(() => rng.int(11, 89), n => n % 10 !== 0);
      const start = rng.int(2, 6);
      const choices = [start, start + 1, start + 2, start + 3];
      const target = start + 2;
      const options = rng.shuffle(choices.map(String));
      return only(choiceItem(
        `□ 是整數。${dec(a, 1)} × □ 的積比 ${dec(a * (target - 1), 1)} 大，也比 ${dec(a * (target + 1), 1)} 小。□ 是多少？`,
        options, [options.indexOf(String(target))], {
          solution: [`積要比 ${dec(a, 1)} 的 ${target - 1} 倍大，□ 要比 ${target - 1} 大。`, `積也要比 ${target + 1} 倍小，□ 要比 ${target + 1} 小，所以 □ 是 ${target}。`],
          mistake: '只符合其中一個條件，沒有檢查另一個條件。',
          work: 'small'
        }
      ));
    })
  ];
  return TEMPLATES;
})();

// d-pattern
const dPattern = (() => {
  const TEMPLATES = [
    q('d-pattern-b1', '找出二維數表中橫向和直向的規律', rng => {
      const a = rng.int(10, 200), h = rng.int(2, 9), v = rng.int(12, 40);
      const rows = range(0, 2).map(y => range(0, 2).map(x => a + x * h + y * v));
      const answer = rows[2][2];
      return pictured(table(['', '第 1 欄', '第 2 欄', '第 3 欄'], rows.map((row, i) =>
        [`第 ${i + 1} 列`, ...row.map((n, j) => i === 2 && j === 2 ? '□' : String(n))]
      )), numberItem('每一列由左往右的變化一樣，每一欄由上往下的變化也一樣。□是多少？', answer, '', {
        solution: [`由左往右每次加 ${h}。`, `${rows[2][1]} ＋ ${h} ＝ ${answer}。`],
        mistake: '把由上往下增加的數，當成由左往右增加的數。',
        work: 'small'
      }));
    }),
    q('d-pattern-b2', '判斷奇數和偶數相加的結果', rng => {
      const a = rng.int(5, 200) * 2 + rng.int(0, 1);
      const b = rng.int(5, 200) * 2 + rng.int(0, 1);
      const odd = (a + b) % 2 === 1;
      return only(choiceItem(`${a} ＋ ${b} 的答案是奇數還是偶數？`, ['奇數', '偶數'], [odd ? 0 : 1], {
        solution: [
          `${a} 是${a % 2 ? '奇數' : '偶數'}，${b} 是${b % 2 ? '奇數' : '偶數'}。`,
          odd ? '奇數加偶數，答案是奇數。' : '兩個奇數相加或兩個偶數相加，答案都是偶數。'
        ],
        mistake: '只看其中一個數是奇數還是偶數。'
      }));
    }),
    q('d-pattern-b3', '判斷奇數和偶數相乘的結果', rng => {
      const a = rng.int(2, 14) * 2 + rng.int(0, 1);
      const b = rng.int(2, 14) * 2 + rng.int(0, 1);
      const odd = a % 2 === 1 && b % 2 === 1;
      return only(choiceItem(`${a} × ${b} 的答案是奇數還是偶數？`, ['奇數', '偶數'], [odd ? 0 : 1], {
        solution: [odd ? '兩個數都是奇數，乘積是奇數。' : '其中有偶數，乘積是偶數。'],
        mistake: odd ? '以為奇數乘奇數會變成偶數。' : '以為只要有奇數，乘積就是奇數。'
      }));
    }),
    q('d-pattern-b4', '找出遞減的數量規律', rng => {
      const d = rng.int(3, 20), a = rng.int(5, 10) * d + rng.int(1, 20);
      const row = range(0, 4).map(i => a - i * d);
      return only(numbersItem(`每次減去相同的數。填入空格：\n${row[0]}、${row[1]}、${row[2]}、（　　）、（　　）`,
        [{unit: '', value: row[3]}, {unit: '', value: row[4]}], {
          solution: [`${row[0]} － ${row[1]} ＝ ${d}，每次減 ${d}。`, `接下來是 ${row[3]}、${row[4]}。`],
          mistake: '看出每次減少的數，卻把它加到後一個數。',
          work: 'small'
        }));
    }),
    q('d-pattern-b5', '找出交替變化的規律', rng => {
      const a = rng.int(20, 150), up = rng.int(5, 15), down = rng.int(2, 4);
      const row = [a, a + up, a + up - down, a + 2 * up - down, a + 2 * up - 2 * down];
      return only(numberItem(`照「加、減、加、減」交替進行，每次加的數相同，每次減的數也相同。空格是多少？\n${row.slice(0, 4).join('、')}、（　　）`, row[4], '', {
        solution: [`先加 ${up}，再減 ${down}，交替進行。`, `${row[3]} － ${down} ＝ ${row[4]}。`],
        mistake: '每次都加相同的數，沒有注意加減交替。',
        work: 'small'
      }));
    }),
    q('d-pattern-a1', '運用排列規律推算座位數', rng => {
      const who = rng.pick(KIDS), place = rng.pick(['禮堂', '劇院', '表演廳']);
      const a = rng.int(8, 20), d = rng.int(2, 5), n = rng.int(5, 8);
      const answer = a + (n - 1) * d;
      return only(wordItem(`${who}觀察${place}的座位。第 1 排有 ${a} 個座位，往後每排比前一排多 ${d} 個。第 ${n} 排有幾個座位？`, answer, '個', {
        solution: [`從第 1 排到第 ${n} 排，增加了 ${n - 1} 次。`, `${d} × ${n - 1} ＝ ${d * (n - 1)}，一共多 ${d * (n - 1)} 個。`, `${a} ＋ ${d * (n - 1)} ＝ ${answer}。`],
        mistake: `把排數 ${n} 當成增加的次數。`
      }));
    }),
    q('d-pattern-a2', '運用數量規律安排活動', rng => {
      const who = rng.pick(KIDS), [activity, unit] = rng.pick([['摺紙鶴', '隻'], ['製作書籤', '張'], ['摺紙船', '艘']]);
      const a = rng.int(4, 15), d = rng.int(2, 5), day = rng.int(4, 7), result = a + (day - 1) * d;
      return only(wordItem(`${who}每天${activity}。第 1 天完成 ${a} ${unit}，之後每天都比前一天多完成 ${d} ${unit}。第 ${day} 天完成幾${unit}？`, result, unit, {
        solution: [`從第 1 天到第 ${day} 天，增加了 ${day - 1} 次。`, `${d} × ${day - 1} ＝ ${d * (day - 1)}，一共多 ${d * (day - 1)} ${unit}。`, `${a} ＋ ${d * (day - 1)} ＝ ${result}。`],
        mistake: '把每天完成的數量加總，求成前幾天的總數。'
      }));
    }),
    q('d-pattern-a3', '用規律求兩天合計的數量', rng => {
      const who = rng.pick(KIDS), [thing, unit, action] = rng.pick([
        ['紙盒', '個', '回收'], ['寶特瓶', '個', '回收'], ['落葉', '片', '收集']
      ]);
      const a = rng.int(8, 20), d = rng.int(2, 6), first = a + 2 * d, second = a + 3 * d;
      const unused = rng.int(5, 7);
      return only(wordItem(`${who}參加 ${unused} 天的${thing}${action}活動。第 1 天${action} ${a} ${unit}，每天比前一天多${action} ${d} ${unit}。第 3 天和第 4 天合起來${action}幾${unit}？`, first + second, unit, {
        rubric: twoSteps,
        solution: [`第 3 天比第 1 天多 ${d} × 2 ＝ ${d * 2} ${unit}，有 ${a} ＋ ${d * 2} ＝ ${first} ${unit}。`, `第 4 天有 ${first} ＋ ${d} ＝ ${second} ${unit}。`, `${first} ＋ ${second} ＝ ${first + second}。`],
        mistake: '只算出第 4 天的數量，忘了加上第 3 天。'
      }));
    }),
    q('d-pattern-d1', '由表格判讀二維數量規律並比較', rng => {
      const a = rng.int(20, 120), h = rng.int(3, 9), v = rng.int(12, 35);
      const data = range(0, 2).map(y => range(0, 2).map(x => a + y * v + x * h));
      const col = rng.int(1, 2), missing = data[1][col];
      return pictured(table(['', '第 1 欄', '第 2 欄', '第 3 欄'], data.map((r, i) =>
        [`第 ${i + 1} 排`, ...r.map((n, j) => i === 1 && j === col ? '□' : String(n))]
      )), numberItem(`表中每排由左往右每次增加一樣多，每欄由上往下每次也增加一樣多。第 2 排第 ${col + 1} 欄的數，比第 1 排同一欄的數多多少？`, v, '', {
        solution: [`由左往右每次加 ${h}，□是 ${data[1][col - 1]} ＋ ${h} ＝ ${missing}。`, `${missing} － ${data[0][col]} ＝ ${v}。`],
        mistake: '只求出□的數，沒有再求相差多少。',
        work: 'large'
      }));
    }),
    q('d-pattern-d2', '從表中選出兩組並比較規律', rng => {
      const a = rng.int(10, 80), d = rng.int(3, 12);
      const names = rng.sample(['第一組', '第二組', '第三組', '第四組'], 3);
      const starts = [a, a + rng.int(5, 10), a + rng.int(15, 25)];
      const rows = starts.map(s => [s, s + d, s + 2 * d]);
      const chosen = rng.sample([0, 1, 2], 2);
      const shown = rng.shuffle(rows.map((values, i) => ({name: names[i], values})));
      const fourth = starts.map(s => s + 3 * d);
      const answer = Math.abs(fourth[chosen[0]] - fourth[chosen[1]]);
      return pictured(table(['組別', '第 1 個', '第 2 個', '第 3 個'], shown.map(r => [r.name, ...r.values.map(String)])),
        numberItem(`${names[chosen[0]]}和${names[chosen[1]]}各照原來的規律排下去。兩組的第 4 個數相差多少？`, answer, '', {
          solution: [`每組都是每次加 ${d}。`, `兩組的第 4 個數是 ${fourth[chosen[0]]} 和 ${fourth[chosen[1]]}，相差 ${answer}。`],
          mistake: '只求出一組的第 4 個數，沒有比較兩組。',
          work: 'large'
        }));
    }),
    q('d-pattern-r1', '檢查奇數相加的常見錯誤', rng => {
      const a = rng.int(2, 100) * 2 + 1, b = rng.int(2, 100) * 2 + 1, right = rng.pick([true, false]);
      return only(claim(rng.pick(KIDS), `${a} 和 ${b} 都是奇數，所以相加的答案是${right ? '偶數' : '奇數'}。`, right,
        ['兩個奇數各有一個不能配成一對，這兩個合起來又能配成一對。', '所以奇數加奇數是偶數。'],
        '以為兩個數都是奇數，相加後也一定是奇數。'));
    }),
    q('d-pattern-r2', '從數量規律倒推並求中間的數量', rng => {
      const a = rng.int(10, 100), d = rng.int(3, 15), days = rng.int(4, 7);
      const last = a + days * d, middle = rng.int(2, days - 1), answer = a + middle * d;
      const [thing, unit] = rng.pick([['彈珠', '顆'], ['積木', '個'], ['紙卡', '張']]);
      return only(numberItem(`袋裡原來有一些${thing}。每天放入 ${d} ${unit}，放了 ${days} 天後共有 ${last} ${unit}。第 ${middle} 天放完後有幾${unit}？`, answer, unit, {
        solution: [`${days} 天放入 ${d} × ${days} ＝ ${d * days} ${unit}，原來有 ${last} － ${d * days} ＝ ${a} ${unit}。`, `前 ${middle} 天放入 ${d} × ${middle} ＝ ${d * middle} ${unit}，第 ${middle} 天放完後有 ${a} ＋ ${d * middle} ＝ ${answer} ${unit}。`],
        mistake: '求出原來的數量後，忘了加上前幾天放入的數量。',
        work: 'large'
      }));
    }),
    q('d-pattern-r3', '比較兩種延伸規律的做法', rng => {
      const a = rng.int(20, 120), d = rng.int(3, 15), n = rng.int(5, 8);
      const result = a + (n - 1) * d;
      const names = rng.sample(KIDS, 2), options = rng.shuffle(names);
      const lines = {[names[0]]: `先算 ${d} × ${n - 1}，再加 ${a}`, [names[1]]: `先算 ${d} × ${n}，再加 ${a}`};
      return only(choiceItem(`一列數的第 1 個數是 ${a}，之後每次加 ${d}。要求第 ${n} 個數。\n${options.map(name => `${name}：${lines[name]}。`).join('\n')}\n誰的做法正確？圈起來，再說明理由。`, options, [options.indexOf(names[0])], {
        explain: true,
        solution: [`從第 1 個數到第 ${n} 個數，只增加 ${n - 1} 次。`, `${names[0]}的做法正確，第 ${n} 個數是 ${result}。`],
        mistake: '把第幾個數直接當成增加的次數。',
        work: 'small'
      }));
    }),
    q('d-pattern-r4', '描述交替變化的規律', rng => {
      const a = rng.int(30, 120), up = rng.int(6, 15), down = rng.int(2, 5);
      const row = [a, a + up, a + up - down, a + 2 * up - down, a + 2 * up - 2 * down];
      const options = rng.shuffle([
        `先加 ${up}，再減 ${down}，一直交替。`,
        `先減 ${down}，再加 ${up}，一直交替。`,
        `每次都加 ${up}。`,
        `每次都減 ${down}。`
      ]);
      const correct = `先加 ${up}，再減 ${down}，一直交替。`;
      return only(choiceItem(`下面的數依固定方式變化，哪一句說明符合這列數？圈起來。\n${row.join('、')}`, options, [options.indexOf(correct)], {
        explain: true,
        solution: [`${row[0]} 到 ${row[1]} 加 ${up}，${row[1]} 到 ${row[2]} 減 ${down}。`, '後面也是先加、再減，交替進行。'],
        mistake: '只看前兩個數，以為每次都加相同的數。',
        work: 'small'
      }));
    })
  ];
  return TEMPLATES;
})();

// d-chart
const dChart = (() => {
  const chartScales = [2, 5, 10];
  const chartSubjects = [
    ['班上借書', '本'],
    ['班上回收寶特瓶', '個'],
    ['班上收集落葉', '片'],
    ['圖書館的參觀人數', '人次']
  ];
  const chartDays = ['星期一', '星期二', '星期三', '星期四'];
  const chartValues = rng => {
    const step = rng.pick(chartScales);
    const values = rng.sample(range(2, 9), 4).map(n => n * step);
    return {step, values, max: 10 * step};
  };
  const chartFigure = (type, title, unit, step, max, labels, values) => ({
    type, title, unit, step, max,
    items: labels.map((label, i) => ({label, value: values[i]}))
  });

  const TEMPLATES = [
    q('d-chart-b1', '報讀長條圖的刻度', rng => {
      const [subject, unit] = rng.pick(chartSubjects);
      const {step, values, max} = chartValues(rng);
      const i = rng.int(0, 3);
      return pictured(
        chartFigure('barchart', `四天${subject}紀錄`, unit, step, max, chartDays, values),
        numberItem(`${chartDays[i]}的數量是多少${unit}？`, values[i], unit, {
          solution: [`找到${chartDays[i]}的長條，對照刻度是 ${values[i]} ${unit}。`],
          mistake: '把一格當成 1，沒有看刻度。'
        })
      );
    }),
    q('d-chart-b2', '報讀折線圖上的數量', rng => {
      const [subject, unit] = rng.pick(chartSubjects);
      const {step, values, max} = chartValues(rng);
      const i = rng.int(0, 3);
      return pictured(
        chartFigure('linechart', `四天${subject}紀錄`, unit, step, max, chartDays, values),
        numberItem(`${chartDays[i]}的數量是多少${unit}？`, values[i], unit, {
          solution: [`找到${chartDays[i]}的點，對照刻度是 ${values[i]} ${unit}。`],
          mistake: '看錯點對應的日期或刻度。'
        })
      );
    }),
    q('d-chart-b3', '判讀長條圖的最高和最低', rng => {
      const [subject, unit] = rng.pick(chartSubjects);
      const {step, values, max} = chartValues(rng);
      const most = rng.pick([true, false]);
      const target = most ? Math.max(...values) : Math.min(...values);
      return pictured(
        chartFigure('barchart', `四天${subject}紀錄`, unit, step, max, chartDays, values),
        choiceItem(`哪一天的數量最${most ? '多' : '少'}？`, chartDays, [values.indexOf(target)], {
          solution: [`${chartDays[values.indexOf(target)]}的長條最${most ? '高' : '低'}，是 ${target} ${unit}。`],
          mistake: '把最高和最低的長條看反。'
        })
      );
    }),
    q('d-chart-a1', '依資料畫長條圖', rng => {
      const [subject, unit] = rng.pick(chartSubjects);
      const {step, values, max} = chartValues(rng);
      const who = rng.pick(KIDS);
      const figure = chartFigure('barchart', `四天${subject}紀錄`, unit, step, max, chartDays, [null, null, null, null]);
      return group(
        `${who}記錄了四天${subject}的資料。請根據表格畫長條圖。`,
        table(['日期', ...chartDays], [['數量', ...values.map(n => `${n} ${unit}`)]]),
        [drawItem('在下面的圖上，從 0 開始畫出四天的長條。', chartDays.map((day, i) => `${day}：長條畫到 ${values[i]} ${unit}`).join('；'), {
          figure,
          rubric: whole('四個長條的位置及高度都與表格相符。'),
          solution: chartDays.map((day, i) => `${day}的長條畫到 ${values[i]} ${unit}。`),
          mistake: '把每一格當成 1，或把日期的長條畫錯位置。',
          accepts: '長條的畫法或塗法不同，只要位置和高度正確都可以。',
          work: 'none'
        })]
      );
    }),
    q('d-chart-a2', '運用長條圖安排回收目標', rng => {
      const who = rng.pick(KIDS);
      const [thing, unit] = rng.pick([['寶特瓶', '個'], ['紙盒', '個'], ['鋁罐', '個']]);
      const {step, values, max} = chartValues(rng);
      const target = values[0] + values[1] + rng.int(1, 4) * step;
      return pictured(
        chartFigure('barchart', `班上四天回收${thing}紀錄`, unit, step, max, chartDays, values),
        wordItem(`${who}的班上希望星期一和星期二回收的${thing}合起來有 ${target} ${unit}，還差幾${unit}？`, target - values[0] - values[1], unit, {
          rubric: twoSteps,
          solution: [
            `星期一和星期二合起來：${values[0]} ＋ ${values[1]} ＝ ${values[0] + values[1]}（${unit}）。`,
            `${target} － ${values[0] + values[1]} ＝ ${target - values[0] - values[1]}（${unit}）。`
          ],
          mistake: '只用目標減去其中一天的數量。'
        })
      );
    }),
    q('d-chart-d1', '合併長條圖中兩項資料再比較', rng => {
      const [subject, unit] = rng.pick(chartSubjects);
      const step = rng.pick(chartScales);
      const levels = until(
        () => rng.sample(range(2, 9), 4),
        v => v[0] + v[1] > v[2]
      );
      const values = levels.map(n => n * step);
      return pictured(
        chartFigure('barchart', `四天${subject}紀錄`, unit, step, 10 * step, chartDays, values),
        numberItem(`星期一和星期二的數量合起來，比星期三多多少${unit}？`, values[0] + values[1] - values[2], unit, {
          equation: true,
          solution: [
            `星期一和星期二合起來：${values[0]} ＋ ${values[1]} ＝ ${values[0] + values[1]}。`,
            `${values[0] + values[1]} － ${values[2]} ＝ ${values[0] + values[1] - values[2]}。`
          ],
          mistake: '合計後忘了減去星期三的數量。',
          work: 'small'
        })
      );
    }),
    q('d-chart-d2', '比較折線圖中相鄰日期的變化', rng => {
      const [subject, unit] = rng.pick(chartSubjects);
      const step = rng.pick(chartScales);
      const levels = until(
        () => rng.sample(range(2, 9), 4),
        v => {
          const diffs = range(0, 2).map(i => Math.abs(v[i + 1] - v[i]));
          const largest = Math.max(...diffs);
          return diffs.filter(n => n === largest).length === 1;
        }
      );
      const values = levels.map(n => n * step);
      const diffs = range(0, 2).map(i => Math.abs(values[i + 1] - values[i]));
      const k = diffs.indexOf(Math.max(...diffs));
      const options = range(0, 2).map(i => `${chartDays[i]}和${chartDays[i + 1]}`);
      return pictured(
        chartFigure('linechart', `四天${subject}紀錄`, unit, step, 10 * step, chartDays, values),
        choiceItem(`哪相鄰兩天的數量相差最多？圈起來，並寫出相差幾${unit}。`, options, [k], {
          explain: true,
          solution: [
            `依序比較相鄰兩天，分別相差 ${diffs[0]}、${diffs[1]}、${diffs[2]} ${unit}。`,
            `${diffs[k]} 最大，所以是${chartDays[k]}和${chartDays[k + 1]}。`
          ],
          mistake: '只看最高點和最低點，沒有檢查日期是否相鄰。',
          work: 'small'
        })
      );
    }),
    q('d-chart-r1', '檢查把格數誤當數量的說法', rng => {
      const step = rng.pick(chartScales);
      const levels = rng.sample(range(2, 9), 4);
      const values = levels.map(n => n * step);
      const i = rng.int(0, 3);
      const right = rng.pick([true, false]);
      const [subject, unit] = rng.pick(chartSubjects);
      return pictured(
        chartFigure('barchart', `四天${subject}紀錄`, unit, step, 10 * step, chartDays, values),
        claim(
          rng.pick(KIDS),
          `${chartDays[i]}的長條有 ${levels[i]} 格，所以數量是 ${right ? values[i] : levels[i]} ${unit}。`,
          right,
          [`每格是 ${step} ${unit}，${levels[i]} 格是 ${levels[i]} × ${step} ＝ ${values[i]} ${unit}。`, right ? '所以說得對。' : '格數不是數量，所以說得不對。'],
          '把長條的格數直接當成數量。'
        )
      );
    }),
    q('d-chart-r2', '依總數倒推缺少的長條高度', rng => {
      const step = rng.pick(chartScales);
      const a = rng.int(2, 8) * step;
      const b = rng.int(2, 8) * step;
      const c = rng.int(2, 8) * step;
      const [subject, unit] = rng.pick([['借書', '本'], ['回收紙盒', '個'], ['收集落葉', '片']]);
      const total = a + b + c;
      return pictured(
        chartFigure('barchart', `各組${subject}紀錄`, unit, step, 10 * step, ['甲組', '乙組', '丙組'], [a, null, c]),
        numberItem(`甲、乙、丙三組${subject}合起來是 ${total} ${unit}。乙組的長條還沒畫，應該畫到多少${unit}？`, b, unit, {
          solution: [
            `扣掉甲組：${total} － ${a} ＝ ${total - a}。`,
            `再扣掉丙組：${total - a} － ${c} ＝ ${b}（${unit}）。`
          ],
          mistake: '從總數扣掉甲組後，忘了再扣掉丙組。',
          work: 'small'
        })
      );
    }),
    q('d-chart-r3', '從圖中找出同時符合兩個條件的日期', rng => {
      const step = rng.pick(chartScales);
      const levels = rng.sample(range(1, 9), 4);
      const values = levels.map(n => n * step);
      const sorted = [...levels].sort((a, b) => a - b);
      const low = sorted[0] * step;
      const high = sorted[2] * step;
      const target = sorted[1] * step;
      const [subject, unit] = rng.pick(chartSubjects);
      return pictured(
        chartFigure('linechart', `四天${subject}紀錄`, unit, step, 10 * step, chartDays, values),
        choiceItem(`哪一天的數量同時大於 ${low} ${unit}、小於 ${high} ${unit}？`, chartDays, [values.indexOf(target)], {
          explain: true,
          solution: [`${target} 大於 ${low}，也小於 ${high}。`, `等於 ${low} 或 ${high} 的日期不符合，所以是${chartDays[values.indexOf(target)]}。`],
          mistake: '把等於上限或下限的日期也算進去。',
          work: 'small'
        })
      );
    }),
    q('d-chart-b4', '判讀折線圖的上升、下降或持平', rng => {
      const [subject, unit] = rng.pick(chartSubjects);
      const step = rng.pick(chartScales);
      const first = rng.int(3, 7);
      const change = rng.pick([-2, -1, 0, 1, 2]);
      const levels = [rng.int(2, 9), first, first + change, rng.int(2, 9)];
      const values = levels.map(n => n * step);
      const answer = change > 0 ? 0 : change < 0 ? 1 : 2;
      return pictured(
        chartFigure('linechart', `四天${subject}紀錄`, unit, step, 10 * step, chartDays, values),
        choiceItem('星期二到星期三，數量怎麼變化？', ['增加', '減少', '不變'], [answer], {
          solution: [`星期二是 ${values[1]} ${unit}，星期三是 ${values[2]} ${unit}。`, `所以數量${['增加', '減少', '不變'][answer]}。`],
          mistake: '只看線段的方向，卻把日期的先後看反。'
        })
      );
    })
  ];
  return TEMPLATES;
})();

export const TEMPLATES = [...dFrac, ...dFracadd, ...dEqfrac, ...dDec2, ...dDecmul, ...dPattern, ...dChart];
