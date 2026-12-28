// 四年級題型：整數與概數。每個主題各自一段，寫法見 docs/math-300/CONTRACT.md。
import {template, only, pictured, numberItem, wordItem, verticalItem, choiceItem, orderItem, divItem, until, range, steps, twoSteps, KIDS} from './math-kit.js';

const q = (id, evidence, build, codes = null) => template(id, id.slice(0, id.lastIndexOf('-')), {b: 'basic', a: 'applied', d: 'data', r: 'reason'}[id.split('-').at(-1)[0]], evidence, build, codes);
const claim = (who, text, right, solution, mistake, accepts = '寫字、寫算式或畫圖說明都可以。') => choiceItem(`${who}說：「${text}」說得對嗎？圈起來，再寫出理由。`, ['對', '不對'], [right ? 0 : 1], {explain: true, solution, mistake, accepts, work: 'small'});
const table = (head, rows) => ({type: 'table', head, rows});

// d-big
const dBig = (() => {
  const bigWords = n => {
    const digit = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
    const part = value => {
      const units = ['', '十', '百', '千'];
      let text = '', zero = false;
      for (let i = 3; i >= 0; i--) {
        const d = Math.floor(value / 10 ** i) % 10;
        if (d) {
          if (zero && text) text += '零';
          text += digit[d] + units[i];
          zero = false;
        } else if (text && value % 10 ** i !== 0) {
          zero = true;
        }
      }
      return text;
    };
    if (n === 100000000) return '一億';
    const high = Math.floor(n / 10000), low = n % 10000;
    if (!high) return part(low) || '零';
    return part(high) + '萬' + (low ? (low < 1000 ? '零' : '') + part(low) : '');
  };

  const TEMPLATES = [
    q('d-big-b1', '認識數字的位值', rng => {
      const digit = rng.int(1, 9);
      const place = rng.pick([['萬', 10000], ['十萬', 100000], ['百萬', 1000000], ['千萬', 10000000]]);
      const n = digit * place[1] + rng.int(100, 9999);
      return only(numberItem(`${n} 的${place[0]}位數字表示多少？`, digit * place[1], '', {
        solution: [`${place[0]}位是 ${digit}，表示 ${digit} 個${place[0]}，也就是 ${digit * place[1]}。`],
        mistake: '只寫出數字，沒有寫出它表示的數。'
      }));
    }),
    q('d-big-b2', '把萬和個合成一個數', rng => {
      const a = rng.int(10, 9999), b = rng.int(1, 9999);
      const n = a * 10000 + b;
      return only(numberItem(`${a} 萬 ${b} 寫成數字是多少？`, n, '', {
        solution: [`${a} 萬是 ${a * 10000}，再加上 ${b}，是 ${n}。`],
        mistake: b < 1000 ? '萬以下不足四位時，沒有用 0 補位。' : '把兩個數直接相加，忘了先把萬換成個。'
      }));
    }),
    q('d-big-b3', '比較大數並排列', rng => {
      const base = rng.int(100, 9998) * 10000;
      const values = rng.sample(range(1, 99), 3).map(v => base + v * 100);
      const sorted = [...values].sort((a, b) => a - b);
      const shown = until(() => rng.shuffle(values), v => v.some((n, i) => n !== sorted[i]));
      return only(orderItem(`把 ${shown.join('、')} 從小到大排列。`, sorted, {
        solution: ['萬以上的數相同，再比較萬以下的數。', `由小到大是 ${sorted.join('、')}。`],
        mistake: '只看相同的高位，沒有繼續比較後面的數。'
      }));
    }),
    q('d-big-b4', '以萬為單位進行加減', rng => {
      const a = rng.int(1000, 8000), b = rng.int(100, 999);
      const add = rng.pick([true, false]);
      const result = add ? a + b : a - b;
      return only(numberItem(`${a} 萬 ${add ? '＋' : '－'} ${b} 萬是多少萬？`, result, '萬', {
        solution: [`${a} ${add ? '＋' : '－'} ${b} ＝ ${result}，所以是 ${result} 萬。`],
        mistake: add ? '加法進位時算錯。' : '減法退位時算錯。',
        work: 'small'
      }));
    }),
    q('d-big-b5', '用中文讀寫億以內的數', rng => {
      const n = until(() => rng.int(10001, 99999999), v => v % 10000 !== 0);
      return only(numberItem(`「${bigWords(n)}」寫成數字是多少？`, n, '', {
        solution: [`先寫出萬以上的部分，再依序寫出萬以下各位，是 ${n}。`],
        mistake: '漏寫沒有數字的位上的 0。',
        work: 'small'
      }));
    }),
    q('d-big-b6', '認識一億和萬的關係', rng => {
      const n = rng.int(1, 9999);
      return only(numberItem(`${n} 萬再加多少萬會是一億？`, 10000 - n, '萬', {
        solution: ['一億是 10000 萬。', `10000 － ${n} ＝ ${10000 - n}。`],
        mistake: '把一億當成 1000 萬。',
        work: 'small'
      }));
    }),
    q('d-big-a1', '選取需要的資料求總數與差額', rng => {
      const a = rng.int(100, 350), b = rng.int(100, 350);
      const target = a + b + rng.int(20, 200);
      const place = rng.pick(['動物園', '海洋公園', '大型博物館']);
      return only(wordItem(`${rng.pick(KIDS)}查到${place}去年有 ${a} 萬人次參觀，今年有 ${b} 萬人次參觀。兩年合計距離 ${target} 萬人次還差多少萬人次？`, target - a - b, '萬人次', {
        rubric: twoSteps,
        solution: [`兩年合計 ${a} ＋ ${b} ＝ ${a + b} 萬人次。`, `${target} － ${a + b} ＝ ${target - a - b}，還差 ${target - a - b} 萬人次。`],
        mistake: '只用其中一年的人次和目標比較。'
      }));
    }),
    q('d-big-a2', '用相差多少解決生活問題', rng => {
      const a = rng.int(100, 500), b = rng.int(10, a - 1);
      const area = rng.pick(['北區', '南區', '東區', '西區']);
      return only(wordItem(`${rng.pick(KIDS)}看到某縣魚苗培育場的紀錄：${area}今年培育 ${a} 萬尾魚苗，去年培育 ${b} 萬尾。今年比去年多幾萬尾？`, a - b, '萬尾', {
        solution: [`求相差多少，用減法。`, `${a} － ${b} ＝ ${a - b}，多 ${a - b} 萬尾。`],
        mistake: '把兩年的魚苗數量相加。'
      }));
    }),
    q('d-big-d1', '從表中選取資料合併後比較', rng => {
      const names = rng.sample(['自然館', '海洋館', '昆蟲館', '植物館', '天文館'], 4);
      const counts = until(() => rng.sample(range(50, 300), 4), v => v[0] + v[1] > v[2]);
      const rows = rng.shuffle(names.map((name, i) => [name, `${counts[i]} 萬人次`]));
      const total = counts[0] + counts[1], diff = total - counts[2];
      return pictured(table(['展館', '全年參觀人次'], rows), numberItem(`${names[0]}和${names[1]}全年參觀人次合計，比${names[2]}多多少萬人次？`, diff, '萬人次', {
        equation: true,
        solution: [`${names[0]}和${names[1]}合計 ${counts[0]} ＋ ${counts[1]} ＝ ${total} 萬人次。`, `${total} － ${counts[2]} ＝ ${diff} 萬人次。`],
        mistake: '只比較其中一個展館和第三個展館的人次。',
        work: 'large'
      }));
    }),
    q('d-big-d2', '判讀數線刻度', rng => {
      const step = rng.pick([10000, 100000, 1000000]);
      const start = rng.int(1, 50) * step;
      const k = rng.int(2, 5);
      return pictured({
        type: 'numberline',
        ticks: 6,
        labels: [{at: 0, text: String(start)}, {at: 1, text: String(start + step)}, {at: 6, text: String(start + 6 * step)}],
        marks: [{at: k, text: '甲'}]
      }, numberItem('數線上每一格一樣大。甲代表多少？', start + k * step, '', {
        solution: [`相鄰兩個標出的刻度相差 ${step}，每格是 ${step}。`, `從左邊起數 ${k} 格，甲是 ${start + k * step}。`],
        mistake: '把每一小格都當成 1。',
        work: 'small'
      }));
    }),
    q('d-big-r1', '檢查位值的常見錯誤', rng => {
      const digit = rng.int(2, 9), low = rng.int(100, 9999);
      const n = digit * 1000000 + low;
      const right = rng.pick([true, false]);
      return only(claim(rng.pick(KIDS), `${n} 的百萬位上的 ${digit} 表示 ${right ? digit * 100 : digit} 個萬。`, right,
        [`百萬位上的 ${digit} 表示 ${digit} 個百萬，也就是 ${digit * 100} 個萬。`, right ? '所以說得對。' : '把百萬位看成萬位了，所以說得不對。'],
        '把百萬位上的數字當成萬位上的數字。'));
    }),
    q('d-big-r2', '從先減後加的結果倒推原數', rng => {
      const original = rng.int(300, 700), sent = rng.int(50, 200), raised = rng.int(20, 150);
      const now = original - sent + raised;
      const area = rng.pick(['北區', '南區', '東區', '西區']);
      return only(numberItem(`某縣魚苗培育場${area}原有一些魚苗，送出 ${sent} 萬尾後，又培育 ${raised} 萬尾，現在有 ${now} 萬尾。原來有多少萬尾？`, original, '萬尾', {
        solution: [`先扣掉後來培育的魚苗：${now} － ${raised} ＝ ${now - raised}。`, `再加回送出的魚苗：${now - raised} ＋ ${sent} ＝ ${original} 萬尾。`],
        mistake: '倒推時仍照原來的順序先減去送出的數量。',
        work: 'large'
      }));
    }),
    q('d-big-r3', '同時依多個位值條件找數', rng => {
      const high = rng.int(10, 99), thousand = rng.int(1, 9), one = rng.int(1, 9);
      const n = high * 10000 + thousand * 1000 + one;
      return only(numberItem(`有一個六位數，萬位以上的數是 ${high}，千位是 ${thousand}，個位是 ${one}，其餘各位都是 0。這個數是多少？`, n, '', {
        solution: [`萬位以上寫 ${high}，千位寫 ${thousand}。`, `百位和十位都寫 0，個位寫 ${one}，這個數是 ${n}。`],
        mistake: '漏掉百位或十位的 0。',
        work: 'small'
      }));
    })
  ];
  return TEMPLATES;
})();

