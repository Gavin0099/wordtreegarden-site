// Shared by the grade 5–6 candidate files (Issue #152): offline questions, not in the exam and not published.
import {template, only, pictured, numberItem, wordItem, numbersItem, choiceItem, compareItem, decimalItem, fracItem, dec, F, KIDS, steps, twoSteps, until, sum} from '../../edu-hub/site/math-kit.js';
export {only, pictured, numberItem, wordItem, numbersItem, choiceItem, compareItem, decimalItem, fracItem, dec, F, KIDS, steps, twoSteps, until, sum};

export const q = (id, kind, codes, evidence, build) => template(id, id.slice(0, id.lastIndexOf('-')), kind, evidence, build, codes);
export const gcd = (a, b) => b ? gcd(b, a % b) : a;
export const lcm = (a, b) => a / gcd(a, b) * b;
export const claim = (who, text, right, solution, mistake) => {
  const PI = '圓周率用 3.14。', pi = text.endsWith(PI), said = pi ? text.slice(0, -PI.length) : text;
  return choiceItem(`${who}說：「${said}」說得對嗎？圈起來，再寫出理由。${pi ? PI : ''}`, ['對', '不對'], [right ? 0 : 1], {explain: true, solution, mistake, work: 'small'});
};
export const share = (a, b) => a % b ? F(a, b) : a / b;
export const EQUAL = '通分、約分或寫成帶分數，只要一樣大都算對。';
// Two proper fractions in lowest terms with different denominators and a common denominator up to 60.
export const unlike = (rng, ok = () => true) => until(() => {
  const [b, d] = [rng.int(2, 12), rng.int(2, 12)];
  return {a: rng.int(1, b - 1), b, c: rng.int(1, d - 1), d, m: lcm(b, d)};
}, x => x.b !== x.d && x.m <= 60 && gcd(x.a, x.b) === 1 && gcd(x.c, x.d) === 1 && ok(x, x.a * x.m / x.b, x.c * x.m / x.d));
export const top = (x, whole = 0) => (whole * x.b + x.a) * x.m / x.b;
// Choices in a random order: the first one given is right.
export const pickOne = (rng, prompt, right, wrong, extra) => { const all = rng.shuffle ? rng.shuffle([right, ...wrong]) : rng.sample([right, ...wrong], wrong.length + 1); return choiceItem(prompt, all, [all.indexOf(right)], extra); };
// A fraction answer in lowest terms; ends() writes the same result with the step that reduces it.
export const lowest = (prompt, n, d, unit, extra) => fracItem(prompt, 'fraction', {numerator: n / gcd(n, d), denominator: d / gcd(n, d)}, unit, {accepts: EQUAL, ...extra});
export const ends = (n, d) => { const g = gcd(n, d); return g > 1 ? `${F(n, d)} ＝ ${share(n / g, d / g)}` : F(n, d); };
