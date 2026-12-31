// The plan and the week report on synthetic records. Expected values are written by hand.
// Run: node --test tests/practice_desk_unit.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {todayPlan, weekReport, taipeiDay} from '../prototypes/practice-desk/plan.mjs';
import {createDesk} from '../prototypes/math-loop/loop.mjs';

const now = Date.parse('2026-12-28T02:00:00Z'); // 10:00 on the 28th in Taipei
const word = (id, missCount, updatedAt, mastered = false) => ({id, word: id, readings: [], missCount, missVersion: 1, mastered, updatedAt, lessonLabel: ''});
const empty = id => ({child: {id, name: id, grade: 3}, zh: {ok: true, items: []}, math: {ok: true, skills: [], papers: []}, reading: {ok: true, done: [], next: null}});
const paper = (id, createdAt, marks, marked = createdAt) => ({id, createdAt, marks: Object.fromEntries(marks.map((m, i) => [i + 1, m])), markedAt: Object.fromEntries(marks.flatMap((m, i) => m === 'unmarked' ? [] : [[i + 1, marked]]))});
const note = (result, id) => result.notes.find(x => x.id === id)?.text;

test('a day starts at midnight in Taipei', () => {
  assert.equal(taipeiDay(Date.parse('2026-12-27T15:59:59Z')), '2026-12-27');
  assert.equal(taipeiDay(Date.parse('2026-12-27T16:00:00Z')), '2026-12-28');
});

test('no record gives no task and no rate', () => {
  const plan = todayPlan(empty('an'), {now}), week = weekReport(empty('an'), {now});
  assert.deepEqual(plan.tasks, []);
  assert.match(note(plan, 'zh'), /尚未評估/); assert.match(note(plan, 'math'), /尚未評估/);
  assert.deepEqual([week.zh.status, week.math.status, week.reading.status, week.math.rate], ['none', 'none', 'none', null]);
});

test('words missed most come first, learned words stay out, and the size sets the amount', () => {
  const s = empty('an');
  s.zh.items = [word('a', 1, '2026-12-20T00:00:00Z'), word('b', 3, '2026-12-27T00:00:00Z'), word('c', 3, '2026-12-21T00:00:00Z'), word('d', 5, '2026-12-26T00:00:00Z', true), word('e', 1, '2026-12-19T00:00:00Z'), word('f', 1, '2026-12-22T00:00:00Z'), word('g', 0, '2026-12-22T00:00:00Z')];
  const words = size => todayPlan(s, {now, size}).tasks[0].items.map(x => x.id).join('');
  assert.equal(words('small'), 'cbea'); assert.equal(words('normal'), 'cbeaf'); assert.equal(words('large'), 'cbeaf');
  assert.equal(todayPlan(s, {now, size: 'small'}).tasks[0].amount, 4);
});

test('unmarked and partial answers are neither right nor wrong, and few answers give no rate', () => {
  const s = empty('an');
  s.math.papers = [paper('p1', '2026-12-27T00:00:00Z', ['right', 'wrong', 'partial', 'unmarked', 'right', 'right', 'right', 'right', 'right', 'right', 'right'])];
  let m = weekReport(s, {now}).math;
  assert.deepEqual([m.right, m.wrong, m.partial, m.unmarked, m.rate], [8, 1, 1, 1, null]);
  assert.match(note(todayPlan(s, {now}), 'math-unmarked'), /1 份/);
  s.math.papers.push(paper('p2', '2026-12-28T00:00:00Z', ['wrong']));
  m = weekReport(s, {now}).math;
  assert.deepEqual(m.rate, {right: 8, of: 10}); assert.deepEqual(m.sources, ['p1', 'p2']);
});

test('answers count in the week they were marked, and an unmarked paper is not assessed', () => {
  const s = empty('an');
  s.math.papers = [paper('old', '2026-12-10T00:00:00Z', ['right', 'unmarked'], '2026-12-28T01:00:00Z'), paper('past', '2026-12-10T00:00:00Z', ['wrong'])];
  let m = weekReport(s, {now}).math;
  assert.deepEqual([m.status, m.right, m.wrong, m.unmarked, m.sources], ['ok', 1, 0, 0, ['old']]);
  s.math.papers = [paper('past', '2026-12-10T00:00:00Z', ['right']), paper('new', '2026-12-27T00:00:00Z', ['unmarked', 'unmarked'])];
  m = weekReport(s, {now}).math;
  assert.deepEqual([m.status, m.right, m.unmarked, m.rate], ['waiting', 0, 2, null]);
});

test('the size sets how many skills one maths paper covers', () => {
  const s = empty('an'); s.math.skills = ['a', 'b', 'c'].map(id => ({id, name: id, state: 'review', wrong: 1}));
  const plan = size => todayPlan(s, {now, size}), ids = size => plan(size).tasks[0].items.map(x => x.id).join('');
  assert.deepEqual([ids('small'), ids('normal'), ids('large')], ['a', 'ab', 'abc']);
  assert.match(note(plan('small'), 'math-later'), /2 種/); assert.equal(note(plan('large'), 'math-later'), undefined);
});

