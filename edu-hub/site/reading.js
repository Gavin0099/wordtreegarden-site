'use strict';
let title = bookshelfLesson.title;
let passages = bookshelfLesson.passages;
let questions = bookshelfLesson.questions;
const params = new URLSearchParams(location.search);
const slug = params.get('lesson') || location.pathname.match(/^\/reading\/([a-z0-9-]+)\/?$/)?.[1];
if (params.has('print') || params.has('lesson')) {
  document.querySelector('meta[name=robots]')?.setAttribute('content', 'noindex, nofollow, noarchive');
}
const lesson = readingLessons.find(item => item.slug === slug);
if (lesson) {
  title = lesson.title;
  passages = lesson.passages;
  questions = lesson.questions;
  document.querySelector('.hero h1').textContent = title;
  const genreLabel = lesson.genre === "科學" ? "科普" : lesson.genre;
  document.querySelector('.hero .eyebrow').textContent = `${{low:'低年級', middle:'中年級', high:'高年級'}[lesson.gradeBand || 'low']}閱讀 · ${genreLabel}`;
  document.querySelector('.hero div > p:not(.eyebrow)').textContent = lesson.intro;
  const art = ReadingArt.visual(lesson);
  art.classList.add('hero-art');
  document.querySelector('.hero-art').replaceWith(art);
  document.querySelector('.hero .primary').firstChild.textContent = '開始讀文章 ';
  document.querySelector('.story-heading h2').textContent = '讀文章';
  document.querySelector('.print-card h2').textContent = '想用紙筆讀文章？';
  document.querySelector('#story-passages').innerHTML = passages.map((p,i) => `<p id="passage-${i+1}">${p}</p>`).join('');
  document.querySelector('#print-student').href = `/reading/?lesson=${encodeURIComponent(slug)}&print=student`;
  document.querySelector('#print-parent').href = `/reading/?lesson=${encodeURIComponent(slug)}&print=parent`;
  document.querySelector('.print-toolbar a').href = `/reading/${encodeURIComponent(slug)}/`;
} else if (slug) {
  document.querySelector('.hero div > p:not(.eyebrow)').textContent = '找不到這篇文章，先為你顯示小書架的故事。也可以回閱讀圖書館挑選。';
}
if (!lesson) {
  const art = ReadingArt.visual(bookshelfLesson);
  art.classList.add('hero-art');
  document.querySelector('.hero-art').replaceWith(art);
}
const readingDiagram = document.querySelector('#reading-diagram');
const labels = ['A', 'B', 'C'];
const completed = new Set();
const selectedAnswers = new Map();
const app = document.querySelector('#reading-app');
const story = document.querySelector('#story');
const paragraphElements = Array.from(story.querySelectorAll('#story-passages p'));
const storyPage = document.querySelector('#story-page');
const storyControls = document.querySelector('#story-controls');
const storyBack = document.querySelector('#story-back');
const storyNext = document.querySelector('#story-next');
const startQuestions = document.querySelector('#story-questions');
const returnArea = document.querySelector('#story-return');
const returnQuestion = document.querySelector('#return-question');
const questionsEl = document.querySelector('#questions');
const progress = document.querySelector('#reading-progress');
const paragraphsPerPage = 2;
const pageCount = Math.ceil(paragraphElements.length / paragraphsPerPage);
let active = 0;
let pageIndex = 0;
// The oldest articles have no gradeBand; the whole site treats them as low.
const readingBand = (lesson || bookshelfLesson).gradeBand || 'low';
const readingEventProps = ['low', 'middle', 'high'].includes(readingBand) ? {band: readingBand} : {};
let startedThisPage = false;
let completionCounted = false;

function showStory(shouldFocus) {
  app.dataset.stage = 'reading';
  storyPage.textContent = `故事第 ${pageIndex+1} / ${pageCount} 頁`;
  for (const [i, paragraph] of paragraphElements.entries()) {
    paragraph.hidden = Math.floor(i / paragraphsPerPage) !== pageIndex;
    paragraph.classList.remove('highlight');
  }
  returnArea.hidden = true;
  storyControls.hidden = false;
  storyBack.hidden = pageIndex === 0;
  storyNext.hidden = pageIndex === pageCount - 1;
  startQuestions.hidden = !storyNext.hidden;
  if (shouldFocus) story.focus();
}

function updateProgress() {
  const finished = completed.size === questions.length;
  const end = finished ? ' · 四題都完成了！' : '';
  progress.textContent = `第 ${active+1} / ${questions.length} 題 · 已完成 ${completed.size} / ${questions.length}${end}`;
  // The diagram illustrates concepts that the quiz asks the reader to infer.
  if (readingDiagram) readingDiagram.hidden = !finished || readingDiagram.dataset.lesson !== lesson?.slug;
}

