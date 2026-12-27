// 四年級題型：圖形、量與時間。每個主題各自一段，寫法見 docs/math-300/CONTRACT.md。
import {template, only, pictured, numberItem, wordItem, numbersItem, choiceItem, orderItem, drawItem, F, until, sum, range, whole, steps, twoSteps, KIDS} from './math-kit.js';

const q = (id, evidence, build, codes = null) => template(id, id.slice(0, id.lastIndexOf('-')), {b: 'basic', a: 'applied', d: 'data', r: 'reason'}[id.split('-').at(-1)[0]], evidence, build, codes);
// A kind whose questions changed after release gets the next version.
const revised = (version, ...rest) => ({...q(...rest), version});
const claim = (who, text, right, solution, mistake, accepts = '寫字、寫算式或畫圖說明都可以。') => choiceItem(`${who}說：「${text}」說得對嗎？圈起來，再寫出理由。`, ['對', '不對'], [right ? 0 : 1], {explain: true, solution, mistake, accepts, work: 'small'});
const table = (head, rows) => ({type: 'table', head, rows});

// d-angle
const dAngle = (() => {
  const TEMPLATES = [
    q('d-angle-b1', '計算平角中剩下的角度', rng => {
      const a = rng.int(1, 35) * 5;
      return only(numberItem(`一個平角分成兩個角，其中一個是 ${a} 度。另一個角是幾度？`, 180 - a, '度', {
        solution: ['平角是 180 度。', `180 － ${a} ＝ ${180 - a}。`],
        mistake: '把平角當成 90 度。', work: 'small'
      }));
    }),

    q('d-angle-b2', '計算周角中剩下的角度', rng => {
      const a = rng.int(1, 71) * 5;
      return only(numberItem(`一個周角分成兩個角，其中一個是 ${a} 度。另一個角是幾度？`, 360 - a, '度', {
        solution: ['周角是 360 度。', `360 － ${a} ＝ ${360 - a}。`],
        mistake: '把周角當成 180 度。', work: 'small'
      }));
    }),

    q('d-angle-b3', '依角度大小排列', rng => {
      const values = until(
        () => rng.sample(range(1, 71), 3).map(n => n * 5),
        v => !(v[0] < v[1] && v[1] < v[2])
      );
      const sorted = [...values].sort((a, b) => a - b);
      return only(orderItem(`把 ${values.map(n => `${n} 度`).join('、')}，從小到大排列。`, sorted, {
        solution: [`比較角度的數字：${sorted.join(' ＜ ')}。`],
        mistake: '把由大到小的順序寫成由小到大。'
      }));
    }),

    q('d-angle-b4', '讀取量角器上的角度', rng => {
      const angle = rng.int(4, 32) * 5;
      return pictured({type: 'protractor', from: 0, to: angle},
        numberItem('看量角器，圖中的角是幾度？', angle, '度', {
          solution: [`從右邊的 0 度起讀刻度，另一邊對準 ${angle} 度。`],
          mistake: '從另一端的 0 度起讀，讀到相反的刻度。'
        }));
    }),

    q('d-angle-b5', '畫出指定角度的角', rng => {
      const angle = rng.int(1, 35) * 5;
      return only(drawItem(`用量角器畫一個 ${angle} 度的角。`, `${angle} 度的角`, {
        rubric: whole(`畫出兩條有共同端點的邊，所夾的角是 ${angle} 度。`),
        solution: ['先畫一條邊，對準量角器的中心和 0 度。', `在 ${angle} 度做記號，再連接端點和記號。`],
        mistake: '量角器的中心沒有對準角的頂點，或讀錯刻度。',
        accepts: '角的方向和邊的長短不限；所夾的角度正確即可。',
        work: 'large'
      }));
    }),

    q('d-angle-b6', '辨認角的種類', rng => {
      const angle = rng.pick([
        ...range(1, 17).map(n => n * 5), 90,
        ...range(19, 35).map(n => n * 5), 180, 360
      ]);
      const kind = angle < 90 ? '比直角小的角' : angle === 90 ? '直角' :
        angle < 180 ? '比直角大、比平角小的角' : angle === 180 ? '平角' : '周角';
      const options = rng.shuffle(['比直角小的角', '直角', '比直角大、比平角小的角', '平角', '周角']);
      return only(choiceItem(`${angle} 度的角是哪一種角？圈起來。`, options, [options.indexOf(kind)], {
        solution: [`${angle} 度的角是${kind}。`],
        mistake: '沒有先和直角的 90 度、平角的 180 度比較。'
      }));
    }),

    q('d-angle-a1', '計算兩次旋轉後還要轉多少才能轉完一圈', rng => {
      const {a, b} = until(
        () => ({a: rng.int(1, 35) * 5, b: rng.int(1, 35) * 5}),
        v => v.a + v.b < 360
      );
      const who = rng.pick(KIDS);
      const object = rng.pick(['轉盤', '玩具方向盤', '旋轉模型']);
      const direction = rng.pick(['順時針', '逆時針']);
      return only(wordItem(`${who}把${object}${direction}轉了 ${a} 度，接著再${direction}轉 ${b} 度。還要繼續${direction}轉幾度才轉完一圈？`, 360 - a - b, '度', {
        rubric: twoSteps,
        solution: [`先算已轉的角度：${a} ＋ ${b} ＝ ${a + b}。`, `一圈是 360 度，360 － ${a + b} ＝ ${360 - a - b}。`],
        mistake: '只用 360 度減去其中一次轉動的角度。'
      }));
    }),

    q('d-angle-a2', '計算轉完一圈還需要的角度', rng => {
      const a = rng.int(1, 71) * 5;
      const who = rng.pick(KIDS);
      const direction = rng.pick(['順時針', '逆時針']);
      return only(wordItem(`${who}把轉盤${direction}轉了 ${a} 度，再繼續朝同一方向轉。這個轉盤轉完一整圈還要轉幾度？`, 360 - a, '度', {
        solution: ['轉一整圈是 360 度。', `360 － ${a} ＝ ${360 - a}。`],
        mistake: '用 180 度減去已轉的角度。'
      }));
    }),

    q('d-angle-a3', '計算門再打開的角度', rng => {
      const {a, b} = until(
        () => ({a: rng.int(1, 16) * 5, b: rng.int(2, 35) * 5}),
        v => v.b > v.a
      );
      const who = rng.pick(KIDS);
      const place = rng.pick(['教室', '書房', '倉庫', '活動室']);
      return only(wordItem(`${place}的門原本關著。${who}把門打開了 ${a} 度，再朝同一方向打開，這時門從關著的位置算起共打開了 ${b} 度。後來又打開了幾度？`, b - a, '度', {
        solution: [`用打開的總角度減去原先打開的角度。`, `${b} － ${a} ＝ ${b - a}。`],
        mistake: '把原先打開的角度和總角度相加。'
      }));
    }),

    q('d-angle-d1', '從表格合併兩次旋轉角並比較', rng => {
      const names = ['轉盤甲', '轉盤乙', '轉盤丙', '轉盤丁'];
      const values = until(
        () => names.map(() => [rng.int(1, 18) * 5, rng.int(1, 18) * 5]),
        v => v[0][0] + v[0][1] !== v[1][0] + v[1][1]
      );
      const totals = values.map(v => v[0] + v[1]);
      const greater = totals[0] > totals[1] ? '甲' : '乙';
      const difference = Math.abs(totals[0] - totals[1]);
      const rows = names.map((name, i) => [name, `${values[i][0]} 度`, `${values[i][1]} 度`]);
      const options = rng.shuffle([
        `甲，多 ${difference} 度`,
        `乙，多 ${difference} 度`,
        `甲，多 ${totals[0] + totals[1]} 度`,
        `乙，多 ${totals[0] + totals[1]} 度`
      ]);
      return pictured(table(['轉盤', '第一次', '第二次'], rows),
        choiceItem('表中記錄各轉盤順時針轉動的角度。轉盤甲和轉盤乙各轉兩次，哪個轉得較多？多幾度？圈起來。', options, [options.indexOf(`${greater}，多 ${difference} 度`)], {
          solution: [
            `甲共轉 ${values[0][0]} ＋ ${values[0][1]} ＝ ${totals[0]} 度。`,
            `乙共轉 ${values[1][0]} ＋ ${values[1][1]} ＝ ${totals[1]} 度。`,
            `相差 ${Math.max(totals[0], totals[1])} － ${Math.min(totals[0], totals[1])} ＝ ${difference} 度，所以${greater}轉得較多。`
          ],
          mistake: '只比較其中一次轉動的角度。', work: 'small'
        }));
    }),

    q('d-angle-d2', '判讀數線上兩個角度並求差', rng => {
      const step = rng.pick([5, 10, 20, 30]);
      const start = rng.int(0, Math.floor((360 - 6 * step) / step)) * step;
      const positions = rng.sample(range(2, 5), 2);
      const a = start + positions[0] * step;
      const b = start + positions[1] * step;
      return pictured({
        type: 'numberline', ticks: 6,
        labels: [
          {at: 0, text: `${start}`},
          {at: 1, text: `${start + step}`},
          {at: 6, text: `${start + 6 * step}`}
        ],
        marks: [{at: positions[0], text: '甲'}, {at: positions[1], text: '乙'}]
      }, numbersItem('數線上的數表示角度，單位是度。依序寫出甲、乙各表示幾度，以及兩個角度相差幾度。', [
        {label: '甲', unit: '度', value: a},
        {label: '乙', unit: '度', value: b},
        {label: '相差', unit: '度', value: Math.abs(a - b)}
      ], {
        solution: [`相鄰兩格相差 ${step} 度，甲是 ${a} 度，乙是 ${b} 度。`, `${Math.max(a, b)} － ${Math.min(a, b)} ＝ ${Math.abs(a - b)}。`],
        mistake: '把每一格都當成 1 度，或沒有用較大的角度減較小的角度。',
        work: 'small'
      }));
    }),

    q('d-angle-d3', '根據方向表判讀旋轉後的方向', rng => {
      const directions = ['北', '東', '南', '西'];
      const start = rng.int(0, 3);
      const quarters = rng.int(1, 3);
      const clockwise = rng.pick([true, false]);
      const end = (start + (clockwise ? quarters : 4 - quarters)) % 4;
      const options = rng.shuffle(directions);
      return pictured(table(['方向', '順時針的下一個方向'], directions.map((d, i) => [d, directions[(i + 1) % 4]])),
        choiceItem(`指針原來指向${directions[start]}，${clockwise ? '順時針' : '逆時針'}轉 ${quarters * 90} 度後，指向哪個方向？圈起來。`, options, [options.indexOf(directions[end])], {
          solution: ['每轉 90 度會換到相鄰的方向。', `依表中方向${clockwise ? '順著' : '反著'}數 ${quarters} 次，指向${directions[end]}。`],
          mistake: '把順時針和逆時針的方向看反。',
          work: 'small'
        }));
    }),

    q('d-angle-r1', '檢查轉動方向造成的常見錯誤', rng => {
      const a = rng.int(4, 30) * 5;
      const b = rng.int(1, Math.floor(a / 5) - 1) * 5;
      const right = rng.pick([true, false]);
      const who = rng.pick(KIDS);
      return only(claim(who,
        `轉盤先順時針轉 ${a} 度，再逆時針轉 ${b} 度，最後的位置和從原來位置順時針轉 ${right ? a - b : a + b} 度相同。`,
        right,
        [`兩次方向相反，第二次會轉回 ${b} 度。`, `從原來的位置看，相當於順時針轉 ${a} － ${b} ＝ ${a - b} 度，所以說得${right ? '對' : '不對'}。`],
        '把方向相反的兩次轉動角度直接相加。'
      ));
    }),

    q('d-angle-r2', '由剩下的旋轉角倒推第一次的角度', rng => {
      const {a, b, remaining} = until(() => {
        const a = rng.int(1, 35) * 5;
        const b = rng.int(1, 30) * 5;
        return {a, b, remaining: 360 - a - b};
      }, v => v.remaining > 0 && v.a !== v.b && v.a !== v.remaining);
      const direction = rng.pick(['順時針', '逆時針']);
      return only(numberItem(`轉盤先${direction}轉了一些角度，再${direction}轉 ${b} 度。接著還要${direction}轉 ${remaining} 度才轉完一圈。第一次轉了幾度？`, a, '度', {
        solution: [`轉完前兩次共轉了 360 － ${remaining} ＝ ${a + b} 度。`, `第一次轉了 ${a + b} － ${b} ＝ ${a} 度。`],
        mistake: '只從 360 度減去最後剩下的角度，忘了再減第二次的角度。',
        work: 'small'
      }));
    }),

    q('d-angle-r3', '同時根據兩個條件選角度', rng => {
      const low = rng.int(2, 24) * 5;
      const gap = rng.int(3, 8) * 5;
      const high = low + gap * 2;
      const answer = low + gap;
      const options = rng.shuffle([`${low} 度`, `${answer} 度`, `${high} 度`, `${high + gap} 度`]);
      return only(choiceItem(`哪個角度比 ${low} 度大、比 ${high} 度小？圈起來。`, options, [options.indexOf(`${answer} 度`)], {
        solution: [`要同時比 ${low} 大、比 ${high} 小。`, `${answer} 在兩數之間。`],
        mistake: '只檢查大於較小的數，沒有檢查是否小於較大的數。', work: 'small'
      }));
    })
  ];
  return TEMPLATES;
})();

