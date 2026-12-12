import { courseKey, lookupCharacters } from "/zh-worksheet/characterLookup.js";
import { importCourses, mergeCourses, readStoredValue } from "/zh-worksheet/learningData.js";

const STORAGE_KEY = "edu-r11p-curricula-v1";
const MAX_FILES = 8;
const MAX_BYTES = 2 * 1024 * 1024;
const importOptions = document.getElementById("import-options");
const importForm = document.getElementById("curriculum-import");
const filePicker = document.getElementById("curriculum-files");
const importStatus = document.getElementById("import-status");
const lookupForm = document.getElementById("curriculum-lookup");
const coursePicker = document.getElementById("curriculum-course");
const lessonPicker = document.getElementById("curriculum-lesson");
const practiceButton = document.getElementById("practice-lesson");
const practiceStatus = document.getElementById("practice-status");
const filters = [
  { element: document.getElementById("curriculum-publisher"), key: "publisher", label: value => value },
  { element: document.getElementById("curriculum-year"), key: "academicYear", label: value => `${value} 學年度` },
  { element: document.getElementById("curriculum-grade"), key: "grade", label: value => `${value} 年級` },
  { element: document.getElementById("curriculum-term"), key: "semester", label: value => value === 1 ? "上學期" : "下學期" },
];
const characters = document.getElementById("curriculum-characters");
const coverage = document.getElementById("coverage");
const lookupStatus = document.getElementById("lookup-status");
const results = document.getElementById("lookup-results");
let courses = [];

function selectedCourse() {
  return courses.find(course => courseKey(course) === coursePicker.value);
}

function selectedWriting() {
  const lesson = selectedCourse()?.lessons.find(item => String(item.number) === lessonPicker.value);
  return lesson?.characters.filter(item => item.kind === "writing").map(item => item.character).join("") ?? "";
}

function updatePractice() {
  practiceButton.hidden = !selectedWriting();
  practiceStatus.hidden = true;
}

function fillLessons() {
  const course = selectedCourse();
  const searchable = Boolean(course?.lessons.length);
  lessonPicker.replaceChildren(new Option("全部可查課次", ""));
  for (const lesson of course?.lessons ?? []) {
    lessonPicker.add(new Option(`第 ${lesson.number} 課${lesson.title ? "・" + lesson.title : ""}`, lesson.number));
  }
  coverage.textContent = course
    ? `${course.versionLabel}（${course.sourceVersion.slice(0, 8)}），匯入檔標示 ${course.lessons.length} / ${course.expectedLessons.length} 課比對一致。`
    : "";
  lessonPicker.disabled = !searchable;
  updatePractice();
  lookupForm.querySelector('button[type="submit"]').disabled = !searchable;
  results.replaceChildren();
  lookupStatus.textContent = "匯入後即可查詢。";
  if (course) {
    lookupStatus.textContent = searchable ? "可選擇課次，再輸入要查詢的字。" : "這個版本目前沒有可查的課次。";
  }
}

function fillCourses(preferredKey = coursePicker.value) {
  const preferred = courses.find(course => courseKey(course) === preferredKey);
  let available = courses;
  for (const { element, key, label } of filters) {
    const values = [...new Set(available.map(course => course[key]))];
    const wanted = preferredKey && preferred ? String(preferred[key]) : element.value;
    element.replaceChildren(...values.map(value => new Option(label(value), value)));
    if (!values.length) element.add(new Option("請先匯入教材", ""));
    if (values.some(value => String(value) === wanted)) element.value = wanted;
    element.disabled = !values.length;
    available = available.filter(course => String(course[key]) === element.value);
  }

  coursePicker.replaceChildren(...available.map(course => new Option(
    `${course.versionLabel}（${course.sourceVersion.slice(0, 8)}）`, courseKey(course)
  )));
  if (!available.length) coursePicker.add(new Option("請先匯入教材", ""));
  coursePicker.disabled = !available.length;
  if (available.some(course => courseKey(course) === preferredKey)) coursePicker.value = preferredKey;
  fillLessons();
}

