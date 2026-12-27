// 三年級題型：量與圖形。每個主題各自一段，寫法見 docs/math-300/CONTRACT.md。
import {template, only, pictured, numberItem, wordItem, numbersItem, choiceItem, drawItem, until, range, countCarries, whole, steps, twoSteps, KIDS} from './math-kit.js';

const q = (id, evidence, build, codes = null) => template(id, id.slice(0, id.lastIndexOf('-')), {b: 'basic', a: 'applied', d: 'data', r: 'reason'}[id.split('-').at(-1)[0]], evidence, build, codes);
// A kind whose questions changed after release gets the next version.
const revised = (version, ...rest) => ({...q(...rest), version});
const claim = (who, text, right, solution, mistake, accepts = '寫字、寫算式或畫圖說明都可以。') => choiceItem(`${who}說：「${text}」說得對嗎？圈起來，再寫出理由。`, ['對', '不對'], [right ? 0 : 1], {explain: true, solution, mistake, accepts, work: 'small'});
const table = (head, rows) => ({type: 'table', head, rows});

// c-mm
const cMm = (() => {
  const TEMPLATES = [
    q('c-mm-b1', '公分換算毫米', rng => {
      const n = rng.int(2, 90);
      return only(numberItem(`${n} 公分是幾毫米？`, n * 10, '毫米', {
        solution: ['1 公分是 10 毫米。', `${n} 公分是 ${n * 10} 毫米。`],
        mistake: '把公分的數字直接當成毫米。'
      }));
    }),
    q('c-mm-b2', '毫米換算成公分和毫米', rng => {
      const n = rng.int(11, 999);
      return only(numbersItem(`${n} 毫米是幾公分幾毫米？剩下的毫米數要比 10 小。`, [
        {unit: '公分', value: Math.floor(n / 10)},
        {unit: '毫米', value: n % 10}
      ], {
        solution: ['每 10 毫米是 1 公分。', `${n} 毫米是 ${Math.floor(n / 10)} 公分 ${n % 10} 毫米。`],
        mistake: n % 10 === 0 ? '忘記在毫米格填 0。' : '把剩下的毫米數寫成公分。'
      }));
    }),
    q('c-mm-b3', '比較公分和毫米的長度', rng => {
      const cm = rng.int(2, 70);
      const mm = until(() => cm * 10 + rng.int(-9, 9), n => n > 0 && n !== cm * 10);
      const options = [`${cm} 公分較長`, `${mm} 毫米較長`, '一樣長'];
      return only(choiceItem(`${cm} 公分和 ${mm} 毫米相比，哪個較長？`, options, [cm * 10 > mm ? 0 : 1], {
        solution: [`${cm} 公分是 ${cm * 10} 毫米。`, `比較 ${cm * 10} 毫米和 ${mm} 毫米。`],
        mistake: '只比較數字，沒有先換成相同單位。'
      }));
    }),
    q('c-mm-b4', '選擇合適的長度單位', rng => {
      const [thing, amount, unit, more] = rng.pick([
        ['一枚硬幣的厚度', 2, '毫米', 0],
        ['一支鉛筆的粗細', 7, '毫米', 1],
        ['一支鉛筆的長度', 14, '公分', 4],
        ['一本書的長度', 21, '公分', 9],
        ['一張桌子的高度', 65, '公分', 10]
      ]);
      const n = rng.int(amount, amount + more);
      return only(choiceItem(`${thing}大約是 ${n} 什麼？圈出合適的單位。`, ['毫米', '公分'], [unit === '毫米' ? 0 : 1], {
        solution: [`${thing}大約是 ${n} ${unit}。`],
        mistake: '沒有想一想實際的長度，就選了單位。'
      }));
    }),
    q('c-mm-a1', '計算接起來的長度', rng => {
      const {a, b} = until(() => ({a: rng.int(120, 350), b: rng.int(120, 350)}),
        v => countCarries(v.a, v.b) > 0);
      const thing = rng.pick(['紙條', '緞帶', '毛線']);
      return only(wordItem(`${rng.pick(KIDS)}把兩段${thing}首尾接起來，沒有重疊。兩段分別長 ${a} 毫米和 ${b} 毫米。接起來長幾毫米？`, a + b, '毫米', {
        solution: [`${a} ＋ ${b} ＝ ${a + b}`, `接起來長 ${a + b} 毫米。`],
        mistake: '加法進位時忘了加上進位的 1。'
      }));
    }),
    q('c-mm-a2', '計算剪掉後剩下的長度', rng => {
      const cm = rng.int(10, 30), cut = rng.int(11, 39), extra = rng.int(40, 90);
      const thing = rng.pick(['紙條', '緞帶', '毛線']);
      return only(wordItem(`${rng.pick(KIDS)}有兩段${thing}，一段長 ${cm} 公分，另一段長 ${extra} 毫米。從較長的那段剪掉 ${cut} 毫米後，較長的那段還剩幾毫米？`, cm * 10 - cut, '毫米', {
        rubric: twoSteps,
        solution: [`${cm} 公分是 ${cm * 10} 毫米，比 ${extra} 毫米長。`, `${cm * 10} － ${cut} ＝ ${cm * 10 - cut}`],
        mistake: '沒有換成相同單位，就把公分數減去毫米數。'
      }));
    }),
    q('c-mm-d1', '讀取尺上兩段的長度並比較', rng => {
      const v = until(() => ({
        start: rng.int(1, 15),
        length: rng.int(24, 40),
        otherStart: rng.int(1, 20),
        otherLength: rng.int(8, 23)
      }), x => x.start + x.length <= 60 && x.otherStart + x.otherLength <= 60);
      const figure = {type: 'mmruler', from: 0, to: 6, items: [
        {label: '甲', from: v.start, to: v.start + v.length},
        {label: '乙', from: v.otherStart, to: v.otherStart + v.otherLength}
      ]};
      return pictured(figure, numberItem('尺上的數字表示公分，每一小格是 1 毫米。甲比乙長幾毫米？', v.length - v.otherLength, '毫米', {
        equation: true,
        solution: [
          `甲長 ${v.start + v.length} － ${v.start} ＝ ${v.length} 毫米。`,
          `乙長 ${v.otherStart + v.otherLength} － ${v.otherStart} ＝ ${v.otherLength} 毫米。`,
          `${v.length} － ${v.otherLength} ＝ ${v.length - v.otherLength}`
        ],
        mistake: '直接比較兩段右端的刻度，忘了兩段的左端不一定對準 0。',
        work: 'large'
      }));
    }),
    q('c-mm-d2', '從表中選出符合條件的長度並相加', rng => {
      const names = rng.sample(['紙條', '緞帶', '毛線', '紙帶', '細繩'], 4);
      const lengths = rng.shuffle([
        rng.int(101, 149), rng.int(101, 149),
        rng.int(151, 200), rng.int(151, 200)
      ]);
      return pictured(table(['物品', '長度'], names.map((name, i) => [name, `${lengths[i]} 毫米`])),
        numberItem('表中長度超過 150 毫米的兩項，合起來長幾毫米？', lengths.filter(n => n > 150).reduce((a, b) => a + b, 0), '毫米', {
          equation: true,
          solution: [
            `超過 150 毫米的是 ${lengths.filter(n => n > 150).join(' 毫米和 ')} 毫米。`,
            `${lengths.filter(n => n > 150).join(' ＋ ')} ＝ ${lengths.filter(n => n > 150).reduce((a, b) => a + b, 0)}`
          ],
          mistake: '只挑出最長的一項，或把沒有超過 150 毫米的長度也加進去。',
          work: 'large'
        }));
    }),
    q('c-mm-d3', '用毫米刻度量出長度', rng => {
      const length = rng.int(12, 55), other = rng.int(5, 55);
      return pictured({type: 'mmruler', from: 0, to: 6, items: [
        {label: '甲', from: 0, to: length},
        {label: '乙', from: 0, to: other}
      ]}, numberItem('尺上的數字表示公分，每一小格是 1 毫米。量量看，甲長幾毫米？', length, '毫米', {
        solution: [`甲的左端對準 0，右端在 ${length} 毫米的刻度。`],
        mistake: '把尺上標示的公分數直接當成毫米數。',
        work: 'small'
      }));
    }),
    q('c-mm-r1', '檢查複名數換算的錯誤', rng => {
      const cm = rng.int(2, 70), mm = rng.int(1, 9), right = rng.pick([true, false]);
      const correct = cm * 10 + mm, stated = right ? correct : cm + mm;
      return only(claim(rng.pick(KIDS), `${cm} 公分 ${mm} 毫米是 ${stated} 毫米。`, right,
        [`${cm} 公分是 ${cm * 10} 毫米。`, `${cm * 10} ＋ ${mm} ＝ ${correct}，所以${right ? '說得對' : '說得不對'}。`],
        '把公分數直接和毫米數相加。'));
    }),
    q('c-mm-r2', '從剪掉後的長度倒推原長', rng => {
      const left = rng.int(80, 180), first = rng.int(15, 60), second = rng.int(11, 50);
      const thing = rng.pick(['紙條', '緞帶', '毛線']);
      return only(numberItem(`一段${thing}先剪掉 ${first} 毫米，又剪掉 ${second} 毫米，還剩 ${left} 毫米。原來長幾毫米？`, left + first + second, '毫米', {
        equation: true,
        rubric: twoSteps,
        solution: [
          `先把後來剪掉的接回去：${left} ＋ ${second} ＝ ${left + second}。`,
          `再把先剪掉的接回去：${left + second} ＋ ${first} ＝ ${left + first + second}。`
        ],
        mistake: '只把其中一次剪掉的長度加回去。',
        work: 'large'
      }));
    }),
    q('c-mm-r3', '依兩個條件找出長度', rng => {
      const cm = rng.int(3, 70);
      const remainder = rng.int(1, 9);
      const target = cm * 10 + remainder;
      return only(numberItem(`一段線比 ${cm} 公分長，又比 ${cm + 1} 公分短。它的長度用毫米表示時，個位數是 ${remainder}。這段線長幾毫米？`, target, '毫米', {
        solution: [
          `${cm} 公分是 ${cm * 10} 毫米，${cm + 1} 公分是 ${(cm + 1) * 10} 毫米。`,
          `比 ${cm * 10} 大、比 ${(cm + 1) * 10} 小，個位數又是 ${remainder}，所以是 ${target} 毫米。`
        ],
        mistake: '只看個位數，忘了長度必須在兩個指定的數之間。',
        work: 'small'
      }));
    })
  ];
  return TEMPLATES;
})();