// d-tri
const dTri = (() => {
  const TEMPLATES = [
    q('d-tri-b1', '從正三角形三邊合起來的長度求邊長', rng => {
      const n = rng.int(3, 40), p = n * 3;
      return only(numberItem(`一個正三角形的三條邊合起來長 ${p} 公分，每邊長幾公分？`, n, '公分', {
        solution: ['正三角形的三邊一樣長。', `${p} ÷ 3 ＝ ${n}。`],
        mistake: '除以 2，忘記三角形有三邊。',
        work: 'small'
      }));
    }),
    q('d-tri-b2', '依角辨認三角形', rng => {
      const kind = rng.int(0, 2);
      const angle = kind === 1 ? 90 : kind === 2 ? rng.int(91, 150) : rng.int(35, 80);
      const prompt = kind === 0
        ? `一個三角形的三個角都是銳角，其中一個角是 ${angle} 度。這是哪一種三角形？`
        : `一個三角形有一個角是 ${angle} 度。這是哪一種三角形？`;
      return only(choiceItem(prompt, ['銳角三角形', '直角三角形', '鈍角三角形'], [kind], {
        solution: [kind === 0 ? '三個角都是銳角，所以是銳角三角形。' : kind === 1 ? '有一個直角，所以是直角三角形。' : `${angle} 度是鈍角，有一個鈍角的是鈍角三角形。`],
        mistake: '以為有一個銳角就是銳角三角形。'
      }));
    }),
    q('d-tri-b3', '認識全等圖形的對應邊', rng => {
      const b = rng.int(4, 40);
      return only(numberItem(`三角形 ABC 和三角形 DEF 全等，A 對應 D、B 對應 E、C 對應 F。BC 長 ${b} 公分，EF 長幾公分？`, b, '公分', {
        solution: ['B 對應 E，C 對應 F，所以 BC 對應 EF。', `對應邊一樣長，EF 長 ${b} 公分。`],
        mistake: '沒有找出對應的兩個頂點。'
      }));
    }),
    q('d-tri-b4', '認識全等圖形的對應角', rng => {
      const angle = rng.int(35, 85);
      return only(numberItem(`三角形 ABC 和三角形 DEF 全等，A 對應 D、B 對應 E、C 對應 F。角 B 是 ${angle} 度，角 E 是幾度？`, angle, '度', {
        solution: ['B 對應 E，角 B 和角 E 是對應角。', `對應角一樣大，角 E 是 ${angle} 度。`],
        mistake: '以為全等圖形只有對應邊一樣長。'
      }));
    }),
    q('d-tri-a1', '運用正三角形的邊長算緞帶長度', rng => {
      const n = rng.int(5, 40), object = rng.pick(['紙旗', '卡片', '吊飾', '裝飾牌']);
      return only(wordItem(`${rng.pick(KIDS)}要沿著正三角形${object}的三邊貼緞帶，每邊長 ${n} 公分。接縫不重疊，至少需要幾公分緞帶？`, n * 3, '公分', {
        solution: [`三邊都長 ${n} 公分。`, `${n} × 3 ＝ ${n * 3}。`],
        mistake: '只算兩邊，漏掉第三邊。'
      }));
    }),
    q('d-tri-a2', '運用等腰三角形的邊長算材料', rng => {
      const {a, b} = until(
        () => ({a: rng.int(15, 40), b: rng.int(15, 50)}),
        v => v.a !== v.b && v.b < v.a * 2 && v.b >= v.a
      );
      const object = rng.pick(['風箏架', '展示架', '模型支架']);
      return only(wordItem(`${rng.pick(KIDS)}用三根木條做一個等腰三角形${object}。其中兩根各長 ${a} 公分，另一根長 ${b} 公分。三根木條合起來長幾公分？`, a * 2 + b, '公分', {
        rubric: twoSteps,
        solution: [`兩根一樣長的木條合起來：${a} × 2 ＝ ${a * 2} 公分。`, `再加另一根：${a * 2} ＋ ${b} ＝ ${a * 2 + b} 公分。`],
        mistake: '只把兩種長度各算一次。'
      }));
    }),
    q('d-tri-d1', '從表中選出正三角形並比較邊長', rng => {
      const [a, b, c, d] = rng.sample(range(8, 25), 4);
      const rows = rng.shuffle([
        ['甲', `${a}、${a}、${a}`],
        ['乙', `${b}、${b}、${b}`],
        ['丙', `${c}、${c}、${c + 1}`],
        ['丁', `${d}、${d + 1}、${d + 2}`]
      ]);
      const hi = Math.max(a, b), lo = Math.min(a, b);
      return pictured(table(['三角形', '三邊長（公分）'], rows), numberItem('表中有兩個正三角形。這兩個正三角形的邊長相差幾公分？', hi - lo, '公分', {
        equation: true,
        solution: [`甲、乙的三邊各自一樣長，是正三角形；邊長分別是 ${a} 和 ${b} 公分。`, `${hi} － ${lo} ＝ ${hi - lo}。`],
        mistake: '把只有兩邊一樣長的三角形也當成正三角形。',
        work: 'small'
      }));
    }),
    q('d-tri-d2', '從表中找出全等三角形的對應邊', rng => {
      const [a, b, c] = until(
        () => rng.sample(range(10, 35), 3),
        v => v[0] + v[1] > v[2] && v[1] + v[2] > v[0] && v[2] + v[0] > v[1]
      );
      const rows = rng.shuffle([['AB', `${a}`], ['BC', `${b}`], ['CA', `${c}`]]);
      return pictured(table(['邊', '長度（公分）'], rows), numberItem('三角形 ABC 和三角形 DEF 全等，A 對應 D、B 對應 E、C 對應 F。看表找出 FD 長幾公分。', c, '公分', {
        solution: ['F 對應 C，D 對應 A，所以 FD 對應 CA。', `表中 CA 長 ${c} 公分，FD 也長 ${c} 公分。`],
        mistake: '把 FD 對應到表中的 AB。'
      }));
    }),
    q('d-tri-r1', '檢查對全等圖形的誤解', rng => {
      const n = rng.int(4, 40), right = rng.pick([true, false]);
      const text = right
        ? `兩個全等三角形的對應邊一樣長。如果一條邊長 ${n} 公分，對應邊也長 ${n} 公分。`
        : `兩個三角形各有一條邊長 ${n} 公分，就一定全等。`;
      return only(claim(rng.pick(KIDS), text, right, right
        ? ['全等圖形的形狀和大小都相同，對應邊一樣長。']
        : ['只有一條邊一樣長，其他邊和角不一定相同，所以不一定全等。'],
      right ? '以為全等圖形的對應邊可以不一樣長。' : '以為只有一條邊一樣長，兩個三角形就一定全等。'));
    }),
    q('d-tri-r2', '用全等的性質檢查三邊合起來的算法', rng => {
      const [a, b, c] = until(
        () => rng.sample(range(5, 30), 3),
        v => v[0] + v[1] > v[2] && v[1] + v[2] > v[0] && v[2] + v[0] > v[1]
      );
      const [first, second] = rng.sample(KIDS, 2);
      const options = rng.shuffle([first, second]);
      return only(choiceItem(`兩個三角形全等。其中一個的三邊長分別是 ${a}、${b}、${c} 公分。\n${first}用 ${a}＋${b}＋${c} 算另一個三角形三條邊合起來的長度；${second}用 ${a}＋${b} 算。誰的做法正確？圈起來，再說明理由。`, options, [options.indexOf(first)], {
        explain: true,
        solution: ['全等三角形的對應邊一樣長。', `三條邊都要加起來：${a}＋${b}＋${c}＝${a + b + c} 公分。`],
        mistake: '漏掉一條邊沒有加。',
        work: 'small'
      }));
    }),
    q('d-tri-r3', '同時依邊和角的條件判斷', rng => {
      const n = rng.int(5, 30), obtuse = rng.pick([true, false]);
      const options = [
        '等腰三角形、直角三角形',
        '正三角形、鈍角三角形',
        '等腰三角形、鈍角三角形',
        '正三角形、銳角三角形'
      ];
      return only(choiceItem(`${rng.pick(KIDS)}畫了一個三角形，有兩邊各長 ${n} 公分，還有一個${obtuse ? '鈍角' : '直角'}。它同時符合哪兩個名稱？`, options, [obtuse ? 2 : 0], {
        explain: true,
        solution: ['兩邊一樣長，所以是等腰三角形。', `有一個${obtuse ? '鈍角' : '直角'}，所以也是${obtuse ? '鈍角' : '直角'}三角形。`],
        mistake: '以為一個三角形只能有一種名稱。',
        work: 'small'
      }));
    }),
    revised(2, 'd-tri-r4', '判斷移動或翻面後的全等關係', rng => {
      const action = rng.pick(['移到旁邊', '轉個方向', '翻到背面']);
      const [first, second] = rng.sample(KIDS, 2);
      const options = rng.shuffle([first, second]);
      return only(choiceItem(`先沿著三角形紙片在紙上描出一個三角形，再把紙片${action}。比一比紙片和描出的三角形。\n${first}說：「兩個三角形全等。」${second}說：「方向或位置變了，就不全等。」誰說得對？圈起來，再說明理由。`, options, [options.indexOf(first)], {
        explain: true,
        solution: [`${action}不會改變紙片的形狀和大小。`, `${action === '翻到背面' ? '再翻回來' : '把紙片'}放在描出的三角形上，可以完全重疊，所以兩個三角形全等。`],
        mistake: '以為方向或位置不同，就不是全等圖形。',
        work: 'small'
      }));
    }),
    q('d-tri-d3', '看圖辨認三角形的種類', rng => {
      // Angles at the left and right ends of the base; the third angle makes 180.
      const make = {
        '銳角三角形': () => until(() => [rng.int(50, 75), rng.int(50, 75)], ([l, r]) => 180 - l - r >= 45 && 180 - l - r <= 75),
        '直角三角形': () => [90, rng.int(35, 55)],
        '鈍角三角形': () => [rng.int(115, 130), rng.int(20, 30)],
      };
      const shape = ([l, r]) => {
        const tan = d => Math.tan(d * Math.PI / 180), base = 24, x = l === 90 ? 0 : base * tan(r) / (tan(l) + tan(r)), y = l === 90 ? base * tan(r) : x * tan(l);
        return [[0, 0], [base, 0], [x, y]].map(p => p.map(v => Math.round(v * 100) / 100));
      };
      const names = rng.shuffle(Object.keys(make)), labels = ['甲', '乙', '丙'], want = rng.int(0, 2);
      const items = names.map((name, i) => { const angles = make[name](), points = shape(angles), left = Math.min(...points.map(p => p[0]));
        return {label: labels[i], points: points.map(([x, y]) => [Math.round((x - left) * 100) / 100, y]), ...(name === '直角三角形' ? {right: [0]} : {})}; });
      return pictured({type: 'polygons', items}, choiceItem(`圖中哪一個是${names[want]}？圈起來。`, labels, [want], {
        solution: [`${labels[want]}的最大角是${{'銳角三角形': '銳角', '直角三角形': '直角', '鈍角三角形': '鈍角'}[names[want]]}，所以是${names[want]}。`], mistake: '只看到一個銳角，就認為是銳角三角形。'}));
    }),
    q('d-tri-d4', '看圖上的記號求等腰三角形的邊長', rng => {
      const side = rng.int(9, 40), base = until(() => rng.int(6, 50), v => v !== side && v < side * 2 - 2), total = side * 2 + base;
      const height = 18, half = 11, askBase = rng.pick([true, false]);
      return pictured({type: 'polygons', items: [{label: '甲', points: [[0, 0], [half * 2, 0], [half, height]], sides: [askBase ? {at: 1, text: `${side} 公分`} : {at: 0, text: `${base} 公分`}], ticks: [[1, 1], [2, 1]]}]},
        numberItem(`圖中有相同記號的兩邊一樣長。三角形甲的三條邊合起來長 ${total} 公分，${askBase ? '沒有記號的那一邊' : '有記號的一邊'}長幾公分？（圖不是實際大小）`, askBase ? base : side, '公分', {
          equation: true, work: 'large', rubric: twoSteps,
          solution: askBase ? [`兩條一樣長的邊：${side} × 2 ＝ ${side * 2}`, `${total} － ${side * 2} ＝ ${base}`] : [`兩條一樣長的邊合起來：${total} － ${base} ＝ ${side * 2}`, `${side * 2} ÷ 2 ＝ ${side}`],
          mistake: askBase ? '只減掉一條一樣長的邊。' : '減掉底邊後，忘了再平分成兩邊。'}));
    })
  ];
  return TEMPLATES;
})();

