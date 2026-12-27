// 三年級題型：分數、小數、規律與表格。每個主題各自一段，寫法見 docs/math-300/CONTRACT.md。
import {template, only, pictured, group, numberItem, wordItem, numbersItem, verticalItem, choiceItem, orderItem, fracItem, decimalItem, dec, F, until, range, steps, twoSteps, KIDS} from './math-kit.js';

const q = (id, evidence, build, codes = null) => template(id, id.slice(0, id.lastIndexOf('-')), {b: 'basic', a: 'applied', d: 'data', r: 'reason'}[id.split('-').at(-1)[0]], evidence, build, codes);
// A kind whose questions changed after release gets the next version.
const revised = (version, ...rest) => ({...q(...rest), version});
const claim = (who, text, right, solution, mistake, accepts = '寫字、寫算式或畫圖說明都可以。') => choiceItem(`${who}說：「${text}」說得對嗎？圈起來，再寫出理由。`, ['對', '不對'], [right ? 0 : 1], {explain: true, solution, mistake, accepts, work: 'small'});
const table = (head, rows) => ({type: 'table', head, rows});

// c-frac
const cFrac = (() => {
  const TEMPLATES = [
    q('c-frac-b1', '由平分與取出的份數認識分子和分母', rng => {
      const d = rng.int(3, 12), n = rng.int(1, d - 1);
      const thing = rng.pick(['紙', '色紙', '紙板', '布']);
      return only(numbersItem(`一張${thing}平分成 ${d} 份，取其中 ${n} 份。用分數表示時，分母和分子各是多少？`,
        [{label: '分母', unit: '', value: d}, {label: '分子', unit: '', value: n}],
        {solution: [`平分成 ${d} 份，分母是 ${d}。`, `取其中 ${n} 份，分子是 ${n}。`], mistake: '把分母和分子的位置寫反。'}));
    }),
    q('c-frac-b2', '用分數表示剩下的單位分數', rng => {
      const d = rng.int(4, 12), n = rng.int(1, d - 1), left = d - n;
      const thing = rng.pick(['紙帶', '繩子', '緞帶', '紙條']);
      return group(`一條${thing}平分成 ${d} 段，取走 ${n} 段。`, null, [
        numberItem(`剩下幾個 ${F(1, d)} 條？`, left, '個',
          {solution: [`剩下 ${d} － ${n} ＝ ${left} 段。`, `每段是 ${F(1, d)} 條。`], mistake: '把取走的段數當成剩下的段數。', work: 'small'}),
        fracItem('剩下的是整條的多少？分母用題目中的平分份數表示。', 'fraction', {numerator: left, denominator: d}, '',
          {solution: [`剩下 ${d} － ${n} ＝ ${left} 段。`, `剩下整條的 ${F(left, d)}。`], mistake: '把取走的段數當成分子。', accepts: `分母寫 ${d}，分子寫 ${left}。`, work: 'small'})
      ]);
    }),
    q('c-frac-b3', '比較同分母分數', rng => {
      const d = rng.int(3, 12), [a, b] = rng.sample(range(1, d - 1), 2), opts = rng.shuffle([F(a, d), F(b, d)]);
      return only(choiceItem(`${F(a, d)} 和 ${F(b, d)}，哪個比較大？圈起來。`, opts, [opts.indexOf(F(Math.max(a, b), d))],
        {solution: [`每份都是 ${F(1, d)}，${Math.max(a, b)} 份比 ${Math.min(a, b)} 份多。`], mistake: '同分母比較時，選了分子較小的分數。'}));
    }),
    q('c-frac-b4', '認識單位分數與整體的關係', rng => {
      const d = rng.int(2, 12), thing = rng.pick(['紙帶', '繩子', '緞帶', '紙條']);
      return only(numberItem(`一條${thing}平分成 ${d} 段。幾個 ${F(1, d)} 條合起來是 1 條？`, d, '個',
        {solution: [`每段是 ${F(1, d)} 條。`, `全部 ${d} 段合起來是 1 條。`], mistake: '以為分子是 1，就只需要 1 段。'}));
    }),
    q('c-frac-b5', '比較同一整體平分後的單位分數', rng => {
      const [a, b] = rng.sample(range(2, 12), 2), thing = rng.pick(['紙帶', '繩子', '緞帶', '紙條']);
      const opts = rng.shuffle([F(1, a), F(1, b)]);
      return only(choiceItem(`兩條一樣長的${thing}，一條平分成 ${a} 段，另一條平分成 ${b} 段。哪一種的一段比較長？圈起來。`,
        opts, [opts.indexOf(F(1, Math.min(a, b)))],
        {solution: [`一樣長的${thing}，平分的段數越少，每段越長。`, `所以 ${F(1, Math.min(a, b))} 比較大。`], mistake: '以為分母越大，每一段就越長。'}));
    }),
    q('c-frac-a1', '用剩下的份數表示生活中的分數', rng => {
      const d = rng.int(4, 12), n = rng.int(1, d - 1), left = d - n, who = rng.pick(KIDS);
      const thing = rng.pick(['披薩', '蛋糕', '圓餅', '派']);
      return only(fracItem(`${who}把 1 個${thing}平分成 ${d} 份，吃了 ${n} 份。剩下的是整個${thing}的多少？分母用平分的份數表示。`,
        'fraction', {numerator: left, denominator: d}, '',
        {rubric: steps, work: 'large', solution: [`剩下 ${d} － ${n} ＝ ${left} 份。`, `剩下整個${thing}的 ${F(left, d)}。`], mistake: '把吃掉的份數當成剩下的份數。', accepts: `可用畫圖或數數說明；分母寫 ${d}，分子寫 ${left}。`}));
    }),
    q('c-frac-a2', '合併兩人的份數並判斷剩餘', rng => {
      const d = rng.int(5, 12), {a, b} = until(
        () => ({a: rng.int(1, d - 2), b: rng.int(1, d - 2)}),
        v => v.a + v.b < d
      );
      const kids = rng.sample(KIDS, 2), thing = rng.pick(['繩子', '緞帶', '紙帶', '紙條']), used = a + b, left = d - used;
      return group(`一條${thing}平分成 ${d} 段。${kids[0]}拿走 ${a} 段，${kids[1]}拿走另外 ${b} 段。`, null, [
        fracItem('兩人拿走的部分合起來是整條的多少？分母用平分的份數表示。', 'fraction', {numerator: used, denominator: d}, '',
          {rubric: steps, work: 'large', solution: [`兩人合起來拿走 ${a} ＋ ${b} ＝ ${used} 段。`, `是整條的 ${F(used, d)}。`], mistake: '只算一人拿走的段數。', accepts: `可用畫圖或數數說明；分母寫 ${d}，分子寫 ${used}。`}),
        wordItem('兩人拿走後，還剩幾段？', left, '段',
          {solution: [`兩人合起來拿走 ${a} ＋ ${b} ＝ ${used} 段。`, `還剩 ${d} － ${used} ＝ ${left} 段。`], mistake: '把拿走的段數當成剩下的段數。'})
      ]);
    }),
    q('c-frac-d1', '從長條圖讀取份數並比較', rng => {
      const d = rng.int(5, 12), values = rng.sample(range(1, d - 1), 3).sort((a, b) => b - a);
      const labels = ['甲', '乙', '丙'];
      const fig = {type: 'fractionbars', items: labels.map((label, i) => ({label, wholes: 1, of: d, shaded: values[i]}))};
      return pictured(fig, numbersItem('三條長條一樣長，每條都平分成一樣多格。甲的塗色比乙多幾格？丙再塗幾格，才會和甲的塗色一樣長？依序填入。',
        [{label: '甲比乙多', unit: '格', value: values[0] - values[1]}, {label: '丙再塗', unit: '格', value: values[0] - values[2]}],
        {solution: [`甲塗 ${values[0]} 格，乙塗 ${values[1]} 格，丙塗 ${values[2]} 格。`, `甲比乙多 ${values[0] - values[1]} 格；丙再塗 ${values[0] - values[2]} 格。`], mistake: '把丙未塗色的格數全部當成需要再塗的格數。', work: 'small'}));
    }),
    q('c-frac-d2', '從表中先篩選再比較剩餘部分', rng => {
      const d = rng.int(6, 12), ns = rng.sample(range(1, d - 1), 3).sort((a, b) => a - b);
      const kids = rng.sample(KIDS, 3), threshold = ns[0], seats = rng.shuffle([0, 1, 2]), options = seats.map(i => kids[i]);
      const fig = table(['姓名', ...options], [['已讀完的部分', ...seats.map(i => F(ns[i], d))]]);
      return pictured(fig, choiceItem(`三人各讀一本一樣的書。已讀完超過 ${F(threshold, d)} 的人中，誰還沒讀完的部分比較多？`, options, [options.indexOf(kids[1])],
        {solution: [`超過 ${F(threshold, d)} 的是${kids[1]}和${kids[2]}。`, `兩人分別還沒讀完 ${F(d - ns[1], d)} 和 ${F(d - ns[2], d)}，所以是${kids[1]}。`], mistake: `選了已讀最多的${kids[2]}。`, work: 'small'}));
    }),
    revised(2, 'c-frac-r1', '檢查分數分子與分母的意思', rng => {
      const right = rng.pick([true, false]);
      // Fractions stay at 2 or less, also in the wrong claim.
      const [d, n] = until(() => [rng.int(3, 12), rng.int(1, 11)], ([d, n]) => n < d && (right || d <= 2 * n));
      return only(claim(rng.pick(KIDS),
        `把一張紙平分成 ${d} 份，取其中 ${n} 份，就是這張紙的 ${right ? F(n, d) : F(d, n)}。`,
        right, [`平分成 ${d} 份，分母是 ${d}；取 ${n} 份，分子是 ${n}。`, `應該寫成 ${F(n, d)}。`],
        '把平分的份數和取出的份數寫反。', `用文字或畫圖說明分母是 ${d}、分子是 ${n} 都可以。`));
    }),
    q('c-frac-r2', '依兩個條件找分數並比較', rng => {
      const d = rng.int(5, 12), n = rng.int(3, d - 1), base = rng.int(1, n - 1);
      const candidates = rng.shuffle([F(n, d), F(n - 1, d), F(base, d)]);
      const unique = [...new Set(candidates)];
      const opts = rng.shuffle([...unique, ...range(1, d - 1).map(x => F(x, d)).filter(x => !unique.includes(x))].slice(0, 3));
      return only(choiceItem(`找一個分數：分母是 ${d}，分子比 ${base} 多 ${n - base}。這個分數比 ${F(n - 1, d)} 大。是哪一個？圈起來，並說明理由。`,
        opts, [opts.indexOf(F(n, d))],
        {explain: true, work: 'small', solution: [`分子是 ${base} ＋ ${n - base} ＝ ${n}，所以是 ${F(n, d)}。`, `分母相同，${n} 比 ${n - 1} 大，所以 ${F(n, d)} 比 ${F(n - 1, d)} 大。`], mistake: '只看分母相同，就以為兩個分數一樣大。'}));
    }),
    q('c-frac-r3', '說明單位分數的規律', rng => {
      const d = rng.int(6, 12), n = rng.int(1, d - 4);
      const correct = `${F(n + 3, d)}、${F(n + 4, d)}`;
      const opts = rng.shuffle([
        correct,
        `${F(n + 2, d)}、${F(n + 3, d)}`,
        `${F(n + 4, d)}、${F(n + 3, d)}`
      ]);
      return only(choiceItem(`照規律接下去：${F(n, d)}、${F(n + 1, d)}、${F(n + 2, d)}、（　）、（　）。空格依序是哪兩個分數？圈起來，並說明規律。`,
        opts, [opts.indexOf(correct)],
        {explain: true, work: 'small', solution: [`每次多 1 個 ${F(1, d)}，分母不變，分子多 1。`, `接下來是 ${correct}。`], mistake: '把已經出現的最後一個分數再寫一次。'}));
    })
  ];
  return TEMPLATES;
})();

