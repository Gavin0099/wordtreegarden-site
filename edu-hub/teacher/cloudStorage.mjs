export async function openPageStorage() {
  const bridge = window.EduFamilyLearning;
  if (!bridge?.active()) return null;
  let family;
  try {
    await bridge.ready;
    if (!bridge.openTeacher) throw Error('無法確認家庭身分。');
    family = await bridge.openTeacher();
  } catch (error) {
    window.teacherEntryFailed();
    throw error;
  }
  window.teacherEnableFamily(family);
  const panel = document.createElement('aside');
  panel.className = 'no-print';
  const status = document.createElement('p');
  const verify = document.createElement('button');
  const retry = document.createElement('button');
  const details = document.createElement('details');
  const summary = document.createElement('summary');
  const preview = document.createElement('pre');
  verify.type = 'button'; verify.textContent = '查看這次儲存結果';
  retry.type = 'button'; retry.textContent = '確認並重送待同步詞庫'; retry.hidden = true;
  summary.textContent = '查看待同步詞庫'; details.append(summary, preview);
  function showPending() {
    const value = family.pendingVocabulary();
    panel.hidden = !value;
    if (value) {
      preview.textContent = JSON.stringify(value, null, 2);
      status.textContent = '有尚未確認的詞庫修改。請先查看內容及家庭資料版本。';
    }
  }
  panel.append(status, details, verify, retry);
  document.querySelector('main')?.before(panel);
  showPending();
  verify.addEventListener('click', async () => {
    verify.disabled = true;
    try {
      const outcome = await family.verifyLastSave();
      status.textContent = outcome === 'confirmed' ? '家庭資料目前包含相同內容。請重新整理以載入最新內容。' :
        outcome === 'not-confirmed' ? '目前讀回的版本尚未前進。請核對待同步詞庫，再確認重送。' :
        '家庭資料已有其他變更。請保留本頁輸入，另行核對後再處理。';
      retry.hidden = outcome !== 'not-confirmed';
      if (outcome === 'confirmed') details.hidden = true;
    } catch (_) { status.textContent = '目前無法確認儲存結果，請保留本頁輸入並稍後再查。'; }
    finally { verify.disabled = false; }
  });
  retry.addEventListener('click', async () => {
    retry.disabled = true;
    try {
      await family.retryLastSave();
      status.textContent = '已同步待送詞庫。請重新整理以載入最新內容。';
      retry.hidden = true; details.hidden = true; verify.hidden = true;
    } catch (_) { status.textContent = '重送尚未確認，或家庭資料版本已變更。待同步詞庫仍保留。'; }
    finally { retry.disabled = false; }
  });
  const save = family.setItem;
  family.setItem = async (...args) => {
    try { return await save(...args); }
    catch (error) { showPending(); throw error; }
  };
  const notice = document.querySelector('body > p');
  if (notice) notice.textContent = '家庭模式：班級詞庫與考卷同步至此家庭，批改紀錄只顯示目前選擇的孩子。';
  return family;
}
export function cloudPageUrl(path) { return path; }
export function formatCloudSaveNotice() { return '已同步'; }