// d-quad
const dQuad = (() => {
  const quadChoice = (prompt, entries, extra) =>
    choiceItem(
      prompt,
      entries.map(entry => entry[0]),
      entries.flatMap((entry, i) => entry[1] ? [i] : []),
      extra
    );

  const quadShapes = rng => {
    const labels = rng.sample(['甲', '乙', '丙', '丁', '戊', '己'], 3);
    const width = rng.int(24, 34);
    const height = rng.int(14, 20);
    const square = rng.int(18, 25);
    const shift = rng.int(5, 9);
    const shapes = rng.shuffle([
      {
        kind: '長方形',
        points: [[0, 0], [width, 0], [width, height], [0, height]],
        right: [0, 1, 2, 3]
      },
      {
        kind: '正方形',
        points: [[0, 0], [square, 0], [square, square], [0, square]],
        right: [0, 1, 2, 3],
        ticks: [[0, 1], [1, 1], [2, 1], [3, 1]]
      },
      {
        kind: '梯形',
        points: [[shift, 0], [width - shift, 0], [width, height], [0, height]]
      }
    ]);
    return {
      labels,
      shapes,
      figure: {
        type: 'polygons',
        items: shapes.map((shape, i) => ({
          label: labels[i],
          points: shape.points,
          ...(shape.right ? {right: shape.right} : {}),
          ...(shape.ticks ? {ticks: shape.ticks} : {})
        }))
      }
    };
  };

  const TEMPLATES = [
    q('d-quad-b1', '從直線圖辨認平行與垂直', rng => {
      const names = rng.sample(['甲', '乙', '丙', '丁', '戊', '己'], 3);
      const horizontal = rng.int(10, 15);
      const lower = rng.int(25, 30);
      const x = rng.int(24, 36);
      const parallel = rng.pick([true, false]);
      const entries = rng.shuffle([
        [`${names[0]}和${parallel ? names[1] : names[2]}`, true],
        [`${names[0]}和${parallel ? names[2] : names[1]}`, false],
        [`${names[1]}和${names[2]}`, false]
      ]);
      const figure = {
        type: 'lines',
        items: [{
          label: '',
          width: 60,
          height: 40,
          lines: [
            {from: [4, horizontal], to: [56, horizontal], name: names[0]},
            parallel ? {from: [4, lower], to: [56, lower], name: names[1]} : {from: [4, lower - 7], to: [56, lower + 6], name: names[1]},
            {from: [x, 3], to: [x, 37], name: names[2]}
          ]
        }]
      };
      return pictured(figure, quadChoice(
        `圖中哪一組直線互相${parallel ? '平行' : '垂直'}？圈起來。`,
        entries,
        {
          solution: [
            parallel
              ? `${names[0]}和${names[1]}延長後不會相交，所以互相平行。`
              : `${names[0]}和${names[2]}相交成直角，所以互相垂直。`
          ],
          mistake: parallel
            ? '把互相垂直的直線當成平行。'
            : '沒有確認兩條直線相交成直角。'
        }
      ));
    }),

    q('d-quad-b2', '依邊與角的特徵辨認四邊形', rng => {
      const {labels, shapes, figure} = quadShapes(rng);
      const target = rng.pick(['長方形', '正方形', '梯形']);
      const index = shapes.findIndex(shape => shape.kind === target);
      return pictured(figure, choiceItem(
        `圖中哪個圖形是${target}？圈起來。相同記號表示邊一樣長。`,
        labels,
        [index],
        {
          solution: [
            target === '正方形'
              ? `${labels[index]}四邊一樣長，四個角都是直角。`
              : target === '長方形'
                ? `${labels[index]}四個角都是直角，長邊和短邊不一樣長。`
                : `${labels[index]}只有一組對邊平行。`
          ],
          mistake: target === '梯形'
            ? '看到一組對邊平行，就沒有檢查另一組對邊。'
            : '只看角，沒有比較邊長。'
        }
      ));
    }),

    q('d-quad-b3', '認識四邊形的對邊', rng => {
      const names = rng.sample(['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛'], 4);
      const [a, b, c, d] = names;
      const entries = rng.shuffle([
        [`${c}${d}`, true],
        [`${b}${c}`, false],
        [`${d}${a}`, false]
      ]);
      return only(quadChoice(
        `四邊形的頂點依序是${a}、${b}、${c}、${d}。邊${a}${b}的對邊是哪一邊？`,
        entries,
        {
          solution: [`邊${a}${b}和邊${c}${d}沒有共用頂點，是對邊。`],
          mistake: '把共用一個頂點的相鄰邊當成對邊。',
          accepts: `邊${c}${d}和邊${d}${c}表示同一條邊。`,
          work: 'small'
        }
      ));
    }),

    q('d-quad-b4', '辨認平行四邊形的性質', rng => {
      const who = rng.pick(KIDS);
      const [a, b] = rng.sample(['甲', '乙', '丙', '丁', '戊', '己'], 2);
      const entries = rng.shuffle([
        ['兩組對邊分別互相平行', true],
        ['只有一組對邊互相平行', false],
        ['四個角一定都是直角', false]
      ]);
      return only(quadChoice(
        `${who}把一個平行四邊形命名為圖形${a}。圖形${b}是另一個圖形。關於圖形${a}，哪句話一定正確？`,
        entries,
        {
          solution: ['平行四邊形的兩組對邊分別互相平行。'],
          mistake: '以為平行四邊形的四個角一定都是直角。'
        }
      ));
    }),

    q('d-quad-b5', '畫出垂線或平行線', rng => {
      const mode = rng.pick(['垂直', '平行']);
      const names = rng.sample(['甲', '乙', '丙', '丁', '戊', '己'], 2);
      const length = rng.int(25, 45);
      const y = rng.int(10, 20);
      const figure = {
        type: 'lines',
        items: [{
          label: '',
          width: 60,
          height: 35,
          lines: [{from: [5, y], to: [5 + length, y], name: names[0]}]
        }]
      };
      return pictured(figure, drawItem(
        `用直尺和三角板，畫一條和直線${names[0]}互相${mode}的直線，標上${names[1]}。`,
        mode === '垂直'
          ? `畫一條和直線${names[0]}相交成直角的直線，標上${names[1]}。`
          : `畫一條和直線${names[0]}不重合、延長後也不相交的直線，標上${names[1]}。`,
        {
          rubric: whole(mode === '垂直'
            ? '畫出的直線與原直線相交成直角，並標上指定名稱。'
            : '畫出的直線與原直線不重合且互相平行，並標上指定名稱。'),
          solution: [mode === '垂直'
            ? '用三角板的一條直角邊對齊原直線，沿另一條直角邊畫線。'
            : '用三角板的一邊對齊原直線，沿直尺平移三角板，再沿同一邊畫線。'],
          mistake: mode === '垂直'
            ? '沿三角板的斜邊畫線，沒有畫出直角。'
            : '移動三角板時轉動了方向，畫出的線不平行。',
          accepts: '符合指定關係的位置和長度都可以。',
          work: 'large'
        }
      ));
    }),

    q('d-quad-a1', '運用長方形對邊一樣長的性質解決問題', rng => {
      const who = rng.pick(KIDS);
      const [thing, material] = rng.pick([
        ['布告欄', '紙帶'],
        ['展示板', '紙帶'],
        ['長方形海報', '裝飾帶'],
        ['長方形桌墊', '布條']
      ]);
      const [long, short] = until(
        () => [rng.int(45, 80), rng.int(25, 60)],
        ([a, b]) => a > b && 2 * (a + b) <= 300
      );
      const perimeter = 2 * (long + short);
      const have = rng.int(5, Math.floor((perimeter - 10) / 5)) * 5;
      const need = perimeter - have;
      return only(wordItem(
        `${who}要在${thing}的四周貼${material}。${thing}長 ${long} 公分、寬 ${short} 公分，現有 ${have} 公分的${material}。不考慮重疊，還缺幾公分？`,
        need,
        '公分',
        {
          solution: [
            `對邊一樣長，四周共 ${long} ＋ ${short} ＋ ${long} ＋ ${short} ＝ ${perimeter} 公分。`,
            `${perimeter} － ${have} ＝ ${need}，還缺 ${need} 公分。`
          ],
          mistake: '只把一條長邊和一條短邊相加，忘記另外兩邊。',
          rubric: twoSteps
        }
      ));
    }),

    q('d-quad-a2', '運用正方形的邊長求所需材料', rng => {
      const who = rng.pick(KIDS);
      const [thing, unit] = rng.pick([
        ['作品', '張'],
        ['卡片', '張'],
        ['布片', '片'],
        ['圖畫', '張'],
        ['色紙', '張'],
        ['小桌墊', '張']
      ]);
      const side = rng.int(5, 30);
      return only(wordItem(
        `${who}要在一${unit}正方形${thing}的四邊各貼一條紙帶，每條紙帶剛好和一邊一樣長。每邊長 ${side} 公分，紙帶一共要幾公分？不考慮重疊。`,
        side * 4,
        '公分',
        {
          solution: ['正方形四邊一樣長。', `${side} × 4 ＝ ${side * 4}，一共要 ${side * 4} 公分。`],
          mistake: '只算了兩條邊的長度。',
          rubric: steps
        }
      ));
    }),

    q('d-quad-d1', '從表中判斷圖形並合併、比較數量', rng => {
      const labels = rng.sample(['甲', '乙', '丙', '丁', '戊', '己'], 4);
      const counts = until(
        () => [rng.int(8, 20), rng.int(8, 20), rng.int(2, 12), rng.int(2, 12)],
        values => values[0] + values[1] > values[2] + values[3]
      );
      const records = rng.shuffle([
        {equal: '是', right: '是', count: counts[0]},
        {equal: '否', right: '是', count: counts[1]},
        {equal: '是', right: '否', count: counts[2]},
        {equal: '否', right: '否', count: counts[3]}
      ]);
      const selected = records.filter(r => r.right === '是');
      const others = records.filter(r => r.right === '否');
      const first = sum(selected.map(r => r.count));
      const second = sum(others.map(r => r.count));
      return pictured(
        table(
          ['圖形', '四邊一樣長', '四個角都是直角', '張數'],
          records.map((r, i) => [labels[i], r.equal, r.right, `${r.count} 張`])
        ),
        numberItem(
          '表中各種四邊形紙卡的張數如上。正方形和四角都是直角、四邊不全一樣長的圖形，合起來比其餘圖形多幾張？',
          first - second,
          '張',
          {
            equation: true,
            solution: [
              `四角都是直角的兩種圖形合起來有 ${selected[0].count} ＋ ${selected[1].count} ＝ ${first} 張。`,
              `其餘圖形有 ${others[0].count} ＋ ${others[1].count} ＝ ${second} 張。`,
              `${first} － ${second} ＝ ${first - second} 張。`
            ],
            mistake: '只比較其中兩種圖形，沒有先合併各組的張數。',
            work: 'large'
          }
        )
      );
    }),

    q('d-quad-d2', '從表中判斷兩組對邊的關係', rng => {
      const labels = rng.sample(['甲', '乙', '丙', '丁', '戊', '己'], 4);
      const targetRow = rng.pick([['是', '否'], ['否', '是']]);
      const records = rng.shuffle([
        targetRow,
        ['是', '是'],
        ['否', '否'],
        ['是', '是']
      ]);
      const target = records.indexOf(targetRow);
      return pictured(
        table(
          ['圖形', '第一組對邊平行', '第二組對邊平行'],
          records.map((r, i) => [labels[i], ...r])
        ),
        choiceItem(
          '每個四邊形都有兩組對邊，表中分別記為第一組和第二組。哪個圖形只有一組對邊平行？',
          labels,
          [target],
          {
            solution: [`${labels[target]}的兩組對邊中，只有一組互相平行。`],
            mistake: '看到有一組對邊平行，就沒有再檢查另一組。'
          }
        )
      );
    }),

    q('d-quad-r1', '檢查對菱形的常見誤解', rng => {
      const who = rng.pick(KIDS);
      const side = rng.int(4, 40);
      const right = rng.pick([true, false]);
      const text = right
        ? `邊長 ${side} 公分的菱形，兩組對邊分別互相平行。`
        : `邊長 ${side} 公分的菱形，四個角一定都是直角。`;
      return only(claim(
        who,
        text,
        right,
        right
          ? ['菱形的兩組對邊分別互相平行。邊斜斜的，也可以互相平行。']
          : ['菱形的四邊一樣長，但四個角不一定都是直角。', '例如有些菱形的角不是直角。'],
        right
          ? '以為邊斜斜的，對邊就不平行。'
          : '以為四邊一樣長就一定有四個直角。',
        '可以用文字或畫圖說明；錯誤說法可以畫一個反例。'
      ));
    }),

    q('d-quad-r2', '同時運用邊與角的條件辨認圖形', rng => {
      const labels = rng.sample(['甲', '乙', '丙', '丁', '戊', '己'], 3);
      const side = rng.int(4, 20);
      const longer = until(() => rng.int(6, 30), n => n > side);
      const records = rng.shuffle([
        {edges: `四邊都是 ${side} 公分`, angles: '四個角都是直角', good: true},
        {edges: `四邊都是 ${side} 公分`, angles: '沒有直角', good: false},
        {edges: `兩邊各 ${side} 公分，另外兩邊各 ${longer} 公分`, angles: '四個角都是直角', good: false}
      ]);
      const target = records.findIndex(r => r.good);
      return pictured(
        table(['圖形', '邊長', '角'], records.map((r, i) => [labels[i], r.edges, r.angles])),
        choiceItem(
          '表中哪個圖形是正方形？圈起來，再寫出理由。',
          labels,
          [target],
          {
            explain: true,
            solution: [`${labels[target]}的四邊一樣長，而且四個角都是直角，所以是正方形。`],
            mistake: '只檢查四邊一樣長，沒有檢查四個角。',
            work: 'small'
          }
        )
      );
    }),

    q('d-quad-r3', '比較用三角板畫垂線的方法', rng => {
      const who = rng.pick(KIDS);
      const labels = rng.sample(['甲', '乙', '丙', '丁', '戊', '己'], 2);
      const goodFirst = rng.pick([true, false]);
      const good = '把三角板的一條直角邊對齊原直線，沿另一條直角邊畫線';
      const bad = '把三角板的一條直角邊對齊原直線，沿斜邊畫線';
      const methods = goodFirst ? [good, bad] : [bad, good];
      const answer = goodFirst ? 0 : 1;
      return only(choiceItem(
        `${who}要畫一條和原直線互相垂直的直線。\n${labels[0]}方法：${methods[0]}。\n${labels[1]}方法：${methods[1]}。\n哪個方法符合要求？圈起來，再寫出理由。`,
        labels,
        [answer],
        {
          explain: true,
          solution: [
            '三角板的兩條直角邊相交成直角。',
            `所以${labels[answer]}方法畫出的直線和原直線互相垂直。`
          ],
          mistake: '以為沿三角板的任何一邊畫線，都會和原直線垂直。',
          work: 'small'
        }
      ));
    })
  ];
  return TEMPLATES;
})();

