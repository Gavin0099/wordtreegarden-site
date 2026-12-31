import {generateMathExam, studentView} from '../../edu-hub/site/math-engine.js';
import {PILOTS, SKILLS, LoopError, skillOf} from './skills.mjs';

const MARKS = new Set(['right', 'wrong', 'partial', 'unmarked']);
const SKILL_BY_ID = new Map(SKILLS.map(skill => [skill.id, skill]));

function freeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
}

const copy = value => freeze(structuredClone(value));

function pilotFor(grade) {
  if (!Object.hasOwn(PILOTS, grade)) throw new LoopError('UNSUPPORTED');
  return PILOTS[grade];
}

function itemData(exam) {
  return exam.blocks.flatMap(block => block.items.map(item => ({
    number: item.number,
    templateId: block.templateId,
    templateVersion: block.templateVersion,
    skill: skillOf(block.templateId, block.templateVersion),
    key: JSON.stringify([
      block.context ?? null, block.figure ?? null,
      item.prompt, item.figure ?? null, item.response
    ])
  })));
}

function checkSeed(seed) {
  if (typeof seed !== 'string' || !/^[0-9a-f]{8}$/.test(seed)) {
    throw new LoopError('BAD_SEED');
  }
}

// `generate` is replaceable so tests can stand in for a later question bank.
export function createDesk({now = () => Date.now(), generate = generateMathExam} = {}) {
  const accounts = new Map();
  let session = null;
  let currentScope = null;
  let selected = null;
  let nextId = 1;

  function scoped(scope) {
    if (!session || now() >= session.expiresAt) throw new LoopError('NO_SCOPE');
    if (!currentScope || scope !== currentScope) throw new LoopError('STALE_SCOPE');
    return selected;
  }

  function makeExam(config, seed) {
    try {
      return generate(config, seed);
    } catch (error) {
      if (error instanceof LoopError) throw error;
      throw new LoopError(error?.code || 'ENGINE_ERROR');
    }
  }

  // The printed paper can only be marked against the answers it was made with.
  // Compare the whole exam: a corrected answer may leave the question unchanged.
  function currentExam(paper) {
    try {
      const exam = makeExam(paper.config, paper.seed);
      if (JSON.stringify(exam) === paper.source) return exam;
    } catch { /* Papers the bank can no longer make are stale too. */ }
    throw new LoopError('STALE_VERSION');
  }

  function findPaper(child, id) {
    const paper = child.papers.find(paper => paper.id === id);
    if (!paper) throw new LoopError('NO_PAPER');
    return paper;
  }

  function snapshot(paper) {
    const {keys, source, ...receipt} = paper;
    return copy(receipt);
  }

  function save(child, exam, targets) {
    const items = itemData(exam);
    const paper = {
      id: `p${nextId++}`,
      createdAt: new Date(now()).toISOString(),
      examId: exam.examId,
      config: structuredClone(exam.config),
      seed: exam.seed,
      engineVersion: exam.engineVersion,
      targets: [...targets],
      revision: 0,
      marks: Object.fromEntries(items.map(item => [item.number, 'unmarked'])),
      markedAt: {},
      history: [],
      items: items.map(({key, ...item}) => item),
      student: JSON.stringify(studentView(exam)),
      source: JSON.stringify(exam),
      keys: items.map(item => item.key)
    };
    child.papers.push(paper);
    return snapshot(paper);
  }

  function states(child) {
    const evidence = new Map(SKILLS.map(skill => [skill.id, []]));
    const seen = new Set();

    child.papers.forEach((paper, paperIndex) => {
      paper.items.forEach((item, index) => {
        const key = paper.keys[index], mark = paper.marks[item.number];
        // A question that was never marked right or wrong has not been used up.
        if (seen.has(key) || (mark !== 'right' && mark !== 'wrong')) return;
        seen.add(key);
        if (item.skill) {
          evidence.get(item.skill).push({
            receiptId: paper.id, number: item.number, mark, paperIndex
          });
        }
      });
    });

    return SKILLS.map(skill => {
      const entries = evidence.get(skill.id);
      const right = entries.filter(entry => entry.mark === 'right').length;
      const wrong = entries.filter(entry => entry.mark === 'wrong').length;
      const lastWrong = entries.reduce(
        (last, entry) => entry.mark === 'wrong' ? Math.max(last, entry.paperIndex) : last,
        -1
      );
      const since = lastWrong < 0 ? 0 : entries.filter(
        entry => entry.mark === 'right' && entry.paperIndex > lastWrong
      ).length;
      const state = wrong ? (since >= 2 ? 'retested' : 'review')
        : right ? 'seen' : 'unassessed';
      return {
        id: skill.id, name: skill.name, state, right, wrong, since,
        reasons: entries.map(({receiptId, number, mark}) => ({receiptId, number, mark}))
      };
    });
  }

  function statesFor(child, grade) {
    return states(child).filter(state => SKILL_BY_ID.get(state.id).grade === grade);
  }

  return {
    signIn({account, children, expiresAt}) {
      if (typeof account !== 'string' || !account ||
          !Array.isArray(children) || !Number.isFinite(expiresAt) ||
          children.some(child => !child || typeof child.id !== 'string' ||
            !child.id || typeof child.name !== 'string') ||
          new Set(children.map(child => child.id)).size !== children.length) {
        throw new LoopError('BAD_ACCOUNT');
      }
      if (!accounts.has(account)) accounts.set(account, new Map());
      const family = accounts.get(account);
      for (const child of children) {
        if (!family.has(child.id)) family.set(child.id, {papers: []});
      }
      session = {family, childIds: new Set(children.map(child => child.id)), expiresAt};
      currentScope = null;
      selected = null;
    },

    signOut() {
      session = null;
      currentScope = null;
      selected = null;
    },

    selectChild(id) {
      if (!session || now() >= session.expiresAt) throw new LoopError('NO_SCOPE');
      if (!session.childIds.has(id)) throw new LoopError('NO_CHILD');
      selected = session.family.get(id);
      currentScope = Object.freeze({});
      return currentScope;
    },

    start(scope, {publisher, grade = 3, level = 'mixed', seed}) {
      const child = scoped(scope);
      const pilot = pilotFor(grade);
      if (!Object.hasOwn(pilot.units, publisher)) throw new LoopError('UNSUPPORTED');
      checkSeed(seed);
      const config = {
        publisher, grade: pilot.grade, level, count: 10,
        units: [pilot.units[publisher]]
      };
      const existing = child.papers.find(paper =>
        paper.seed === seed && JSON.stringify(paper.config) === JSON.stringify(config)
      );
      if (existing) return snapshot(existing);
      return save(child, makeExam(config, seed), []);
    },

    papers(scope) {
      return copy(scoped(scope).papers.map(snapshot));
    },

    exam(scope, receiptId) {
      return currentExam(findPaper(scoped(scope), receiptId));
    },

    grade(scope, receiptId, marks, revision) {
      const paper = findPaper(scoped(scope), receiptId);
      if (!marks || typeof marks !== 'object' || Array.isArray(marks)) {
        throw new LoopError('BAD_MARK');
      }
      const entries = Object.entries(marks);
      if (!entries.length || entries.some(([number, mark]) =>
        !/^(?:[1-9]|10)$/.test(number) || !MARKS.has(mark)
      )) throw new LoopError('BAD_MARK');

      const changed = entries.some(([number, mark]) => paper.marks[number] !== mark);
      if (revision !== paper.revision) {
        if (!changed) return snapshot(paper);
        throw new LoopError('CONFLICT');
      }
      if (changed) {
        currentExam(paper);
        paper.history.push({...paper.marks});
        const time = new Date(now()).toISOString();
        for (const [number, mark] of entries) {
          if (mark === 'unmarked') delete paper.markedAt[number];
          else if (paper.marks[number] !== mark) paper.markedAt[number] = time;
        }
        Object.assign(paper.marks, marks);
        paper.revision++;
      }
      return snapshot(paper);
    },

    status(scope, grade = 3) {
      const child = scoped(scope);
      pilotFor(grade);
      return copy(statesFor(child, grade));
    },

    retest(scope, {skills, seed, grade}) {
      const child = scoped(scope);
      checkSeed(seed);
      const selectedGrade = grade === undefined
        ? (child.papers.at(-1)?.config.grade ?? 3)
        : grade;
      pilotFor(selectedGrade);
      if (skills !== undefined &&
          (!Array.isArray(skills) || skills.some(id =>
            !SKILL_BY_ID.has(id) || SKILL_BY_ID.get(id).grade !== selectedGrade
          ))) {
        throw new LoopError('UNMAPPED');
      }
      const targets = skills === undefined
        ? statesFor(child, selectedGrade)
          .filter(skill => skill.state === 'review').map(skill => skill.id)
        : [...new Set(skills)];
      if (!targets.length) throw new LoopError('NOTHING_TO_REVIEW');

      const latest = child.papers.findLast(paper => paper.config.grade === selectedGrade);
      if (!latest) throw new LoopError('NOT_ENOUGH');
      const levels = [...new Set([latest.config.level, 'mixed', 'medium', 'hard'])];
      const previous = new Set(child.papers.flatMap(paper => paper.keys));
      const start = parseInt(seed, 16);

      for (let levelIndex = 0; levelIndex < levels.length; levelIndex++) {
        for (let attempt = 0; attempt < 300; attempt++) {
          const candidateSeed = ((start + levelIndex * 300 + attempt) >>> 0)
            .toString(16).padStart(8, '0');
          const config = {...latest.config, level: levels[levelIndex]};
          let exam;
          try {
            exam = makeExam(config, candidateSeed);
          } catch (error) {
            if (error.code === 'NOT_ENOUGH') continue;
            throw error;
          }
          const items = itemData(exam);
          const keys = items.map(item => item.key);
          if (keys.some(key => previous.has(key)) || new Set(keys).size !== keys.length) continue;
          if (!targets.every(target => items.some(item => item.skill === target))) continue;
          return save(child, exam, targets);
        }
      }
      throw new LoopError('NOT_ENOUGH');
    },

    suggest(scope, grade = 3) {
      const child = scoped(scope);
      pilotFor(grade);
      const allStates = new Map(states(child).map(state => [state.id, state]));
      const reviews = SKILLS.filter(skill =>
        skill.grade === grade && allStates.get(skill.id).state === 'review'
      );
      const alreadyListed = new Set(reviews.map(skill => skill.id));
      const suggestions = [];

      for (const skill of reviews) {
        const state = allStates.get(skill.id);
        const evidence = state.reasons
          .filter(reason => reason.mark === 'wrong')
          .map(({receiptId, number}) => ({receiptId, number}));
        // What comes before a skill is listed before it.
        for (const needId of evidence.length < 2 ? [] : skill.needs) {
          if (alreadyListed.has(needId)) continue;
          const need = SKILL_BY_ID.get(needId);
          const needState = allStates.get(needId).state;
          if (needState !== 'unassessed' && needState !== 'review') continue;
          alreadyListed.add(needId);
          const ending = needState === 'unassessed'
            ? '還沒有紀錄，可以先確認。'
            : '也在待複習，可以先練這個。';
          suggestions.push({
            skill: need.id,
            name: need.name,
            action: needState === 'unassessed' ? 'check' : 'first',
            because: skill.id,
            why: `「${skill.name}」錯了 ${evidence.length} 題，而「${need.name}」${ending}`,
            evidence
          });
        }
        suggestions.push({
          skill: skill.id,
          name: skill.name,
          action: 'retest',
          because: null,
          why: `「${skill.name}」有 ${evidence.length} 題答錯，可以再練習。`,
          evidence
        });
      }
      return copy(suggestions);
    }
  };
}