// c-angle
const cAngle = (() => {
  const angleRect = (label, w, h) => ({
    label,
    points: [[0, 0], [w, 0], [w, h], [0, h]],
    sides: [],
    right: [0, 1, 2, 3]
  });

  const TEMPLATES = [
    q('c-angle-b1', '辨認直角、比直角大或小的角', rng => {
      const kind = rng.pick(['比直角小', '直角', '比直角大']);
      const degrees = kind === '直角' ? 90 : kind === '比直角小' ? rng.int(30, 65) : rng.int(110, 145);
      const options = ['比直角小', '直角', '比直角大'];
      return pictured(
        {type: 'angles', items: [{label: '甲', degrees, arm: rng.int(20, 25)}]},
        choiceItem('圖中的甲角是哪一種角？圈起來。', options, [options.indexOf(kind)], {
          solution: [`拿直角比一比，甲角是${kind}。`],
          mistake: '只看角的邊畫得長或短，沒有看張開的大小。'
        })
      );
    }),

    q('c-angle-b2', '直接比較角的大小', rng => {
      const a = rng.int(25, 55);
      const b = rng.int(70, 85);
      const swap = rng.pick([true, false]);
      const items = [
        {label: '甲', degrees: swap ? b : a, arm: 16},
        {label: '乙', degrees: swap ? a : b, arm: 24}
      ];
      const answer = swap ? '甲' : '乙';
      return pictured(
        {type: 'angles', items},
        choiceItem('圖中哪一個角比較大？圈起來。', ['甲', '乙'], [swap ? 0 : 1], {
          solution: [`比較兩個角張開的大小，${answer}角比較大。`],
          mistake: '以為邊畫得比較長，角就比較大。'
        })
      );
    }),

    q('c-angle-b3', '認識正方形的邊和角', rng => {
      const side = rng.int(3, 32), right = `其他三邊各長 ${side} 公分，四個角都是直角`;
      const options = rng.shuffle([right, `其他三邊各長 ${side} 公分，四個角都不是直角`, '只有相對的兩邊一樣長，四個角都是直角']);
      return only(choiceItem(
        `一個正方形的一條邊長 ${side} 公分。其他三條邊和四個角有什麼特徵？圈起來。`,
        options,
        [options.indexOf(right)],
        {
          solution: ['正方形的四條邊一樣長，四個角都是直角。', `其他三邊各長 ${side} 公分。`],
          mistake: '知道正方形的邊一樣長，卻沒有注意四個角都是直角。'
        }
      ));
    }),

    q('c-angle-b4', '畫指定邊長的正方形或長方形', rng => {
      const square = rng.pick([true, false]);
      const a = rng.int(3, 8);
      const b = square ? a : rng.int(1, a - 1);
      const shape = square ? '正方形' : '長方形';
      return only(drawItem(
        square
          ? `用直尺和直角工具，畫一個每邊長 ${a} 公分的正方形。`
          : `用直尺和直角工具，畫一個長 ${a} 公分、寬 ${b} 公分的長方形。`,
        square ? `畫出每邊長 ${a} 公分的正方形。` : `畫出長 ${a} 公分、寬 ${b} 公分的長方形。`,
        {
          solution: [`用直尺量出指定邊長，用直角工具檢查四個角。`, `畫成封閉的${shape}。`],
          mistake: '邊長量對了，卻沒有檢查四個角是不是直角。',
          rubric: whole(`畫出封閉的${shape}，四個角都是直角，邊長符合題目。圖形方向不限。`),
          accepts: '圖形轉向或翻轉都可以；依實際列印尺寸量測邊長。',
          work: 'large'
        }
      ));
    }),

    q('c-angle-a1', '運用長方形相對邊等長解決生活問題', rng => {
      const length = rng.int(20, 30);
      const width = rng.int(10, 19);
      const [object, unit] = rng.pick([['桌墊', '張'], ['海報', '張'], ['紙板', '張'], ['相框', '個']]);
      const longTotal = length * 2;
      const shortTotal = width * 2;
      const total = longTotal + shortTotal;
      return only(wordItem(
        `${rng.pick(KIDS)}要沿一${unit}長方形${object}的四邊各貼一段緞帶。長邊長 ${length} 公分，短邊長 ${width} 公分。四段緞帶合起來要幾公分？不算接縫。`,
        total, '公分', {
          solution: [
            `兩條長邊合起來：${length} ＋ ${length} ＝ ${longTotal}。`,
            `兩條短邊合起來：${width} ＋ ${width} ＝ ${shortTotal}。`,
            `四段合起來：${longTotal} ＋ ${shortTotal} ＝ ${total}。`
          ],
          mistake: '只加一條長邊和一條短邊，忘了相對的邊。',
          rubric: steps
        }
      ));
    }),

    q('c-angle-a2', '運用正方形四邊等長解決生活問題', rng => {
      const [object, unit, low, high] = rng.pick([
        ['色紙', '張', 10, 20],
        ['手帕', '塊', 20, 24],
        ['紙墊', '張', 10, 20],
        ['方巾', '條', 20, 24]
      ]);
      const side = rng.int(low, high);
      return only(wordItem(
        `${rng.pick(KIDS)}要沿著一${unit}正方形${object}的四條邊貼緞帶，每邊各貼一段。每邊長 ${side} 公分，四段緞帶合起來要幾公分？不算接縫。`,
        side * 4, '公分', {
          solution: ['正方形四邊一樣長。', `${side} × 4 ＝ ${side * 4}`],
          mistake: '只算兩條邊，忘了正方形有四條邊。',
          rubric: steps
        }
      ));
    }),

    q('c-angle-a3', '選擇適合角落的工具', rng => {
      const [place, object] = rng.pick([
        ['書桌', '桌墊'],
        ['布告欄', '紙卡'],
        ['窗戶', '窗貼'],
        ['置物架', '標籤']
      ]);
      const n = rng.int(2, 9);
      const options = rng.shuffle(['用三角板的直角檢查', '用直尺量兩條邊的長度', '數一數有幾條邊']);
      return only(choiceItem(
        `${rng.pick(KIDS)}準備了 ${n} 張${object}，要把其中一張的角對準${place}的直角角落。想先檢查${object}的角是不是直角，可以怎麼做？圈起來。`,
        options, [options.indexOf('用三角板的直角檢查')], {
          solution: ['把三角板的直角和要檢查的角疊在一起。', '兩邊都對齊，就是直角。'],
          mistake: '以為量出兩條邊的長度，就能知道夾角是不是直角。',
          rubric: steps
        }
      ));
    }),

    q('c-angle-d1', '從圖中比較三個角', rng => {
      const small = rng.int(25, 45);
      const middle = rng.int(65, 80);
      const big = rng.int(110, 145);
      const values = rng.shuffle([small, middle, big]);
      const labels = ['甲', '乙', '丙'];
      const winner = values.indexOf(middle);
      return pictured(
        {type: 'angles', items: values.map((degrees, i) => ({label: labels[i], degrees, arm: 20}))},
        choiceItem('先找出比直角小的角。這些角裡，哪一個比較大？圈起來。', labels, [winner], {
          solution: [`先找出兩個比直角小的角，再比較張開的大小，${labels[winner]}符合。`],
          mistake: '只找比直角小的角，沒有再比較這兩個角。'
        })
      );
    }),

    q('c-angle-d2', '從表中選取兩筆資料並比較正方形的四邊長', rng => {
      const names = rng.sample(['紙卡', '布墊', '木片', '畫框', '磁磚'], 4);
      const sides = rng.sample(range(5, 20), 4);
      const targets = rng.sample(range(0, 3), 2);
      const [i, j] = sides[targets[0]] < sides[targets[1]]
        ? targets
        : [targets[1], targets[0]];
      const first = sides[i] * 4;
      const second = sides[j] * 4;
      return pictured(
        table(['物品', '形狀', '每邊長'], names.map((name, k) => [name, '正方形', `${sides[k]} 公分`])),
        numberItem(`看表中的${names[i]}和${names[j]}。各自的四條邊合起來，${names[j]}比${names[i]}長幾公分？`, second - first, '公分', {
          equation: true,
          solution: [
            `${names[i]}：${sides[i]} × 4 ＝ ${first} 公分。`,
            `${names[j]}：${sides[j]} × 4 ＝ ${second} 公分。`,
            `${second} － ${first} ＝ ${second - first} 公分。`
          ],
          mistake: '只比較每邊的長度，忘了各有四條邊。',
          work: 'large'
        })
      );
    }),

    q('c-angle-r1', '檢查角的大小是否由邊長決定', rng => {
      const degrees = rng.int(30, 80);
      const right = rng.pick([true, false]);
      return pictured(
        {type: 'angles', items: [
          {label: '甲', degrees, arm: 15},
          {label: '乙', degrees, arm: 25}
        ]},
        claim(
          rng.pick(KIDS),
          right
            ? '甲角和乙角一樣大，因為張開的大小一樣。'
            : '乙角的邊比較長，所以乙角比較大。',
          right,
          ['可以描下甲角，再和乙角疊起來比較。', '甲角和乙角張開的大小一樣，所以一樣大。'],
          '只看邊畫得長短，就判斷角的大小。',
          '可以描下甲角，再和乙角疊起來比較；理由要指出兩角張開的大小相同。'
        )
      );
    }),

    q('c-angle-r2', '依兩個條件找出圖形', rng => {
      const w = rng.int(20, 28);
      const h = rng.int(8, 14);
      const s = rng.int(12, 20);
      const labels = rng.shuffle(['甲', '乙', '丙']);
      const items = rng.shuffle([
        {figure: angleRect(labels[0], w, h), correct: true},
        {figure: angleRect(labels[1], s, s), correct: false},
        {figure: {label: labels[2], points: [[0, 0], [20, 0], [10, 16]], sides: []}, correct: false}
      ]);
      return pictured(
        {type: 'polygons', items: items.map(x => x.figure)},
        choiceItem('哪個圖形有四個直角，而且四條邊不是一樣長？圈起來。', items.map(x => x.figure.label), [items.findIndex(x => x.correct)], {
          solution: [
            '先找四個角都是直角的圖形。',
            `${labels[0]}有四個直角，兩條長邊一樣長，兩條短邊一樣長，長邊和短邊不一樣長。`
          ],
          mistake: '只看有四個直角，沒有檢查四條邊。',
          work: 'small'
        })
      );
    }),

    q('c-angle-r3', '由四邊總長倒推長方形的短邊', rng => {
      const long = rng.int(16, 24);
      const short = rng.int(5, 9);
      const total = long * 2 + short * 2;
      const rest = total - long * 2;
      const object = rng.pick(['紙卡', '紙板', '相框', '桌墊']);
      return only(numberItem(
        `一個長方形${object}的長邊長 ${long} 公分，四條邊合起來長 ${total} 公分。短邊長幾公分？`,
        short, '公分', {
          equation: true,
          solution: [
            `兩條長邊合起來：${long} ＋ ${long} ＝ ${long * 2}。`,
            `兩條短邊合起來：${total} － ${long * 2} ＝ ${rest}。`,
            `兩條短邊一樣長，2 × ${short} ＝ ${rest}，所以一條短邊是 ${short} 公分。`
          ],
          mistake: '減去兩條長邊後，把兩條短邊的總長當成一條短邊的長度。',
          work: 'large'
        }
      ));
    })
  ];
  return TEMPLATES;
})();