// c-fracadd
const cFracadd = (() => {
  const fracResult = (prompt, n, d, unit, extra) =>
    fracItem(prompt, 'fraction', {numerator: n, denominator: d}, unit, {
      accepts: `答案的分母寫 ${d}，分子寫 ${n}。`,
      ...extra
    });

  const addParts = rng => until(
    () => {
      const d = rng.int(5, 12);
      return {d, a: rng.int(1, d - 1), b: rng.int(1, d - 1)};
    },
    x => x.a !== x.b && x.a + x.b < x.d
  );

  const subParts = rng => {
    const d = rng.int(4, 12);
    const a = rng.int(3, d * 2);
    return {d, a, b: rng.int(1, a - 2)};
  };

  const TEMPLATES = [
    q('c-fracadd-b1', '計算同分母分數加法', rng => {
      const {a, b, d} = addParts(rng);
      return only(fracResult(`${F(a, d)} ＋ ${F(b, d)} ＝（　　）\n答案的分母和題目相同。`, a + b, d, '', {
        solution: [`都是 ${F(1, d)}，把 ${a} 個和 ${b} 個合起來。`, `${F(a, d)} ＋ ${F(b, d)} ＝ ${F(a + b, d)}。`],
        mistake: '把分母也相加。',
        work: 'small'
      }));
    }),
    q('c-fracadd-b2', '計算同分母分數減法', rng => {
      const {a, b, d} = subParts(rng);
      return only(fracResult(`${F(a, d)} － ${F(b, d)} ＝（　　）\n答案的分母和題目相同。`, a - b, d, '', {
        solution: [`從 ${a} 個 ${F(1, d)} 減掉 ${b} 個。`, `剩下 ${F(a - b, d)}。`],
        mistake: '把分母也相減。',
        work: 'small'
      }));
    }),
    q('c-fracadd-b3', '選出正確的分數加法結果', rng => {
      const {a, b, d} = addParts(rng);
      const answer = F(a + b, d);
      const options = rng.shuffle([answer, F(a + b, 2 * d), F(a, d)]);
      return only(choiceItem(`${F(a, d)} ＋ ${F(b, d)} 等於多少？圈起來。`, options, [options.indexOf(answer)], {
        solution: [`${a} 個 ${F(1, d)} 加上 ${b} 個 ${F(1, d)}，是 ${F(a + b, d)}。`],
        mistake: '把分母也相加。',
        work: 'small'
      }));
    }),
    q('c-fracadd-a1', '合併兩段閱讀量', rng => {
      const {a, b, d} = addParts(rng);
      const who = rng.pick(KIDS);
      const book = rng.pick(['故事書', '自然圖鑑', '漫畫書', '童話書']);
      const days = rng.int(3, 9);
      return only(fracResult(`${who}打算用 ${days} 天讀完一本${book}。第一天讀了全書的 ${F(a, d)}，第二天讀了全書的 ${F(b, d)}。這兩天共讀了全書的幾分之幾？答案的分母寫 ${d}。`, a + b, d, '', {
        equation: true, rubric: steps, work: 'large',
        solution: ['把兩天讀的部分合起來。', `${F(a, d)} ＋ ${F(b, d)} ＝ ${F(a + b, d)}。`],
        mistake: '把預計的天數加進閱讀量。'
      }));
    }),
    q('c-fracadd-a2', '求兩次使用後的剩餘長度', rng => {
      const {d, a, b, c} = until(() => {
        const d = rng.int(5, 12);
        return {d, a: rng.int(4, d), b: rng.int(1, d - 2), c: rng.int(1, d - 2)};
      }, x => x.b !== x.c && x.a - x.b - x.c >= 1);
      const who = rng.pick(KIDS);
      const material = rng.pick(['紅絲帶', '藍絲帶', '綠絲帶', '黃絲帶']);
      return only(fracResult(`${who}有 ${F(a, d)} 公尺的${material}，做卡片用掉 ${F(b, d)} 公尺，包禮物又用掉 ${F(c, d)} 公尺。還剩多少公尺？答案的分母寫 ${d}。`, a - b - c, d, '公尺', {
        equation: true, rubric: twoSteps, work: 'large',
        solution: [`${F(a, d)} － ${F(b, d)} ＝ ${F(a - b, d)}`, `${F(a - b, d)} － ${F(c, d)} ＝ ${F(a - b - c, d)}。`],
        mistake: '只扣掉一次用掉的長度。'
      }));
    }),
    q('c-fracadd-a3', '求還差多少才完成整體', rng => {
      const {a, b, d} = addParts(rng);
      const who = rng.pick(KIDS);
      const task = rng.pick(['拼圖', '海報', '圖畫']);
      return only(fracResult(`${who}要完成一張${task}。上午完成全張的 ${F(a, d)}，下午又完成全張的 ${F(b, d)}。還差全張的幾分之幾才完成？答案的分母寫 ${d}。`, d - a - b, d, '', {
        equation: true, rubric: twoSteps, work: 'large',
        solution: [`已完成 ${F(a, d)} ＋ ${F(b, d)} ＝ ${F(a + b, d)}。`, `整張是 ${F(d, d)}，還差 ${F(d, d)} － ${F(a + b, d)} ＝ ${F(d - a - b, d)}。`],
        mistake: '只用整張減去上午完成的部分。'
      }));
    }),
    q('c-fracadd-d1', '從表格找出最多和最少再相加', rng => {
      const {d, values} = until(() => {
        const d = rng.int(7, 12);
        return {d, values: rng.sample(range(1, d - 1), 3).sort((a, b) => a - b)};
      }, x => x.values[0] + x.values[2] <= x.d && x.values[0] + x.values[2] !== x.values[1]);
      const names = rng.sample(KIDS, 3);
      const rows = rng.shuffle(names.map((name, i) => [name, F(values[i], d)]));
      return pictured(table(['姓名', '喝水量（公升）'], rows), fracResult(
        `表中記錄三人上午各喝了多少水。喝水最多和最少的人，合起來喝了多少公升？答案的分母寫 ${d}。`,
        values[0] + values[2], d, '公升', {
          equation: true, work: 'large',
          solution: [`最多是 ${F(values[2], d)} 公升，最少是 ${F(values[0], d)} 公升。`, `${F(values[2], d)} ＋ ${F(values[0], d)} ＝ ${F(values[0] + values[2], d)}。`],
          mistake: '選成最多和第二多的人。'
        }
      ));
    }),
    q('c-fracadd-d2', '從長條圖選資料並分步計算', rng => {
      const {d, a, b, c} = until(() => {
        const d = rng.int(6, 12);
        return {d, a: rng.int(1, d - 2), b: rng.int(1, d - 2), c: rng.int(3, d)};
      }, x => x.a !== x.b && x.a + x.b < x.c);
      const figure = {
        type: 'fractionbars',
        items: [
          {label: '甲', wholes: 1, of: d, shaded: a},
          {label: '乙', wholes: 1, of: d, shaded: b},
          {label: '丙', wholes: 1, of: d, shaded: c}
        ]
      };
      return pictured(figure, fracResult(`每條長條一樣大，都平分成 ${d} 份。甲和乙塗的部分合起來，比丙塗的部分少整條的幾分之幾？答案的分母寫 ${d}。`, c - a - b, d, '', {
        equation: true, work: 'large',
        solution: [`甲和乙合起來是 ${F(a, d)} ＋ ${F(b, d)} ＝ ${F(a + b, d)}。`, `丙多了 ${F(c, d)} － ${F(a + b, d)} ＝ ${F(c - a - b, d)}。`],
        mistake: '只拿甲和丙比較，忘了把乙也合起來。'
      }));
    }),
    q('c-fracadd-r1', '檢查分母相加的錯誤', rng => {
      const {a, b, d} = addParts(rng);
      const right = rng.pick([true, false]);
      const result = right ? F(a + b, d) : F(a + b, d + d);
      return only(claim(
        rng.pick(KIDS),
        `${F(a, d)} ＋ ${F(b, d)} ＝ ${result}。`,
        right,
        [`每一份都是 ${F(1, d)}，合起來有 ${a + b} 份。`, `所以是 ${F(a + b, d)}，分母不變。`],
        right ? '誤以為分母也要相加，所以把正確的結果判成不對。' : '把分母也相加。',
        '說明每一份的大小沒有變，或畫圖說明都可以。'
      ));
    }),
    q('c-fracadd-r2', '分兩步倒推原來的水量', rng => {
      const {d, a, b, c} = until(() => {
        const d = rng.int(6, 12);
        return {d, a: rng.int(2, d - 2), b: rng.int(1, d - 2), c: rng.int(1, d - 2)};
      }, x => x.a + x.b + x.c < x.d && x.b !== x.c);
      const who = rng.pick(KIDS);
      const vessel = rng.pick(['水壺', '量杯', '杯子']);
      return only(fracResult(`${who}的${vessel}裡原有一些水。加入 ${F(b, d)} 公升，又加入 ${F(c, d)} 公升後，共有 ${F(a + b + c, d)} 公升。原來有多少公升？答案的分母寫 ${d}。`, a, d, '公升', {
        equation: true, work: 'large',
        solution: [`先拿掉後來加入的 ${F(c, d)} 公升，剩 ${F(a + b, d)} 公升。`, `再拿掉 ${F(b, d)} 公升，原來有 ${F(a, d)} 公升。`],
        mistake: '只扣掉一次加入的水量。'
      }));
    }),
    q('c-fracadd-r3', '比較兩種分配方案', rng => {
      const {d, a, b, c, e} = until(() => {
        const d = rng.int(7, 12);
        return {d, a: rng.int(2, d - 2), b: rng.int(1, d - 2), c: rng.int(2, d - 2), e: rng.int(1, d - 2)};
      }, x => x.a > x.c && x.b < x.e &&
        x.a + x.b <= x.d && x.c + x.e <= x.d &&
        x.a + x.b !== x.c + x.e &&
        x.a !== x.e && x.b !== x.c);
      const first = a + b, second = c + e;
      const winner = first > second ? 0 : 1;
      const names = ['甲方案', '乙方案'];
      return only(choiceItem(
        `兩種方案分送同樣大小的蛋糕。\n甲方案送出 ${F(a, d)} 個和 ${F(b, d)} 個。\n乙方案送出 ${F(c, d)} 個和 ${F(e, d)} 個。\n哪個方案送出的蛋糕比較多？圈起來，再說明理由。`,
        names, [winner], {
          explain: true, work: 'small',
          solution: [`甲方案共送出 ${F(first, d)} 個。`, `乙方案共送出 ${F(second, d)} 個。`, `${F(Math.max(first, second), d)} 比 ${F(Math.min(first, second), d)} 多，所以${names[winner]}送得多。`],
          mistake: '只比較每個方案的第一個分數，沒有看兩部分的合計。',
          accepts: '圈選或寫出正確方案，並用算式、文字或畫圖說明都可以。'
        }
      ));
    })
  ];
  return TEMPLATES;
})();

