// 三年級題型：整數。每個主題各自一段，寫法見 docs/math-300/CONTRACT.md。
import {template, only, pictured, numberItem, wordItem, verticalItem, choiceItem, orderItem, divItem, drawItem, until, sum, range, countCarries, countBorrows, steps, twoSteps, KIDS} from './math-kit.js';

const q = (id, evidence, build, codes = null) => template(id, id.slice(0, id.lastIndexOf('-')), {b: 'basic', a: 'applied', d: 'data', r: 'reason'}[id.split('-').at(-1)[0]], evidence, build, codes);
// A kind whose questions changed after release gets the next version.
const revised = (version, ...rest) => ({...q(...rest), version});
const claim = (who, text, right, solution, mistake, accepts = '寫字、寫算式或畫圖說明都可以。') => choiceItem(`${who}說：「${text}」說得對嗎？圈起來，再寫出理由。`, ['對', '不對'], [right ? 0 : 1], {explain: true, solution, mistake, accepts, work: 'small'});
const table = (head, rows) => ({type: 'table', head, rows});

// c-n10000
const cN10000 = (() => {
  const TEMPLATES = [
    q('c-n10000-b1', '認識千位的位值', rng => {
      const n = rng.int(1001, 9999), digit = Math.floor(n / 1000);
      return only(numberItem(`${n} 的千位數字表示多少？`, digit * 1000, '', {
        solution: [`千位的 ${digit} 表示 ${digit} 個千，也就是 ${digit * 1000}。`],
        mistake: '只寫千位的數字，沒有寫出它表示的數。'
      }));
    }),
    q('c-n10000-b2', '依位值組成四位數', rng => {
      const a = rng.int(1, 9), b = rng.int(1, 9), c = rng.int(1, 9);
      const n = a * 1000 + b * 10 + c;
      return only(numberItem(`${a} 個千、${b} 個十和 ${c} 個一合起來是多少？`, n, '', {
        solution: ['百位沒有數量，要寫 0。', `這個數是 ${n}。`],
        mistake: '漏寫百位的 0，把四位數寫成三位數。'
      }));
    }),
    q('c-n10000-b3', '排列四位數的大小', rng => {
      const base = rng.int(1, 9) * 1000 + rng.int(0, 8) * 100;
      const values = rng.sample(range(base, base + 99), 4);
      const sorted = [...values].sort((a, b) => a - b);
      return only(orderItem(`把這些數從小排到大：${values.join('、')}`, sorted, {
        solution: ['從最高位開始比較，一樣時再比下一位。', `由小到大是 ${sorted.join('、')}。`],
        mistake: '千位、百位相同時，沒有繼續比較十位和個位。'
      }));
    }),
    q('c-n10000-b4', '讀寫四位數', rng => {
      const digitNames = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
      const a = rng.int(1, 9), b = rng.int(1, 9), c = rng.int(1, 9), d = rng.int(1, 9);
      const n = a * 1000 + b * 100 + c * 10 + d;
      const text = `${digitNames[a]}千${digitNames[b]}百${digitNames[c]}十${digitNames[d]}`;
      return only(numberItem(`把「${text}」用數字寫出來。`, n, '', {
        solution: [`千位到個位依序是 ${a}、${b}、${c}、${d}，寫成 ${n}。`],
        mistake: '把百位和十位的數字寫反。'
      }));
    }),
    q('c-n10000-b5', '認識一萬和百的關係', rng => {
      const n = rng.int(1, 99);
      return only(numberItem(`${n} 個百再加上幾個百，合起來是一萬？`, 100 - n, '個百', {
        solution: ['一萬是 100 個百。', `100 － ${n} ＝ ${100 - n}，還需要 ${100 - n} 個百。`],
        mistake: '把一萬當成 10 個百。'
      }));
    }),
    q('c-n10000-b6', '跨千數到一萬', rng => {
      const gap = rng.int(2, 9), start = 10000 - gap, hole = rng.int(1, gap - 1);
      const row = range(0, gap).map(i => i === hole ? '（　　）' : String(start + i));
      return only(numberItem(`每次往後數 1，填出空格的數：\n${row.join('、')}`, start + hole, '', {
        solution: [`每次多 1，${start + hole - 1} 的下一個數是 ${start + hole}。`, '9999 的下一個數是 10000。'],
        mistake: '接近 10000 時，沒有照順序每次加 1。'
      }));
    }),
    q('c-n10000-a1', '依包裝和散裝數量求總數', rng => {
      const a = rng.int(1, 8), b = rng.int(1, 8), c = rng.int(1, 9);
      const [thing, unit] = rng.pick([['貼紙', '張'], ['吸管', '支'], ['珠子', '顆'], ['紙卡', '張']]);
      const n = a * 1000 + (b + 1) * 100;
      return only(wordItem(`${rng.pick(KIDS)}整理${thing}。每大盒裝 1000 ${unit}，每小盒裝 100 ${unit}。有 ${a} 個裝滿的大盒、${b} 個裝滿的小盒，還有散裝的 ${c} ${unit}和 ${100 - c} ${unit}。全部合起來有幾${unit}？`, n, unit, {
        rubric: twoSteps,
        solution: [`散裝的合起來是 ${c} ＋ ${100 - c} ＝ 100 ${unit}，剛好裝滿一小盒。`, `共有 ${a} 個千和 ${b + 1} 個百，是 ${n} ${unit}。`],
        mistake: '散裝的湊成 100 後，忘了多算一個百。'
      }));
    }),
    q('c-n10000-a2', '依編號找下一個數', rng => {
      const n = rng.pick([rng.int(1000, 9999), rng.int(1, 9) * 1000 - 1, 9999]);
      const [place, item] = rng.pick([['圖書館', '借書證'], ['活動中心', '入場證'], ['展覽館', '參觀證'], ['運動會', '號碼牌']]);
      return only(wordItem(`${place}依序發${item}，每張的號碼比前一張多 1。${rng.pick(KIDS)}拿到 ${n} 號，接著發出的號碼是多少？`, n + 1, '號', {
        solution: [`接著發出的號碼比 ${n} 多 1，是 ${n + 1}。`],
        mistake: '遇到末位是 9 時，沒有往前一位進 1。'
      }));
    }),
    q('c-n10000-a3', '選擇需要的資料並求總數', rng => {
      const a = rng.int(1, 4) * 1000, b = rng.int(1, 4) * 100, extra = rng.int(1, 9) * 100;
      const [thing, unit] = rng.pick([['紙卡', '張'], ['貼紙', '張'], ['珠子', '顆'], ['吸管', '支']]);
      return only(wordItem(`${rng.pick(KIDS)}整理${thing}。第一箱有 ${a} ${unit}，第二箱有 ${b} ${unit}，第三箱有 ${extra} ${unit}。第一箱和第二箱合起來有幾${unit}？`, a + b, unit, {
        solution: ['只要合併第一箱和第二箱。', `${a} ＋ ${b} ＝ ${a + b}。`],
        mistake: '把第三箱的數量也加進去。'
      }));
    }),
    q('c-n10000-d1', '從表中合併資料再比較', rng => {
      const names = rng.sample(['閱讀隊', '故事隊', '探險隊', '創意隊', '科學隊'], 4);
      const v = until(() => {
        const a = rng.int(8, 30) * 100, b = rng.int(8, 30) * 100;
        const delta = rng.int(1, 5) * 100;
        const more = rng.pick([true, false]);
        return {a, b, c: a + b + (more ? delta : -delta), other: rng.int(10, 60) * 100};
      }, x => x.c >= 1000 && x.c <= 9000 && x.other !== x.a && x.other !== x.b && x.other !== x.c);
      const combined = v.a + v.b, difference = Math.abs(combined - v.c);
      const side = combined > v.c ? `${names[0]}和${names[1]}合起來` : names[2];
      const rows = rng.shuffle([
        [names[0], `${v.a} 張`], [names[1], `${v.b} 張`],
        [names[2], `${v.c} 張`], [names[3], `${v.other} 張`]
      ]);
      const options = rng.shuffle([
        `${names[0]}和${names[1]}合起來較多，多 ${difference} 張`,
        `${names[2]}較多，多 ${difference} 張`,
        '兩邊一樣多'
      ]);
      const answer = combined > v.c
        ? options.indexOf(`${names[0]}和${names[1]}合起來較多，多 ${difference} 張`)
        : options.indexOf(`${names[2]}較多，多 ${difference} 張`);
      return pictured(table(['隊伍', '收集的紙張數'], rows),
        choiceItem(`${names[0]}和${names[1]}合起來，和${names[2]}相比，哪邊較多？多幾張？`, options, [answer], {
          solution: [`${v.a} ＋ ${v.b} ＝ ${combined}。`, `比較 ${combined} 和 ${v.c}，${side}較多。`, `${Math.max(combined, v.c)} － ${Math.min(combined, v.c)} ＝ ${difference}。`],
          mistake: '只比較單獨一隊的數量，沒有先合併指定的兩隊。',
          work: 'large'
        }));
    }),
    q('c-n10000-d2', '依兩個條件從表中找出數量', rng => {
      const low = rng.int(21, 60) * 100, high = low + rng.int(5, 9) * 100, inside = rng.int(1, 3);
      const near = until(() => [...Array.from({length: inside}, () => rng.int(low + 5, high - 5)),
        ...Array.from({length: 5 - inside}, (_, i) => i % 2 ? rng.int(low - 900, low - 5) : rng.int(high + 5, high + 900))], v => new Set(v).size === 5);
      const names = rng.shuffle(['東門', '西門', '南門', '北門', '中門']);
      return pictured(table(['入口', '入場人數'], rng.shuffle(near).map((v, i) => [names[i], `${v} 人`])),
        numberItem(`入場人數比 ${low} 人多，又比 ${high} 人少的入口有幾個？`, inside, '個', {
          solution: [`先看千位，再看百位，找出在 ${low} 和 ${high} 之間的數。`, `有 ${near.slice(0, inside).join('、')}，一共 ${inside} 個。`],
          mistake: '只看其中一個條件。',
          work: 'small'
        }));
    }),
    q('c-n10000-r1', '檢查漏寫零的位值錯誤', rng => {
      const a = rng.int(1, 9), b = rng.int(1, 9), c = rng.int(1, 9);
      const correct = a * 1000 + b * 100 + c, wrong = a * 100 + b * 10 + c;
      const right = rng.pick([true, false]);
      return only(claim(rng.pick(KIDS), `${a} 個千、${b} 個百和 ${c} 個一合起來是 ${right ? correct : wrong}。`, right,
        [`千位寫 ${a}，百位寫 ${b}，十位沒有數量，要寫 0。`, `這個數是 ${correct}。`],
        '十位沒有數量時漏寫 0。'));
    }),
    q('c-n10000-r2', '依條件找出數字', rng => {
      const a = rng.int(1, 9), b = rng.int(1, 8), d = rng.int(1, 9);
      const n = a * 1000 + b * 100 + (b + 1) * 10 + d;
      return only(numberItem(`猜一個四位數。千位是 ${a}，百位是 ${b}，個位是 ${d}。十位的數字比百位的數字多 1。這個數是多少？`, n, '', {
        solution: [`百位是 ${b}，十位比它多 1，是 ${b + 1}。`, `依序寫出四個數字，是 ${n}。`],
        mistake: '把十位的數字算成比百位少 1。',
        work: 'small'
      }));
    }),
    q('c-n10000-r3', '分兩步倒推原來的數', rng => {
      const n = rng.int(1000, 9890);
      const first = rng.pick([100, 200]), second = rng.pick([10, 20, 30]);
      const start = Math.min(n, 10000 - first - second);
      const after = start + first + second;
      return only(numberItem(`${rng.pick(KIDS)}從一個數先往後數 ${first}，再往後數 ${second}，停在 ${after}。原來的數是多少？`, start, '', {
        solution: [`先從 ${after} 往前數 ${second}，到 ${start + first}。`, `再往前數 ${first}，回到 ${start}。`],
        mistake: '只往前數一次，忘了還要退回另一段。',
        work: 'small'
      }));
    })
  ];
  return TEMPLATES;
})();

