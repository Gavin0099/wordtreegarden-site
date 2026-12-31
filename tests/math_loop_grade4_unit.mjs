import test from 'node:test';
import assert from 'node:assert/strict';
import {createDesk} from '../prototypes/math-loop/loop.mjs';
import {
  PILOT, PILOTS, SKILLS, TEMPLATE_SKILLS, checkSkills, skillOf
} from '../prototypes/math-loop/skills.mjs';
import {MATH_TEMPLATES} from '../edu-hub/site/math-templates.js';
import {mathUnits} from '../edu-hub/site/math-textbooks.js';

const expected = {
  'c-twostep-b1': 'chain',
  'c-twostep-b2': 'share',
  'c-twostep-b3': 'share',
  'c-twostep-a1': 'chain',
  'c-twostep-a2': 'share',
  'c-twostep-a3': 'share',
  'c-twostep-d1': 'table',
  'c-twostep-d2': 'table',
  'c-twostep-r1': 'share',
  'c-twostep-r2': 'back',
  'c-twostep-r3': null,
  'd-twostep-b1': 'total',
  'd-twostep-a1': 'total',
  'd-twostep-r3': 'total',
  'd-twostep-b3': 'unit',
  'd-twostep-a3': 'unit',
  'd-twostep-b2': 'twice',
  'd-twostep-a2': 'twice',
  'd-twostep-a4': 'twice',
  'd-twostep-r1': 'twice',
  'd-twostep-d1': 'pick',
  'd-twostep-d2': 'pick',
  'd-twostep-r2': 'order',
  'd-mix-b1': 'order',
  'd-mix-b2': 'order',
  'd-mix-b3': 'order',
  'd-mix-b4': 'order',
  'd-mix-b5': 'order',
  'd-mix-r1': 'order',
  'd-mix-r2': 'order',
  'd-mix-a1': 'mixed',
  'd-mix-a2': 'mixed',
  'd-mix-d1': 'mixed',
  'd-mix-d2': null,
  'd-mix-r3': null
};

const fixedTime = Date.parse('2026-12-28T04:00:00.000Z');
const seed = n => (n >>> 0).toString(16).padStart(8, '0');
const codeIs = code => error => error?.code === code;
const forbidden = /診斷|精熟|粗心|落後|因為不會/;

function signedIn(options) {
  const desk = createDesk({now: () => fixedTime, ...options});
  desk.signIn({
    account: 'family',
    children: [{id: 'one', name: '一'}, {id: 'two', name: '二'}],
    expiresAt: fixedTime + 100000
  });
  return {desk, scope: desk.selectChild('one')};
}

function findPaper(desk, scope, publisher, skill, count = 2) {
  for (let n = 0; n < 500; n++) {
    const paper = desk.start(scope, {publisher, grade: 4, seed: seed(n)});
    if (paper.items.filter(item => item.skill === skill).length >= count) return paper;
  }
  assert.fail(`No paper with ${count} ${skill} items for ${publisher}`);
}

function markItems(desk, scope, paper, items, mark) {
  return desk.grade(
    scope,
    paper.id,
    Object.fromEntries(items.map(item => [item.number, mark])),
    paper.revision
  );
}

function questionKeys(exam) {
  return exam.blocks.flatMap(block => block.items.map(item => JSON.stringify([
    block.context ?? null,
    block.figure ?? null,
    item.prompt,
    item.figure ?? null,
    item.response
  ])));
}

test('all pilot templates have the hand-written mapping and actual version', () => {
  const topics = new Set(['c-twostep', 'd-mix', 'd-twostep']);
  const templates = MATH_TEMPLATES.filter(template => topics.has(template.topic));
  assert.deepEqual(
    templates.map(template => template.id).sort(),
    Object.keys(expected).sort()
  );
  for (const template of templates) {
    assert.equal(template.version, 1, template.id);
    assert.equal(skillOf(template.id, template.version), expected[template.id], template.id);
    assert.equal(TEMPLATE_SKILLS[template.id].version, template.version);
  }
  assert.throws(() => skillOf('d-mix-b1', 2), codeIs('UNMAPPED'));
  assert.deepEqual(checkSkills(SKILLS, TEMPLATE_SKILLS), []);
});

test('pilot units contain only pilot topics and follow their prerequisites', () => {
  assert.equal(PILOTS[3], PILOT);
  for (const grade of [3, 4]) {
    const pilot = PILOTS[grade];
    const topics = grade === 3 ? ['c-twostep'] : ['d-mix', 'd-twostep'];
    for (const [publisher, unitId] of Object.entries(pilot.units)) {
      const units = mathUnits(publisher, grade);
      const index = units.findIndex(unit => unit.id === unitId);
      assert.notEqual(index, -1, `${publisher} grade ${grade}`);
      assert.deepEqual([...units[index].topics].sort(), [...topics].sort());
      for (const before of pilot.before) {
        assert.ok(
          units.slice(0, index).some(unit => unit.topics.includes(before)),
          `${publisher} grade ${grade}: ${before}`
        );
      }
    }
  }
});

