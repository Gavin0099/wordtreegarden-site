export class LoopError extends Error {
  constructor(code) {
    super(code);
    this.name = 'LoopError';
    this.code = code;
  }
}

export const PILOT = Object.freeze({
  topic: 'c-twostep',
  grade: 3,
  code: 'N-3-7',
  source: 'https://edu.law.moe.gov.tw/LawContent.aspx?id=GL001788',
  units: Object.freeze({'nan-yi': '2-4', 'han-lin': '2-5'}),
  before: Object.freeze(['c-add4', 'c-mul1', 'c-div2'])
});

export const SKILLS = Object.freeze([
  Object.freeze({id: 'chain', name: '連乘兩步', needs: Object.freeze([]), why: '練習用兩次乘法解決問題。'}),
  Object.freeze({id: 'share', name: '先加減再平分', needs: Object.freeze([]), why: '練習先合併或扣除，再平均分配。'}),
  Object.freeze({id: 'table', name: '讀表後分兩步計算', needs: Object.freeze(['share']), why: '練習從表格選數，再分兩步計算。'}),
  Object.freeze({id: 'back', name: '從分配結果倒推', needs: Object.freeze(['share']), why: '練習根據分配結果算出原來的數量。'})
]);

const entry = (skill, why) => Object.freeze({version: 1, skill, why});

export const TEMPLATE_SKILLS = Object.freeze({
  'c-twostep-b1': entry('chain', '用兩次乘法計算。'),
  'c-twostep-b2': entry('share', '先合併再平均分配。'),
  'c-twostep-b3': entry('share', '先扣除再平均分配。'),
  'c-twostep-a1': entry('chain', '用兩次乘法解決應用問題。'),
  'c-twostep-a2': entry('share', '先合併再平均分配。'),
  'c-twostep-a3': entry('share', '先扣除再平均分配。'),
  'c-twostep-d1': entry('table', '從資料選數，再分兩步計算。'),
  'c-twostep-d2': entry('table', '從資料選數，再分兩步計算。'),
  'c-twostep-r1': entry('share', '先加減再平均分配。'),
  'c-twostep-r2': entry('back', '根據分配結果倒推原來的數量。'),
  'c-twostep-r3': entry(null, '比較兩個一步驟除法，不作為此能力的證據。')
});

export function skillOf(templateId, version) {
  const entry = Object.hasOwn(TEMPLATE_SKILLS, templateId)
    ? TEMPLATE_SKILLS[templateId] : null;
  if (!entry || entry.version !== version) throw new LoopError('UNMAPPED');
  return entry.skill;
}

export function checkSkills(skills, map) {
  const problems = [];
  const ids = new Set();
  for (const skill of skills) {
    if (ids.has(skill.id)) problems.push(`能力編號重複：${skill.id}`);
    ids.add(skill.id);
    if (!skill.why?.trim()) problems.push(`能力缺少說明：${skill.id}`);
  }

  for (const skill of skills) {
    for (const need of skill.needs) {
      if (!ids.has(need)) problems.push(`先備能力不存在：${skill.id} → ${need}`);
    }
  }

  const visiting = new Set();
  const visited = new Set();
  const byId = new Map(skills.map(skill => [skill.id, skill]));
  function visit(id) {
    if (visiting.has(id)) {
      problems.push(`先備能力有循環：${id}`);
      return;
    }
    if (visited.has(id) || !byId.has(id)) return;
    visiting.add(id);
    for (const need of byId.get(id).needs) visit(need);
    visiting.delete(id);
    visited.add(id);
  }
  for (const id of ids) visit(id);

  const covered = new Set();
  for (const [id, entry] of Object.entries(map)) {
    if (!entry.why?.trim()) problems.push(`題型缺少說明：${id}`);
    if (entry.skill !== null) {
      if (!ids.has(entry.skill)) problems.push(`題型對應的能力不存在：${id}`);
      else covered.add(entry.skill);
    }
  }
  for (const id of ids) {
    if (!covered.has(id)) problems.push(`能力沒有題型：${id}`);
  }
  return problems;
}