// c-area
const cArea = (() => {
  const AREA_CODES = ['N-3-14'];

  const TEMPLATES = [
    q('c-area-b1', '用平方公分的方格點數面積', rng => {
      const rows = rng.int(2, 8), cols = rng.int(2, 9);
      const area = rows * cols;
      return pictured(
        {type: 'tilepattern', items: [{cells: range(0, rows * cols - 1).map(i => [i % cols, Math.floor(i / cols)]), size: 6}]},
        numberItem(
          '每一小格代表 1 平方公分。圖形的面積是多少平方公分？',
          area, '平方公分',
          {
            solution: [`數一數共有 ${area} 個小格。`, `面積是 ${area} 平方公分。`],
            mistake: '只數一排的小格，沒有數完整個圖形。'
          }
        )
      );
    }, AREA_CODES),

    q('c-area-b2', '把半格拼成完整方格', rng => {
      const full = rng.int(3, 9), pairs = rng.int(1, 4);
      const halves = pairs * 2;
      // Whole squares on the left, half squares on the right.
      const cells = range(0, full - 1).map(i => [i % 3, Math.floor(i / 3)]);
      const halfAt = range(0, halves - 1).map(i => [4 + i % 4, Math.floor(i / 4)]);
      return pictured(
        {type: 'tilepattern', items: [{cells, half: halfAt, size: 7}]},
        numberItem(
          '每一個正方形代表 1 平方公分，每一個三角形都是半格。把這些部分合起來，面積是多少平方公分？',
          full + pairs, '平方公分',
          {
            solution: [
              `數到 ${full} 個完整方格和 ${halves} 個半格。`,
              `${halves} 個半格拼成 ${pairs} 個完整方格。`,
              `${full} ＋ ${pairs} ＝ ${full + pairs}`
            ],
            mistake: '把每個半格都當成 1 平方公分。',
            work: 'small'
          }
        )
      );
    }, AREA_CODES),

    q('c-area-b3', '認識邊長 1 公分的正方形面積', rng => {
      const other = rng.int(2, 9);
      const labels = rng.shuffle(['甲', '乙']);
      const options = rng.shuffle(labels);
      return pictured(
        table(
          ['正方形', '每一邊的長度'],
          [[labels[0], '1 公分'], [labels[1], `${other} 公分`]]
        ),
        choiceItem(
          '哪個正方形的面積是 1 平方公分？',
          options, [options.indexOf(labels[0])],
          {
            solution: ['每一邊都是 1 公分的正方形，面積是 1 平方公分。', `表中是${labels[0]}。`],
            mistake: '以為每個正方形的面積都是 1 平方公分。'
          }
        )
      );
    }, AREA_CODES),

    q('c-area-b4', '比較形狀不同的圖形面積', rng => {
      const a = rng.int(2, 5), b = rng.int(2, 5);
      const n = a * b;
      const cells = [];
      for (let y = 0; y < a; y++) {
        for (let x = 0; x < b; x++) cells.push([x, y]);
      }
      const more = rng.pick([-1, 0, 0, 1]), other = n + more;
      const changed = cells.filter(([x, y]) => !(x === 0 && y === 0));
      if (more >= 0) changed.push([b, a - 1]);
      if (more > 0) changed.push([b, a - 2]);
      const first = rng.pick([true, false]);
      const items = first ? [{label: '甲', cells}, {label: '乙', cells: changed}] : [{label: '甲', cells: changed}, {label: '乙', cells}];
      return pictured(
        {type: 'tilepattern', items},
        choiceItem(
          '每一小格代表 1 平方公分。哪個圖形的面積比較大？',
          ['甲', '乙', '一樣大'],
          [more === 0 ? 2 : (more > 0) === first ? 1 : 0],
          {
            solution: [`甲有 ${first ? n : other} 格，乙有 ${first ? other : n} 格。`, more === 0 ? '兩個圖形的面積一樣大。' : `${(more > 0) === first ? '乙' : '甲'}的面積比較大。`],
            mistake: '只看哪個圖形比較長或比較高，沒有數格子。',
            work: 'small'
          }
        )
      );
    }, AREA_CODES),

    q('c-area-a1', '由用掉的紙片數求面積', rng => {
      const total = rng.int(25, 90), left = rng.int(3, 20);
      const thing = rng.pick(['卡片', '書籤', '作品封面', '紙盒的盒面']);
      return only(wordItem(
        `${rng.pick(KIDS)}有 ${total} 張邊長 1 公分的正方形紙片。用這些紙片鋪滿一個${thing}，沒有重疊或空隙，還剩 ${left} 張。這個${thing}的面積是多少平方公分？`,
        total - left, '平方公分',
        {
          solution: [
            `${total} － ${left} ＝ ${total - left}，用了 ${total - left} 張。`,
            `每張紙片的面積是 1 平方公分，所以面積是 ${total - left} 平方公分。`
          ],
          mistake: '把剩下的紙片數當成鋪滿所用的張數。',
          rubric: twoSteps
        }
      ));
    }, AREA_CODES),

    q('c-area-a2', '合併不重疊部分的面積', rng => {
      const a = rng.int(8, 70), b = rng.int(8, 70);
      const [place, first, second] = rng.pick([
        ['小卡片', '圖案部分', '空白部分'],
        ['卡片', '作品區', '留言區'],
        ['紙上畫的花圃圖', '種花區', '走道']
      ]);
      return only(wordItem(
        `${place}分成不重疊的${first}和${second}。${first}的面積是 ${a} 平方公分，${second}的面積是 ${b} 平方公分。整個${place}的面積是多少平方公分？`,
        a + b, '平方公分',
        {
          solution: ['把兩部分的面積合起來。', `${a} ＋ ${b} ＝ ${a + b}`],
          mistake: '把兩部分的面積相減。'
        }
      ));
    }, AREA_CODES),

    q('c-area-d1', '從方格資料合併並比較面積', rng => {
      const a = rng.int(4, 9), b = rng.int(4, 9);
      const c = rng.int(2, 7);
      const counts = [a, b, c];
      const labels = rng.shuffle(['甲', '乙', '丙']);
      // Rows of three, so children count squares instead of reading a length.
      const items = [...labels].sort((x, y) => '甲乙丙'.indexOf(x) - '甲乙丙'.indexOf(y)).map(label => ({label, cells: range(0, counts[labels.indexOf(label)] - 1).map(k => [k % 3, Math.floor(k / 3)])}));
      return pictured(
        {type: 'tilepattern', items},
        numberItem(
          `每一小格代表 1 平方公分。${labels[0]}和${labels[1]}兩區合起來的面積，比${labels[2]}區多多少平方公分？`,
          a + b - c, '平方公分',
          {
            equation: true,
            solution: [
              `${labels[0]}區有 ${a} 格，${labels[1]}區有 ${b} 格，${labels[2]}區有 ${c} 格。`,
              `${a} ＋ ${b} ＝ ${a + b}`,
              `${a + b} － ${c} ＝ ${a + b - c}`
            ],
            mistake: '只用其中一區和第三區比較，忘了先合併兩區。',
            rubric: twoSteps,
            work: 'large'
          }
        )
      );
    }, AREA_CODES),

    q('c-area-d2', '從表中選出兩部分的面積', rng => {
      const names = rng.sample(['作品部分', '留言部分', '照片部分', '標題部分'], 4);
      const values = until(
        () => names.map(() => rng.int(5, 45)),
        v => new Set(v).size === 4
      );
      const selected = rng.sample(range(0, 3), 2);
      const [i, j] = selected;
      const total = values[i] + values[j];
      return pictured(
        table(['區域', ...names], [['面積（平方公分）', ...values]]),
        numberItem(
          `佈置卡片上的各部分互不重疊。${names[i]}和${names[j]}合起來的面積是多少平方公分？`,
          total, '平方公分',
          {
            equation: true,
            solution: [
              `${names[i]}是 ${values[i]} 平方公分，${names[j]}是 ${values[j]} 平方公分。`,
              `${values[i]} ＋ ${values[j]} ＝ ${total}`
            ],
            mistake: '把表中所有部分的面積都加起來。',
            work: 'small'
          }
        )
      );
    }, AREA_CODES),

    q('c-area-r1', '檢查半格計數的說法', rng => {
      const full = rng.int(4, 45), pairs = rng.int(1, 9);
      const halves = pairs * 2;
      const right = rng.pick([true, false]);
      const answer = full + (right ? pairs : halves);
      return only(claim(
        rng.pick(KIDS),
        `圖形有 ${full} 個 1 平方公分的完整方格和 ${halves} 個半格，每 2 個半格可以拼成 1 個完整方格。圖形的面積是 ${answer} 平方公分。`,
        right,
        [
          `${halves} 個半格拼成 ${pairs} 個完整方格。`,
          `${full} ＋ ${pairs} ＝ ${full + pairs}，所以${right ? '說得對' : '說得不對'}。`
        ],
        '把每個半格當成一個完整方格。'
      ));
    }, AREA_CODES),

    q('c-area-r2', '從總面積倒推被蓋住的方格數', rng => {
      const visible = rng.int(8, 50), hidden = rng.int(4, 30);
      const found = rng.int(1, hidden - 1);
      const total = visible + hidden;
      const thing = rng.pick(['圖卡', '紙板', '拼圖板', '紙墊']);
      return only(numberItem(
        `一張畫滿 1 平方公分方格的${thing}，面積是 ${total} 平方公分。紅色紙條和藍色紙條各蓋住一些完整的方格，沒有重疊。現在還看得到 ${visible} 格，藍色紙條蓋住 ${found} 格。紅色紙條蓋住幾格？`,
        hidden - found, '格',
        {
          solution: [
            `${total} － ${visible} ＝ ${hidden}，兩張紙條一共蓋住 ${hidden} 格。`,
            `${hidden} － ${found} ＝ ${hidden - found}`
          ],
          mistake: '把兩張紙條蓋住的格數，當成紅色紙條蓋住的格數。',
          rubric: twoSteps,
          work: 'large'
        }
      ));
    }, AREA_CODES),

    q('c-area-r3', '找出同時符合兩個面積條件的圖形', rng => {
      const base = rng.int(10, 40), gap = rng.int(7, 12);
      const values = [base, base + gap, base + gap * 2, base + gap * 3];
      const labels = rng.shuffle(['甲', '乙', '丙', '丁']);
      const target = rng.pick([1, 2]);
      const low = values[target] - rng.int(2, gap - 2);
      const high = values[target] + rng.int(2, gap - 2);
      const rows = rng.shuffle(labels.map((label, i) => [label, values[i]]));
      return pictured(
        table(['圖形', '面積（平方公分）'], rows),
        choiceItem(
          `哪個圖形的面積大於 ${low} 平方公分，而且小於 ${high} 平方公分？圈起來，再說明理由。`,
          labels, [target],
          {
            explain: true,
            solution: [
              `${values[target]} 大於 ${low}，也小於 ${high}。`,
              `只有${labels[target]}的面積同時符合兩個條件。`
            ],
            mistake: '只檢查大於或小於其中一個條件。',
            work: 'small'
          }
        )
      );
    }, AREA_CODES)
  ];
  return TEMPLATES;
})();