// c-line
const cLine = (() => {
  const lineFigure = (start, step, marks = []) => ({
    type: 'numberline',
    ticks: 6,
    width: 64,
    labels: [
      {at: 0, text: String(start)},
      {at: 2, text: String(start + 2 * step)},
      {at: 6, text: String(start + 6 * step)}
    ],
    marks
  });

  // The curriculum note for N-3-11: a number line starts at 0.
  const lineValues = rng => ({start: 0, step: rng.pick([10, 20, 50, 100, 200, 500, 1000])});

  const TEMPLATES = [
    revised(2, 'c-line-b1', '由平分的格數報讀數線上的數', rng => {
      const ticks = rng.pick([5, 10]), step = rng.pick([10, 20, 50, 100, 200, 500, 1000]), end = ticks * step;
      const at = rng.int(1, ticks - 1), value = at * step;
      return pictured(
        {type: 'numberline', ticks, width: 64, labels: [{at: 0, text: '0'}, {at: ticks, text: String(end)}], marks: [{at, text: '甲'}]},
        numberItem('數線上，甲表示多少？', value, '', {
          solution: [
            `0 到 ${end} 平分成 ${ticks} 格，每格表示 ${step}。`,
            `從 0 往右數 ${at} 格，甲是 ${value}。`
          ],
          mistake: '沒有先算一格表示多少，就把一格當成 1。',
          work: 'small'
        })
      );
    }),

    revised(2, 'c-line-b2', '在數線上標示整數', rng => {
      const {start, step} = lineValues(rng);
      const at = rng.pick([1, 3, 4, 5]);
      const value = start + at * step;
      return pictured(
        lineFigure(start, step),
        drawItem(
          `在數線上用箭頭標出 ${value}，並寫上甲。`,
          `在從 ${start} 的刻度向右數 ${at} 格的刻度畫箭頭，標上甲。`,
          {
            rubric: [
              {points: 10, desc: `箭頭指向 ${value} 所在的刻度，並標上甲`}
            ],
            solution: [
              `每格表示 ${step}。`,
              `從 ${start} 向右數 ${at} 格，是 ${value}。`
            ],
            mistake: '從左端的刻度開始，把刻度數當成格數。',
            accepts: '箭頭指到正確刻度並標上甲即可。',
            work: 'small'
          }
        )
      );
    }),

    q('c-line-b3', '在數線上向左或向右移動', rng => {
      const {start, step} = lineValues(rng);
      const right = rng.pick([true, false]);
      const from = right ? rng.int(0, 2) : rng.int(4, 6);
      const count = rng.int(2, 3);
      const to = right ? from + count : from - count;
      const a = start + from * step;
      const b = start + to * step;
      return only(numberItem(
        `在數線上，從 ${a} 向${right ? '右' : '左'}移動 ${count} 格，每格表示 ${step}。到達的數是多少？`,
        b, '', {
          solution: [
            `移動 ${count} 格，共${right ? '增加' : '減少'} ${count * step}。`,
            `${a} ${right ? '＋' : '－'} ${count * step} ＝ ${b}`
          ],
          mistake: `只${right ? '加' : '減'} ${count}，沒有看每格表示多少。`,
          work: 'small'
        }
      ));
    }),

    q('c-line-b4', '認識數線上的 0 和起點', rng => {
      const step = rng.pick([10, 20, 50, 100, 200, 500]);
      const at = rng.int(1, 5);
      const value = at * step;
      return pictured(
        lineFigure(0, step, [{at, text: '甲'}]),
        numberItem('數線從 0 開始。甲表示多少？', value, '', {
          solution: [
            `從 0 到 ${2 * step} 是 2 格，每格表示 ${step}。`,
            `從 0 向右數 ${at} 格，甲是 ${value}。`
          ],
          mistake: '把 0 的刻度當成已經數過 1 格。',
          work: 'small'
        })
      );
    }),

    revised(2, 'c-line-b5', '利用數線比較整數大小', rng => {
      const {start, step} = lineValues(rng);
      const left = rng.pick([1, 3]);
      const right = rng.pick([4, 5]);
      const names = rng.shuffle(['甲', '乙']);
      return pictured(
        lineFigure(start, step, [
          {at: left, text: names[0]},
          {at: right, text: names[1]}
        ]),
        choiceItem('哪個位置表示的數比較大？圈起來。', ['甲', '乙'], [names[1] === '甲' ? 0 : 1], {
          solution: [
            `${names[0]}在${names[1]}的左邊。`,
            `數線上越右邊的數越大，所以${names[1]}表示的數比較大。`
          ],
          mistake: '把數線上越左邊的數看成越大。',
          work: 'small'
        })
      );
    }),

    q('c-line-a1', '用數線上的前進解決里程問題', rng => {
      const start = rng.int(10, 65) * 100;
      const first = rng.int(2, 10) * 100;
      const second = rng.int(2, 10) * 100;
      const middle = start + first;
      const end = middle + second;
      const kid = rng.pick(KIDS);
      const vehicle = rng.pick(['腳踏車', '電動輔助腳踏車']);
      return only(wordItem(
        `${kid}騎${vehicle}。里程表原來是 ${start} 公尺，先騎了 ${first} 公尺，休息後又騎了 ${second} 公尺。把讀數想成數線上的位置，現在里程表是幾公尺？`,
        end, '公尺', {
          rubric: twoSteps,
          solution: [
            `先騎完第一段：${start} ＋ ${first} ＝ ${middle}。`,
            `再騎完第二段：${middle} ＋ ${second} ＝ ${end}。`
          ],
          mistake: '只加上第一段路程，忘了再加第二段。'
        }
      ));
    }),

    q('c-line-a2', '用數線上的位置差解決行程問題', rng => {
      const start = rng.int(5, 40) * 100;
      const distance = rng.int(3, 20) * 100;
      const end = start + distance;
      const kid = rng.pick(KIDS);
      const place = rng.pick(['公園步道', '河濱步道', '森林步道']);
      return only(wordItem(
        `${kid}在${place}散步。步道標示都是從步道起點量起的距離。${kid}從 ${start} 公尺標示走到前方的 ${end} 公尺標示。把標示看成數線上的位置，走了幾公尺？`,
        distance, '公尺', {
          solution: [
            '兩個標示之間的距離，用較大的數減較小的數。',
            `${end} － ${start} ＝ ${distance}`
          ],
          mistake: '把終點的標示直接當成走過的距離。'
        }
      ));
    }),

    q('c-line-a3', '用數線位置解決行程問題並選取資料', rng => {
      const start = rng.int(2, 20) * 100;
      const distance = rng.int(3, 15) * 100;
      const end = start + distance;
      const total = end + rng.int(2, 15) * 100;
      const kid = rng.pick(KIDS);
      const place = rng.pick(['河濱步道', '森林步道', '公園步道']);
      return only(wordItem(
        `${place}全長 ${total} 公尺，沿路標示從步道起點量起的距離。${kid}從 ${start} 公尺標示走到 ${end} 公尺標示。走了幾公尺？`,
        distance, '公尺', {
          solution: [
            '要求兩個標示之間的距離，步道全長用不到。',
            `${end} － ${start} ＝ ${distance}`
          ],
          mistake: '用步道全長減去起點標示，求成從出發處到步道終點的距離。'
        }
      ));
    }),

    revised(2, 'c-line-d1', '判讀數線並比較兩段距離', rng => {
      const {start, step} = lineValues(rng);
      const a = 1;
      const b = 3;
      const c = rng.pick([4, 5, 6]);
      const first = (b - a) * step;
      const second = (c - b) * step;
      const answer = first > second ? 0 : first < second ? 1 : 2;
      return pictured(
        lineFigure(start, step, [
          {at: a, text: '甲'},
          {at: b, text: '乙'},
          {at: c, text: '丙'}
        ]),
        choiceItem(
          '甲到乙、乙到丙，哪一段表示的數相差比較多？圈起來。',
          ['甲到乙', '乙到丙', '兩段一樣多'],
          [answer],
          {
            solution: [
              `每格表示 ${step}。甲到乙相差 ${first}，乙到丙相差 ${second}。`,
              first === second
                ? '兩段相差的數一樣多。'
                : `${Math.max(first, second)} 比 ${Math.min(first, second)} 大，所以${answer === 0 ? '甲到乙' : '乙到丙'}相差比較多。`
            ],
            mistake: '把刻度上的數當成兩點之間相差的數。',
            work: 'small'
          }
        )
      );
    }),

    revised(2, 'c-line-d2', '從數線選出符合兩個條件的位置', rng => {
      const {start, step} = lineValues(rng);
      // One mark is below the limits and one is above them, so each condition rules something out.
      const positions = rng.shuffle([1, 3, 4, 5]);
      const names = ['甲', '乙', '丙', '丁'];
      const lower = start + 2 * step;
      const upper = start + 4 * step + step / 2;
      const indexes = positions.flatMap((at, i) =>
        start + at * step > lower && start + at * step < upper ? [i] : []
      );
      const selected = indexes.map(i => names[i]);
      return pictured(
        lineFigure(start, step, positions.map((at, i) => ({at, text: names[i]}))),
        choiceItem(
          `哪些位置表示的數比 ${lower} 大，又比 ${upper} 小？全部圈起來。`,
          names, indexes, {
            multi: true,
            solution: [
              `每格表示 ${step}。`,
              ...positions.map((at, i) => `${names[i]}表示 ${start + at * step}。`),
              `${selected.join('、')}表示的數同時符合兩個條件。`
            ],
            mistake: `只看比 ${lower} 大，忘了也要比 ${upper} 小。`,
            work: 'small'
          }
        )
      );
    }),

    revised(2, 'c-line-r1', '檢查數線刻度的常見錯誤', rng => {
      const {start, step} = lineValues(rng);
      const right = rng.pick([true, false]);
      const said = right ? step : 2 * step;
      return pictured(
        lineFigure(start, step),
        claim(
          rng.pick(KIDS),
          `從 ${start} 到 ${start + 2 * step} 相差 ${2 * step}，所以每一格表示 ${said}。`,
          right,
          [
            `這兩個數之間有 2 格，每格表示 ${step}。`,
            right ? '所以說得對。' : '把兩格的差當成一格的差，所以說得不對。'
          ],
          '只看兩個數的差，沒有數中間有幾格。',
          '能說明兩個標示之間有 2 格，並指出每格表示多少即可。'
        )
      );
    }),

    q('c-line-r2', '由兩次移動後的位置倒推原來的位置', rng => {
      const step = rng.pick([10, 50, 100, 200]);
      const first = rng.int(2, 5);
      const second = rng.int(1, first - 1);
      const firstRight = rng.pick([true, false]);
      const start = until(
        () => rng.int(10, 70) * 100,
        n => firstRight
          ? n + first * step <= 10000
          : n - first * step >= 0
      );
      const middle = firstRight ? start + first * step : start - first * step;
      const end = firstRight ? middle - second * step : middle + second * step;
      const recovered = firstRight ? end + second * step : end - second * step;
      return only(numberItem(
        `數線上每格表示 ${step}。從某個數先向${firstRight ? '右' : '左'}移動 ${first} 格，再向${firstRight ? '左' : '右'}移動 ${second} 格，到達 ${end}。原來的數是多少？`,
        start, '', {
          solution: [
            `從 ${end} 先向${firstRight ? '右' : '左'}倒回 ${second} 格，回到 ${recovered}。`,
            `再向${firstRight ? '左' : '右'}倒回 ${first} 格，回到 ${start}。`
          ],
          mistake: '倒推時先倒回第一段，沒有先倒回最後一段。',
          work: 'small'
        }
      ));
    }),

    q('c-line-r3', '比較兩種數線移動方式', rng => {
      const step = rng.pick([10, 50, 100, 200]);
      const start = rng.int(10, 60) * 100;
      const a = rng.int(3, 5);
      const b = rng.int(2, a - 1);
      const c = a - b + rng.pick([1, 2]);
      const choices = ['甲到達的數較大', '乙到達的數較大', '兩人到達的數一樣大'];
      const reverse = rng.pick([true, false]);
      const first = reverse ? c : a - b;
      const second = reverse ? a - b : c;
      const firstText = reverse ? `向右 ${c} 格` : `先向右 ${a} 格，再向左 ${b} 格`;
      const secondText = reverse ? `先向右 ${a} 格，再向左 ${b} 格` : `向右 ${c} 格`;
      const answer = first > second ? 0 : 1;
      return only(choiceItem(
        `甲、乙都從數線上的 ${start} 出發，每格表示 ${step}。甲${firstText}；乙${secondText}。誰到達的數較大？圈起來，再寫出理由。`,
        choices, [answer], {
          explain: true,
          solution: [
            `先向右 ${a} 格再向左 ${b} 格，和向右 ${a - b} 格一樣。`,
            `另一種走法向右 ${c} 格，所以${answer === 0 ? '甲' : '乙'}到達的數較大。`
          ],
          mistake: '把向左移動的格數也當成向右移動。',
          accepts: '比較最後的位置，或比較兩種走法向右移動的格數，都可以。',
          work: 'small'
        }
      ));
    })
  ];
  return TEMPLATES;
})();

