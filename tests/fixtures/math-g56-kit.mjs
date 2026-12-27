// Shared by the grade 5–6 candidate files (Issue #152): offline questions, not in the exam and not published.
import {template, only, group, drawItem, pictured, numberItem, wordItem, numbersItem, choiceItem, compareItem, decimalItem, fracItem, dec, F, KIDS, steps, twoSteps, until, sum} from '../../edu-hub/site/math-kit.js';
export {only, group, drawItem, pictured, numberItem, wordItem, numbersItem, choiceItem, compareItem, decimalItem, fracItem, dec, F, KIDS, steps, twoSteps, until, sum};

export const q = (id, kind, codes, evidence, build) => template(id, id.slice(0, id.lastIndexOf('-')), kind, evidence, build, codes);
// A question whose content or curriculum code changed after its first review: the record of the new version must pass every gate again.
export const revised = (version, ...args) => ({...q(...args), version});
export const gcd = (a, b) => b ? gcd(b, a % b) : a;
export const lcm = (a, b) => a / gcd(a, b) * b;
export const claim = (who, text, right, solution, mistake) => {
  const PI = '圓周率用 3.14。', pi = text.endsWith(PI), said = pi ? text.slice(0, -PI.length) : text;
  return choiceItem(`${who}說：「${said}」說得對嗎？圈起來，再寫出理由。${pi ? PI : ''}`, ['對', '不對'], [right ? 0 : 1], {explain: true, solution, mistake, work: 'small'});
};
export const share = (a, b) => a % b ? F(a, b) : a / b;
export const EQUAL = '通分、約分或寫成帶分數，只要一樣大都算對。';
// Two proper fractions in lowest terms with different denominators, within the limits the curriculum sets for N-5-4:
// both denominators have one digit, or one is a multiple of the other, or multiplying by 2 to 5 is enough to find a common one.
const within = (b, d, m) => (b < 10 && d < 10) || b % d === 0 || d % b === 0 || (m / b <= 5 && m / d <= 5);
export const unlike = (rng, ok = () => true) => until(() => {
  const [b, d] = [rng.int(2, 12), rng.int(2, 12)];
  return {a: rng.int(1, b - 1), b, c: rng.int(1, d - 1), d, m: lcm(b, d)};
}, x => x.b !== x.d && x.m <= 60 && within(x.b, x.d, x.m) && gcd(x.a, x.b) === 1 && gcd(x.c, x.d) === 1 && ok(x, x.a * x.m / x.b, x.c * x.m / x.d));
export const top = (x, whole = 0) => (whole * x.b + x.a) * x.m / x.b;
// Choices in a random order: the first one given is right.
export const pickOne = (rng, prompt, right, wrong, extra) => { const all = rng.shuffle ? rng.shuffle([right, ...wrong]) : rng.sample([right, ...wrong], wrong.length + 1); return choiceItem(prompt, all, [all.indexOf(right)], extra); };
// A fraction answer in lowest terms; ends() writes the same result with the step that reduces it.
export const lowest = (prompt, n, d, unit, extra) => fracItem(prompt, 'fraction', {numerator: n / gcd(n, d), denominator: d / gcd(n, d)}, unit, {accepts: EQUAL, ...extra});
export const ends = (n, d) => { const g = gcd(n, d); return g > 1 ? `${F(n, d)} ＝ ${share(n / g, d / g)}` : F(n, d); };
// Marks for a two-step answer that do not fix which step comes first.
export const anyTwo = [{points: 4, desc: '用正確的方法求出需要的中間結果；算式、圖示或文字都可以'}, {points: 4, desc: '由中間結果求出正確的答案'}, {points: 2, desc: '寫出答案和單位'}];
