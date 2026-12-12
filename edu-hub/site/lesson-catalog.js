import { courseKey, isVerifiedLesson } from '/zh-worksheet/characterLookup.js';
import { mergeCourses } from '/zh-worksheet/learningData.js';

const KEYS = ['edu-r11p-curricula-v1', 'edu-r11p-workbook-1151-v1'];
const PUBLISHERS = new Set(['康軒', '南一', '翰林']);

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
          isVerifiedLesson(lesson));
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
