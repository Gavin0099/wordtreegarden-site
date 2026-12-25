// Helpers shared by the question files. Rubric points are written for a 10-point question; the engine scales them.
const digits = (n, size = 4) => Array.from({length: size}, (_, i) => Math.floor(n / 10 ** i) % 10);
export const countCarries = (a, b) => {
  const x = digits(a), y = digits(b);
  let carry = 0, count = 0;
  for (let i = 0; i < 4; i++) { carry = x[i] + y[i] + carry > 9 ? 1 : 0; count += carry; }
  return count;
};
export const countBorrows = (a, b) => {
  const x = digits(a), y = digits(b);
  let borrow = 0, count = 0;
  for (let i = 0; i < 4; i++) { borrow = x[i] - y[i] - borrow < 0 ? 1 : 0; count += borrow; }
  return count;
};
// Redraw until the numbers fit the limits; every caller's range must have many valid draws.
export function until(draw, ok) {
  for (let i = 0; i < 2000; i++) { const value = draw(); if (ok(value)) return value; }
  throw new Error('template range has no valid draw');
}
export const sum = list => list.reduce((a, b) => a + b, 0);
export const range = (from, to) => Array.from({length: to - from + 1}, (_, i) => from + i);
export const LABELS = ['甲', '乙', '丙', '丁'];
export const KIDS = ['小安', '小禾', '小宇', '小晴', '阿哲', '小芸'];

export const whole = desc => [{points: 10, desc}];
export const steps = [{points: 4, desc: '列式、畫圖、文字或數數的記號能表示題意'}, {points: 4, desc: '計算正確'}, {points: 2, desc: '在答的位置寫出正確的結果'}];
export const twoSteps = [{points: 4, desc: '第一步的列式或圖示與結果正確'}, {points: 4, desc: '第二步的列式或圖示與結果正確'}, {points: 2, desc: '在答的位置寫出正確的結果'}];
const anyWay = '可以用算式、畫圖或數一數，方法不限。';

// One number. extra: {solution:[], mistake, accepts?, rubric?, work?, figure?}
export const numberItem = (prompt, value, unit, extra) => ({prompt, ...(extra.figure ? {figure: extra.figure} : {}),
  response: {type: 'number', unit, ...(extra.equation ? {equation: true} : {})}, answer: {kind: 'number', value},
  points: 10, rubric: extra.rubric ?? whole('答案正確'), solution: extra.solution, accepts: extra.accepts ?? (extra.rubric ? anyWay : '只看答案的數是否正確。'),
  mistake: extra.mistake, work: extra.work ?? 'none'});
// A word problem with room for an equation or a drawing.
export const wordItem = (prompt, value, unit, extra) => numberItem(prompt, value, unit, {equation: true, rubric: steps, work: 'large', accepts: anyWay, ...extra});
// Several blanks with their own units: parts = [{unit, value}]
export const numbersItem = (prompt, parts, extra) => ({...numberItem(prompt, 0, '', extra), response: {type: 'numbers', units: parts.map(p => p.unit), ...(parts[0].label ? {labels: parts.map(p => p.label)} : {}), ...(extra.equation ? {equation: true} : {})}, answer: {kind: 'numbers', values: parts.map(p => p.value)}, accepts: extra.accepts ?? '每一格都要對。'});
const SIGN = {'+': '＋', '-': '－', '×': '×', '÷': '÷'};
// Decimals are exact text: dec(35, 1) is '3.5'; dec(40, 1) is '4'.
export const dec = (scaled, places = 1) => { const s = String(scaled).padStart(places + 1, '0'); return places ? `${s.slice(0, -places)}.${s.slice(-places)}`.replace(/\.?0+$/, '') : s; };
// a and b are whole numbers, or decimal text for op + - × (b stays a whole number for ×). '÷' asks for a quotient and a remainder.
const written = (a, op, b) => {
  const places = Math.max(...[a, b].map(x => String(x).split('.')[1]?.length ?? 0)), unit = 10 ** places, [x, y] = [a, b].map(v => Math.round(Number(v) * unit));
  if (op === '÷') return {kind: 'numbers', values: [Math.floor(a / b), a % b]};
  const value = op === '+' ? x + y : op === '-' ? x - y : x * Number(b);
  return places ? {kind: 'decimal', value: dec(value, places)} : {kind: 'number', value};
};
export const verticalItem = (a, op, b, extra) => ({...numberItem(`用直式算算看：${a} ${SIGN[op]} ${b}${op === '÷' ? '' : ' ＝（　　）'}`, 0, '', extra), response: {type: 'vertical', op, a, b}, answer: written(a, op, b), accepts: extra.accepts ?? '直式的格子已經印好，算對就給分，寫得不整齊不扣分。', work: 'none'});
export const compareItem = (left, right, extra) => ({...numberItem(extra.prompt ?? '在○裡填入＞、＜或＝。', 0, '', extra), response: {type: 'compare', left, right}, answer: {kind: 'compare', value: extra.value ?? (left > right ? '>' : left < right ? '<' : '=')}, accepts: extra.accepts ?? '符號的開口方向要正確。'});
// indexes: correct options from 0. extra.multi: more than one may be right; extra.explain: one line for a reason.
export const choiceItem = (prompt, options, indexes, extra) => ({prompt, ...(extra.figure ? {figure: extra.figure} : {}),
  response: {type: 'choice', options, multi: !!extra.multi, ...(extra.explain ? {explain: true} : {})},
  answer: {kind: 'choice', indexes: [...indexes].sort((a, b) => a - b)}, points: 10,
  rubric: extra.rubric ?? (extra.explain ? [{points: 5, desc: '圈選正確'}, {points: 5, desc: '理由說得通'}] : whole(extra.multi ? '全部圈對' : '圈選正確')),
  solution: extra.solution, accepts: extra.accepts ?? (extra.explain ? '選的答案圈選、打勾或寫字都可以；理由可以寫字、寫算式或畫圖。' : '圈選、打勾或寫出選項都可以。'), mistake: extra.mistake, work: extra.work ?? 'none'});