// d-area
const dArea = (() => {
  const TEMPLATES = [
    q('d-area-b1', '計算長方形的周長', rng => {
      const a = rng.int(8, 35), b = rng.int(2, 7);
      return only(numberItem(`一個長方形長 ${a} 公分、寬 ${b} 公分，周長是幾公分？`, 2 * (a + b), '公分', {
        solution: ['周長是四邊的長度合起來。', `（${a} ＋ ${b}）× 2 ＝ ${2 * (a + b)}`],
        mistake: '只把長和寬各算一次。',
        work: 'small'
      }));
    }),
    q('d-area-b2', '計算正方形的面積', rng => {
      const a = rng.int(4, 60);
      return only(numberItem(`一個正方形的邊長是 ${a} 公分，面積是幾平方公分？`, a * a, '平方公分', {
        solution: ['正方形的面積是邊長乘以邊長。', `${a} × ${a} ＝ ${a * a}`],
        mistake: '把邊長乘以 4，算成周長。',
        work: 'small'
      }));
    }),
    q('d-area-b3', '換算平方公尺和平方公分', rng => {
      const a = rng.int(2, 90);
      return only(numberItem(`${a} 平方公尺是幾平方公分？`, a * 10000, '平方公分', {
        solution: ['1 公尺是 100 公分，1 平方公尺是 10000 平方公分。', `${a} × 10000 ＝ ${a * 10000}`],
        mistake: '只乘以 100，忘了面積的長和寬都要換算。',
        work: 'small'
      }));
    }),
    q('d-area-b4', '分別計算長方形的周長和面積', rng => {
      const a = rng.int(9, 40), b = rng.int(2, 8);
      return only(numbersItem(`一個長方形長 ${a} 公分、寬 ${b} 公分。依序求出周長和面積。`, [
        {label: '周長', unit: '公分', value: 2 * (a + b)},
        {label: '面積', unit: '平方公分', value: a * b}
      ], {
        solution: [`周長：（${a} ＋ ${b}）× 2 ＝ ${2 * (a + b)} 公分。`, `面積：${a} × ${b} ＝ ${a * b} 平方公分。`],
        mistake: '把周長和面積的算法或單位弄混。',
        work: 'small'
      }));
    }),
    q('d-area-b5', '計算正方形的周長', rng => {
      const a = rng.int(4, 60);
      return only(numberItem(`一個正方形的邊長是 ${a} 公分，周長是幾公分？`, a * 4, '公分', {
        solution: ['正方形四邊一樣長。', `${a} × 4 ＝ ${a * 4}`],
        mistake: '把邊長乘以邊長，算成面積。',
        work: 'small'
      }));
    }),
    q('d-area-a1', '計算花圃圍繩長度', rng => {
      const a = rng.int(12, 40), b = rng.int(4, 10);
      const place = rng.pick(['花圃', '菜圃', '草地']);
      return only(wordItem(`${rng.pick(KIDS)}要沿著長方形${place}的四周圍一圈繩子。${place}長 ${a} 公尺、寬 ${b} 公尺。不計打結用的長度，需要幾公尺的繩子？`, 2 * (a + b), '公尺', {
        solution: ['圍一圈要算四邊的長度。', `（${a} ＋ ${b}）× 2 ＝ ${2 * (a + b)}`],
        mistake: '只算長加寬。',
        rubric: steps
      }));
    }),
    q('d-area-a2', '計算鋪滿地面的面積', rng => {
      const a = rng.int(5, 10), b = rng.int(3, 4);
      const place = rng.pick(['教室的閱讀區', '圖書館的休息區', '活動中心的舞台']);
      return only(wordItem(`${place}是長方形，長 ${a} 公尺、寬 ${b} 公尺。要鋪滿整個地面，需要鋪幾平方公尺？`, a * b, '平方公尺', {
        solution: ['鋪滿地面要算面積。', `${a} × ${b} ＝ ${a * b}`],
        mistake: '把四邊加起來，算成周長。',
        rubric: steps
      }));
    }),
    q('d-area-a3', '計算留白後的面積', rng => {
      const a = rng.int(25, 35), b = rng.int(18, 24), c = rng.int(5, 12), d = rng.int(3, 8);
      const thing = rng.pick(['海報', '卡紙', '圖畫紙']);
      return only(wordItem(`一張長方形${thing}長 ${a} 公分、寬 ${b} 公分。上面貼了一張長 ${c} 公分、寬 ${d} 公分的長方形照片，照片完全貼在${thing}內。沒有被照片蓋住的部分是幾平方公分？`, a * b - c * d, '平方公分', {
        solution: [`${thing}的面積：${a} × ${b} ＝ ${a * b} 平方公分。`, `照片面積：${c} × ${d} ＝ ${c * d} 平方公分。`, `${a * b} － ${c * d} ＝ ${a * b - c * d}`],
        mistake: '用長和寬分別相減後再相乘。',
        rubric: [
          {points: 3, desc: '算出整張的面積'},
          {points: 3, desc: '算出照片的面積'},
          {points: 2, desc: '兩個面積相減正確'},
          {points: 2, desc: '寫出正確結果'}
        ]
      }));
    }),
    q('d-area-a4', '根據固定的材料長度決定鋪設範圍', rng => {
      const w = rng.int(3, 8), length = rng.int(8, 20), extra = rng.int(1, 5);
      const place = rng.pick(['花圃', '菜圃', '草地']);
      return only(wordItem(`${rng.pick(KIDS)}用一條長 ${length + extra} 公尺的繩子，沿長方形${place}的一條長邊量出長度。繩子還多出 ${extra} 公尺。${place}寬 ${w} 公尺，面積是幾平方公尺？`, length * w, '平方公尺', {
        solution: [`長邊：${length + extra} － ${extra} ＝ ${length} 公尺。`, `面積：${length} × ${w} ＝ ${length * w} 平方公尺。`],
        mistake: '把整條繩子的長度當成長方形的長。',
        rubric: twoSteps
      }));
    }),
    q('d-area-d1', '從表中依條件選出長方形並計算面積', rng => {
      const names = rng.sample(['花圃', '菜圃', '草地', '沙坑'], 3);
      const lengths = rng.sample(range(8, 25), 3);
      const widths = names.map(() => rng.int(3, 7));
      const k = rng.int(0, 2), a = lengths[k], b = widths[k];
      return pictured(table(['地點', '長（公尺）', '寬（公尺）'], names.map((name, i) => [name, String(lengths[i]), String(widths[i])])), numberItem(`表中三塊地都是長方形。長剛好是 ${a} 公尺的那塊地，面積是幾平方公尺？`, a * b, '平方公尺', {
        equation: true,
        solution: [`長 ${a} 公尺的是${names[k]}，寬是 ${b} 公尺。`, `${a} × ${b} ＝ ${a * b}`],
        mistake: '選錯地點，或把長和寬相加。',
        work: 'large'
      }));
    }),
    q('d-area-d2', '從表中比較兩塊長方形的面積', rng => {
      const names = rng.sample(['休息區', '遊戲區', '展覽區'], 3);
      const dims = until(
        () => names.map(() => [rng.int(11, 20), rng.int(3, 10)]),
        v => v[0][0] * v[0][1] !== v[1][0] * v[1][1]
      );
      const areas = dims.map(([a, b]) => a * b);
      return pictured(table(['區域', '長（公尺）', '寬（公尺）'], names.map((name, i) => [name, String(dims[i][0]), String(dims[i][1])])), numberItem(`活動中心的${names[0]}和${names[1]}都是長方形，面積相差幾平方公尺？`, Math.abs(areas[0] - areas[1]), '平方公尺', {
        equation: true,
        solution: [`${names[0]}：${dims[0][0]} × ${dims[0][1]} ＝ ${areas[0]} 平方公尺。`, `${names[1]}：${dims[1][0]} × ${dims[1][1]} ＝ ${areas[1]} 平方公尺。`, `兩者相差 ${Math.abs(areas[0] - areas[1])} 平方公尺。`],
        mistake: '只比較長度，沒有先求出兩個面積。',
        work: 'large'
      }));
    }),
    q('d-area-r1', '檢查面積和周長的常見錯誤', rng => {
      const a = rng.int(8, 30), b = rng.int(3, 7), right = rng.pick([true, false]);
      const text = right
        ? `長 ${a} 公分、寬 ${b} 公分的長方形，面積要用 ${a} × ${b} 來算。`
        : `長 ${a} 公分、寬 ${b} 公分的長方形，面積要用（${a} ＋ ${b}）× 2 來算。`;
      return only(claim(rng.pick(KIDS), text, right, [
        `長方形的面積是長乘以寬：${a} × ${b} ＝ ${a * b} 平方公分。`,
        right ? '所以說得對。' : '（長＋寬）× 2 算的是周長，所以說得不對。'
      ], '把周長的算法當成面積的算法。'));
    }),
    q('d-area-r2', '由周長和一邊倒推另一邊', rng => {
      const a = rng.int(12, 35), b = rng.int(3, 10), p = 2 * (a + b);
      return only(numberItem(`一個長方形的周長是 ${p} 公分，長是 ${a} 公分。寬是幾公分？`, b, '公分', {
        solution: [`長和寬合起來是周長的一半：${p} ÷ 2 ＝ ${a + b} 公分。`, `寬是 ${a + b} － ${a} ＝ ${b} 公分。`],
        mistake: '從周長直接減去一個長，忘了長和寬各有兩邊。',
        work: 'small'
      }));
    }),
    q('d-area-r3', '同時根據周長和面積選出長方形', rng => {
      const a = rng.int(6, 18), b = rng.int(2, 5);
      const options = rng.shuffle([
        {text: `長 ${a} 公分、寬 ${b} 公分`, correct: true},
        {text: `長 ${a + 1} 公分、寬 ${b} 公分`, correct: false},
        {text: `長 ${a + 1} 公分、寬 ${b - 1} 公分`, correct: false}
      ]);
      return only(choiceItem(`哪一個長方形的周長是 ${2 * (a + b)} 公分，面積是 ${a * b} 平方公分？圈起來。`, options.map(x => x.text), [options.findIndex(x => x.correct)], {
        solution: [`長和寬合起來要是 ${a + b} 公分。`, `長 ${a} 公分、寬 ${b} 公分的周長是 ${2 * (a + b)} 公分，面積是 ${a * b} 平方公分。`, '其他選項至少有一個條件不符合。'],
        mistake: '只檢查周長，沒有檢查面積。',
        work: 'small'
      }));
    }),
    q('d-area-d3', '從標示的邊長算出缺角圖形的面積', rng => {
      // A rectangle with one corner cut away. The two sides that are not labelled follow from the others.
      const w = rng.int(12, 30), h = rng.int(10, 24), cutW = rng.int(4, w - 5), cutH = rng.int(4, h - 6), scale = 36 / Math.max(w, h);
      const points = [[0, 0], [w - cutW, 0], [w - cutW, cutH], [w, cutH], [w, h], [0, h]].map(p => p.map(v => Math.round(v * scale * 100) / 100));
      const area = w * h - cutW * cutH;
      return pictured({type: 'polygons', items: [{label: '', points, sides: [{at: 1, text: `${cutH} 公分`}, {at: 2, text: `${cutW} 公分`, inside: true}, {at: 4, text: `${w} 公分`}, {at: 5, text: `${h} 公分`}], right: [0, 1, 4, 5]}]},
        numberItem('圖中相鄰的邊都互相垂直。看標示的長度，這個圖形的面積是幾平方公分？', area, '平方公分', {
          equation: true, work: 'large', rubric: twoSteps,
          solution: [`補成完整的長方形：${w} × ${h} ＝ ${w * h}`, `扣掉缺角：${cutW} × ${cutH} ＝ ${cutW * cutH}`, `${w * h} － ${cutW * cutH} ＝ ${area}`],
          mistake: '只算大長方形，忘了扣掉缺角。', accepts: '切成兩個長方形再相加也對。'}));
    }),
    q('d-area-r4', '比較缺角前後的周長和面積', rng => {
      const w = rng.int(16, 30), h = rng.int(10, w - 3), cutW = rng.int(3, w - 5), cutH = rng.int(3, h - 4), scale = 36 / Math.max(w, h);
      const points = [[0, 0], [w - cutW, 0], [w - cutW, cutH], [w, cutH], [w, h], [0, h]].map(p => p.map(v => Math.round(v * scale * 100) / 100));
      const options = rng.shuffle(['周長一樣，面積變小', '周長變小，面積變小', '周長變小，面積一樣']);
      return pictured({type: 'polygons', items: [{label: '', points, sides: [{at: 4, text: `${w} 公分`}, {at: 5, text: `${h} 公分`}]}]},
        choiceItem(`長 ${w} 公分、寬 ${h} 公分的長方形，剪掉右上角的一個小長方形，剩下如圖。和原來的長方形比，周長和面積有什麼變化？圈起來，再說明理由。`, options, [options.indexOf('周長一樣，面積變小')], {
          explain: true, work: 'small',
          solution: ['把缺角的兩條邊往外移，剛好補成原來的兩條邊，所以周長一樣。', '少了一個小長方形，所以面積變小。'],
          mistake: '以為剪掉一塊後，周長一定變短。', accepts: '實際算出周長和面積，或用圖說明都可以。'}));
    })
  ];
  return TEMPLATES;
})();