// d-mul
const dMul = (() => {
  const TEMPLATES = [
    q('d-mul-b1', '用直式計算四位數乘以二位數', rng => {
      const {a, b} = until(
        () => ({a: rng.int(1000, 9999), b: rng.int(11, 99)}),
        v => v.b % 10 !== 0 &&
          String(v.a).split('').some(d => Number(d) * (v.b % 10) >= 10)
      );
      return only(verticalItem(a, '×', b, {
        solution: [
          `先算 ${a} × ${b % 10}，再算 ${a} × ${Math.floor(b / 10) * 10}。`,
          `兩個結果相加是 ${a * b}。`
        ],
        mistake: '乘個位時，忘了把進位的數加到下一位。'
      }));
    }),
    q('d-mul-b2', '用直式計算三位數乘以二位數', rng => {
      const a = rng.int(100, 999), b = rng.int(11, 99);
      return only(verticalItem(a, '×', b, {
        solution: [`先算 ${a} × ${b % 10}，再算 ${a} × ${Math.floor(b / 10) * 10}。`, `兩個結果相加是 ${a * b}。`],
        mistake: '用十位的數字乘時，忘了它表示幾個十。'
      }));
    }),
    q('d-mul-b3', '算出二位數乘以二位數的積', rng => {
      const a = rng.int(12, 99), b = rng.int(12, 99);
      return only(numberItem(`${a} × ${b} ＝（　　）`, a * b, '', {
        solution: [`${a} × ${b % 10} ＝ ${a * (b % 10)}`, `${a} × ${Math.floor(b / 10) * 10} ＝ ${a * Math.floor(b / 10) * 10}`, `合起來是 ${a * b}。`],
        mistake: '把乘數十位上的數字當成個位來乘。',
        work: 'small'
      }));
    }),
    q('d-mul-a1', '解決等量包裝問題並辨別用不到的資料', rng => {
      const a = rng.int(24, 96), b = rng.int(12, 48), extra = rng.int(2, 9);
      const [thing, unit] = rng.pick([['貼紙', '張'], ['色紙', '張'], ['鉛筆', '枝'], ['彈珠', '顆']]);
      return only(wordItem(`${rng.pick(KIDS)}幫忙整理${thing}。裝有${thing}的盒子有 ${b} 盒，每盒有 ${a} ${unit}。另外還有 ${extra} 個空盒。裝有${thing}的盒子裡共有幾${unit}${thing}？`, a * b, unit, {
        solution: [`每盒 ${a} ${unit}，有 ${b} 盒。空盒裡沒有${thing}。`, `${a} × ${b} ＝ ${a * b}`],
        mistake: '把空盒的數量也算進裝有物品的盒數。'
      }));
    }),
    q('d-mul-a2', '用兩步計算可以使用的座位數', rng => {
      const a = rng.int(20, 40), b = rng.int(12, 30), broken = rng.int(10, 45);
      const place = rng.pick(['禮堂', '活動中心', '表演廳']);
      return only(wordItem(`${place}有 ${b} 排座位，每排 ${a} 個。其中 ${broken} 個座位損壞，不能使用。可以使用的座位有幾個？`, a * b - broken, '個', {
        rubric: twoSteps,
        solution: [`全部有 ${a} × ${b} ＝ ${a * b} 個座位。`, `可以使用的有 ${a * b} － ${broken} ＝ ${a * b - broken} 個。`],
        mistake: '算出全部座位後，忘了減去損壞的座位。'
      }));
    }),
    q('d-mul-d1', '從表中選出每盒數量最多的文具再計算', rng => {
      const names = rng.sample(['鉛筆', '原子筆', '彩色筆', '蠟筆', '粉筆'], 3);
      const counts = rng.sample(range(20, 60), 3);
      const boxes = rng.int(12, 35), most = Math.max(...counts), k = counts.indexOf(most);
      return pictured(table(['物品', '每盒數量'], names.map((n, i) => [n, `${counts[i]} 枝`])), numberItem(`表中記錄每盒文具的數量。${rng.pick(KIDS)}整理了每盒數量最多的文具，共 ${boxes} 盒。共有幾枝？`, most * boxes, '枝', {
        equation: true,
        solution: [`每盒數量最多的是${names[k]}，有 ${most} 枝。`, `${most} × ${boxes} ＝ ${most * boxes} 枝。`],
        mistake: '沒有比較每盒的數量，就選了一種文具來算。',
        work: 'large'
      }));
    }),
    q('d-mul-d2', '從表中合併兩筆資料再計算', rng => {
      const names = rng.sample(['甲區', '乙區', '丙區', '丁區'], 3);
      const counts = rng.sample(range(12, 45), 3), each = rng.int(20, 40);
      return pictured(table(['區域', '箱數'], names.map((n, i) => [n, `${counts[i]} 箱`])), numberItem(`表中記錄三個區域的練習本箱數。每箱有 ${each} 本薄練習本。${names[0]}和${names[1]}的練習本合起來有幾本？`, (counts[0] + counts[1]) * each, '本', {
        equation: true,
        rubric: [
          {points: 4, desc: '用算式或圖示正確表示兩區的數量'},
          {points: 4, desc: '計算正確'},
          {points: 2, desc: '寫出正確的總本數'}
        ],
        accepts: '先合併箱數再相乘，或先分別算出兩區的本數再相加，都可以。',
        solution: [`${names[0]}和${names[1]}共有 ${counts[0]} ＋ ${counts[1]} ＝ ${counts[0] + counts[1]} 箱。`, `${counts[0] + counts[1]} × ${each} ＝ ${(counts[0] + counts[1]) * each} 本。`],
        mistake: '把不需要的第三個區域也加進去。',
        work: 'large'
      }));
    }),
    q('d-mul-r1', '檢查二位數乘法的位值錯誤', rng => {
      const a = rng.int(21, 99), b = until(() => rng.int(21, 99), n => n % 10 !== 0);
      const right = rng.pick([true, false]), tens = Math.floor(b / 10), ones = b % 10;
      const wrong = a * (tens + ones);
      const text = right
        ? `算 ${a} × ${b} 時，可以先算 ${a} × ${ones} 和 ${a} × ${tens * 10}，再把兩個結果加起來。`
        : `算 ${a} × ${b} 時，可以先算 ${a} × ${ones} 和 ${a} × ${tens}，再把兩個結果加起來，答案是 ${wrong}。`;
      return only(claim(rng.pick(KIDS), text, right,
        [`${b} 的十位表示 ${tens * 10}。`, `${a} × ${ones} ＝ ${a * ones}，${a} × ${tens * 10} ＝ ${a * tens * 10}。`, `${a * ones} ＋ ${a * tens * 10} ＝ ${a * b}。`, right ? '所以說得對。' : '所以說得不對，十位要算成幾個十。'],
        '把十位的數字當成個位來乘。'));
    }),
    q('d-mul-r2', '從總數倒推零散的數量', rng => {
      const a = rng.int(12, 35), b = rng.int(12, 35), extra = rng.int(2, 9);
      const [thing, unit] = rng.pick([['鉛筆', '枝'], ['貼紙', '張'], ['色紙', '張'], ['彈珠', '顆']]);
      const total = a * b + extra;
      return only(wordItem(`${rng.pick(KIDS)}有 ${b} 盒${thing}，每盒 ${a} ${unit}，還有一些散裝的。盒裝和散裝合起來共有 ${total} ${unit}。散裝的有幾${unit}？`, extra, unit, {
        rubric: twoSteps,
        solution: [`盒裝的有 ${a} × ${b} ＝ ${a * b} ${unit}。`, `散裝的有 ${total} － ${a * b} ＝ ${extra} ${unit}。`],
        mistake: '用總數減去一盒的數量，忘了先算全部盒裝的數量。'
      }));
    }),
    q('d-mul-r3', '比較兩種排列並說明理由', rng => {
      const v = until(() => ({
        a: rng.int(20, 35),
        b: rng.int(12, 24),
        c: rng.int(20, 35),
        d: rng.int(12, 24)
      }), x => x.a !== x.c && x.b !== x.d &&
        (x.a - x.c) * (x.b - x.d) < 0 &&
        x.a * x.b !== x.c * x.d);
      const {a, b, c, d} = v, first = a * b > c * d;
      return only(choiceItem(`活動中心要排椅子。\n甲方案：每排 ${a} 張，共 ${b} 排。\n乙方案：每排 ${c} 張，共 ${d} 排。\n哪個方案的椅子比較多？圈起來，並說明理由。`, ['甲方案', '乙方案'], [first ? 0 : 1], {
        explain: true,
        solution: [`甲有 ${a} × ${b} ＝ ${a * b} 張。`, `乙有 ${c} × ${d} ＝ ${c * d} 張。`, `所以${first ? '甲' : '乙'}方案比較多。`],
        mistake: '只比較每排的張數，沒有考慮排數。',
        accepts: '算出兩個總數比較，或用其他正確方法說明哪個總數較多，都可以。',
        work: 'large'
      }));
    })
  ];
  return TEMPLATES;
})();

