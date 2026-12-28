export const SIZES = Object.freeze({
  // A maths paper always has ten questions. The size sets how many skills it covers.
  small: Object.freeze({ zh: 4, math: 10, skills: 1 }),
  normal: Object.freeze({ zh: 6, math: 10, skills: 2 }),
  large: Object.freeze({ zh: 10, math: 10, skills: 4 })
});

export class PlanError extends Error {
  constructor(code) {
    super(code);
    this.name = 'PlanError';
    this.code = code;
  }
}

const DAY = 86400000;
const OFFSET = 8 * 3600000;

export function taipeiDay(ms) {
  return new Date(ms + OFFSET).toISOString().slice(0, 10);
}

function freeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
}

function validate(snapshot, now) {
  if (!snapshot?.child?.id || !Number.isFinite(now)) {
    throw new PlanError('BAD_INPUT');
  }
  try {
    taipeiDay(now);
  } catch {
    throw new PlanError('BAD_INPUT');
  }
}

function timestamp(value) {
  if (typeof value !== 'string' || !value) return NaN;
  return Date.parse(value);
}

function inWindow(value, start, now) {
  const ms = timestamp(value);
  return Number.isFinite(ms) && ms >= start && ms <= now;
}

function readable(subject) {
  return subject?.ok === true;
}

function array(value) {
  return Array.isArray(value) ? value : [];
}

function compareIds(a, b) {
  const x = Array.from(String(a), c => c.codePointAt(0));
  const y = Array.from(String(b), c => c.codePointAt(0));
  for (let i = 0; i < Math.min(x.length, y.length); i++) {
    if (x[i] !== y[i]) return x[i] - y[i];
  }
  return x.length - y.length;
}

export function todayPlan(snapshot, { now, size = 'normal', skip = [] } = {}) {
  validate(snapshot, now);
  if (!Object.hasOwn(SIZES, size) || !Array.isArray(skip)) {
    throw new PlanError('BAD_INPUT');
  }

  const day = taipeiDay(now);
  const tasks = [];
  const notes = [];
  const addNote = (id, text) => notes.push({ id, text });

  if (!readable(snapshot.zh)) {
    addNote('zh', '國語紀錄讀不到，這次沒有列入。');
  } else {
    const items = array(snapshot.zh.items);
    const pending = items
      .filter(item => !item.mastered && item.missCount >= 1)
      .slice()
      .sort((a, b) => {
        const count = b.missCount - a.missCount;
        if (count) return count;
        const ad = a.updatedAt || '';
        const bd = b.updatedAt || '';
        if (!ad || !bd) {
          if (ad !== bd) return ad ? 1 : -1;
        } else {
          const at = timestamp(ad);
          const bt = timestamp(bd);
          if (Number.isFinite(at) && Number.isFinite(bt) && at !== bt) {
            return at - bt;
          }
          if (ad !== bd) return ad < bd ? -1 : 1;
        }
        return compareIds(a.id, b.id);
      })
      .slice(0, SIZES[size].zh);

    if (pending.length) {
      tasks.push({
        id: 'zh',
        title: '國語：錯字補強',
        amount: pending.length,
        unit: '題',
        why: '錯過比較多次、還沒標記學會的詞排在前面。',
        evidence: pending.map(item => `${item.word}：錯過 ${item.missCount} 次`),
        items: pending.map(item => ({ id: item.id, word: item.word }))
      });
    } else {
      addNote('zh', items.length
        ? '沒有還沒學會的錯詞。'
        : '還沒有國語錯題紀錄，尚未評估。');
    }
  }

  if (!readable(snapshot.math)) {
    addNote('math', '數學紀錄讀不到，這次沒有列入。');
  } else {
    const skills = array(snapshot.math.skills);
    const all = skills.filter(skill => skill.state === 'review');
    const review = all.slice(0, SIZES[size].skills);
    if (review.length) {
      tasks.push({
        id: 'math',
        title: '數學：用新題再測',
        amount: SIZES[size].math,
        unit: '題',
        why: '這些能力有答錯的紀錄，可以換新的題目再測。考卷固定 10 題，份量只改變一次練幾種能力。',
        evidence: review.map(skill => `${skill.name}：錯 ${skill.wrong} 題`),
        items: review.map(skill => ({ id: skill.id, name: skill.name }))
      });
      if (all.length > review.length) {
        addNote('math-later', `另有 ${all.length - review.length} 種能力待複習，這次先不排。`);
      }
    } else {
      addNote('math', skills.every(skill => skill.state === 'unassessed')
        ? '數學尚未評估，先印一份考卷並批改。'
        : '目前沒有待複習的數學能力。');
    }

    const unfinished = array(snapshot.math.papers).filter(paper =>
      Object.values(paper.marks || {}).includes('unmarked')
    ).length;
    if (unfinished) {
      addNote('math-unmarked', `有 ${unfinished} 份考卷還有題目沒批改，沒批改的不算對也不算錯。`);
    }
  }

  if (!readable(snapshot.reading)) {
    addNote('reading', '閱讀紀錄讀不到，這次沒有列入。');
  } else {
    const completedToday = array(snapshot.reading.done).some(item => {
      const ms = timestamp(item.completedAt);
      return Number.isFinite(ms) && taipeiDay(ms) === day;
    });
    if (completedToday) {
      addNote('reading', '今天已經完成閱讀。');
    } else if (snapshot.reading.next) {
      const { slug, title } = snapshot.reading.next;
      tasks.push({
        id: 'reading',
        title: '閱讀：短文一篇',
        amount: 1,
        unit: '篇',
        why: '今天還沒有完成閱讀，可以接著讀下一篇。',
        evidence: [`下一篇：${title}`],
        items: [{ slug, title }]
      });
    }
  }

  const names = { zh: '國語', math: '數學', reading: '閱讀' };
  const kept = tasks.filter(task => {
    if (!skip.includes(task.id)) return true;
    addNote(`skip-${task.id}`, `今天先不做：${names[task.id]}`);
    return false;
  });

  return freeze({ childId: snapshot.child.id, day, tasks: kept, notes });
}

