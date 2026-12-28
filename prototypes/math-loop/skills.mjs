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

export const PILOTS = Object.freeze({
  3: PILOT,
  4: Object.freeze({
    grade: 4,
    topics: Object.freeze(['d-mix', 'd-twostep']),
    codes: Object.freeze(['N-4-3', 'R-4-1', 'R-4-2']),
    source: PILOT.source,
    units: Object.freeze({
      'kang-xuan': '1-8',
      'nan-yi': '1-8',
      'han-lin': '1-8'
    }),
    before: Object.freeze(['d-mul', 'd-div'])
  })
});

export const SKILLS = Object.freeze([
  Object.freeze({id: 'chain', grade: 3, name: '連乘兩步', needs: Object.freeze([]), why: '練習用兩次乘法解決問題。'}),
  Object.freeze({id: 'share', grade: 3, name: '先加減再平分', needs: Object.freeze([]), why: '練習先合併或扣除，再平均分配。'}),
  Object.freeze({id: 'table', grade: 3, name: '讀表後分兩步計算', needs: Object.freeze(['share']), why: '練習從表格選數，再分兩步計算。'}),
  Object.freeze({id: 'back', grade: 3, name: '從分配結果倒推', needs: Object.freeze(['share']), why: '練習根據分配結果算出原來的數量。'}),
  Object.freeze({id: 'total', grade: 4, name: '先求總數再分', needs: Object.freeze(['chain']), why: '練習先算出總數，再平均分配。'}),
  Object.freeze({id: 'unit', grade: 4, name: '先求一份再求幾份', needs: Object.freeze(['share']), why: '練習先算出一份的數量，再求出幾份的數量。'}),
  Object.freeze({id: 'twice', grade: 4, name: '連除', needs: Object.freeze(['share']), why: '練習用兩次除法解決問題。'}),
  Object.freeze({id: 'pick', grade: 4, name: '讀表後做乘除兩步', needs: Object.freeze(['table', 'unit', 'twice']), why: '練習從表格選數，再用乘除分兩步計算。'}),
  Object.freeze({id: 'order', grade: 4, name: '併式與運算順序', needs: Object.freeze([]), why: '練習併式並依照運算順序計算。'}),
  Object.freeze({id: 'mixed', grade: 4, name: '加減與乘除的兩步應用', needs: Object.freeze(['share', 'order']), why: '練習用加減與乘除兩步解決問題。'})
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
  'c-twostep-r3': entry(null, '比較兩個一步驟除法，不作為此能力的證據。'),

  'd-twostep-b1': entry('total', '先求總數再平均分配。'),
  'd-twostep-a1': entry('total', '先求總數再平均分配。'),
  'd-twostep-r3': entry('total', '先求總數再平均分配。'),
  'd-twostep-b3': entry('unit', '先求一份再求幾份。'),
  'd-twostep-a3': entry('unit', '先求一份再求幾份。'),
  'd-twostep-b2': entry('twice', '用兩次除法計算。'),
  'd-twostep-a2': entry('twice', '用兩次除法計算。'),
  'd-twostep-a4': entry('twice', '用兩次除法計算。'),
  'd-twostep-r1': entry('twice', '用兩次除法計算。'),
  'd-twostep-d1': entry('pick', '讀表後用乘除分兩步計算。'),
  'd-twostep-d2': entry('pick', '讀表後用乘除分兩步計算。'),
  'd-twostep-r2': entry('order', '練習併式與運算順序。'),

  'd-mix-b1': entry('order', '練習併式與運算順序。'),
  'd-mix-b2': entry('order', '練習併式與運算順序。'),
  'd-mix-b3': entry('order', '練習併式與運算順序。'),
  'd-mix-b4': entry('order', '練習併式與運算順序。'),
  'd-mix-b5': entry('order', '練習併式與運算順序。'),
  'd-mix-r1': entry('order', '練習併式與運算順序。'),
  'd-mix-r2': entry('order', '練習併式與運算順序。'),
  'd-mix-a1': entry('mixed', '用加減與乘除分兩步計算。'),
  'd-mix-a2': entry('mixed', '用加減與乘除分兩步計算。'),
  'd-mix-d1': entry('mixed', '用加減與乘除分兩步計算。'),
  'd-mix-d2': entry(null, '只有加減，不作為此能力的證據。'),
  'd-mix-r3': entry(null, '步數超過兩步，不作為此能力的證據。')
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
    if (skill.grade == null) problems.push(`能力缺少年級：${skill.id}`);
  }

  const byId = new Map(skills.map(skill => [skill.id, skill]));
  for (const skill of skills) {
    for (const need of skill.needs) {
      if (!ids.has(need)) {
        problems.push(`先備能力不存在：${skill.id} → ${need}`);
      } else if (skill.grade != null && byId.get(need).grade != null &&
                 byId.get(need).grade > skill.grade) {
        problems.push(`先備能力年級較高：${skill.id} → ${need}`);
      }
    }
  }

  const visiting = new Set();
  const visited = new Set();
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