// c-dec
const cDec = (() => {
  const TEMPLATES = [
    q('c-dec-b1', '認識一位小數的位值', rng => {
      const n = until(() => rng.int(11, 99), v => v % 10 !== 0);
      return only(decimalItem(`${n} 個 0.1 合起來是多少？`, dec(n), '', {
        solution: [`10 個 0.1 是 1。`, `${n} 個 0.1 合起來是 ${dec(n)}。`],
        mistake: `把 ${n} 個 0.1 寫成 0.${n}。`
      }));
    }),
    q('c-dec-b2', '計算一位小數加法', rng => {
      const {a, b} = until(() => ({a: rng.int(11, 98), b: rng.int(11, 98)}),
        v => v.a % 10 > 0 && v.b % 10 > 0 && v.a % 10 + v.b % 10 >= 10);
      return only(verticalItem(dec(a), '+', dec(b), {
        solution: ['小數點對齊，從右邊開始加。', `${dec(a)} ＋ ${dec(b)} ＝ ${dec(a + b)}`],
        mistake: '小數點後面的數相加滿十時，忘了向個位進位。',
        accepts: '答案末尾的小數 0 可以寫，也可以不寫。'
      }));
    }),
    q('c-dec-b3', '排列一位小數的大小', rng => {
      const base = rng.int(2, 30) * 10;
      const values = until(
        () => rng.sample(range(base - 9, base + 9), 3),
        v => v.some(n => n < base) && v.some(n => n > base) && v.every(n => n % 10 !== 0)
      );
      const sorted = [...values].sort((a, b) => a - b);
      const shown = until(() => rng.shuffle(values), v => v.some((n, i) => n !== sorted[i]));
      return only(orderItem(`把 ${shown.map(n => dec(n)).join('、')} 從小到大排起來。`, sorted.map(n => dec(n)), {
        solution: ['先比整數部分；整數部分相同時，再比小數點後面的數字。', `由小到大是 ${sorted.map(n => dec(n)).join('、')}。`],
        mistake: '只比小數點後面的數字，沒有先比整數部分。'
      }));
    }),
    q('c-dec-b4', '認識十分之一和一位小數', rng => {
      const n = rng.int(1, 9), labels = rng.sample(['甲', '乙', '丙', '丁'], 2);
      const other = until(() => rng.int(1, 9), v => v !== n);
      return pictured({
        type: 'fractionbars',
        items: [
          {label: labels[0], wholes: 1, of: 10, shaded: n},
          {label: labels[1], wholes: 1, of: 10, shaded: other}
        ]
      }, decimalItem(`每條長條都代表 1，平分成 10 份。${labels[0]}的灰色部分是多少？`, dec(n), '', {
        solution: [`每一份是 0.1。`, `${labels[0]}有 ${n} 份塗灰，是 ${dec(n)}。`],
        mistake: '把塗灰的份數直接當成整數。'
      }));
    }),
    q('c-dec-a1', '合併長度後求剩餘長度', rng => {
      const {a, b, used} = until(
        () => ({a: rng.int(11, 45), b: rng.int(11, 45), used: rng.int(11, 60)}),
        v => v.used < v.a + v.b && v.used % 10 !== 0 && v.a % 10 !== 0 && v.b % 10 !== 0
      );
      const thing = rng.pick(['緞帶', '繩子', '布條', '紙帶']);
      return only(decimalItem(`${rng.pick(KIDS)}把長 ${dec(a)} 公尺和 ${dec(b)} 公尺的兩段${thing}接起來，不重疊。用掉 ${dec(used)} 公尺後，還剩幾公尺？`, dec(a + b - used), '公尺', {
        equation: true, rubric: twoSteps, work: 'large',
        solution: [`先算接起來的長度：${dec(a)} ＋ ${dec(b)} ＝ ${dec(a + b)}。`, `再減去用掉的長度：${dec(a + b)} － ${dec(used)} ＝ ${dec(a + b - used)}。`],
        mistake: '算出合起來的長度後，忘記減去用掉的長度。'
      }));
    }),
    q('c-dec-a2', '求剩下的液體', rng => {
      const {a, b, extra} = until(
        () => ({a: rng.int(25, 95), b: rng.int(11, 79), extra: rng.int(11, 79)}),
        v => v.a > v.b && v.a % 10 < v.b % 10 && v.a % 10 !== 0 && v.extra !== v.a && v.extra !== v.b
      );
      const liquid = rng.pick(['果汁', '牛奶', '豆漿', '茶']);
      return only(decimalItem(`${rng.pick(KIDS)}在飲料桶裡裝了 ${dec(a)} 公升${liquid}，倒出 ${dec(b)} 公升給大家喝。另一個桶子裡有 ${dec(extra)} 公升水。飲料桶裡還剩幾公升${liquid}？`, dec(a - b), '公升', {
        equation: true, rubric: steps, work: 'large',
        solution: ['用飲料桶原有的量減去倒出的量。', `${dec(a)} － ${dec(b)} ＝ ${dec(a - b)}。`],
        mistake: '把另一個桶子裡的水也算進來。'
      }));
    }),
    q('c-dec-d1', '從表中選出資料並分步比較', rng => {
      const names = rng.sample(['豆苗', '向日葵', '薄荷', '九層塔', '羅勒'], 4);
      const heights = until(() => rng.sample(range(21, 89), 4),
        v => v[0] + v[1] > v[2] && v[0] + v[1] !== v[3]);
      const total = heights[0] + heights[1], difference = total - heights[2];
      return pictured(table(['植物', '高度'], names.map((name, k) => [name, `${dec(heights[k])} 公分`])),
        decimalItem(`${names[0]}和${names[1]}的高度合起來，比${names[2]}高幾公分？`, dec(difference), '公分', {
          equation: true, work: 'large',
          solution: [`${names[0]}和${names[1]}合起來：${dec(heights[0])} ＋ ${dec(heights[1])} ＝ ${dec(total)}。`, `相差：${dec(total)} － ${dec(heights[2])} ＝ ${dec(difference)}。`],
          mistake: '只拿其中一種植物的高度和指定的植物比較。'
        }));
    }),
    q('c-dec-d2', '判讀數線上的一位小數', rng => {
      const start = rng.int(0, 30) * 10, k = rng.int(2, 9);
      return pictured({
        type: 'numberline', ticks: 10, width: 130,
        labels: [{at: 0, text: dec(start)}, {at: 10, text: dec(start + 10)}],
        marks: [{at: k, text: '甲'}]
      }, decimalItem('數線上，甲表示多少？', dec(start + k), '', {
        solution: ['兩個標出的整數相差 1，中間分成 10 格，每格是 0.1。', `甲是 ${dec(start + k)}。`],
        mistake: '把每一小格當成 1。', work: 'small'
      }));
    }),
    q('c-dec-r1', '檢查小數加法的進位', rng => {
      const {a, b} = until(() => ({a: rng.int(11, 79), b: rng.int(11, 79)}),
        v => v.a % 10 + v.b % 10 >= 10 && v.a % 10 > 0 && v.b % 10 > 0);
      const right = rng.pick([true, false]);
      const wrong = a + b - 10;
      return only(claim(rng.pick(KIDS), `${dec(a)} ＋ ${dec(b)} ＝ ${dec(right ? a + b : wrong)}`, right,
        ['小數點後面的數相加滿 10，要向個位進 1。', `${dec(a)} ＋ ${dec(b)} ＝ ${dec(a + b)}，所以說得${right ? '對' : '不對'}。`],
        '小數點後面的數相加滿十，忘了向個位進位。',
        '用正確算式或清楚說明進位都可以。'));
    }),
    q('c-dec-r2', '倒推原來的長度', rng => {
      const a = rng.int(11, 45), b = rng.int(11, 35), left = rng.int(11, 40);
      const thing = rng.pick(['繩子', '緞帶', '布條', '紙帶']);
      return only(decimalItem(`一條${thing}先剪掉 ${dec(a)} 公尺，又剪掉 ${dec(b)} 公尺，還剩 ${dec(left)} 公尺。原來長幾公尺？`, dec(a + b + left), '公尺', {
        equation: true, work: 'large',
        solution: [`先把後來剪掉的長度加回去：${dec(left)} ＋ ${dec(b)} ＝ ${dec(left + b)}。`, `再加回先剪掉的長度：${dec(left + b)} ＋ ${dec(a)} ＝ ${dec(a + b + left)}。`],
        mistake: '只把其中一段剪掉的長度加回去。'
      }));
    }),
    q('c-dec-r3', '依多個條件找出小數', rng => {
      const base = rng.int(1, 30) * 10;
      const low = rng.int(1, 5), high = rng.int(low + 3, 9);
      const answer = base + high - 1;
      const options = rng.shuffle([base + low - 1, base + low + 1, answer, base + high]);
      return only(choiceItem(`哪個數比 ${dec(base + low)} 大、比 ${dec(base + high)} 小，而且最接近 ${dec(base + high)}？圈起來。`, options.map(n => dec(n)), [options.indexOf(answer)], {
        solution: [`先找出比 ${dec(base + low)} 大、比 ${dec(base + high)} 小的選項。`, `其中 ${dec(answer)} 最接近 ${dec(base + high)}。`],
        mistake: `把等於 ${dec(base + high)} 也當成比它小。`,
        work: 'small'
      }));
    })
  ];
  return TEMPLATES;
})();

