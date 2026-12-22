import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const readJson = path => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const schema = readJson('../docs/plans/shared-story.schema.json');
const story = readJson('../edu-hub/site/shared-stories/the-red-hat.json');
const exercises = readJson('../edu-hub/site/shared-stories/the-red-hat.exercises.json');
const exporter = fileURLToPath(new URL('../tools/export_shared_story.mjs', import.meta.url));

// Displayed sentences from App commit ae5d4973438446dd8508d935444b233b66fd589e.
// Keep these literals independent of the exporter and its serialized output.
const original = [
  ['Sam had a red hat.', 'Sam put the hat on a bag.'],
  ['A cat had mud on it.', 'The cat sat on the hat.'],
  ['The hat had mud on it.', 'Ben got Sam a rag.'],
  ['Sam got the mud off the hat.', 'Sam put the hat on.'],
];
const originalHash = '1f7f6660408b5bb4d337bc0c0358a2dd5261eb04d1ff22e3381ea00cd186ffb0';

// Dependency-free validation for the Draft 2020-12 keywords used by this schema.
const schemaKeywords = new Set([
  '$schema', '$defs', 'title', '$ref', 'type', 'required', 'additionalProperties', 'properties',
  'items', 'minItems', 'maxItems', 'minLength', 'minimum', 'maximum', 'pattern', 'enum',
]);
function assertSchema(value, rule, location = '$') {
  for (const keyword of Object.keys(rule)) assert.ok(schemaKeywords.has(keyword), `Unhandled keyword: ${keyword}`);
  if (rule.$ref) {
    const ref = schema.$defs[rule.$ref.slice('#/$defs/'.length)];
    assert.ok(rule.$ref.startsWith('#/$defs/') && ref, `Unresolved reference: ${rule.$ref}`);
    assertSchema(value, ref, location);
  }
  if (rule.enum) assert.ok(rule.enum.includes(value), `${location}: unexpected value ${value}`);
  if (rule.type === 'integer') assert.ok(Number.isInteger(value), `${location}: expected integer`);
  else if (rule.type === 'array') assert.ok(Array.isArray(value), `${location}: expected array`);
  else if (rule.type === 'object') assert.ok(value && typeof value === 'object' && !Array.isArray(value), `${location}: expected object`);
  else if (rule.type) assert.equal(typeof value, rule.type, `${location}: expected ${rule.type}`);

  if (rule.minimum !== undefined) assert.ok(value >= rule.minimum, `${location}: below minimum`);
  if (rule.maximum !== undefined) assert.ok(value <= rule.maximum, `${location}: above maximum`);
  if (rule.minLength !== undefined) assert.ok(value.trim().length >= rule.minLength, `${location}: empty text`);
  if (rule.pattern) assert.match(value, new RegExp(rule.pattern), location);
  if (rule.minItems !== undefined) assert.ok(value.length >= rule.minItems, `${location}: too few items`);
  if (rule.maxItems !== undefined) assert.ok(value.length <= rule.maxItems, `${location}: too many items`);
  if (rule.items) value.forEach((item, index) => assertSchema(item, rule.items, `${location}[${index}]`));
  for (const key of rule.required ?? []) assert.ok(Object.hasOwn(value, key), `${location}.${key}: required`);
  if (rule.properties) {
    for (const key of Object.keys(value)) {
      if (Object.hasOwn(rule.properties, key)) assertSchema(value[key], rule.properties[key], `${location}.${key}`);
      else assert.notEqual(rule.additionalProperties, false, `${location}.${key}: unexpected field`);
    }
  }
}

const ids = items => items.map(item => item.id);
const paragraphs = ids(story.paragraphs);
const sentences = ids(story.paragraphs.flatMap(paragraph => paragraph.sentences));
const lexemes = new Map(story.vocabulary.map(item => [item.id, item]));

