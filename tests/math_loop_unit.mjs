import test from 'node:test';
import assert from 'node:assert/strict';
import { createDesk } from '../prototypes/math-loop/loop.mjs';
import {
  PILOT, SKILLS, TEMPLATE_SKILLS, skillOf, checkSkills,
} from '../prototypes/math-loop/skills.mjs';
import * as engine from '../edu-hub/site/math-engine.js';
import * as textbooks from '../edu-hub/site/math-textbooks.js';
import * as templates from '../edu-hub/site/math-templates.js';
import * as curriculum from '../edu-hub/site/math-curriculum.js';

const ids = ['chain', 'share', 'table', 'back'];
const mapping = {
  'c-twostep-b1': 'chain', 'c-twostep-a1': 'chain',
  'c-twostep-b2': 'share', 'c-twostep-b3': 'share', 'c-twostep-a2': 'share', 'c-twostep-a3': 'share', 'c-twostep-r1': 'share',
  'c-twostep-d1': 'table', 'c-twostep-d2': 'table', 'c-twostep-r2': 'back', 'c-twostep-r3': null,
};
const seed = n => n.toString(16).padStart(8, '0');
const clone = value => structuredClone(value);
const error = (code, fn) => assert.throws(fn, err => err.code === code);

function objects(value, seen = new Set()) {
  if (!value || typeof value !== 'object' || seen.has(value)) return [];
  seen.add(value);
  return [value, ...Object.values(value).flatMap(item => objects(item, seen))];
}

function setup(now = () => 0) {
  const desk = createDesk({ now });
  desk.signIn({
    account: 'family-a',
    children: [{ id: 'a', name: '小安' }, { id: 'b', name: '小明' }],
    expiresAt: 1000,
  });
  return { desk, scope: desk.selectChild('a') };
}

function start(desk, scope, n = 1) {
  return desk.start(scope, { publisher: 'nan-yi', seed: seed(n) });
}

function state(desk, scope, id) {
  return desk.status(scope).find(item => item.id === id);
}

function markFor(receipt, skill, mark, count = 1) {
  const items = receipt.items.filter(item => item.skill === skill).slice(0, count);
  assert.equal(items.length, count);
  return Object.fromEntries(items.map(item => [item.number, mark]));
}

function allKeys(value) {
  return objects(value).flatMap(item => Object.keys(item));
}

test('mapping covers the pilot', () => {
  assert.deepEqual(SKILLS.filter(item => item.grade === 3).map(item => item.id), ids);
  assert.deepEqual(Object.keys(TEMPLATE_SKILLS).filter(id => id.startsWith('c-twostep-')).sort(), Object.keys(mapping).sort());
  assert.deepEqual(checkSkills(SKILLS, TEMPLATE_SKILLS), []);
  assert.deepEqual(SKILLS.find(item => item.id === 'table').needs, ['share']);
  assert.deepEqual(SKILLS.find(item => item.id === 'back').needs, ['share']);
  assert.deepEqual(SKILLS.find(item => item.id === 'chain').needs, []);
  assert.deepEqual(SKILLS.find(item => item.id === 'share').needs, []);

  const bank = objects(templates);
  for (const [id, skill] of Object.entries(mapping)) {
    const entry = TEMPLATE_SKILLS[id];
    assert.equal(entry.skill, skill);
    assert.ok(entry.why);
    assert.equal(skillOf(id, entry.version), skill);
    assert.ok(bank.some(item => item.id === id && item.version === entry.version));
    error('UNMAPPED', () => skillOf(id, 'unknown-version'));
  }
  error('UNMAPPED', () => skillOf('unknown-template', 1));
});