// c-inverse
const cInverse = (() => {
  const inverseFactors = rng => {
    const a = rng.int(11, 99);
    const b = rng.int(2, 9);
    return {a, b, total: a * b};
  };

  const TEMPLATES = [
    q('c-inverse-b1', '用除法找出乘法中的未知數', rng => {
      const {a, b, total} = inverseFactors(rng);
      const first = rng.pick([true, false]);
      return only(numberItem(`${first ? `□ × ${b}` : `${b} × □`} ＝ ${total}，□是多少？`, a, '', {
        solution: [`${total} ÷ ${b} ＝ ${a}`, `所以□是 ${a}。`],
        mistake: '看到乘號，就把已知的兩個數相乘。',
        work: 'small'
      }));
    }),

    q('c-inverse-b2', '找出除法中的被除數或除數', rng => {
      const {a, b, total} = inverseFactors(rng);
      const missingDividend = rng.pick([true, false]);
      return only(numberItem(
        missingDividend ? `□ ÷ ${b} ＝ ${a}，□是多少？` : `${total} ÷ □ ＝ ${a}，□是多少？`,
        missingDividend ? total : b,
        '',
        {
          solution: missingDividend
            ? [`${a} × ${b} ＝ ${total}`, `所以□是 ${total}。`]
            : [`想成 ${a} × □ ＝ ${total}。`, `${a} × ${b} ＝ ${total}，所以□是 ${b}。`],
          mistake: missingDividend ? '看到除號，就把兩個數相除。' : '把被除數和商相乘。',
          work: 'small'
        }
      ));
    }),

    q('c-inverse-b3', '選出用乘法驗算除法的算式', rng => {
      const {a, b, total} = until(
        () => inverseFactors(rng),
        v => v.total * v.b <= 1000 && v.a !== v.b
      );
      const options = rng.shuffle([
        [`${a} × ${b} ＝ ${total}`, true],
        [`${total} × ${b} ＝ ${total * b}`, false],
        [`${b} × ${b} ＝ ${b * b}`, false]
      ]);
      return only(choiceItem(`${total} ÷ ${b} ＝ ${a}。哪個算式可以用乘法驗算？`, options.map(x => x[0]), [options.findIndex(x => x[1])], {
        solution: [`商乘以除數：${a} × ${b} ＝ ${total}。`, '結果和被除數一樣。'],
        mistake: '把被除數和除數相乘。',
        work: 'small'
      }));
    }),

    q('c-inverse-a1', '從分裝結果找出原有數量', rng => {
      const each = rng.int(12, 60);
      const boxes = rng.int(3, 8);
      const left = rng.int(2, 9);
      const [thing, unit, container] = rng.pick([
        ['色紙', '張', '袋'], ['貼紙', '張', '盒'], ['鉛筆', '支', '盒'], ['積木', '個', '袋']
      ]);
      const packed = each * boxes;
      return only(wordItem(`${rng.pick(KIDS)}把一些${thing}裝進 ${boxes} ${container}，每${container} ${each} ${unit}，還剩 ${left} ${unit}沒有裝。原來有幾${unit}${thing}？`, packed + left, unit, {
        rubric: twoSteps,
        solution: [`裝好的有 ${each} × ${boxes} ＝ ${packed} ${unit}。`, `加上剩下的，${packed} ＋ ${left} ＝ ${packed + left}。`],
        mistake: '算出裝好的數量後，忘了加上剩下的。'
      }));
    }),

    q('c-inverse-a2', '由總數找出每組數量或組數', rng => {
      const each = rng.int(10, 25);
      const groups = rng.int(3, 9);
      const total = each * groups;
      const who = rng.pick(KIDS);
      if (rng.pick([true, false])) {
        return only(wordItem(`${who}幫活動中心排好 ${total} 張椅子，每排 ${each} 張。共排了幾排？`, groups, '排', {
          solution: [`想成 ${each} × □ ＝ ${total}。`, `${each} × ${groups} ＝ ${total}，共 ${groups} 排。`],
          mistake: '把椅子總數和每排張數相乘。'
        }));
      }
      return only(wordItem(`${who}把 ${total} 本書平均放在 ${groups} 層書架上。每層放幾本？`, each, '本', {
        solution: [`${total} ÷ ${groups} ＝ ${each}`, `可以用 ${each} × ${groups} ＝ ${total} 檢查。`],
        mistake: '把書的總數和書架層數相乘。'
      }));
    }),

    q('c-inverse-a3', '選擇需要的資料求每組數量', rng => {
      const each = rng.int(6, 20);
      const groups = rng.int(3, 8);
      const [thing, unit] = rng.pick([['樹苗', '棵'], ['花苗', '株']]);
      const helpers = rng.int(2, 5);
      return only(wordItem(`${rng.pick(KIDS)}和另外 ${helpers} 位同學一起種${thing}。大家把 ${each * groups} ${unit}${thing}平均種成 ${groups} 排。每排種幾${unit}？`, each, unit, {
        solution: [`${each * groups} ÷ ${groups} ＝ ${each}`, `每排種 ${each} ${unit}。`],
        mistake: '用同學人數當成排數。'
      }));
    }),

    q('c-inverse-d1', '從表中讀取兩種物品的資料並比較盒數', rng => {
      const names = rng.sample(['鉛筆', '蠟筆', '彩色筆', '粉筆'], 3);
      const v = until(() => {
        const per = rng.sample(range(5, 9), 3);
        const counts = rng.sample(range(3, 9), 3);
        return {per, counts};
      }, x => x.counts[0] > x.counts[1]);
      const rows = rng.shuffle(names.map((name, i) => [name, `${v.per[i] * v.counts[i]} 支`, `${v.per[i]} 支`]));
      const diff = v.counts[0] - v.counts[1];
      return pictured(table(['物品', '總數', '每盒支數'], rows), numbersItem(
        `表中的物品都剛好裝完，每盒支數如表。${names[0]}和${names[1]}各裝幾盒？${names[0]}比${names[1]}多裝幾盒？依序填入。`,
        [{label: names[0], unit: '盒', value: v.counts[0]}, {label: names[1], unit: '盒', value: v.counts[1]}, {label: '相差', unit: '盒', value: diff}],
        {
          equation: true,
          solution: [
            `${names[0]}：${v.per[0] * v.counts[0]} ÷ ${v.per[0]} ＝ ${v.counts[0]} 盒。`,
            `${names[1]}：${v.per[1] * v.counts[1]} ÷ ${v.per[1]} ＝ ${v.counts[1]} 盒。`,
            `${v.counts[0]} － ${v.counts[1]} ＝ ${diff} 盒。`
          ],
          mistake: '直接比較兩種物品的總支數，沒有先求各裝幾盒。',
          work: 'large'
        }
      ));
    }),

    q('c-inverse-d2', '依旗子數選出隊伍再計算', rng => {
      const teams = rng.sample(['甲隊', '乙隊', '丙隊', '丁隊'], 3);
      const flags = rng.sample(range(3, 8), 3);
      const groups = rng.int(3, 6);
      const each = rng.int(6, 15);
      const people = [each * groups, rng.int(20, 70), rng.int(20, 70)];
      const rows = rng.shuffle(teams.map((name, i) => [name, `${people[i]} 人`, `${flags[i]} 面`]));
      return pictured(table(['隊伍', '人數', '旗子'], rows), numberItem(
        `選出旗子有 ${flags[0]} 面的隊伍。這隊的人平均分成 ${groups} 組，每組幾人？`,
        each, '人', {
          equation: true,
          solution: [`旗子有 ${flags[0]} 面的是${teams[0]}，有 ${people[0]} 人。`, `${people[0]} ÷ ${groups} ＝ ${each}`],
          mistake: '選到旗子面數不符合的隊伍。',
          work: 'small'
        }
      ));
    }),

    q('c-inverse-r1', '檢查乘法驗算除法的方法', rng => {
      const {a, b, total} = until(() => inverseFactors(rng), v => v.total * v.b <= 1000);
      const right = rng.pick([true, false]);
      return only(claim(
        rng.pick(KIDS),
        `${total} ÷ ${b} ＝ ${a}，可以用 ${right ? `${a} × ${b}` : `${total} × ${b}`} 來驗算。`,
        right,
        [`驗算時，用商乘以除數。`, `${a} × ${b} ＝ ${total}，結果和被除數一樣。`, right ? '所以說得對。' : '說法用了被除數乘以除數，所以不對。'],
        '用被除數乘以除數驗算。'
      ));
    }),

    q('c-inverse-r2', '比較兩人的做法並檢查條件', rng => {
      const each = rng.int(4, 9);
      const children = rng.int(5, 9);
      const wrong = children - 1;
      const [first, second] = rng.sample(KIDS, 2);
      const swap = rng.pick([true, false]);
      const options = swap ? [second, first] : [first, second];
      return only(choiceItem(
        `有 ${each * children} 張卡片，平均分給幾個孩子，每人 ${each} 張。孩子超過 ${children - 2} 人，不到 ${children + 2} 人。\n${first}說有 ${wrong} 人，${second}說有 ${children} 人。誰說得對？圈起來，再寫出理由。`,
        options, [options.indexOf(second)], {
          explain: true,
          solution: [`${each} × ${children} ＝ ${each * children}，而且 ${children} 符合人數條件。`, `${each} × ${wrong} ＝ ${each * wrong}，不是 ${each * children}。`],
          mistake: '只看人數符合範圍，沒有檢查卡片張數。',
          work: 'small'
        }
      ));
    }),

    q('c-inverse-r3', '從分配結果和剩餘數量倒推原有數量', rng => {
      const people = rng.int(3, 8);
      const each = rng.int(4, 15);
      const left = rng.int(1, people - 1);
      const [thing, unit] = rng.pick([['貼紙', '張'], ['紙卡', '張'], ['鉛筆', '支'], ['彈珠', '顆']]);
      const given = people * each;
      return only(numberItem(`${rng.pick(KIDS)}有一些${thing}，平均分給 ${people} 個人，每人 ${each} ${unit}，還剩 ${left} ${unit}。原來有幾${unit}？`, given + left, unit, {
        equation: true,
        rubric: twoSteps,
        solution: [`分出去 ${each} × ${people} ＝ ${given} ${unit}。`, `原來有 ${given} ＋ ${left} ＝ ${given + left} ${unit}。`],
        mistake: '算出分出去的數量後，忘了加上剩下的。',
        work: 'large'
      }));
    }),

    q('c-inverse-r4', '檢查有餘數除法的驗算', rng => {
      const divisor = rng.int(3, 9);
      const quotient = rng.int(4, 30);
      const remainder = rng.int(1, divisor - 1);
      const dividend = quotient * divisor + remainder;
      const right = rng.pick([true, false]);
      const check = right ? quotient * divisor + remainder : quotient * divisor;
      return only(claim(
        rng.pick(KIDS),
        `${dividend} ÷ ${divisor} ＝ ${quotient} 餘 ${remainder}。驗算時，${right ? `先算 ${quotient} × ${divisor}，再加 ${remainder}` : `只要算 ${quotient} × ${divisor}`}就可以了。`,
        right,
        [`${quotient} × ${divisor} ＝ ${quotient * divisor}。`, `${quotient * divisor} ＋ ${remainder} ＝ ${dividend}，和被除數一樣。`, `餘數 ${remainder} 比除數 ${divisor} 小。`, right ? '所以說得對。' : `只算乘法得到 ${check}，忘了加上餘數，所以不對。`],
        '驗算時忘了把餘數加回去。'
      ));
    })
  ];
  return TEMPLATES;
})();

