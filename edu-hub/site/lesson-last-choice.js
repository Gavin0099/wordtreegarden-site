import {checkedLessonScope, checkToolScope, toolScopeKey} from '/lesson-transfer.js';
import {courseKey} from '/zh-worksheet/characterLookup.js';

const lastChoicePrefix = 'edu-lesson-last-choice-v1:';
const publishers = ['康軒', '南一', '翰林'];
const kinds = ['writing', 'recognition', 'both', 'extension'];

function validChoice(record) {
  if (record?.version !== 1 || Object.keys(record).length !== 10 || !publishers.includes(record.publisher) ||
      !Number.isInteger(record.academicYear) || record.academicYear > 999 ||
      !kinds.includes(record.contentKind) || typeof record.savedDate !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(record.savedDate) ||
      new Date(record.savedDate).toJSON()?.slice(0, 10) !== record.savedDate ||
      !Array.isArray(record.lessons) || !record.lessons.length ||
      !record.lessons.every(n => Number.isSafeInteger(n) && n > 0) ||
      new Set(record.lessons).size !== record.lessons.length) return false;
  const key = courseKey({...record, sourceVersion: record.catalogId});
  return key !== null && record.editionId === 'included:' + key;
}

export function readLastLessonChoice() {
  const identity = checkedLessonScope()?.ok && toolScopeKey();
  if (!identity) return null;
  try {
    const raw = localStorage.getItem(lastChoicePrefix + identity);
    if (!raw || raw.length > 4096) return null;
    const record = JSON.parse(raw);
    return validChoice(record) && record.savedDate <= new Date().toISOString().slice(0, 10) ? record : null;
  } catch { return null; }
}

export function saveLastLessonChoice(selection, token) {
  if (!checkedLessonScope()?.ok || checkToolScope(token).status !== 'valid') return;
  if (!['textbook', 'original-practice'].includes(selection.sourceType)) return;
  const {publisher, academicYear, grade, semester, editionId, catalogId, contentKind} = selection;
  const record = {version:1, publisher, academicYear, grade, semester, editionId, catalogId,
    lessons:selection.lessons.map(lesson => lesson.number), contentKind,
    savedDate:new Date().toISOString().slice(0, 10)};
  if (!validChoice(record)) return;
  try { localStorage.setItem(lastChoicePrefix + token.identityKey, JSON.stringify(record)); }
  catch { /* The selection has already been applied; storage is optional. */ }
}
