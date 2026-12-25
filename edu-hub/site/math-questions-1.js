// Grade 1 numbers and calculation. See docs/math-300/CONTRACT.md for the rules each topic keeps.
import {template, only, pictured, group, numberItem, wordItem, choiceItem, orderItem, until, sum, range, countCarries, countBorrows, whole, KIDS, LABELS} from './math-kit.js';

const q = (id, evidence, build) => template(id, id.slice(0, id.lastIndexOf('-')), {b: 'basic', a: 'applied', d: 'data', r: 'reason'}[id.split('-').at(-1)[0]], evidence, build);
const COUNTED = [['彩色筆', '支'], ['積木', '個'], ['貝殼', '個'], ['貼紙', '張'], ['彈珠', '顆'], ['色紙', '張'], ['故事書', '本'], ['沙包', '個']];
const BOXES = ['紅盒', '藍盒', '黃盒', '綠盒'], TEAMS = ['紅隊', '藍隊', '黃隊', '綠隊'];
const rows = (labels, counts, unit) => ({type: 'rows', unit, rows: labels.map((label, i) => ({label, count: counts[i]}))});
const table = (head, body) => ({type: 'table', head, rows: body});
const PAIRS = [[0, 1], [0, 2], [1, 2]];
const claim = (who, text, right, solution, mistake, accepts = '寫字、寫算式或畫圖說明都可以。') => choiceItem(`${who}說：「${text}」說得對嗎？圈起來，再寫出理由。`, ['對', '不對'], [right ? 0 : 1], {explain: true, solution, mistake, accepts, work: 'small'});

// ---- Numbers up to 10
const n10 = [
  q('a-n10-b1', '看圖數出數量', rng => { const n = rng.int(3, 10), [thing, unit] = rng.pick(COUNTED);
    return pictured(rows([thing], [n], unit), numberItem(`圖中有幾${unit}${thing}？`, n, unit, {solution: [`一個一個數，共有 ${n} ${unit}。`], mistake: '同一個圓圈數了兩次。'})); }),
  q('a-n10-b2', '知道數的順序', rng => { const start = rng.int(1, 6), hole = rng.int(1, 3), row = range(start, start + 4);
    return only(numberItem(`照順序數，空格是多少？\n${row.map((n, i) => i === hole ? '（　　）' : n).join('、')}`, row[hole], '', {solution: [`${row[hole - 1]} 的下一個數是 ${row[hole]}。`], mistake: '跳過一個數。'})); }),
  q('a-n10-b3', '比較 10 以內的數', rng => { const list = rng.sample(range(1, 10), 3), big = rng.pick([true, false]), value = big ? Math.max(...list) : Math.min(...list);
    return only(choiceItem(`哪一個數最${big ? '大' : '小'}？圈起來。`, list.map(String), [list.indexOf(value)], {solution: [`照順序數，${value} ${big ? '最後' : '最先'}數到，所以最${big ? '大' : '小'}。`], mistake: big ? '選了最先寫的數。' : '看成要找最大的數。'})); }),
  q('a-n10-a1', '用數量判斷夠不夠', rng => { const people = rng.int(4, 9), have = until(() => people + rng.int(-2, 1), n => n > 1), [thing, unit] = rng.pick([['杯子', '個'], ['椅子', '張'], ['帽子', '頂'], ['湯匙', '支']]);
    return only(choiceItem(`有 ${people} 個人，每個人要用 1 ${unit}${thing}。桌邊有 ${have} ${unit}${thing}，夠不夠？圈起來。`, ['夠', '不夠'], [have >= people ? 0 : 1], {solution: [`${people} 個人要 ${people} ${unit}，現在有 ${have} ${unit}，${have >= people ? '夠' : '不夠'}。`], mistake: have === people ? '以為剛好一樣多就是不夠。' : '沒有把人和東西一個對一個比。', work: 'small'})); }),
  q('a-n10-a2', '用數的順序解決問題', rng => { const n = rng.int(2, 9), next = rng.pick([true, false]), place = rng.pick(['溜滑梯', '洗手', '量身高']);
    return only(numberItem(`小朋友照 1 號到 10 號排隊${place}，1 號排在最前面。${n} 號的${next ? '後' : '前'}面一個是幾號？`, next ? n + 1 : n - 1, '號', {solution: [`照順序數：${next ? `${n}、${n + 1}` : `${n - 1}、${n}`}。`], mistake: '把前面和後面弄反。', work: 'small'})); }),
  q('a-n10-d1', '從圖中找出最多和最少', rng => { const names = rng.sample(['蘋果', '梨子', '桃子', '橘子', '芭樂'], 4), counts = until(() => names.map(() => rng.int(2, 10)), c => new Set(c).size === 4), most = Math.max(...counts), least = Math.min(...counts);
    return group('籃子裡的水果數量如下圖。', rows(names, counts, '顆'), [
      choiceItem('哪一種水果最多？圈起來。', names, [counts.indexOf(most)], {solution: [`${names[counts.indexOf(most)]}有 ${most} 顆，最多。`], mistake: '沒有數完就選。'}),
      choiceItem('哪一種水果最少？圈起來。', names, [counts.indexOf(least)], {solution: [`${names[counts.indexOf(least)]}有 ${least} 顆，最少。`], mistake: '看成最多的水果。'})]); }),
  q('a-n10-d2', '從圖中找出一樣多的資料', rng => { const names = rng.sample(['小狗', '小貓', '小鳥', '小魚', '兔子'], 4), n = rng.int(3, 9), others = rng.sample(range(2, 10).filter(x => x !== n), 2), counts = rng.shuffle([n, n, ...others]), same = counts.flatMap((c, i) => c === n ? [i] : []);
    return pictured(rows(names, counts, '隻'), choiceItem('哪兩種動物一樣多？圈出這兩種。', names, same, {multi: true, solution: [`${names[same[0]]}和${names[same[1]]}都是 ${n} 隻。`], mistake: '只圈出一種，或沒有真的數一數。'})); }),
  q('a-n10-r1', '用兩個條件找出數', rng => { const n = rng.int(2, 9), who = rng.pick(KIDS);
    return only(numberItem(`${who}想了一個 10 以內的數。這個數比 ${n - 1} 大，比 ${n + 1} 小。這個數是多少？`, n, '', {solution: [`照順序數 ${n - 1}、${n}、${n + 1}，中間是 ${n}。`], mistake: '只看其中一個條件。', work: 'small'})); }),
  q('a-n10-r2', '找出全部符合條件的數', rng => { const low = rng.int(2, 5), high = rng.int(low + 2, 9), list = until(() => rng.sample(range(1, 10), 5), v => { const k = v.filter(n => n > low && n < high).length; return k >= 1 && k <= 3; });
    return only(choiceItem(`下面哪些數比 ${low} 大，又比 ${high} 小？全部圈起來。`, list.map(String), list.flatMap((n, i) => n > low && n < high ? [i] : []), {multi: true, solution: [`可以的數：${list.filter(n => n > low && n < high).join('、')}。`], mistake: `把 ${low} 或 ${high} 也圈進去。`, work: 'small'})); }),
  q('a-n10-r3', '倒著數並補出數', rng => { const top = rng.int(6, 10);
    return only(orderItem(`從大數到小。中間兩個空格依序是多少？\n${top}、（　　）、（　　）、${top - 3}`, [top - 1, top - 2], {solution: [`倒著數：${top}、${top - 1}、${top - 2}、${top - 3}。`], mistake: '順著數，越寫越大。'})); }),
];