for (const publisher of ['kang-xuan', 'nan-yi', 'han-lin']) {
  test(`${publisher}: grade 4 review and retest`, () => {
    const {desk, scope} = signedIn();
    let paper = findPaper(desk, scope, publisher, 'twice');
    assert.equal(paper.items.length, 10);
    assert.equal(paper.createdAt, '2026-12-28T04:00:00.000Z');
    assert.equal(paper.config.grade, 4);
    assert.deepEqual(paper.config.units, ['1-8']);

    const wrong = paper.items.filter(item => item.skill === 'twice');
    paper = markItems(desk, scope, paper, wrong, 'wrong');
    assert.equal(desk.status(scope, 4).find(state => state.id === 'twice').state, 'review');

    let retest;
    for (let n = 10000; n < 10100; n++) {
      try {
        const candidate = desk.retest(scope, {skills: ['twice'], seed: seed(n)});
        if (candidate.items.filter(item => item.skill === 'twice').length >= 2) {
          retest = candidate;
          break;
        }
      } catch (error) {
        if (error.code !== 'NOT_ENOUGH') throw error;
      }
    }
    assert.ok(retest, 'a retest with two target items is available');
    assert.ok(retest.targets.includes('twice'));
    assert.equal(retest.createdAt, '2026-12-28T04:00:00.000Z');
    const previousKeys = new Set(
      desk.papers(scope)
        .filter(receipt => receipt.id !== retest.id)
        .flatMap(receipt => questionKeys(desk.exam(scope, receipt.id)))
    );
    for (const key of questionKeys(desk.exam(scope, retest.id))) {
      assert.equal(previousKeys.has(key), false);
    }
    const right = retest.items.filter(item => item.skill === 'twice').slice(0, 2);
    markItems(desk, scope, retest, right, 'right');
    assert.equal(desk.status(scope, 4).find(state => state.id === 'twice').state, 'retested');
  });
}

test('unmarked and partial items do not create evidence or suggestions', () => {
  const {desk, scope} = signedIn();
  let paper = findPaper(desk, scope, 'nan-yi', 'twice');
  assert.ok(desk.status(scope, 4).every(state => state.state === 'unassessed'));
  assert.deepEqual(desk.suggest(scope, 4), []);
  paper = markItems(desk, scope, paper, paper.items.slice(0, 2), 'partial');
  assert.ok(desk.status(scope, 4).every(state => state.state === 'unassessed'));
  assert.deepEqual(desk.suggest(scope, 4), []);
});

// A deterministic bank makes the suggestion scenarios independent of random
// template selection while retaining the receipt and grading APIs.
function syntheticExam(config, examSeed) {
  const templates = config.grade === 3
    ? ['c-twostep-b2', 'c-twostep-b2', 'c-twostep-b1',
       'c-twostep-b1', 'c-twostep-d1', 'c-twostep-d1',
       'c-twostep-r2', 'c-twostep-r2', 'c-twostep-b3',
       'c-twostep-a3']
    : ['d-twostep-b2', 'd-twostep-a2', 'd-twostep-b3',
       'd-twostep-a3', 'd-twostep-b1', 'd-twostep-a1',
       'd-twostep-d1', 'd-twostep-d2', 'd-mix-b1',
       'd-mix-a1'];
  return {
    examId: `exam-${examSeed}`,
    config,
    seed: examSeed,
    engineVersion: 'test',
    blocks: templates.map((templateId, index) => ({
      templateId,
      templateVersion: 1,
      items: [{
        number: index + 1,
        prompt: `${examSeed}-${index}`,
        response: `${index}`,
        answer: `${index}`
      }]
    }))
  };
}

test('suggestions use wrong evidence and direct needs without duplicates', () => {
  const {desk, scope} = signedIn({generate: syntheticExam});
  let paper = desk.start(scope, {publisher: 'nan-yi', grade: 4, seed: seed(1)});
  paper = markItems(desk, scope, paper, [paper.items[0]], 'wrong');
  let suggestions = desk.suggest(scope, 4);
  assert.deepEqual(suggestions.map(({skill, action}) => [skill, action]), [
    ['twice', 'retest']
  ]);
  assert.deepEqual(suggestions[0].evidence, [{receiptId: paper.id, number: 1}]);

  paper = markItems(desk, scope, paper, [paper.items[1]], 'wrong');
  suggestions = desk.suggest(scope, 4);
  assert.deepEqual(suggestions.map(({skill, action, because}) => [skill, action, because]), [
    ['share', 'check', 'twice'],
    ['twice', 'retest', null]
  ]);
  assert.deepEqual(suggestions[0].evidence, [
    {receiptId: paper.id, number: 1},
    {receiptId: paper.id, number: 2}
  ]);
  assert.ok(Object.isFrozen(suggestions));
  assert.ok(Object.isFrozen(suggestions[0].evidence));

  paper = markItems(desk, scope, paper, paper.items.slice(2, 4), 'wrong');
  suggestions = desk.suggest(scope, 4);
  assert.equal(suggestions.filter(item => item.skill === 'share').length, 1);
  assert.equal(suggestions.find(item => item.skill === 'share').because, 'unit');

  let grade3 = desk.start(scope, {publisher: 'nan-yi', seed: seed(2)});
  grade3 = markItems(desk, scope, grade3, [grade3.items[0]], 'wrong');
  suggestions = desk.suggest(scope, 4);
  const first = suggestions.find(item => item.skill === 'share');
  assert.equal(first.action, 'first');
  assert.equal(first.because, 'unit');

  grade3 = markItems(desk, scope, grade3, [grade3.items[0]], 'right');
  suggestions = desk.suggest(scope, 4);
  assert.equal(suggestions.some(item => item.skill === 'share'), false);

  for (const item of suggestions) assert.doesNotMatch(item.why, forbidden);
  for (const skill of SKILLS) assert.doesNotMatch(skill.why, forbidden);
  for (const entry of Object.values(TEMPLATE_SKILLS)) assert.doesNotMatch(entry.why, forbidden);
});

