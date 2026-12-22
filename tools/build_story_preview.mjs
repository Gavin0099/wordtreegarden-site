import { createHash } from 'node:crypto';
import { lstatSync, mkdirSync, readdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const repository = realpathSync(fileURLToPath(new URL('../', import.meta.url)));
const sources = join(repository, 'edu-hub', 'site');
const templates = join(repository, 'tools', 'story-preview');
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const readJson = filename => JSON.parse(readFileSync(filename, 'utf8'));

function requirePreview(condition, message) {
  if (!condition) throw new Error(message);
}

function statIfPresent(path) {
  return lstatSync(path, { throwIfNoEntry: false });
}

function insideRepository(path) {
  const fromRoot = relative(repository, path);
  return !isAbsolute(fromRoot) && fromRoot !== '..' && !fromRoot.startsWith(`..${sep}`);
}

function outsideRepository(path) {
  requirePreview(!insideRepository(path), 'The output directory must be outside the repository');
  // Resolve existing ancestors before creating anything, including Windows junctions.
  let ancestor = path;
  while (!statIfPresent(ancestor)) {
    const parent = dirname(ancestor);
    requirePreview(parent !== ancestor, 'The output directory root does not exist');
    ancestor = parent;
  }
  const destination = join(realpathSync(ancestor), relative(ancestor, path));
  requirePreview(!insideRepository(destination), 'The output directory must be outside the repository');
  for (let parent = destination; ; parent = dirname(parent)) {
    requirePreview(!statIfPresent(join(parent, '.git')), 'The output directory must be outside the repository');
    if (parent === dirname(parent)) break;
  }
  const existing = statIfPresent(destination);
  if (existing) {
    requirePreview(existing.isDirectory() && readdirSync(destination).length === 0,
      'The output directory must be empty');
  }
  return destination;
}

function validateStory(story, exercises, storyId) {
  requirePreview(story.storyId === storyId, 'Unexpected storyId');
  for (const key of ['storyId', 'contentVersion', 'contentHash']) {
    requirePreview(exercises[key] === story[key], `Story and exercises disagree on ${key}`);
  }
  requirePreview(Number.isInteger(story.contentVersion) && story.contentVersion > 0, 'Story contentVersion must be a positive integer');
  const body = story.paragraphs.map(paragraph => paragraph.text).join('\n\n');
  requirePreview(sha256(body) === story.contentHash, 'Story body does not match contentHash');
  requirePreview(story.rightsManifest.publicDistributionApproved === false &&
    story.rightsManifest.permittedUse === 'internal-review-only', 'Story must be for internal review only');

  const paragraphs = new Set(story.paragraphs.map(paragraph => paragraph.id));
  const vocabulary = new Map(story.vocabulary.map(word => [word.id, word.spelling.toLowerCase()]));
  const bodyWords = new Set(body.toLowerCase().match(/[a-z]+/g));
  for (const { vocabularyId } of [...exercises.visualVocabulary, ...exercises.spelling]) {
    requirePreview(bodyWords.has(vocabulary.get(vocabularyId)), `Vocabulary does not appear in the story: ${vocabularyId}`);
  }
  const { cards } = exercises.storyOrder;
  requirePreview(paragraphs.size === 4 && story.paragraphs.length === 4 && cards.length === 4 &&
    new Set(cards.map(card => card.paragraphId)).size === 4 && cards.every(card => paragraphs.has(card.paragraphId)),
    'Story order must reference each of the four paragraphs');
  const sentences = new Set(story.paragraphs.flatMap(paragraph => paragraph.sentences.map(sentence => sentence.id)));
  const comprehension = new Map(exercises.parentAnswers.comprehension.map(answer => [answer.questionId, answer]));
  for (const question of exercises.comprehension) {
    const evidence = comprehension.get(question.id)?.evidenceSentenceIds;
    requirePreview(evidence?.length && evidence.every(id => sentences.has(id)),
      `Comprehension evidence is missing: ${question.id}`);
  }
}

function readStoryboard(path, manifest, testHash) {
  const bytes = readFileSync(path);
  requirePreview(sha256(bytes) === (testHash ?? manifest.sha256), 'Storyboard SHA-256 does not match artworkManifest');
  requirePreview(bytes.length >= 33 && bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a' &&
    bytes.toString('ascii', 12, 16) === 'IHDR', 'Storyboard must be a PNG');
  const width = bytes.readUInt32BE(16);
  const height = bytes.readUInt32BE(20);
  requirePreview(width >= 2 && height >= 2, 'Storyboard must have room for four scenes');
  return { bytes, width, height };
}

function main() {
  const { values } = parseArgs({ options: {
    story: { type: 'string' }, out: { type: 'string' }, storyboard: { type: 'string' },
    'test-storyboard-sha256': { type: 'string' },
  } });
  requirePreview(values.story === 'the-red-hat' && values.out?.trim(),
    'Usage: node tools/build_story_preview.mjs --story the-red-hat --out <directory> [--storyboard <PNG>]');
  const testHash = values['test-storyboard-sha256'];
  if (testHash !== undefined) {
    requirePreview(process.env.NODE_ENV === 'test' && values.storyboard && /^[a-f0-9]{64}$/.test(testHash),
      '--test-storyboard-sha256 requires NODE_ENV=test, --storyboard and a SHA-256 value');
  }
  const out = outsideRepository(resolve(values.out));
  const story = readJson(join(sources, 'shared-stories', `${values.story}.json`));
  const exercises = readJson(join(sources, 'shared-stories', `${values.story}.exercises.json`));
  validateStory(story, exercises, values.story);

  const storyboard = values.storyboard === undefined ? null : readStoryboard(values.storyboard, story.artworkManifest[0], testHash);
  const dimensions = storyboard && { width: storyboard.width, height: storyboard.height };
  const files = new Map([
    ...['site.css', 'unified.css'].map(name => [name, readFileSync(join(sources, name))]),
    ...['index.html', 'preview.css', 'preview.js'].map(name => [name, readFileSync(join(templates, name))]),
    ['story-data.js', `export const story = ${JSON.stringify(story)};\n` +
      `export const exercises = ${JSON.stringify(exercises)};\n` +
      `export const storyboard = ${JSON.stringify(dimensions)};\n`],
  ]);
  if (storyboard) files.set('storyboard.png', storyboard.bytes);
  mkdirSync(out, { recursive: true });
  for (const [name, contents] of files) writeFileSync(join(out, name), contents, { flag: 'wx' });
  console.log(`Internal preview built at ${out}`);
}

try {
  main();
} catch (error) {
  console.error(`build_story_preview: ${error.message}`);
  process.exitCode = 1;
}