// ---- Order and comparing amounts
const line = names => table([], [names]);
const order = [
  q('a-order-b1', '從左邊數出第幾個', rng => { const names = rng.sample(KIDS, 5), k = rng.int(2, 5), left = rng.pick([true, false]), who = left ? names[k - 1] : names[5 - k], options = rng.shuffle([who, ...rng.sample(names.filter(n => n !== who), 2)]);
    return pictured(line(names), choiceItem(`從${left ? '左' : '右'}邊數起，第 ${k} 個是誰？圈起來。`, options, [options.indexOf(who)], {solution: [`從${left ? '左' : '右'}邊開始數 ${k} 個，是${who}。`], mistake: `從${left ? '右' : '左'}邊開始數。`})); }),
  q('a-order-b2', '說出排在第幾個', rng => { const names = rng.sample(KIDS, 6), k = rng.int(2, 5), left = rng.pick([true, false]);
    return pictured(line(names), numberItem(`從${left ? '左' : '右'}邊數起，${names[k - 1]}是第幾個？`, left ? k : 7 - k, '個', {solution: [`從${left ? '左' : '右'}邊一個一個數，數到第 ${left ? k : 7 - k} 個。`], mistake: '數的方向相反。'})); }),
  q('a-order-b3', '分辨「幾個」和「第幾個」', rng => { const names = rng.sample(['貓', '狗', '兔', '鳥', '魚', '馬', '羊', '牛'], 6), k = rng.int(2, 5), all = rng.pick([true, false]);
    const wanted = all ? names.slice(0, k) : [names[k - 1]];
    return only(choiceItem(all ? `下面的動物排成一排。從左邊數起，把前 ${k} 個全部圈起來。` : `下面的動物排成一排。從左邊數起，只圈第 ${k} 個。`, names, names.flatMap((n, i) => wanted.includes(n) ? [i] : []), {multi: true, solution: [all ? `前 ${k} 個，一共要圈 ${k} 個。` : `第 ${k} 個只有 1 個。`], mistake: all ? `只圈了第 ${k} 個。` : `把前面 ${k} 個全部圈起來。`})); }),
  q('a-order-a1', '由前面的人數知道排第幾', rng => { const n = rng.int(1, 8), who = rng.pick(KIDS), place = rng.pick(['等公車', '買麵包', '還書', '玩盪鞦韆']);
    return only(numberItem(`大家排隊${place}。${who}的前面有 ${n} 個人。${who}排第幾個？`, n + 1, '個', {solution: [`前面 ${n} 個人，下一個就是第 ${n + 1} 個。`], mistake: `忘了算${who}自己，寫成第 ${n} 個。`, work: 'large', accepts: '可以畫圖數一數。'})); }),
  q('a-order-a2', '用一個對一個比多少', rng => { const [a, b, au, bu] = rng.pick([['兔子', '紅蘿蔔', '隻', '根'], ['小朋友', '雨傘', '個', '把'], ['花盆', '種子', '個', '顆']]), x = rng.int(3, 8), y = until(() => rng.int(2, 10), n => n !== x);
    return pictured(rows([a, b], [x, y], '個'), choiceItem(`1 ${au}${a}配 1 ${bu}${b}。最後哪一種會多出來？圈起來。`, [a, b], [x > y ? 0 : 1], {solution: [`一個對一個連起來，${x > y ? a : b}有剩下。`], mistake: '用畫的位置或大小判斷，沒有一個對一個比。', work: 'small'})); }),
  q('a-order-d1', '從名次表找資料', rng => { const names = rng.sample(KIDS, 5), k = rng.int(2, 4), places = until(() => rng.shuffle([1, 2, 3, 4, 5]), v => v.indexOf(k) !== k - 1), target = names[places.indexOf(k)], who = names[places.indexOf(rng.int(2, 5))], mine = places[names.indexOf(who)];
    return group('跑步比賽的名次如下表。第 1 名最快。', table(['名字', ...names], [['名次', ...places.map(p => `第 ${p} 名`)]]), [
      choiceItem(`誰是第 ${k} 名？圈起來。`, names, [names.indexOf(target)], {solution: [`表中第 ${k} 名是${target}。`], mistake: `選了表中從左邊數起第 ${k} 個人。`}),
      numberItem(`比${who}快的有幾個人？`, mine - 1, '個人', {solution: [`${who}是第 ${mine} 名，前面有 ${mine - 1} 個人。`], mistake: `寫成 ${mine}，把${who}也算進去。`, work: 'small'})]); }),
  q('a-order-d2', '從座位圖找出位置', rng => { const names = rng.sample(KIDS, 6), k = rng.int(2, 4), who = names[k - 1], between = until(() => [rng.int(0, 5), rng.int(0, 5)], ([i, j]) => j - i >= 2 && j - i <= 4);
    return group('這是一排座位，從左邊開始坐。', line(names), [
      choiceItem(`${who}的右邊第 1 個是誰？圈起來。`, names, [k], {solution: [`${who}右邊緊鄰的是${names[k]}。`], mistake: '找成左邊的人。'}),
      numberItem(`${names[between[0]]}和${names[between[1]]}的中間坐了幾個人？`, between[1] - between[0] - 1, '個人', {solution: [`不算這兩個人，中間有 ${between[1] - between[0] - 1} 個人。`], mistake: '把兩邊的人也算進去。', work: 'small'})]); }),
  q('a-order-r1', '從兩個方向推出全部人數', rng => { const a = rng.int(2, 5), b = rng.int(2, 5), who = rng.pick(KIDS);
    return only(numberItem(`小朋友排成一排。${who}從左邊數是第 ${a} 個，從右邊數是第 ${b} 個。這一排一共有幾個人？`, a + b - 1, '個人', {solution: [`左邊有 ${a - 1} 個人，右邊有 ${b - 1} 個人，再加${who}自己。`, `畫圖數一數，一共 ${a + b - 1} 個人。`], mistake: `把${who}算了兩次。`, work: 'large', accepts: '畫圖數出來也可以。'})); }),
  q('a-order-r2', '換一個方向想位置', rng => { const n = rng.int(5, 9), k = rng.int(2, n - 1), who = rng.pick(KIDS);
    return only(numberItem(`${n} 個人排成一排。${who}從前面數是第 ${k} 個，從後面數是第幾個？`, n - k + 1, '個', {solution: [`${who}的後面還有 ${n - k} 個人，所以從後面數是第 ${n - k + 1} 個。`], mistake: `只數了後面的人，寫成第 ${n - k} 個。`, work: 'large', accepts: '畫圖數出來也可以。'})); }),
];

