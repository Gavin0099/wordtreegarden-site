import {checkedLessonScope, readToolScope, captureToolScope, checkToolScope, normalizeLessonSelection, localPracticeNote} from '/lesson-transfer.js';
import {draftKey, lessonDraftRecord, onLessonScopeCheck, readLessonState, writeLessonState} from '/lesson-session.js';

const reasons = {
  expired: '教材連結已過期', replayed: '這份教材連結已使用',
  scope_mismatch: '目前家庭或孩子與傳入教材不符', target_mismatch: '教材目的工具不符',
  invalid: '教材資料不完整', superseded: '選課已變更',
  catalog_missing: '此裝置沒有這份教材', catalog_unavailable: '無法讀取教材目錄',
  edition_mismatch: '教材版本已變更', missing_lessons: '部分課次已變更',
  content_mismatch: '教材字詞或來源已變更'
};

function button(label, action) {
  const node = document.createElement('button');
  node.type = 'button';
  node.textContent = label;
  node.addEventListener('click', action, {once:true});
  return node;
}

function showSummary(card, picker, s, edited) {
  const origin = {textbook:'課本教材', 'original-practice':'字樹自編練習', 'user-imported':'自備教材'}[s.sourceType];
  const kind = {writing:'習寫字', recognition:'認讀字', both:'習寫字與認讀字', extension:'所選詞語'}[s.contentKind];
  const title = document.createElement('strong');
  title.textContent = '選課來源｜' + s.publisher + ' · ' + s.academicYear + ' 學年度 · ' + s.grade + ' 年級' + (s.semester === 1 ? '上' : '下') + '學期';
  const lessons = document.createElement('p');
  lessons.textContent = s.lessons.map(l => '第 ' + l.number + ' 課｜' + (l.title || '課名待確認')).join('、');
  const detail = document.createElement('p');
  const count = [...s.text.replace(/\s/g, '')].length;
  detail.textContent = origin + ' · ' + (s.sourceType === 'original-practice' && kind === '習寫字' ? '主題練習字' : kind)
    + ' · ' + (s.contentKind === 'extension' ? s.extensions.length + ' 詞／' : '') + count + ' 字';
  picker.hidden = true;
  const change = document.createElement('strong');
  change.dataset.edited = '';
  change.textContent = '已編輯教材';
  change.hidden = !edited;
  const back = document.createElement('a');
  back.href = '/workbench/#curriculum-management';
  back.textContent = '返回教材管理';
  card.replaceChildren(title, lessons, detail, change, button('修改選課', event => {
    if (event.isTrusted) window.wtgToolStep?.('tool_start', 'textbook');
    card.replaceChildren();
    picker.hidden = false;
    picker.querySelector('[data-field=publisher]')?.focus();
  }), back);
}

