import { solveBlock } from './math_oracle.mjs';

function rng(seed) {
  let state = seed >>> 0;
  const next = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
  const shuffle = array => {
    const result = [...array];
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(next() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  };
  return {
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    pick: array => array[Math.floor(next() * array.length)],
    shuffle,
    sample: (array, n) => shuffle(array).slice(0, n)
  };
}

function student(block) {
  return {
    context: block.context,
    figure: block.figure,
    items: block.items.map(({prompt, figure, response, points}) => ({prompt, figure, response, points}))
  };
}

function check(block, id, grade) {
  const visible = student(block);
  const solved = solveBlock(visible, id, grade);
  block.items.forEach((item, i) => {
    const oracle = solved[i];
    if (oracle.limits.length) throw new Error(`年級界線：${oracle.limits.join('、')}`);
    if (!oracle.accept(item.answer, block.items[i - 2]?.answer)) throw new Error(`期望 ${JSON.stringify(oracle.expected)}；實際 ${JSON.stringify(item.answer)}`);
    if (!Array.isArray(item.rubric) || item.rubric.reduce((sum, x) => sum + x.points, 0) !== item.points) throw new Error('配分合計不符');
  });
}

let failures = 0;
const checks = [
  [{prompt: '3 ＋ 4 ＝ （　　）', response: {type: 'number'}}, {kind: 'number', value: 7}, [{kind: 'number', value: 6}, {kind: 'number', value: 8}]],
  [{prompt: '在○裡填入＞或＜。', response: {type: 'compare', left: 2, right: 3}}, {kind: 'compare', value: '<'}, [{kind: 'compare', value: '>'}, {kind: 'compare', value: '='}]],
  [{prompt: '哪一個數比較大？圈起來。', response: {type: 'choice', options: ['3', '4', '5'], multi: false}}, {kind: 'choice', indexes: [2]}, [{kind: 'choice', indexes: [0]}, {kind: 'choice', indexes: [1]}]],
  [{prompt: '把 3、1、2 從小排到大。', response: {type: 'order', count: 3}}, {kind: 'order', values: [1, 2, 3]}, [{kind: 'order', values: [2, 1, 3]}, {kind: 'order', values: [3, 2, 1]}]]
];
for (const [item, correct, wrong] of checks) {
  const oracle = solveBlock({items: [item]}, 'self-test', 2)[0];
  if (!oracle.accept(correct) || wrong.some(x => oracle.accept(x))) {
    console.error('答案突變自測失敗', item, correct, wrong);
    failures++;
  }
}
const coinBlock = {
  figure: {type: 'prices', items: [{name: '筆', price: 10}]},
  items: [
    {prompt: '想買筆，不用找錢。', response: {type: 'coins', coins: [10, 5, 5, 1]}},
    {prompt: '哪一個數比較大？圈起來。', response: {type: 'choice', options: ['1', '2'], multi: false}},
    {prompt: '同樣買筆，不用找錢，請圈出另一種拿法。', response: {type: 'coins', coins: [10, 5, 5, 1]}}
  ]
};
const coins = solveBlock(coinBlock, 'T03-l1', 1);
const firstCoins = {kind: 'coinsum', target: 10, example: [10]};
if (!coins[0].accept(firstCoins) ||
    coins[0].accept({kind: 'coinsum', target: 10, example: [5]}) ||
    coins[0].accept({kind: 'coinsum', target: 10, example: [10, 10]}) ||
    !coins[2].accept({kind: 'coinsum', target: 10, example: [5, 5]}, firstCoins) ||
    coins[2].accept(firstCoins, firstCoins)) {
  console.error('硬幣答案突變自測失敗');
  failures++;
}
const { MATH_TEMPLATES } = await import('../edu-hub/site/math-templates.js');
for (const template of MATH_TEMPLATES) {
  let passed = 0;
  let reported = false;
  const distinct = new Set();
  for (let seed = 0; seed < 3000; seed++) {
    let block;
    try {
      block = template.build(rng(seed));
      distinct.add(JSON.stringify(student(block)));
      check(block, template.id, template.grade);
      passed++;
    } catch (error) {
      failures++;
      if (!reported) {
        console.error(`失敗：${template.id} 種子 ${seed} 題目 ${JSON.stringify(block && student(block))} 期望：可獨立求解且符合合約；實際：${error.message}`);
        reported = true;
      }
    }
  }
  console.log(`${template.id}：種子 3000，不同題目 ${distinct.size}，通過 ${passed}`);
}
if (process.argv.includes('--exams')) {
  const { generateMathExam, studentView } = await import('../edu-hub/site/math-engine.js');
  const { MATH_UNITS } = await import('../edu-hub/site/math-templates.js');
  const { MATH_CURRICULUM } = await import('../edu-hub/site/math-curriculum.js');
  const known = new Set(MATH_CURRICULUM.map(x => x.code)), byId = new Map(MATH_TEMPLATES.map(t => [t.id, t]));
  for (const t of MATH_TEMPLATES) for (const code of [...t.curriculumCodes, ...t.prerequisiteCodes]) if (!known.has(code)) { console.error(`${t.id} 課綱碼不存在：${code}`); failures++; }
  for (const grade of [1, 2]) for (const mode of ['unit', 'mixed']) {
    const units = MATH_UNITS.filter(u => u.grade === grade).map(u => u.id), sets = new Set();
    let passed = 0, reported = false;
    for (let i = 0; i < 1000; i++) {
      const seed = (i * 7919 + 11).toString(16).padStart(8, '0');
      try {
        const exam = generateMathExam({grade, mode, units}, seed), view = studentView(exam);
        const items = exam.blocks.flatMap(b => b.items);
        if (exam.totalPoints !== 100 || items.reduce((n, x) => n + x.points, 0) !== 100) throw new Error('總分不是 100');
        if (items.some((x, n) => x.number !== n + 1)) throw new Error('題號不連續');
        if (new Set(exam.blocks.map(b => JSON.stringify(student(b)))).size !== exam.blocks.length) throw new Error('題目重複');
        if (/"(answer|solution|rubric|accepts|mistake)"/.test(JSON.stringify(view))) throw new Error('學生卷含答案');
        view.blocks.forEach((b, n) => {
          const full = exam.blocks[n], t = byId.get(full.templateId);
          if (t.grade !== grade || !units.includes(t.unit)) throw new Error('題目不在所選範圍');
          if (JSON.stringify(student(b)) !== JSON.stringify(student(full))) throw new Error('學生卷和答案卷不同步');
          check(full, t.id, grade);
        });
        sets.add(exam.blocks.map(b => b.templateId).join());
        passed++;
      } catch (error) {
        failures++;
        if (!reported) { console.error(`考卷失敗：${grade} 年級 ${mode} ${seed}：${error.message}`); reported = true; }
      }
    }
    console.log(`考卷 ${grade} 年級 ${mode}：1000 份，題型組合 ${sets.size}，通過 ${passed}`);
  }
}
console.log(`失敗種子數：${failures}`);
if (failures) process.exitCode = 1;