// ---- Splitting and joining up to 10 (no plus or minus signs)
const split = [
  q('a-split-b1', '把一個數分成兩部分', rng => { const n = rng.int(5, 10), a = rng.int(1, n - 1);
    return only(numberItem(`${n} 可以分成 ${a} 和（　　）。`, n - a, '', {solution: [`${a} 和 ${n - a} 合起來是 ${n}。`], mistake: '數的時候多數或少數 1 個。', work: 'small'})); }),
  q('a-split-b2', '把兩部分合起來', rng => { const n = rng.int(5, 10), a = rng.int(1, n - 1);
    return only(numberItem(`${a} 和 ${n - a} 合起來是（　　）。`, n, '', {solution: [`從 ${a} 再數 ${n - a} 個，是 ${n}。`], mistake: `從 ${a} 開始數，把 ${a} 又數了一次。`, work: 'small'})); }),
  q('a-split-b3', '找出合起來是指定數的一組', rng => { const n = rng.int(6, 10), a = rng.int(1, n - 1), wrong = until(() => [0, 1].map(() => [rng.int(1, 9), rng.int(1, 9)]), w => w.every(([x, y]) => x + y !== n && x + y <= 10) && w[0].join() !== w[1].join()), all = rng.shuffle([[a, n - a], ...wrong]);
    return only(choiceItem(`哪一組合起來是 ${n}？圈起來。`, all.map(([x, y]) => `${x} 和 ${y}`), [all.findIndex(([x, y]) => x + y === n)], {solution: [`${a} 和 ${n - a} 合起來是 ${n}。`], mistake: '沒有每一組都數一數。', work: 'small'})); }),
  q('a-split-a1', '用分與合找出另一部分', rng => { const n = rng.int(5, 10), a = rng.int(1, n - 1), [thing, unit, place] = rng.pick([['蛋糕', '個', '盤子'], ['蘋果', '顆', '籃子'], ['鉛筆', '支', '筆筒'], ['球', '顆', '袋子']]);
    return only(numberItem(`${n} ${unit}${thing}放在兩個${place}裡。一個${place}放 ${a} ${unit}，另一個放幾${unit}？`, n - a, unit, {solution: [`${n} 可以分成 ${a} 和 ${n - a}。`], mistake: `寫成全部的 ${n} ${unit}。`, work: 'large', accepts: '可以畫圖或數一數。'})); }),
  q('a-split-a2', '用分與合找出藏起來的數量', rng => { const n = rng.int(5, 10), a = rng.int(1, n - 1), who = rng.pick(KIDS), thing = rng.pick(['小石頭', '珠子', '彈珠']);
    return only(numberItem(`${who}有 ${n} 顆${thing}，兩手都拿著。打開左手，看到 ${a} 顆。右手有幾顆？`, n - a, '顆', {solution: [`${n} 可以分成 ${a} 和 ${n - a}，右手有 ${n - a} 顆。`], mistake: `寫成全部的 ${n} 顆。`, work: 'large', accepts: '可以畫圖或數一數。'})); }),
  q('a-split-d1', '從圖中找出合起來剛好的兩盒', rng => { const names = rng.sample(BOXES, 3), counts = until(() => [rng.int(1, 7), rng.int(1, 7), rng.int(1, 7)], c => new Set(c).size === 3 && Math.max(c[0] + c[1], c[0] + c[2], c[1] + c[2]) <= 10), k = rng.int(0, 2), n = counts[PAIRS[k][0]] + counts[PAIRS[k][1]];
    return pictured(rows(names, counts, '顆'), choiceItem(`哪兩盒球合起來是 ${n} 顆？圈起來。`, PAIRS.map(([i, j]) => `${names[i]}和${names[j]}`), [k], {solution: [`${counts[PAIRS[k][0]]} 和 ${counts[PAIRS[k][1]]} 合起來是 ${n}。`], mistake: '選了最多的兩盒。', work: 'small'})); }),
  q('a-split-d2', '看表找出分法的規律', rng => { const n = rng.int(6, 10), start = rng.int(1, n - 4), lefts = range(start, start + 3), hole = rng.int(1, 3);
    return pictured(table(['左邊', ...lefts.map(String)], [['右邊', ...lefts.map((a, i) => i === hole ? '★' : String(n - a))]]), numberItem(`把 ${n} 顆珠子分成左右兩邊，記在表中。★是多少？`, n - lefts[hole], '', {solution: [`左邊 ${lefts[hole]} 顆，${n} 可以分成 ${lefts[hole]} 和 ${n - lefts[hole]}。`], mistake: '照左邊的數越寫越大。', work: 'small'})); }),
  q('a-split-r1', '平分成一樣多的兩份', rng => { const half = rng.int(2, 5), [x, y] = rng.sample(KIDS, 2), [thing, unit] = rng.pick(COUNTED);
    return only(numberItem(`${x}和${y}一起分 ${half * 2} ${unit}${thing}。兩個人要一樣多，每個人有幾${unit}？`, half, unit, {solution: [`${half * 2} 可以分成 ${half} 和 ${half}。`], mistake: '分完了，但兩個人不一樣多。', work: 'large', accepts: '可以畫圖分一分。'})); }),
  q('a-split-r2', '同時滿足合起來和多幾個', rng => { const small = rng.int(1, 4), more = rng.pick([1, 2]), big = small + more, [thing, unit] = rng.pick(COUNTED);
    return only(numberItem(`兩個盒子一共有 ${small + big} ${unit}${thing}。大盒比小盒多 ${more} ${unit}。大盒有幾${unit}？`, big, unit, {solution: [`把 ${small + big} 的分法列出來，${big} 和 ${small} 剛好差 ${more}。`], mistake: `只看「多 ${more}」，沒有檢查合起來的數量。`, work: 'large', accepts: '可以畫圖或試試看。'})); }),
  q('a-split-r3', '檢查每一種分法', rng => { const n = rng.int(6, 10), good = rng.sample(range(1, n - 1), 2), bad = until(() => [rng.int(1, 9), rng.int(1, 9)], ([x, y]) => x + y !== n && x + y <= 10), all = rng.shuffle([...good.map(a => [a, n - a]), bad]);
    return only(choiceItem(`${rng.pick(KIDS)}把 ${n} 分成兩個數。哪些分法是對的？全部圈起來。`, all.map(([x, y]) => `${x} 和 ${y}`), all.flatMap(([x, y], i) => x + y === n ? [i] : []), {multi: true, solution: [`${bad[0]} 和 ${bad[1]} 合起來是 ${sum(bad)}，不是 ${n}。`], mistake: '找到一種就停下來。', work: 'small'})); }),
];

