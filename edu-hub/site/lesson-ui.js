// Small helpers shared by the exam and worksheet lesson flows.
export function lessonSourceLabel({publisher, grade, semester}, numbers = []) {
  const runs = [];
  for (const n of [...new Set(numbers)].sort((a, b) => a - b)) {
    const last = runs.at(-1);
    if (last && last[1] === n - 1) last[1] = n; else runs.push([n, n]);
  }
  const lessons = runs.map(([a, b]) => a === b ? a : b === a + 1 ? `${a}、${b}` : `${a}–${b}`).join('、');
  return [['康軒', '南一', '翰林'].includes(publisher) ? publisher + '版' : publisher,
    `${'一二三四五六'[grade - 1] ?? grade}年級${semester === 1 ? '上' : '下'}學期`,
    lessons && `第 ${lessons} 課`].filter(Boolean).join('　');
}
// Move at once, then again two frames later: a picker that is still closing shifts the target.
function reveal(target, block) {
  const move = () => target?.scrollIntoView({block});
  move();
  requestAnimationFrame(() => requestAnimationFrame(move));
}
export function showGenerateStep(button) {
  if (!button.disabled) button.focus({preventScroll:true});
  reveal(button, 'center');
}
export function showPreview(area) {
  reveal(area, 'start');
}