test('skill validation rejects invalid graphs', () => {
  const duplicate = clone(SKILLS);
  duplicate.push(clone(duplicate[0]));
  assert.notEqual(checkSkills(duplicate, TEMPLATE_SKILLS).length, 0);

  const missing = clone(SKILLS);
  missing[0].needs = ['missing'];
  assert.notEqual(checkSkills(missing, TEMPLATE_SKILLS).length, 0);

  const cycle = clone(SKILLS);
  cycle[0].needs = ['table'];
  cycle.find(item => item.id === 'share').needs = ['chain'];
  assert.notEqual(checkSkills(cycle, TEMPLATE_SKILLS).length, 0);

  const orphan = clone(SKILLS);
  orphan.push({ id: 'orphan', name: '孤兒', needs: [], why: 'test' });
  assert.notEqual(checkSkills(orphan, TEMPLATE_SKILLS).length, 0);

  const badMap = clone(TEMPLATE_SKILLS);
  badMap['c-twostep-b1'].skill = 'missing';
  assert.notEqual(checkSkills(SKILLS, badMap).length, 0);

  const noWhy = clone(TEMPLATE_SKILLS);
  noWhy['c-twostep-b1'].why = '';
  assert.notEqual(checkSkills(SKILLS, noWhy).length, 0);

  const noSkillWhy = clone(SKILLS);
  noSkillWhy[0].why = '';
  assert.notEqual(checkSkills(noSkillWhy, TEMPLATE_SKILLS).length, 0);
});

test('prerequisites precede pilot units', () => {
  assert.equal(PILOT.topic, 'c-twostep');
  assert.equal(PILOT.grade, 3);
  assert.equal(PILOT.code, 'N-3-7');
  assert.deepEqual(PILOT.before, ['c-add4', 'c-mul1', 'c-div2']);
  assert.deepEqual(PILOT.units, { 'nan-yi': '2-4', 'han-lin': '2-5' });

  for (const publisher of ['nan-yi', 'han-lin', 'kang-xuan']) {
    const units = textbooks.mathUnits(publisher, 3);
    const pilotIndex = units.findIndex(unit => unit.topics.includes(PILOT.topic));
    assert.ok(pilotIndex >= 0);
    for (const topic of PILOT.before) {
      assert.ok(units.findIndex(unit => unit.topics.includes(topic)) < pilotIndex);
      assert.ok(units.some(unit => unit.topics.includes(topic)));
    }
    if (publisher in PILOT.units) {
      const unit = units.find(item => item.id === PILOT.units[publisher]);
      assert.ok(unit);
      assert.deepEqual(unit.topics, ['c-twostep']);
    }
  }
  assert.ok(objects(curriculum).some(item =>
    item.code === PILOT.code && item.grade === 3
  ));
});

test('review and retest follow corrected marks', () => {
  const { desk, scope } = setup();
  const first = start(desk, scope);
  const target = first.items.find(item => item.skill).skill;
  const wrong = markFor(first, target, 'wrong');
  let graded = desk.grade(scope, first.id, wrong, first.revision);
  assert.equal(state(desk, scope, target).state, 'review');

  let rightCount = 0;
  let last;
  for (let n = 2; rightCount < 2 && n < 20; n++) {
    const paper = desk.retest(scope, { skills: [target], seed: seed(n) });
    assert.deepEqual(paper.targets, [target]);
    assert.equal(paper.items.length, 10);
    assert.ok(paper.items.some(item => item.skill === target));

    const exam = desk.exam(scope, paper.id);
    assert.deepEqual(engine.checkMathExam(exam), []);
    const view = JSON.parse(paper.student);
    assert.deepEqual(view, engine.studentView(exam));

    const available = paper.items.filter(item => item.skill === target);
    const marks = Object.fromEntries(
      available.slice(0, 2 - rightCount).map(item => [item.number, 'right'])
    );
    last = desk.grade(scope, paper.id, marks, paper.revision);
    rightCount += Object.keys(marks).length;
  }
  assert.equal(rightCount, 2);
  assert.equal(state(desk, scope, target).state, 'retested');
  assert.ok(state(desk, scope, target).since >= 2);

  const item = last.items.find(entry => entry.skill === target);
  last = desk.grade(scope, last.id, { [item.number]: 'wrong' }, last.revision);
  assert.equal(state(desk, scope, target).state, 'review');

  graded = desk.grade(scope, first.id,
    Object.fromEntries(Object.keys(wrong).map(number => [number, 'right'])),
    graded.revision);
  assert.equal(state(desk, scope, target).state, 'review');

  desk.grade(scope, last.id, { [item.number]: 'right' }, last.revision);
  assert.equal(state(desk, scope, target).state, 'seen');
});