// c-add4
const cAdd4 = (() => {
  const add4 = rng => until(
    () => ({a: rng.int(1000, 6500), b: rng.int(300, 3400)}),
    v => v.a + v.b <= 9999 && countCarries(v.a, v.b) >= 2
  );

  const sub4 = rng => until(
    () => ({a: rng.int(3000, 9500), b: rng.int(300, 2800)}),
    v => v.a > v.b && countBorrows(v.a, v.b) >= 2
  );

  const nearHundred = n => Math.floor((n + 50) / 100) * 100;

  const estimateNumbers = rng => {
    const endings = rng.shuffle([
      rng.int(1, 49),
      rng.int(51, 99)
    ]);
    return [
      rng.int(11, 39) * 100 + endings[0],
      rng.int(11, 39) * 100 + endings[1]
    ];
  };

  const TEMPLATES = [
    q('c-add4-b1', '用直式計算多次進位的加法', rng => {
      const {a, b} = add4(rng);
      return only(verticalItem(a, '+', b, {
        rubric: [
          {points: 3, desc: '相同位數對齊'},
          {points: 4, desc: '各位計算與進位正確'},
          {points: 3, desc: '答案正確'}
        ],
        accepts: '進位可以用小數字或其他清楚的記號表示。',
        solution: [
          '相同位數對齊，從個位開始算，滿十要進位。',
          `${a} ＋ ${b} ＝ ${a + b}`
        ],
        mistake: '進位的 1 忘了加。'
      }));
    }),

    q('c-add4-b2', '用直式計算多次退位的減法', rng => {
      const {a, b} = sub4(rng);
      return only(verticalItem(a, '-', b, {
        rubric: [
          {points: 3, desc: '相同位數對齊'},
          {points: 4, desc: '各位計算與退位正確'},
          {points: 3, desc: '答案正確'}
        ],
        accepts: '退位可以用小數字或其他清楚的記號表示。',
        solution: [
          '相同位數對齊，從個位開始算，不夠減時向前一位退位。',
          '前一位是 0 時，要再向更高一位退位。',
          `${a} － ${b} ＝ ${a - b}`
        ],
        mistake: '退位後，前一位忘了少 1。'
      }));
    }),

    q('c-add4-b3', '用整百估算加法', rng => {
      const [a, b] = estimateNumbers(rng);
      const x = nearHundred(a), y = nearHundred(b);
      return only(numberItem(
        `${a} 和 ${b} 各用最接近的整百表示，再相加，大約是多少？恰好在兩個整百中間時，用較大的整百表示。`,
        x + y,
        '',
        {
          solution: [
            `${a} 接近 ${x}，${b} 接近 ${y}。`,
            `${x} ＋ ${y} ＝ ${x + y}`
          ],
          mistake: '直接去掉後兩位，沒有判斷哪個整百比較接近。',
          work: 'small'
        }
      ));
    }, ['N-3-2', 'N-3-8']),

    q('c-add4-b4', '用整百估算減法', rng => {
      const [a, b] = estimateNumbers(rng).sort((x, y) => y - x);
      const x = nearHundred(a), y = nearHundred(b);
      return only(numberItem(
        `${a} 和 ${b} 各用最接近的整百表示，再用較大的結果減較小的結果，大約是多少？恰好在兩個整百中間時，用較大的整百表示。`,
        x - y,
        '',
        {
          solution: [
            `${a} 接近 ${x}，${b} 接近 ${y}。`,
            `${x} － ${y} ＝ ${x - y}`
          ],
          mistake: '直接去掉後兩位，沒有判斷哪個整百比較接近。',
          work: 'small'
        }
      ));
    }, ['N-3-2', 'N-3-8']),

    q('c-add4-a1', '用兩步計算活動後的剩餘數量', rng => {
      const {a, b} = add4(rng);
      const total = a + b;
      const used = rng.int(10, Math.floor((total - 300) / 100)) * 100;
      const [place, thing, unit, action] = rng.pick([
        ['農場', '樹苗', '棵', '種下'],
        ['回收站', '寶特瓶', '個', '送去回收'],
        ['圖書館', '書', '本', '送到分館']
      ]);
      return only(wordItem(
        `${place}上午收到 ${a} ${unit}${thing}，下午又收到 ${b} ${unit}。後來${action} ${used} ${unit}。還剩下幾${unit}？`,
        total - used,
        unit,
        {
          rubric: twoSteps,
          solution: [
            `${a} ＋ ${b} ＝ ${total}`,
            `${total} － ${used} ＝ ${total - used}`
          ],
          mistake: '只算收到的總數，忘了減去後來處理的數量。'
        }
      ));
    }),

    q('c-add4-a2', '用減法求剩餘數量', rng => {
      const {a, b} = sub4(rng);
      const [place, thing, unit, action] = rng.pick([
        ['學校', '書籤', '張', '活動送出'],
        ['印刷廠', '海報', '張', '送出'],
        ['倉庫', '積木', '塊', '取出']
      ]);
      return only(wordItem(
        `${place}原有 ${a} ${unit}${thing}，${action} ${b} ${unit}。還剩下幾${unit}？`,
        a - b,
        unit,
        {
          solution: [
            '從原有的數量減去取出的數量。',
            `${a} － ${b} ＝ ${a - b}`
          ],
          mistake: '退位後，前一位忘了少 1。'
        }
      ));
    }),

    q('c-add4-d1', '從表中合併資料後比較', rng => {
      const names = rng.sample(['故事書', '科學書', '圖畫書', '童詩集'], 4);
      const {a, b, c, d} = until(
        () => {
          const pair = add4(rng);
          return {
            ...pair,
            c: rng.int(500, 4000),
            d: rng.int(500, 4000)
          };
        },
        v => v.a + v.b > v.c &&
          new Set([v.a, v.b, v.c, v.d]).size === 4
      );
      const counts = [a, b, c, d];
      const rows = rng.shuffle(names.map((name, i) => [name, `${counts[i]} 本`]));
      const total = a + b;
      return pictured(
        table(['種類', '本數'], rows),
        numberItem(
          `圖書館各種書的本數如表。${names[0]}和${names[1]}合起來，比${names[2]}多幾本？`,
          total - c,
          '本',
          {
            equation: true,
            work: 'large',
            rubric: twoSteps,
            solution: [
              `${names[0]}和${names[1]}合起來：${a} ＋ ${b} ＝ ${total}。`,
              `${total} － ${c} ＝ ${total - c}`
            ],
            mistake: '只算兩種書合起來的本數，忘了再和另一種書比較。'
          }
        )
      );
    }),

    q('c-add4-d2', '從表中找最多與最少再求差', rng => {
      const days = ['星期一', '星期二', '星期三', '星期四'];
      const values = until(
        () => rng.sample(range(10, 80), 4).map(n => n * 100),
        v => Math.max(...v) - Math.min(...v) >= 1000
      );
      const hi = Math.max(...values), lo = Math.min(...values);
      const [place, subject] = rng.pick([
        ['博物館', '參觀人數'],
        ['動物園', '入園人數'],
        ['車站', '搭車人數']
      ]);
      return pictured(
        table(['日期', subject], days.map((day, i) => [day, `${values[i]} 人`])),
        numberItem(
          `表中記錄某${place}四天的${subject}。人數最多的一天比最少的一天多幾人？`,
          hi - lo,
          '人',
          {
            equation: true,
            work: 'large',
            solution: [
              `最多 ${hi} 人，最少 ${lo} 人。`,
              `${hi} － ${lo} ＝ ${hi - lo}`
            ],
            mistake: '拿相鄰兩天的人數相減，沒有先找最多和最少。'
          }
        )
      );
    }),

    q('c-add4-r1', '檢查退位的常見錯誤', rng => {
      const v = until(
        () => {
          const {a, b} = sub4(rng);
          const wrong = sum(range(0, 3).map(k =>
            Math.abs(
              Math.floor(a / 10 ** k) % 10 -
              Math.floor(b / 10 ** k) % 10
            ) * 10 ** k
          ));
          return {a, b, wrong};
        },
        x => x.wrong !== x.a - x.b
      );
      const right = rng.pick([true, false]);
      const result = right ? v.a - v.b : v.wrong;
      return only(claim(
        rng.pick(KIDS),
        `${v.a} － ${v.b} ＝ ${result}`,
        right,
        [
          `${v.a} － ${v.b} ＝ ${v.a - v.b}。`,
          right
            ? '退位後逐位計算，結果正確。'
            : '不夠減時要先退位，不能把同一位的數字反過來減。'
        ],
        right
          ? '沒有檢查退位和計算結果，就認為這個算式算錯了。'
          : '不夠減時，把同一位較大的數字減較小的數字。',
        '可以用直式重算，或用加法驗算並說明。'
      ));
    }),

    q('c-add4-r2', '從現在的數量倒推原來的數量', rng => {
      const {a, b} = add4(rng);
      const received = rng.int(5, 15) * 100;
      const current = a + received;
      const original = a + b;
      const [place, thing, unit] = rng.pick([
        ['書店', '貼紙', '張'],
        ['印刷廠', '卡片', '張'],
        ['倉庫', '鉛筆', '枝']
      ]);
      return only(wordItem(
        `${place}送出 ${b} ${unit}${thing}後，又收到 ${received} ${unit}。現在有 ${current} ${unit}。原來有幾${unit}？`,
        original,
        unit,
        {
          rubric: twoSteps,
          solution: [
            `先算收到之前剩下多少：${current} － ${received} ＝ ${a}。`,
            `再加回送出的數量：${a} ＋ ${b} ＝ ${original}。`
          ],
          mistake: '從現在的數量直接加回送出的數量，忘了先減去後來收到的數量。'
        }
      ));
    }),

    q('c-add4-r3', '比較兩條路線並說明理由', rng => {
      const {a, b} = until(
        () => ({a: rng.int(1000, 7000), b: rng.int(1000, 7000)}),
        v => v.a !== v.b && Math.abs(v.a - v.b) >= 100
      );
      const shorter = a < b ? '甲' : '乙';
      const difference = Math.abs(a - b);
      const wrong = difference + rng.pick([-10, 10, 100]);
      const options = rng.shuffle(['甲', '乙'].flatMap(name => [difference, wrong].map(n => `${name}路線，少走 ${n} 公尺`)));
      return only(choiceItem(
        `甲路線長 ${a} 公尺，乙路線長 ${b} 公尺。學校想選較短的路線。應選哪一條？比另一條少走多少公尺？圈出正確的答案，再說明理由。`,
        options, [options.indexOf(`${shorter}路線，少走 ${difference} 公尺`)],
        {
          explain: true,
          work: 'large',
          solution: [
            `${Math.min(a, b)} 小於 ${Math.max(a, b)}，所以${shorter}路線較短。`,
            `${Math.max(a, b)} － ${Math.min(a, b)} ＝ ${difference}`
          ],
          mistake: '選了較長的路線，或把兩條路線的長度加起來。',
          accepts: '圈選、打勾或寫出選項都可以；用文字、算式或畫圖說明比較和差距都可以。'
        }
      ));
    })
  ];
  return TEMPLATES;
})();

