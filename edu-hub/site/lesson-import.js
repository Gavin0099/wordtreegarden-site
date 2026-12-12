import { importCourses, mergeCourses } from '/zh-worksheet/learningData.js';
const KEY = 'edu-r11p-curricula-v1';
export async function importLessonJson(files, current = [], canCommit = () => true) {
  if (!files.length || files.length > 8 || files.some(file => file.size > 2 * 1024 * 1024)) throw Error('請選擇 1 至 8 個 JSON 檔，每個檔案最多 2 MB。');
  const parsed = await Promise.all(files.map(async file => JSON.parse(await file.text())));
  const candidates = parsed.filter(value => value?.status === 'candidate');
  const reports = parsed.filter(value => value?.workbook && Array.isArray(value.results));
  if (!candidates.length || candidates.length + reports.length !== parsed.length) throw Error('請選擇 candidate JSON，可一併選擇同批 comparison JSON。');
  const imported = candidates.flatMap(candidate => importCourses(candidate, reports));
  if (!canCommit()) throw Error('孩子或帳號已切換，請重新選擇檔案。');
  if (!navigator.locks) return {courses: mergeCourses(current, imported), imported, persistent: false};
  const courses = await navigator.locks.request(KEY, () => {
    if (!canCommit()) throw Error('孩子或帳號已切換，請重新選擇檔案。');
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    if (!Array.isArray(saved)) throw Error('先前保留的教材格式異常，匯入未覆寫原資料。');
    const updated = mergeCourses(saved, imported);
    localStorage.setItem(KEY, JSON.stringify(updated));
    return updated;
  });
  return {courses, imported, persistent: true};
}
