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
const key = scopeKey => typeof scopeKey === 'string' && (scopeKey === 'guest' || scopeKey.startsWith('child:') || scopeKey.startsWith('signed-in-local:')) ? 'edu-retest-bank-v1:' + scopeKey : null;
export function readRetestBankResult(scopeKey, storage) {
  const k = key(scopeKey); if (!k) return {ok:false, items:[]};
  try { const value = JSON.parse((storage ?? globalThis.localStorage).getItem(k) ?? '[]'); return Array.isArray(value) ? {ok:true, items:value} : {ok:false, items:[]}; } catch { return {ok:false, items:[]}; }
}
export function readRetestBank(scopeKey, storage) { return readRetestBankResult(scopeKey, storage).items; }
function write(scopeKey, items, storage) { const k = key(scopeKey); if (!k) return false; try { (storage ?? globalThis.localStorage).setItem(k, JSON.stringify(items)); return true; } catch { return false; } }
export function recordWrongItems(scopeKey, items, storage) {
  if (!key(scopeKey)) return false;
  const result = readRetestBankResult(scopeKey, storage); if (!result.ok) return false;
  const bank = result.items;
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
export function markMasteredItems(scopeKey, ids, storage) { const result = readRetestBankResult(scopeKey, storage); if (!result.ok) return false; for (const x of result.items) if (ids.includes(x.id)) { x.mastered = true; x.updatedAt = new Date().toISOString(); } return write(scopeKey, result.items, storage); }
export function removeRetestItems(scopeKey, ids, storage) { const result = readRetestBankResult(scopeKey, storage); return result.ok && write(scopeKey, result.items.filter(x => !ids.includes(x.id)), storage); }
export function pendingRetestItems(scopeKey, storage) { return readRetestBank(scopeKey, storage).filter(x => !x.mastered); }
export function toExamLines(items) { return items.map(x => `${x.word} ${x.readings.join(' ')}`).join('\n'); }