// d-div
const dDiv = (() => {
  const TEMPLATES = [
    q('d-div-b1', '用直式計算整除', rng => {
      const b = rng.int(12, 48), c = rng.int(12, 90), a = b * c;
      return only(verticalItem(a, '÷', b, {
        rubric: [
          {points: 6, desc: '直式計算過程正確'},
          {points: 4, desc: '商和餘數正確'}
        ],
        accepts: '直式過程、商和餘數正確即可；字跡不整齊不扣分。',
        solution: [`${b} × ${c} ＝ ${a}，所以商是 ${c}，餘數是 0。`],
        mistake: '試商後沒有檢查乘積，或忘記寫餘數 0。'
      }));
    }),
    q('d-div-b2', '用直式計算有餘數的除法', rng => {
      const b = rng.int(12, 65), c = rng.int(11, 80), r = rng.int(1, b - 1), a = b * c + r;
      return only(verticalItem(a, '÷', b, {
        rubric: [
          {points: 6, desc: '直式計算過程正確'},
          {points: 4, desc: '商和餘數正確'}
        ],
        accepts: '直式過程、商和餘數正確即可；字跡不整齊不扣分。',
        solution: [`${b} × ${c} ＝ ${b * c}。`, `${a} － ${b * c} ＝ ${r}，商是 ${c}，餘數是 ${r}。`],
        mistake: '餘數還比除數大，就停止計算。'
      }));
    }),
    q('d-div-b3', '求商和餘數', rng => {
      const b = rng.int(11, 39), c = rng.int(10, 80), r = rng.int(1, b - 1), a = b * c + r;
      return only(divItem(`${a} ÷ ${b}，商和餘數各是多少？`, a, b, ['', ''], {
        solution: [`${b} × ${c} ＝ ${b * c}。`, `${a} － ${b * c} ＝ ${r}，所以商是 ${c}，餘數是 ${r}。`],
        mistake: '把商和餘數寫反。',
        work: 'small'
      }));
    }),
    q('d-div-b4', '用直式計算商中間有 0 的除法', rng => {
      const b = rng.int(12, 45), c = 100 + rng.int(1, 9), r = rng.int(0, b - 1), a = b * c + r;
      return only(verticalItem(a, '÷', b, {
        rubric: [
          {points: 6, desc: '直式計算過程正確'},
          {points: 4, desc: '商和餘數正確'}
        ],
        accepts: '直式過程、商和餘數正確即可；字跡不整齊不扣分。',
        solution: [`${b} × ${c} ＝ ${b * c}。`, `${a} － ${b * c} ＝ ${r}，商是 ${c}，餘數是 ${r}。商的十位要寫 0。`],
        mistake: '商的十位不夠除，漏寫 0。'
      }));
    }),
    q('d-div-b5', '求被除數小於除數時的商和餘數', rng => {
      const b = rng.int(20, 99), a = rng.int(10, b - 1);
      return only(divItem(`${a} ÷ ${b}，商和餘數各是多少？`, a, b, ['', ''], {
        solution: [`${a} 比 ${b} 小，不夠分成一組。`, `商是 0，餘數是 ${a}。`],
        mistake: '把被除數和除數交換後再計算。',
        work: 'small'
      }));
    }),
    q('d-div-a1', '用除法解決分裝問題', rng => {
      const b = rng.int(12, 36), c = rng.int(12, 75), r = rng.int(1, b - 1), a = b * c + r;
      const [thing, unit] = rng.pick([['卡片', '張'], ['鉛筆', '枝'], ['色紙', '張'], ['珠子', '顆']]);
      return only(wordItem(`${rng.pick(KIDS)}有 ${a} ${unit}${thing}，每 ${b} ${unit}裝成一包。最多可以裝成幾包？`, c, '包', {
        solution: [`${a} ÷ ${b} ＝ ${c}，餘 ${r}。`, `剩下的 ${r} ${unit}不夠裝一包，可以裝成 ${c} 包。`],
        mistake: '把餘下的物品也算成一整包。'
      }));
    }),
    q('d-div-a2', '依實際情況處理餘數', rng => {
      const b = rng.int(20, 45), c = rng.int(10, 60), r = rng.int(1, b - 1), a = b * c + r;
      const [people, vehicle] = rng.pick([['參觀的學生', '遊覽車'], ['參加活動的人', '接駁車'], ['出遊的人', '巴士']]);
      return only(wordItem(`大型活動結束後，有 ${a} 位${people}要搭車，每輛${vehicle}最多坐 ${b} 人。每個人都要有座位，至少需要幾輛車？`, c + 1, '輛', {
        solution: [`${a} ÷ ${b} ＝ ${c}，餘 ${r}。`, `剩下的 ${r} 人也要坐車，所以需要 ${c + 1} 輛。`],
        mistake: '只寫商，忘記剩下的人也需要座位。'
      }));
    }),
    q('d-div-d1', '從表中選取資料並合併後分裝', rng => {
      const b = rng.int(12, 30), c = rng.int(15, 60), total = b * c;
      const first = rng.int(100, total - 100), second = total - first;
      const names = rng.sample(['故事書', '科學書', '圖畫書', '歷史書'], 3);
      const other = rng.int(100, 800);
      const rows = rng.shuffle([[names[0], `${first} 本`], [names[1], `${second} 本`], [names[2], `${other} 本`]]);
      return pictured(table(['種類', '數量'], rows), numberItem(`把表中的${names[0]}和${names[1]}合起來，每 ${b} 本裝一箱，剛好可以裝幾箱？`, c, '箱', {
        equation: true,
        rubric: twoSteps,
        solution: [`${first} ＋ ${second} ＝ ${total}。`, `${total} ÷ ${b} ＝ ${c}，可以裝 ${c} 箱。`],
        mistake: '把表中三種書都加進去。',
        work: 'large'
      }));
    }),
    q('d-div-d2', '依兩個條件從表中找資料', rng => {
      const b = rng.int(12, 35), c = rng.int(12, 60), total = b * c;
      const names = rng.sample(['向日葵', '牽牛花', '波斯菊', '百日草'], 2);
      const rows = rng.shuffle([
        [names[0], '上午', `${total} 顆`],
        [names[0], '下午', `${rng.int(100, 700)} 顆`],
        [names[1], '上午', `${rng.int(100, 700)} 顆`],
        [names[1], '下午', `${rng.int(100, 700)} 顆`]
      ]);
      return pictured(table(['種類', '時間', '種子數量'], rows), numberItem(`把${names[0]}上午收集的種子，每 ${b} 顆裝一袋，剛好可以裝幾袋？`, c, '袋', {
        equation: true,
        rubric: [
          {points: 5, desc: '選對資料並列出正確算式'},
          {points: 5, desc: '答案正確'}
        ],
        solution: [`找到${names[0]}、上午那一列，有 ${total} 顆。`, `${total} ÷ ${b} ＝ ${c}。`],
        mistake: '只看種類或只看時間，選錯一列。',
        work: 'large'
      }));
    }),
    q('d-div-r1', '檢查餘數是否小於除數', rng => {
      const b = rng.int(12, 49), c = rng.int(12, 70), r = rng.int(0, b - 1), a = b * c + r;
      const right = rng.pick([true, false]);
      const shownC = right ? c : c - 1, shownR = right ? r : r + b;
      return only(claim(rng.pick(KIDS), `${a} ÷ ${b} 的商是 ${shownC}，餘數是 ${shownR}。`, right,
        right
          ? [`${b} × ${c} ＝ ${b * c}，${b * c} ＋ ${r} ＝ ${a}。`, `而且 ${r} 比 ${b} 小，所以說得對。`]
          : [`雖然 ${b} × ${shownC} ＝ ${b * shownC}，${b * shownC} ＋ ${shownR} ＝ ${a}，但是餘數 ${shownR} 不比 ${b} 小。`, `還可以再分一組，商是 ${c}，餘數是 ${r}。`],
        right ? '沒有檢查乘回去的結果，就認為說法不對。' : '只檢查乘回去是否等於被除數，沒有檢查餘數。'));
    }),
    q('d-div-r2', '從分裝結果倒推原有數量', rng => {
      const b = rng.int(12, 65), c = rng.int(12, 80), r = rng.int(1, b - 1), a = b * c + r;
      const [thing, unit] = rng.pick([['卡片', '張'], ['色紙', '張'], ['鉛筆', '枝'], ['珠子', '顆']]);
      return only(numberItem(`${rng.pick(KIDS)}把${thing}每 ${b} ${unit}裝一包，裝了 ${c} 包，還剩 ${r} ${unit}。原來有幾${unit}${thing}？`, a, unit, {
        equation: true,
        rubric: twoSteps,
        solution: [`裝進包裡的有 ${b} × ${c} ＝ ${b * c} ${unit}。`, `再加上剩下的：${b * c} ＋ ${r} ＝ ${a} ${unit}。`],
        mistake: '只算包裡的數量，忘記加上剩下的。',
        work: 'large'
      }));
    }),
    q('d-div-r3', '同時依商和餘數找出除數', rng => {
      const b = rng.int(15, 50), c = rng.int(12, 60), r = rng.int(1, b - 1), a = b * c + r;
      const options = rng.shuffle([b - 2, b - 1, b, b + 1].map(String));
      return only(choiceItem(`${a} 除以哪個數，商是 ${c}，餘數是 ${r}？圈起來，再寫出理由。`, options, [options.indexOf(String(b))], {
        explain: true,
        solution: [`先扣掉餘數：${a} － ${r} ＝ ${b * c}。`, `${b * c} ÷ ${c} ＝ ${b}，而且 ${r} 比 ${b} 小。`],
        mistake: '沒有先扣掉餘數，就用被除數除以商。',
        work: 'small'
      }));
    })
  ];
  return TEMPLATES;
})();