// c-ml
const cMl = (() => {
  const TEMPLATES = [
    q('c-ml-b1', '將公升和毫升換成毫升', rng => {
      const l = rng.int(1, 8), m = rng.int(1, 9) * 100;
      return only(numberItem(`${l} 公升 ${m} 毫升是幾毫升？`, l * 1000 + m, '毫升', {
        solution: [`${l} 公升是 ${l * 1000} 毫升。`, `${l * 1000} ＋ ${m} ＝ ${l * 1000 + m}`],
        mistake: '把公升數和毫升數直接相加。',
        work: 'small'
      }));
    }),
    q('c-ml-b2', '將毫升換成公升和毫升', rng => {
      const l = rng.int(1, 8), m = rng.int(1, 9) * 100, n = l * 1000 + m;
      return only(numbersItem(`${n} 毫升是幾公升幾毫升？毫升的數要小於 1000。`, [
        {unit: '公升', value: l}, {unit: '毫升', value: m}
      ], {
        solution: ['1000 毫升是 1 公升。', `${n} 毫升是 ${l} 公升 ${m} 毫升。`],
        mistake: '把 100 毫升當成 1 公升。',
        work: 'small'
      }));
    }),
    q('c-ml-b3', '比較不同單位的容量', rng => {
      const l = rng.int(1, 7), m = rng.int(1, 9) * 100;
      const n = until(
        () => l * 1000 + m + rng.pick([-200, -100, 0, 100, 200]),
        x => x > 0 && x <= 10000
      );
      const total = l * 1000 + m;
      const correct = total > n ? '前者較多' : total < n ? '後者較多' : '一樣多';
      const options = rng.shuffle(['前者較多', '後者較多', '一樣多']);
      return only(choiceItem(`${l} 公升 ${m} 毫升和 ${n} 毫升，哪個容量比較多？`, options, [options.indexOf(correct)], {
        solution: [`${l} 公升 ${m} 毫升是 ${total} 毫升。`, `${correct}。`],
        mistake: '只比較毫升前面的數字，沒有把公升換成毫升。',
        work: 'small'
      }));
    }),
    q('c-ml-b4', '選擇測量容量的合適單位', rng => {
      const [thing, values, unit] = rng.pick([
        ['一瓶眼藥水', [5, 8, 10, 12, 15, 20], '毫升'],
        ['一小瓶香水', [20, 30, 40, 50, 60, 100], '毫升'],
        ['一盒牛奶', [180, 200, 240, 250, 300, 500], '毫升'],
        ['一瓶飲用水', [300, 400, 500, 600, 700, 800], '毫升'],
        ['一桶飲用水', [3, 4, 5, 6, 8, 10], '公升'],
        ['一桶油', [2, 3, 4, 5, 6, 8], '公升']
      ]);
      const value = rng.pick(values);
      const options = ['公升', '毫升'];
      return only(choiceItem(`${thing}約有 ${value}（　　），選出合適的單位。`, options, [options.indexOf(unit)], {
        solution: [`${thing}約有 ${value} ${unit}。`],
        mistake: '沒有想一想容器的大小，就選了單位。'
      }));
    }),
    q('c-ml-a1', '算出加入和取用後的水量', rng => {
      const l = rng.int(1, 4), added = rng.int(3, 9) * 100;
      const used = rng.int(1, Math.floor(added / 100) - 1) * 100;
      const [container, liquid, action] = rng.pick([
        ['鍋子', '湯', '舀出'],
        ['壺', '茶', '倒出'],
        ['水桶', '水', '取出'],
        ['盆子', '水', '舀出']
      ]);
      const total = l * 1000 + added, answer = total - used;
      return only(wordItem(`${rng.pick(KIDS)}在${container}裡先裝了 ${l} 公升${liquid}，加入 ${added} 毫升後，再${action} ${used} 毫升。還剩幾毫升？`, answer, '毫升', {
        rubric: twoSteps,
        solution: [`${l} 公升是 ${l * 1000} 毫升。`, `${l * 1000} ＋ ${added} ＝ ${total}`, `${total} － ${used} ＝ ${answer}`],
        mistake: '加入後忘了減去取出的量。'
      }));
    }),
    q('c-ml-a2', '從原有的水量減去用掉的水量', rng => {
      const l = rng.int(2, 8), used = rng.int(1, 9) * 100, pots = rng.int(2, 9);
      return only(wordItem(`${rng.pick(KIDS)}原有 ${l} 公升水，澆了 ${pots} 盆花，共用掉 ${used} 毫升水。還剩下幾毫升水？`, l * 1000 - used, '毫升', {
        solution: [`${l} 公升是 ${l * 1000} 毫升。`, `${l * 1000} － ${used} ＝ ${l * 1000 - used}`],
        mistake: '把花盆數也加進水量，或沒有先換成相同單位。'
      }));
    }),
    q('c-ml-d1', '從表中合併兩項並與另一項比較', rng => {
      const names = rng.sample(['開水', '紅茶', '豆漿', '果汁', '牛奶'], 3);
      const amounts = until(
        () => rng.sample(range(2, 9), 3).map(n => n * 100),
        a => a[0] + a[1] > a[2]
      );
      const total = amounts[0] + amounts[1], diff = total - amounts[2];
      return pictured(table(['飲料', '飲料量'], names.map((name, i) => [name, `${amounts[i]} 毫升`])),
        numberItem(`表中記錄三壺飲料的量。${names[0]}和${names[1]}合起來比${names[2]}多幾毫升？`, diff, '毫升', {
          equation: true,
          rubric: twoSteps,
          solution: [`${amounts[0]} ＋ ${amounts[1]} ＝ ${total}`, `${total} － ${amounts[2]} ＝ ${diff}`],
          mistake: '只算出前兩壺的總量，忘了和第三壺比較。',
          work: 'large'
        }));
    }),
    q('c-ml-d2', '從表中找出符合兩個條件的水量', rng => {
      const names = rng.sample(['甲瓶', '乙瓶', '丙瓶', '丁瓶'], 4);
      const low = rng.int(2, 6) * 100;
      const vals = rng.shuffle([low - 100, low, low + 100, low + 200]);
      const target = vals.indexOf(low + 100);
      return pictured(table(['瓶子', '水量'], names.map((name, i) => [name, `${vals[i]} 毫升`])),
        choiceItem(`哪一瓶的水量比 ${low} 毫升多，又比 ${low + 200} 毫升少？`, names, [target], {
          solution: [`要比 ${low} 多，也要比 ${low + 200} 少。`, `${names[target]}有 ${low + 100} 毫升，符合兩個條件。`],
          mistake: '把等於其中一個數的瓶子也選進去。',
          work: 'small'
        }));
    }),
    q('c-ml-d3', '判讀量杯刻度並比較水量', rng => {
      const [a, b] = rng.sample(range(1, 9), 2).map(n => n * 100);
      const items = [
        {label: '甲', max: 1000, step: 100, major: 200, amount: a},
        {label: '乙', max: 1000, step: 100, major: 200, amount: b}
      ];
      return pictured({type: 'beakers', items}, numberItem('量杯上的刻度單位是毫升。甲、乙兩杯的水量相差幾毫升？', Math.abs(a - b), '毫升', {
        equation: true,
        solution: [`甲杯有 ${a} 毫升，乙杯有 ${b} 毫升。`, `${Math.max(a, b)} － ${Math.min(a, b)} ＝ ${Math.abs(a - b)}`],
        mistake: '把刻度上每一小格看成 1 毫升。',
        work: 'small'
      }));
    }),
    q('c-ml-d4', '區分容器容量和目前水量', rng => {
      const names = rng.sample(['甲壺', '乙壺', '丙壺'], 3);
      const capacities = rng.sample(range(2, 8), 3).map(n => n * 100);
      const amounts = capacities.map(c => c - rng.int(1, c / 100 - 1) * 100);
      const target = rng.int(0, 2);
      return pictured(table(['容器', '最多可裝', '目前水量'], names.map((name, i) => [name, `${capacities[i]} 毫升`, `${amounts[i]} 毫升`])),
        numberItem(`${names[target]}還可以裝進幾毫升的水，才會裝滿？`, capacities[target] - amounts[target], '毫升', {
          equation: true,
          solution: [`${capacities[target]} － ${amounts[target]} ＝ ${capacities[target] - amounts[target]}`],
          mistake: '把最多可裝的量直接當成還可以裝的量。',
          work: 'small'
        }));
    }),
    q('c-ml-r1', '檢查公升和毫升換算的錯誤', rng => {
      const l = rng.int(1, 8), m = rng.int(1, 9) * 100, right = rng.pick([true, false]);
      const stated = right ? l * 1000 + m : l * 100 + m;
      return only(claim(
        rng.pick(KIDS),
        `${l} 公升 ${m} 毫升是 ${stated} 毫升。`,
        right,
        [`1 公升是 1000 毫升，${l} 公升是 ${l * 1000} 毫升。`, `再加 ${m} 毫升，是 ${l * 1000 + m} 毫升。`, right ? '所以說得對。' : '把 1 公升當成 100 毫升，所以說得不對。'],
        '把 1 公升當成 100 毫升。'
      ));
    }),
    q('c-ml-r2', '從剩餘量和兩次倒出量倒推原有水量', rng => {
      const remain = rng.int(1, 5) * 1000;
      const a = rng.int(1, 9) * 100, b = rng.int(1, 9) * 100;
      const [container, liquid] = rng.pick([
        ['大水桶', '水'], ['大湯鍋', '湯'], ['大茶壺', '茶'], ['大水盆', '水']
      ]);
      const first = remain + b, original = first + a;
      return only(numberItem(`${container}裡的${liquid}先倒出 ${a} 毫升，再倒出 ${b} 毫升，還剩 ${remain} 毫升。原來有幾毫升？`, original, '毫升', {
        equation: true,
        rubric: twoSteps,
        solution: [`先把第二次倒出的加回去：${remain} ＋ ${b} ＝ ${first}。`, `再把第一次倒出的加回去：${first} ＋ ${a} ＝ ${original}。`],
        mistake: '只把一次倒出的量加回去。',
        work: 'large'
      }));
    }),
    q('c-ml-r3', '比較兩種裝水方案', rng => {
      const a = rng.int(6, 9) * 100, gap = rng.pick([-3, -2, -1, 1, 2, 3]) * 100;
      const total = until(() => 2 * a + rng.pick([gap, gap * 2, gap / Math.abs(gap) * 100]), n => n > 1000 && n % 1000 !== 0, () => 2 * a + 100);
      const l = Math.floor(total / 1000), b = total % 1000;
      const options = ['甲方案較多', '乙方案較多', '一樣多'];
      const 甲 = 2 * a, 乙 = l * 1000 + b;
      const index = 甲 > 乙 ? 0 : 1;
      return only(choiceItem(`甲方案用 2 個 ${a} 毫升的水瓶，都裝滿水；乙方案裝 ${l} 公升 ${b} 毫升水。哪個方案的水比較多？圈起來，再寫出理由。`, options, [index], {
        explain: true,
        solution: [`甲：${a} ＋ ${a} ＝ ${甲} 毫升。`, `乙：${l * 1000} ＋ ${b} ＝ ${乙} 毫升。`, `${options[index]}。`],
        mistake: '只看一個甲方案的水瓶，忘了有兩瓶。',
        work: 'small'
      }));
    })
  ];
  return TEMPLATES;
})();