// c-rule
const cRule = (() => {
  const TEMPLATES = [
    q('c-rule-b1', '找出數字規律中間的數', rng => {
      const d = rng.int(2, 20), a = rng.int(10, 800), h = rng.int(2, 3);
      const row = range(0, 4).map(i => a + i * d);
      return only(numberItem(`每次都增加同樣多，填出空格裡的數：\n${row.map((n, i) => i === h ? '（　　）' : n).join('、')}`, row[h], '', {
        solution: [`每次多 ${d}。`, `${row[h - 1]} ＋ ${d} ＝ ${row[h]}`],
        mistake: '沒有先找出每次增加多少。', work: 'small'
      }));
    }, ['R-3-2']),

    q('c-rule-b2', '找出遞減規律接下來的數', rng => {
      const d = rng.int(3, 25), a = rng.int(150, 900);
      const row = range(0, 3).map(i => a - i * d), answer = a - 4 * d;
      return only(numberItem(`每次都減少同樣多，填出下一個數：\n${row.join('、')}、（　　）`, answer, '', {
        solution: [`每次少 ${d}。`, `${row[3]} － ${d} ＝ ${answer}`],
        mistake: '把每次減少的數當成要增加的數。', work: 'small'
      }));
    }, ['R-3-2']),

    q('c-rule-b3', '延續重複排列的圖形', rng => {
      const shapes = rng.sample(['○', '△', '□', '☆', '◇'], 3);
      const length = rng.int(6, 8), row = range(0, length - 1).map(i => shapes[i % 3]);
      const answer = shapes[length % 3], options = rng.shuffle(shapes);
      return only(choiceItem(`圖形照下面的順序一直重複。下一個圖形是什麼？\n${row.join('　')}　？`, options, [options.indexOf(answer)], {
        solution: [`每 3 個圖形依照 ${shapes.join('、')} 的順序重複。`, `下一個是 ${answer}。`],
        mistake: '沒有按照重複的順序接著排。'
      }));
    }, ['R-3-2']),

    q('c-rule-b4', '連結圖形數量和增加的規律', rng => {
      const [a, d] = [rng.int(1, 4), rng.int(1, 3)];
      const symbol = rng.pick(['○', '△', '□', '☆', '◇']);
      const counts = range(0, 3).map(i => a + i * d);
      const lines = counts.slice(0, 3).map((n, i) => `第 ${i + 1} 組：${symbol.repeat(n)}`);
      return only(numberItem(`${lines.join('\n')}\n每一組都比前一組多同樣多的圖形。第 4 組有幾個圖形？`, counts[3], '個', {
        solution: [`每組多 ${d} 個圖形。`, `${counts[2]} ＋ ${d} ＝ ${counts[3]}`],
        mistake: '把第 3 組的數量再加一次，沒有找出每組多幾個。', work: 'small'
      }));
    }, ['R-3-2']),

    q('c-rule-a1', '依照固定增加的規律解決生活問題', rng => {
      const who = rng.pick(KIDS), [thing, unit] = rng.pick([['故事書', '本'], ['繪本', '本'], ['雜誌', '本'], ['盆栽', '盆']]);
      const a = rng.int(20, 80), d = rng.int(2, 9);
      return only(wordItem(`${who}記錄教室裡的${thing}數量。第一天有 ${a} ${unit}，之後每天比前一天多 ${d} ${unit}。第四天有幾${unit}${thing}？`, a + 3 * d, unit, {
        solution: [`第二天：${a} ＋ ${d} ＝ ${a + d}`, `第三天：${a + d} ＋ ${d} ＝ ${a + 2 * d}`, `第四天：${a + 2 * d} ＋ ${d} ＝ ${a + 3 * d}`],
        mistake: '把第一天也算成增加一次。'
      }));
    }, ['R-3-2']),

    q('c-rule-a2', '依照循環規律安排活動', rng => {
      const who = rng.pick(KIDS), activities = rng.sample(['跳繩', '拍球', '踢毽子', '走平衡木', '丟沙包'], 3);
      const n = rng.pick([7, 8, 9, 10, 11, 12]), answer = activities[(n - 1) % 3];
      const options = rng.shuffle(activities);
      return only(choiceItem(`${who}每天依序做一種活動：${activities.join('、')}。第一天做第一種活動，做完第三種後再從第一種重複。第 ${n} 天做哪種活動？`, options, [options.indexOf(answer)], {
        rubric: steps, work: 'large',
        solution: ['每 3 天依序重複一次。', `依序數到第 ${n} 天，是${answer}。`],
        mistake: '數到最後一種活動後，沒有從第一種重新開始。'
      }));
    }, ['R-3-2']),

    q('c-rule-d1', '讀取表中兩天的資料並求總數', rng => {
      const d = rng.int(2, 9), a = rng.int(20, 70);
      const [thing, unit] = rng.pick([['繪本', '本'], ['故事書', '本'], ['盆栽', '盆'], ['花苗', '株']]);
      const first = d, second = 2 * d, totalAdded = first + second, total = a + totalAdded;
      return pictured(table(['日期', '第一天', '第二天', '第三天', '第四天'], [
        [`新增${thing}`, ...range(1, 4).map(i => `${i * d} ${unit}`)]
      ]), numbersItem(`${['繪本', '故事書'].includes(thing) ? '圖書館的書架上' : '校園花圃裡'}原有 ${a} ${unit}${thing}。每天新增的數量如表。\n前兩天共新增幾${unit}？第二天新增後共有幾${unit}？`, [
        {label: '前兩天共新增', unit, value: totalAdded}, {label: '第二天新增後共有', unit, value: total}
      ], {
        solution: [`前兩天新增：${first} ＋ ${second} ＝ ${totalAdded}`, `第二天新增後：${a} ＋ ${totalAdded} ＝ ${total}`],
        mistake: '只把第二天新增的數量加到原有數量，漏掉第一天新增的數量。',
        work: 'large'
      }));
    }, ['R-3-2']),

    q('c-rule-d2', '從表中選出一排並找出循環順序', rng => {
      const shapes = rng.sample(['○', '△', '□', '☆', '◇'], 3), names = rng.sample(['甲排', '乙排', '丙排', '丁排'], 3);
      const rows = names.map((name, j) => [name, ...range(0, 5).map(i => shapes[(i + j) % 3])]);
      const k = rng.int(0, 2), target = rng.pick([8, 9, 11, 12]), answer = shapes[(target - 1 + k) % 3], options = rng.shuffle(shapes);
      return pictured(table(['排列', '第 1 個', '第 2 個', '第 3 個', '第 4 個', '第 5 個', '第 6 個'], rows),
        choiceItem(`每一排都照表中的順序一直重複。${names[k]}的第 ${target} 個圖形是什麼？`, options, [options.indexOf(answer)], {
          solution: [`先看${names[k]}，每 3 個圖形重複一次。`, `依序數到第 ${target} 個，是 ${answer}。`],
          mistake: '看錯排列，或沒有依照這一排的順序重複。', work: 'small'
        }));
    }, ['R-3-2']),

    q('c-rule-r1', '檢查相鄰數的間隔是否相同', rng => {
      const d = rng.int(2, 20), a = rng.int(10, 700), right = rng.pick([true, false]), who = rng.pick(KIDS);
      const row = [a, a + d, a + 2 * d, a + 3 * d + (right ? 0 : 1)];
      return only(claim(who, `這列數 ${row.join('、')}，每次都多 ${d}。`, right,
        [`前面的間隔是 ${d}。`, `${row[3]} － ${row[2]} ＝ ${row[3] - row[2]}。`, right ? '每次都多同樣多，說法對。' : '最後一次增加的數不同，說法不對。'],
        '只檢查前兩個數，沒有檢查後面的間隔。'));
    }, ['R-3-2']),

    q('c-rule-r2', '從後面的數倒推前面的數', rng => {
      const d = rng.int(2, 20), a = rng.int(30, 700), v = a + 3 * d;
      const [thing, unit, place] = rng.pick([['書', '本', '圖書館的新書區'], ['盆栽', '盆', '花市裡'], ['花苗', '株', '花圃裡']]);
      return only(numberItem(`${place}第一天有一些${thing}，之後每天增加 ${d} ${unit}。第四天有 ${v} ${unit}。第一天有幾${unit}？`, a, unit, {
        solution: [`往前一天要減 ${d}。`, `${v} － ${d} ＝ ${v - d}`, `${v - d} － ${d} ＝ ${v - 2 * d}`, `${v - 2 * d} － ${d} ＝ ${a}`],
        mistake: '從第四天往前只減一次。', work: 'small'
      }));
    }, ['R-3-2']),

    q('c-rule-r3', '找出同時符合兩個條件的數列', rng => {
      const d = rng.int(2, 12), a = rng.int(20, 700);
      const good = [a, a + d, a + 2 * d, a + 3 * d];
      const options = rng.shuffle([
        good.join('、'),
        [a, a + d, a + 2 * d, a + 3 * d + 1].join('、'),
        [a + 1, a + 1 + d, a + 1 + 2 * d, a + 1 + 3 * d].join('、')
      ]);
      return only(choiceItem(`哪一列數同時符合兩個條件？\n第一個數是 ${a}；每次多 ${d}。圈起來並說明理由。`, options, [options.indexOf(good.join('、'))], {
        explain: true, work: 'small',
        rubric: [{points: 4, desc: '圈選正確'}, {points: 3, desc: '說明第一個數符合條件'}, {points: 3, desc: '說明每次增加的數符合條件'}],
        solution: [`第一個數是 ${a}。`, `相鄰的數每次都多 ${d}。`],
        mistake: '只檢查第一個數，沒有檢查每次增加多少。',
        accepts: '理由要說明第一個數和每次增加的數都符合條件；用文字、算式或畫圖說明都可以。'
      }));
    }, ['R-3-2'])
  ];
  return TEMPLATES;
})();