function renderQuestions() {
  questionsEl.innerHTML = questions.map((item, i) => `
    <section class="question" id="question-${i+1}" ${i === active ? '' : 'hidden'}>
      <div class="question-top"><h3 id="question-title-${i+1}">${item.q}</h3></div>
      <div class="choices" role="radiogroup" aria-labelledby="question-title-${i+1}">
        ${item.options.map((option, j) => `
          <label class="choice">
            <input type="radio" name="q${i}" value="${j}" ${selectedAnswers.get(i) === j ? 'checked' : ''}>
            <span>${labels[j]}．${option}</span>
          </label>`).join('')}
      </div>
      <button type="button" data-check="${i}">確認答案</button>
      <div class="feedback" role="status" aria-live="polite" hidden></div>
      <div class="question-nav">
        <button type="button" data-prev ${i === 0 ? 'disabled' : ''}>上一題</button>
        <button type="button" data-next ${i === questions.length - 1 ? 'disabled' : ''}>下一題</button>
      </div>
    </section>`).join('');
  updateProgress();
}

function showQuestion() {
  app.dataset.stage = 'questions';
  renderQuestions();
  const visible = questionsEl.querySelector(`#question-${active+1}`);
  const choice = visible.querySelector('input:checked') || visible.querySelector('input');
  choice.focus();
}

function checkAnswer() {
  const item = questions[active];
  const section = questionsEl.querySelector(`#question-${active+1}`);
  const box = section.querySelector('.feedback');
  box.hidden = false;
  if (!selectedAnswers.has(active)) {
    box.textContent = '先選一個答案。';
    return;
  }
  const choice = selectedAnswers.get(active);
  if (choice === item.correct) {
    completed.add(active);
    if (!completionCounted && completed.size === questions.length) {
      completionCounted = true;
      window.wtgTrack?.('reading_complete', readingEventProps);
    }
    box.innerHTML = `<strong>找到了！</strong> ${item.why[choice]}<br>故事線索：「${item.evidence}」`;
  } else {
    completed.delete(active);
    box.innerHTML = `<p><strong>再想一想。</strong> ${item.why[choice]}</p>
      <button type="button" data-reveal>看故事線索</button>`;
  }
  updateProgress();
  updateRecommendation();
}

function updateRecommendation() {
  let section = document.querySelector('#reading-recommendation');
  if (completed.size !== questions.length) { if (section) section.remove(); return; }
  const band = lesson?.gradeBand || 'low';
  const next = readingLessons.find(candidate => {
    if ((candidate.gradeBand || 'low') !== band || candidate.slug === (lesson?.slug || 'bookshelf')) return false;
    try { return !ReadingProgress.readSaved(candidate.slug); } catch (_) { return false; }
  });
  if (!section) { section = document.createElement('section'); section.id = 'reading-recommendation'; section.className = 'print-card'; (readingDiagram || questionsEl).after(section); }
  section.replaceChildren();
  const heading = document.createElement('h2'); heading.textContent = '閱讀完成！推薦下一篇'; section.append(heading);
  if (next) { const link = document.createElement('a'); link.className = 'primary'; link.href = `/reading/${encodeURIComponent(next.slug)}/`; link.textContent = `前往：${next.title} →`; section.append(link); }
  else { const link = document.createElement('a'); link.href = '/reading/library/'; link.textContent = '回閱讀圖書館挑選'; section.append(link); }
}

function showEvidence() {
  const item = questions[active];
  app.dataset.stage = 'evidence';
  for (const [i, paragraph] of paragraphElements.entries()) {
    const matched = item.passages.includes(i+1);
    paragraph.hidden = !matched;
    paragraph.classList.toggle('highlight', matched);
  }
  storyPage.textContent = `第 ${active+1} 題的原文線索`;
  storyControls.hidden = true;
  returnArea.hidden = false;
  document.querySelector('#story-clue').textContent = `「${item.evidence}」`;
  returnQuestion.href = `#question-${active+1}`;
  returnQuestion.textContent = `回第 ${active+1} 題再試一次`;
  story.focus();
}