// ---- Numbers up to 30, 50 and 100 share one set of questions with their own ranges.
function numberTopic(topic, low, high) {
  const id = s => `${topic}-${s}`, any = rng => rng.int(low, high - 1);
  const list = [
    q(id('b1'), '看積木圖說出數', rng => { const n = any(rng), tens = Math.floor(n / 10), ones = n % 10;
      return pictured({type: 'blocks', hundreds: 0, tens, ones}, numberItem('一條長條是 10，一個小方塊是 1。圖中合起來是多少？', n, '', {solution: [`${tens} 條長條是 ${tens * 10}，再加 ${ones} 個小方塊，是 ${n}。`], mistake: '把一條長條當成 1。'})); }),
    q(id('b2'), '知道幾個十和幾個一', rng => { const n = until(() => any(rng), v => v % 10 > 0), tens = Math.floor(n / 10), ones = n % 10, back = rng.pick([true, false]);
      return only(back ? numberItem(`${n} 是 ${tens} 個十和幾個一？`, ones, '個一', {solution: [`${n} 的個位是 ${ones}，表示 ${ones} 個一。`], mistake: `寫成十位的 ${tens}。`})
        : numberItem(`${tens} 個十和 ${ones} 個一，合起來是多少？`, n, '', {solution: [`${tens} 個十是 ${tens * 10}，再加 ${ones} 個一，是 ${n}。`], mistake: '把十位和個位寫反。'})); }),
    q(id('b3'), '知道數的順序', rng => { const down = rng.pick([true, false]), start = rng.int(low - 2, high - 5), hole = rng.int(1, 3), row = range(start, start + 4); if (down) row.reverse();
      return only(numberItem(`${down ? '從大數到小' : '從小數到大'}，空格是多少？\n${row.map((n, i) => i === hole ? '（　　）' : n).join('、')}`, row[hole], '', {solution: [`${row[hole - 1]} 的${down ? '前' : '後'}一個數是 ${row[hole]}。`], mistake: down ? '倒著數時跳過一個數。' : '數到整十時接錯。'})); }),
    q(id('b4'), '比較數的大小', rng => { const list = until(() => rng.sample(range(low, high), 3), v => new Set(v.map(n => n % 10)).size > 1), values = [...list].sort((a, b) => a - b);
      return only(orderItem(`把 ${list.join('、')} 從小排到大。`, values, {solution: ['先比十位，十位一樣再比個位。', `順序是 ${values.join('、')}。`], mistake: '從大排到小，或只比個位。'})); }),
    q(id('a1'), '用數的大小決定先後', rng => { const [x, y] = rng.sample(KIDS, 2), [a, b] = until(() => [any(rng), any(rng)], ([p, r]) => p !== r && Math.abs(p - r) < 20), place = rng.pick(['借書', '領餐點', '量身高']);
      return only(choiceItem(`${place}時，號碼小的先。${x}拿到 ${a} 號，${y}拿到 ${b} 號。誰先？圈起來。`, [x, y], [a < b ? 0 : 1], {solution: [`${Math.min(a, b)} 比 ${Math.max(a, b)} 小，${a < b ? x : y}先。`], mistake: '以為號碼大的先。', work: 'small'})); }),
    q(id('a2'), '用十個一組來數', rng => { const n = until(() => any(rng), v => v % 10 > 0), tens = Math.floor(n / 10), ones = n % 10, [thing, pack, unit] = rng.pick([['貼紙', '包', '張'], ['積木', '袋', '個'], ['色紙', '疊', '張'], ['彈珠', '盒', '顆']]);
      return only(numberItem(`${thing}每 10 ${unit}裝成一${pack}。桌上有 ${tens} ${pack}，還有 ${ones} ${unit}。一共有幾${unit}？`, n, unit, {solution: [`${tens} ${pack}是 ${tens} 個十，還有 ${ones} 個一，一共 ${n} ${unit}。`], mistake: `把 ${tens} ${pack}當成 ${tens} ${unit}。`, work: 'large', accepts: '可以畫圖或數一數。'})); }),
    q(id('a3'), '看位置算出號碼', rng => { const n = any(rng), [i, j] = until(() => [rng.int(0, 4), rng.int(0, 4)], ([x, y]) => Math.abs(x - y) >= 2 && Math.abs(x - y) <= 3 && n + y - x >= 1 && n + y - x <= high), thing = rng.pick(['置物櫃', '停車格', '座位']);
      return pictured(table([], [range(0, 4).map(k => k === i ? `${n} 號` : k === j ? '★' : '　')]), numberItem(`一排${thing}的號碼，從左到右一號接一號，越來越大。★是幾號？`, n + j - i, '號', {solution: [`從 ${n} 號往${j > i ? '右' : '左'}數 ${Math.abs(j - i)} 格，是 ${n + j - i} 號。`], mistake: `把 ${n} 號那一格也數進去。`, work: 'small'})); }),
    q(id('d1'), '在數表中找出規律', rng => { const base = until(() => rng.int(1, high - 12), v => v % 10 >= 1 && v % 10 <= 7), wide = high >= 50 ? 3 : 2, height = Math.min(wide, Math.floor((high - base - 3) / 10) + 1), r = rng.int(0, height - 1), c = rng.int(0, 3), cell = (i, j) => base + i * 10 + j;
      return pictured(table([], range(0, height - 1).map(i => range(0, 3).map(j => i === r && j === c ? '★' : String(cell(i, j))))), numberItem('這是數字表的一部分。往右一格多 1，往下一格多 10。★是多少？', cell(r, c), '', {solution: [`看旁邊的數，★是 ${cell(r, c)}。`], mistake: '往下一格時只多 1。', work: 'small'})); }),
    q(id('d2'), '從表中找出符合條件的資料', rng => { const names = rng.sample(KIDS, 4), {counts, line} = until(() => ({counts: names.map(() => any(rng)), line: any(rng)}), v => new Set([...v.counts, v.line]).size === 5 && v.counts.some(n => n > v.line)), sorted = [...counts].sort((a, b) => a - b), [thing, unit] = rng.pick(COUNTED);
      return group(`四個小朋友收集的${thing}數量如下表。`, table(['名字', ...names], [['數量', ...counts.map(n => `${n} ${unit}`)]]), [
        choiceItem(`誰收集的比 ${line} ${unit}多？全部圈起來。`, names, counts.flatMap((n, i) => n > line ? [i] : []), {multi: true, solution: [`比 ${line} 大的數：${counts.filter(n => n > line).join('、')}。`], mistake: '只圈出最多的一個人。', work: 'small'}),
        choiceItem('誰收集的最少？圈起來。', names, [counts.indexOf(sorted[0])], {solution: [`${sorted[0]} 最小，是${names[counts.indexOf(sorted[0])]}。`], mistake: '只比個位數字。'})]); }),
    q(id('r1'), '用幾個線索找出數', rng => { const n = until(() => any(rng), v => v % 10 > 0 && v % 10 < 9), a = Math.max(low - 5, n - rng.int(2, 6)), b = Math.min(high, n + rng.int(2, 3));
      return only(numberItem(`猜猜我是誰？\n我比 ${a} 大，比 ${b} 小。\n我的個位數字是 ${n % 10}。`, n, '', {solution: [`比 ${a} 大、比 ${b} 小的數中，個位是 ${n % 10} 的是 ${n}。`], mistake: '只符合其中一個線索。', work: 'small'})); }),
    q(id('r2'), '檢查比大小的說法', rng => { const [a, b] = until(() => [any(rng), any(rng)], ([x, y]) => x > y && Math.floor(x / 10) > Math.floor(y / 10) && x % 10 < y % 10), right = rng.pick([true, false]), who = rng.pick(KIDS);
      return only(right ? claim(who, `${a} 比 ${b} 大，因為要先比十位。`, true, [`${a} 的十位是 ${Math.floor(a / 10)}，${b} 的十位是 ${Math.floor(b / 10)}，${a} 比較大。`], '只看個位的數字。')
        : claim(who, `${b} 比 ${a} 大，因為 ${b % 10} 比 ${a % 10} 大。`, false, [`要先比十位：${Math.floor(a / 10)} 個十比 ${Math.floor(b / 10)} 個十多，所以 ${a} 比較大。`], '只看個位的數字。')); }),
  ];
  if (high >= 50) list.push(q(id('r3'), '用數字卡組成符合條件的數', rng => { const cards = until(() => rng.sample(range(1, high === 50 ? 4 : 9), 3), v => new Set(v).size === 3), big = rng.pick([true, false]), s = [...cards].sort((x, y) => big ? y - x : x - y);
    return only(numberItem(`從 ${cards.join('、')} 三張數字卡中選兩張，排成二位數。最${big ? '大' : '小'}的是多少？`, s[0] * 10 + s[1], '', {solution: [`十位放最${big ? '大' : '小'}的 ${s[0]}，個位放 ${s[1]}，是 ${s[0] * 10 + s[1]}。`], mistake: '選對兩張卡，但十位和個位放反。', work: 'small'})); }));
  if (high === 100) list.push(q(id('b5'), '兩個、五個、十個一數', rng => { const step = rng.pick([2, 5, 10]), start = step * rng.int(1, step === 10 ? 5 : 8), hole = rng.int(2, 3), row = range(0, 4).map(i => start + i * step);
    return only(numberItem(`看出規律，空格是多少？\n${row.map((n, i) => i === hole ? '（　　）' : n).join('、')}`, row[hole], '', {solution: [`每次多 ${step}，${row[hole - 1]} 的下一個是 ${row[hole]}。`], mistake: '每次只多 1。'})); }));
  return list;
}