export function weekReport(snapshot, { now } = {}) {
  validate(snapshot, now);
  const todayIndex = Math.floor((now + OFFSET) / DAY);
  const start = (todayIndex - 6) * DAY - OFFSET;
  const from = taipeiDay(start);
  const to = taipeiDay(now);
  const notes = [];

  let zh;
  if (!readable(snapshot.zh)) {
    zh = { status: 'unreadable', missed: null, cleared: null, waiting: null, sources: null };
  } else {
    const items = array(snapshot.zh.items);
    const updated = items.filter(item => inWindow(item.updatedAt, start, now));
    zh = {
      status: items.length ? 'ok' : 'none',
      missed: updated.filter(item => !item.mastered).length,
      cleared: updated.filter(item => item.mastered).length,
      waiting: items.filter(item => !item.mastered).length,
      sources: updated.map(item => item.id)
    };
    if (zh.status === 'ok') {
      notes.push({ id: 'zh-dates', text: '錯詞只留最後一次更新的日期，不能算出每天錯幾次。' });
    }
  }

  let math;
  if (!readable(snapshot.math)) {
    math = {
      status: 'unreadable', papers: null, right: null, wrong: null,
      partial: null, unmarked: null, sources: null, rate: null
    };
  } else {
    const allPapers = array(snapshot.math.papers);
    const counts = { right: 0, wrong: 0, partial: 0, unmarked: 0 };
    // An answer belongs to the week it was marked in, an unmarked one to the week of its paper.
    const papers = allPapers.filter(paper => {
      const printed = inWindow(paper.createdAt, start, now);
      let marked = false;
      for (const [number, mark] of Object.entries(paper.marks || {})) {
        if (!Object.hasOwn(counts, mark)) continue;
        if (mark === 'unmarked' ? !printed : !inWindow(paper.markedAt?.[number], start, now)) continue;
        counts[mark]++;
        if (mark !== 'unmarked') marked = true;
      }
      return printed || marked;
    });
    const of = counts.right + counts.wrong;
    math = {
      status: of + counts.partial ? 'ok'
        : counts.unmarked ? 'waiting' : 'none',
      papers: papers.length,
      ...counts,
      sources: papers.map(paper => paper.id),
      rate: of >= 10 ? { right: counts.right, of } : null
    };
    if (of < 10) {
      notes.push({ id: 'math-rate', text: '對錯合計不到 10 題，不算答對率。' });
    }
  }

  let reading;
  if (!readable(snapshot.reading)) {
    reading = { status: 'unreadable', done: null, sources: null };
  } else {
    const allDone = array(snapshot.reading.done);
    const sources = [...new Set(
      allDone.filter(item => inWindow(item.completedAt, start, now))
        .map(item => item.slug)
    )];
    reading = {
      status: allDone.length ? 'ok' : 'none',
      done: sources.length,
      sources
    };
  }

  return freeze({ childId: snapshot.child.id, from, to, zh, math, reading, notes });
}