export const orderItem = (prompt, values, extra) => ({...numberItem(prompt, 0, '', extra), response: {type: 'order', count: values.length}, answer: {kind: 'order', values}, accepts: extra.accepts ?? '順序和每個數都要對。'});
export const fractionItem = (prompt, denominator, extra) => ({...numberItem(prompt, 0, '', extra), response: {type: 'fraction'}, answer: {kind: 'fraction', numerator: 1, denominator}, accepts: extra.accepts ?? '寫成分數或寫「幾分之一」都可以。'});
// Text markup for fractions: F(3, 4) is '[3/4]' and F(3, 4, 1) is '[1 3/4]'; the paper prints them as stacked fractions.
export const F = (n, d, whole = 0) => `[${whole ? `${whole} ` : ''}${n}/${d}]`;
// form: 'fraction' (proper or improper) or 'mixed'. value = {whole?, numerator, denominator}. The answer is not simplified.
export const fracItem = (prompt, form, value, unit, extra) => ({...numberItem(prompt, 0, unit, extra), response: {type: 'fraction', form, unit, ...(extra.equation ? {equation: true} : {})}, answer: {kind: 'fraction', ...value}, accepts: extra.accepts ?? '和答案一樣大的分數都算對。'});
// value is decimal text, for example dec(35, 1).
export const decimalItem = (prompt, value, unit, extra) => ({...numberItem(prompt, 0, unit, extra), response: {type: 'decimal', unit, ...(extra.equation ? {equation: true} : {})}, answer: {kind: 'decimal', value: String(value)}});
// Quotient and remainder of a word problem or a horizontal division.
export const divItem = (prompt, a, b, units, extra) => ({...numbersItem(prompt, units.map((unit, i) => ({unit, value: i ? a % b : Math.floor(a / b)})), extra), response: {type: 'numbers', units, labels: ['商', '餘數'], ...(extra.equation ? {equation: true} : {})}});
// Drawing on the printed figure or in an empty space; the rubric must say what counts as correct.
export const drawItem = (prompt, example, extra) => ({...numberItem(prompt, 0, '', extra), response: {type: 'draw'}, answer: {kind: 'draw', example}});

export const only = item => ({context: null, figure: null, items: [item]});
export const pictured = (figure, item) => ({context: null, figure, items: [item]});
// Two or three questions about the same text and figure. Each must be answerable without the others.
export const group = (context, figure, items) => ({context, figure, items});
// kind: basic | applied | data | reason. codes defaults to the topic's curriculum codes.
export const template = (id, topic, kind, evidence, build, codes = null) => ({id, version: 1, topic, kind, evidence, codes, build});
