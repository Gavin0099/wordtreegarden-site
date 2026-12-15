const KEY = 'edu-lesson-tool-transfer-v1';
const USED = 'edu-lesson-transfer-consumed-v2';
const TTL = 5 * 60 * 1000;
const ROUTES = {worksheet: '/tools/chinese-worksheet/', exam: '/tools/chinese-exam/'};
const kinds = ['writing', 'recognition', 'both', 'extension'];
const word = value => typeof value === 'string' && /^\p{Script=Han}{2,6}$/u.test(value);
const id = value => typeof value === 'string' && Boolean(value.trim());
const reject = reason => ({ok: false, reason});

export function checkedLessonScope() {
  try {
    const scope = window.EduWeek?.readScope();
    if (!scope?.ok) return null;
    const bridge = window.EduFamilyLearning;
    const state = window.EduFamilySync?.getState?.();
    if (scope.value !== null) {
      const identity = bridge?.selection?.();
      if (!bridge?.active() || !state?.authenticated || !state.enabled || state.activeChild !== identity?.child ||
          scope.value !== JSON.stringify([identity.owner, identity.session, identity.family, identity.child])) return null;
      bridge.store.curriculumPreference(); // The store verifies ownership of the active session.
    } else {
      if (bridge?.active() || state?.enabled || state?.authenticated ||
          (bridge && state?.authenticated !== false) || (state?.configured && state.phase !== 'guest')) return null;
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (/^sb-.*-auth-token$/.test(key) && localStorage.getItem(key)) return null;
      }
    }
    return scope;
  } catch { return null; }
}
function validText(text, kind) {
  if (!kinds.includes(kind) || typeof text !== 'string' || [...text].length > 4000) return false;
  return kind === 'extension' ? text.split('\n').every(word) : /^\p{Script=Han}+$/u.test(text);
}

// Copy only contract fields. The picker also supplies page-local callbacks to its callers.
export function normalizeLessonSelection(value) {
  if (!value || typeof value !== 'object') return null;
  const {publisher, grade, semester, catalogId, editionId, lessons, sourceType, contentKind, text} = value;
  const academicYear = value.academicYear ?? value.year;
  const extensions = value.extensions ?? [];
  if (!id(publisher) || !Number.isInteger(academicYear) || academicYear < 1 ||
      !Number.isInteger(grade) || grade < 1 || grade > 6 || ![1, 2].includes(semester) ||
      !id(catalogId) || !id(editionId) || !['textbook', 'original-practice', 'user-imported'].includes(sourceType) ||
      !Array.isArray(lessons) || !lessons.length ||
      lessons.some(l => !Number.isInteger(l?.number) || l.number < 1 || typeof l.title !== 'string') ||
      new Set(lessons.map(l => l.number)).size !== lessons.length ||
      !Array.isArray(extensions) || !extensions.every(word) || new Set(extensions).size !== extensions.length ||
      !validText(text, contentKind) || (contentKind === 'extension' && text !== extensions.join('\n'))) return null;
  const imported = editionId.startsWith('import:') || editionId.startsWith('own:');
  if (imported && sourceType !== 'user-imported') return null;
  if (!imported && academicYear === 114 && semester === 2 &&
      (value.original || value.practice || catalogId === 'garden-114-2-v1' || editionId.includes('garden-114-2-v1')) &&
      sourceType !== 'original-practice') return null;
  return {publisher, academicYear, grade, semester, catalogId, editionId, sourceType, contentKind,
    lessons: lessons.map(({number, title}) => ({number, title})), extensions: [...extensions], text};
}

export async function sendLessonToTool(selection, target, current = () => true) {
  const before = checkedLessonScope();
  await window.EduFamilyLearning?.ready;
  const scope = checkedLessonScope();
  if (!scope || !before || before.value !== scope.value) return reject('scope_mismatch');
  if (!Object.hasOwn(ROUTES, target)) return reject('target_mismatch');
  const normalized = normalizeLessonSelection(selection);
  if (!normalized || !current()) return reject('invalid');
  try {
    const transferId = crypto.randomUUID();
    sessionStorage.setItem(KEY, JSON.stringify({version: 2, transferId, target, scope: scope.value,
      createdAt: Date.now(), selection: normalized}));
    location.assign(ROUTES[target]);
    return {ok: true, transferId};
  } catch { return reject('invalid'); }
}

function markConsumed(transferId, createdAt) {
  const now = Date.now();
  const recent = JSON.parse(sessionStorage.getItem(USED) ?? '[]').filter(entry => entry[1] + TTL >= now);
  if (recent.some(entry => entry[0] === transferId)) return false;
  recent.push([transferId, createdAt]);
  sessionStorage.setItem(USED, JSON.stringify(recent));
  return true;
}

export async function consumeLessonForTool(target) {
  try {
    const raw = sessionStorage.getItem(KEY);
    sessionStorage.removeItem(KEY);
    if (raw === null) return reject('empty');
    const value = JSON.parse(raw);
    if (!value || ![1, 2].includes(value.version) || !Number.isFinite(value.createdAt) ||
        !(value.scope === null || id(value.scope))) return reject('invalid');
    if (!Object.hasOwn(ROUTES, target) || location.pathname !== ROUTES[target] || value.target !== target)
      return reject('target_mismatch');
    const before = window.EduWeek?.readScope();
    await window.EduFamilyLearning?.ready;
    const scope = checkedLessonScope();
    if (!before?.ok || !scope || value.scope !== before.value || value.scope !== scope.value) return reject('scope_mismatch');
    const age = Date.now() - value.createdAt;
    if (age < 0) return reject('invalid');
    if (age > TTL) return reject('expired');
    if (value.version === 1) {
      if (!validText(value.text, value.kind)) return reject('invalid');
      return {ok: true, version: 1, scope: scope.value, selection: null, text: value.text, kind: value.kind,
        message: '舊版教材只帶入文字，請重新選擇課次。'};
    }
    const selection = normalizeLessonSelection(value.selection);
    if (!id(value.transferId) || !selection) return reject('invalid');
    if (!markConsumed(value.transferId, value.createdAt)) return reject('replayed');
    return {ok: true, version: 2, transferId: value.transferId, scope: scope.value, selection,
      text: selection.text, kind: selection.contentKind, original: selection.sourceType === 'original-practice'};
  } catch { return reject('invalid'); }
}
