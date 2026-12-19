import {checkedLessonScope} from './lesson-transfer.js';

export function retestScopeKey(scope, selection) {
  if (!scope?.ok) return null;
  const hasChild = Boolean(selection && typeof selection.child === 'string' && selection.child.trim());
  if (scope.mode === 'signed-in-local') return !hasChild && typeof scope.value === 'string' && scope.value.trim() ? `signed-in-local:${scope.value}` : null;
  if (scope.value === null) return hasChild ? null : 'guest';
  if (typeof scope.value !== 'string' || !scope.value.trim()) return null;
  if (!selection || !['owner', 'family', 'child'].every(k => typeof selection[k] === 'string' && selection[k].trim())) return null;
  let parsed;
  try { parsed = JSON.parse(scope.value); } catch { return null; }
  if (!Array.isArray(parsed) || parsed.length !== 4 || !parsed.every(v => typeof v === 'string' && v.trim()) || parsed[0] !== selection.owner || parsed[2] !== selection.family || parsed[3] !== selection.child) return null;
  return 'child:' + JSON.stringify([selection.owner, selection.family, selection.child]);
}
const key = s => typeof s === 'string' && (s === 'guest' || s.startsWith('child:') || s.startsWith('signed-in-local:')) ? 'edu-retest-bank-v1:' + s : null;
const byteLength = text => new TextEncoder().encode(text).length;
const maxBankBytes = 512 * 1024;
export const retestId = (word, readings) => JSON.stringify([word, readings]);
export function readRetestBankResult(scopeKey, storage) {
  const failed = {ok:false, items:[], invalid:0};
  if (!key(scopeKey)) return failed;
  if (typeof window !== 'undefined' &&
      scopeKey !== retestScopeKey(checkedLessonScope(), window.EduFamilyLearning?.selection?.())) return failed;
  try {
    const saved = (storage ?? globalThis.localStorage).getItem(key(scopeKey)) ?? '[]';
    const rows = JSON.parse(saved);
    if (!Array.isArray(rows)) return failed;
    const bank = new Map(), raw = [];
    let invalid = 0, rawBytes = 2;
    const preserveInvalid = row => {
      invalid++;
      try {
        const serialized = JSON.stringify(row);
        if (serialized === undefined) return;
        const bytes = byteLength(serialized) + (raw.length ? 1 : 0);
        if (raw.length < 200 && rawBytes + bytes <= 64 * 1024) { raw.push(row); rawBytes += bytes; }
      } catch { /* An unserializable invalid row cannot be preserved. */ }
    };
    for (const row of rows) {
      try {
      if (!row || typeof row !== 'object' || Array.isArray(row) || typeof row.word !== 'string' || !row.word.trim() || !Array.isArray(row.readings) || !row.readings.every(x => typeof x === 'string') || !Number.isInteger(row.missCount ?? 0) || (row.missCount ?? 0) < 0 || typeof (row.mastered ?? false) !== 'boolean' || !Number.isInteger(row.missVersion ?? 0) || (row.missVersion ?? 0) < 0 || row.missCount === null || row.mastered === null || row.missVersion === null) { preserveInvalid(row); continue; }
      const id = retestId(row.word, row.readings);
      const labels = Array.isArray(row.lessonLabels) ? row.lessonLabels.filter(x => typeof x === 'string') : [];
      if (typeof row.lessonLabel === 'string' && row.lessonLabel && !labels.includes(row.lessonLabel)) labels.push(row.lessonLabel);
      const entry = {id, word:row.word, readings:[...row.readings], missCount:row.missCount ?? 0, missVersion:row.missVersion ?? 0, mastered:row.mastered ?? false, updatedAt:typeof row.updatedAt === 'string' ? row.updatedAt : '', lessonLabel:typeof row.lessonLabel === 'string' ? row.lessonLabel : '', lessonLabels:[...new Set(labels)]};
      const old = bank.get(id);
      if (!old) { bank.set(id, entry); continue; }
      old.missCount += entry.missCount; old.missVersion = Math.max(old.missVersion, entry.missVersion); old.mastered = old.mastered && entry.mastered;
      old.lessonLabels = [...new Set([...old.lessonLabels, ...entry.lessonLabels])];
      if ((entry.updatedAt ?? '') > (old.updatedAt ?? '')) { old.updatedAt = entry.updatedAt; old.lessonLabel = entry.lessonLabel; }
      } catch { preserveInvalid(row); }
    }
    return {ok:true, items:[...bank.values()], invalid, raw, savedBytes:byteLength(saved), droppedInvalid:invalid - raw.length};
  } catch { return failed; }
}
export function readRetestBank(scopeKey, storage) { return readRetestBankResult(scopeKey, storage).items; }
async function mutate(scopeKey, options, change) {
  if (options && typeof options.getItem === 'function') options = {storage:options};
  options ??= {};
  const locks = options.locks ?? globalThis.navigator?.locks;
  if (typeof locks?.request !== 'function') return {ok:false, reason:'no-locks'};
  return locks.request('edu-retest-bank:' + scopeKey, async () => {
    if (options.stillValid && !options.stillValid()) return {ok:false, reason:'identity'};
    const result = readRetestBankResult(scopeKey, options.storage);
    if (!result.ok) return {ok:false, reason:'read'};
    const extra = change(result.items) ?? {};
    try {
      const saved = JSON.stringify([...result.items, ...result.raw]);
      const bytes = byteLength(saved);
      if (bytes > maxBankBytes && bytes >= result.savedBytes) return {ok:false, reason:'capacity'};
      (options.storage ?? globalThis.localStorage).setItem(key(scopeKey), saved);
    } catch { return {ok:false, reason:'write'}; }
    return {ok:true, items:result.items, droppedInvalid:result.droppedInvalid, ...extra};
  });
}
export async function recordWrongItems(scopeKey, items, options = {}) {
  return mutate(scopeKey, options, bank => {
    for (const item of items) {
      if (typeof item?.word !== 'string' || !item.word.trim() || !Array.isArray(item.readings) || !item.readings.every(x => typeof x === 'string')) continue;
      const id = retestId(item.word, item.readings);
      let entry = bank.find(x => x.id === id);
      if (!entry) { entry = {id, word:item.word, readings:[...item.readings], lessonLabel:'', lessonLabels:[], missCount:0, missVersion:0, mastered:false, updatedAt:''}; bank.push(entry); }
      const label = typeof item.lessonLabel === 'string' ? item.lessonLabel : ''; entry.lessonLabel = label;
      if (label && !entry.lessonLabels.includes(label)) entry.lessonLabels.push(label);
      entry.missCount++; entry.missVersion++; entry.mastered = false; entry.updatedAt = new Date().toISOString();
    }
  });
}
export async function markMasteredItems(scopeKey, marks, options = {}) {
  return mutate(scopeKey, options, bank => {
    const rejected = [];
    for (const mark of marks) {
      const id = typeof mark === 'string' ? mark : mark?.id;
      const entry = bank.find(x => x.id === id);
      if (typeof mark === 'string' || !entry || entry.missVersion !== mark?.missVersion) { rejected.push(id); continue; }
      entry.mastered = true; entry.updatedAt = new Date().toISOString();
    }
    return {rejected};
  });
}
export async function removeRetestItems(scopeKey, ids, options = {}) { return mutate(scopeKey, options, bank => { for (let i = bank.length - 1; i >= 0; i--) if (ids.includes(bank[i].id)) bank.splice(i, 1); }); }
export function pendingRetestItems(scopeKey, storage) { return readRetestBank(scopeKey, storage).filter(x => !x.mastered); }
export function toExamLines(items) { return items.map(x => `${x.word} ${x.readings.join(' ')}`).join('\n'); }