test('a question left unmarked on one paper still counts when it is marked on a later one', () => {
  const same = (config, examSeed) => {
    const exam = syntheticExam(config, examSeed);
    exam.blocks[0].items[0].prompt = 'the same question';
    return exam;
  };
  const {desk, scope} = signedIn({generate: same});
  const first = desk.start(scope, {publisher: 'nan-yi', grade: 4, seed: seed(1)});
  let second = desk.start(scope, {publisher: 'nan-yi', grade: 4, seed: seed(2)});
  second = markItems(desk, scope, second, [second.items[0]], 'wrong');
  const twice = () => desk.status(scope, 4).find(state => state.id === 'twice');
  assert.deepEqual([twice().state, twice().wrong, twice().reasons[0].receiptId], ['review', 1, second.id]);
  // Marked on both: only the earlier one is evidence, so doing it again is not new learning.
  const marked = markItems(desk, scope, first, [first.items[0]], 'wrong');
  assert.deepEqual([twice().wrong, twice().reasons[0].receiptId], [1, first.id]);
  assert.deepEqual(marked.markedAt, {1: '2026-12-28T04:00:00.000Z'});
  assert.deepEqual(markItems(desk, scope, marked, [marked.items[0]], 'unmarked').markedAt, {});
});

test('defaults, errors, isolation, scope and grade-specific retests', () => {
  const {desk, scope} = signedIn({generate: syntheticExam});
  assert.equal(desk.status(scope).length, 4);
  assert.throws(
    () => desk.start(scope, {publisher: 'kang-xuan', seed: seed(1)}),
    codeIs('UNSUPPORTED')
  );
  assert.throws(
    () => desk.start(scope, {publisher: 'nan-yi', grade: 5, seed: seed(1)}),
    codeIs('UNSUPPORTED')
  );
  assert.throws(() => desk.status(scope, 9), codeIs('UNSUPPORTED'));
  assert.throws(
    () => desk.retest(scope, {skills: ['twice'], grade: 3, seed: seed(1)}),
    codeIs('UNMAPPED')
  );
  assert.throws(
    () => desk.retest(scope, {skills: ['twice'], grade: 4, seed: seed(1)}),
    codeIs('NOT_ENOUGH')
  );

  let grade4 = desk.start(scope, {publisher: 'kang-xuan', grade: 4, seed: seed(3)});
  grade4 = markItems(desk, scope, grade4, grade4.items.slice(0, 2), 'wrong');
  desk.start(scope, {publisher: 'han-lin', seed: seed(4)});
  const retest = desk.retest(scope, {grade: 4, seed: seed(5)});
  assert.equal(retest.config.grade, 4);
  assert.equal(retest.config.publisher, 'kang-xuan');
  assert.deepEqual(retest.targets, ['twice']);

  const other = desk.selectChild('two');
  assert.ok(desk.status(other, 4).every(state => state.state === 'unassessed'));
  assert.deepEqual(desk.suggest(other, 4), []);
  assert.deepEqual(desk.papers(other), []);
  assert.throws(() => desk.suggest(scope, 4), codeIs('STALE_SCOPE'));
});

test('checkSkills reports missing grades and higher-grade prerequisites', () => {
  const skills = [
    {id: 'low', grade: 3, needs: ['high'], why: '說明。'},
    {id: 'high', grade: 4, needs: [], why: '說明。'},
    {id: 'missing', needs: [], why: '說明。'}
  ];
  const map = {
    a: {skill: 'low', why: '說明。'},
    b: {skill: 'high', why: '說明。'},
    c: {skill: 'missing', why: '說明。'}
  };
  const problems = checkSkills(skills, map);
  assert.ok(problems.some(problem => problem.includes('缺少年級') && problem.includes('missing')));
  assert.ok(problems.some(problem => problem.includes('年級較高') && problem.includes('low')));
});