// c-kg
const cKg = (() => {
  const kgParts = n => ({kg: Math.floor(n / 1000), g: n % 1000});
  const kgText = n => {
    const {kg, g} = kgParts(n);
    return `${kg} 公斤 ${g} 公克`;
  };
  const kgObjects = ['米', '麵粉', '黃豆', '綠豆', '砂糖', '花生'];

  const TEMPLATES = [
    q('c-kg-b1', '將公斤和公克換成公克', rng => {
      const kg = rng.int(1, 8), g = rng.int(1, 999);
      const total = kg * 1000 + g;
      return only(numberItem(`${kg} 公斤 ${g} 公克是幾公克？`, total, '公克', {
        solution: [
          `1 公斤是 1000 公克，${kg} 公斤是 ${kg * 1000} 公克。`,
          `${kg * 1000} ＋ ${g} ＝ ${total}。`
        ],
        mistake: '把 1 公斤當成 100 公克。'
      }));
    }),

    q('c-kg-b2', '將公克換成公斤和公克', rng => {
      const kg = rng.int(1, 8), g = rng.int(1, 999);
      const total = kg * 1000 + g;
      return only(numbersItem(`${total} 公克是幾公斤幾公克？`, [
        {unit: '公斤', value: kg},
        {unit: '公克', value: g}
      ], {
        solution: [
          `${kg * 1000} 公克是 ${kg} 公斤。`,
          `還有 ${g} 公克，所以是 ${kg} 公斤 ${g} 公克。`
        ],
        mistake: '把 100 公克當成 1 公斤。'
      }));
    }),

    q('c-kg-b3', '計算公斤和公克的合計', rng => {
      const g1 = rng.int(1, 9) * 100;
      const g2 = rng.pick([1000 - g1, rng.int(1, 9) * 100]);
      const a = rng.int(1, 3) * 1000 + g1;
      const b = rng.int(1, 3) * 1000 + g2;
      const total = a + b, parts = kgParts(total);
      return only(numbersItem(`${kgText(a)} ＋ ${kgText(b)} ＝ 幾公斤幾公克？`, [
        {unit: '公斤', value: parts.kg},
        {unit: '公克', value: parts.g}
      ], {
        solution: [
          `${kgText(a)}是 ${a} 公克，${kgText(b)}是 ${b} 公克。`,
          `${a} ＋ ${b} ＝ ${total} 公克，是 ${kgText(total)}。`
        ],
        mistake: '公克合起來滿 1000，卻沒有換成公斤。',
        work: 'small'
      }));
    }),

    q('c-kg-b4', '計算公斤和公克的減法', rng => {
      const kg1 = rng.int(3, 8), kg2 = rng.int(1, kg1 - 1);
      const g1 = rng.int(1, 7) * 100;
      const g2 = rng.int(g1 / 100 + 1, 9) * 100;
      const a = kg1 * 1000 + g1, b = kg2 * 1000 + g2;
      const result = a - b, parts = kgParts(result);
      return only(numbersItem(`${kgText(a)} － ${kgText(b)} ＝ 幾公斤幾公克？`, [
        {unit: '公斤', value: parts.kg},
        {unit: '公克', value: parts.g}
      ], {
        solution: [
          `${g1} 公克不夠減，從 ${kg1} 公斤換出 1 公斤，變成 ${kg1 - 1} 公斤 ${1000 + g1} 公克。`,
          `${1000 + g1} － ${g2} ＝ ${parts.g} 公克，${kg1 - 1} － ${kg2} ＝ ${parts.kg} 公斤。`
        ],
        mistake: '換出 1 公斤後，忘了把公斤數減 1。',
        work: 'small'
      }));
    }),

    q('c-kg-a1', '選擇需要的資料求食材總重量', rng => {
      const names = rng.sample(kgObjects, 2);
      const a = rng.int(1, 3) * 1000 + rng.int(1, 9) * 100;
      const b = rng.int(1, 3) * 1000 + rng.int(1, 9) * 100;
      const bags = rng.int(2, 6);
      return only(wordItem(
        `${rng.pick(KIDS)}用 ${bags} 個袋子裝好 ${kgText(a)}的${names[0]}和 ${kgText(b)}的${names[1]}。兩種食材一共重幾公克？`,
        a + b, '公克', {
          solution: [
            `${kgText(a)}是 ${a} 公克，${kgText(b)}是 ${b} 公克。`,
            `${a} ＋ ${b} ＝ ${a + b}。`
          ],
          mistake: '沒有把公斤換成公克，就把公斤數和公克數直接相加。'
        }
      ));
    }),

    q('c-kg-a2', '從原有重量扣除用掉的重量', rng => {
      const used = rng.int(4, 9) * 100;
      const kg = rng.int(2, 8), start = kg * 1000;
      const thing = rng.pick(['麵粉', '砂糖', '米', '黃豆']);
      return only(wordItem(
        `${rng.pick(KIDS)}做料理，原有 ${kg} 公斤${thing}，用掉 ${used} 公克。還剩下幾公克？`,
        start - used, '公克', {
          solution: [
            `${kg} 公斤是 ${start} 公克。`,
            `${start} － ${used} ＝ ${start - used}。`
          ],
          mistake: '沒有把公斤換成公克就直接相減。'
        }
      ));
    }),

    q('c-kg-d1', '從表格選取資料，先合計再比較重量', rng => {
      const names = rng.sample(kgObjects, 4);
      const weights = until(
        () => rng.sample(range(5, 25), 4).map(n => n * 100),
        w => w[0] + w[1] > w[2]
      );
      const rows = rng.shuffle(names.map((name, i) => [name, `${weights[i]} 公克`]));
      const total = weights[0] + weights[1], difference = total - weights[2];
      return pictured(
        table(['物品', '重量'], rows),
        numberItem(`表中記錄四種食材的重量。${names[0]}和${names[1]}合起來，比${names[2]}重幾公克？`, difference, '公克', {
          equation: true,
          solution: [
            `${names[0]}和${names[1]}合起來：${weights[0]} ＋ ${weights[1]} ＝ ${total} 公克。`,
            `${total} － ${weights[2]} ＝ ${difference} 公克。`
          ],
          mistake: '算出兩種食材的合計後，忘了減去另一種食材的重量。',
          work: 'large'
        })
      );
    }),

    q('c-kg-d2', '依表中兩個條件找出物品', rng => {
      const names = rng.sample(kgObjects, 4);
      const low = rng.int(10, 20) * 100;
      const weights = [low, low + 100, low + 200, low + 500];
      const rows = rng.shuffle(names.map((name, i) => [name, `${weights[i]} 公克`]));
      const options = rng.shuffle([...names]);
      return pictured(
        table(['物品', '重量'], rows),
        choiceItem(`哪一種食材的重量超過 ${low} 公克，卻不到 ${low + 200} 公克？圈起來。`, options, [options.indexOf(names[1])], {
          solution: [
            `${weights[1]} 公克超過 ${low} 公克，也不到 ${low + 200} 公克。`,
            `剛好等於 ${low} 公克或 ${low + 200} 公克都不符合，只有${names[1]}符合。`
          ],
          mistake: '把剛好等於題目中界線重量的食材也算進去。',
          work: 'small'
        })
      );
    }),

    q('c-kg-r1', '檢查公斤換算成公克的常見錯誤', rng => {
      const kg = rng.int(1, 8), g = rng.int(1, 9) * 100;
      const right = rng.pick([true, false]);
      const total = kg * 1000 + g;
      const said = right ? total : kg * 100 + g;
      return only(claim(
        rng.pick(KIDS),
        `${kg} 公斤 ${g} 公克是 ${said} 公克。`,
        right,
        [
          `1 公斤是 1000 公克，${kg} 公斤是 ${kg * 1000} 公克。`,
          `再加 ${g} 公克是 ${total} 公克，所以說得${right ? '對' : '不對'}。`
        ],
        '把 1 公斤誤認為 100 公克。',
        '說明 1 公斤是 1000 公克，並用算式或文字說明都可以。'
      ));
    }),

    q('c-kg-r2', '從剩下的重量和兩次用量倒推原來的重量', rng => {
      const left = rng.int(1, 5) * 1000 + rng.int(1, 8) * 100;
      const used1 = rng.int(2, 8) * 100;
      const used2 = rng.int(2, 8) * 100;
      const thing = rng.pick(['米', '麵粉', '黃豆', '綠豆']);
      const first = left + used2, original = first + used1;
      return only(numberItem(
        `一袋${thing}上午用掉 ${used1} 公克，下午用掉 ${used2} 公克，還剩 ${kgText(left)}。原來有幾公克？`,
        original, '公克', {
          equation: true,
          solution: [
            `剩下的 ${kgText(left)}是 ${left} 公克。`,
            `先加回下午用掉的：${left} ＋ ${used2} ＝ ${first} 公克。`,
            `再加回上午用掉的：${first} ＋ ${used1} ＝ ${original} 公克。`
          ],
          mistake: '只把一次用掉的重量加回去。',
          work: 'large'
        }
      ));
    }),

    q('c-kg-r3', '比較兩種分裝方式是否裝得下', rng => {
      const total = rng.int(21, 39) * 100;
      const small = total - rng.int(1, 5) * 100;
      const large = total + rng.int(1, 5) * 100;
      const thing = rng.pick(['米', '黃豆', '綠豆', '麵粉']);
      const capacities = rng.shuffle([small, large]);
      const plans = [
        {label: '甲', capacity: capacities[0]},
        {label: '乙', capacity: capacities[1]}
      ];
      const good = plans.find(p => p.capacity >= total);
      return pictured(
        table(['袋子', '最多可裝的重量'], plans.map(p => [p.label, `${p.capacity} 公克`])),
        choiceItem(`${rng.pick(KIDS)}要把 ${total} 公克的${thing}全部裝進同一個袋子。哪個袋子裝得下？圈起來，再寫出理由。`, ['甲', '乙'], [good.label === '甲' ? 0 : 1], {
          explain: true,
          solution: [
            `${small} 公克比 ${total} 公克少，裝不下。`,
            `${large} 公克比 ${total} 公克多，所以${good.label}袋裝得下。`
          ],
          mistake: '比較容量和重量時，誤以為容量較小的袋子裝得下。',
          work: 'small'
        })
      );
    })
  ];
  return TEMPLATES;
})();

