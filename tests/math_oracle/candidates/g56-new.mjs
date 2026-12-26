// Puts the independently written solvers of the second batch together. Every solver that can read a question must give the same answer.
import {SOLVERS as p1} from './g56-part1.mjs';
import {SOLVERS as p2} from './g56-part2.mjs';
import {SOLVERS as p3} from './g56-part3.mjs';
import {SOLVERS as p4} from './g56-part4.mjs';
import {SOLVERS as p5} from './g56-part5.mjs';
import {SOLVERS as p6} from './g56-part6.mjs';
import {SOLVERS as p7} from './g56-part7.mjs';
import {SOLVERS as p8} from './g56-part8.mjs';
import {SOLVERS as p9} from './g56-part9.mjs';
import {SOLVERS as p10} from './g56-part10.mjs';
import {SOLVERS as p11} from './g56-part11.mjs';

const ALL = [p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11].flat();
export function solve({figure, items: [{prompt, response}]}) {
  const answers = [], reasons = [];
  for (const {match, solve: work} of ALL) {
    if (!(typeof match === 'function' ? match(prompt, figure, response) : match.test(prompt))) continue;
    try { answers.push(work(prompt, figure, response)); } catch (error) { reasons.push(error.message); }
  }
  if (!answers.length) throw new Error(`no answer: ${reasons.join(' / ') || 'unknown question'}`);
  if (answers.some(a => JSON.stringify(a) !== JSON.stringify(answers[0]))) throw new Error('the solvers disagree');
  return [answers[0]];
}