// ---- Addition and subtraction facts: sums up to 10, then 1-10 plus 1-10
const fact10 = rng => until(() => ({a: rng.int(1, 9), b: rng.int(1, 9)}), v => v.a + v.b <= 10);
const fact18 = rng => until(() => ({a: rng.int(2, 9), b: rng.int(2, 9)}), v => v.a + v.b > 10);
const COME = [['池塘裡', '鴨子', '隻'], ['草地上', '小朋友', '個'], ['樹上', '麻雀', '隻'], ['停車場裡', '腳踏車', '輛']];
const KINDS2 = [['紅蘋果', '青蘋果', '顆', '蘋果'], ['白兔', '灰兔', '隻', '兔子'], ['長尺', '短尺', '支', '尺'], ['圓桌', '方桌', '張', '桌子']];
function addTopic(topic, fact, max) {
  const id = s => `${topic}-${s}`;
  return [
    q(id('b1'), '熟練基本加法', rng => { const {a, b} = fact(rng); return only(numberItem(`${a} ＋ ${b} ＝（　　）`, a + b, '', {solution: [`${a} ＋ ${b} ＝ ${a + b}`], mistake: '數的時候少數 1 個。', work: 'small'})); }),
    max === 10 ? q(id('b2'), '知道加 0 的結果', rng => { const n = rng.int(1, 10), first = rng.pick([true, false]); return only(numberItem(`${first ? `0 ＋ ${n}` : `${n} ＋ 0`} ＝（　　）`, n, '', {solution: ['0 是沒有，加起來不變。', `答案是 ${n}。`], mistake: '以為加 0 會變成 0。', work: 'small'})); })
      : q(id('b2'), '交換兩個加數，和不變', rng => { const {a, b} = until(() => fact(rng), v => v.a !== v.b), wrong = until(() => fact(rng), v => v.a + v.b !== a + b), all = rng.shuffle([[b, a], [wrong.a, wrong.b]]);
        return only(choiceItem(`哪一個算式和 ${a} ＋ ${b} 的答案一樣？圈起來。`, all.map(([x, y]) => `${x} ＋ ${y}`), [all.findIndex(([x, y]) => x === b && y === a)], {solution: [`${a} ＋ ${b} 和 ${b} ＋ ${a} 都是 ${a + b}。`], mistake: '以為前後交換，答案就會不同。', work: 'small'})); }),
    q(id('b3'), '由答案找算式', rng => { const one = fact(rng), n = one.a + one.b, wrong = until(() => [fact(rng), fact(rng)], ([x, y]) => x.a + x.b !== n && y.a + y.b !== n && (x.a !== y.a || x.b !== y.b)), all = rng.shuffle([one, ...wrong]);
      return only(choiceItem(`哪一個算式的答案是 ${n}？圈起來。`, all.map(x => `${x.a} ＋ ${x.b}`), [all.indexOf(one)], {solution: [`${one.a} ＋ ${one.b} ＝ ${n}`], mistake: '沒有把每個算式算完就選。', work: 'small'})); }),
    q(id('a1'), '用加法解決「又來了」的問題', rng => { const {a, b} = fact(rng), [place, who, unit] = rng.pick(COME); return only(wordItem(`${place}有 ${a} ${unit}${who}，又來了 ${b} ${unit}。現在有幾${unit}？`, a + b, unit, {solution: [`${a} ＋ ${b} ＝ ${a + b}`], mistake: `只寫後來的 ${b} ${unit}。`})); }),
    q(id('a2'), '用加法把兩部分合起來', rng => { const {a, b} = fact(rng), [p, r, unit, all] = rng.pick(KINDS2); return only(wordItem(`有 ${a} ${unit}${p}和 ${b} ${unit}${r}。${all}一共有幾${unit}？`, a + b, unit, {solution: [`${a} ＋ ${b} ＝ ${a + b}`], mistake: '看到兩個數就相減。'})); }),
    q(id('d1'), '從圖中選出剛好的兩盒', rng => { const names = rng.sample(BOXES, 3), [thing, unit] = rng.pick(COUNTED), counts = until(() => [rng.int(1, 9), rng.int(1, 9), rng.int(1, 9)], c => { const s = PAIRS.map(([i, j]) => c[i] + c[j]); return new Set(c).size === 3 && Math.max(...s) <= max && (max === 10 || Math.min(...s) > 6); }), k = rng.int(0, 2), n = counts[PAIRS[k][0]] + counts[PAIRS[k][1]];
      return pictured(rows(names, counts, unit), choiceItem(`美勞課剛好要用 ${n} ${unit}${thing}。整盒拿，要拿哪兩盒？圈起來。`, PAIRS.map(([i, j]) => `${names[i]}和${names[j]}`), [k], {solution: [`${counts[PAIRS[k][0]]} ＋ ${counts[PAIRS[k][1]]} ＝ ${n}`], mistake: '選了最多的兩盒，沒有檢查是不是剛好。', work: 'small'})); }),
    q(id('d2'), '從得分表算出總分', rng => { const names = rng.sample(KIDS, 3), scores = until(() => names.map(() => fact(rng)), v => new Set(v.map(x => x.a + x.b)).size === 3), totals = scores.map(v => v.a + v.b), i = rng.int(0, 2), best = totals.indexOf(Math.max(...totals));
      return group('丟沙包比賽，每人丟兩次。得到的分數如下表。', table(['名字', '第一次', '第二次'], names.map((n, k) => [n, String(scores[k].a), String(scores[k].b)])), [
        numberItem(`${names[i]}兩次一共得到多少？`, totals[i], '分', {equation: true, solution: [`${scores[i].a} ＋ ${scores[i].b} ＝ ${totals[i]}`], mistake: '看錯列，加到別人的分數。', work: 'small'}),
        choiceItem('誰兩次合起來最多？圈起來。', names, [best], {solution: [names.map((n, k) => `${n} ${totals[k]}`).join('，') + '。'], mistake: '只看其中一次的分數。', work: 'small'})]); }),
    q(id('r1'), '檢查別人的計算並說明', rng => { const {a, b} = fact(rng), right = rng.pick([true, false]), said = right ? a + b : a + b - 1, who = rng.pick(KIDS);
      return only(claim(who, `${a} ＋ ${b} ＝ ${said}`, right, [`從 ${a} 再往後數 ${b} 個，是 ${a + b}。`, right ? '所以說得對。' : `${who}少算了 1 個，可能是從 ${a} 開始數。`], `把 ${a} 也當成新數的一個。`)); }),
    q(id('r2'), '找出符合總和的兩張卡', rng => { const {cards, n} = until(() => { const v = fact(rng), n = v.a + v.b; return {n, cards: rng.sample(range(1, 9), 4)}; }, ({cards, n}) => { const hits = cards.flatMap((x, i) => cards.slice(i + 1).filter(y => x + y === n)); return hits.length === 1; }), x = cards.find(c => cards.some(d => d !== c && c + d === n));
      return only(choiceItem(`桌上有數字卡：${cards.join('、')}。選出兩張，合起來是 ${n}。圈出這兩張。`, cards.map(String), cards.flatMap((c, i) => c === x || c === n - x ? [i] : []), {multi: true, solution: [`${x} ＋ ${n - x} ＝ ${n}`], mistake: '選了兩張卡，但沒有加起來檢查。', work: 'small'})); }),
  ];
}
function subTopic(topic, fact, max) {
  const id = s => `${topic}-${s}`;
  return [
    q(id('b1'), '熟練基本減法', rng => { const {a, b} = fact(rng); return only(numberItem(`${a + b} － ${a} ＝（　　）`, b, '', {solution: [`${a + b} － ${a} ＝ ${b}`], mistake: '往回數時多數或少數 1 個。', work: 'small'})); }),
    max === 10 ? q(id('b2'), '知道減 0 和減光的結果', rng => { const n = rng.int(1, 10), zero = rng.pick([true, false]); return only(numberItem(`${n} － ${zero ? 0 : n} ＝（　　）`, zero ? n : 0, '', {solution: [zero ? `沒有拿走，還是 ${n}。` : '全部拿走，剩下 0。'], mistake: zero ? '以為減 0 會變成 0。' : `以為答案是 ${n}。`, work: 'small'})); })
      : q(id('b2'), '用積木想減法', rng => { const {a, b} = fact(rng), n = a + b; return pictured({type: 'blocks', hundreds: 0, tens: 1, ones: n - 10}, numberItem(`圖中有 ${n}。拿走 ${a}，剩下多少？`, b, '', {solution: [`${n} － ${a} ＝ ${b}`], mistake: '只從小方塊拿，不夠時就停下來。', work: 'small'})); }),
    q(id('b3'), '由答案找算式', rng => { const one = fact(rng), n = one.b, wrong = until(() => [fact(rng), fact(rng)], ([x, y]) => x.b !== n && y.b !== n && (x.a !== y.a || x.b !== y.b)), all = rng.shuffle([one, ...wrong]);
      return only(choiceItem(`哪一個算式的答案是 ${n}？圈起來。`, all.map(x => `${x.a + x.b} － ${x.a}`), [all.indexOf(one)], {solution: [`${one.a + one.b} － ${one.a} ＝ ${n}`], mistake: '沒有把每個算式算完就選。', work: 'small'})); }),
    q(id('a1'), '用減法解決「拿走」的問題', rng => { const {a, b} = fact(rng), kid = rng.pick(KIDS), [thing, unit, act] = rng.pick([['餅乾', '片', '吃掉'], ['貼紙', '張', '送給同學'], ['氣球', '顆', '送給朋友'], ['色紙', '張', '用掉']]); return only(wordItem(`${kid}有 ${a + b} ${unit}${thing}，${act} ${a} ${unit}。還剩下幾${unit}？`, b, unit, {solution: [`${a + b} － ${a} ＝ ${b}`], mistake: `寫成${act}的數量。`})); }),
    q(id('a2'), '用減法算出還差多少', rng => { const {a, b} = fact(rng), [thing, unit, use] = rng.pick([['椅子', '張', '看表演'], ['紙杯', '個', '做燈籠'], ['花片', '片', '玩遊戲'], ['瓶蓋', '個', '做勞作']]); return only(wordItem(`${use}要用 ${a + b} ${unit}${thing}，現在有 ${a} ${unit}。還少幾${unit}？`, b, unit, {solution: [`${a + b} － ${a} ＝ ${b}`], mistake: '把兩個數加起來。'})); }),
    q(id('a3'), '用減法比較多多少', rng => { const {a, b} = fact(rng), [x, y] = rng.sample(KIDS, 2), [thing, unit, act] = rng.pick([['貝殼', '個', '撿到'], ['花', '朵', '畫了'], ['故事書', '本', '看了'], ['紙船', '艘', '摺了']]); return only(wordItem(`${x}${act} ${a + b} ${unit}${thing}，${y}${act} ${a} ${unit}。${x}比${y}多幾${unit}？`, b, unit, {solution: [`${a + b} － ${a} ＝ ${b}`], mistake: `寫成${x}的數量。`})); }),
    q(id('d1'), '從圖中找資料再比較', rng => { const names = rng.sample(TEAMS, 3), counts = until(() => [rng.int(4, max), rng.int(1, 9), rng.int(1, 9)], c => new Set(c).size === 3 && c[0] - Math.min(c[1], c[2]) <= 9 && c[0] > Math.max(c[1], c[2]) && (max === 10 || c[0] > 10)), order = rng.shuffle(counts), big = Math.max(...counts), i = order.indexOf(big), j = until(() => rng.int(0, 2), v => v !== i);
      return pictured(rows(names, order, '人'), numberItem(`${names[i]}比${names[j]}多幾人？`, big - order[j], '人', {equation: true, solution: [`${big} － ${order[j]} ＝ ${big - order[j]}`], mistake: '拿錯隊伍來比。', work: 'small'})); }),
    q(id('d2'), '從表中算出剩下的數量', rng => { const things = rng.sample(['沙包', '皮球', '呼拉圈', '毽子'], 3), facts = until(() => things.map(() => fact(rng)), v => { const left = v.map(x => x.b), all = v.map(x => x.a + x.b); return new Set(left).size === 3 && all.indexOf(Math.min(...all)) !== left.indexOf(Math.min(...left)); }), i = rng.int(0, 2), least = facts.map(v => v.b).indexOf(Math.min(...facts.map(v => v.b)));
      return group('體育室的東西和借出的數量如下表。', table(['東西', '全部', '借出'], things.map((t, k) => [t, String(facts[k].a + facts[k].b), String(facts[k].a)])), [
        numberItem(`${things[i]}還剩下幾個？`, facts[i].b, '個', {equation: true, solution: [`${facts[i].a + facts[i].b} － ${facts[i].a} ＝ ${facts[i].b}`], mistake: '寫成借出的數量。', work: 'small'}),
        choiceItem('哪一種剩下的最少？圈起來。', things, [least], {solution: [things.map((t, k) => `${t}剩 ${facts[k].b} 個`).join('，') + '。'], mistake: '選了全部數量最少的一種。', work: 'small'})]); }),
    q(id('r1'), '檢查別人的計算並說明', rng => { const {a, b} = fact(rng), right = rng.pick([true, false]), said = right ? b : b + 1, who = rng.pick(KIDS);
      return only(claim(who, `${a + b} － ${a} ＝ ${said}`, right, [`${a} 和 ${b} 合起來是 ${a + b}，所以 ${a + b} － ${a} ＝ ${b}。`, right ? '說得對。' : `${a} 和 ${said} 合起來是 ${a + said}，不是 ${a + b}。`], '只圈對或不對，沒有寫出怎麼知道。')); }),
    q(id('r2'), '找出相差剛好的兩個', rng => { const names = rng.sample(BOXES, 3), counts = until(() => [rng.int(1, max === 10 ? 10 : 18), rng.int(1, 9), rng.int(1, 9)], c => { const d = PAIRS.map(([i, j]) => Math.abs(c[i] - c[j])); return new Set(d).size === 3 && !d.includes(0) && d.every(x => x <= 9) && (max === 10 || Math.max(...c) > 10); }), k = rng.int(0, 2), [i, j] = PAIRS[k], d = Math.abs(counts[i] - counts[j]);
      return pictured(table(['盒子', ...names], [['球的數量', ...counts.map(String)]]), choiceItem(`哪兩盒的球剛好相差 ${d} 顆？圈起來。`, PAIRS.map(([x, y]) => `${names[x]}和${names[y]}`), [k], {solution: [`${Math.max(counts[i], counts[j])} － ${Math.min(counts[i], counts[j])} ＝ ${d}`], mistake: '找成合起來的數量。', work: 'small'})); }),
  ];
}