// d-volume
const dVolume = (() => {
  // Columns of unit cubes. Columns further back are at least as high, so nothing is hidden behind an empty place.
  const heap = rng => {
    const width = rng.int(2, 3), front = range(1, width).map(() => rng.int(1, 2)), back = front.map(h => rng.int(h, 3)), cells = [];
    front.forEach((h, x) => { for (let z = 0; z < h; z++) cells.push([x, 0, z]); });
    back.forEach((h, x) => { for (let z = 0; z < h; z++) cells.push([x, 1, z]); });
    return cells;
  };

  const TEMPLATES = [
    q('d-volume-b1', '用單位積木數量求體積', rng => {
      const each = rng.int(3, 12), bags = rng.int(2, 9);
      return only(numberItem(`每袋有 ${each} 個積木，每個積木的體積都是 1 立方公分。把 ${bags} 袋積木全部拼成一個作品，沒有重疊或空隙。作品的體積是幾立方公分？`, each * bags, '立方公分', {
        solution: [`一共有 ${each} × ${bags} ＝ ${each * bags} 個積木。`, `作品的體積是 ${each * bags} 立方公分。`],
        mistake: `只算一袋，答 ${each} 立方公分。`,
        work: 'small'
      }));
    }),
    q('d-volume-b2', '由體積與拿走的積木數求剩餘積木數', rng => {
      const start = rng.int(20, 100), removed = rng.int(3, 19);
      return only(numberItem(`一個積木作品的體積是 ${start} 立方公分。每個積木的體積都是 1 立方公分。拿走 ${removed} 個積木後，剩下幾個積木？`, start - removed, '個', {
        solution: [`原來用了 ${start} 個積木。`, `${start} － ${removed} ＝ ${start - removed} 個。`],
        mistake: `把 ${start} 和 ${removed} 相加。`,
        work: 'small'
      }));
    }),
    q('d-volume-b3', '認識立方公分', rng => {
      const n = rng.int(2, 80);
      const options = rng.shuffle(['立方公分', '平方公分', '公分']);
      return only(choiceItem(`有 ${n} 個小正方體積木，每個積木的長、寬、高都是 1 公分。每個積木的體積是 1 什麼？`, options, [options.indexOf('立方公分')], {
        solution: ['長、寬、高都是 1 公分的正方體，體積是 1 立方公分。'],
        mistake: '把面積的單位平方公分當成體積的單位。'
      }));
    }),
    q('d-volume-b4', '分層數出積木的體積', rng => {
      const lower = rng.int(5, 20), upper = rng.int(2, 12);
      return only(numberItem(`一個積木作品分成上下兩層。下層有 ${lower} 個積木，上層有 ${upper} 個積木。每個積木的體積都是 1 立方公分，積木之間沒有重疊或空隙。從上面看，有些下層積木被擋住。作品的體積是幾立方公分？`, lower + upper, '立方公分', {
        solution: [`上下兩層都要數，包括被擋住的積木。`, `${lower} ＋ ${upper} ＝ ${lower + upper}，體積是 ${lower + upper} 立方公分。`],
        mistake: '只數從上面看得到的積木。',
        work: 'small'
      }));
    }),
    revised(2, 'd-volume-b5', '比較不同形狀作品的體積', rng => {
      const n = rng.int(16, 80), difference = rng.int(1, 12);
      const larger = rng.pick([true, false]), other = larger ? n + difference : n - difference;
      const options = ['甲作品較大', '乙作品較大', '一樣大'];
      return only(choiceItem(`甲、乙兩個作品的形狀不同。甲用了 ${n} 個積木，乙用了 ${other} 個積木。每個積木的體積都是 1 立方公分，作品都沒有重疊或空隙。哪個作品的體積較大？`, options, [larger ? 1 : 0], {
        solution: [`甲的體積是 ${n} 立方公分，乙的體積是 ${other} 立方公分。`, `比較積木數，${larger ? '乙' : '甲'}作品的體積較大。`],
        mistake: '以為形狀不同，就不能用積木數比較體積。',
        work: 'small'
      }));
    }),
    q('d-volume-a1', '計算拆改後積木作品的體積', rng => {
      const base = rng.int(8, 50), top = rng.int(10, 50), removed = rng.int(2, 9);
      const object = rng.pick(['城堡', '機器人', '小船', '火車']);
      const extra = rng.int(2, 20);
      return only(wordItem(`${rng.pick(KIDS)}用體積都是 1 立方公分的積木做${object}。底座用了 ${base} 個，上面的部分用了 ${top} 個。後來從上面的部分拆下 ${removed} 個，桌上另有 ${extra} 個還沒用過的積木。作品裡的積木沒有重疊或空隙。現在作品的體積是幾立方公分？`, base + top - removed, '立方公分', {
        rubric: twoSteps,
        solution: [`原來用了 ${base} ＋ ${top} ＝ ${base + top} 個積木。`, `拆下後剩 ${base + top} － ${removed} ＝ ${base + top - removed} 個，體積是 ${base + top - removed} 立方公分。`],
        mistake: '忘記扣掉拆下的積木，或把桌上還沒用過的積木算進去。'
      }));
    }),
    q('d-volume-a2', '補滿盒子需要的積木', rng => {
      const total = rng.int(30, 100), used = rng.int(5, 25);
      const box = rng.pick(['收納盒', '透明盒', '紙盒', '木盒']);
      return only(wordItem(`一個${box}裡面的體積是 ${total} 立方公分。用體積都是 1 立方公分的積木，可以沒有空隙地排滿盒子。現在已經放入 ${used} 個，還要放入幾個才能裝滿？`, total - used, '個', {
        solution: [`裝滿需要 ${total} 個積木，已放入 ${used} 個。`, `${total} － ${used} ＝ ${total - used} 個。`],
        mistake: '把已放入的積木數和裝滿需要的積木數相加。'
      }));
    }),
    q('d-volume-d1', '從表中合併兩部分並比較體積', rng => {
      const names = rng.sample(['城堡', '火車', '小船', '機器人'], 3);
      const counts = until(
        () => names.map(() => [rng.int(4, 30), rng.int(4, 30)]),
        values => new Set(values.map(v => v[0] + v[1])).size === 3
      );
      const indexes = rng.sample([0, 1, 2], 2);
      const totals = counts.map(v => v[0] + v[1]);
      const hi = totals[indexes[0]] > totals[indexes[1]] ? indexes[0] : indexes[1];
      const lo = hi === indexes[0] ? indexes[1] : indexes[0];
      return pictured(table(['作品', '底座積木數', '上面部分積木數'], names.map((name, i) => [name, `${counts[i][0]} 個`, `${counts[i][1]} 個`])),
        numberItem(`表中每個積木的體積都是 1 立方公分，各作品的兩部分沒有重疊或空隙。${names[hi]}的體積比${names[lo]}大幾立方公分？`, totals[hi] - totals[lo], '立方公分', {
          equation: true,
          solution: [`${names[hi]}：${counts[hi][0]} ＋ ${counts[hi][1]} ＝ ${totals[hi]} 立方公分。`, `${names[lo]}：${counts[lo][0]} ＋ ${counts[lo][1]} ＝ ${totals[lo]} 立方公分。`, `${totals[hi]} － ${totals[lo]} ＝ ${totals[hi] - totals[lo]} 立方公分。`],
          mistake: '只比較兩個作品的底座，沒有算入上面的部分。',
          work: 'large'
        }));
    }),
    q('d-volume-d2', '從表中比較兩個作品的體積', rng => {
      const names = rng.sample(['甲作品', '乙作品', '丙作品', '丁作品'], 4);
      const counts = until(() => rng.sample(range(10, 80), 4), c => Math.max(...c) - Math.min(...c) >= 10);
      const hi = Math.max(...counts), lo = Math.min(...counts);
      return pictured(table(['作品', ...names], [['積木數', ...counts.map(n => `${n} 個`)]]),
        numberItem('每個積木的體積都是 1 立方公分，各作品都沒有空隙。體積最大的作品比最小的作品大幾立方公分？', hi - lo, '立方公分', {
          equation: true,
          solution: [`最大是 ${hi} 立方公分，最小是 ${lo} 立方公分。`, `${hi} － ${lo} ＝ ${hi - lo} 立方公分。`],
          mistake: '只比較表中相鄰的兩個作品。',
          work: 'small'
        }));
    }),
    q('d-volume-r1', '檢查是否漏算藏起來的積木', rng => {
      const visible = rng.int(10, 60), hidden = rng.int(2, 15), right = rng.pick([true, false]);
      return only(claim(rng.pick(KIDS),
        `一個作品用體積都是 1 立方公分的積木排成，沒有空隙。從正面看得到 ${visible} 個，另外還有 ${hidden} 個被擋住。作品的體積是 ${right ? visible + hidden : visible} 立方公分。`,
        right,
        ['看得到和被擋住的積木都要算。', `${visible} ＋ ${hidden} ＝ ${visible + hidden}，體積是 ${visible + hidden} 立方公分。`, right ? '說得對。' : '說得不對，漏算了被擋住的積木。'],
        '只數看得到的積木。'
      ));
    }),
    q('d-volume-r2', '由變化後的體積倒推', rng => {
      const start = rng.int(20, 80), added = rng.int(3, 15), removed = rng.int(2, 12);
      const end = start + added - removed;
      return only(numberItem(`一個沒有空隙的積木作品，加入 ${added} 個積木後，又拿走 ${removed} 個，體積變成 ${end} 立方公分。每個積木的體積都是 1 立方公分。原來的體積是幾立方公分？請寫出倒推的算式。`, start, '立方公分', {
        equation: true,
        rubric: steps,
        solution: [`先把拿走的 ${removed} 個加回來，再扣掉後來加入的 ${added} 個。`, `${end} ＋ ${removed} － ${added} ＝ ${start}。`],
        mistake: '倒推時仍先加上後來加入的積木。',
        work: 'large'
      }));
    }),
    q('d-volume-r3', '同時依照兩個條件選作品', rng => {
      const base = rng.int(12, 55), target = base + rng.int(4, 12);
      const upper = target + rng.int(1, 3), added = rng.int(2, 8);
      const counts = rng.shuffle([target, base - rng.int(1, 4), upper + rng.int(1, 4), upper + rng.int(5, 8)]);
      const names = ['甲', '乙', '丙', '丁'];
      return pictured(table(['作品', ...names], [['積木數', ...counts.map(n => `${n} 個`)]]),
        choiceItem(`每個積木的體積都是 1 立方公分，各作品都沒有空隙。哪個作品的體積比 ${base} 立方公分大，而且加入 ${added} 個積木後，體積不超過 ${upper + added} 立方公分？`, names, [counts.indexOf(target)], {
          explain: true,
          solution: [`加入 ${added} 個後不超過 ${upper + added} 立方公分，所以原來不能超過 ${upper} 立方公分。`, `只有${names[counts.indexOf(target)]}的 ${target} 立方公分，同時比 ${base} 大又不超過 ${upper}。`],
          mistake: '只找比指定體積大的作品，沒有檢查加入積木後的體積。',
          work: 'small'
        }));
    }),
    q('d-volume-d3', '看圖數出積木作品的體積', rng => {
      const blocks = heap(rng);
      return pictured({type: 'cubes', items: [{cells: blocks}]}, numberItem('每個積木的體積是 1 立方公分。上面的積木下面一定有積木，後面沒有藏別的積木。這個作品的體積是幾立方公分？', blocks.length, '立方公分', {
        solution: [`一層一層數，包括被擋住的，共 ${blocks.length} 個積木。`, `體積是 ${blocks.length} 立方公分。`], mistake: '只數看得到的積木，漏掉被壓在下面的。', work: 'small'}));
    }),
    q('d-volume-d4', '看圖求兩個積木作品的體積差', rng => {
      const [one, two] = until(() => [heap(rng), heap(rng)], ([x, y]) => x.length !== y.length), big = one.length > two.length ? '甲' : '乙', gap = Math.abs(one.length - two.length);
      return pictured({type: 'cubes', items: [{label: '甲', cells: one}, {label: '乙', cells: two}]}, numberItem(`每個積木的體積是 1 立方公分。上面的積木下面一定有積木，後面沒有藏別的積木。${big}的體積比${big === '甲' ? '乙' : '甲'}大幾立方公分？`, gap, '立方公分', {
        equation: true, work: 'small', rubric: twoSteps,
        solution: [`甲有 ${one.length} 個積木，乙有 ${two.length} 個積木。`, `${Math.max(one.length, two.length)} － ${Math.min(one.length, two.length)} ＝ ${gap}`], mistake: '只比較看得到的面，沒有數出全部的積木。'}));
    })
  ];
  return TEMPLATES;
})();