// c-circle
const cCircle = (() => {
  const TEMPLATES = [
    q('c-circle-b1', '由半徑求直徑', rng => {
      const r = rng.int(2, 90);
      return only(numberItem(`一個圓的半徑是 ${r} 公分，直徑是幾公分？`, r * 2, '公分', {
        solution: ['直徑是半徑的 2 倍。', `${r} × 2 ＝ ${r * 2}`],
        mistake: '把半徑當成直徑。',
        work: 'small'
      }));
    }),

    q('c-circle-b2', '由直徑求半徑', rng => {
      const r = rng.int(2, 9), thing = rng.pick(['一個圓', '一個圓形杯墊', '一張圓形貼紙']);
      return only(numberItem(`${thing}的直徑是 ${r * 2} 公分，半徑是幾公分？`, r, '公分', {
        solution: ['圓心把直徑分成一樣長的兩段，每段是半徑。', `${r * 2} ÷ 2 ＝ ${r}`],
        mistake: '把直徑乘以 2。',
        work: 'small'
      }));
    }),

    q('c-circle-b3', '認識半徑和直徑', rng => {
      const thing = rng.pick(['紙盤', '杯墊', '紙片', '卡片', '桌墊', '貼紙']);
      const options = rng.shuffle([
        ['從圓心到圓上的線段', true],
        ['通過圓心，兩端都在圓上的線段', false],
        ['圓外兩點之間的線段', false]
      ]);
      return only(choiceItem(`有一個圓形${thing}。哪一種線段是這個圓的半徑？`, options.map(x => x[0]), [options.findIndex(x => x[1])], {
        solution: ['半徑是從圓心到圓上的線段。'],
        mistake: '把直徑當成半徑。'
      }));
    }),

    q('c-circle-b4', '用圓規畫圓並標出圓心', rng => {
      const r = rng.int(2, 10);
      const name = rng.pick(['甲', '乙', '丙', '丁']);
      return only(drawItem(`用圓規畫一個半徑 ${r} 公分的圓。標出圓心，並在旁邊寫上「${name}」。`, `畫一個半徑 ${r} 公分的圓，在圓心標上${name}。`, {
        rubric: whole(`圓的半徑是 ${r} 公分，並在圓心標上${name}。`),
        solution: [`把圓規兩腳尖的距離調成 ${r} 公分。`, `固定針尖畫圓，針尖的位置是圓心，標上${name}。`],
        mistake: '把圓規兩腳尖的距離調成直徑，或把圓上的點當成圓心。',
        accepts: '圓心標記清楚、圓的半徑正確即可。',
        work: 'large'
      }));
    }),

    q('c-circle-b5', '認識同一個圓的半徑與直徑', rng => {
      const r = rng.int(2, 40);
      const askRadius = rng.pick([true, false]);
      const options = rng.shuffle(askRadius
        ? [[`${r} 公分`, true], [`${r * 2} 公分`, false], [`${r + 1} 公分`, false]]
        : [[`${r * 2} 公分`, true], [`${r} 公分`, false], [`${r * 2 + 1} 公分`, false]]);
      return only(choiceItem(
        `一個圓的一條${askRadius ? '半徑' : '直徑'}長 ${askRadius ? r : r * 2} 公分。同一個圓的另一條${askRadius ? '半徑' : '直徑'}長幾公分？`,
        options.map(x => x[0]),
        [options.findIndex(x => x[1])],
        {
          solution: [`同一個圓的${askRadius ? '半徑' : '直徑'}都一樣長，是 ${askRadius ? r : r * 2} 公分。`],
          mistake: `以為同一個圓的不同${askRadius ? '半徑' : '直徑'}長度不同。`
        }
      ));
    }),

    q('c-circle-a1', '用半徑求並排圓形物品的寬度', rng => {
      const r = rng.int(5, 20);
      const thing = rng.pick(['桌墊', '紙盤', '圓形紙片', '圓形卡片']);
      const total = rng.int(3, 8);
      return only(wordItem(`${rng.pick(KIDS)}有 ${total} 個一樣大的${thing}，半徑都是 ${r} 公分。拿出其中 2 個並排，左右剛好碰在一起。這 2 個${thing}合起來寬幾公分？`, r * 4, '公分', {
        rubric: twoSteps,
        solution: [`一個${thing}的直徑是 ${r} × 2 ＝ ${r * 2} 公分。`, `兩個並排的寬是 ${r * 2} × 2 ＝ ${r * 4} 公分。`],
        mistake: '只算出一個物品的直徑。'
      }));
    }),

    q('c-circle-a2', '依圓形物品的直徑調整圓規', rng => {
      const r = rng.int(3, 10);
      const thing = rng.pick(['圓形杯墊', '圓形紙片', '圓形標籤', '圓形卡片']);
      return only(wordItem(`${rng.pick(KIDS)}要用圓規畫一個直徑 ${r * 2} 公分的圓，做成${thing}。圓規兩腳尖的距離要調成幾公分？`, r, '公分', {
        solution: ['圓規兩腳尖的距離是圓的半徑。', `${r * 2} ÷ 2 ＝ ${r}`],
        mistake: '把圓規兩腳尖的距離調成直徑。'
      }));
    }),

    q('c-circle-d1', '從表中選取兩筆半徑並求直徑的和', rng => {
      const names = [rng.pick(['杯墊', '圓形卡片']), rng.pick(['紙盤', '圓形蛋糕']), rng.pick(['圓形桌墊', '披薩'])];
      const a = rng.int(3, 6);
      const b = rng.int(8, 12);
      const c = rng.int(13, 18);
      const rows = rng.shuffle([
        [names[0], `${a} 公分`],
        [names[1], `${b} 公分`],
        [names[2], `${c} 公分`]
      ]);
      return pictured(table(['圓形物品', '半徑'], rows),
        numberItem('選出半徑小於 13 公分的物品。把這些物品的直徑加起來，是幾公分？', (a + b) * 2, '公分', {
          equation: true,
          solution: [`半徑小於 13 公分的是${names[0]}和${names[1]}。`, `半徑合起來是 ${a} ＋ ${b} ＝ ${a + b} 公分。`, `直徑合起來是 ${a + b} × 2 ＝ ${(a + b) * 2} 公分。`],
          mistake: '直接把兩個半徑相加，當成直徑的和。',
          work: 'large'
        }));
    }),

    q('c-circle-d2', '從表中同時判讀兩個條件', rng => {
      const names = rng.sample(['甲', '乙', '丙', '丁'], 4);
      const a = rng.int(3, 8);
      const b = rng.int(1, 3);
      const rows = [
        [names[0], `${a * 2} 公分`, '有'],
        [names[1], `${a * 2} 公分`, '沒有'],
        [names[2], `${(a + b) * 2} 公分`, '有'],
        [names[3], `${(a + b) * 2} 公分`, '沒有']
      ];
      const opts = rng.shuffle(names);
      return pictured(table(['圓形紙片', '直徑', '有沒有畫上圓心'], rng.shuffle(rows)),
        choiceItem(`哪張紙片的半徑是 ${a} 公分，而且有畫上圓心？`, opts, [opts.indexOf(names[0])], {
          solution: [`半徑 ${a} 公分的圓，直徑是 ${a * 2} 公分。`, `再找有畫上圓心的，是${names[0]}。`],
          mistake: '只看直徑，忘了看有沒有畫上圓心。',
          work: 'small'
        }));
    }),

    q('c-circle-r1', '檢查半徑與直徑的常見錯誤', rng => {
      const r = rng.int(3, 50);
      const right = rng.pick([true, false]);
      const fromRadius = rng.pick([true, false]);
      const text = fromRadius
        ? `圓的半徑是 ${r} 公分，直徑是 ${right ? r * 2 : r} 公分。`
        : `圓的直徑是 ${r * 2} 公分，半徑是 ${right ? r : r * 4} 公分。`;
      return only(claim(
        rng.pick(KIDS),
        text,
        right,
        ['圓心把直徑分成兩段一樣長的半徑。', `半徑是 ${r} 公分，直徑是 ${r * 2} 公分。`, right ? '所以說得對。' : '所以說得不對。'],
        fromRadius ? '把一段半徑的長度當成直徑。' : '把直徑乘以 2，當成半徑。'
      ));
    }),

    q('c-circle-r2', '比較兩種調整圓規的方法', rng => {
      const r = rng.int(3, 10);
      const kids = rng.sample(KIDS, 2);
      const opts = rng.shuffle([
        [`${kids[0]}的方法`, true],
        [`${kids[1]}的方法`, false]
      ]);
      return only(choiceItem(
        `要畫一個直徑 ${r * 2} 公分的圓。${kids[0]}把圓規兩腳尖的距離調成 ${r} 公分；${kids[1]}調成 ${r * 2} 公分。誰的方法正確？圈起來，再說明理由。`,
        opts.map(x => x[0]),
        [opts.findIndex(x => x[1])],
        {
          explain: true,
          solution: ['圓規兩腳尖的距離是半徑。', `${r * 2} ÷ 2 ＝ ${r}，所以${kids[0]}的方法正確。`],
          mistake: '把圓規兩腳尖的距離當成直徑。',
          work: 'small'
        }
      ));
    }),

    q('c-circle-r3', '倒推圓規兩腳尖的距離', rng => {
      const before = rng.int(2, 7);
      const change = rng.int(1, 3);
      const after = before + change;
      return only(numberItem(`${rng.pick(KIDS)}把圓規兩腳尖的距離增加 ${change} 公分後，畫出的圓直徑是 ${after * 2} 公分。增加之前，兩腳尖的距離是幾公分？`, before, '公分', {
        solution: [`增加後的距離是半徑，${after * 2} ÷ 2 ＝ ${after}。`, `增加之前是 ${after} － ${change} ＝ ${before} 公分。`],
        mistake: '把增加的距離直接從直徑減掉。',
        work: 'small'
      }));
    })
  ];
  return TEMPLATES;
})();