// c-mul1
const cMul1 = (() => {
  const TEMPLATES = [
    q('c-mul1-b1', '用直式計算二位數乘以一位數', rng => {
      const a = rng.int(12, 99), b = rng.int(2, 9);
      const carry = (a % 10) * b >= 10;
      return only(verticalItem(a, '×', b, {
        solution: ['從個位開始乘，滿十要進位。', `${a} × ${b} ＝ ${a * b}`],
        mistake: carry ? '個位乘積滿十時，忘了進位。' : '把十位和個位的乘積寫錯位置。'
      }));
    }),
    q('c-mul1-b2', '用直式計算三位數乘以一位數', rng => {
      const a = rng.int(101, 999), b = rng.int(2, 9);
      const carryOnes = (a % 10) * b >= 10;
      const carryTens = (Math.floor(a / 10) % 10) * b + Math.floor((a % 10) * b / 10) >= 10;
      return only(verticalItem(a, '×', b, {
        solution: ['從個位開始，依序乘到百位。', `${a} × ${b} ＝ ${a * b}`],
        mistake: carryTens ? '乘到百位時，忘了加上進位的數。' : carryOnes ? '乘到十位時，忘了加上進位的數。' : '把乘出的數字寫錯位。'
      }));
    }),
    q('c-mul1-b3', '用位值計算乘法', rng => {
      const tens = rng.int(1, 9), ones = rng.int(1, 9);
      const a = tens * 10 + ones, b = rng.int(2, 9);
      return only(numberItem(`把 ${a} 分成幾十和幾，再分別乘以 ${b}，寫出算式和答案。\n${a} × ${b} ＝（　　）`, a * b, '', {
        equation: true,
        rubric: [
          {points: 3, desc: '正確分成幾十和幾'},
          {points: 4, desc: '分別相乘的算式與結果正確'},
          {points: 3, desc: '合併並寫出正確答案'}
        ],
        solution: [`${tens * 10} × ${b} ＝ ${tens * 10 * b}`, `${ones} × ${b} ＝ ${ones * b}`, `${tens * 10 * b} ＋ ${ones * b} ＝ ${a * b}`],
        mistake: '把十位上的數當成個位的數來乘。',
        work: 'large'
      }));
    }),
    q('c-mul1-b4', '計算含有零的乘法', rng => {
      const a = rng.int(1, 9) * 100 + rng.int(1, 9), b = rng.int(2, 9);
      return only(verticalItem(a, '×', b, {
        solution: [`${a} 的十位是 0，計算時要注意位子。`, `${a} × ${b} ＝ ${a * b}`],
        mistake: '跳過十位，讓乘出的數字位置錯了。'
      }));
    }),
    q('c-mul1-a1', '用乘法和減法解決物品數量問題', rng => {
      const a = rng.int(24, 80), b = rng.int(3, 8), used = rng.int(10, 30);
      const [thing, unit, container, action] = rng.pick([
        ['鉛筆', '支', '盒', '送出'],
        ['貼紙', '張', '包', '送出'],
        ['彈珠', '顆', '袋', '送出'],
        ['色紙', '張', '包', '用掉']
      ]);
      return only(wordItem(`${rng.pick(KIDS)}有 ${b} ${container}${thing}，每${container}有 ${a} ${unit}。${action} ${used} ${unit}後，還剩幾${unit}？`, a * b - used, unit, {
        rubric: twoSteps,
        solution: [`${a} × ${b} ＝ ${a * b}`, `${a * b} － ${used} ＝ ${a * b - used}`],
        mistake: '先算出總數後，忘了減去用掉或送出的數量。'
      }));
    }),
    q('c-mul1-a2', '用乘法解決重複距離問題', rng => {
      const a = rng.int(120, 450), b = rng.int(2, 9);
      const place = rng.pick(['操場', '公園步道', '社區環形步道', '校園環形步道']);
      return only(wordItem(`${place}一圈長 ${a} 公尺。${rng.pick(KIDS)}走了 ${b} 圈，一共走了幾公尺？`, a * b, '公尺', {
        solution: [`每圈 ${a} 公尺，走 ${b} 圈。`, `${a} × ${b} ＝ ${a * b}`],
        mistake: '把每圈的距離和圈數直接相加。'
      }));
    }),
    q('c-mul1-d1', '從表中選出兩筆資料計算總數', rng => {
      const names = rng.sample(['故事書', '科學書', '圖畫書', '詩集', '動物書'], 3);
      const counts = rng.sample(range(12, 80), 3), b = rng.int(2, 9);
      const total = (counts[0] + counts[1]) * b;
      return pictured(table(['種類', '每箱本數'], names.map((name, i) => [name, `${counts[i]} 本`])),
        numberItem(`每箱裝同一種書。${names[0]}和${names[1]}各有 ${b} 箱，兩種書共有幾本？`, total, '本', {
          equation: true,
          rubric: twoSteps,
          solution: [`${counts[0]} ＋ ${counts[1]} ＝ ${counts[0] + counts[1]}`, `${counts[0] + counts[1]} × ${b} ＝ ${total}`],
          accepts: '也可以先分別算出兩種書的本數，再相加。',
          mistake: '只算一種書的本數，忘了加上另一種。',
          work: 'large'
        }));
    }),
    q('c-mul1-d2', '根據表中的兩個條件找資料並計算', rng => {
      const names = rng.sample(['向日葵', '波斯菊', '百日草', '牽牛花'], 3);
      const counts = rng.sample(range(15, 90), 6), b = rng.int(2, 9);
      const row = rng.int(0, 2), col = rng.int(0, 1);
      const days = ['星期一', '星期二'];
      const count = counts[row * 2 + col];
      return pictured(table(['盆栽種類', ...days], names.map((name, i) => [name, `${counts[i * 2]} 盆`, `${counts[i * 2 + 1]} 盆`])),
        numberItem(`表中記錄花店兩天賣出的盆栽數量。如果每天都和${days[col]}賣出一樣多的${names[row]}，${b} 天共賣出幾盆${names[row]}？`, count * b, '盆', {
          equation: true,
          solution: [`${days[col]}的${names[row]}是 ${count} 盆。`, `${count} × ${b} ＝ ${count * b}`],
          mistake: '只看盆栽種類，沒有對準指定的日期。',
          work: 'large'
        }));
    }),
    q('c-mul1-r1', '檢查乘法進位的算法', rng => {
      const a = until(() => rng.int(12, 99), n => n % 10 >= 5);
      const b = until(() => rng.int(2, 9), n => (a % 10) * n >= 10);
      const onesProduct = (a % 10) * b;
      const wrong = Math.floor(a / 10) * b * 10 + onesProduct % 10;
      const right = rng.pick([true, false]);
      return only(claim(rng.pick(KIDS), `${a} × ${b} ＝ ${right ? a * b : wrong}。`, right,
        [`個位相乘是 ${onesProduct}，要把 ${Math.floor(onesProduct / 10)} 進到十位。`, `${a} × ${b} ＝ ${a * b}。${right ? '說得對。' : '少加了進位的數。'}`],
        right ? '看到需要進位，就誤以為答案不對。' : '沒有檢查進位，就認為答案正確。',
        '可以用直式、位值或其他正確方法說明。'));
    }),
    q('c-mul1-r2', '從總數和剩下的數量推算每盒數量', rng => {
      const a = rng.int(12, 80), b = rng.int(2, 8), extra = rng.int(5, 30);
      const options = rng.shuffle([a, a + 1, a + 2, a + 3]);
      const [thing, unit, container] = rng.pick([
        ['貼紙', '張', '包'], ['鉛筆', '支', '盒'],
        ['彈珠', '顆', '袋'], ['色紙', '張', '包']
      ]);
      return only(choiceItem(`${b} ${container}${thing}，每${container}一樣多，另外還有 ${extra} ${unit}。合起來有 ${a * b + extra} ${unit}。每${container}有幾${unit}？圈起來，再寫出理由。`, options.map(String), [options.indexOf(a)], {
        explain: true,
        solution: [`${a * b + extra} － ${extra} ＝ ${a * b}`, `${a} × ${b} ＝ ${a * b}，所以每${container}有 ${a} ${unit}。`],
        mistake: '沒有先扣掉另外的數量，就用總數來分。',
        work: 'small'
      }));
    }),
    q('c-mul1-r3', '比較兩個乘法方案', rng => {
      const {a, b, c, d} = until(
        () => ({a: rng.int(25, 75), b: rng.int(2, 7), c: rng.int(25, 75), d: rng.int(2, 7)}),
        v => v.b !== v.d && v.a !== v.c && (v.a - v.c) * (v.b - v.d) < 0 && v.a * v.b !== v.c * v.d
      );
      const first = a * b, second = c * d;
      const plans = [
        {label: '甲', text: `每袋 ${a} 顆，${b} 袋`},
        {label: '乙', text: `每袋 ${c} 顆，${d} 袋`}
      ];
      return pictured({type: 'plans', plans}, choiceItem('兩個方案的珠子都裝滿袋子。哪個方案的珠子比較多？圈起來，再說明理由。', ['甲', '乙'], [first > second ? 0 : 1], {
        explain: true,
        solution: [`甲：${a} × ${b} ＝ ${first} 顆。`, `乙：${c} × ${d} ＝ ${second} 顆。`, `${first > second ? '甲' : '乙'}的珠子比較多。`],
        mistake: '只比較每袋的顆數，沒有考慮袋數。',
        work: 'small'
      }));
    })
  ];
  return TEMPLATES;
})();