// d-muldiv
const dMuldiv = (() => {
  const TEMPLATES = [
    q('d-muldiv-b1', '用直式計算三位數乘三位數', rng => {
      const a = rng.int(120, 399), b = rng.int(101, 299);
      return only(verticalItem(a, '×', b, {
        solution: [`分別用 ${b} 的個位、十位和百位去乘 ${a}，再把結果相加。`, `${a} × ${b} ＝ ${a * b}`],
        mistake: '用十位或百位的數字乘時，忘了對齊位值。',
        accepts: '直式計算過程和答案正確即可；字跡不整齊不扣分。'
      }));
    }),
    q('d-muldiv-b2', '用直式計算除以三位數', rng => {
      const b = rng.int(101, 399), quotient = rng.int(10, 99), remainder = rng.int(1, b - 1);
      const a = b * quotient + remainder;
      const item = verticalItem(a, '÷', b, {
        solution: [`${b} × ${quotient} ＝ ${b * quotient}。`, `${a} － ${b * quotient} ＝ ${remainder}，餘數比除數小。`],
        mistake: '試商後沒有檢查餘數是否比除數小。',
        accepts: '直式計算過程、商和餘數都正確即可；字跡不整齊不扣分。'
      });
      return only({...item, prompt: `${item.prompt}，請寫出商和餘數。`, response: {...item.response, labels: ['商', '餘數']}});
    }),
    q('d-muldiv-b3', '計算末位有 0 的乘法', rng => {
      const a = rng.int(12, 99) * 10, b = rng.int(12, 99) * 10;
      return only(numberItem(`${a} × ${b} ＝（　　）`, a * b, '', {
        solution: [`先算 ${a / 10} × ${b / 10} ＝ ${a * b / 100}。`, `再乘 100，得到 ${a * b}。`],
        mistake: '兩個乘數末位都有 0，卻只在積的末位補一個 0。',
        work: 'small'
      }));
    }),
    q('d-muldiv-b4', '計算末位有 0 的除法', rng => {
      const b = rng.int(12, 90) * 10, quotient = rng.int(12, 90);
      const remainder = rng.int(1, b / 10 - 1) * 10, a = b * quotient + remainder;
      return only(divItem(`${a} ÷ ${b}，商和餘數各是多少？`, a, b, ['', ''], {
        solution: [`${a / 10} ÷ ${b / 10}，商是 ${quotient}，餘數是 ${remainder / 10}。`, `原來的被除數和除數都是 10 倍，原題的餘數是 ${remainder}。`],
        mistake: '把縮小後的餘數直接當成原題的餘數。',
        work: 'small'
      }));
    }),
    q('d-muldiv-b5', '計算接近一千萬的乘法', rng => {
      const a = rng.int(910, 999), b = rng.int(91, 99) * 10;
      return only(verticalItem(a, '×', b, {
        solution: [`先算 ${a} × ${b / 10} ＝ ${a * (b / 10)}。`, `再乘 10，得到 ${a * b}。`],
        mistake: '乘數末位有 0，計算後忘了乘 10。',
        accepts: '直式計算過程和答案正確即可；字跡不整齊不扣分。'
      }));
    }),
    q('d-muldiv-b6', '練習商中間或末尾有 0 的除法', rng => {
      const b = rng.int(120, 480);
      const quotient = rng.pick([rng.int(101, 109), rng.int(11, 19) * 10]);
      const remainder = rng.int(1, b - 1), a = b * quotient + remainder;
      const item = verticalItem(a, '÷', b, {
        solution: [`${b} × ${quotient} ＝ ${b * quotient}。`, `${a} － ${b * quotient} ＝ ${remainder}，餘數比除數小。`, '直式除到某一位不夠商 1 時，要在商的那一位寫 0。'],
        mistake: '除到某一位不夠商 1 時，漏寫商的 0。',
        accepts: '直式計算過程、商和餘數都正確即可；字跡不整齊不扣分。'
      });
      return only({...item, prompt: `${item.prompt}，請寫出商和餘數。`, response: {...item.response, labels: ['商', '餘數']}});
    }),
    q('d-muldiv-a1', '用乘法解決裝箱問題', rng => {
      const [thing, unit] = rng.pick([['鉛筆', '支'], ['色紙', '張'], ['小貼紙', '張'], ['卡片', '張']]);
      const each = rng.int(120, 250), boxes = rng.int(101, 180);
      return only(wordItem(`文具配送中心收到 ${boxes} 箱${thing}，每箱有 ${each} ${unit}。這些${thing}一共有幾${unit}？`, each * boxes, unit, {
        solution: [`每箱 ${each} ${unit}，共有 ${boxes} 箱。`, `${each} × ${boxes} ＝ ${each * boxes}（${unit}）`],
        mistake: '把每箱的數量和箱數相加。'
      }));
    }),
    q('d-muldiv-a2', '用有餘數的除法解決分裝問題', rng => {
      const [thing, unit] = rng.pick([['貼紙', '張'], ['小包種子', '包'], ['卡片', '張'], ['書籤', '張']]);
      const capacity = rng.int(120, 300), full = rng.int(12, 45), rest = rng.int(1, capacity - 1), total = capacity * full + rest;
      return only(wordItem(`${rng.pick(KIDS)}要把 ${total} ${unit}${thing}裝進箱子，每箱最多裝 ${capacity} ${unit}。至少需要幾箱才能全部裝完？`, full + 1, '箱', {
        solution: [`${total} ÷ ${capacity}，商是 ${full}，餘數是 ${rest}。`, `剩下的 ${rest} ${unit}還需要一箱，所以至少要 ${full + 1} 箱。`],
        mistake: '只寫商，忘了剩下的物品也需要一箱。',
        rubric: twoSteps
      }));
    }),
    q('d-muldiv-a3', '選取需要的數量計算活動材料', rng => {
      const [thing, unit] = rng.pick([['紙卡', '張'], ['貼紙', '張'], ['書籤', '張'], ['小徽章', '個']]);
      const people = rng.int(120, 350), each = rng.int(3, 8), volunteers = rng.int(5, 20);
      return only(wordItem(`活動有 ${people} 位參加者和 ${volunteers} 位工作人員。每位參加者可領 ${each} ${unit}${thing}，工作人員不領。要準備幾${unit}${thing}給參加者？`, people * each, unit, {
        solution: [`只有參加者要領。`, `${people} × ${each} ＝ ${people * each}（${unit}）`],
        mistake: '把工作人員也算進領取的人數。'
      }));
    }),
    q('d-muldiv-d1', '從表中合併指定資料後計算', rng => {
      const names = rng.sample(['星星', '月亮', '小花', '愛心', '動物'], 3);
      const counts = rng.sample(range(110, 250), 3), each = rng.int(120, 220);
      return pictured(table(['圖案', '箱數'], names.map((n, i) => [n, `${counts[i]} 箱`])),
        numberItem(`表中每箱都有 ${each} 包小貼紙。${names[0]}和${names[1]}圖案的小貼紙合起來有幾包？`, (counts[0] + counts[1]) * each, '包', {
          equation: true,
          solution: [`${counts[0]} ＋ ${counts[1]} ＝ ${counts[0] + counts[1]}（箱）`, `${counts[0] + counts[1]} × ${each} ＝ ${(counts[0] + counts[1]) * each}（包）`],
          mistake: '把表中三種圖案的箱數都加進去。',
          rubric: twoSteps,
          work: 'large'
        }));
    }),
    q('d-muldiv-d2', '從表中依兩個條件選取資料', rng => {
      const places = rng.sample(['東園', '西園', '南園', '北園'], 2);
      const values = rng.sample(range(120, 260), 4), each = rng.int(110, 190);
      return pictured(table(['地點', '上午箱數', '下午箱數'], [
        [places[0], values[0], values[1]],
        [places[1], values[2], values[3]]
      ]), numberItem(`表中記錄各園採收小番茄的箱數，每箱都裝 ${each} 顆。${places[1]}下午採收幾顆？`, values[3] * each, '顆', {
        equation: true,
        solution: [`找到${places[1]}和下午交會的 ${values[3]} 箱。`, `${values[3]} × ${each} ＝ ${values[3] * each}（顆）`],
        mistake: '只看地點或只看上午、下午，選錯箱數。',
        work: 'large'
      }));
    }),
    q('d-muldiv-r1', '檢查末位有 0 的乘法錯誤', rng => {
      const a = rng.int(12, 75) * 10, b = rng.int(12, 75) * 10, right = rng.pick([true, false]);
      const product = a * b, wrong = product / 10;
      return only(claim(rng.pick(KIDS), `${a} × ${b} ＝ ${right ? product : wrong}。`, right,
        [`${a / 10} × ${b / 10} ＝ ${product / 100}。`, `兩個乘數各是前面算式的 10 倍，積是 ${product}。`, right ? '說得對。' : '少乘了一個 10，說得不對。'],
        '計算時少乘了一個 10。'));
    }),
    q('d-muldiv-r2', '依分裝結果倒推原來的數量', rng => {
      const [thing, unit] = rng.pick([['鉛筆', '支'], ['書籤', '張'], ['貼紙', '張'], ['卡片', '張']]);
      const each = rng.int(120, 350), boxes = rng.int(12, 65), remainder = rng.int(1, each - 1);
      return only(numberItem(`每箱裝 ${each} ${unit}${thing}，裝滿 ${boxes} 箱後還剩 ${remainder} ${unit}。原來有幾${unit}${thing}？`, each * boxes + remainder, unit, {
        equation: true,
        solution: [`箱子裡有 ${each} × ${boxes} ＝ ${each * boxes}（${unit}）。`, `再加上剩下的：${each * boxes} ＋ ${remainder} ＝ ${each * boxes + remainder}（${unit}）。`],
        mistake: '只算箱子裡的數量，忘了加上剩下的。',
        rubric: twoSteps,
        work: 'large'
      }));
    }),
    q('d-muldiv-r3', '比較兩種裝運方案', rng => {
      const v = until(() => {
        const a = rng.int(12, 30), b = rng.int(110, 220);
        const c = a + rng.int(1, 8), d = b - rng.int(10, 60);
        return {a, b, c, d};
      }, x => x.d >= 100 && x.a * x.b !== x.c * x.d);
      const {a, b, c, d} = v, first = a * b > c * d;
      return only(choiceItem(`兩種方案都用車運輕巧的小包裹。\n甲方案用 ${a} 輛車，每輛載 ${b} 個；乙方案用 ${c} 輛車，每輛載 ${d} 個。哪個方案載得較多？圈起來，再說明理由。`, ['甲方案', '乙方案'], [first ? 0 : 1], {
        explain: true,
        solution: [`甲方案：${a} × ${b} ＝ ${a * b}（個）。`, `乙方案：${c} × ${d} ＝ ${c * d}（個）。`, `${first ? '甲' : '乙'}方案載得較多。`],
        mistake: '只比較車數，沒有同時考慮每輛車載的數量。',
        accepts: '寫出兩個方案的總數並比較，或用其他正確方法說明，都可以。',
        work: 'large'
      }));
    })
  ];
  return TEMPLATES;
})();

