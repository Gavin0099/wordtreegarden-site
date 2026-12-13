import { courseKey, isVerifiedLesson } from '/zh-worksheet/characterLookup.js';
import { mergeCourses } from '/zh-worksheet/learningData.js';

const KEYS = ['edu-r11p-curricula-v1', 'edu-r11p-workbook-1151-v1'];
const PUBLISHERS = new Set(['康軒', '南一', '翰林']);

// The base site supports local imports. The family build supplies the checked 115-1
// catalog here before the final browser checks. Imports never set this value.
const INCLUDED = null;
// Populated only by tools/local_lesson_titles.py for an isolated, non-release build.
const CHECKED_LESSONS = null;

function withCheckedTitle(course, raw, workbook = false) {
  // Reference links and Pedia terms are only authoritative in the reviewed local index.
  const {titleSource, pediaWords, extensions, ...lesson} = raw;
  if (workbook && Array.isArray(extensions)) lesson.extensions = extensions;
  if (!CHECKED_LESSONS || course.sourceVersion !== CHECKED_LESSONS.version) return lesson;
  const key = [course.academicYear, course.semester, course.publisher, course.grade, lesson.number].join('/');
  const entry = CHECKED_LESSONS.rows[key];
  const chars = kind => lesson.characters.filter(c => c.kind === kind).map(c => c.character).sort().join('');
  if (!entry || entry.writing !== chars('writing') || entry.recognition !== chars('recognition')) return lesson;
  return {...lesson, title: entry.title, titleSource: entry.url, pediaWords: entry.words};
}

export function includedCourses() {
  if (INCLUDED === null) return [];
  const {version, attribution, editions} = INCLUDED;
  if (typeof version !== 'string' || !version.trim() ||
      typeof attribution !== 'string' || !attribution.trim() ||
      !Array.isArray(editions)) throw new Error('Invalid edition metadata');
  const keys = new Set();
  return editions.map(({publisher, grade, lessons: rows}) => {
    const course = {academicYear: 115, semester: 1, publisher, grade,
      sourceVersion: version, versionLabel: attribution};
    const key = courseKey(course);
    if (!key || keys.has(key) || !PUBLISHERS.has(publisher) || !Array.isArray(rows) || !rows.length)
      throw new Error('Invalid edition');
    keys.add(key);
    const expected = new Set();
    const lessons = rows.map(({number, writing, recognition}) => {
      if (!Number.isInteger(number) || number < 1 || expected.has(number) ||
          typeof writing !== 'string' || typeof recognition !== 'string')
        throw new Error('Invalid lesson');
      const lesson = {number, source: attribution, status: 'verified', characters: [
        ...Array.from(writing, character => ({character, kind: 'writing'})),
        ...Array.from(recognition, character => ({character, kind: 'recognition'})),
      ]};
      if (!isVerifiedLesson(lesson)) throw new Error('Invalid characters');
      expected.add(number);
      return withCheckedTitle(course, lesson);
    });
    return {...course, expectedLessons: [...expected], lessons};
  });
}

// Read each existing source independently: a damaged source must not erase the other.
export function readImportedLessonCatalog(storage) {
  const sources = [];
  let failed = false;
  for (const key of KEYS) {
    try {
      const raw = (storage === undefined ? globalThis.localStorage : storage).getItem(key);
      if (raw === null) { sources.push([]); continue; }
      const value = JSON.parse(raw);
      if (!Array.isArray(value)) throw new Error('Invalid catalog');
      const valid = value.filter(course => {
        if (!courseKey(course) || typeof course.versionLabel !== 'string' ||
            !Array.isArray(course.expectedLessons) || !Array.isArray(course.lessons)) {
          failed = true;
          return false;
        }
        const expected = course.expectedLessons;
        if (!expected.length || new Set(expected).size !== expected.length ||
            expected.some(number => !Number.isInteger(number) || number < 1) ||
            course.lessons.some(lesson => !expected.includes(lesson?.number))) {
          failed = true;
          return false;
        }
        return true;
      });
      sources.push(valid.flatMap(course => {
        if (!PUBLISHERS.has(course.publisher)) return [];
        const lessons = course.lessons.filter(lesson =>
          course.lessons.filter(other => other?.number === lesson.number).length === 1 &&
          isVerifiedLesson(lesson)).map(lesson => withCheckedTitle(course, lesson, key === KEYS[1]));
        return lessons.length ? [{ ...course, lessons }] : [];
      }));
    } catch {
      failed = true;
      sources.push([]);
    }
  }
  const courses = mergeCourses(...sources);
  return { courses, status: failed ? 'error' : courses.length ? 'ready' : 'empty' };
}