// c-div1
const cDiv1 = (() => {
  const divDraw = rng => until(
    () => {
      const b = rng.int(2, 9), quotient = rng.int(2, 9), remainder = rng.int(0, b - 1);
      return {a: b * quotient + remainder, b, quotient, remainder};
    },
    x => x.a >= 10 && x.a <= 99
  );
  const divRemainder = rng => until(() => divDraw(rng), x => x.remainder > 0);
  const divSteps = ({a, b, quotient, remainder}) => [
    `${b} × ${quotient} ＝ ${b * quotient}`,
    `${a} － ${b * quotient} ＝ ${remainder}`,
    `商是 ${quotient}，餘數是 ${remainder}。`
  ];

  const TEMPLATES = [
    q('c-div1-b1', '計算除法的商和餘數', rng => {
      const x = divDraw(rng);
      return only(divItem(`${x.a} ÷ ${x.b}，商和餘數各是多少？`, x.a, x.b, ['', ''], {
        solution: divSteps(x),
        mistake: '只寫出商，忘了檢查有沒有剩下。',
        work: 'small'
      }));
    }),
    q('c-div1-b2', '用乘法找出整除的商', rng => {
      const x = until(() => divDraw(rng), v => v.remainder === 0);
      return only(numberItem(`${x.a} ÷ ${x.b} ＝（　　）`, x.quotient, '', {
        solution: [`${x.b} × ${x.quotient} ＝ ${x.a}`, `所以 ${x.a} ÷ ${x.b} ＝ ${x.quotient}。`],
        mistake: '把被除數和除數相減。',
        work: 'small'
      }));
    }),
    q('c-div1-b3', '找出除法中的餘數', rng => {
      const x = divDraw(rng);
      return only(numberItem(`${x.a} ÷ ${x.b} 的餘數是多少？`, x.remainder, '', {
        solution: divSteps(x),
        mistake: '把商當成餘數。',
        work: 'small'
      }));
    }),
    q('c-div1-b4', '區分平分與分組時商的意義', rng => {
      const x = until(() => divDraw(rng), v => v.remainder === 0 && v.b !== v.quotient);
      const [thing, unit] = rng.pick([['貼紙', '張'], ['餅乾', '片'], ['色紙', '張'], ['珠子', '顆']]);
      const right = `每人分到 ${x.quotient} ${unit}；可以分給 ${x.quotient} 人`;
      const options = rng.shuffle([
        right,
        `每人分到 ${x.b} ${unit}；可以分給 ${x.b} 人`,
        `每人分到 ${x.quotient} ${unit}；可以分給 ${x.b} 人`
      ]);
      return only(choiceItem(
        `有 ${x.a} ${unit}${thing}。平分給 ${x.b} 人，和每人分 ${x.b} ${unit}，商各表示什麼？圈起來。`,
        options, [options.indexOf(right)], {
          solution: [
            `${x.a} ÷ ${x.b} ＝ ${x.quotient}。`,
            `平分給 ${x.b} 人時，商表示每人分到 ${x.quotient} ${unit}。`,
            `每人分 ${x.b} ${unit}時，商表示可以分給 ${x.quotient} 人。`
          ],
          mistake: '把每人分到的數量和分到的人數混淆。',
          work: 'small'
        }
      ));
    }),
    q('c-div1-a1', '平分物品並求每份數量與剩餘數量', rng => {
      const x = divRemainder(rng);
      const [thing, unit] = rng.pick([['貼紙', '張'], ['色紙', '張'], ['餅乾', '片'], ['彈珠', '顆']]);
      return only(divItem(`${rng.pick(KIDS)}有 ${x.a} ${unit}${thing}。把${thing}平分給 ${x.b} 人，每人分到幾${unit}？還剩幾${unit}？`, x.a, x.b, [unit, unit], {
        equation: true,
        rubric: steps,
        solution: divSteps(x),
        mistake: '把分給的人數當成每人分到的數量。',
        work: 'large'
      }));
    }),
    q('c-div1-a2', '決定裝下全部物品至少需要的盒數', rng => {
      const x = divRemainder(rng);
      const [thing, unit] = rng.pick([['蠟筆', '枝'], ['湯匙', '支'], ['玻璃珠', '顆'], ['積木', '個']]);
      return only(wordItem(`${rng.pick(KIDS)}整理 ${x.a} ${unit}${thing}，每盒最多裝 ${x.b} ${unit}。要全部裝進盒子，至少需要幾盒？`, x.quotient + 1, '盒', {
        solution: [...divSteps(x), `裝滿 ${x.quotient} 盒後，剩下的 ${x.remainder} ${unit}還需要 1 盒。`, `至少需要 ${x.quotient + 1} 盒。`],
        mistake: '只算裝滿的盒數，忘記剩下的物品還要裝一盒。'
      }));
    }),
    q('c-div1-a3', '選取需要的物品數量後分組', rng => {
      const x = divRemainder(rng);
      const [thing, unit] = rng.pick([['貼紙', '張'], ['餅乾', '片'], ['色紙', '張'], ['珠子', '顆']]);
      return only(wordItem(`${rng.pick(KIDS)}準備了 ${x.a} ${unit}${thing}。每 ${x.b} ${unit}裝成一包，最多能裝滿幾包？`, x.quotient, '包', {
        solution: [...divSteps(x), `最多能裝滿 ${x.quotient} 包。`],
        mistake: '把剩下不滿一包的也算成一包。'
      }));
    }),
    q('c-div1-d1', '從表中找出最多的資料再分組', rng => {
      const x = until(() => divRemainder(rng), v => v.a >= 12);
      const names = rng.sample(['跳繩隊', '樂樂隊', '向日葵隊', '小樹隊'], 3);
      const other = rng.sample(range(1, x.a - 1), 2);
      const rows = rng.shuffle([
        [names[0], `${x.a} 張`],
        [names[1], `${other[0]} 張`],
        [names[2], `${other[1]} 張`]
      ]);
      return pictured(table(['隊伍', '紙卡數量'], rows), divItem(`看表。紙卡最多的隊伍，把紙卡每 ${x.b} 張分成一疊，最多分成幾疊？剩下幾張？`, x.a, x.b, ['疊', '張'], {
        solution: [`${names[0]}的紙卡最多，有 ${x.a} 張。`, ...divSteps(x)],
        mistake: '沒有先比較三隊的紙卡數量。',
        work: 'small'
      }));
    }),
    q('c-div1-d2', '從表中合併指定資料再平分', rng => {
      const x = divRemainder(rng);
      const first = rng.int(1, x.a - 1), second = x.a - first;
      const names = rng.sample(['故事書', '圖畫書', '自然書', '遊戲書'], 3);
      return pictured(table(['書的種類', '本數'], [
        [names[0], `${first} 本`], [names[1], `${second} 本`], [names[2], `${rng.int(10, 40)} 本`]
      ]), divItem(`看表。把${names[0]}和${names[1]}合起來，平分放在 ${x.b} 層書架上，每層放幾本？剩下幾本？`, x.a, x.b, ['本', '本'], {
        solution: [`${first} ＋ ${second} ＝ ${x.a}`, ...divSteps(x)],
        mistake: '把所有種類的書都加進去。',
        work: 'large'
      }));
    }),
    q('c-div1-r1', '檢查餘數是否小於除數', rng => {
      const x = divRemainder(rng);
      const right = rng.pick([true, false]);
      const shownQ = right ? x.quotient : x.quotient - 1;
      const shownR = right ? x.remainder : x.remainder + x.b;
      return only(claim(rng.pick(KIDS), `${x.a} ÷ ${x.b} 的商是 ${shownQ}，餘數是 ${shownR}。`, right,
        right ? [...divSteps(x), `餘數 ${shownR} 比除數 ${x.b} 小。`]
          : [`餘數 ${shownR} 還可以再分出一組 ${x.b}。`, ...divSteps(x)],
        right ? '看到有餘數，就以為答案一定不對。' : '餘數還能分出一組，卻以為已經分完。',
        '用分組、算式或文字說明都可以。'));
    }),
    q('c-div1-r2', '由分組結果倒推原有數量', rng => {
      const x = divRemainder(rng);
      const [thing, unit, container] = rng.pick([
        ['餅乾', '片', '袋'], ['貼紙', '張', '包'], ['珠子', '顆', '袋'], ['色紙', '張', '包']
      ]);
      return only(numberItem(`${rng.pick(KIDS)}把${thing}每 ${x.b} ${unit}裝一${container}，裝滿 ${x.quotient} ${container}後還剩 ${x.remainder} ${unit}。原來有幾${unit}${thing}？`, x.a, unit, {
        solution: [`${x.b} × ${x.quotient} ＝ ${x.b * x.quotient}`, `${x.b * x.quotient} ＋ ${x.remainder} ＝ ${x.a}`],
        mistake: '只算裝好的數量，忘記加上剩下的。',
        work: 'small'
      }));
    }),
    q('c-div1-r3', '比較兩種分組方法的剩餘數量', rng => {
      const x = until(() => {
        const a = rng.int(10, 80), b = rng.int(2, 9), c = rng.int(2, 9);
        return {a, b, c, r1: a % b, r2: a % c};
      }, v => v.b !== v.c && v.r1 !== v.r2 &&
        Math.floor(v.a / v.b) <= 9 && Math.floor(v.a / v.c) <= 9);
      const [thing, unit] = rng.pick([['貼紙', '張'], ['餅乾', '片'], ['珠子', '顆'], ['色紙', '張']]);
      const q1 = Math.floor(x.a / x.b), q2 = Math.floor(x.a / x.c);
      return only(choiceItem(
        `有 ${x.a} ${unit}${thing}。甲每 ${x.b} ${unit}裝一袋，乙每 ${x.c} ${unit}裝一袋，都只裝滿整袋。哪種裝法剩下較少？圈起來，再寫出理由。`,
        ['甲', '乙'], [x.r1 < x.r2 ? 0 : 1], {
          explain: true,
          solution: [
            `${x.a} ÷ ${x.b}，商 ${q1}，餘 ${x.r1}。`,
            `${x.a} ÷ ${x.c}，商 ${q2}，餘 ${x.r2}。`,
            `${x.r1 < x.r2 ? '甲' : '乙'}剩下較少。`
          ],
          mistake: '只比較裝滿的袋數，沒有比較剩下的數量。',
          work: 'small'
        }
      ));
    })
  ];
  return TEMPLATES;
})();