importForm.addEventListener("submit", async event => {
  event.preventDefault();
  const files = Array.from(filePicker.files);
  const submit = importForm.querySelector("button");
  filePicker.disabled = submit.disabled = true;
  try {
    if (!files.length || files.length > MAX_FILES || files.some(file => file.size > MAX_BYTES)) {
      throw new Error("請選擇 1 至 8 個 JSON 檔，每個檔案最多 2 MB。");
    }
    const parsed = await Promise.all(files.map(async file => JSON.parse(await file.text())));
    const candidates = parsed.filter(value => value?.status === "candidate");
    const reports = parsed.filter(value => value?.workbook && Array.isArray(value.results));
    if (!candidates.length || candidates.length + reports.length !== parsed.length) {
      throw new Error("請選擇 candidate JSON，可一併選擇同批 comparison JSON。");
    }
    const imported = candidates.flatMap(candidate => importCourses(candidate, reports));
    if (navigator.locks) {
      courses = await navigator.locks.request(STORAGE_KEY, () => {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
        if (!Array.isArray(saved)) throw new Error("先前保留的教材格式異常，匯入未覆寫原資料。");
        const updated = mergeCourses(saved, imported);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
        return updated;
      });
      importStatus.textContent = `已匯入 ${imported.length} 個教材版本。`;
    } else {
      courses = mergeCourses(courses, imported);
      importStatus.textContent = "這個瀏覽器僅支援本次查詢，重新開頁後需再次匯入。";
    }
    fillCourses(courseKey(imported.find(course => course.lessons.length)));
    showFamilyPreference(true);
    importForm.reset();
    importOptions.open = false;
    coursePicker.focus();
  } catch (error) {
    if (error instanceof SyntaxError) {
      importStatus.textContent = "無法讀取 JSON。請重新選擇教材檔案。";
    } else if (error instanceof DOMException) {
      importStatus.textContent = "無法儲存教材。請檢查瀏覽器的儲存空間與設定。";
    } else {
      importStatus.textContent = error.message;
    }
  } finally {
    filePicker.disabled = submit.disabled = false;
  }
});

lookupForm.addEventListener("submit", event => {
  event.preventDefault();
  const course = selectedCourse();
  if (!course) return;
  const selected = Number(lessonPicker.value);
  const lessons = selected ? course.lessons.filter(lesson => lesson.number === selected) : course.lessons;
  const found = lookupCharacters(characters.value, { curricula: [{ ...course, lessons }] });
  results.replaceChildren();
  lookupStatus.textContent = found.length ? `已查詢 ${found.length} 個國字。` : "請輸入要查詢的國字。";
  for (const item of found) {
    const row = document.createElement("li");
    const glyph = document.createElement("strong");
    glyph.textContent = item.char;
    row.append(glyph);
    const matches = item.curriculum.occurrences;
    if (!matches.length) {
      const empty = document.createElement("p");
      empty.textContent = "在所選範圍內未找到比對一致的收錄課次。";
      row.append(empty);
    } else {
      const list = document.createElement("ol");
      for (const match of matches) {
        const detail = document.createElement("li");
        const kind = match.type === "writing" ? "習寫" : "認讀";
        detail.textContent = `第 ${match.lesson} 課 ${match.title ?? ""}・${kind}`;
        list.append(detail);
      }
      row.append(list);
    }
    results.append(row);
  }
});

for (const { element } of filters) element.addEventListener("change", () => fillCourses(""));
coursePicker.addEventListener("change", fillLessons);
practiceButton.addEventListener("click", () => {
  const text = selectedWriting();
  if (!text) return;
  try {
    sessionStorage.setItem("edu-zh-curriculum-draft", text);
    location.assign("/tools/chinese-worksheet/?new=1&from=curriculum");
  } catch {
    practiceStatus.textContent = "目前無法帶入生字，請在國字練習紙手動輸入本課的習寫字。";
    practiceStatus.hidden = false;
  }
});
lessonPicker.addEventListener("change", () => {
  updatePractice();
  results.replaceChildren();
  lookupStatus.textContent = "請按查詢，更新所選課次的結果。";
});
characters.addEventListener("input", () => {
  results.replaceChildren();
  if (selectedCourse()) lookupStatus.textContent = "請按查詢，更新國字結果。";
});