storyBack.addEventListener('click', () => { pageIndex -= 1; showStory(true); });
storyNext.addEventListener('click', () => { pageIndex += 1; showStory(true); });
startQuestions.addEventListener('click', showQuestion);
document.querySelector('#reread').addEventListener('click', () => {
  pageIndex = 0;
  showStory(true);
});
returnQuestion.addEventListener('click', event => {
  event.preventDefault();
  showQuestion();
});
questionsEl.addEventListener('click', event => {
  const action = event.target.closest('button');
  if (!action) return;
  if (action.hasAttribute('data-check')) checkAnswer();
  if (action.hasAttribute('data-reveal')) showEvidence();
  if (action.hasAttribute('data-prev')) { active -= 1; showQuestion(); }
  if (action.hasAttribute('data-next')) { active += 1; showQuestion(); }
});
questionsEl.addEventListener('change', event => {
  const option = event.target.closest('input[type=radio]');
  if (!option) return;
  if (!startedThisPage) {
    startedThisPage = true;
    window.wtgTrack?.('reading_start', readingEventProps);
  }
  selectedAnswers.set(active, Number(option.value));
  option.closest('.question').querySelector('.feedback').hidden = true;
  completed.delete(active);
  updateProgress();
  updateRecommendation();
});
renderQuestions();
showStory(false);
// Reading progress is deliberately saved only on request, separately from the
// reusable week recipes. It contains no name or child profile.
if (!['student', 'parent'].includes(params.get('print')) && (!slug || lesson)) {
  const progressLesson = lesson || bookshelfLesson;
  const progressSlug = progressLesson.slug;
  const scopedIdentity = ReadingProgress.usesScopedIdentity(progressLesson);
  // A sync can temporarily close the store without changing whose answers are on screen.
  const readingBinding = () => scopedIdentity ? ReadingLocalProgress.binding() : null;
  let currentScope = readingBinding();
  let scopeChanges = 0;
  const updateScope = nextScope => {
    if (currentScope === nextScope) return false;
    currentScope = nextScope;
    scopeChanges++;
    completed.clear(); selectedAnswers.clear();
    active = 0; pageIndex = 0; renderQuestions(); showStory(false); updateRecommendation();
    return true;
  };
  const controls = document.createElement('section');
  controls.className = 'reading-local-progress';
  controls.id = 'reading-progress-controls';
  controls.innerHTML = `<button type="button" data-resume hidden>接續已保留進度</button><details><summary>家長：保留或清除閱讀進度</summary><p></p><div><button type="button" data-save>保留目前進度</button> <button type="button" data-clear>清除已保留進度</button></div></details><p role="status" aria-live="polite"></p>`;
  app.querySelector(".privacy").before(controls);
  const status = controls.querySelector('[role=status]');
  const privacy = app.querySelector(".privacy");
  const guidance = controls.querySelector("details > p");
  const read = () => {
    const raw = ReadingProgress.readSaved(progressSlug);
    if (raw === null) return null;
    return ReadingProgress.parse(progressLesson.slug, raw).value;
  };
  const refresh = () => {
    const {blocked, store} = scopedIdentity
      ? ReadingProgress.storageFor(progressSlug) : {store:window.EduFamilyLearning?.active()};
    updateScope(readingBinding());
    const family = Boolean(store);
    controls.querySelector('[data-save]').disabled = blocked;
    privacy.textContent = blocked
      ? "請確認選定的孩子與同步設定後，再保留閱讀進度。"
      : family
      ? "作答預設只留在這次閱讀。家長可以把進度保留到所選孩子的練習桌。"
      : "作答預設只留在這次閱讀；可選擇在這個瀏覽器保留進度，日後自行接續。";
    guidance.textContent = blocked
      ? "目前無法讀取或儲存閱讀進度。"
      : family
      ? "保留後會同步到選定孩子，可在其他裝置接續。"
      : "可選擇保留在這個瀏覽器，讓下次接續；共用瀏覽器的人也可能看到。清除瀏覽器資料可能移除進度。";
    try {
      const saved = read();
      controls.querySelector('[data-resume]').disabled = !saved;
      controls.querySelector('[data-resume]').hidden = !saved;
      controls.querySelector('[data-clear]').disabled = !saved;
      status.textContent = saved ? '已保留這篇的進度，可選擇接續或清除。'
        : ReadingProgress.hasOlderEntry(progressSlug) ? '題目已更新，之前的紀錄有保留。' : '尚未保留這篇的進度。';
    } catch (_) {
      controls.querySelector('[data-resume]').disabled = true;
      controls.querySelector('[data-resume]').hidden = true;
      // Clear remains available even when the saved value is invalid.
      controls.querySelector('[data-clear]').disabled = false;
      status.textContent = '無法讀取已保留的進度；仍可繼續閱讀，或清除這篇的資料。';
    }
  };
  controls.querySelector('[data-save]').onclick = async () => {
    const before = scopeChanges;
    try {
      if (updateScope(readingBinding())) return refresh();
      const {raw, prior} = ReadingProgress.entry(progressSlug);
      if (raw !== null && !confirm('要以目前進度取代這篇已保留的進度嗎？')) return;
      if (updateScope(readingBinding())) return refresh();
      const answers = questions.map((_, i) => selectedAnswers.has(i) ? selectedAnswers.get(i) : null);
      const synced = await ReadingProgress.saveStored(progressSlug, JSON.stringify({version:1, contentId:ReadingProgress.identity(progressLesson), stage:app.dataset.stage === 'reading' ? 'reading' : 'questions', page:pageIndex, active, answers, completed:[...completed]}), prior);
      refresh();
      if (before === scopeChanges) status.textContent = synced === false ? '等待同步；同步成功後才會移除舊進度。' : '已保留這篇的進度。';
    } catch (_) { if (before === scopeChanges) status.textContent = '無法保留進度；仍可繼續閱讀，請檢查瀏覽器儲存設定。'; }
  };
  controls.querySelector('[data-resume]').onclick = () => {
    try {
      if (updateScope(readingBinding())) return refresh();
      const saved = read(); if (!saved) return refresh();
      if (!confirm('接續已保留進度會取代目前這頁的作答，繼續嗎？')) return;
      selectedAnswers.clear(); completed.clear();
      saved.answers.forEach((answer, i) => { if (answer !== null) selectedAnswers.set(i, answer); });
      saved.completed.forEach(i => completed.add(i));
      if (completed.size === questions.length) completionCounted = true;
      updateRecommendation();
      pageIndex = saved.page; active = saved.active;
      if (saved.stage === 'questions') showQuestion(); else { renderQuestions(); showStory(true); }
      status.textContent = '已接續保留的進度。';
    } catch (_) { status.textContent = '無法接續進度；目前的閱讀內容未變更。'; }
  };
  controls.querySelector('[data-clear]').onclick = async () => {
    const before = scopeChanges;
    try {
      if (updateScope(readingBinding())) return refresh();
      const {prior} = ReadingProgress.entry(progressSlug);
      if (!confirm('確定清除這篇已保留的進度？目前頁面的作答仍在。')) return;
      if (updateScope(readingBinding())) return refresh();
      const synced = await ReadingProgress.saveStored(progressSlug, null, prior);
      refresh();
      if (before === scopeChanges) status.textContent = synced === false ? '等待同步；同步成功後才會清除舊進度。' : '已清除保留的進度。';
    } catch (_) { if (before === scopeChanges) status.textContent = '無法清除進度，資料可能已變更，請重新確認。'; }
  };
  refresh();
  if (scopedIdentity) ReadingLocalProgress.onChange(refresh);
  else window.addEventListener('storage', event => { if (event.key === ReadingProgress.prefix + ReadingProgress.storageKey(progressSlug) || event.key === null) refresh(); });
  window.addEventListener('edu-reading-changed', refresh);
}
const student=`<article class="sheet student-sheet"><div class="print-brand">字樹花園 · 字樹學習園地 · wordtreegarden.com</div><h1>${title}</h1><p class="sheet-meta">閱讀練習單　　姓名：____________　　日期：____________</p><div class="sheet-story">${passages.map(p=>`<p>${p}</p>`).join('')}</div><h2>讀一讀，圈出一個答案</h2>${questions.map((q,i)=>`<div class="sheet-question"><strong>${i+1}．${q.q}</strong><div class="sheet-options">${q.options.map((o,j)=>`<div class="sheet-option"><span class="option-mark">（${labels[j]}）</span><span>${o}</span></div>`).join('')}</div></div>`).join('')}<p class="provenance">原創文章與題目</p><div class="print-brand-footer"><img src="/assets/qr-print-r.svg" alt=""><span>字樹花園 wordtreegarden.com · 免費國小國語、英文與閱讀練習單</span></div></article>`;
const parent = `
  <article class="sheet parent-sheet">
    <div class="print-brand">字樹花園 · 字樹學習園地 · wordtreegarden.com</div>
    <h1>家長解答與線索</h1>
    <p class="sheet-meta">${title}</p>
    ${questions.map((q, i) => `
      <section class="answer">
        <h2>${i+1}．${q.q}</h2>
        <p><strong>答案：${labels[q.correct]}</strong>　${q.options[q.correct]}</p>
        <p>回看第 ${q.passages.join('、')} 段：「${q.evidence}」</p>
        <p>${q.why[q.correct]}</p>
      </section>`).join('')}
    <p class="provenance">閱讀理解 · 家長用　｜　原創教材</p>
    <div class="print-brand-footer"><img src="/assets/qr-print-r.svg" alt=""><span>字樹花園 wordtreegarden.com · 免費國小國語、英文與閱讀練習單</span></div>
  </article>`;
const mode=new URLSearchParams(location.search).get('print');document.querySelector('#print-content').innerHTML=mode==='parent'?parent:student;if(mode==='student'||mode==='parent'){document.querySelector('#reading-app').hidden=true;document.querySelector('#print-view').hidden=false}document.querySelector('#print-button').addEventListener('click',()=>{window.wtgTrack?.('print_request',{tool:'reading',method:'print_dialog'});window.print()});