// c-div2
const cDiv2 = (() => {
  const divDraw = rng => until(
    () => ({a: rng.int(100, 999), b: rng.int(2, 9)}),
    ({a, b}) => a % b !== 0
  );

  const divExact = rng => {
    const b = rng.int(2, 9);
    const quotient = rng.int(12, Math.floor(999 / b));
    return {a: b * quotient, b, quotient};
  };

  const divSteps = (a, b) => {
    const quotient = Math.floor(a / b), remainder = a % b;
    return [`${a} ÷ ${b}，商是 ${quotient}，餘數是 ${remainder}。`];
  };

  const TEMPLATES = [
    q('c-div2-b1', '用直式計算整除', rng => {
      const {a, b, quotient} = divExact(rng);
      return only(verticalItem(a, '÷', b, {
        solution: ['從被除數的高位開始除。', `${a} ÷ ${b}，商是 ${quotient}，餘數是 0。`],
        mistake: '試商後乘錯，導致後面的計算出錯。'
      }));
    }, ['N-3-5']),

    q('c-div2-b2', '用直式計算有餘數的除法', rng => {
      const {a, b} = divDraw(rng);
      return only(verticalItem(a, '÷', b, {
        solution: ['從被除數的高位開始除。', ...divSteps(a, b)],
        mistake: '餘數還可以再分，卻提早停止。'
      }));
    }, ['N-3-5']),

    q('c-div2-b3', '用直式計算商中間有零的除法', rng => {
      const {a, b, quotient} = until(() => {
        const b = rng.int(2, 9);
        const quotient = rng.int(101, 109);
        return {a: b * quotient, b, quotient};
      }, v => v.a <= 999);
      return only(verticalItem(a, '÷', b, {
        solution: [
          '從被除數的高位開始除。',
          '除到十位時不夠除，商的十位要寫 0。',
          `${a} ÷ ${b}，商是 ${quotient}，餘數是 0。`
        ],
        mistake: '十位不夠除時，忘記在商的十位寫 0。'
      }));
    }, ['N-3-5']),

    q('c-div2-a1', '平分物品並求每份數量', rng => {
      const b = rng.int(2, 9);
      const quotient = rng.int(12, 60);
      const a = b * quotient;
      const [thing, unit] = rng.pick([
        ['色紙', '張'], ['鉛筆', '支'], ['貼紙', '張'], ['積木', '塊']
      ]);
      const kidsPerGroup = rng.int(2, 6);
      return only(wordItem(
        `${rng.pick(KIDS)}把 ${a} ${unit}${thing}平均分給 ${b} 組。每組有 ${kidsPerGroup} 人。每組分到幾${unit}${thing}？`,
        quotient, unit, {
          solution: [`把 ${a} ${unit}平均分成 ${b} 份。`, `${a} ÷ ${b} ＝ ${quotient}`],
          mistake: '把每組的人數當成組數來除。',
          rubric: steps
        }
      ));
    }, ['N-3-5']),

    q('c-div2-a2', '依每組數量求可以分成幾組', rng => {
      const b = rng.int(2, 9);
      const quotient = rng.int(12, 80);
      const a = b * quotient;
      const [thing, unit, container, containerUnit] = rng.pick([
        ['表演用的小道具', '個', '袋', '袋'],
        ['鉛筆', '支', '盒', '盒'],
        ['紙卡', '張', '包', '包'],
        ['積木', '塊', '盒', '盒']
      ]);
      return only(wordItem(
        `學校有 ${a} ${unit}${thing}，每 ${b} ${unit}裝成一${container}，可以裝幾${containerUnit}？`,
        quotient, containerUnit, {
          solution: [`每 ${b} ${unit}裝成一${container}。`, `${a} ÷ ${b} ＝ ${quotient}`],
          mistake: '把總數和每袋或每盒的數量相乘。',
          rubric: steps
        }
      ));
    }, ['N-3-5']),

    q('c-div2-a3', '處理有餘數的裝箱問題', rng => {
      const b = rng.int(2, 9);
      const quotient = rng.int(12, 80);
      const remainder = rng.int(1, b - 1);
      const a = b * quotient + remainder;
      const [thing, unit, box, boxUnit] = rng.pick([
        ['書', '本', '箱', '箱'],
        ['鉛筆', '支', '盒', '盒'],
        ['紙卡', '張', '袋', '袋'],
        ['積木', '塊', '盒', '盒']
      ]);
      return only(wordItem(
        `${rng.pick(KIDS)}要把 ${a} ${unit}${thing}裝進${box}子。每${box}最多裝 ${b} ${unit}。要全部裝完，至少需要幾${boxUnit}？`,
        quotient + 1, boxUnit, {
          solution: [
            `${a} ÷ ${b}，商是 ${quotient}，餘數是 ${remainder}。`,
            `剩下的 ${remainder} ${unit}還要裝一${box}。`,
            `${quotient} ＋ 1 ＝ ${quotient + 1}`
          ],
          mistake: '只算裝滿的箱數，忘記剩下的還要一個容器。',
          rubric: twoSteps
        }
      ));
    }, ['N-3-5']),

    q('c-div2-d1', '從表格選取兩項資料合併後平均分配', rng => {
      const names = rng.sample(['故事書', '科學書', '圖畫書', '詩集', '漫畫'], 3);
      const {a, c, b, total} = until(() => {
        const b = rng.int(2, 8);
        const a = rng.int(40, 240);
        const c = rng.int(40, 240);
        return {a, c, b, total: a + c};
      }, v => v.a !== v.c && v.total % v.b === 0);
      const other = until(() => rng.int(40, 240), n => n !== a && n !== c);
      const rows = rng.shuffle([
        [names[0], `${a} 本`],
        [names[1], `${c} 本`],
        [names[2], `${other} 本`]
      ]);
      return pictured(
        table(['書的種類', '本數'], rows),
        numberItem(`表中記錄圖書館的書。把${names[0]}和${names[1]}合起來，平均放在 ${b} 座書架上，每座放幾本？`, total / b, '本', {
          equation: true,
          solution: [`${a} ＋ ${c} ＝ ${total}`, `${total} ÷ ${b} ＝ ${total / b}`],
          mistake: '只拿一種書的本數來除。',
          rubric: twoSteps,
          work: 'large'
        })
      );
    }, ['N-3-5']),

    q('c-div2-d2', '依日期和種類選取資料後平均分配', rng => {
      const [p, z] = rng.sample(['紙鶴', '紙船', '紙花', '紙星星'], 2);
      const {a, c, b, total} = until(() => {
        const b = rng.int(2, 8);
        const a = rng.int(40, 300);
        const c = rng.int(40, 300);
        return {a, c, b, total: a + c};
      }, v => v.a !== v.c && v.total % v.b === 0);
      const others = rng.sample(range(40, 300).filter(n => n !== a && n !== c), 2);
      return pictured(
        table(['日期', p, z], [
          ['第一天', `${a} 個`, `${others[0]} 個`],
          ['第二天', `${c} 個`, `${others[1]} 個`]
        ]),
        numberItem(`表中記錄兩天摺紙作品的數量。把兩天的${p}合起來，平均分給 ${b} 班，每班分到幾個？`, total / b, '個', {
          equation: true,
          solution: [`兩天的${p}有 ${a} ＋ ${c} ＝ ${total} 個。`, `${total} ÷ ${b} ＝ ${total / b}`],
          mistake: '只取一天的數量，忘記合併。',
          rubric: twoSteps,
          work: 'large'
        })
      );
    }, ['N-3-5']),

    q('c-div2-r1', '檢查餘數是否小於除數', rng => {
      const b = rng.int(2, 9), quotient = rng.int(12, 90), a = b * quotient;
      const right = rng.pick([true, false]);
      const shownQ = right ? quotient : quotient - 1;
      const shownR = right ? 0 : b;
      return only(claim(
        rng.pick(KIDS),
        `${a} ÷ ${b} 的商是 ${shownQ}，餘數是 ${shownR}。`,
        right,
        right
          ? [`${b} × ${quotient} ＝ ${a}，剛好分完，餘數是 0。`]
          : [`餘數 ${b} 還可以再分成一組。`, `商應該是 ${quotient}，餘數是 0。`],
        right
          ? '只看到餘數是 0 就判定正確，沒有檢查商和除數的乘積。'
          : '餘數和除數一樣大，卻沒有再分一組。'
      ));
    }, ['N-3-5']),

    q('c-div2-r2', '由裝滿的袋數和剩餘數量倒推總數', rng => {
      const b = rng.int(2, 9), quotient = rng.int(12, 90);
      const remainder = rng.int(1, b - 1);
      const a = b * quotient + remainder;
      const [thing, unit] = rng.pick([
        ['色紙', '張'], ['紙卡', '張'], ['鉛筆', '支'], ['積木', '塊']
      ]);
      return only(numberItem(
        `${rng.pick(KIDS)}把${thing}每 ${b} ${unit}裝一袋，裝滿 ${quotient} 袋，還剩 ${remainder} ${unit}。原來有幾${unit}${thing}？`,
        a, unit, {
          equation: true,
          solution: [`${b} × ${quotient} ＝ ${b * quotient}`, `${b * quotient} ＋ ${remainder} ＝ ${a}`],
          mistake: '只算每袋數量乘以袋數，忘記加上剩下的。',
          rubric: twoSteps,
          work: 'large'
        }
      ));
    }, ['N-3-5']),

    q('c-div2-r3', '比較兩種分裝方案並說明理由', rng => {
      const {a, b, c, qb, qc, rb, rc} = until(() => {
        const b = rng.int(2, 8);
        const c = rng.int(b + 1, 9);
        const a = rng.int(100, 500);
        return {
          a, b, c,
          qb: Math.floor(a / b),
          qc: Math.floor(a / c),
          rb: a % b,
          rc: a % c
        };
      }, v => v.rb !== v.rc && v.rb > 0 && v.rc > 0);
      const [thing, unit] = rng.pick([
        ['紙卡', '張'], ['鉛筆', '支'], ['積木', '塊'], ['貼紙', '張']
      ]);
      const lessFirst = rb < rc;
      return only(choiceItem(
        `有 ${a} ${unit}${thing}。甲方案每 ${b} ${unit}裝一袋，乙方案每 ${c} ${unit}裝一袋，都只裝滿袋。哪個方案剩下的比較少？圈出答案，再寫出理由。`,
        ['甲方案', '乙方案'],
        [lessFirst ? 0 : 1],
        {
          explain: true,
          solution: [
            `${a} ÷ ${b}，商是 ${qb}，餘數是 ${rb}。`,
            `${a} ÷ ${c}，商是 ${qc}，餘數是 ${rc}。`,
            `${lessFirst ? rb : rc} 比 ${lessFirst ? rc : rb} 少，所以選${lessFirst ? '甲' : '乙'}方案。`
          ],
          mistake: '只比較裝滿的袋數，沒有比較剩下的數量。',
          work: 'large'
        }
      ));
    }, ['N-3-5'])
  ];
  return TEMPLATES;
})();