test('partial and unmarked are not evidence', () => {
  const { desk, scope } = setup();
  const paper = start(desk, scope);
  assert.ok(desk.status(scope).every(item => item.state === 'unassessed'));

  const item = paper.items.find(entry => entry.skill);
  desk.grade(scope, paper.id, { [item.number]: 'partial' }, paper.revision);
  const result = state(desk, scope, item.skill);
  assert.equal(result.state, 'unassessed');
  assert.equal(result.right, 0);
  assert.equal(result.wrong, 0);
  assert.ok(desk.status(scope).every(entry =>
    ['unassessed', 'review', 'retested', 'seen'].includes(entry.state)
  ));
});

test('start and grade are idempotent', () => {
  const { desk, scope } = setup();
  const paper = start(desk, scope);
  assert.deepEqual(start(desk, scope), paper);
  assert.equal(desk.papers(scope).length, 1);

  const updated = desk.grade(scope, paper.id, { 1: 'right' }, paper.revision);
  assert.equal(updated.revision, paper.revision + 1);
  assert.deepEqual(updated.history.at(-1), paper.marks);
  assert.deepEqual(desk.grade(scope, paper.id, { 1: 'right' }, paper.revision), updated);
  assert.deepEqual(desk.grade(scope, paper.id, { 1: 'right' }, updated.revision), updated);

  const before = desk.papers(scope);
  error('CONFLICT', () => desk.grade(scope, paper.id, { 1: 'wrong' }, paper.revision));
  assert.deepEqual(desk.papers(scope), before);

  for (const marks of [{}, { 0: 'right' }, { 11: 'wrong' }, { 1: 'invalid' }]) {
    error('BAD_MARK', () => desk.grade(scope, paper.id, marks, updated.revision));
    assert.deepEqual(desk.papers(scope), before);
  }
});

test('scopes isolate children and accounts', () => {
  let time = 0;
  const { desk, scope: a } = setup(() => time);
  const paper = start(desk, a);
  desk.grade(a, paper.id, { 1: 'wrong' }, paper.revision);

  const b = desk.selectChild('b');
  error('STALE_SCOPE', () => desk.papers(a));
  assert.deepEqual(desk.papers(b), []);
  assert.ok(desk.status(b).every(item => item.state === 'unassessed'));
  error('STALE_SCOPE', () => desk.papers({ ...b }));
  error('NO_CHILD', () => desk.selectChild('unknown'));

  desk.signOut();
  error('NO_SCOPE', () => desk.papers(b));
  desk.signIn({
    account: 'family-b',
    children: [{ id: 'a', name: '另一位小安' }],
    expiresAt: 1000,
  });
  const other = desk.selectChild('a');
  assert.deepEqual(desk.papers(other), []);
  assert.ok(desk.status(other).every(item => item.state === 'unassessed'));
  error('STALE_SCOPE', () => desk.papers(b));

  desk.signIn({
    account: 'family-a',
    children: [{ id: 'a', name: '小安' }],
    expiresAt: 1000,
  });
  const again = desk.selectChild('a');
  assert.equal(desk.papers(again).length, 1);
  assert.equal(desk.papers(again)[0].marks[1], 'wrong');
  time = 1000;
  error('NO_SCOPE', () => desk.papers(again));
});

test('receipts do not expose answers', () => {
  const { desk, scope } = setup();
  const paper = start(desk, scope);
  const forbidden = new Set(['answer', 'solution', 'rubric', 'templateId', 'seed']);
  assert.ok(allKeys(JSON.parse(paper.student)).every(key => !forbidden.has(key)));

  const before = desk.papers(scope);
  try { paper.marks[1] = 'wrong'; } catch {}
  try { paper.items[0].skill = 'changed'; } catch {}
  try { paper.history.push({}); } catch {}
  assert.deepEqual(desk.papers(scope), before);
});