test('story and extension match their checked-in JSON Schemas', () => {
  assertSchema(story, schema);
  assertSchema(exercises, schema.$defs.exercises);
  assert.throws(() => assertSchema({ ...story, rightsManifest: undefined }, schema), /expected object/);
  const invalid = structuredClone(exercises);
  invalid.parentAnswers.comprehension[0].optionIndex = -1;
  assert.throws(() => assertSchema(invalid, schema.$defs.exercises), /optionIndex: below minimum/);
});

test('every displayed sentence, paragraph boundary and source ID is preserved', () => {
  assert.deepEqual(story.paragraphs.map(paragraph => paragraph.sentences.map(sentence => sentence.text)), original);
  assert.deepEqual(story.paragraphs.map(paragraph => paragraph.text), original.map(group => group.join(' ')));
  assert.deepEqual(paragraphs, ['red-hat.p1', 'red-hat.p2', 'red-hat.p3', 'red-hat.p4']);
  assert.deepEqual(sentences, Array.from({ length: 8 }, (_, index) => `red-hat.s${index + 1}`));
  assert.deepEqual(story.title, { en: 'The Red Hat', zh: '紅帽子' });
});

test('contentHash matches the pinned 47-word body and binds the extension to it', () => {
  const body = story.paragraphs.map(paragraph => paragraph.text).join('\n\n');
  assert.equal(body.split(/\s+/u).length, 47);
  assert.equal(createHash('sha256').update(body, 'utf8').digest('hex'), story.contentHash);
  assert.equal(story.contentHash, originalHash);
  for (const field of ['storyId', 'contentVersion', 'contentHash']) assert.equal(exercises[field], story[field], field);
});