// c-time
const cTime = (() => {
  const TEMPLATES = [
    q('c-time-b1', '換算日和時', rng => {
      const d = rng.int(2, 9), extra = rng.int(0, 5);
      return only(numberItem(`${d} 日${extra ? ` ${extra} 時` : ''}是幾時？`, d * 24 + extra, '時', {
        solution: ['1 日是 24 時。', `24 × ${d} ＝ ${d * 24}`, ...(extra ? [`${d * 24} ＋ ${extra} ＝ ${d * 24 + extra}`] : [])],
        mistake: '把 1 日當成 12 時。',
        work: 'small'
      }));
    }),

    q('c-time-b2', '換算時和分', rng => {
      const h = rng.int(1, 12), m = rng.int(1, 59);
      return only(numberItem(`經過 ${h} 小時 ${m} 分鐘，是幾分鐘？`, h * 60 + m, '分鐘', {
        solution: [`${h} 小時是 ${h * 60} 分鐘。`, `${h * 60} ＋ ${m} ＝ ${h * 60 + m}`],
        mistake: '把 1 小時當成 100 分鐘。',
        work: 'small'
      }));
    }),

    q('c-time-b3', '把秒換成分和秒', rng => {
      const m = rng.int(1, 12), s = rng.int(1, 59), total = m * 60 + s;
      return only(numbersItem(`${total} 秒是幾分幾秒？秒數要小於 60。`, [
        {unit: '分', value: m},
        {unit: '秒', value: s}
      ], {
        solution: [`${m} 分是 ${m * 60} 秒。`, `${total} － ${m * 60} ＝ ${s}，所以是 ${m} 分 ${s} 秒。`],
        mistake: '把 100 秒當成 1 分。',
        work: 'small'
      }));
    }),

    q('c-time-b4', '分辨時刻和經過時間', rng => {
      const h = rng.int(8, 16), m = rng.int(5, 45), duration = rng.int(5, 14);
      const end = rng.pick([true, false]);
      const options = rng.shuffle([
        {text: `${h} 時 ${m} 分`, correct: false},
        {text: `${duration} 分鐘`, correct: !end},
        {text: `${h} 時 ${m + duration} 分`, correct: end}
      ]);
      return only(choiceItem(`活動從 ${h} 時 ${m} 分開始，經過 ${duration} 分鐘結束。哪一個是${end ? '結束的時刻' : '經過的時間'}？`, options.map(x => x.text), [options.findIndex(x => x.correct)], {
        solution: [`${h} 時 ${m} 分是開始的時刻，${duration} 分鐘是經過的時間。`, `再過 ${duration} 分鐘，是 ${h} 時 ${m + duration} 分結束。`],
        mistake: '分不清楚時刻和經過的時間。'
      }));
    }),

    q('c-time-a1', '計算兩段活動的時間', rng => {
      const a = rng.int(10, 45), b = rng.int(10, 45);
      const [first, second] = rng.pick([
        ['看書', '畫畫'],
        ['練琴', '唱歌'],
        ['散步', '做伸展']
      ]);
      return only(wordItem(`${rng.pick(KIDS)}${first}用了 ${a} 分鐘，${second}用了 ${b} 分鐘。${first}和${second}合起來用了幾分鐘？`, a + b, '分鐘', {
        solution: [`把兩項活動的時間合起來。`, `${a} ＋ ${b} ＝ ${a + b}`],
        mistake: '漏加其中一項活動的時間。'
      }));
    }),

    q('c-time-a2', '從整段時間扣除兩段已用時間', rng => {
      const {total, a, b} = until(
        () => ({total: rng.int(45, 90), a: rng.int(10, 25), b: rng.int(10, 25)}),
        v => v.a + v.b < v.total
      );
      const [activity, first, second] = rng.pick([
        ['游泳課', '練習踢水', '練習換氣'],
        ['美術課', '剪紙', '畫畫'],
        ['體育課', '熱身', '練習拍球']
      ]);
      return only(wordItem(`${rng.pick(KIDS)}的${activity}共 ${total} 分鐘，${first}用了 ${a} 分鐘，${second}用了 ${b} 分鐘。扣掉這兩段時間，還剩幾分鐘？`, total - a - b, '分鐘', {
        rubric: twoSteps,
        solution: [`${a} ＋ ${b} ＝ ${a + b}`, `${total} － ${a + b} ＝ ${total - a - b}`],
        mistake: '只扣掉其中一段已用的時間。'
      }));
    }),

    // Grade 3 adds hours and minutes without carrying (N-3-17); crossing the hour belongs to grade 4.
    revised(2, 'c-time-a3', '計算經過幾小時幾分後的時刻', rng => {
      const h = rng.int(8, 13), hours = rng.int(1, 3), m = rng.int(1, 7) * 5, minutes = rng.int(1, 11 - m / 5) * 5;
      const activity = rng.pick(['參觀博物館', '校外教學', '園遊會', '淨灘活動']);
      return only(numbersItem(`${activity}從 ${h} 時 ${m} 分開始，經過 ${hours} 小時 ${minutes} 分鐘結束。結束時是幾時幾分？`, [
        {unit: '時', value: h + hours},
        {unit: '分', value: m + minutes}
      ], {
        rubric: twoSteps,
        equation: true,
        solution: [`幾時：${h} ＋ ${hours} ＝ ${h + hours}`, `幾分：${m} ＋ ${minutes} ＝ ${m + minutes}，所以是 ${h + hours} 時 ${m + minutes} 分。`],
        mistake: '只加了分鐘，忘了加小時。',
        work: 'large'
      }));
    }),

    q('c-time-d1', '從表格合併兩段時間再比較', rng => {
      const names = rng.sample(['閱讀', '畫畫', '唱歌', '跳舞'], 4);
      const values = until(
        () => names.map(() => rng.int(8, 45)),
        v => new Set(v).size === 4 && v[0] + v[1] > v[2]
      );
      return pictured(
        table(['活動', '時間'], names.map((name, i) => [name, `${values[i]} 分鐘`])),
        numberItem(`${names[0]}和${names[1]}的時間合起來，比${names[2]}的時間多幾分鐘？`, values[0] + values[1] - values[2], '分鐘', {
          equation: true,
          rubric: twoSteps,
          solution: [`${values[0]} ＋ ${values[1]} ＝ ${values[0] + values[1]}`, `${values[0] + values[1]} － ${values[2]} ＝ ${values[0] + values[1] - values[2]}`],
          mistake: '只用其中一項活動的時間和另一項比較。',
          work: 'large'
        })
      );
    }),

    q('c-time-d2', '從表格找出符合兩個條件的活動', rng => {
      const names = rng.sample(['連續跳繩', '原地跑步', '連續拍球', '連續投球'], 4);
      const values = until(
        () => names.map(() => rng.int(10, 55)),
        v => new Set(v).size === 4
      );
      const sorted = [...values].sort((a, b) => a - b);
      const low = sorted[0], high = sorted[2], answer = values.indexOf(sorted[1]);
      return pictured(
        table(['活動', '持續時間'], names.map((name, i) => [name, `${values[i]} 秒`])),
        choiceItem(`表中記錄各項活動持續的時間。哪項活動超過 ${low} 秒，又不到 ${high} 秒？圈起來。`, names, [answer], {
          solution: [`${sorted[1]} 秒超過 ${low} 秒，也不到 ${high} 秒。`, `所以是${names[answer]}。`],
          mistake: '只檢查超過下限，忘了還要不到上限。',
          work: 'small'
        })
      );
    }),

    q('c-time-r1', '檢查時間單位換算的說法', rng => {
      const h = rng.int(1, 9), m = rng.int(1, 59), right = rng.pick([true, false]);
      const correct = h * 60 + m, wrong = h * 100 + m;
      return only(claim(
        rng.pick(KIDS),
        `${h} 小時 ${m} 分鐘是 ${right ? correct : wrong} 分鐘。`,
        right,
        [`1 小時是 60 分鐘，${h} 小時是 ${h * 60} 分鐘。`, `${h * 60} ＋ ${m} ＝ ${correct}，所以說得${right ? '對' : '不對'}。`],
        right ? '沒有先把小時換成分鐘，就認為說法不對。' : '把 1 小時誤認為 100 分鐘。'
      ));
    }),

    q('c-time-r2', '從結束時間倒推開始時間', rng => {
      const end = rng.int(35, 59), a = rng.int(8, 18), b = rng.int(5, 10);
      const hour = rng.int(8, 16);
      const activity = rng.pick(['練琴', '閱讀', '畫畫', '做操']);
      return only(numberItem(`${rng.pick(KIDS)}${activity} ${a} 分鐘，接著休息 ${b} 分鐘。${hour} 時 ${end} 分休息結束。是 ${hour} 時幾分開始${activity}的？`, end - a - b, '分', {
        solution: [`休息開始時是 ${hour} 時 ${end} － ${b} ＝ ${end - b} 分。`, `再往前推 ${a} 分鐘，是 ${hour} 時 ${end - b - a} 分。`],
        mistake: '只從結束時刻往前推一段時間。',
        work: 'small'
      }));
    }),

    q('c-time-r3', '比較兩種安排是否能在期限內完成', rng => {
      const {a, b, c, d} = until(
        () => ({a: rng.int(15, 30), b: rng.int(8, 18), c: rng.int(8, 20), d: rng.int(15, 30)}),
        v => v.a > v.c && v.b < v.d && v.a + v.b + 2 <= v.c + v.d
      );
      const limit = rng.int(a + b, c + d - 1);
      const [first, second] = rng.pick([
        ['閱讀', '畫畫'],
        ['練琴', '唱歌'],
        ['散步', '做伸展']
      ]);
      const options = rng.shuffle([
        {text: `甲：${first} ${a} 分鐘，${second} ${b} 分鐘`, ok: true},
        {text: `乙：${first} ${c} 分鐘，${second} ${d} 分鐘`, ok: false}
      ]);
      return only(choiceItem(`兩種活動安排如下。哪一種可以在 ${limit} 分鐘內完成？圈起來，並說明理由。`, options.map(x => x.text), [options.findIndex(x => x.ok)], {
        explain: true,
        solution: [`甲共用 ${a} ＋ ${b} ＝ ${a + b} 分鐘，可以在 ${limit} 分鐘內完成。`, `乙共用 ${c} ＋ ${d} ＝ ${c + d} 分鐘，超過 ${limit} 分鐘。`],
        mistake: '只比較其中一段，沒有合計兩段。',
        work: 'small'
      }));
    })
  ];
  return TEMPLATES;
})();

export const TEMPLATES = [...cMm, ...cAngle, ...cArea, ...cMl, ...cKg, ...cCircle, ...cTime];