test('unsupported requests fail', () => {
  const { desk, scope } = setup();
  error('UNSUPPORTED', () =>
    desk.start(scope, { publisher: 'kang-xuan', seed: seed(1) }));
  start(desk, scope);
  error('NOTHING_TO_REVIEW', () => desk.retest(scope, { seed: seed(2) }));
  error('UNMAPPED', () =>
    desk.retest(scope, { skills: ['unknown'], seed: seed(2) }));
});

test('single skills can be retested across seeds', () => {
  for (let n = 0; n < 100; n++) {
    const { desk, scope } = setup();
    start(desk, scope, n);
    const target = ids[n % ids.length];
    const paper = desk.retest(scope, { skills: [target], seed: seed(n + 100) });
    assert.ok(paper.items.some(item => item.skill === target));
    assert.equal(paper.items.length, 10);
    assert.deepEqual(engine.checkMathExam(desk.exam(scope, paper.id)), []);
  }
});

test('only two new right answers on later papers make a skill retested', () => {
  const { desk, scope } = setup();
  const first = start(desk, scope, 3);
  const share = first.items.filter(item => item.skill === 'share');
  assert.ok(share.length >= 4);
  // One wrong and three right on the same paper: the right ones came with the mistake, so they are not a retest.
  desk.grade(scope, first.id, { [share[0].number]: 'wrong', [share[1].number]: 'right', [share[2].number]: 'right', [share[3].number]: 'right' }, first.revision);
  assert.equal(state(desk, scope, 'share').state, 'review');
  assert.equal(state(desk, scope, 'share').since, 0);

  const second = desk.retest(scope, { seed: seed(50) });
  const next = second.items.filter(item => item.skill === 'share');
  const one = desk.grade(scope, second.id, { [next[0].number]: 'right' }, second.revision);
  assert.equal(state(desk, scope, 'share').state, 'review');
  desk.grade(scope, second.id, { [next[1].number]: 'right' }, one.revision);
  assert.equal(state(desk, scope, 'share').state, 'retested');
});

test('partly right and not marked are never evidence', () => {
  const { desk, scope } = setup();
  const paper = start(desk, scope, 3);
  desk.grade(scope, paper.id, Object.fromEntries(paper.items.map(item => [item.number, item.number % 2 ? 'partial' : 'unmarked'])), paper.revision);
  for (const skill of desk.status(scope)) assert.deepEqual([skill.state, skill.right, skill.wrong, skill.reasons], ['unassessed', 0, 0, []]);
});

test('no printed question comes back in ten retests in a row', () => {
  for (const publisher of ['nan-yi', 'han-lin']) for (let n = 1; n <= 12; n++) {
    const { desk, scope } = setup();
    const first = desk.start(scope, { publisher, seed: seed(n) });
    desk.grade(scope, first.id, { [first.items.find(item => item.skill === 'share').number]: 'wrong' }, first.revision);
    const printed = [];
    const add = paper => printed.push(...desk.exam(scope, paper.id).blocks.flatMap(block => block.items.map(item => JSON.stringify([block.context, block.figure, item.prompt, item.figure ?? null, item.response]))));
    add(first);
    for (let k = 0; k < 10; k++) add(desk.retest(scope, { seed: seed(n) }));
    assert.equal(new Set(printed).size, printed.length);
  }
});

// A later question bank: same settings and seed, one thing about the paper differs.
function laterBank(change) {
  let edit = null;
  const desk = createDesk({
    now: () => 0,
    generate(config, value) {
      const exam = clone(engine.generateMathExam(config, value));
      edit?.(exam);
      return exam;
    },
  });
  desk.signIn({ account: 'family-a', children: [{ id: 'a', name: '小安' }], expiresAt: 1000 });
  const scope = desk.selectChild('a');
  return { desk, scope, upgrade: () => { edit = change; } };
}