test('provenance, asset mappings and rights remain explicit for the pilot', () => {
  assert.equal(story.storyId, 'the-red-hat');
  assert.equal(story.seriesId, 'little-stories-1.7');
  assert.equal(story.sourceRepo, 'Gavin0099/english-vocab-trainer');
  assert.equal(story.sourceCommitSha, 'ae5d4973438446dd8508d935444b233b66fd589e');
  assert.equal(story.contentVersion, 1);
  assert.deepEqual(story.source, {
    swiftPath: 'ios/App/App/Domain/ConnectedReadingContent.swift',
    contentPath: 'docs/product/phonics/one-seven-red-hat-v1.json',
    appStoryId: 'red-hat',
    appContentSha256: '8df7d506955eee1eebcfb7f0f9b3c79725c67883dfb9cba548cb295cd6535ce2',
  });
  assert.equal(story.artworkManifest.length, 1);
  const [art] = story.artworkManifest;
  assert.equal(art.assetId, 'storyboard-red-hat-v1-20261006');
  assert.equal(art.sha256, '928bb4642a58fd7fa54187f8f2bfb2dbc11415a3b1759c0b90dbcfcf2fa23bcf');
  assert.equal(art.coverSceneIndex, 0);
  assert.deepEqual(art.scenes.map(scene => scene.paragraphId), paragraphs);
  assert.deepEqual(art.scenes.map(scene => scene.sceneIndex), [0, 1, 2, 3]);
  assert.deepEqual(story.audioManifest.map(item => item.spelling), ['a', 'the', 'put', 'off']);
  assert.deepEqual(story.audioManifest.map(item => item.supportId), story.curriculumMapping.requiredSupportIds);
  assert.equal(story.curriculumMapping.requiredGpcIds.length, 15);
  for (const pattern of story.sentencePatterns) assert.ok(sentences.includes(pattern.exampleSentenceId));

  assert.equal(story.approvalStatus, 'draft');
  assert.equal(exercises.approvalStatus, 'draft');
  assert.equal(story.rightsManifest.permittedUse, 'internal-review-only');
  assert.equal(story.rightsManifest.publicDistributionApproved, false);
  for (const subject of ['text', 'artwork', 'audio']) {
    assert.equal(story.rightsManifest[subject].status, 'unverified');
    assert.match(story.rightsManifest[subject].evidencePath, /^docs\//);
  }
});

test('visual vocabulary and spelling answers reference the source vocabulary', () => {
  const visualIds = new Set(exercises.visualVocabulary.map(item => item.vocabularyId));
  assert.equal(lexemes.size, 17);
  assert.equal(lexemes.size, story.vocabulary.length);
  assert.equal(visualIds.size, exercises.visualVocabulary.length);
  for (const item of exercises.visualVocabulary) {
    assert.equal(item.phonics.join(''), lexemes.get(item.vocabularyId)?.spelling);
  }
  const answers = new Map(exercises.parentAnswers.spelling.map(item => [item.questionId, item.answer]));
  assert.equal(new Set(ids(exercises.spelling)).size, exercises.spelling.length);
  assert.equal(answers.size, exercises.parentAnswers.spelling.length);
  assert.equal(answers.size, exercises.spelling.length);
  for (const question of exercises.spelling) {
    const answer = answers.get(question.id);
    assert.ok(visualIds.has(question.vocabularyId));
    assert.equal(answer, lexemes.get(question.vocabularyId).spelling);
    assert.match(question.mask, /^[a-z]*_[a-z]*$/);
    assert.match(answer, new RegExp(`^${question.mask.replace('_', '[a-z]')}$`));
  }
});

test('sequence answer is a permutation with all original events in order', () => {
  const { cards } = exercises.storyOrder;
  const indices = exercises.parentAnswers.storyOrder;
  assert.equal(cards.length, paragraphs.length);
  assert.equal(indices.length, cards.length);
  assert.equal(new Set(indices).size, cards.length);
  assert.ok(indices.every(index => index < cards.length));
  assert.deepEqual(indices.map(index => cards[index].paragraphId), paragraphs);
});

test('comprehension answers use valid indices and resolve to supported choices', () => {
  const expected = {
    'where-hat': { choice: '袋子上', evidence: ['red-hat.s2'] },
    'why-muddy': { choice: '身上有泥巴的貓坐在帽子上', evidence: ['red-hat.s3', 'red-hat.s4', 'red-hat.s5'] },
    'what-ben-brought': { choice: '一塊抹布', evidence: ['red-hat.s6'] },
    'what-sam-did-last': { choice: '戴上帽子', evidence: ['red-hat.s7', 'red-hat.s8'] },
  };
  const answers = new Map(exercises.parentAnswers.comprehension.map(item => [item.questionId, item]));
  assert.equal(answers.size, exercises.parentAnswers.comprehension.length);
  assert.deepEqual(ids(exercises.comprehension).sort(), Object.keys(expected).sort());
  assert.equal(answers.size, exercises.comprehension.length);
  for (const question of exercises.comprehension) {
    const answer = answers.get(question.id);
    assert.ok(answer && answer.optionIndex < question.options.length);
    assert.equal(new Set(question.options).size, question.options.length);
    assert.ok(answer.evidenceSentenceIds.every(id => sentences.includes(id)));
    assert.equal(question.options[answer.optionIndex], expected[question.id].choice);
    assert.deepEqual(answer.evidenceSentenceIds, expected[question.id].evidence);
  }
});

test('exporter rejects an unknown story and refuses output inside the source', t => {
  const source = mkdtempSync(join(tmpdir(), 'story-share-source-'));
  t.after(() => rmSync(source, { recursive: true, force: true }));
  const init = spawnSync('git', ['init', '--quiet', source], { encoding: 'utf8' });
  assert.equal(init.status, 0, init.stderr);
  const outputDirectory = join(source, 'nested');
  mkdirSync(outputDirectory);
  const out = join(outputDirectory, 'story.json');
  writeFileSync(out, 'source sentinel');
  const run = id => spawnSync(process.execPath, [exporter, '--source-repo', source, '--story-id', id, '--out', out], { encoding: 'utf8' });
  const unknown = run('unknown');
  assert.equal(unknown.status, 1, unknown.stderr);
  assert.match(unknown.stderr, /Unknown story id/);
  const unsafeOutput = run('red-hat');
  assert.equal(unsafeOutput.status, 1, unsafeOutput.stderr);
  assert.match(unsafeOutput.stderr, /output directory must be outside/);
  assert.equal(readFileSync(out, 'utf8'), 'source sentinel');
});
