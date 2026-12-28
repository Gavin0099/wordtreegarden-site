import {
  savedBooks, previewSave, commitSave, savedLessons,
  updateSavedWord, deleteSavedWord, deleteSavedList, PHOTO_BOOK_NAME, LIST_PUBLISHER
} from '/lesson-words.js';
import {captureToolScope, checkToolScope} from '/lesson-transfer.js';

const publishers = ['康軒', '南一', '翰林'];
const grades = ['一', '二', '三', '四', '五', '六'];

function element(tag, text) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  return node;
}

function button(text, attribute) {
  const node = element('button', text);
  node.type = 'button';
  node.setAttribute(attribute, '');
  return node;
}

function option(value, text) {
  const node = element('option', text);
  node.value = value;
  return node;
}

function field(form, text, input) {
  const label = element('label');
  label.append(element('span', text), input);
  form.append(label);
  return label;
}

function reading(value) {
  return Array.isArray(value) ? value.join(' ') : String(value ?? '');
}

function copyEntries(entries) {
  return entries.map(entry => ({
    word: entry.word,
    pronunciation: Array.isArray(entry.pronunciation)
      ? [...entry.pronunciation] : entry.pronunciation,
    blanks: Array.isArray(entry.blanks) ? [...entry.blanks] : entry.blanks
  }));
}

function sameToken(a, b) {
  return Boolean(a && b && a.identityKey === b.identityKey &&
    a.bindingKey === b.bindingKey && a.epoch === b.epoch);
}

function installStyle() {
  if (document.querySelector('link[data-lesson-words-style]') ||
      document.querySelector('link[rel~="stylesheet"][href="/lesson-words.css"]')) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = '/lesson-words.css';
  link.dataset.lessonWordsStyle = '';
  document.head.append(link);
}