// d-mix
const dMix = (() => {
  const TEMPLATES = [
    q('d-mix-b1', '先乘除再加減', rng => {
      const a = rng.int(20, 200), b = rng.int(3, 30), c = rng.int(2, 9);
      return only(numberItem(`${a} ＋ ${b} × ${c} ＝（　　）`, a + b * c, '', {
        solution: [`先算 ${b} × ${c} ＝ ${b * c}。`, `再算 ${a} ＋ ${b * c} ＝ ${a + b * c}。`],
        mistake: '先算加法，再乘以後面的數。',
        work: 'small'
      }));
    }),

    q('d-mix-b2', '先算括號內的加法', rng => {
      const a = rng.int(12, 100), b = rng.int(3, 50), c = rng.int(2, 9);
      return only(numberItem(`（${a} ＋ ${b}）× ${c} ＝（　　）`, (a + b) * c, '', {
        solution: [`先算括號內：${a} ＋ ${b} ＝ ${a + b}。`, `${a + b} × ${c} ＝ ${(a + b) * c}。`],
        mistake: '沒有先算括號內的加法。',
        work: 'small'
      }));
    }),

    q('d-mix-b3', '依照由左往右的順序計算', rng => {
      const a = rng.int(3, 30), c = rng.int(2, 5), b = c * rng.int(2, 4);
      return only(numberItem(`${a * b * c} ÷ ${b} ÷ ${c} ＝（　　）`, a, '', {
        solution: [`由左往右算：${a * b * c} ÷ ${b} ＝ ${a * c}。`, `${a * c} ÷ ${c} ＝ ${a}。`],
        mistake: '先算右邊的除法。',
        work: 'small'
      }));
    }),

    q('d-mix-b4', '先算括號內的減法', rng => {
      const b = rng.int(5, 60), difference = rng.int(5, 80);
      const a = b + difference, c = rng.int(2, 9);
      return only(numberItem(`（${a} － ${b}）× ${c} ＝（　　）`, difference * c, '', {
        solution: [`先算括號內：${a} － ${b} ＝ ${difference}。`, `${difference} × ${c} ＝ ${difference * c}。`],
        mistake: '沒有先算括號內的減法。',
        work: 'small'
      }));
    }),

    q('d-mix-b5', '先除再加減', rng => {
      const divisor = rng.int(2, 9), quotient = rng.int(5, 50);
      const add = rng.pick([true, false]), other = rng.int(2, add ? 80 : quotient - 1);
      const dividend = divisor * quotient;
      const value = add ? quotient + other : quotient - other;
      const sign = add ? '＋' : '－';
      return only(numberItem(`${dividend} ÷ ${divisor} ${sign} ${other} ＝（　　）`, value, '', {
        solution: [`先算 ${dividend} ÷ ${divisor} ＝ ${quotient}。`, `${quotient} ${sign} ${other} ＝ ${value}。`],
        mistake: `先算 ${divisor} ${sign} ${other}，沒有先算除法。`,
        work: 'small'
      }));
    }),

    q('d-mix-a1', '用兩步驟計算剩下的物品', rng => {
      const boxes = rng.int(5, 20), perBox = rng.pick([10, 12, 20, 24, 30]);
      const [thing, unit] = rng.pick([['鉛筆', '支'], ['色紙', '張'], ['貼紙', '張'], ['彈珠', '顆']]);
      const used = rng.int(2, Math.min(boxes * perBox - 1, 80));
      const helpers = rng.int(2, 8);
      return only(wordItem(`${rng.pick(KIDS)}和另外 ${helpers} 位同學一起整理 ${boxes} 盒${thing}，每盒有 ${perBox} ${unit}。送出 ${used} ${unit}後，還剩幾${unit}？`, boxes * perBox - used, unit, {
        solution: [`原有 ${boxes} × ${perBox} ＝ ${boxes * perBox} ${unit}。`, `${boxes} × ${perBox} － ${used} ＝ ${boxes * perBox - used}。`],
        mistake: '用一盒的數量減去送出的數量。'
      }));
    }),

    q('d-mix-a2', '先合併數量再平均分配', rng => {
      const groups = rng.int(2, 9), each = rng.int(12, 60);
      const first = rng.int(1, groups * each - 1), second = groups * each - first;
      const [thing, unit] = rng.pick([['樹苗', '棵'], ['花苗', '棵'], ['盆栽', '盆'], ['種子', '顆']]);
      return only(wordItem(`校園綠化活動準備了 ${first} ${unit}${thing}，又準備了 ${second} ${unit}。平均分給 ${groups} 班，每班分到幾${unit}？`, each, unit, {
        solution: [`先合起來：${first} ＋ ${second} ＝ ${groups * each}。`, `（${first} ＋ ${second}）÷ ${groups} ＝ ${each}。`],
        mistake: '只把其中一次準備的數量拿來平分。'
      }));
    }),

    q('d-mix-d1', '依條件從表中選出兩項資料並計算', rng => {
      const names = rng.sample(['故事書', '科學書', '圖畫書', '歷史書', '自然書'], 4);
      const threshold = rng.pick([40, 50, 60, 70]);
      const counts = until(
        () => rng.shuffle([
          rng.int(threshold + 1, threshold + 50),
          rng.int(threshold + 1, threshold + 50),
          rng.int(10, threshold),
          rng.int(10, threshold)
        ]),
        v => new Set(v).size === 4
      );
      const selected = counts.filter(n => n > threshold);
      const days = rng.int(2, 6);
      return pictured(
        table(['類別', ...names], [['每天借出', ...counts.map(n => `${n} 本`)]]),
        numberItem(`表中是圖書館每天借出的書，每一類書每天借出的本數都和表中一樣。每天借出超過 ${threshold} 本的類別，在 ${days} 天共借出幾本？`, (selected[0] + selected[1]) * days, '本', {
          equation: true,
          solution: [`每天借出超過 ${threshold} 本的兩類，各借出 ${selected[0]} 本和 ${selected[1]} 本。`, `（${selected[0]} ＋ ${selected[1]}）× ${days} ＝ ${(selected[0] + selected[1]) * days}。`],
          mistake: '把沒有超過指定本數的類別也加進去。',
          work: 'large'
        })
      );
    }),

    q('d-mix-d2', '依照兩個條件從表中取資料', rng => {
      const names = rng.sample(['甲班', '乙班', '丙班', '丁班'], 4);
      const values = until(
        () => names.map(() => [rng.int(20, 100), rng.int(20, 100)]),
        v => new Set(v.flat()).size === 8 && v[0][1] + v[1][1] > v[2][1]
      );
      return pictured(
        table(['班級', '上午', '下午'], names.map((n, i) => [n, `${values[i][0]} 本`, `${values[i][1]} 本`])),
        numberItem(`表中是各班整理書籍的本數。${names[0]}和${names[1]}下午整理的書合起來，比${names[2]}下午整理的書多幾本？`, values[0][1] + values[1][1] - values[2][1], '本', {
          equation: true,
          solution: [`先合計前兩班下午整理的本數：${values[0][1]} ＋ ${values[1][1]} ＝ ${values[0][1] + values[1][1]}。`, `${values[0][1] + values[1][1]} － ${values[2][1]} ＝ ${values[0][1] + values[1][1] - values[2][1]}。`],
          mistake: '看錯時段，使用上午的數量。',
          work: 'large'
        })
      );
    }),

    q('d-mix-r1', '判斷先乘後加的算法', rng => {
      const a = rng.int(10, 80), b = rng.int(2, 20), c = rng.int(2, 9);
      const right = rng.pick([true, false]);
      const text = right
        ? `${a} ＋ ${b} × ${c} 要先算乘法，答案是 ${a + b * c}。`
        : `${a} ＋ ${b} × ${c} 要先算加法，答案是 ${(a + b) * c}。`;
      return only(claim(
        rng.pick(KIDS),
        text,
        right,
        ['這個算式有加法和乘法，要先算乘法。', `${a} ＋ ${b} × ${c} ＝ ${a + b * c}。`, right ? '所以說得對。' : '所以先算加法的說法不對。'],
        '以為所有算式都要由左往右算。'
      ));
    }),

    q('d-mix-r2', '從結果倒推被遮住的數', rng => {
      const x = rng.int(10, 100), b = rng.int(2, 40), c = rng.int(2, 9);
      return only(numberItem(`□ ＋ ${b} × ${c} ＝ ${x + b * c}，□是多少？`, x, '', {
        solution: [`先算 ${b} × ${c} ＝ ${b * c}。`, `□ 是 ${x + b * c} － ${b * c} ＝ ${x}。`],
        mistake: '先用總數減去乘號前面的數，沒有先算乘法。',
        work: 'small'
      }));
    }),

    q('d-mix-r3', '比較兩個材料準備方案', rng => {
      const more = rng.pick([true, false]);
      const {a, b, c, d} = until(
        () => ({
          a: rng.int(12, 30),
          b: rng.int(3, 8),
          c: rng.int(3, 6),
          d: rng.int(10, 40)
        }),
        v => v.d !== v.b && v.d !== v.b * v.c && (v.b * v.c > v.d) === more
      );
      const first = (a + b) * c, second = a * c + d;
      const options = ['甲方案', '乙方案', '一樣多'];
      const answer = first > second ? 0 : 1;
      return only(choiceItem(
        `${rng.pick(KIDS)}要準備紙張。甲方案準備 ${c} 份，每份有 ${a} 張白紙和 ${b} 張色紙。乙方案準備 ${c} 份，每份有 ${a} 張白紙，全部另外再放 ${d} 張色紙。哪個方案用的紙比較多？`,
        options,
        [answer],
        {
          explain: true,
          solution: [`甲用（${a} ＋ ${b}）× ${c} ＝ ${first} 張。`, `乙用 ${a} × ${c} ＋ ${d} ＝ ${second} 張。`, `${first > second ? first : second} 比 ${first > second ? second : first} 多，所以${options[answer]}用的紙比較多。`],
          mistake: '把乙方案另外放的色紙誤認為每份都放這麼多。',
          work: 'small'
        }
      ));
    })
  ];
  return TEMPLATES;
})();