test('the week is seven Taipei days and nothing from the future', () => {
  const s = empty('an');
  s.reading.done = [['old', '2026-12-21T15:59:59Z'], ['first', '2026-12-21T16:00:00Z'], ['now', '2026-12-28T02:00:00Z'], ['later', '2026-12-28T02:00:01Z'], ['first', '2026-12-25T00:00:00Z']].map(([slug, completedAt]) => ({slug, title: slug, completedAt}));
  const week = weekReport(s, {now});
  assert.deepEqual([week.from, week.to, week.reading.done, week.reading.sources], ['2026-12-22', '2026-12-28', 2, ['first', 'now']]);
});

test('reading is offered once a day and a parent can leave a task out', () => {
  const s = empty('an'); s.reading.next = {slug: 'rain', title: '雨'};
  assert.deepEqual(todayPlan(s, {now}).tasks.map(x => x.id), ['reading']);
  const skipped = todayPlan(s, {now, skip: ['reading']});
  assert.deepEqual(skipped.tasks, []); assert.match(note(skipped, 'skip-reading'), /先不做/);
  s.reading.done = [{slug: 'x', title: 'x', completedAt: '2026-12-27T16:00:00Z'}];
  assert.deepEqual(todayPlan(s, {now}).tasks, []);
});

test('an unreadable subject is said so and never counted as zero', () => {
  const s = empty('an'); s.zh = {ok: false, items: [word('a', 9, '2026-12-27T00:00:00Z')]}; s.math.ok = false; s.reading.ok = false;
  assert.deepEqual(todayPlan(s, {now}).tasks, []); assert.match(note(todayPlan(s, {now}), 'zh'), /讀不到/);
  const week = weekReport(s, {now});
  assert.deepEqual([week.zh.waiting, week.math.right, week.reading.done], [null, null, null]);
});

test('one child never shows another child and the input is not changed', () => {
  const a = empty('an'), b = empty('he'); a.zh.items = [word('祕密', 2, '2026-12-27T00:00:00Z')];
  const before = JSON.stringify([a, b]);
  todayPlan(a, {now}); weekReport(a, {now});
  assert.doesNotMatch(JSON.stringify([todayPlan(b, {now}), weekReport(b, {now})]), /祕密|"an"/);
  assert.equal(JSON.stringify([a, b]), before);
  assert.throws(() => todayPlan({}, {now}), x => x.code === 'BAD_INPUT'); assert.throws(() => todayPlan(a, {now, size: 'huge'}), x => x.code === 'BAD_INPUT'); assert.throws(() => weekReport(a), x => x.code === 'BAD_INPUT');
});

test('it reads the records of the marking prototype as they are', () => {
  const desk = createDesk({now: () => now}); desk.signIn({account: 'x', children: [{id: 'an', name: '小安'}], expiresAt: now + 9e5});
  const scope = desk.selectChild('an'), made = desk.start(scope, {publisher: 'nan-yi', grade: 4, seed: '0000002a'});
  desk.grade(scope, made.id, Object.fromEntries(made.items.map(x => [x.number, 'wrong'])), made.revision);
  const s = empty('an'); s.math = {ok: true, skills: desk.status(scope, 4), papers: desk.papers(scope)};
  assert.equal(weekReport(s, {now}).math.wrong, made.items.length);
  assert.equal(todayPlan(s, {now}).tasks[0].id, 'math');
  assert.ok(todayPlan(s, {now}).tasks[0].items.length > 0);
});

test('identical printed IDs across siblings keep separate plans and weekly marks after reprints', () => {
  const desk = createDesk({now: () => now});
  desk.signIn({
    account: 'family',
    children: [{id: 'an', name: '小安'}, {id: 'he', name: '小禾'}],
    expiresAt: now + 1000
  });
  const config = {publisher: 'nan-yi', seed: '00000001'};
  const summary = id => {
    const scope = desk.selectChild(id);
    const snapshot = empty(id);
    snapshot.math = {ok: true, skills: desk.status(scope), papers: desk.papers(scope)};
    return {plan: todayPlan(snapshot, {now}), week: weekReport(snapshot, {now}).math};
  };
  const an = desk.selectChild('an');
  const first = desk.start(an, config);
  const target = first.items.find(item => item.skill);
  desk.grade(an, first.id, {[target.number]: 'wrong'}, first.revision);
  assert.equal(desk.start(an, config).id, first.id);
  const he = desk.selectChild('he');
  const second = desk.start(he, config);
  assert.equal(second.examId, first.examId);
  assert.notEqual(second.id, first.id);
  assert.throws(() => desk.grade(he, first.id, {1: 'right'}, 0), e => e.code === 'NO_PAPER');
  const sibling = summary('he');
  assert.deepEqual(sibling.plan.tasks, []);
  assert.equal(sibling.week.wrong, 0);
  assert.equal(sibling.week.unmarked, 10);
  const original = summary('an');
  assert.deepEqual(original.plan.tasks[0].items.map(item => item.id), [target.skill]);
  assert.deepEqual(original.week.sources, [first.id]);
  assert.equal(original.week.wrong, 1);
  assert.equal(original.week.unmarked, 9);
});

test('no page text claims a diagnosis', () => {
  const s = empty('an'); s.zh.items = [word('a', 2, '2026-12-27T00:00:00Z')]; s.math.skills = [{id: 'm', name: 'm', state: 'review', wrong: 2}];
  assert.doesNotMatch(JSON.stringify([todayPlan(s, {now}), weekReport(s, {now})]), /診斷|精熟|落後|粗心/);
});
