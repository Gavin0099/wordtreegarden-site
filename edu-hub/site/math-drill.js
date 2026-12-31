// A drill samples distinct facts without replacement. Mixed papers draw equally from
// both learned skills, and never borrow a question from a different number range.
import {assembleMathPaper, MathExamError, random} from './math-engine.js';
import {numberItem, only, verticalItem} from './math-kit.js';
import {mathUnits} from './math-textbooks.js';

const SKILLS = {
  add10: {topic: 'a-add10', name: '10 以內加法', mistake: '往後數時，把第一個加數也算了一次。'},
  sub10: {topic: 'a-sub10', name: '10 以內減法', mistake: '往回數時，多數或少數了一個。'},
  add18: {topic: 'a-add18', name: '湊十加法（和為 11～18）', mistake: '湊成 10 以後，忘了加剩下的數。'},
  sub18: {topic: 'a-sub18', name: '退位減法（從 11～18 減）', mistake: '先減到 10，忘了繼續減。'},
  carry: {topic: 'b-calc2', name: '二位數進位加法（和小於 100）', mistake: '個位滿十，十位忘了加 1。'},
  borrow: {topic: 'b-calc2', name: '二位數退位減法', mistake: '向十位借了 1 個十，十位忘了少 1。'},
};
const RANGES = [
  {grade: 1, plus: 'add10', minus: 'sub10', id: 'mix10', name: '10 以內加減混合'},
  {grade: 1, plus: 'add18', minus: 'sub18', id: 'mix18', name: '湊十加法與退位減法混合（18 以內）'},
  {grade: 2, plus: 'carry', minus: 'borrow', id: 'mix2', name: '二位數進位加法與退位減法混合'},
];

export function drillChoices(publisher, grade) {
  const book = mathUnits(publisher, grade);
  const choices = [];
  for (const range of RANGES.filter(r => r.grade === grade)) {
    const {plus, minus, id, name} = range;
    const add = book.find(unit => unit.topics.includes(SKILLS[plus].topic));
    const sub = book.find(unit => unit.topics.includes(SKILLS[minus].topic));
    if (add) choices.push({id: plus, name: SKILLS[plus].name, units: [add.id], range, skills: [plus]});
    if (sub) choices.push({id: minus, name: SKILLS[minus].name, units: [sub.id], range, skills: [minus]});
    if (add && sub) choices.push({id, name, units: [...new Set([add.id, sub.id])], range, skills: [plus, minus]});
  }
  return choices;
}

// A fact x + y = total also supplies the inverse subtraction total − y = x.
function facts({grade, id}) {
  const pool = [];
  const min = grade === 1 ? 1 : 10;
  const max = grade === 1 ? 9 : 89;
  for (let x = min; x <= max; x++) {
    for (let y = min; y <= max; y++) {
      const total = x + y;
      if (id === 'mix10' && total > 10) continue;
      if (id === 'mix18' && total <= 10) continue;
      if (grade === 2 && (total >= 100 || x % 10 + y % 10 < 10)) continue;
      pool.push({x, y, total});
    }
  }
  return pool;
}

function question(range, skill, {x, y, total}) {
  const {name, topic, mistake} = SKILLS[skill];
  const add = skill === range.plus;
  const a = add ? x : total, answer = add ? total : x;
  const expression = `${a} ${add ? '＋' : '－'} ${y}`;
  const solution = [];
  if (range.grade === 2) {
    solution.push(add ? `個位相加是 ${a % 10 + y % 10}，向十位進 1。` : `向十位借 1 個十，個位用 ${a % 10 + 10} 減 ${y % 10}。`);
  } else if (range.id === 'mix18') {
    solution.push(add ? `先拿 ${10 - x} 湊成 10，再加 ${total - 10}。` : `先減 ${total - 10} 到 10，再減 ${10 - x}。`);
  } else {
    solution.push(`從 ${a} 往${add ? '後' : '回'}數 ${y} 個。`);
  }
  solution.push(`${expression} ＝ ${answer}`);
  const item = range.grade === 2
    ? verticalItem(a, add ? '+' : '-', y, {solution, mistake})
    : numberItem(`${expression} ＝（　　）`, answer, '', {solution, mistake, work: 'small'});
  const template = {id: `drill-${skill}`, version: 1, kind: 'basic', evidence: name, codes: [range.grade === 1 ? 'N-1-3' : 'N-2-2']};
  return {template, topic, data: only(item)};
}

export function generateMathDrill({publisher, grade, drill, count}, seed) {
  if (!drill) throw new MathExamError('NO_DRILL');
  const choice = drillChoices(publisher, grade).find(option => option.id === drill);
  if (!choice || ![10, 20].includes(count)) throw new MathExamError('BAD_CONFIG');
  if (typeof seed !== 'string' || !/^[0-9a-f]{8}$/.test(seed)) throw new MathExamError('BAD_SEED');
  const config = {publisher, grade, drill, count, units: choice.units, drillName: choice.name};
  const rng = random(seed, config);
  const pool = facts(choice.range);
  if (pool.length < count) throw new MathExamError('NOT_ENOUGH', pool.length);
  const questions = rng.sample(pool, count).map((fact, i) =>
    question(choice.range, choice.skills[i % choice.skills.length], fact));
  return assembleMathPaper(config, seed, rng.shuffle(questions), {basic: count, applied: 0, data: 0, reason: 0});
}
