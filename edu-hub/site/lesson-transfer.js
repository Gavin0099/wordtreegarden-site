const KEY = 'edu-lesson-tool-transfer-v1';
const ROUTES = {worksheet: '/tools/chinese-worksheet/', exam: '/tools/chinese-exam/'};
function checkedScope() {
  const scope = window.EduWeek?.readScope();
  if (!scope?.ok) return null;
  const bridge = window.EduFamilyLearning;
  const state = window.EduFamilySync?.getState?.();
  if (scope.value !== null) {
    if (!bridge?.active() || !state?.authenticated || !state.enabled || state.activeChild !== bridge.selection?.()?.child) return null;
    try { bridge.store.curriculumPreference(); } catch { return null; }
  } else if (bridge?.active() || state?.authenticated) return null;
  return {value: scope.value};
}
function validText(text, kind) {
  if (typeof text !== 'string' || [...text].length > 4000) return false;
  if (kind === 'extension') return text.split('\n').every(word => /^\p{Script=Han}{2,6}$/u.test(word));
  return /^\p{Script=Han}+$/u.test(text);
}
export async function sendLessonToTool(text, target, kind, current = () => true) {
  const before = checkedScope();
  if (window.EduFamilyLearning?.ready) await window.EduFamilyLearning.ready;
  const scope = checkedScope();
  if (!before || !scope || before.value !== scope.value || !ROUTES[target] || !current() || !validText(text, kind)) throw Error('無法確認目前孩子或教材');
  sessionStorage.setItem(KEY, JSON.stringify({version: 1, text, target, kind, scope: scope.value, createdAt: Date.now()}));
  location.assign(ROUTES[target]);
}
export async function consumeLessonForTool(target) {
  let raw;
  try { raw = sessionStorage.getItem(KEY); sessionStorage.removeItem(KEY); } catch { return null; }
  if (!raw) return null;
  try {
    if (window.EduFamilyLearning?.ready) await window.EduFamilyLearning.ready;
    const value = JSON.parse(raw), scope = checkedScope(), age = Date.now() - value.createdAt;
    if (!scope || value.version !== 1 || !ROUTES[target] || location.pathname !== ROUTES[target] || value.target !== target || value.scope !== scope.value || !Number.isFinite(age) || age < 0 || age > 300000 || !validText(value.text, value.kind)) return null;
    return {text: value.text, kind: value.kind};
  } catch { return null; }
}
