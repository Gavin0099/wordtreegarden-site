export function retestScopeKey(scope, selection) {
  if (!scope?.ok) return null;
  const hasChild = Boolean(selection && typeof selection.child === 'string' && selection.child.trim());
  if (scope.mode === 'signed-in-local') return !hasChild && typeof scope.value === 'string' && scope.value.trim() ? `signed-in-local:${scope.value}` : null;
  if (scope.value === null) return hasChild ? null : 'guest';
  if (typeof scope.value !== 'string' || !scope.value.trim()) return null;
  if (!selection || !['owner', 'family', 'child'].every(k => typeof selection[k] === 'string' && selection[k].trim())) return null;
  let parsed;
  try { parsed = JSON.parse(scope.value); } catch { return null; }
  if (!Array.isArray(parsed) || parsed.length !== 4 || parsed[0] !== selection.owner || parsed[2] !== selection.family || parsed[3] !== selection.child) return null;
  return 'child:' + JSON.stringify([selection.owner, selection.family, selection.child]);
}
const key = scopeKey => typeof scopeKey === 'string' && (scopeKey === 'guest' || scopeKey.startsWith('child:') || scopeKey.startsWith('signed-in-local:')) ? 'edu-retest-bank-v1:' + scopeKey : null;
function loadRetestBank(scopeKey, storage) {
  const k = key(scopeKey);
  if (!k) return null;
  try {
    const raw = (storage ?? globalThis.localStorage).getItem(k);
    const bank = JSON.parse(raw ?? '[]');
    return Array.isArray(bank) ? bank : null;
  } catch {
    return null;
  }
}
export function readRetestBank(scopeKey, storage) { return loadRetestBank(scopeKey, storage) ?? []; }
function write(scopeKey, items, storage) { const k = key(scopeKey); if (!k) return false; try { (storage ?? globalThis.localStorage).setItem(k, JSON.stringify(items)); return true; } catch { return false; } }
export function recordWrongItems(scopeKey, items, storage) {
  const bank = loadRetestBank(scopeKey, storage);
  if (!bank) return false;
  for (const item of items) {
    if (!item?.word || !Array.isArray(item.readings)) continue;
    const id = item.word + '|' + item.readings.join('|');
    let entry = bank.find(x => x.id === id);
    if (!entry) { entry = {id, word:item.word, readings:[...item.readings], lessonLabel:'', lessonLabels:[], missCount:0, mastered:false, updatedAt:''}; bank.push(entry); }
    const label = item.lessonLabel || ''; entry.lessonLabel = label;
    if (label && !entry.lessonLabels.includes(label)) entry.lessonLabels.push(label);
    entry.missCount++; entry.mastered = false; entry.updatedAt = new Date().toISOString();
  }
  return write(scopeKey, bank, storage);
}
export function markMasteredItems(scopeKey, ids, storage) {
  const bank = loadRetestBank(scopeKey, storage);
  if (!bank) return false;
  for (const row of bank) if (ids.includes(row.id)) {
    row.mastered = true;
    row.updatedAt = new Date().toISOString();
  }
  return write(scopeKey, bank, storage);
}
export function removeRetestItems(scopeKey, ids, storage) {
  const bank = loadRetestBank(scopeKey, storage);
  return bank ? write(scopeKey, bank.filter(row => !ids.includes(row.id)), storage) : false;
}
export function pendingRetestItems(scopeKey, storage) { return readRetestBank(scopeKey, storage).filter(x => !x.mastered); }
export function toExamLines(items) { return items.map(x => `${x.word} ${x.readings.join(' ')}`).join('\n'); }