// d-twostep: N-4-3, exactly two steps and both of them × or ÷. Division is by one or two digits, always exact.
const dTwostep = (() => {
  const ACCEPTS = '分兩步寫，或寫成一個算式都可以；畫圖說明也可以。';
  const word = (prompt, value, unit, solution, mistake) => only(wordItem(prompt, value, unit, {rubric: twoSteps, accepts: ACCEPTS, solution, mistake}));
  const read = (figure, prompt, value, unit, solution, mistake) => pictured(figure, numberItem(prompt, value, unit, {equation: true, rubric: twoSteps, accepts: ACCEPTS, work: 'large', solution, mistake}));
  const SHEETS = [['色紙', '張'], ['貼紙', '張'], ['圖卡', '張'], ['鉛筆', '支'], ['蠟筆', '支']];
  const priced = rng => rng.pick([['鉛筆', '支', 5, 15], ['筆記本', '本', 15, 40], ['橡皮擦', '個', 8, 20], ['資料夾', '個', 10, 30], ['原子筆', '支', 10, 25]]);
  // Neither number of things is a multiple of the other, so the price of one is needed.
  const counts = (rng, top) => until(() => [rng.int(3, 12), rng.int(4, top)], ([m, k]) => m % k && k % m);
  return [
    q('d-twostep-b1', '先乘再除：求總數，再平分', rng => {
      const [thing, unit] = rng.pick(SHEETS);
      const [each, boxes, people] = until(() => [rng.pick([10, 12, 15, 18, 20, 24]), rng.int(2, 9), rng.int(3, 9)], ([a, b, c]) => a * b % c === 0 && b !== c);
      const all = each * boxes;
      return word(`有 ${boxes} 盒${thing}，每盒 ${each} ${unit}。全部平分給 ${people} 人，剛好分完。每人分到幾${unit}？`, all / people, unit,
        [`先算總數：${each} × ${boxes} ＝ ${all}。`, `每人分到：${all} ÷ ${people} ＝ ${all / people}。`], '只把一盒的數量平分給所有人。');
    }),
    q('d-twostep-b2', '連除：平分兩次', rng => {
      const [thing, unit] = rng.pick(SHEETS), [classes, groups] = until(() => [rng.int(2, 6), rng.int(3, 8)], ([a, b]) => a !== b), each = rng.int(4, 15), one = groups * each, all = one * classes;
      return word(`${all} ${unit}${thing}平分給 ${classes} 班，每班再平分給 ${groups} 組，都剛好分完。每組分到幾${unit}？`, each, unit,
        [`每班分到：${all} ÷ ${classes} ＝ ${one}。`, `每組分到：${one} ÷ ${groups} ＝ ${each}。`], '算出每班的數量就停下來，沒有再平分給各組。');
    }),
    q('d-twostep-b3', '先除再乘：求一包，再求幾包', rng => {
      const [thing, unit] = rng.pick(SHEETS), packs = rng.int(6, 12), each = rng.int(6, 24), some = rng.int(2, packs - 2), all = packs * each;
      return word(`${all} ${unit}${thing}平均裝成 ${packs} 包，剛好裝完。其中 ${some} 包一共有幾${unit}？`, each * some, unit,
        [`一包有：${all} ÷ ${packs} ＝ ${each}。`, `${some} 包有：${each} × ${some} ＝ ${each * some}。`], '只算出一包的數量，沒有再算幾包。');
    }),
    q('d-twostep-a1', '先乘再除：換成另一種盒子裝', rng => {
      const [thing, unit, sizes] = rng.pick([['雞蛋', '顆', [6, 10, 12, 18, 20, 24, 30]], ['月餅', '個', [6, 8, 9, 10, 12, 16]], ['蘋果', '顆', [6, 8, 9, 12, 15, 18, 20]], ['蛋塔', '個', [4, 6, 8, 9, 10, 12]], ['乒乓球', '顆', [6, 8, 10, 12, 20, 24, 36]]]);
      const [from, boxes, to] = until(() => [rng.pick(sizes), rng.int(4, 25), rng.pick(sizes)], ([a, b, c]) => a !== c && b !== c && a * b % c === 0 && a * b / c > 1), all = from * boxes;
      return word(`有 ${boxes} 盒${thing}，每盒 ${from} ${unit}。全部改用另一種盒子，每盒裝 ${to} ${unit}，剛好裝完。改裝後有幾盒？`, all / to, '盒',
        [`先算總數：${from} × ${boxes} ＝ ${all}。`, `改裝後有：${all} ÷ ${to} ＝ ${all / to}。`], '沒有先算總數，直接用兩種盒子裝的數量來除。');
    }),
    q('d-twostep-a2', '連除：先裝盒，再裝箱', rng => {
      const [thing, unit, sizes] = rng.pick([['餅乾', '片', [8, 10, 12, 15, 20]], ['肥皂', '塊', [3, 4, 5, 6]], ['鉛筆', '支', [10, 12, 20, 24]], ['果凍', '個', [6, 8, 10, 12]], ['粉筆', '支', [12, 20, 24, 30]]]);
      const [box, carton, cartons] = until(() => [rng.pick(sizes), rng.pick([4, 5, 6, 8, 10, 12]), rng.int(3, 18)], ([a, b, c]) => a * b * c <= 5000 && a !== b), boxes = carton * cartons, all = box * boxes;
      return word(`工廠把 ${all} ${unit}${thing}裝盒，每盒 ${box} ${unit}。再把盒子裝箱，每箱 ${carton} 盒，兩次都剛好裝完。一共裝成幾箱？`, cartons, '箱',
        [`先算盒數：${all} ÷ ${box} ＝ ${boxes}。`, `再算箱數：${boxes} ÷ ${carton} ＝ ${cartons}。`], '把算出來的盒數當成箱數。');
    }),
    q('d-twostep-a3', '先除再乘：先求一個的價錢', rng => {
      const [thing, unit, low, high] = priced(rng), [had, want] = counts(rng, 25), one = rng.int(low, high), paid = had * one;
      return word(`買 ${had} ${unit}同樣的${thing}要 ${paid} 元。照這樣的價錢，買 ${want} ${unit}要幾元？`, one * want, '元',
        [`一${unit}要：${paid} ÷ ${had} ＝ ${one}。`, `${want} ${unit}要：${one} × ${want} ＝ ${one * want}。`], `把 ${had} ${unit}的價錢當成一${unit}的價錢。`);
    }),
    q('d-twostep-a4', '連除：先平分，再分裝', rng => {
      const [thing, unit, sizes] = rng.pick([['種子', '顆', [5, 6, 8, 10, 12]], ['圖卡', '張', [6, 8, 9, 12]], ['積木', '個', [8, 10, 12, 15]], ['彈珠', '顆', [6, 8, 10, 12, 15]]]);
      const [classes, pack, packs] = until(() => [rng.int(3, 12), rng.pick(sizes), rng.int(3, 14)], ([a, b, c]) => a !== b && b !== c && a !== c), one = pack * packs, all = classes * one;
      return word(`學校把 ${all} ${unit}${thing}平分給 ${classes} 班。每班把分到的${thing}每 ${pack} ${unit}裝一包，都剛好裝完。每班裝成幾包？`, packs, '包',
        [`每班分到：${all} ÷ ${classes} ＝ ${one}。`, `每班的包數：${one} ÷ ${pack} ＝ ${packs}。`], '把全校的數量直接分裝，算成全校的包數。');
    }),
    q('d-twostep-d1', '從表中選出一種用品，先裝包再平分', rng => {
      const things = rng.sample(SHEETS, 4), i = rng.int(0, 3);
      const {rows, classes} = until(() => ({rows: things.map(() => [rng.pick([6, 8, 10, 12, 15, 18, 20, 24]), rng.int(12, 72)]), classes: rng.int(3, 12)}),
        ({rows: r, classes: c}) => new Set(r.map(x => x[0])).size === 4 && new Set(r.map(x => x[0] * x[1])).size === 4 && r[i][1] % c === 0 && r[i][1] / c > 1 && r[i][0] !== c && r.every(x => x[0] * x[1] <= 1200));
      const [thing, unit] = things[i], [pack, packs] = rows[i], all = pack * packs;
      return read(table(['用品', '全部的數量', '每包要裝的數量'], things.map(([name, u], k) => [name, `${rows[k][0] * rows[k][1]} ${u}`, `${rows[k][0]} ${u}`])),
        `把全部的${thing}照表中的數量裝包，再把裝好的包平分給 ${classes} 班，都剛好分完。每班分到幾包${thing}？`, packs / classes, '包',
        [`一共裝成：${all} ÷ ${pack} ＝ ${packs}。`, `每班分到：${packs} ÷ ${classes} ＝ ${packs / classes}。`], '看錯一列，用了別種用品的數量。');
    }),
    q('d-twostep-d2', '從表中選出一種用量，先求一份再求幾份', rng => {
      const foods = rng.sample([['鬆餅', 30, 60], ['蛋糕', 40, 80], ['蔥油餅', 60, 95], ['小饅頭', 25, 45], ['銅鑼燒', 20, 40]], 4), i = rng.int(0, 3), [had, want] = counts(rng, 20);
      const rows = until(() => foods.map(([, low, high], k) => [k === i ? had : rng.int(3, 12), rng.int(low, high)]), r => new Set(r.map(x => x[0])).size === 4 && new Set(r.map(x => x[1])).size === 4 && new Set(r.map(x => x[0] * x[1])).size === 4);
      const [food] = foods[i], one = rows[i][1], used = had * one;
      return read(table(['點心', '做的份數', '用掉的麵粉'], foods.map(([name], k) => [name, `${rows[k][0]} 份`, `${rows[k][0] * rows[k][1]} 公克`])),
        `同一種點心，每份用的麵粉一樣多。照表中的用量，做 ${want} 份${food}要用幾公克麵粉？`, one * want, '公克',
        [`一份${food}用：${used} ÷ ${had} ＝ ${one}。`, `${want} 份用：${one} × ${want} ＝ ${one * want}。`], '把表中全部的用量當成一份的用量。');
    }),
    q('d-twostep-r1', '檢查第二步用的是不是對的數量', rng => {
      const [thing, unit] = rng.pick([['故事書', '本'], ['跳繩', '條'], ['毽子', '個'], ['抹布', '條']]);
      const [grades, classes, one] = until(() => [rng.int(3, 6), rng.int(4, 9), rng.int(24, 144)], ([a, b, c]) => a !== b && c % a === 0 && c % b === 0 && c / a > 2 && c / b > 2);
      const all = one * grades, right = rng.pick([true, false]), by = right ? classes : grades;
      return only(choiceItem(`${all} ${unit}${thing}平分給 ${grades} 個年級，每個年級再平分給 ${classes} 個班，都剛好分完。${rng.pick(KIDS)}這樣算每個班分到幾${unit}：\n先算 ${all} ÷ ${grades} ＝ ${one}，再算 ${one} ÷ ${by} ＝ ${one / by}。\n這樣算對嗎？圈起來，再寫出理由。`, ['對', '不對'], [right ? 0 : 1], {
        explain: true, work: 'small', accepts: '寫字、寫算式或畫圖說明都可以。',
        solution: [`每個年級分到：${all} ÷ ${grades} ＝ ${one}。`, `每個年級有 ${classes} 個班，所以每個班分到：${one} ÷ ${classes} ＝ ${one / classes}。`, right ? '兩步都對。' : `第二步除以 ${grades}，用成了年級的個數，所以不對。`],
        mistake: '只檢查除法有沒有算對，沒有想第二步除的是什麼。'}));
    }),
    q('d-twostep-r2', '選出符合題意的算式', rng => {
      const [thing, unit] = rng.pick([['集點貼紙', '張'], ['閱讀點數', '點'], ['愛心點數', '點']]), prize = rng.pick([['獎品', '份'], ['禮物', '份'], ['童書', '本']]);
      const [low, high, prizes] = until(() => [rng.pick([5, 6, 8, 10, 12, 15]), rng.pick([4, 5, 6, 8, 10]), rng.int(3, 15)], ([a, b]) => a !== b), all = low * high * prizes;
      const right = `${all} ÷ ${low} ÷ ${high}`, options = rng.shuffle([right, `${all} ÷ ${low} × ${high}`, `${all} ÷ ${high} × ${low}`]);
      return only(choiceItem(`全班一共有 ${all} ${unit}${thing}，每 ${low} ${unit}換一枚獎章，每 ${high} 枚獎章換一${prize[1]}${prize[0]}，都剛好換完。哪個算式可以算出換到幾${prize[1]}${prize[0]}？圈起來，再寫出第一步算的是什麼。`, options, [options.indexOf(right)], {
        explain: true, work: 'small', accepts: '第一步寫出算的是獎章的數量就可以。',
        solution: [`第一步 ${all} ÷ ${low} ＝ ${all / low}，算的是獎章有幾枚。`, `每 ${high} 枚獎章換一${prize[1]}，所以是 ${right}。`], mistake: `換${prize[0]}時用乘的，沒有想到${prize[0]}會比獎章少。`}));
    }, ['N-4-3', 'R-4-1']),
    q('d-twostep-r3', '由分到的數量倒推有幾包', rng => {
      const [thing, unit] = rng.pick(SHEETS);
      const [got, people, pack] = until(() => [rng.int(3, 15), rng.int(12, 30), rng.pick([10, 12, 15, 18, 20, 24, 25, 30, 36, 40])], ([a, b, c]) => a * b % c === 0 && a * b / c > 1 && b !== c && a !== c), all = got * people;
      return word(`老師把幾包${thing}拆開，全部平分給 ${people} 位小朋友。每位剛好分到 ${got} ${unit}，每包有 ${pack} ${unit}。老師拆了幾包？`, all / pack, '包',
        [`全部有：${got} × ${people} ＝ ${all}。`, `拆了：${all} ÷ ${pack} ＝ ${all / pack}。`], '用一包的數量除以每位分到的數量。');
    })
  ];
})();