// ---- Two-digit addition and subtraction up to 60, written in a row
const add60 = rng => until(() => ({a: rng.int(11, 55), b: rng.pick([rng.int(2, 9), rng.int(11, 45)])}), v => v.a + v.b <= 60 && (v.b < 10 || countCarries(v.a, v.b) === 0));
const sub60 = rng => until(() => ({a: rng.int(21, 59), b: rng.pick([rng.int(2, 9), rng.int(11, 48)])}), v => v.a - v.b >= 2 && countBorrows(v.a, v.b) === 0);
const calc2 = [
  q('a-calc2-b1', '計算二位數的加法', rng => { const {a, b} = add60(rng); return only(numberItem(`${a} ＋ ${b} ＝（　　）`, a + b, '', {solution: [`${a} ＋ ${b} ＝ ${a + b}`], mistake: '把個位的數加到十位。', work: 'small'})); }),
  q('a-calc2-b2', '計算二位數的減法', rng => { const {a, b} = sub60(rng); return only(numberItem(`${a} － ${b} ＝（　　）`, a - b, '', {solution: [`${a} － ${b} ＝ ${a - b}`], mistake: '十位減了，個位忘了減。', work: 'small'})); }),
  q('a-calc2-b3', '由答案找算式', rng => { const one = add60(rng), n = one.a + one.b, wrong = until(() => add60(rng), v => v.a + v.b !== n), minus = until(() => sub60(rng), v => v.a - v.b !== n), all = rng.shuffle([[`${one.a} ＋ ${one.b}`, n], [`${wrong.a} ＋ ${wrong.b}`, 0], [`${minus.a} － ${minus.b}`, 0]]);
    return only(choiceItem(`哪一個算式的答案是 ${n}？圈起來。`, all.map(x => x[0]), [all.findIndex(x => x[1] === n)], {solution: [`${one.a} ＋ ${one.b} ＝ ${n}`], mistake: '只看數字大小，沒有算完。', work: 'small'})); }),
  q('a-calc2-a1', '用加法解決生活問題', rng => { const {a, b} = add60(rng), [text, unit] = rng.pick([[`果園上午採了 ${a} 顆木瓜，下午採了 ${b} 顆。一天一共採了幾顆？`, '顆'], [`圖書角有 ${a} 本書，又放進 ${b} 本。現在有幾本？`, '本'], [`車上有 ${a} 人，又上來 ${b} 人。現在有幾人？`, '人']]);
    return only(wordItem(text, a + b, unit, {solution: [`${a} ＋ ${b} ＝ ${a + b}`], mistake: '個位滿十時，忘了多一個十。'})); }),
  q('a-calc2-a2', '用減法解決生活問題', rng => { const {a, b} = sub60(rng), [text, unit] = rng.pick([[`麵包店有 ${a} 個麵包，賣出 ${b} 個。還剩下幾個？`, '個'], [`一本書有 ${a} 頁，已經看了 ${b} 頁。還有幾頁沒看？`, '頁'], [`停車場有 ${a} 輛車，開走 ${b} 輛。還有幾輛？`, '輛']]);
    return only(wordItem(text, a - b, unit, {solution: [`${a} － ${b} ＝ ${a - b}`], mistake: '用加法算成更多。'})); }),
  q('a-calc2-d1', '從表中選資料再計算', rng => { const names = ['一班', '二班', '三班'], counts = until(() => names.map(() => rng.int(11, 38)), c => countBorrows(Math.max(...c), Math.min(...c)) === 0 && new Set(c).size === 3 && Math.max(...c) - Math.min(...c) > 9 && countCarries(c[0], c[1]) === 0 && c[0] + c[1] <= 60), big = Math.max(...counts), small = Math.min(...counts);
    return group('各班回收的瓶子數量如下表。', table(['班級', ...names], [['瓶子', ...counts.map(n => `${n} 個`)]]), [
      numberItem('最多的班級比最少的班級多幾個？', big - small, '個', {equation: true, solution: [`${big} － ${small} ＝ ${big - small}`], mistake: '拿旁邊的兩個班來比。', work: 'small'}),
      numberItem('一班和二班合起來有幾個？', counts[0] + counts[1], '個', {equation: true, solution: [`${counts[0]} ＋ ${counts[1]} ＝ ${counts[0] + counts[1]}`], mistake: '把三個班都加起來。', work: 'small'})]); }),
  q('a-calc2-d2', '看價目牌算出錢數', rng => { const names = rng.sample(['小鏟子', '筆記本', '玩具車', '髮夾', '手電筒', '小皮球'], 4), prices = until(() => names.map(() => rng.int(11, 40)), v => new Set(v).size === 4 && countCarries(v[0], v[1]) === 0 && v[0] + v[1] <= 60), shelf = rng.shuffle(names.map((name, i) => ({name, price: prices[i]})));
    return pictured({type: 'prices', items: shelf}, numberItem(`買一個${names[0]}和一個${names[1]}，一共要付幾元？`, prices[0] + prices[1], '元', {equation: true, solution: [`${prices[0]} ＋ ${prices[1]} ＝ ${prices[0] + prices[1]}`], mistake: '看錯價目牌。', work: 'small'})); }),
  q('a-calc2-r1', '找出計算錯在哪裡', rng => { const {a, b} = until(() => ({a: rng.int(11, 39), b: rng.int(2, 4)}), v => v.a % 10 + v.b < 10 && v.a % 10 > 0 && v.a + v.b * 10 <= 60), wrong = a + b * 10, right = rng.pick([true, false]), who = rng.pick(KIDS);
    return only(claim(who, `${a} ＋ ${b} ＝ ${right ? a + b : wrong}`, right, [`${b} 是 ${b} 個一，要和個位的 ${a % 10} 相加，答案是 ${a + b}。`], `把 ${b} 個一加到十位。`)); }),
  q('a-calc2-r2', '找出所有買得起的組合', rng => { const names = rng.sample(['鉛筆盒', '跳繩', '水壺', '帽子', '拼圖'], 3), {prices, have} = until(() => ({prices: [rng.int(11, 35), rng.int(11, 35), rng.int(11, 35)], have: rng.pick([40, 50, 60])}), ({prices: p, have}) => { const s = PAIRS.map(([i, j]) => p[i] + p[j]), fit = s.filter(x => x <= have).length; return PAIRS.every(([i, j]) => countCarries(p[i], p[j]) === 0) && Math.max(...s) <= 60 && fit >= 1 && fit <= 2 && new Set(p).size === 3; });
    return pictured({type: 'prices', items: names.map((name, i) => ({name, price: prices[i]}))}, choiceItem(`帶 ${have} 元，要買兩樣不同的東西。哪些買得起？全部圈起來。`, PAIRS.map(([i, j]) => `${names[i]}和${names[j]}`), PAIRS.flatMap(([i, j], k) => prices[i] + prices[j] <= have ? [k] : []), {multi: true, solution: PAIRS.map(([i, j]) => `${prices[i]} ＋ ${prices[j]} ＝ ${prices[i] + prices[j]}`), mistake: '分開看每樣都買得起，沒有合起來算。', work: 'large'})); }),
];