try {
  courses = mergeCourses(readStoredValue(localStorage, STORAGE_KEY));
} catch {
  importStatus.textContent = "此瀏覽器的儲存空間目前無法使用。";
}
fillCourses();
importOptions.open = courses.length === 0;

const publishers = new Map([["kang-xuan","康軒"],["nan-yi","南一"],["han-lin","翰林"]]);
const familyActions = document.createElement("div");
const savePreference = document.createElement("button");
savePreference.type = "button";
savePreference.textContent = "保留課次偏好";
const preferenceStatus = document.createElement("p");
preferenceStatus.setAttribute("role", "status");
familyActions.hidden = true;
familyActions.append(savePreference, preferenceStatus);
lookupForm.after(familyActions);
let lastPreference;

function showFamilyPreference(force = false) {
  const scope = window.EduFamilyLearning;
  if (!scope?.active()) {
    familyActions.hidden = true;
    lastPreference = undefined;
    return;
  }
  familyActions.hidden = false;
  savePreference.disabled = ![...publishers.values()].includes(selectedCourse()?.publisher);
  let preference;
  try {
    preference = scope.store.curriculumPreference();
  } catch {
    preferenceStatus.textContent = "正在確認所選孩子的課次偏好。";
    return;
  }
  const key = preference && JSON.stringify([preference.publisher, preference.year, preference.grade, preference.semester, preference.lesson]);
  if (!force && key === lastPreference) return;
  lastPreference = key;
  const candidate = preference && courses.find(course =>
    course.publisher === publishers.get(preference.publisher) && course.academicYear === preference.year &&
    course.grade === preference.grade && course.semester === preference.semester);
  if (candidate) {
    fillCourses(courseKey(candidate));
    if (preference.lesson !== null && candidate.lessons.some(lesson => lesson.number === preference.lesson)) {
      lessonPicker.value = preference.lesson;
      updatePractice();
    }
  }
  savePreference.disabled = ![...publishers.values()].includes(selectedCourse()?.publisher);
  if (!preference) {
    preferenceStatus.textContent = "可保留目前選擇，方便在另一部裝置使用。";
    return;
  }
  const edition = `${publishers.get(preference.publisher)} ${preference.year} 學年度 ${preference.grade} 年級 ${preference.semester === 1 ? "上學期" : "下學期"}`;
  const lesson = preference.lesson === null ? "" : ` 第 ${preference.lesson} 課`;
  const unavailable = !candidate || (preference.lesson !== null && !candidate.lessons.some(item => item.number === preference.lesson));
  preferenceStatus.textContent = `已保留偏好 ${edition}${lesson}。${unavailable ? "這台裝置尚缺對應教材，請自行匯入。" : ""}`;
}

savePreference.addEventListener("click", async () => {
  const course = selectedCourse();
  const publisher = [...publishers].find(([,title]) => title === course?.publisher)?.[0];
  const scope = window.EduFamilyLearning;
  if (!scope?.active() || !publisher) return;
  try {
    await scope.store.saveCurriculumPreference({
      publisher, year:course.academicYear, grade:course.grade, semester:course.semester,
      lesson:lessonPicker.value ? Number(lessonPicker.value) : null,
    });
    showFamilyPreference(true);
  } catch {
    preferenceStatus.textContent = "無法保留課次偏好，請確認所選孩子及網路狀態。";
  }
});
for (const select of [...filters.map(({element}) => element),coursePicker]) {
  select.addEventListener("change", () => {
    savePreference.disabled = ![...publishers.values()].includes(selectedCourse()?.publisher);
  });
}
window.addEventListener("edu-family-sync-changed", () => showFamilyPreference());
showFamilyPreference();