// d-simple
const dSimple = (() => {
  const TEMPLATES = [
    q('d-simple-b1', '交換加數的順序湊整百', rng => {
      const a = rng.int(12, 88), b = rng.int(11, 89), c = 100 - a;
      return only(numberItem(`${a} ＋ ${b} ＋ ${c} ＝（　　）`, 100 + b, '', {
        solution: [`先算 ${a} ＋ ${c} ＝ 100。`, `100 ＋ ${b} ＝ ${100 + b}。`],
        mistake: '交換順序時漏加中間的數。',
        work: 'small'
      }));
    }),

    q('d-simple-b2', '把連減改成減去兩數的和', rng => {
      const a = rng.int(5, 20) * 1000, b = rng.int(12, 88) * 10, c = 1000 - b;
      return only(numberItem(`${a} － ${b} － ${c} ＝（　　）`, a - 1000, '', {
        solution: [`先算 ${b} ＋ ${c} ＝ 1000。`, `${a} － 1000 ＝ ${a - 1000}。`],
        mistake: '把連續減去兩個數，誤認成減去兩數的差。',
        work: 'small'
      }));
    }),

    q('d-simple-b3', '改變先乘的兩數，簡化連乘', rng => {
      const a = rng.int(11, 29), b = rng.pick([4, 8, 12, 16, 20]), c = 25;
      return only(numberItem(`${a} × ${b} × ${c} ＝（　　）`, a * b * c, '', {
        solution: [`先算 ${b} × ${c} ＝ ${b * c}。`, `${a} × ${b * c} ＝ ${a * b * c}。`],
        mistake: '改變先乘的兩數後，漏乘另一個數。',
        work: 'small'
      }));
    }),

    q('d-simple-b4', '先合併加數簡化加減混合計算', rng => {
      const a = rng.int(2, 8) * 100, b = rng.int(12, 88), c = 100 - b;
      return only(numberItem(`${a} ＋ ${b} － ${c} ＋ ${c} ＝（　　）`, a + b, '', {
        solution: [`減去 ${c} 再加回 ${c}，數量不變。`, `${a} ＋ ${b} ＝ ${a + b}。`],
        mistake: '只減去後面的數，忘記再加回來。',
        work: 'small'
      }));
    }),

    q('d-simple-a1', '用湊整百計算三批物品的總數', rng => {
      const a = rng.int(12, 88), b = rng.int(21, 179), c = 100 - a;
      const [thing, unit] = rng.pick([['書', '本'], ['樹苗', '棵'], ['紙盒', '個'], ['花苗', '株']]);
      return only(wordItem(`學校分三批收到${thing}，分別是 ${a} ${unit}、${b} ${unit}和 ${c} ${unit}。學校有 ${rng.int(4, 12)} 個班級。一共收到幾${unit}${thing}？`, 100 + b, unit, {
        solution: [`第一批和第三批合起來是 ${a} ＋ ${c} ＝ 100 ${unit}。`, `再加第二批，100 ＋ ${b} ＝ ${100 + b} ${unit}。`],
        mistake: '把班級數也加進收到的數量。'
      }));
    }),

    q('d-simple-a2', '用連減的規律計算剩餘數量', rng => {
      const start = rng.int(3, 15) * 1000, a = rng.int(12, 88) * 10, b = 1000 - a;
      const [place, thing, unit, action] = rng.pick([
        ['圖書館', '書', '本', '借出'],
        ['大型倉庫', '紙箱', '個', '送出'],
        ['苗圃', '樹苗', '棵', '運出'],
        ['大型體育館', '活動椅', '張', '搬出']
      ]);
      return only(wordItem(`${place}原有 ${start} ${unit}${thing}，上午${action} ${a} ${unit}，下午${action} ${b} ${unit}。還剩幾${unit}？`, start - 1000, unit, {
        solution: [`上午和下午共${action} ${a} ＋ ${b} ＝ 1000 ${unit}。`, `${start} － 1000 ＝ ${start - 1000} ${unit}。`],
        mistake: '只減去其中一批的數量。'
      }));
    }),

    q('d-simple-d1', '從表中分類合併，再比較數量', rng => {
      const names = rng.sample(['故事書', '科學書', '圖畫書', '歷史書', '自然書', '童詩集'], 4);
      const a = rng.int(20, 80), b = 100 - a;
      const c = rng.int(60, 140), d = rng.int(60, 140);
      const rows = rng.shuffle([
        [names[0], '低年級', `${a} 本`],
        [names[1], '低年級', `${b} 本`],
        [names[2], '高年級', `${c} 本`],
        [names[3], '高年級', `${d} 本`]
      ]);
      return pictured(table(['種類', '用途', '數量'], rows), numberItem(
        '表中記錄圖書館準備的書。低年級的書合起來比高年級少幾本？請列式。',
        c + d - 100, '本', {
          equation: true,
          rubric: [
            {points: 4, desc: '依用途選對資料'},
            {points: 3, desc: '列式與計算正確'},
            {points: 3, desc: '答案正確'}
          ],
          solution: [`低年級：${a} ＋ ${b} ＝ 100 本。`, `高年級：${c} ＋ ${d} ＝ ${c + d} 本。`, `${c + d} － 100 ＝ ${c + d - 100} 本。`],
          mistake: '只比較各年級其中一種書的數量。',
          work: 'large'
        }
      ));
    }),

    q('d-simple-d2', '從表中選取時段資料並比較合計', rng => {
      const names = rng.sample(['紅隊', '藍隊', '綠隊', '黃隊'], 2);
      const a = rng.int(30, 70) * 10, b = 1000 - a;
      const c = rng.int(55, 75) * 10, d = rng.int(55, 75) * 10;
      const rows = rng.shuffle([
        [names[0], '上午', `${a} 公尺`],
        [names[0], '下午', `${c} 公尺`],
        [names[1], '上午', `${b} 公尺`],
        [names[1], '下午', `${d} 公尺`]
      ]);
      return pictured(table(['隊伍', '時段', '步行距離'], rows), numberItem(
        '表中記錄兩隊各時段的步行距離。上午兩隊合計比下午兩隊合計少幾公尺？請列式。',
        c + d - 1000, '公尺', {
          equation: true,
          rubric: [
            {points: 4, desc: '依時段選對資料'},
            {points: 3, desc: '列式與計算正確'},
            {points: 3, desc: '答案正確'}
          ],
          solution: [`上午合計：${a} ＋ ${b} ＝ 1000 公尺。`, `下午合計：${c} ＋ ${d} ＝ ${c + d} 公尺。`, `${c + d} － 1000 ＝ ${c + d - 1000} 公尺。`],
          mistake: '只比較同一隊上午和下午的距離。',
          work: 'large'
        }
      ));
    }),

    q('d-simple-r1', '判斷連減換序時的常見錯誤', rng => {
      const a = rng.int(3, 15) * 1000, b = rng.int(51, 88) * 10, c = 1000 - b;
      const right = rng.pick([true, false]);
      const text = right
        ? `${a} － ${b} － ${c} 可以先算 ${b} ＋ ${c}，再用 ${a} 減去這個和。`
        : `${a} － ${b} － ${c} 可以改成 ${a} －（${b} － ${c}）。`;
      return only(claim(rng.pick(KIDS), text, right, [
        '連續減去兩個數，就是減去這兩個數的和。',
        `${a} －（${b} ＋ ${c}）＝ ${a - 1000}。`,
        right ? '先把兩個減數相加，結果不變。' : '括號裡用減法，減去的數量就改變了。'
      ], right ? '誤以為先把兩個減數相加會改變結果。' : '把連續減去兩個數，誤認成減去兩數的差。'));
    }),

    q('d-simple-r2', '倒推連減算式中的未知數', rng => {
      const start = rng.int(4, 15) * 1000, a = rng.int(12, 88) * 10, missing = 1000 - a;
      return only(numberItem(`${start} － ${a} － □ ＝ ${start - 1000}。□是多少？`, missing, '', {
        solution: [`一共減去 ${start} － ${start - 1000} ＝ 1000。`, `□是 1000 － ${a} ＝ ${missing}。`],
        mistake: '只用原來的數減去已知的減數，沒有考慮最後的結果。',
        work: 'small'
      }));
    }),

    q('d-simple-r3', '比較連乘的兩種計算方法', rng => {
      const a = until(() => rng.int(2, 19) * 2 + 1, v => v % 5 > 0), b = rng.pick([4, 8, 12, 16, 20]), c = 25;
      const options = rng.shuffle([
        `先算 ${a} × ${b}`,
        `先算 ${b} × ${c}`
      ]);
      return only(choiceItem(
        `計算 ${a} × ${b} × ${c}，下面兩種方法都能算出正確結果。哪一種先算出的數是整百？圈起來並說明。`,
        options, [options.indexOf(`先算 ${b} × ${c}`)], {
          explain: true,
          solution: [`${a} × ${b} ＝ ${a * b}，不是整百。`, `${b} × ${c} ＝ ${b * c}，是整百。`, '兩種方法再乘上剩下的數，結果相同。'],
          mistake: '誤以為先算不同兩個乘數，最後結果就會不同。',
          work: 'small'
        }
      ));
    })
  ];
  return TEMPLATES;
})();