export function lessonDraft(target, {picker, card, status, editor, openPicker, transferReason, getSource, setCustom,
    clearPicker, clearFamilyEditor, snapshot, load, legacyEdited, sourceRevision, editRevision, allowInitialSave = true, draftEntry,
    onSummary = () => {}, hasContent = () => !!editor.value}) {
  const key = draftKey(target);
  let owner = checkedLessonScope()?.value, selection = null, baseline = '';
  let ownerIdentity = readToolScope().identityKey;
  let initialized = false, paused = false, explicitlyCleared = false, edited = false, allowSave = allowInitialSave;
  function reset() {
    selection = null;
    baseline = '';
    edited = false;
    explicitlyCleared = false;
    card.replaceChildren();
  }
  function persist(cleared = false) {
    if (paused || !allowSave || owner === undefined || owner !== checkedLessonScope()?.value) return;
    if (cleared || (explicitlyCleared && !editor.value) || !hasContent()) {
      if (selection) {
        reset();
        clearPicker();
        picker.hidden = getSource() !== 'textbook';
      }
      explicitlyCleared ||= cleared === true;
      writeLessonState(key, explicitlyCleared ? lessonDraftRecord(target, {
        cleared:true, source:getSource(), entry:draftEntry, explicitEntry:!allowInitialSave,
      }) : null, owner);
      return;
    }
    const marker = card.querySelector('[data-edited]');
    if (marker) marker.hidden = !edited;
    explicitlyCleared = false;
    const source = getSource();
    writeLessonState(key, lessonDraftRecord(target, {selection, baseline, source, snapshot, entry:draftEntry,
      edited:edited || !baseline || editor.value !== baseline || (!!selection && source === 'custom')}), owner);
  }
  function save(cleared) {
    allowSave = true;
    edited = true;
    if (!cleared && hasContent()) explicitlyCleared = false;
    persist(cleared);
  }
  function accepted(value, {keepPicker = false} = {}) {
    allowSave = true;
    explicitlyCleared = false;
    selection = normalizeLessonSelection(value);
    baseline = editor.value;
    edited = false;
    if (selection) {
      if (!keepPicker) renderSummary();
    } else {
      clearPicker();
      picker.hidden = getSource() !== 'textbook';
    }
    persist();
  }
  function renderSummary() {
    showSummary(card, picker, selection, edited);
    const shown = selection, original = baseline;
    onSummary(shown, () => selection === shown && shown === currentSelection() &&
      editor.value === original && getSource() === 'textbook');
  }
  function hasEdits(saved) {
    return saved.edited ?? (!saved.selection || saved.source === 'custom' || legacyEdited(saved.content, saved.baseline));
  }
  function editedRecord() {
    const saved = readLessonState(key);
    return saved?.content && hasEdits(saved) ? saved : null;
  }
  async function restore(incomingDraft, {allowWorksheetReturn = false} = {}) {
    const saved = incomingDraft || readLessonState(key);
    const navigation = performance.getEntriesByType('navigation')[0]?.type;
    const reopening = navigation === 'reload' || (target === 'worksheet' && navigation === 'back_forward');
    if (!saved || (!incomingDraft && !reopening && !allowWorksheetReturn)) return false;
    if (!incomingDraft && !allowWorksheetReturn && draftEntry && saved.entry && saved.entry !== draftEntry) return false;
    const scope = owner;
    const token = captureToolScope();
    const authorized = () => checkToolScope(token).status === 'valid' && scope === checkedLessonScope()?.value;
    if (scope === undefined || !authorized()) return false;
    paused = true;
    try {
      let result;
      const textbookDraft = target === 'worksheet' && (saved.source === 'textbook' ||
        saved.source === 'lesson' || (saved.cleared && !saved.source));
      if (saved.selection || textbookDraft) {
        const mounting = openPicker(), request = sourceRevision(), edits = editRevision();
        const api = await mounting;
        const current = () => request === sourceRevision() && edits === editRevision() && authorized();
        if (!current()) return false;
        if (saved.selection) {
          result = await api?.restoreSelection(saved.selection, {scope});
          if (!current()) return false;
        }
      }
      if (saved.cleared) {
        load(null);
        clearPicker();
        if (saved.source === 'custom' && getSource() !== 'custom') setCustom();
        explicitlyCleared = true;
        status.textContent = '已清空本分頁的編輯草稿。';
        return true;
      }
      if (!load(saved.content, result?.ok ? saved.baseline : null)) throw Error('invalid draft');
      edited = hasEdits(saved);
      baseline = saved.baseline;
      if (result?.ok) {
        selection = saved.selection;
        renderSummary();
      }
      if (saved.source === 'custom' && getSource() !== 'custom' && (!saved.selection || result?.ok)) setCustom();
      status.textContent = saved.selection && !result?.ok ?
        '已保留本次編輯文字，教材無法核對，請重新選課。' : '已還原本分頁的編輯草稿。';
      return true;
    } catch {
      if (!authorized()) return false;
      reset();
      await openPicker();
      if (authorized()) status.textContent = '編輯草稿無法還原，請重新選課。';
      return false;
    } finally { paused = false; }
  }
  window.addEventListener('pagehide', () => {
    // A foreign transfer deliberately leaves the current scope's draft unopened.
    if (initialized && (transferReason !== 'scope_mismatch' || editor.value)) persist();
  });
  onLessonScopeCheck(() => {
    const identity = readToolScope();
    if (identity.status === 'transient' && identity.identityKey && identity.identityKey === ownerIdentity) return;
    const next = checkedLessonScope()?.value;
    if (identity.status === 'invalid' || identity.identityKey !== ownerIdentity || next !== owner) {
      reset();
      clearFamilyEditor({keepDrafts: owner === undefined});
      owner = next;
      ownerIdentity = identity.identityKey;
      allowSave = false;
    }
  });
  const currentSelection = () => !paused && owner !== undefined && owner === checkedLessonScope()?.value ? selection : null;
  return {save, editedRecord, restore, accepted, reset, editRevision, currentSelection,
    finishInitialization() { initialized = true; }};
}

const outcome = value => window.wtgToolStep?.('lesson_apply', value);