// c-twostep
const cTwostep = (() => {
  const TEMPLATES = [
    q('c-twostep-b1', '分兩步計算連乘', rng => {
      const a = rng.int(12, 48), b = rng.int(2, 9), c = rng.int(2, 5);
      const first = a * b, answer = first * c;
      return only(numberItem(`先算 ${a} × ${b}，再把算出的數乘以 ${c}，結果是多少？`, answer, '', {
        solution: [`${a} × ${b} ＝ ${first}`, `${first} × ${c} ＝ ${answer}`],
        mistake: '第一步算出來後，忘記再乘以另一個數。',
        work: 'large',
        equation: true
      }));
    }),

    q('c-twostep-b2', '先加再除', rng => {
      const d = rng.int(2, 9), x = rng.int(12, 60), y = rng.int(12, 60);
      const a = x * d, b = y * d, total = a + b;
      return only(numberItem(`先算 ${a} ＋ ${b}，再把算出的數除以 ${d}，結果是多少？`, x + y, '', {
        solution: [`${a} ＋ ${b} ＝ ${total}`, `${total} ÷ ${d} ＝ ${x + y}`],
        mistake: '只把其中一個加數除以除數。',
        work: 'large',
        equation: true
      }));
    }),

    q('c-twostep-b3', '先減再除', rng => {
      const d = rng.int(2, 9), answer = rng.int(12, 80), b = rng.int(20, 200);
      const a = answer * d + b, rest = a - b;
      return only(numberItem(`先算 ${a} － ${b}，再把算出的數除以 ${d}，結果是多少？`, answer, '', {
        solution: [`${a} － ${b} ＝ ${rest}`, `${rest} ÷ ${d} ＝ ${answer}`],
        mistake: '先把減數除以除數，沒有先算出差。',
        work: 'large',
        equation: true
      }));
    }),

    q('c-twostep-a1', '用連乘算出總數', rng => {
      const boxes = rng.int(2, 8), bags = rng.int(2, 9), each = rng.int(12, 40);
      const [thing, unit] = rng.pick([['鉛筆', '支'], ['色紙', '張'], ['積木', '個'], ['貼紙', '張']]);
      const first = each * bags, answer = first * boxes;
      return only(wordItem(`${rng.pick(KIDS)}整理了 ${boxes} 箱${thing}，每箱有 ${bags} 包，每包有 ${each} ${unit}。一共有幾${unit}${thing}？`, answer, unit, {
        rubric: twoSteps,
        solution: [`${each} × ${bags} ＝ ${first}，每箱有 ${first} ${unit}。`, `${first} × ${boxes} ＝ ${answer}，一共有 ${answer} ${unit}。`],
        mistake: '把箱數、每箱包數和每包數量直接相加。',
        accepts: '先算每箱的數量，或先算總包數，再求總數都可以。'
      }));
    }),

    q('c-twostep-a2', '合併後平均分配', rng => {
      const d = rng.int(2, 8), x = rng.int(15, 50), y = rng.int(15, 50);
      const a = x * d, b = y * d, total = a + b;
      const [thing, unit] = rng.pick([['樹苗', '棵'], ['花苗', '棵'], ['菜苗', '株']]);
      return only(wordItem(`學校有 ${a} ${unit}${thing}，又收到 ${b} ${unit}。把原有的和收到的全部平均種在 ${d} 個花圃，每個花圃種幾${unit}？`, x + y, unit, {
        rubric: twoSteps,
        solution: [`${a} ＋ ${b} ＝ ${total}，一共有 ${total} ${unit}苗。`, `${total} ÷ ${d} ＝ ${x + y}，每個花圃種 ${x + y} ${unit}。`],
        mistake: '只把其中一批苗平均分配，漏掉另一批。'
      }));
    }),

    q('c-twostep-a3', '剩下的數量平均分配', rng => {
      const d = rng.int(2, 8), each = rng.int(12, 50), used = rng.int(20, 120);
      const total = each * d + used;
      const [thing, unit, action] = rng.pick([
        ['餅乾', '片', '拿出來招待客人'],
        ['紙杯', '個', '用掉'],
        ['氣球', '個', '送出']
      ]);
      return only(wordItem(`${rng.pick(KIDS)}準備了 ${total} ${unit}${thing}，先${action} ${used} ${unit}，剩下的平均分給 ${d} 組。每組分到幾${unit}？`, each, unit, {
        rubric: twoSteps,
        solution: [`${total} － ${used} ＝ ${each * d}，剩下 ${each * d} ${unit}。`, `${each * d} ÷ ${d} ＝ ${each}，每組分到 ${each} ${unit}。`],
        mistake: '沒有扣掉先拿出、用掉或送出的數量，就直接平均分。'
      }));
    }),

    q('c-twostep-d1', '從表中選取兩項資料後平均分配', rng => {
      const d = rng.int(2, 8);
      const {x, y} = until(
        () => ({x: rng.int(12, 40), y: rng.int(12, 40)}),
        v => v.x !== v.y
      );
      const names = rng.sample(['故事書', '圖畫書', '科學書', '童詩集', '漫畫書', '兒歌集'], 4);
      const answer = x + y;
      const values = until(
        () => [x * d, y * d, rng.int(20, 350), rng.int(20, 350)],
        v => new Set(v).size === 4
      );
      const rows = rng.shuffle(names.map((name, i) => [name, `${values[i]} 本`]));
      return pictured(table(['種類', '數量'], rows), wordItem(
        `圖書館把表中的${names[0]}和${names[1]}合起來，平均放在 ${d} 個書架。每個書架放幾本？`,
        answer, '本', {
          rubric: twoSteps,
          solution: [`${values[0]} ＋ ${values[1]} ＝ ${values[0] + values[1]}，這兩種書合起來有 ${values[0] + values[1]} 本。`, `${values[0] + values[1]} ÷ ${d} ＝ ${answer}`],
          mistake: '把表中所有種類的書都加進去。'
        }
      ));
    }),

    q('c-twostep-d2', '依表格兩個條件找資料再計算', rng => {
      const d = rng.int(2, 8), answer = rng.int(12, 45), used = rng.int(10, 60);
      const total = d * answer + used;
      const names = rng.sample(['甲班', '乙班', '丙班', '丁班'], 3);
      const others = until(
        () => Array.from({length: 5}, () => rng.int(46, 180)),
        v => v.every(n => n !== answer && n !== total)
      );
      return pictured(table(['班級', '上午收集', '下午收集'], [
        [names[0], `${total} 張`, `${others[0]} 張`],
        [names[1], `${others[1]} 張`, `${others[2]} 張`],
        [names[2], `${others[3]} 張`, `${others[4]} 張`]
      ]), wordItem(`${names[0]}把上午收集的紙，用掉 ${used} 張後，剩下的平均分成 ${d} 疊。每疊有幾張？`, answer, '張', {
        rubric: twoSteps,
        solution: [`從表中找到${names[0]}上午收集 ${total} 張。`, `${total} － ${used} ＝ ${d * answer}`, `${d * answer} ÷ ${d} ＝ ${answer}`],
        mistake: '看成同一班下午收集的數量，或看成別班上午的數量。'
      }));
    }),

    q('c-twostep-r1', '檢查平均分配前漏加的錯誤', rng => {
      const d = rng.int(2, 8), x = rng.int(12, 40), y = rng.int(2, 30);
      const a = x * d, b = y * d, right = rng.pick([true, false]);
      const [thing, unit] = rng.pick([['色紙', '張'], ['貼紙', '張'], ['紙卡', '張'], ['鉛筆', '支']]);
      return only(claim(
        rng.pick(KIDS),
        `把 ${a} ${unit}和 ${b} ${unit}${thing}合起來，平均分給 ${d} 組，每組得到 ${right ? x + y : x} ${unit}。`,
        right,
        [`${a} ＋ ${b} ＝ ${a + b}`, `${a + b} ÷ ${d} ＝ ${x + y}。${right ? '說得對。' : '說得不對，另一批也要分進去。'}`],
        '只分第一批，漏掉第二批。',
        '說明要先合起來再分，並寫出正確結果；用算式、文字或畫圖都可以。'
      ));
    }),

    q('c-twostep-r2', '從分配結果倒推原來的數量', rng => {
      const d = rng.int(2, 8), each = rng.int(12, 60), used = rng.int(10, 90);
      const remaining = d * each, original = remaining + used;
      const [thing, unit, action] = rng.pick([
        ['紙卡', '張', '用掉'],
        ['鉛筆', '支', '送出'],
        ['彈珠', '顆', '送出'],
        ['色紙', '張', '用掉']
      ]);
      return only(wordItem(`${rng.pick(KIDS)}先${action} ${used} ${unit}${thing}，再把剩下的平均分給 ${d} 組，每組得到 ${each} ${unit}。原來有幾${unit}？`, original, unit, {
        rubric: twoSteps,
        solution: [`${each} × ${d} ＝ ${remaining}，分出去的共有 ${remaining} ${unit}。`, `${remaining} ＋ ${used} ＝ ${original}，原來有 ${original} ${unit}。`],
        mistake: '求出分出去的數量後，又減掉先用掉的數量。'
      }));
    }),

    q('c-twostep-r3', '比較兩種分配方案並說明理由', rng => {
      const v = until(() => {
        const groupsA = rng.int(3, 8), groupsB = rng.int(3, 8);
        const eachA = rng.int(12, 35), eachB = rng.int(12, 35);
        return {groupsA, groupsB, eachA, eachB};
      }, p => p.groupsA !== p.groupsB && p.eachA !== p.eachB &&
        (p.groupsA * p.eachA - p.groupsB * p.eachB) * (p.eachA - p.eachB) < 0);
      const [thing, unit] = rng.pick([['色紙', '張'], ['貼紙', '張'], ['鉛筆', '支'], ['積木', '個']]);
      const totalA = v.groupsA * v.eachA, totalB = v.groupsB * v.eachB;
      const winner = v.eachA > v.eachB ? '甲' : '乙';
      const plans = rng.shuffle([
        {label: '甲', text: `把 ${totalA} ${unit}${thing}平均分給 ${v.groupsA} 組`},
        {label: '乙', text: `把 ${totalB} ${unit}${thing}平均分給 ${v.groupsB} 組`}
      ]);
      return pictured({type: 'plans', plans}, choiceItem(
        '哪個方案每組分到的比較多？圈起來，再說明理由。',
        ['甲', '乙'], [winner === '甲' ? 0 : 1], {
          explain: true,
          solution: [
            `甲：${totalA} ÷ ${v.groupsA} ＝ ${v.eachA}，每組 ${v.eachA} ${unit}。`,
            `乙：${totalB} ÷ ${v.groupsB} ＝ ${v.eachB}，每組 ${v.eachB} ${unit}。`,
            `所以${winner}方案每組分到的比較多。`
          ],
          mistake: '只比較總數，沒注意分給的組數不同。',
          accepts: '算出兩個方案每組的數量並比較；用算式、文字或畫圖說明都可以。',
          work: 'small'
        }
      ));
    })
  ];
  return TEMPLATES;
})();

export const TEMPLATES = [...cN10000, ...cLine, ...cAdd4, ...cMul1, ...cDiv1, ...cDiv2, ...cTwostep];