// d-round
const dRound = (() => {
  const ROUND_UNITS = [
    {name: '百', n: 100},
    {name: '千', n: 1000},
    {name: '萬', n: 10000}
  ];
  const roundDown = (n, unit) => Math.floor(n / unit) * unit;
  const roundUp = (n, unit) => Math.ceil(n / unit) * unit;
  const roundNear = (n, unit) => Math.floor((n + unit / 2) / unit) * unit;
  const roundNumber = (rng, unit) =>
    rng.int(10, 800) * unit + rng.int(1, unit - 1);

  const TEMPLATES = [
    q('d-round-b1', '四捨五入到指定位數', rng => {
      const u = rng.pick(ROUND_UNITS);
      const n = roundNumber(rng, u.n), v = roundNear(n, u.n);
      const digit = Math.floor(n / (u.n / 10)) % 10;
      return only(numberItem(`把 ${n} 四捨五入到${u.name}位，是多少？`, v, '', {
        solution: [
          `${u.name}位右邊一位是 ${digit}，${digit < 5 ? '捨去' : `${u.name}位進 1`}。`,
          `結果是 ${v}。`
        ],
        mistake: `看錯位數，沒有看${u.name}位右邊的一位。`,
        work: 'small'
      }));
    }),

    q('d-round-b2', '無條件捨去到指定位數', rng => {
      const u = rng.pick(ROUND_UNITS);
      const n = rng.int(10, 800) * u.n +
        rng.int(5, 9) * (u.n / 10) + rng.int(0, u.n / 10 - 1);
      const v = roundDown(n, u.n), wrong = roundNear(n, u.n);
      return only(numberItem(`把 ${n} 無條件捨去到${u.name}位，是多少？`, v, '', {
        solution: [`保留到${u.name}位，把右邊各位都改成 0。`, `結果是 ${v}。`],
        mistake: `誤用四捨五入，得到 ${wrong}。`,
        work: 'small'
      }));
    }),

    q('d-round-b3', '無條件進入到指定位數', rng => {
      const u = rng.pick(ROUND_UNITS), n = roundNumber(rng, u.n), v = roundUp(n, u.n);
      return only(numberItem(`把 ${n} 無條件進入到${u.name}位，是多少？`, v, '', {
        solution: [`${u.name}位右邊有數字不是 0，${u.name}位要進 1。`, `結果是 ${v}。`],
        mistake: `右邊一位不到 5，就沒有進 1；或沒有檢查右邊其他位數。`,
        work: 'small'
      }));
    }),

    q('d-round-b4', '四捨五入時跨越更高的位數', rng => {
      const u = rng.pick(ROUND_UNITS);
      const n = 100000000 - rng.int(1, u.n / 2);
      return only(numberItem(`把 ${n} 四捨五入到${u.name}位，是多少？`, 100000000, '', {
        solution: [
          `${u.name}位右邊一位是 5 以上，要進 1。`,
          `連續進位後，結果是 100000000。`
        ],
        mistake: '進位時只改變一個數字，沒有繼續向左進位。',
        work: 'small'
      }));
    }),

    q('d-round-a1', '用無條件進入決定需要的箱數', rng => {
      const [thing, unit] = rng.pick([
        ['乒乓球', '顆'], ['彈珠', '顆'], ['積木', '個'], ['迴紋針', '個']
      ]);
      const n = rng.int(10, 90) * 100 + rng.int(1, 99);
      const capacity = roundUp(n, 100), boxes = capacity / 100;
      return only(wordItem(`${rng.pick(KIDS)}要把 ${n} ${unit}${thing}全部裝箱，每箱最多裝 100 ${unit}。至少要準備幾個箱子？`, boxes, '個', {
        solution: [
          `要全部裝下，把 ${n} 無條件進入到百位，得到 ${capacity}。`,
          `${capacity} 裡有 ${boxes} 個百，所以至少要 ${boxes} 個箱子。`
        ],
        mistake: '把剩下不到 100 的部分捨去，導致裝不下。',
        rubric: twoSteps
      }));
    }),

    q('d-round-a2', '四捨五入估算活動人次', rng => {
      const [place, event] = rng.pick([
        ['圖書館', '閱讀活動'], ['博物館', '展覽'],
        ['公園', '花展'], ['體育館', '球賽']
      ]);
      const n = rng.int(20, 150) * 100 + rng.int(50, 99);
      const v = roundNear(n, 100);
      return only(wordItem(`${rng.pick(KIDS)}看到${place}一個月的${event}累計有 ${n} 人次參加。把人次四捨五入到百位，約有多少人次？`, v, '人次', {
        solution: [`十位是 5 以上，百位要進 1。`, `約有 ${v} 人次。`],
        mistake: `直接捨去百位右邊的數，得到 ${roundDown(n, 100)} 人次。`
      }));
    }),

    q('d-round-a3', '用無條件捨去估算可裝滿的袋數', rng => {
      const [thing, unit] = rng.pick([
        ['種子', '顆'], ['玻璃珠', '顆'], ['貼紙', '張'], ['迴紋針', '個']
      ]);
      const n = rng.int(12, 90) * 100 + rng.int(1, 99);
      const bags = roundDown(n, 100) / 100;
      return only(wordItem(`${rng.pick(KIDS)}有 ${n} ${unit}${thing}。每袋裝滿 100 ${unit}，最多能裝滿幾袋？`, bags, '袋', {
        solution: [
          `${n} 無條件捨去到百位是 ${bags * 100}。`,
          `${bags * 100} 裡有 ${bags} 個百，可以裝滿 ${bags} 袋。`
        ],
        mistake: '把剩下不足 100 的部分也算成裝滿的一袋。',
        rubric: twoSteps
      }));
    }),

    q('d-round-a4', '判斷生活中概數比原數多或少', rng => {
      const [place, event] = rng.pick([
        ['圖書館', '借書'], ['博物館', '參觀'],
        ['游泳池', '入場'], ['展覽館', '參觀']
      ]);
      const up = rng.pick([true, false]);
      const n = rng.int(20, 120) * 100 + (up ? rng.int(50, 99) : rng.int(1, 49));
      const v = roundNear(n, 100);
      return only(choiceItem(`${place}一個月的${event}人次是 ${n}。${rng.pick(KIDS)}把人次四捨五入到百位後公布。公布的人次和原來相比，哪一個正確？`, [
        '公布的人次比原來多', '公布的人次比原來少', '公布的人次和原來一樣'
      ], [up ? 0 : 1], {
        explain: true,
        rubric: steps,
        solution: [
          `${n} 四捨五入到百位是 ${v}。`,
          `${v} 比 ${n} ${up ? '多' : '少'}。`
        ],
        mistake: up ? '以為取概數一定會比原來少。' : '以為取概數一定會比原來多。',
        work: 'small'
      }));
    }),

    q('d-round-d1', '從表中選出兩項資料再估算', rng => {
      const names = rng.sample(['故事書', '科學書', '漫畫書', '藝術書', '歷史書'], 3);
      const vals = until(
        () => rng.sample(range(12, 80), 3).map(x => x * 100 + rng.int(1, 99)),
        a => new Set(a).size === 3
      );
      const total = vals[0] + vals[1], v = roundNear(total, 1000);
      return pictured(
        table(['種類', '冊數'], names.map((name, i) => [name, `${vals[i]} 冊`])),
        numberItem(`圖書館三類書的冊數如表。${names[0]}和${names[1]}合起來約有多少冊？先算出合計，再四捨五入到千位。`, v, '冊', {
          equation: true,
          solution: [`${vals[0]} ＋ ${vals[1]} ＝ ${total}。`, `四捨五入到千位，約 ${v} 冊。`],
          mistake: '把表中三類書全部加起來。',
          work: 'large'
        })
      );
    }),

    q('d-round-d2', '判讀數線刻度並比較後求概數', rng => {
      const base = rng.int(10, 90) * 1000;
      const [a, b] = rng.sample(range(1, 9), 2);
      const high = Math.max(a, b), n = base + high * 100;
      const v = roundNear(n, 1000);
      return pictured({
        type: 'numberline', ticks: 10, width: 65,
        labels: [{at: 0, text: String(base)}, {at: 10, text: String(base + 1000)}],
        marks: [{at: a, text: '甲'}, {at: b, text: '乙'}]
      }, numberItem('數線每小格一樣大。甲、乙兩數中，較大的數四捨五入到千位是多少？', v, '', {
        solution: [
          `每小格是 100，甲是 ${base + a * 100}，乙是 ${base + b * 100}。`,
          `較大的是 ${n}，四捨五入到千位是 ${v}。`
        ],
        mistake: '沒有先比較甲、乙，就把其中一個數取概數。',
        work: 'small'
      }));
    }),

    q('d-round-r1', '檢查四捨五入的常見錯誤', rng => {
      const u = rng.pick(ROUND_UNITS);
      const n = rng.int(10, 500) * u.n +
        rng.int(5, 9) * (u.n / 10) + rng.int(0, u.n / 10 - 1);
      const right = rng.pick([true, false]), correct = roundNear(n, u.n);
      const said = right ? correct : roundDown(n, u.n);
      return only(claim(
        rng.pick(KIDS), `${n} 四捨五入到${u.name}位是 ${said}。`, right,
        [`${u.name}位右邊一位是 5 以上，${u.name}位要進 1。`, `正確結果是 ${correct}。`],
        '看到捨去就把右邊各位直接去掉，忘了判斷是否進位。'
      ));
    }),

    q('d-round-r2', '從概數和其他條件找出符合的數', rng => {
      const base = rng.int(20, 700) * 100;
      const digit = rng.int(0, 4), answer = base + 40 + digit;
      return only(numberItem(
        `一個整數四捨五入到百位是 ${base}。它比 ${base + 35} 大、比 ${base + 55} 小，個位是 ${digit}。這個數是多少？`,
        answer, '', {
          solution: [
            `符合大小和個位條件的數有 ${answer} 和 ${answer + 10}。`,
            `${answer} 四捨五入到百位是 ${base}；${answer + 10} 則進到 ${base + 100}。`
          ],
          mistake: '只檢查大小和個位，沒有檢查四捨五入的結果。',
          work: 'small'
        }
      ));
    }),

    q('d-round-r3', '比較兩種取概數的方法', rng => {
      const u = rng.pick(ROUND_UNITS);
      const exact = rng.pick([true, false]);
      const n = exact ? rng.int(10, 800) * u.n : roundNumber(rng, u.n);
      const lo = roundDown(n, u.n), hi = roundUp(n, u.n);
      const options = [
        '無條件進入後比原數大',
        '無條件捨去後比原數大',
        '兩種方法得到的數都等於原數'
      ];
      return only(choiceItem(`把 ${n} 取到${u.name}位。下面哪個說法正確？選一種，並寫出理由。`, options, [exact ? 2 : 0], {
        explain: true,
        solution: exact
          ? [`${u.name}位右邊各位都是 0。`, `兩種方法得到的數都是 ${n}。`]
          : [`無條件進入得到 ${hi}，比 ${n} 大。`, `無條件捨去得到 ${lo}，比 ${n} 小。`],
        mistake: exact ? '右邊各位都是 0，仍然把保留的位數進 1。' : '以為無條件捨去也會讓保留的位數進 1。',
        work: 'small'
      }));
    })
  ];
  return TEMPLATES;
})();

export const TEMPLATES = [...dBig, ...dMul, ...dDiv, ...dMuldiv, ...dMix, ...dTwostep, ...dSimple, ...dRound];