// d-km
const dKm = (() => {
  const TEMPLATES = [
    q('d-km-b1', '公里換算成公尺', rng => {
      const km = rng.int(1, 90);
      return only(numberItem(`${km} 公里是幾公尺？`, km * 1000, '公尺', {
        solution: ['1 公里是 1000 公尺。', `${km} 公里是 ${km * 1000} 公尺。`],
        mistake: '把 1 公里當成 100 公尺。'
      }));
    }),

    q('d-km-b2', '公尺換算成公里和公尺', rng => {
      const km = rng.int(1, 80), m = rng.int(0, 999), total = km * 1000 + m;
      return only(numbersItem(`${total} 公尺是幾公里幾公尺？`, [
        {unit: '公里', value: km},
        {unit: '公尺', value: m}
      ], {
        solution: [`${total} 公尺是 ${km * 1000} 公尺和 ${m} 公尺。`, `所以是 ${km} 公里 ${m} 公尺。`],
        mistake: '把 1 公里當成 100 公尺，或忘了在沒有剩餘公尺的格子填 0。',
        work: 'small'
      }));
    }),

    q('d-km-b3', '比較公里與公尺', rng => {
      const km = rng.int(2, 50), delta = rng.pick([-500, -200, 0, 200, 500]);
      const m = km * 1000 + delta;
      const options = ['＞', '＜', '＝'];
      const index = delta < 0 ? 0 : delta > 0 ? 1 : 2;
      return only(choiceItem(`${km} 公里和 ${m} 公尺相比，○裡應填入什麼符號？\n${km} 公里 ○ ${m} 公尺`, options, [index], {
        solution: [`${km} 公里是 ${km * 1000} 公尺。`, `比較 ${km * 1000} 公尺和 ${m} 公尺，應填${options[index]}。`],
        mistake: '沒有先換成相同單位，就直接比較數字。',
        work: 'small'
      }));
    }),

    q('d-km-b4', '公里和公尺相減時換算單位', rng => {
      const km = rng.int(3, 40), m = rng.int(100, 500);
      const subtractKm = rng.int(1, km - 1), subtractM = rng.int(m + 1, 999);
      const result = km * 1000 + m - subtractKm * 1000 - subtractM;
      const resultKm = Math.floor(result / 1000), resultM = result % 1000;
      return only(numbersItem(
        `${km} 公里 ${m} 公尺減去 ${subtractKm} 公里 ${subtractM} 公尺，是幾公里幾公尺？`,
        [{unit: '公里', value: resultKm}, {unit: '公尺', value: resultM}],
        {
          solution: [
            `從 ${km} 公里換出 1 公里，變成 ${km - 1} 公里 ${1000 + m} 公尺。`,
            `${km - 1} 公里 ${1000 + m} 公尺減去 ${subtractKm} 公里 ${subtractM} 公尺，是 ${resultKm} 公里 ${resultM} 公尺。`
          ],
          mistake: '公尺不夠減時，把兩個公尺數反過來相減。',
          work: 'small'
        }
      ));
    }),

    q('d-km-a1', '合併兩段路程', rng => {
      const name = rng.pick(KIDS), a = rng.int(2, 18), b = rng.int(200, 900);
      const place = rng.pick(['圖書館', '公園', '運動中心', '車站']);
      const total = a * 1000 + b;
      return only(wordItem(`${name}從家搭車到${place}，路程是 ${a} 公里；再從${place}走到學校，路程是 ${b} 公尺。兩段路一共長幾公尺？`, total, '公尺', {
        solution: [`${a} 公里＝${a * 1000} 公尺。`, `${a * 1000} ＋ ${b} ＝ ${total} 公尺。`],
        mistake: '把公里和公尺前面的數直接相加。'
      }));
    }),

    q('d-km-a2', '換算單位後求剩餘路程', rng => {
      const name = rng.pick(KIDS), total = rng.int(8, 30);
      const done = rng.int(15, 70) * 100, passengers = rng.int(15, 40);
      const vehicle = rng.pick(['巴士', '遊覽車']);
      return only(wordItem(`${name}和車上另外 ${passengers} 人搭${vehicle}去郊遊。全程是 ${total} 公里，已經行駛 ${done} 公尺。距離目的地還有幾公尺？`, total * 1000 - done, '公尺', {
        rubric: twoSteps,
        solution: [
          `${total} 公里＝${total * 1000} 公尺。`,
          `${total * 1000} － ${done} ＝ ${total * 1000 - done} 公尺。`,
          '車上人數和剩餘路程無關。'
        ],
        mistake: '沒有換成相同單位就相減。'
      }));
    }),

    q('d-km-d1', '從表格選出兩段路程並合併', rng => {
      const places = rng.sample(['公園', '學校', '圖書館', '車站', '運動中心'], 3);
      const distances = rng.sample(range(2, 30), 3);
      const rows = places.map((place, i) => [place, `${distances[i]} 公里`]);
      return pictured(table(['目的地', '從服務站出發的單程距離'], rows),
        numberItem(`從服務站到${places[0]}再沿原路回服務站，接著到${places[1]}。一共走幾公里？`, distances[0] + distances[0] + distances[1], '公里', {
          equation: true,
          solution: [
            `往返${places[0]}是 ${distances[0]} ＋ ${distances[0]} ＝ ${distances[0] + distances[0]} 公里。`,
            `再加 ${distances[1]} 公里，共 ${distances[0] + distances[0] + distances[1]} 公里。`
          ],
          mistake: '忘記回服務站也要走一段路。',
          work: 'large'
        }));
    }),

    q('d-km-d2', '判讀數線並依條件選出距離', rng => {
      const km = rng.int(3, 40), step = rng.pick([200, 500]);
      const base = km * 1000 - 3 * step;
      const left = rng.int(1, 2), right = rng.int(4, 5);
      const swap = rng.pick([true, false]);
      const leftName = swap ? '乙' : '甲', rightName = swap ? '甲' : '乙';
      const value = base + right * step;
      return pictured({
        type: 'numberline',
        ticks: 6,
        labels: [
          {at: 0, text: `${base} 公尺`},
          {at: 1, text: `${base + step} 公尺`}
        ],
        marks: [{at: left, text: leftName}, {at: right, text: rightName}]
      }, numberItem(`數線上每一格一樣長。甲、乙兩點中，超過 ${km} 公里的點表示幾公尺？`, value, '公尺', {
        solution: [
          `每一格是 ${step} 公尺；${km} 公里是 ${km * 1000} 公尺。`,
          `${leftName}是 ${base + left * step} 公尺，${rightName}是 ${value} 公尺。`,
          `只有${rightName}超過 ${km * 1000} 公尺。`
        ],
        mistake: '沒有把公里換成公尺，就直接比較數字。',
        work: 'small'
      }));
    }),

    q('d-km-r1', '檢查公里和公尺換算的常見錯誤', rng => {
      const km = rng.int(2, 60), m = rng.int(10, 999), right = rng.pick([true, false]);
      const correct = km * 1000 + m, wrong = km * 100 + m;
      return only(claim(rng.pick(KIDS), `${km} 公里 ${m} 公尺是 ${right ? correct : wrong} 公尺。`, right, [
        '1 公里是 1000 公尺。',
        `${km} 公里 ${m} 公尺是 ${km * 1000} ＋ ${m} ＝ ${correct} 公尺。`,
        right ? '所以說得對。' : '把公里換成公尺時不能只乘 100，所以說得不對。'
      ], '把 1 公里當成 100 公尺。'));
    }),

    q('d-km-r2', '比較兩條路線並說明理由', rng => {
      const aKm = rng.int(3, 20), aM = rng.int(2, 8) * 100;
      const bKm = rng.int(1, aKm - 1);
      const difference = rng.pick([100, 200, 300, 400]), shorter = rng.pick(['甲', '乙']);
      const aTotal = aKm * 1000 + aM;
      const bTotal = shorter === '乙' ? aTotal - difference : aTotal + difference;
      const bM = bTotal - bKm * 1000;
      const options = [
        `甲路線較短，短 ${difference} 公尺`,
        `乙路線較短，短 ${difference} 公尺`,
        `兩條路線一樣長`
      ];
      return only(choiceItem(
        `甲路線長 ${aKm} 公里 ${aM} 公尺。乙路線分成兩段，第一段長 ${bKm} 公里，第二段長 ${bM} 公尺。哪條路線較短？短多少公尺？圈起來，再說明理由。`,
        options, [shorter === '甲' ? 0 : 1], {
          explain: true,
          solution: [
            `甲路線長 ${aKm * 1000} ＋ ${aM} ＝ ${aTotal} 公尺。`,
            `乙路線長 ${bKm * 1000} ＋ ${bM} ＝ ${bTotal} 公尺。`,
            `${Math.max(aTotal, bTotal)} － ${Math.min(aTotal, bTotal)} ＝ ${difference}，所以${shorter}路線短 ${difference} 公尺。`
          ],
          mistake: '只比較兩條路線中以公里表示的數，沒有算出全長。',
          work: 'large'
        }
      ));
    }),

    q('d-km-r3', '依兩個條件選出路線', rng => {
      const names = rng.sample(['森林步道', '河岸步道', '湖畔步道', '田園步道'], 4);
      const km = rng.int(3, 20), base = km * 1000;
      const lengths = [base - 500, base + 200, base + 700, base + 1200];
      const facilities = ['有', '有', '沒有', '有'];
      const seats = rng.shuffle([0, 1, 2, 3]), options = seats.map(i => names[i]);
      const rows = seats.map(i => [names[i], `${lengths[i]} 公尺`, facilities[i]]);
      return pictured(table(['步道', '全長', '有飲水站'], rows),
        choiceItem(`要選全長超過 ${km} 公里、不到 ${km + 1} 公里，而且有飲水站的步道。應該選哪一條？`, options, [options.indexOf(names[1])], {
          explain: true,
          solution: [
            `${km} 公里是 ${base} 公尺，${km + 1} 公里是 ${base + 1000} 公尺。`,
            `${names[1]}長 ${lengths[1]} 公尺，符合長度條件，也有飲水站。`,
            '其他步道的長度或飲水站條件不符合。'
          ],
          mistake: '只看步道長度，忘記檢查是否有飲水站。',
          work: 'small'
        }));
    })
  ];
  return TEMPLATES;
})();