export function reportInterruptedLesson(transfer, status) {
  if (transfer.reason === 'empty') return;
  outcome('failed');
  if (transfer.reason === 'unavailable') {
    status.textContent = '教材暫時無法載入，請重新整理後再試。';
  } else if (transfer.ok && transfer.current()) {
    status.textContent = '尚未帶入教材。請重新整理再試，或回到教材管理重新選課。';
  } else {
    status.textContent = (reasons[transfer.reason] || '使用身分或教材已變更') + '，請回到教材管理重新選課。';
  }
}

export async function receiveLesson(transfer, {card, openPicker, status, editor, apply, sourceRevision, draft,
    restoreDraft = true, allowWorksheetReturn = false, openLegacyPicker = false, editorEdited = () => false}) {
  if (!transfer.ok) {
    if (transfer.reason === 'empty') {
      if (restoreDraft) await draft.restore(undefined, {allowWorksheetReturn});
    }
    else if (transfer.reason === 'unavailable') reportInterruptedLesson(transfer, status);
    else {
      outcome('failed');
      const restored = transfer.reason !== 'scope_mismatch' && restoreDraft && await draft.restore();
      if (!restored) await openPicker();
      const draftStatus = restored ? status.textContent : '';
      status.textContent = reasons[transfer.reason] + '，請回到教材管理重新選課。' + draftStatus;
    }
    return;
  }
  const interrupted = () => reportInterruptedLesson(transfer, status);
  if (!transfer.current()) return interrupted();
  const saved = restoreDraft && draft.editedRecord();
  if (saved && !await draft.restore(saved)) return interrupted();
  let api, result, request = sourceRevision();
  const current = () => transfer.current() && request === sourceRevision();
  async function mountPicker() {
    const mounting = openPicker();
    request = sourceRevision();
    api = await mounting;
  }
  const needsPicker = transfer.selection || (openLegacyPicker && transfer.version === 1);
  if (needsPicker && !saved) {
    await mountPicker();
    if (!current()) return interrupted();
  }
  if (transfer.selection && !saved) {
    result = api ? await api.restoreSelection(transfer.selection, {scope:transfer.scope})
      : {reason:'catalog_unavailable'};
    if (!current()) return interrupted();
    if (['superseded', 'scope_mismatch'].includes(result.reason)) {
      status.textContent = reasons[result.reason] + '，請重新選課。';
      return outcome('failed');
    }
  }
  async function accept(confirming = false) {
    if (!current()) return interrupted();
    card.replaceChildren();
    if (confirming && needsPicker) {
      // Opening the textbook source can synchronously invalidate the worksheet.
      const mounting = saved && mountPicker();
      const edits = draft.editRevision();
      function stillConfirmed() {
        if (!current()) interrupted();
        else if (edits !== draft.editRevision()) {
          status.textContent = '已保留最新編輯，套用新教材已取消。';
          outcome('cancelled');
        }
        else return true;
        return false;
      }
      if (mounting) await mounting;
      if (!stillConfirmed()) return;
      if (transfer.selection) {
        try {
          result = await api?.restoreSelection(transfer.selection, {scope:transfer.scope, refresh:true});
        } catch { result = {reason:'catalog_unavailable'}; }
        if (!stillConfirmed()) return;
        if (!result?.restored) {
          const reason = reasons[result?.reason] || '教材無法核對';
          status.textContent = reason + '，已保留目前草稿，請重新選課。';
          return outcome('failed');
        }
      }
    }
    if (!await apply(transfer, current) || !current()) return interrupted();
    const fallback = transfer.message || (result?.reason && reasons[result.reason] + '，只帶入文字，請重新選課。');
    draft.accepted(fallback ? null : transfer.selection);
    if (!transfer.complete()) return interrupted();
    outcome('applied');
    if (fallback) status.textContent = fallback;
    if (checkedLessonScope()?.mode === 'signed-in-local') status.textContent += ' ' + localPracticeNote;
  }

  if (!current()) return interrupted();
  if (saved || editorEdited() || (editor.value.trim() && editor.value !== transfer.text)) {
    const previousSummary = [...card.childNodes];
    const notice = document.createElement('p');
    const reason = transfer.version === 1 ? '舊版教材只提供文字。' : result?.reason ? reasons[result.reason] + '。' : '';
    notice.textContent = reason + '目前有其他草稿，請選擇要使用的內容。';
    card.replaceChildren(notice, button('套用新教材', () => accept(true).catch(() => interrupted())), button('保留目前草稿', () => {
      try {
        if (!current() || !transfer.complete()) return interrupted();
      } catch { return interrupted(); }
      outcome('cancelled');
      card.replaceChildren(...previousSummary);
      status.textContent = '已保留目前草稿。';
    }));
  } else await accept();
}