const laterVersions = {
  'only a solution step under the same printed ID': exam => {
    exam.blocks[0].items[0].solution.push('補充解題步驟');
    assert.deepEqual(engine.checkMathExam(exam), []);
  },
  'the question': exam => { exam.blocks[0].items[0].prompt += '（改）'; },
  'only the answer': exam => {
    const item = exam.blocks[0].items[0];
    assert.ok(item.answer !== undefined, 'the bank keeps its answer on the item');
    item.answer = { changed: true };
  },
  'only the engine version': exam => { exam.engineVersion = 'math-later'; },
  'a kind that is gone': () => { throw Object.assign(new Error('gone'), { code: 'UNSUPPORTED' }); },
};
for (const [name, change] of Object.entries(laterVersions)) {
  test(`an old paper is refused when a later bank changes ${name}`, () => {
    const { desk, scope, upgrade } = laterBank(change);
    const receipt = start(desk, scope);
    const marked = desk.grade(scope, receipt.id, { 1: 'wrong' }, 0);
    desk.exam(scope, receipt.id);
    upgrade();
    error('STALE_VERSION', () => desk.exam(scope, receipt.id));
    error('STALE_VERSION', () => desk.grade(scope, receipt.id, { 1: 'right' }, 1));
    assert.deepEqual(desk.papers(scope)[0], marked, 'refused marks leave the record as it was');
    assert.deepEqual(desk.grade(scope, receipt.id, { 1: 'wrong' }, 0), marked, 'repeating a saved mark stays harmless');
  });
}

test('a pre-196 paper cannot silently acquire a new printed ID, even with identical questions', () => {
  let legacy = true;
  const desk = createDesk({
    now: () => 0,
    generate(config, value) {
      const exam = engine.generateMathExam(config, value);
      // #177 a87c48b6, 南一三下 2-4, mixed, ten items, seed 00000001.
      return legacy ? {...exam, examId: 'M3-e01a0fa7'} : exam;
    },
  });
  desk.signIn({account: 'family', children: [{id: 'a', name: '小安'}], expiresAt: 1000});
  const scope = desk.selectChild('a');
  const old = start(desk, scope);
  const oldExam = desk.exam(scope, old.id);
  const current = engine.generateMathExam(old.config, old.seed);
  assert.notEqual(old.examId, current.examId);
  assert.deepEqual(oldExam.blocks, current.blocks);
  legacy = false;
  error('STALE_VERSION', () => desk.exam(scope, old.id));
  error('STALE_VERSION', () => desk.grade(scope, old.id, {1: 'wrong'}, old.revision));
  assert.deepEqual(desk.papers(scope), [old]);
  assert.deepEqual(desk.suggest(scope), []);
});

test('both publishers print ten questions worth 100 and retests hold every target', () => {
  assert.deepEqual(Object.keys(PILOT.units).sort(), ['han-lin', 'nan-yi']);
  for (const publisher of ['nan-yi', 'han-lin']) for (let n = 1; n <= 20; n++) {
    const { desk, scope } = setup();
    const receipt = desk.start(scope, { publisher, seed: seed(n * 7919) });
    const present = [...new Set(receipt.items.map(item => item.skill).filter(Boolean))];
    desk.grade(scope, receipt.id, Object.fromEntries(receipt.items.map(item => [item.number, 'wrong'])), 0);
    for (const paper of [receipt, desk.retest(scope, { seed: seed(n) })]) {
      const exam = desk.exam(scope, paper.id);
      assert.equal(exam.blocks.flatMap(block => block.items).length, 10);
      assert.equal(exam.totalPoints, 100);
      if (paper !== receipt) for (const id of present) assert.ok(paper.items.some(item => item.skill === id), `${publisher} ${n} ${id}`);
    }
  }
});

test('running out of new questions stops with NOT_ENOUGH and saves nothing', () => {
  const desk = createDesk({ now: () => 0, generate: config => engine.generateMathExam({ ...config, level: 'mixed' }, seed(1)) });
  desk.signIn({ account: 'family-a', children: [{ id: 'a', name: '小安' }], expiresAt: 1000 });
  const scope = desk.selectChild('a');
  start(desk, scope);
  error('NOT_ENOUGH', () => desk.retest(scope, { skills: ['chain'], seed: seed(9) }));
  assert.equal(desk.papers(scope).length, 1);
});