// d-time
const dTime = (() => {
  const timeParts = minutes => [
    {unit: '時', value: Math.floor(minutes / 60)},
    {unit: '分', value: minutes % 60}
  ];

  const durationText = minutes =>
    `${Math.floor(minutes / 60)} 小時 ${minutes % 60} 分鐘`;

  const clockText = minutes => {
    const t = ((minutes % 1440) + 1440) % 1440;
    const h = Math.floor(t / 60);
    const period = h < 6 ? '凌晨' : h < 12 ? '上午' : h < 18 ? '下午' : '晚上';
    return `${period} ${h % 12 || 12} 時 ${t % 60} 分`;
  };

  const TEMPLATES = [
    q('d-time-b1', '計算時間複名數的加法', rng => {
      const v = until(
        () => ({
          a: rng.int(1, 4) * 60 + rng.int(20, 55),
          b: rng.int(1, 3) * 60 + rng.int(15, 55)
        }),
        x => x.a % 60 + x.b % 60 >= 60
      );
      const total = v.a + v.b;
      return only(numbersItem(
        `${durationText(v.a)}＋${durationText(v.b)}＝幾小時幾分鐘？`,
        [
          {unit: '小時', value: Math.floor(total / 60)},
          {unit: '分鐘', value: total % 60}
        ],
        {
          solution: [
            `分鐘相加是 ${v.a % 60 + v.b % 60} 分鐘，換成 1 小時 ${total % 60} 分鐘。`,
            `合起來是 ${durationText(total)}。`
          ],
          mistake: '分鐘相加滿 60，忘了換成 1 小時。',
          work: 'small'
        }
      ));
    }),

    q('d-time-b2', '計算時間複名數的減法', rng => {
      const v = until(
        () => ({
          a: rng.int(3, 8) * 60 + rng.int(0, 35),
          b: rng.int(1, 2) * 60 + rng.int(20, 59)
        }),
        x => x.a % 60 < x.b % 60
      );
      const diff = v.a - v.b;
      return only(numbersItem(
        `${durationText(v.a)}－${durationText(v.b)}＝幾小時幾分鐘？`,
        [
          {unit: '小時', value: Math.floor(diff / 60)},
          {unit: '分鐘', value: diff % 60}
        ],
        {
          solution: [
            `從 ${Math.floor(v.a / 60)} 小時借 1 小時，換成 60 分鐘。`,
            `相減後是 ${durationText(diff)}。`
          ],
          mistake: '借 1 小時時，只加了 10 分鐘。',
          work: 'small'
        }
      ));
    }),

    q('d-time-b3', '換算小時和分鐘', rng => {
      const h = rng.int(1, 9), m = rng.int(1, 59), total = h * 60 + m;
      if (rng.pick([true, false])) {
        return only(numberItem(`${h} 小時 ${m} 分鐘是幾分鐘？`, total, '分鐘', {
          solution: [`${h} 小時是 ${h * 60} 分鐘。`, `${h * 60}＋${m}＝${total}。`],
          mistake: '把 1 小時當成 100 分鐘。',
          work: 'small'
        }));
      }
      return only(numbersItem(`${total} 分鐘是幾小時幾分鐘？`, [
        {unit: '小時', value: h},
        {unit: '分鐘', value: m}
      ], {
        solution: [`${total} 分鐘＝${h * 60} 分鐘＋${m} 分鐘。`, `是 ${h} 小時 ${m} 分鐘。`],
        mistake: '把 100 分鐘當成 1 小時。',
        work: 'small'
      }));
    }),

    q('d-time-b4', '換算分鐘和秒', rng => {
      const m = rng.int(1, 8), s = rng.int(1, 59), total = m * 60 + s;
      if (rng.pick([true, false])) {
        return only(numberItem(`${m} 分 ${s} 秒是幾秒？`, total, '秒', {
          solution: [`${m} 分是 ${m * 60} 秒。`, `${m * 60}＋${s}＝${total} 秒。`],
          mistake: '把 1 分當成 100 秒。',
          work: 'small'
        }));
      }
      return only(numbersItem(`${total} 秒是幾分幾秒？`, [
        {unit: '分', value: m},
        {unit: '秒', value: s}
      ], {
        solution: [`${total} 秒＝${m * 60} 秒＋${s} 秒。`, `是 ${m} 分 ${s} 秒。`],
        mistake: '把 100 秒當成 1 分。',
        work: 'small'
      }));
    }),

    q('d-time-a1', '計算跨午的經過時間', rng => {
      const start = rng.int(10 * 60, 11 * 60 + 40);
      const end = rng.int(12 * 60 + 10, 14 * 60);
      const kid = rng.pick(KIDS);
      const books = rng.int(2, 8);
      return only(wordItem(
        `${kid}帶了 ${books} 本書到圖書館，從${clockText(start)}看到${clockText(end)}。看書經過幾分鐘？`,
        end - start, '分鐘',
        {
          solution: [
            `從${clockText(start)}到中午 12 時經過 ${720 - start} 分鐘。`,
            `再經過 ${end - 720} 分鐘，共 ${end - start} 分鐘。`
          ],
          mistake: '只減時鐘上的分鐘數，沒有算進跨過的整點。',
          rubric: steps,
          accepts: '可以用算式、畫圖或其他正確的分段方法。'
        }
      ));
    }),

    q('d-time-a2', '計算跨日的經過時間', rng => {
      const start = rng.int(21 * 60, 23 * 60 + 40);
      const end = rng.int(5 * 60, 7 * 60 + 30);
      const total = 1440 - start + end;
      return only(numbersItem(
        `${rng.pick(KIDS)}在${clockText(start)}睡覺，隔天${clockText(end)}起床。睡了幾小時幾分鐘？`,
        [
          {unit: '小時', value: Math.floor(total / 60)},
          {unit: '分鐘', value: total % 60}
        ],
        {
          equation: true,
          rubric: steps,
          accepts: '可以用算式、畫圖或其他正確的分段方法；答案的兩格都要對。',
          work: 'large',
          solution: [
            `睡到午夜 12 時經過 ${durationText(1440 - start)}。`,
            `再加上午夜到起床的時間，共 ${durationText(total)}。`
          ],
          mistake: '忘了從晚上到隔天早上要經過午夜。'
        }
      ));
    }),

    q('d-time-a3', '由開始時刻和經過時間求結束時刻', rng => {
      const {start, duration} = until(
        () => ({
          start: rng.int(11 * 60, 11 * 60 + 50),
          duration: rng.int(30, 90)
        }),
        x => x.start + x.duration >= 12 * 60
      );
      const end = start + duration;
      const [activity, place] = rng.pick([
        ['參觀展覽', '美術館'],
        ['參加導覽', '自然中心'],
        ['參加說故事活動', '圖書館'],
        ['參加陶藝活動', '活動中心']
      ]);
      return only(numbersItem(
        `${rng.pick(KIDS)}在${place}從${clockText(start)}開始${activity}，共經過 ${duration} 分鐘。結束時是下午幾時幾分？`,
        [
          {unit: '時', value: Math.floor(end / 60) % 12 || 12},
          {unit: '分', value: end % 60}
        ],
        {
          equation: true,
          rubric: steps,
          work: 'large',
          accepts: '可以用算式、畫圖或分段計算；答案的兩格都要對。',
          solution: [
            `先從${clockText(start)}算到中午 12 時，經過 ${720 - start} 分鐘。`,
            `還有 ${duration - (720 - start)} 分鐘，結束時是${clockText(end)}。`
          ],
          mistake: '跨過中午 12 時後，沒有換成下午的時刻。'
        }
      ));
    }),

    q('d-time-d1', '從時刻表選取兩個時刻並計算', rng => {
      const start = rng.int(8 * 60, 9 * 60);
      const times = [start, start + rng.int(15, 30), 0, 0];
      times[2] = times[1] + rng.int(15, 35);
      times[3] = times[2] + rng.int(15, 35);
      const places = rng.sample(
        ['公園', '車站', '市場', '圖書館', '學校', '運動場'], 4
      );
      return pictured(
        table(['地點', '到達時刻'], places.map((p, i) => [p, clockText(times[i])])),
        numberItem(
          `表中是同一班公車到達各站的時刻。從到達${places[0]}到到達${places[2]}，經過幾分鐘？`,
          times[2] - times[0], '分鐘',
          {
            equation: true,
            work: 'large',
            solution: [
              `表中${places[0]}是${clockText(times[0])}，${places[2]}是${clockText(times[2])}。`,
              `相隔 ${times[2] - times[0]} 分鐘。`
            ],
            mistake: '只算相鄰兩站的時間。'
          }
        )
      );
    }),

    q('d-time-d2', '從表中合併兩項時間再比較', rng => {
      const activities = rng.sample(
        ['閱讀', '畫畫', '運動', '練琴', '整理房間', '做手工'], 4
      );
      const minutes = until(
        () => activities.map(() => rng.int(15, 55)),
        x => new Set(x).size === 4 && x[0] + x[1] > x[2]
      );
      const total = minutes[0] + minutes[1];
      return pictured(
        table(['活動', '花費時間'], activities.map((a, i) => [a, `${minutes[i]} 分鐘`])),
        numberItem(
          `${rng.pick(KIDS)}${activities[0]}和${activities[1]}的時間合起來，比${activities[2]}多幾分鐘？`,
          total - minutes[2], '分鐘',
          {
            equation: true,
            work: 'large',
            solution: [
              `${activities[0]}和${activities[1]}共 ${minutes[0]}＋${minutes[1]}＝${total} 分鐘。`,
              `${total}－${minutes[2]}＝${total - minutes[2]} 分鐘。`
            ],
            mistake: '只拿其中一項活動的時間和第三項比較。'
          }
        )
      );
    }),

    q('d-time-r1', '檢查時間換算的常見錯誤', rng => {
      const h = rng.int(1, 8), m = rng.int(1, 59);
      const right = rng.pick([true, false]);
      const correct = h * 60 + m, wrong = h * 100 + m;
      return only(claim(
        rng.pick(KIDS),
        `${h} 小時 ${m} 分鐘等於 ${right ? correct : wrong} 分鐘。`,
        right,
        [
          `1 小時是 60 分鐘，${h} 小時是 ${h * 60} 分鐘。`,
          `再加 ${m} 分鐘，是 ${correct} 分鐘。`
        ],
        right ? '沒有先把小時換成分鐘，就直接判斷說法錯誤。' : '把 1 小時誤當成 100 分鐘。'
      ));
    }),

    q('d-time-r2', '從整理完畢的時刻倒推開始製作的時刻', rng => {
      const start = rng.int(8 * 60, 10 * 60 + 30);
      const duration = rng.int(35, 110);
      const cleanup = rng.int(5, 20);
      const finish = start + duration + cleanup;
      return only(numbersItem(
        `${rng.pick(KIDS)}製作手工作品用了 ${duration} 分鐘。做完後又整理工具 ${cleanup} 分鐘，${clockText(finish)}整理完畢。開始製作是上午幾時幾分？`,
        timeParts(start),
        {
          work: 'small',
          solution: [
            `從${clockText(finish)}往前推 ${cleanup} 分鐘，是做完作品的時刻${clockText(finish - cleanup)}。`,
            `再往前推 ${duration} 分鐘，開始時是${clockText(start)}。`
          ],
          mistake: '只扣掉製作時間，忘了先扣掉整理工具的時間。'
        }
      ));
    }),

    q('d-time-r3', '同時依活動時間和完成期限選擇活動', rng => {
      const start = rng.int(13 * 60, 15 * 60);
      const available = rng.int(35, 65);
      const durations = rng.shuffle([
        rng.int(15, 30),
        rng.int(31, available),
        rng.int(available + 1, 90)
      ]);
      const names = rng.sample(['畫畫', '閱讀', '練琴', '做手工', '運動'], 3);
      const correct = durations.findIndex(n => n >= 31 && n <= available);
      return only(choiceItem(
        `${rng.pick(KIDS)}從${clockText(start)}開始，只選一項活動。活動至少要做 31 分鐘，而且要在${clockText(start + available)}以前或當時完成。哪一項符合？`,
        names.map((name, i) => `${name}：${durations[i]} 分鐘`),
        [correct],
        {
          explain: true,
          work: 'small',
          solution: [
            `從開始到期限有 ${available} 分鐘。`,
            `${names[correct]}需要 ${durations[correct]} 分鐘，至少 31 分鐘，也不超過 ${available} 分鐘。`
          ],
          mistake: '只看有沒有在期限前完成，忘了至少要做 31 分鐘。'
        }
      ));
    })
  ];
  return TEMPLATES;
})();

export const TEMPLATES = [...dAngle, ...dTri, ...dQuad, ...dArea, ...dVolume, ...dKm, ...dTime];