export function mountLessonWords({
  saveHost, libraryHost, getEntries, getPickerSelection,
  libraryVisible, useWords, mergeWords, fromPhoto
}) {
  installStyle();

  const save = element('section');
  save.id = 'lesson-words-save';
  save.hidden = true;
  save.setAttribute('aria-label', '儲存詞語');
  const open = button('儲存這些詞語', 'data-lw-open');
  open.id = 'lesson-words-open';
  const form = element('form');
  form.dataset.lwForm = '';
  form.hidden = true;
  form.noValidate = true;
  const note = element('p', '只存在這台瀏覽器，不會上傳；不保存照片。清除網站資料會一併刪除。');

  const kind = element('select');
  kind.name = 'kind';
  kind.append(option('list', '自訂詞單（自己取名）'), option('lesson', '某一課的詞語'));
  field(form, '存成', kind);
  const listName = element('input');
  listName.name = 'listName';
  listName.required = true;
  listName.maxLength = 40;
  const listNameLabel = field(form, '詞單名稱', listName);

  const publisher = element('select');
  publisher.name = 'publisher';
  publisher.append(option('', '請選擇出版社'));
  for (const name of publishers) publisher.append(option(name, name));
  publisher.append(option('other', '其他'));
  const publisherLabel = field(form, '出版社', publisher);

  const publisherOther = element('input');
  publisherOther.name = 'publisherOther';
  publisherOther.type = 'text';
  publisherOther.required = true;
  const otherLabel = field(form, '其他出版社', publisherOther);
  otherLabel.hidden = true;

  const year = element('input');
  year.name = 'year';
  year.type = 'number';
  year.min = '1';
  year.step = '1';
  year.required = true;
  field(form, '學年度', year);

  const grade = element('select');
  grade.name = 'grade';
  grade.required = true;
  grade.append(option('', '請選擇年級'));
  grades.forEach((name, index) => grade.append(option(String(index + 1), `${name}年級`)));
  field(form, '年級', grade);

  const semester = element('select');
  semester.name = 'semester';
  semester.required = true;
  semester.append(option('', '請選擇學期'), option('1', '上學期'), option('2', '下學期'));
  field(form, '學期', semester);

  const edition = element('input');
  edition.name = 'edition';
  edition.type = 'text';
  const editionLabel = field(form, '版本（可留空）', edition);

  const lesson = element('input');
  lesson.name = 'lesson';
  lesson.type = 'number';
  lesson.min = '1';
  lesson.max = '60';
  lesson.step = '1';
  lesson.required = true;
  const lessonField = field(form, '課次', lesson);

  const bookId = element('select');
  bookId.name = 'bookId';
  bookId.append(option('', PHOTO_BOOK_NAME));
  const bookLabel = field(form, '儲存到', bookId);
  bookLabel.hidden = true;

  const saveActions = element('div');
  saveActions.className = 'lw-actions';
  const preview = button('核對詞語', 'data-lw-preview');
  const commit = button('確認儲存', 'data-lw-commit');
  commit.hidden = true;
  const cancel = button('取消', 'data-lw-cancel');
  saveActions.append(preview, commit, cancel);
  const rows = element('ul');
  rows.dataset.lwRows = '';
  rows.tabIndex = 0;
  const status = element('p');
  status.dataset.lwStatus = '';
  status.setAttribute('role', 'status');
  form.append(note, saveActions, rows, status);
  save.append(open, form);
  saveHost.append(save);

  const library = element('details');
  library.id = 'lesson-words-library';
  library.hidden = true;
  const summary = element('summary', '我的詞庫（0 份）');
  const lessonSelect = element('select');
  lessonSelect.dataset.lwLesson = '';
  const lessonLabel = element('label');
  lessonLabel.append(element('span', '選擇已儲存的詞單或課次'), lessonSelect);
  const wordsList = element('ul');
  wordsList.className = 'lw-words';
  wordsList.tabIndex = 0;
  const libraryActions = element('div');
  libraryActions.className = 'lw-actions';
  const use = button('只用這些詞語', 'data-lw-use');
  const merge = button('加到目前內容', 'data-lw-merge');
  const all = button('全選', 'data-lw-all');
  const none = button('全不選', 'data-lw-none');
  const deleteList = button('刪除整份詞單', 'data-lw-delete-list');
  libraryActions.append(all, none, use, merge, deleteList);
  const libraryStatus = element('p');
  libraryStatus.dataset.lwLibraryStatus = '';
  libraryStatus.setAttribute('role', 'status');
  library.append(summary, lessonLabel, wordsList, libraryActions, libraryStatus);
  libraryHost.append(library);

  let scope = null;
  const replacements = new WeakMap();
  let entriesKey = null;
  let currentEntries = [];
  let lessons = [];
  let selectedKey = '';
  let selectionSignature = null;
  let librarySignature = null;
  let checkedWords = new Set();
  let editingId = null;
  let busy = false;
  let generation = 0;

  function valid(token) {
    return Boolean(token && sameToken(scope, token) &&
      checkToolScope(token).status === 'valid');
  }

  function clearPreview() {
    rows.replaceChildren();
    commit.hidden = true;
  }

  function resetForm() {
    form.reset();
    form.hidden = true;
    otherLabel.hidden = true;
    bookLabel.hidden = true;
    bookId.replaceChildren(option('', PHOTO_BOOK_NAME));
    clearPreview();
    status.textContent = '';
  }

  function clearLibrary() {
    lessons = [];
    selectedKey = '';
    selectionSignature = null;
    librarySignature = null;
    checkedWords.clear();
    editingId = null;
    lessonSelect.replaceChildren();
    wordsList.replaceChildren();
    libraryStatus.textContent = '';
    summary.textContent = '我的詞庫（0 份）';
    library.open = false;
    library.hidden = true;
    lessonLabel.hidden = true;
    libraryActions.hidden = true;
  }

  function clear() {
    generation++;
    resetForm();
    clearLibrary();
    currentEntries = [];
    entriesKey = null;
    save.hidden = true;
  }

  function meta() {
    if (kind.value === 'list') {
      const name = listName.value.trim();
      if (!name || name.length > 40) throw new Error('詞單名稱請輸入 1 到 40 個字。');
      if (!year.value || !grade.value || !semester.value) throw new Error('請填寫學年度、年級和學期。');
      return {name, publisher: LIST_PUBLISHER, year: Number(year.value), grade: Number(grade.value), semester: Number(semester.value), edition: '', lesson: 1};
    }
    const name = publisher.value === 'other'
      ? publisherOther.value.trim() : publisher.value;
    if (name === LIST_PUBLISHER) throw new Error('「自訂詞單」不能作為其他出版社。');
    const numbers = [year.value, grade.value, semester.value, lesson.value];
    if (!name || numbers.some(value => value === '')) {
      throw new Error('請填寫出版社、學年度、年級、學期與課次。');
    }
    const [y, g, s, l] = numbers.map(Number);
    if (!Number.isInteger(y) || y < 1 || !Number.isInteger(g) || g < 1 || g > 6 ||
        ![1, 2].includes(s) || !Number.isInteger(l) || l < 1 || l > 60) {
      throw new Error('請輸入有效的學年度、年級、學期與 1 至 60 的課次。');
    }
    return {
      publisher: name, year: y, grade: g, semester: s,
      edition: edition.value.trim(), lesson: l
    };
  }

  function updateBooks() {
    const previous = bookId.value;
    bookId.replaceChildren(option('', PHOTO_BOOK_NAME));
    bookLabel.hidden = true;
    if (kind.value === 'list' || !scope || !valid(scope)) return;
    try {
      const value = meta();
      const books = savedBooks(scope.identityKey, value)
        .filter(book => book.name !== PHOTO_BOOK_NAME);
      for (const book of books) bookId.append(option(book.id, book.name));
      bookLabel.hidden = books.length === 0;
      if (books.some(book => book.id === previous)) bookId.value = previous;
    } catch {
      // Validation and storage errors are reported when the user checks the words.
    }
  }

  function fillFromPicker() {
    const picked = getPickerSelection();
    if (kind.value === 'list') {
      const now = new Date();
      year.value = picked?.academicYear ?? (now.getFullYear() - 1911 - (now.getMonth() < 7 ? 1 : 0));
      grade.value = picked?.grade ?? '';
      semester.value = picked?.semester ?? '';
      return;
    }
    if (!picked || !Array.isArray(picked.lessons) || picked.lessons.length !== 1) return;
    const name = String(picked.publisher ?? '');
    publisher.value = publishers.includes(name) ? name : name ? 'other' : '';
    publisherOther.value = publisher.value === 'other' ? name : '';
    otherLabel.hidden = publisher.value !== 'other';
    year.value = picked.academicYear ?? '';
    grade.value = picked.grade ?? '';
    semester.value = picked.semester ?? '';
    lesson.value = picked.lessons[0]?.number ?? '';
    updateBooks();
  }

  function renderPreview(result) {
    rows.replaceChildren();
    const labels = {new: '新增', same: '已有', conflict: '注音不同', invalid: '不適用'};
    for (const row of result) {
      const li = element('li');
      li.dataset.lwRow = '';
      li.dataset.state = row.state;
      li.append(element('span', `${row.word || '（無詞語）'}　${reading(row.pronunciation) || '（無注音）'}　${labels[row.state]}`));
      if (row.state === 'invalid' && row.error) {
        li.append(element('span', `：${row.error}`));
      }
      if (row.state === 'conflict') {
        li.append(element('p', `現有注音：${reading(row.existing?.pronunciation) || '（無）'}；這次注音：${reading(row.pronunciation) || '（無）'}`));
        const label = element('label');
        label.className = 'lw-check';
        const checkbox = element('input');
        checkbox.type = 'checkbox';
        checkbox.dataset.lwReplace = '';
        replacements.set(checkbox, {word: row.word, from: row.existing?.pronunciation ?? [], to: row.pronunciation});
        label.append(checkbox, element('span', '改用這次的注音'));
        li.append(label);
      }
      rows.append(li);
    }
    const invalid = result.filter(row => row.state === 'invalid').length;
    commit.hidden = invalid > 0;
    if (invalid) status.textContent = `有 ${invalid} 個詞語不適用，尚未儲存。請先在上方修正詞語或注音，再核對一次。`;
  }

  function currentLesson() {
    return lessons.find(item => item.key === selectedKey) ?? null;
  }

  function setSelectedLesson(key) {
    selectedKey = key;
    lessonSelect.value = key;
    editingId = null;
    deleteList.hidden = currentLesson()?.book.publisher !== LIST_PUBLISHER;
    checkedWords = new Set((currentLesson()?.words ?? []).map(word => word.id));
    renderWords();
  }

  function selectedWords() {
    return (currentLesson()?.words ?? [])
      .filter(word => checkedWords.has(word.id))
      .map(({word, pronunciation, blanks}) => ({
        word,
        pronunciation: Array.isArray(pronunciation) ? [...pronunciation] : pronunciation,
        blanks: Array.isArray(blanks) ? [...blanks] : blanks
      }));
  }

  function renderWords() {
    wordsList.replaceChildren();
    const current = currentLesson();
    if (!current) return;
    for (const item of current.words) {
      const li = element('li');
      li.dataset.lwWord = '';
      const label = element('label');
      label.className = 'lw-check';
      const checkbox = element('input');
      checkbox.type = 'checkbox';
      checkbox.checked = checkedWords.has(item.id);
      checkbox.addEventListener('change', () => {
        if (checkbox.checked) checkedWords.add(item.id);
        else checkedWords.delete(item.id);
      });
      label.append(checkbox, element('span', `${item.word}　${reading(item.pronunciation)}`));
      const actions = element('div');
      actions.className = 'lw-actions';
      const edit = button('編輯', 'data-lw-edit');
      const remove = button('刪除', 'data-lw-delete');
      edit.disabled = busy;
      remove.disabled = busy;
      actions.append(edit, remove);
      li.append(label, actions);

      edit.addEventListener('click', () => {
        if (busy) return;
        editingId = item.id;
        renderWords();
      });
      remove.addEventListener('click', async () => {
        if (busy || !window.confirm(`確定刪除「${item.word}」？`)) return;
        const token = scope;
        if (!valid(token)) {
          refresh();
          return;
        }
        const operation = generation;
        setBusy(true);
        let result;
        try {
          result = await deleteSavedWord(token.identityKey, item.id, {
            stillValid: () => generation === operation && valid(token)
          });
        } catch {
          result = {ok: false, message: '刪除失敗，請重新檢查詞庫。'};
        }
        setBusy(false);
        if (generation !== operation || !valid(token)) {
          refresh();
          return;
        }
        if (result.ok) {
          libraryStatus.textContent = '已刪除這個詞語。';
          reloadLibrary(true);
        } else {
          libraryStatus.textContent = result.message || '刪除失敗，本次沒有刪除。';
        }
      });

      if (editingId === item.id) li.append(editForm(item));
      wordsList.append(li);
    }
  }

  function editForm(item) {
    const editor = element('form');
    editor.dataset.lwEditForm = '';
    editor.noValidate = true;
    const word = element('input');
    word.name = 'word';
    word.type = 'text';
    word.required = true;
    word.value = item.word;
    field(editor, '詞語', word);
    const pronunciation = element('input');
    pronunciation.name = 'pronunciation';
    pronunciation.type = 'text';
    pronunciation.required = true;
    pronunciation.value = reading(item.pronunciation);
    field(editor, '注音（以空白分隔）', pronunciation);
    const blanksField = element('fieldset');
    blanksField.append(element('legend', '選擇要挖空的字'));
    const blankOptions = element('div');
    blanksField.append(blankOptions);
    editor.append(blanksField);

    function renderBlanks(preserve) {
      const old = preserve
        ? new Set([...blankOptions.querySelectorAll('input:checked')].map(input => Number(input.value)))
        : new Set(Array.isArray(item.blanks) ? item.blanks : []);
      blankOptions.replaceChildren();
      [...word.value].forEach((character, index) => {
        const label = element('label');
        label.className = 'lw-check';
        const input = element('input');
        input.type = 'checkbox';
        input.name = 'blank';
        input.value = String(index + 1); // Blanks count from 1.
        input.checked = old.has(index + 1);
        label.append(input, element('span', character));
        blankOptions.append(label);
      });
    }
    renderBlanks(false);
    word.addEventListener('input', () => renderBlanks(true));

    const actions = element('div');
    actions.className = 'lw-actions';
    const saveEdit = button('儲存修改', 'data-lw-edit-save');
    saveEdit.type = 'submit';
    const cancelEdit = button('取消', 'data-lw-edit-cancel');
    saveEdit.disabled = busy;
    cancelEdit.disabled = busy;
    actions.append(saveEdit, cancelEdit);
    editor.append(actions);
    cancelEdit.addEventListener('click', () => {
      editingId = null;
      renderWords();
    });
    editor.addEventListener('submit', async event => {
      event.preventDefault();
      if (busy) return;
      const token = scope;
      if (!valid(token)) {
        refresh();
        return;
      }
      const fields = {
        word: word.value.trim(),
        pronunciation: pronunciation.value.trim().split(/\s+/).filter(Boolean),
        blanks: [...blankOptions.querySelectorAll('input:checked')].map(input => Number(input.value))
      };
      const operation = generation;
      setBusy(true);
      let result;
      try {
        result = await updateSavedWord(token.identityKey, item.id, fields, {
          stillValid: () => generation === operation && valid(token)
        });
      } catch {
        result = {ok: false, message: '修改失敗，請重新檢查詞庫。'};
      }
      setBusy(false);
      if (generation !== operation || !valid(token)) {
        refresh();
        return;
      }
      if (result.ok) {
        editingId = null;
        libraryStatus.textContent = '已儲存修改。';
        reloadLibrary(true);
      } else {
        libraryStatus.textContent = result.message || '修改失敗，本次沒有儲存。';
      }
    });
    return editor;
  }

  function setBusy(value) {
    busy = value;
    preview.disabled = value;
    commit.disabled = value;
    cancel.disabled = value;
    open.disabled = value;
    for (const control of form.querySelectorAll('input, select')) control.disabled = value;
    lessonSelect.disabled = value;
    use.disabled = value;
    merge.disabled = value;
    all.disabled = none.disabled = deleteList.disabled = value;
    for (const control of wordsList.querySelectorAll('button, input')) control.disabled = value;
  }

  function pickerMatch(item, picked) {
    return item.book.publisher !== LIST_PUBLISHER && item.book.publisher === picked.publisher &&
      Number(item.book.year) === Number(picked.academicYear) &&
      Number(item.book.grade) === Number(picked.grade) &&
      Number(item.book.semester) === Number(picked.semester) &&
      picked.lessons.some(value => Number(value.number) === Number(item.lesson));
  }

  function reloadLibrary(force = false) {
    if (!scope || !valid(scope)) return;
    let next;
    try {
      next = savedLessons(scope.identityKey);
    } catch {
      lessons = [];
      selectedKey = '';
      checkedWords.clear();
      editingId = null;
      librarySignature = null;
      lessonSelect.replaceChildren();
      wordsList.replaceChildren();
      summary.textContent = '我的拍照詞庫';
      lessonLabel.hidden = true;
      libraryActions.hidden = true;
      libraryStatus.textContent = '無法讀取這台瀏覽器的詞庫，請保留瀏覽器資料以便復原。';
      library.hidden = !libraryVisible();
      return;
    }

    const signature = JSON.stringify(next);
    const changed = signature !== librarySignature;
    const oldChecked = checkedWords;
    const oldKey = selectedKey;
    lessons = next;
    librarySignature = signature;
    summary.textContent = `我的詞庫（${lessons.length} 份）`;
    library.hidden = !libraryVisible() || lessons.length === 0;
    lessonLabel.hidden = lessons.length === 0;
    libraryActions.hidden = lessons.length === 0;

    if (!lessons.length) {
      selectedKey = '';
      editingId = null;
      checkedWords.clear();
      lessonSelect.replaceChildren();
      wordsList.replaceChildren();
      library.open = false;
      return;
    }

    const picked = getPickerSelection();
    const pickerKey = JSON.stringify(picked ? [
      picked.publisher, picked.academicYear, picked.grade, picked.semester,
      (picked.lessons ?? []).map(item => item.number)
    ] : null);
    const pickerChanged = pickerKey !== selectionSignature;
    selectionSignature = pickerKey;
    const match = picked && Array.isArray(picked.lessons)
      ? lessons.find(item => pickerMatch(item, picked)) : null;

    if (changed || force) {
      lessonSelect.replaceChildren();
      for (const item of lessons) lessonSelect.append(option(item.key, item.label));
    }
    if (pickerChanged && match) {
      setSelectedLesson(match.key);
      library.open = true;
    } else if (!lessons.some(item => item.key === oldKey)) {
      setSelectedLesson(lessons[0].key);
    } else if (changed || force) {
      selectedKey = oldKey;
      lessonSelect.value = oldKey;
      const current = currentLesson();
      checkedWords = new Set(current.words
        .filter(item => oldChecked.has(item.id))
        .map(item => item.id));
      if (editingId && !current.words.some(item => item.id === editingId)) editingId = null;
      renderWords();
    }
    if (libraryStatus.textContent.startsWith('無法讀取這台瀏覽器的詞庫')) {
      libraryStatus.textContent = '';
    }
  }

  function refresh() {
    // A sign-in being renewed is not a change of person: keep the form, writes stay blocked.
    if (scope && checkToolScope(scope).status === 'transient') return;
    const token = captureToolScope();
    if (!token) {
      if (scope || !save.hidden || !library.hidden) clear();
      scope = null;
      return;
    }
    if (!sameToken(scope, token)) {
      clear();
      scope = token;
    }

    const entries = getEntries();
    const usable = Array.isArray(entries) && entries.length > 0;
    const key = usable ? JSON.stringify(entries) : null;
    if (key !== entriesKey) {
      entriesKey = key;
      currentEntries = usable ? copyEntries(entries) : [];
      clearPreview();
      status.textContent = '';
    }
    save.hidden = !usable;
    if (!usable) form.hidden = true;
    reloadLibrary();
  }

  open.addEventListener('click', () => {
    if (!scope || !valid(scope)) {
      refresh();
      return;
    }
    if (form.hidden) {
      form.hidden = false;
      kind.value = !fromPhoto || fromPhoto() ? 'lesson' : 'list';
      listName.value = '';
      updateKind();
      fillFromPicker();
    }
  });

  function updateKind() {
    const isList = kind.value === 'list';
    listNameLabel.hidden = !isList;
    publisherLabel.hidden = editionLabel.hidden = lessonField.hidden = isList;
    otherLabel.hidden = isList || publisher.value !== 'other';
    if (isList) bookLabel.hidden = true;
  }

  form.addEventListener('submit', event => event.preventDefault());
  form.addEventListener('input', event => {
    if (event.target.matches('[data-lw-replace]')) return;
    clearPreview();
    status.textContent = '';
    updateKind();
    if (event.target === kind) fillFromPicker();
    if (event.target !== bookId) updateBooks();
  });
  form.addEventListener('change', event => {
    if (event.target.matches('[data-lw-replace]')) return;
    clearPreview();
    status.textContent = '';
    updateKind();
    if (event.target === kind) fillFromPicker();
    if (event.target !== bookId) updateBooks();
  });

  preview.addEventListener('click', () => {
    const token = scope;
    if (!valid(token)) {
      refresh();
      return;
    }
    clearPreview();
    status.textContent = '';
    try {
      const result = previewSave(token.identityKey, {
        meta: meta(), bookId: kind.value === 'list' ? '' : bookId.value, entries: currentEntries
      });
      if (!valid(token)) {
        refresh();
        return;
      }
      renderPreview(result);
      if (kind.value === 'list' && savedBooks(token.identityKey, meta()).some(book => book.name === listName.value.trim())) status.textContent = '已有同名詞單，新的詞語會加進去。';
    } catch (error) {
      status.textContent = `無法核對，尚未儲存：${error.message || '請檢查詞庫與欄位。'}`;
    }
  });

  commit.addEventListener('click', async () => {
    if (busy || commit.hidden) return;
    const token = scope;
    if (!valid(token)) {
      refresh();
      return;
    }
    let value;
    try {
      value = meta();
    } catch (error) {
      status.textContent = `沒有儲存：${error.message}`;
      return;
    }
    const entries = copyEntries(currentEntries);
    const replace = [...rows.querySelectorAll('[data-lw-replace]:checked')]
      .map(input => replacements.get(input));
    const operation = generation;
    const entrySnapshot = entriesKey;
    const selectedBook = kind.value === 'list' ? '' : bookId.value;
    setBusy(true);
    let result;
    try {
      result = await commitSave(token.identityKey, {
        meta: value, bookId: selectedBook, entries, replace
      }, {
        stillValid: () => generation === operation && valid(token)
      });
    } catch {
      result = {ok: false, message: '無法完成儲存，請重新檢查詞庫。'};
    }
    setBusy(false);
    if (generation !== operation || !valid(token)) {
      refresh();
      return;
    }
    if (entriesKey !== entrySnapshot) {
      refresh();
      return;
    }
    if (!result.ok) {
      status.textContent = `沒有儲存：${result.message || '請重新檢查詞庫。'}`;
      return;
    }
    const gradeName = grades[value.grade - 1];
    status.textContent = value.name ? `已儲存在這台瀏覽器：「${value.name}」，新增 ${result.added} 個、原本就有 ${result.same} 個、取代注音 ${result.replaced} 個、保留原注音 ${result.kept} 個。不會同步到其他裝置。` : `已儲存在這台瀏覽器：${value.publisher} ${value.year} 學年度 ${gradeName}年級${value.semester === 1 ? '上' : '下'}學期第 ${value.lesson} 課，新增 ${result.added} 個、原本就有 ${result.same} 個、取代注音 ${result.replaced} 個、保留原注音 ${result.kept} 個。不會同步到其他裝置。`;
    clearPreview();
    updateBooks();
    reloadLibrary(true);
    // Show what was just saved, not the entry that was open before.
    const key = JSON.stringify([result.bookId, value.lesson]);
    if (lessons.some(item => item.key === key)) setSelectedLesson(key);
  });

  cancel.addEventListener('click', () => {
    if (!busy) resetForm();
  });

  lessonSelect.addEventListener('change', () => {
    setSelectedLesson(lessonSelect.value);
    libraryStatus.textContent = '';
  });

  function applyWords(callback) {
    if (!scope || !valid(scope)) {
      refresh();
      return;
    }
    const words = selectedWords();
    if (!words.length) {
      libraryStatus.textContent = '請至少勾選一個詞語。';
      return;
    }
    const token = scope;
    try {
      const result = callback(words);
      if (!valid(token)) {
        refresh();
        return;
      }
      libraryStatus.textContent = result?.message ?? '';
    } catch {
      if (valid(token)) libraryStatus.textContent = '無法使用詞語，請再試一次。';
      else refresh();
    }
  }

  all.addEventListener('click', () => { checkedWords = new Set((currentLesson()?.words ?? []).map(word => word.id)); renderWords(); });
  none.addEventListener('click', () => { checkedWords.clear(); renderWords(); });
  deleteList.addEventListener('click', async () => {
    const item = currentLesson(), token = scope;
    if (busy || !item || item.book.publisher !== LIST_PUBLISHER || !valid(token)) return;
    if (!window.confirm(`確定刪除「${item.book.name}」及其中 ${item.words.length} 個詞語？`)) return;
    const operation = generation;
    setBusy(true);
    const result = await deleteSavedList(token.identityKey, item.bookId, {stillValid: () => generation === operation && valid(token)});
    setBusy(false);
    if (generation !== operation || !valid(token)) { refresh(); return; }
    libraryStatus.textContent = result.ok ? '已刪除詞單。' : result.message;
    if (result.ok) reloadLibrary(true);
  });
  use.addEventListener('click', () => applyWords(useWords));
  merge.addEventListener('click', () => applyWords(mergeWords));

  for (const event of ['storage', 'edu-family-sync-changed', 'edu-family-scope-change', 'pageshow']) {
    window.addEventListener(event, refresh);
  }

  refresh();
  return {refresh, clear};
}