// ---- Coins up to 100 dollars
const COIN_ORDER = [100, 50, 10, 5, 1];
export function coinWays(coins, target) {
  const kinds = COIN_ORDER.filter(c => coins.includes(c)).map(c => [c, coins.filter(x => x === c).length]), ways = [];
  const walk = (i, left, used) => {
    if (left === 0) { ways.push(used); return; }
    if (i === kinds.length) return;
    const [coin, have] = kinds[i];
    for (let n = Math.min(have, Math.floor(left / coin)); n >= 0; n--) walk(i + 1, left - n * coin, [...used, ...Array(n).fill(coin)]);
  };
  walk(0, target, []);
  return ways;
}
const pile = (rng, max = 100) => until(() => [...Array(rng.int(0, 1)).fill(50), ...Array(rng.int(1, 4)).fill(10), ...Array(rng.int(0, 3)).fill(5), ...Array(rng.int(0, 4)).fill(1)], c => c.length >= 3 && c.length <= 9 && sum(c) <= max);
const cash = value => value >= 100 ? {unit: '張', name: `${value} 元紙鈔`} : {unit: '個', name: `${value} 元硬幣`};
const GOODS = ['小鏟子', '筆記本', '玩具車', '髮夾', '手電筒', '小皮球'];
const money = [
  q('a-money-b1', '數出錢的總數', rng => { const coins = pile(rng); return pictured({type: 'coins', coins}, numberItem('圖中一共有多少元？', sum(coins), '元', {solution: ['從面額大的開始數。', `一共 ${sum(coins)} 元。`], mistake: '數成硬幣的個數。', work: 'small'})); }),
  q('a-money-b2', '知道錢幣怎麼換', rng => { const [big, small] = rng.pick([[5, 1], [10, 5], [10, 1], [50, 10], [50, 5], [100, 50], [100, 10]]); return only(numberItem(`一${cash(big).unit} ${cash(big).name}可以換成幾個 ${small} 元硬幣？`, big / small, '個', {solution: [`${big / small} 個 ${small} 元合起來是 ${big} 元。`], mistake: '以為一個換一個。', work: 'small'})); }),
  q('a-money-b3', '比較兩堆錢的多少', rng => { const [a, b] = until(() => [pile(rng), pile(rng)], ([x, y]) => x.length !== y.length && sum(x) !== sum(y) && (sum(x) > sum(y)) === (x.length < y.length)); return pictured({type: 'coinsets', sets: [{label: '甲', coins: a}, {label: '乙', coins: b}]}, choiceItem('哪一堆的錢比較多？圈起來。', ['甲', '乙'], [sum(a) > sum(b) ? 0 : 1], {solution: [`甲有 ${sum(a)} 元，乙有 ${sum(b)} 元。`], mistake: '用硬幣的個數比較。', work: 'small'})); }),
  q('a-money-a1', '算出找回的錢', rng => { const price = rng.int(1, 9), [thing, unit] = rng.pick([['鉛筆', '支'], ['橡皮擦', '個'], ['貼紙', '張'], ['糖果', '顆']]); return only(wordItem(`一${unit}${thing}賣 ${price} 元。${rng.pick(KIDS)}付了一個 10 元硬幣。要找回多少元？`, 10 - price, '元', {solution: [`10 － ${price} ＝ ${10 - price}`], mistake: '寫成東西的價錢。'})); }),
  q('a-money-a2', '判斷帶的錢夠不夠', rng => { const coins = pile(rng), have = sum(coins), price = until(() => have + rng.pick([-1, 0, 1]) * rng.int(1, 12), v => v > 5 && v <= 100), thing = rng.pick(GOODS); return pictured({type: 'coins', coins}, choiceItem(`${rng.pick(KIDS)}帶了圖中的錢，想買 ${price} 元的${thing}。錢夠不夠？圈起來。`, ['夠', '不夠'], [have >= price ? 0 : 1], {solution: [`帶了 ${have} 元，${have >= price ? '夠' : '不夠'}。`], mistake: '用硬幣的個數和價錢比。', work: 'small'})); }),
  q('a-money-a3', '用硬幣剛好付錢', rng => { const {coins, target, ways} = until(() => { const coins = pile(rng), target = rng.int(6, Math.max(7, sum(coins) - 3)); return {coins, target, ways: coinWays(coins, target)}; }, v => v.ways.length >= 1 && v.target < sum(v.coins) && v.coins.length >= 5), example = ways[0];
    return only({...numberItem(`買一個 ${target} 元的${rng.pick(GOODS)}，要剛好付 ${target} 元。圈出要付的錢。`, 0, '', {rubric: whole('圈出的錢合起來剛好'), accepts: `合起來剛好 ${target} 元的圈法都對。`, solution: [`例如：${example.map(c => `${c} 元`).join('、')}。`], mistake: '圈出的錢比價錢多。'}), response: {type: 'coins', coins}, answer: {kind: 'coinsum', target, example}}); }),
  q('a-money-d1', '對照價目牌和帶的錢', rng => { const names = rng.sample(GOODS, 4), {coins, prices} = until(() => ({coins: pile(rng), prices: rng.sample(range(8, 95), 4)}), v => { const k = v.prices.filter(p => p <= sum(v.coins)).length; return k >= 1 && k <= 3; }), have = sum(coins), most = Math.max(...prices);
    return group('商店裡四樣東西的價錢如下。', {type: 'prices', items: names.map((name, i) => ({name, price: prices[i]}))}, [
      choiceItem('帶的錢如圖。只買一樣，哪些買得起？全部圈起來。', names, prices.flatMap((p, i) => p <= have ? [i] : []), {multi: true, figure: {type: 'coins', coins}, solution: [`一共帶了 ${have} 元。價錢不超過 ${have} 元的都買得起。`], mistake: '只圈最便宜的一樣。', work: 'small'}),
      choiceItem('哪一樣東西最貴？圈起來。', names, [prices.indexOf(most)], {solution: [`${most} 元最多，是${names[prices.indexOf(most)]}。`], mistake: '只比個位數字。'})]); }),
  q('a-money-d2', '比較幾個人帶的錢', rng => { const [x, y] = rng.sample(KIDS, 2), {a, b, price} = until(() => ({a: pile(rng, 60), b: pile(rng, 60), price: rng.int(15, 55)}), v => (sum(v.a) >= v.price) !== (sum(v.b) >= v.price)), thing = rng.pick(GOODS);
    return pictured({type: 'coinsets', sets: [{label: x, coins: a}, {label: y, coins: b}]}, choiceItem(`${thing}要 ${price} 元。誰帶的錢夠買？圈起來。`, [x, y], [sum(a) >= price ? 0 : 1], {solution: [`${x}有 ${sum(a)} 元，${y}有 ${sum(b)} 元。`], mistake: '選硬幣比較多個的人。', work: 'small'})); }),
  q('a-money-r1', '說明硬幣個數和錢數不同', rng => { const [x, y] = rng.sample(KIDS, 2), {a, b} = until(() => ({a: [10, ...Array(rng.int(0, 1)).fill(5), ...Array(rng.int(0, 3)).fill(1)], b: [...Array(rng.int(0, 1)).fill(5), ...Array(rng.int(2, 8)).fill(1)]}), v => v.a.length < v.b.length && sum(v.b) <= 9), wrong = rng.pick([true, false]), A = sum(a), B = sum(b);
    return group(`${x}和${y}的存錢筒裡有下面的錢。`, {type: 'coinsets', sets: [{label: x, coins: a}, {label: y, coins: b}]}, [
      claim(wrong ? y : x, wrong ? '我的硬幣比較多個，所以我的錢比較多。' : '我的硬幣比較少個，但是我的錢比較多。', !wrong, [`${x}有 ${A} 元，${y}有 ${B} 元。`, '硬幣的個數多，錢不一定多。'], '只比較硬幣的個數。', '寫出兩人的錢數，或把兩人的硬幣加起來比，都可以。'),
      numberItem(`${x}的錢比${y}多幾元？`, A - B, '元', {equation: true, solution: [`${A} － ${B} ＝ ${A - B}`], mistake: '算成硬幣的個數差。', work: 'small'})]); }),
  q('a-money-r2', '用最少的硬幣付錢', rng => { const n = until(() => rng.int(11, 80), v => v % 5 === 0 || v % 10 <= 6), best = COIN_ORDER.reduce(([left, k], c) => [left % c, k + Math.floor(left / c)], [n, 0])[1];
    return only(numberItem(`有很多 50 元、10 元、5 元和 1 元硬幣。要剛好付 ${n} 元，最少要用幾個硬幣？`, best, '個', {solution: ['面額大的硬幣 1 個可以換好幾個小的，所以先用面額大的。', `最少要 ${best} 個。`], mistake: '付的錢正確，但用了太多小面額的硬幣。', work: 'large', accepts: '可以畫出硬幣再數。'})); }),
];

export const TEMPLATES = [...n10, ...order, ...split, ...numberTopic('a-n30', 11, 30), ...numberTopic('a-n50', 21, 50), ...numberTopic('a-n100', 31, 100),
  ...addTopic('a-add10', fact10, 10), ...subTopic('a-sub10', fact10, 10), ...addTopic('a-add18', fact18, 18), ...subTopic('a-sub18', fact18, 18), ...calc2, ...money];
