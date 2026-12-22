import { execFileSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { parseArgs } from 'node:util';

const swiftPath = 'ios/App/App/Domain/ConnectedReadingContent.swift';
const resources = 'docs/product/phonics';
const storyMetadata = {
  'run-sam': { characters: ['Sam', 'Ben'], sentencePatterns: [
    { template: '{person} ran.', exampleSentenceId: 'run-sam.s2' },
  ] },
  'chip-fish': { characters: ['Chip', 'Sam'], sentencePatterns: [
    { template: '{person} hid {object}.', exampleSentenceId: 'chip-fish.s2' },
  ] },
  'cake-for-ben': { characters: ['Sam', 'Ben'], sentencePatterns: [
    { template: '{person} had {object}.', exampleSentenceId: 'cake-for-ben.s1' },
  ] },
  'red-hat': { characters: ['Sam', 'Ben', 'the cat'], sentencePatterns: [
    { template: '{person} had {object}.', exampleSentenceId: 'red-hat.s1' },
    { template: '{person} put {object} on {place}.', exampleSentenceId: 'red-hat.s2' },
  ] },
};

const sha256 = data => createHash('sha256').update(data).digest('hex');
const quoted = value => [...value.matchAll(/"([^"\\]+)"/g)].map(match => match[1]);
const numbers = value => value.split(',').map(index => Number(index.trim()));

function swiftString(swift, expression, label) {
  const value = swift.match(expression)?.[1];
  if (!value) throw new Error(`Unsupported Swift source: missing ${label}`);
  return value;
}

function readEdition(swift, storyId) {
  const table = swiftString(swift, /static let editions: \[StorybookEdition\] = \[([\s\S]+?)^\s{4}\]/m, 'StorybookPages.editions');
  const editions = [...table.matchAll(
    /\.init\(textID: "([a-z-]+)", textVersion: (\d+), textSHA256: ("[a-f0-9]{64}"|LittleStoryContent\.textSHA256),\s*paragraphIDs: (\[[^\]]+\]|redHatParagraphIDs), assetName: ("[a-z0-9-]+"|StoryboardIdentity\.assetName),\s*assetSHA256: ("[a-f0-9]{64}"|StoryboardIdentity\.sha256), sceneIndices: \[([\d, ]+)\], coverSceneIndex: (\d+),\s*englishTitle: "([^"\\]+)", coverPrompt:/g,
  )];
  if (editions.length !== [...table.matchAll(/\.init\(/g)].length) {
    throw new Error('Unsupported Swift source: unparsed storybook edition');
  }
  const edition = editions.filter(match => match[1] === storyId)
    .sort((left, right) => Number(right[2]) - Number(left[2]))[0];
  if (!edition) throw new Error(`No supported Swift storybook edition for ${storyId}`);
  const [, , version, textPin, paragraphList, asset, assetPin, scenes, cover, title] = edition;
  const textHash = quoted(textPin)[0] ?? swiftString(swift, /static let textSHA256 = "([a-f0-9]{64})"/, 'story text SHA');
  const paragraphIds = quoted(paragraphList === 'redHatParagraphIDs'
    ? swiftString(swift, /static let redHatParagraphIDs = (\[[^\]]+\])/, 'red-hat paragraph IDs')
    : paragraphList);
  const assetId = quoted(asset)[0] ?? swiftString(swift, /enum StoryboardIdentity\s*\{\s*static let assetName = "([a-z0-9-]+)"/, 'storyboard asset name');
  const assetHash = quoted(assetPin)[0] ?? swiftString(swift, /enum StoryboardIdentity\s*\{\s*static let assetName = "[a-z0-9-]+"\s*static let sha256 = "([a-f0-9]{64})"/, 'storyboard asset SHA');
  const sceneIndices = numbers(scenes);
  if (paragraphIds.length !== sceneIndices.length || [...sceneIndices, Number(cover)].some(index => index > 3)) {
    throw new Error(`Invalid Swift scene mapping for ${storyId}`);
  }
  return {
    version: Number(version), textHash, paragraphIds, title,
    artwork: {
      assetId, sha256: assetHash,
      sourcePath: `ios/App/App/Assets.xcassets/StoryScenes/${assetId}.dataset/image.png`,
      coverSceneIndex: Number(cover),
      scenes: paragraphIds.map((paragraphId, index) => ({ paragraphId, sceneIndex: sceneIndices[index] })),
    },
  };
}

function readStory(git, sourceCommitSha, appStoryId, storyId) {
  const read = path => git('show', `${sourceCommitSha}:${path}`);
  const swift = read(swiftPath);
  const edition = readEdition(swift, appStoryId);
  const isRedHat = appStoryId === 'red-hat';
  const resource = isRedHat
    ? swiftString(swift, /struct LittleStoryContent\s*\{[\s\S]*?forResource: "([a-z0-9-]+)", withExtension: "json"/, 'LittleStoryContent resource')
    : swiftString(swift, /forResource: "([a-z-]+)\\\(version\)", withExtension: "json"/, 'ConnectedReadingContent resource') + edition.version;
  const contentPath = `${resources}/${resource}.json`;
  const raw = read(contentPath);
  if (isRedHat && sha256(raw) !== swiftString(swift, /static let bytesSHA256 = "([a-f0-9]{64})"/, 'story resource SHA')) {
    throw new Error(`App resource SHA mismatch: ${contentPath}`);
  }
  const data = JSON.parse(raw);
  const text = data.texts.find(item => item.id === appStoryId);
  if (!text || text.version !== edition.version || text.contentSHA256 !== edition.textHash ||
      JSON.stringify(text.paragraphs.map(p => p.id)) !== JSON.stringify(edition.paragraphIds)) {
    throw new Error(`App edition does not match ${contentPath} for ${appStoryId}`);
  }

  const lexemeIds = new Set();
  const paragraphs = text.paragraphs.map(paragraph => {
    const sentences = paragraph.sentences.map(sentence => {
      const words = sentence.tokens.map(token => {
        lexemeIds.add(token.lexemeID);
        return token.surface + token.after;
      });
      // Match ConnectedReadingContent.Text.Paragraph.Sentence.displayedText.
      return { id: sentence.id, text: words.join(' ') + sentence.terminal };
    });
    return { id: paragraph.id, sentences, text: sentences.map(sentence => sentence.text).join(' ') };
  });
  const lexemes = new Map(data.lexemes.map(item => [item.id, item]));
  const vocabulary = [...lexemeIds].map(id => {
    const entry = lexemes.get(id);
    if (!entry) throw new Error(`Source lexeme is missing: ${id}`);
    const { spelling, ipa, meaningCueZh } = entry;
    return { id, spelling, ipa, meaningCueZh };
  });
  const audioManifest = (data.supportQualifications ?? []).map(({ id, spelling, accent, media }) => ({
    supportId: id, spelling, accent, ...media,
    sourcePath: `ios/App/App/Audio/Story-1.7-v1/${media.assetName}.m4a`,
  }));

  const { characters, sentencePatterns } = storyMetadata[appStoryId];
  return {
    storyId, seriesId: data.contentSetID,
    sourceRepo: 'Gavin0099/english-vocab-trainer', sourceCommitSha,
    source: { swiftPath, contentPath, appStoryId, appContentSha256: edition.textHash },
    contentVersion: edition.version,
    contentHash: sha256(paragraphs.map(p => p.text).join('\n\n')),
    title: { en: edition.title, zh: text.titleZh },
    characters, paragraphs, vocabulary, sentencePatterns,
    artworkManifest: [edition.artwork], audioManifest,
    curriculumMapping: {
      requiredGpcIds: text.requiredGPCIDs, requiredSkillIds: text.requiredSkillIDs,
      requiredSupportIds: (text.requiredSupportQualifications ?? []).map(item => item.id),
    },
    rightsManifest: {
      permittedUse: 'internal-review-only', publicDistributionApproved: false,
      text: { status: 'unverified', evidencePath: `${resources}/${isRedHat ? 'one-seven-content-amendment.md' : 'one-six-content-qualification.md'}` },
      artwork: { status: 'unverified', evidencePath: `${resources}/${isRedHat ? 'storyboard-red-hat-v1-20261006.json' : 'storybook-collection-v1/assets.json'}` },
      audio: audioManifest.length
        ? { status: 'unverified', evidencePath: 'docs/validation/one-seven-support-media-20260930.json' }
        : { status: 'not-included' },
    },
    approvalStatus: 'draft',
  };
}

function main() {
  const { values } = parseArgs({ options: {
    'source-repo': { type: 'string' }, 'story-id': { type: 'string' }, out: { type: 'string' },
  } });
  if (Object.values(values).length !== 3 || Object.values(values).some(value => !value.trim())) {
    throw new Error('Usage: node tools/export_shared_story.mjs --source-repo <path> --story-id <id> --out <path>');
  }
  const appStoryId = values['story-id'] === 'the-red-hat' ? 'red-hat' : values['story-id'];
  if (!Object.hasOwn(storyMetadata, appStoryId)) throw new Error(`Unknown story id: ${appStoryId}`);
  const storyId = appStoryId === 'red-hat' ? 'the-red-hat' : appStoryId;
  const source = realpathSync(values['source-repo']);
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.toUpperCase().startsWith('GIT_')));
  const git = (...args) => execFileSync('git', [
    '--no-optional-locks', '--no-lazy-fetch', '--no-replace-objects',
    '-c', `safe.directory=${source.split(sep).join('/')}`, '-C', source, ...args,
  ], { env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  const out = resolve(values.out);
  const parent = realpathSync(dirname(out));
  const gitDirs = git('rev-parse', '--path-format=absolute', '--git-dir', '--git-common-dir').trim().split(/\r?\n/);
  const sourceRoot = git('rev-parse', '--is-bare-repository').trim() === 'true'
    ? source : git('rev-parse', '--show-toplevel').trim();
  for (const protectedDir of [sourceRoot, ...gitDirs]) {
    const fromSource = relative(realpathSync(protectedDir), parent);
    if (!isAbsolute(fromSource) && fromSource !== '..' && !fromSource.startsWith(`..${sep}`)) {
      throw new Error('The output directory must be outside the source repository');
    }
  }

  const commit = git('rev-parse', '--verify', 'HEAD^{commit}').trim();
  const story = readStory(git, commit, appStoryId, storyId);
  const temporary = join(parent, `.shared-story-${randomUUID()}.tmp`);
  try {
    writeFileSync(temporary, `${JSON.stringify(story, null, 2)}\n`, { encoding: 'utf8', flag: 'wx' });
    renameSync(temporary, join(parent, basename(out)));
  } finally {
    rmSync(temporary, { force: true });
  }
}

try {
  main();
} catch (error) {
  process.stderr.write(`export_shared_story: ${error.stderr?.trim() || error.message}\n`);
  process.exitCode = 1;
}
