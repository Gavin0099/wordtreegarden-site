import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const site = name => read(`edu-hub/site/${name}.js`);
const { sentencePacks } = createRequire(import.meta.url)('../edu-hub/site/english-sentence-packs.js');
const dictationSource = site('dictation');
const weekSource = site('week');
const directory = 'deployment/family-sync';
const baseline = read(`${directory}/20261212000000_hub_learning_v1.sql`);
// The rollback comment intentionally retains the old rules.
const [upgrade, rollback] = read(`${directory}/20261222000000_hub_learning_v1_contract_sync.sql`).split('\n/*\n');

function validator(sql, type) {
  const definition = sql.match(new RegExp(`^create(?: or replace)? function public\\.hub_valid_${type}_v1\\([\\s\\S]*?^\\$\\$;`, 'm'));
  assert.ok(definition, `missing ${type} validator`);
  return definition[0];
}

const recipeSql = validator(upgrade, 'recipe');
const snapshotSql = validator(upgrade, 'snapshot');
const englishLengthRule = /char_length\(row_data->>'word'\) not between (\d+) and (\d+)/;
const readingCountRule = /^    if \(select count\(\*\) from jsonb_object_keys\(p_snapshot->'reading'\)\) > 300 then return false; end if;\n/m;
const readingSlugRule = /^        if char_length\(slug\) > (\d+) or slug !~ '([^']+)'$/m;

function dictationAdapter() {
  const elements = new Map();
  const host = {
    querySelector(selector) {
      if (!elements.has(selector)) {
        elements.set(selector, {
          value: selector.includes('dictation-role') ? 'child' : '',
          add() {}, addEventListener() {}, replaceChildren() {}, style: { setProperty() {} },
        });
      }
      return elements.get(selector);
    },
    querySelectorAll: () => [],
  };
  const window = {};
  runInNewContext(dictationSource, { window, Option: class {}, ResizeObserver: class { observe() {} } });
  return window.EduDictation.mount(host);
}

test('English item limits are exactly 100 in dictation, week and SQL', () => {
  assert.match(dictationSource, /\bMAX_WORD = 100\b/);
  assert.match(weekSource, /\bx\.word\.length > 100\b/);
  assert.deepEqual(recipeSql.match(englishLengthRule)?.slice(1), ['1', '100']);
  assert.doesNotMatch(recipeSql, /char_length\(row_data->>'word'\)[^\n]*\b48\b/);
});

test('all 60 built-in sentences fit and the five long ones round-trip through frontend recipes', () => {
  assert.equal(sentencePacks.length, 60);
  const [min, max] = recipeSql.match(englishLengthRule).slice(1).map(Number);
  for (const { id, en, zh } of sentencePacks) {
    assert.ok(en.length >= min && en.length <= max, id);
    assert.doesNotMatch(en, /[|\r\n]/, id);
    assert.doesNotMatch(zh, /[|\r\n]/, id);
  }

  const long = sentencePacks.filter(({ en }) => en.length > 48);
  assert.equal(long.length, 5);
  const { parseBundle } = runInNewContext(`${weekSource}\nwindow.EduWeek`, { window: {} });
  const validateWeek = recipe => parseBundle({ version: 2, subjects: {
    zh: null, en: { recipe, auto: false, source: 'personal-input' },
  } }).en.recipe;
  const adapter = dictationAdapter();
  const recipe = {
    version: 1, materials: long.map(({ en, zh }) => ({ word: en, hint: zh })),
    order: [0, 1, 2, 3, 4], seed: 1, shuffled: false, count: 5,
  };
  adapter.loadRecipe(recipe);
  assert.deepEqual(JSON.parse(JSON.stringify(validateWeek(adapter.getRecipe()))), recipe);

  const atLimit = { ...recipe, materials: [{ word: 'a'.repeat(100), hint: '' }], order: [0], count: 1 };
  adapter.loadRecipe(atLimit);
  assert.equal(validateWeek(adapter.getRecipe()).materials[0].word.length, 100);
  const overLimit = { ...atLimit, materials: [{ word: 'a'.repeat(101), hint: '' }] };
  assert.throws(() => adapter.loadRecipe(overLimit), /太長/);
  assert.throws(() => validateWeek(overLimit), /英文教材或順序不完整/);
});

test('all catalog slugs fit the bounded SQL reading contract', () => {
  const lessons = runInNewContext(`${site('reading-lessons')}\n${site('reading-progress')}\n[bookshelfLesson, ...readingLessons]`);
  const slugs = new Set(lessons.map(({ slug }) => slug));
  assert.ok(lessons.length >= 42 && lessons.length <= 300);
  assert.equal(slugs.size, lessons.length);
  assert.match(snapshotSql, readingCountRule);
  const [, maxLength, pattern] = snapshotSql.match(readingSlugRule);
  assert.equal(maxLength, '80');
  assert.equal(pattern, '^[a-z0-9]+(-[a-z0-9]+)*$');
  const validSlug = new RegExp(pattern);
  for (const slug of slugs) {
    assert.ok(slug.length <= Number(maxLength), slug);
    assert.match(slug, validSlug);
  }
});

test('upgrade preserves zh, existing fields, function security and exact rollback', () => {
  const oldRecipe = validator(baseline, 'recipe');
  const oldSnapshot = validator(baseline, 'snapshot');
  const oldAllowlist = oldSnapshot.match(/^        if slug not in \([^)]*\)$/m)[0];
  const replace = definition => definition.replace('create function', 'create or replace function');
  assert.equal(recipeSql, replace(oldRecipe).replace(englishLengthRule, "char_length(row_data->>'word') not between 1 and 100"));
  assert.equal(snapshotSql.replace(readingCountRule, '').replace(readingSlugRule, oldAllowlist), replace(oldSnapshot));
  assert.match(upgrade, /^begin;$/m);
  assert.match(upgrade, /\ncommit;\s*$/);
  for (const sql of [upgrade, rollback]) {
    assert.match(sql, /^revoke all on function public\.hub_valid_recipe_v1\(text, jsonb\) from public, anon, authenticated;$/m);
    assert.match(sql, /^revoke all on function public\.hub_valid_snapshot_v1\(jsonb\) from public, anon, authenticated;$/m);
  }
  assert.equal(validator(rollback, 'recipe'), replace(oldRecipe));
  assert.equal(validator(rollback, 'snapshot'), replace(oldSnapshot));
});