// c-table
const cTable = (() => {
  const TEMPLATES = [
    q('c-table-b1', '從一維表格比較資料', rng => {
      const names = rng.sample(['故事書', '漫畫', '童詩', '科學書', '繪本'], 4);
      const values = until(
        () => names.map(() => rng.int(12, 80)),
        v => v[0] > v[1]
      );
      return pictured(
        table(['種類', ...names], [['本數', ...values]]),
        numberItem(`表中${names[0]}比${names[1]}多幾本？`, values[0] - values[1], '本', {
          solution: [
            `${names[0]}有 ${values[0]} 本，${names[1]}有 ${values[1]} 本。`,
            `${values[0]} － ${values[1]} ＝ ${values[0] - values[1]}`
          ],
          mistake: '看錯種類對應的本數，或把兩個本數相加。',
          work: 'small'
        })
      );
    }),

    q('c-table-b2', '從二維表格比較同一列資料', rng => {
      const names = rng.sample(['三年一班', '三年二班', '三年三班', '三年四班'], 3);
      const things = rng.sample(['故事書', '繪本', '童詩', '科學書'], 2);
      const values = until(
        () => names.map(() => things.map(() => rng.int(10, 70))),
        v => v[0][0] > v[0][1]
      );
      return pictured(
        table(['班級', ...things], names.map((name, i) => [name, ...values[i]])),
        numberItem(`表中記錄各班借書的本數。${names[0]}借的${things[0]}比${things[1]}多幾本？`, values[0][0] - values[0][1], '本', {
          solution: [
            `看${names[0]}那一列，兩種書分別是 ${values[0][0]} 本和 ${values[0][1]} 本。`,
            `${values[0][0]} － ${values[0][1]} ＝ ${values[0][0] - values[0][1]}`
          ],
          mistake: '看錯班級，或把兩種書的本數相加。',
          work: 'small'
        })
      );
    }),

    q('c-table-b3', '從表格找出最多的一項', rng => {
      const things = rng.sample(['跳繩', '踢毽子', '跑步', '游泳', '騎腳踏車'], 4);
      const values = rng.sample(range(10, 60), 4);
      const max = Math.max(...values);
      return pictured(
        table(['活動', ...things], [['人數', ...values]]),
        choiceItem('下表是全校運動社團各活動的參加人數。哪一種活動參加的人最多？', things, [values.indexOf(max)], {
          solution: [`${max} 人最多，對應${things[values.indexOf(max)]}。`],
          mistake: '把最少的人數看成最多。'
        })
      );
    }),

    q('c-table-a1', '從生活紀錄表合併資料並求剩餘', rng => {
      const days = rng.sample(['星期一', '星期二', '星期三', '星期四', '星期五'], 3);
      const values = days.map(() => rng.int(20, 80));
      const used = rng.int(10, values[0] + values[1] - 1);
      const kid = rng.pick(KIDS);
      const activity = rng.pick([
        ['收集落葉', '片'],
        ['摺紙鶴', '隻'],
        ['收集貼紙', '張']
      ]);
      const total = values[0] + values[1];
      return pictured(
        table(['日期', ...days], [['數量', ...values]]),
        wordItem(`${kid}記錄三天${activity[0]}的數量。把${days[0]}和${days[1]}的${activity[0].slice(2)}放在一起，送出 ${used} ${activity[1]}後，還剩幾${activity[1]}？`, total - used, activity[1], {
          rubric: twoSteps,
          solution: [
            `${values[0]} ＋ ${values[1]} ＝ ${total}`,
            `${total} － ${used} ＝ ${total - used}`
          ],
          mistake: '把第三天的數量也加進去，或忘了減掉送出的數量。'
        })
      );
    }),

    q('c-table-a2', '從活動紀錄表比較數量', rng => {
      const teams = rng.sample(['松鼠隊', '白兔隊', '青蛙隊', '小熊隊'], 3);
      const [a, b, c] = until(() => rng.sample(range(20, 90), 3), v => v[0] > v[1]);
      const kid = rng.pick(KIDS);
      return pictured(
        table(['隊伍', ...teams], [['回收紙盒數', a, b, c]]),
        wordItem(`${kid}記錄各隊回收的紙盒。${teams[0]}比${teams[1]}多回收幾個紙盒？`, a - b, '個', {
          solution: [
            `${teams[0]}有 ${a} 個，${teams[1]}有 ${b} 個。`,
            `${a} － ${b} ＝ ${a - b}`
          ],
          mistake: '看錯隊伍對應的紙盒數，或把兩隊的數量相加。'
        })
      );
    }),

    q('c-table-d1', '讀取二維表格並合併後比較', rng => {
      const classes = rng.sample(['三年一班', '三年二班', '三年三班', '三年四班'], 3);
      const fruits = rng.sample(['蘋果', '香蕉', '橘子', '芭樂'], 3);
      const values = until(
        () => classes.map(() => fruits.map(() => rng.int(10, 45))),
        v => v[0][0] + v[0][1] > v[0][2]
      );
      const [a, b, c] = values[0];
      return pictured(
        table(['班級', ...fruits], classes.map((name, i) => [name, ...values[i]])),
        numberItem(`表中是各班領到的水果數量。${classes[0]}的${fruits[0]}和${fruits[1]}合起來，比${fruits[2]}多幾個？`, a + b - c, '個', {
          equation: true,
          work: 'large',
          rubric: twoSteps,
          solution: [
            `${a} ＋ ${b} ＝ ${a + b}`,
            `${a + b} － ${c} ＝ ${a + b - c}`
          ],
          mistake: '只比較其中一種水果和第三種水果，或看錯班級。'
        })
      );
    }),

    q('c-table-d2', '依條件從表格找資料並比較', rng => {
      const teams = rng.sample(['松鼠隊', '白兔隊', '青蛙隊', '小熊隊'], 3);
      const events = rng.sample(['跳繩', '踢毽子', '拍球', '投球'], 2);
      const values = until(
        () => teams.map(() => events.map(() => rng.int(20, 90))),
        v => new Set(v.map(row => row[1])).size === 3
      );
      const max = Math.max(...values.map(row => row[1]));
      const index = values.findIndex(row => row[1] === max);
      return pictured(
        table(['隊伍', ...events], teams.map((name, i) => [name, ...values[i]])),
        choiceItem(`下表記錄各隊在活動中，每項完成的總次數。哪一隊${events[1]}的次數最多？`, teams, [index], {
          solution: [`只看${events[1]}那一欄，${max} 次最多，是${teams[index]}。`],
          mistake: '比較另一項活動的次數。'
        })
      );
    }),

    q('c-table-r1', '檢查是否把不同隊伍的資料加錯', rng => {
      const teams = rng.sample(['松鼠隊', '白兔隊', '青蛙隊', '小熊隊'], 3);
      const items = rng.sample(['故事書', '繪本', '童詩', '科學書'], 2);
      const values = until(
        () => teams.map(() => items.map(() => rng.int(10, 60))),
        v => v[0][1] !== v[1][0]
      );
      const right = rng.pick([true, false]);
      const total = values[0][0] + values[0][1];
      const wrong = values[0][0] + values[1][0];
      const text = right
        ? `我把${teams[0]}的${items[0]}和${items[1]}相加，得到 ${total} 本，所以${teams[0]}兩種書共有 ${total} 本。`
        : `我把${teams[0]}的${items[0]}和${teams[1]}的${items[0]}相加，得到 ${wrong} 本，所以${teams[0]}兩種書共有 ${wrong} 本。`;
      return pictured(
        table(['隊伍', ...items], teams.map((name, i) => [name, ...values[i]])),
        claim(rng.pick(KIDS), text, right, [
          `${teams[0]}的兩種書分別有 ${values[0][0]} 本和 ${values[0][1]} 本。`,
          `${values[0][0]} ＋ ${values[0][1]} ＝ ${total}。`,
          right ? '兩個本數都來自同一隊，說得對。' : '不能把另一隊的書加進來，說得不對。'
        ], '把另一隊同一種書的本數加進去。')
      );
    }),

    q('c-table-r2', '利用合計倒推表格中缺少的數', rng => {
      const teams = rng.sample(['松鼠隊', '白兔隊', '青蛙隊', '小熊隊'], 3);
      const a = rng.int(15, 65), b = rng.int(15, 65), c = rng.int(15, 65);
      return pictured(
        table(['隊伍', ...teams], [['植樹棵數', a, '□', c]]),
        numberItem(`三個志工隊一起參加植樹活動，一共種了 ${a + b + c} 棵樹。表中□裡是多少？`, b, '棵', {
          work: 'small',
          solution: [
            `已知兩隊共種了 ${a} ＋ ${c} ＝ ${a + c} 棵。`,
            `${a + b + c} － ${a + c} ＝ ${b}`
          ],
          mistake: '只從總數減去其中一隊，忘了另一隊。'
        })
      );
    }),

    q('c-table-r3', '從表格找出同時符合兩個條件的隊伍', rng => {
      const teams = rng.sample(['松鼠隊', '白兔隊', '青蛙隊', '小熊隊'], 3);
      const activities = rng.sample(['跳繩', '拍球', '踢毽子', '投球'], 2);
      const limits = [rng.int(30, 50), rng.int(30, 50)];
      const values = until(
        () => teams.map(() => [rng.int(20, 65), rng.int(20, 65)]),
        v => v.filter(row => row[0] > limits[0] && row[1] > limits[1]).length === 1
      );
      const index = values.findIndex(row => row[0] > limits[0] && row[1] > limits[1]);
      const equalNotes = values.flatMap((row, i) => row.flatMap((n, j) =>
        n === limits[j] ? [`${teams[i]}的${activities[j]}是 ${n} 次，等於 ${limits[j]} 次，不是超過。`] : []
      ));
      return pictured(
        table(['隊伍', ...activities], teams.map((name, i) => [name, ...values[i]])),
        choiceItem(`哪一隊${activities[0]}超過 ${limits[0]} 次，而且${activities[1]}也超過 ${limits[1]} 次？`, teams, [index], {
          explain: true,
          work: 'small',
          solution: [
            `${teams[index]}的兩項分別是 ${values[index][0]} 次和 ${values[index][1]} 次，都超過指定次數。`,
            ...equalNotes,
            '其他隊至少有一項沒有超過。'
          ],
          mistake: '只檢查其中一項活動，或把等於當成超過。',
          accepts: '圈選、打勾或寫出隊名都可以；理由說明兩項都符合即可。'
        })
      );
    }),

    q('c-table-b4', '用總數算出表格的空格', rng => {
      const things = rng.sample(['紅色紙卡', '藍色紙卡', '黃色紙卡', '綠色紙卡'], 3);
      const values = rng.sample(range(12, 60), 3);
      const k = rng.int(0, 2);
      return pictured(
        table(['種類', ...things], [['張數', ...values.map((n, i) => i === k ? '□' : n)]]),
        numberItem(`三種紙卡合起來有 ${values[0] + values[1] + values[2]} 張。表中□要填多少？`, values[k], '張', {
          solution: [`另外兩種合起來有 ${values.filter((_, i) => i !== k).join(' ＋ ')} ＝ ${values[0] + values[1] + values[2] - values[k]} 張。`, `${values[0] + values[1] + values[2]} － ${values[0] + values[1] + values[2] - values[k]} ＝ ${values[k]}`],
          mistake: '只從總數減掉其中一種。', work: 'small'
        })
      );
    }),

    q('c-table-b5', '根據分類紀錄填入二維表格', rng => {
      const teams = rng.sample(['松鼠隊', '白兔隊', '青蛙隊', '小熊隊'], 2);
      const things = rng.sample(['紙盒', '寶特瓶', '鋁罐', '報紙'], 2);
      const values = until(
        () => teams.map(() => things.map(() => rng.int(12, 50))),
        v => new Set(v.flat()).size === 4
      );
      const i = rng.int(0, 1), j = rng.int(0, 1);
      const records = rng.shuffle(teams.flatMap((team, x) =>
        things.map((thing, y) => `${team}收集${thing} ${values[x][y]} 個`)
      ));
      return pictured(
        table(['隊伍', ...things], teams.map((team, x) => [
          team,
          ...things.map((_, y) => x === i && y === j ? '□' : values[x][y])
        ])),
        numberItem(`根據收集紀錄填表：${records.join('；')}。表中□要填多少？`, values[i][j], '個', {
          solution: [`□在${teams[i]}那一列、${things[j]}那一欄，應填 ${values[i][j]}。`],
          mistake: '只看隊伍或只看物品，填入另一筆紀錄。'
        })
      );
    })
  ];
  return TEMPLATES;
})();

export const TEMPLATES = [...cFrac, ...cFracadd, ...cDec, ...cInverse, ...cRule, ...cTable];
