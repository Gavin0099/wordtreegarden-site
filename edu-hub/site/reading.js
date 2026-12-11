'use strict';
let title = '小書架，站起來了';
let passages = Array.from(document.querySelectorAll('#story-passages p'), p => p.textContent);
let questions = [
  {
    q: "什麼東西從書架上滑到地上？",
    options: ["一張借書卡", "兩本圖畫書", "一塊學習角的牌子"],
    correct: 1,
    passages: [1],
    evidence: "兩本圖畫書滑到地上。",
    why: ["小禾準備借書，文中掉下來的是哪樣東西？", "故事開頭寫的是兩本圖畫書。", "找找開頭「啪、啪」後發生的事。"],
    concept: "找出明寫的訊息",
  },
  {
    q: "小安去找老師時，為什麼請小禾留在學習角入口？",
    options: ["想讓小禾先挑一本圖畫書", "想讓小禾記下借書的時間", "想讓別的同學先別靠近"],
    correct: 2,
    passages: [1, 2],
    evidence: "小安提醒他先退開。……小安請小禾留在學習角入口。",
    why: ["她先提醒小禾遠離書架。想想當時可以靠近借書嗎？", "故事裡，此時他們忙著處理歪斜的書架。", "書架還歪著，小禾在入口可以提醒別人先別靠近。"],
    concept: "根據線索推想",
  },
  {
    q: "書架歪了以後，大家先後做了哪些事？",
    options: ["退開等老師 → 老師修好 → 排回圖畫書", "老師修好 → 退開等老師 → 排回圖畫書", "退開等老師 → 排回圖畫書 → 老師修好"],
    correct: 0,
    passages: [1, 3, 4],
    evidence: "小安提醒他先退開。……老師請大家站遠一點，修好短腳……兩人才把圖畫書排回書架。",
    why: ["先退開並找老師，等老師修好確認安全，再把書排回去。", "在老師來之前，小安先提醒小禾做什麼？", "找老師說可以靠近之前，有哪件事已經做完？"],
    concept: "連結前後事件",
  },
  {
    q: "哪句最能看出老師修理後，書架已經穩住了？",
    options: ["老師請大家站遠一點", "老師輕輕推了推，書架沒有再搖", "兩人才把圖畫書排回書架"],
    correct: 1,
    passages: [3],
    evidence: "老師輕輕推了推，書架沒有再搖。",
    why: ["那是老師修理前的安全提醒。", "輕推後也沒有搖，這個結果直接說明書架已穩住。", "把書放回是後來的動作。哪句寫了確認的結果？"],
    concept: "選擇支持想法的證據",
  },
];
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
  document.querySelector('.hero .eyebrow').textContent = `低年級閱讀 · ${lesson.genre}`;
  document.querySelector('.hero div > p:not(.eyebrow)').textContent = lesson.intro;
  document.querySelector('.hero-art').hidden = true;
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
  const end = completed.size === questions.length ? ' · 四題都完成了！' : '';
  progress.textContent = `第 ${active+1} / ${questions.length} 題 · 已完成 ${completed.size} / ${questions.length}${end}`;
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
    box.innerHTML = `<strong>找到了！</strong> ${item.why[choice]}<br>故事線索：「${item.evidence}」`;
  } else {
    completed.delete(active);
    box.innerHTML = `<p><strong>再想一想。</strong> ${item.why[choice]}</p>
      <button type="button" data-reveal>看故事線索</button>`;
  }
  updateProgress();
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
  selectedAnswers.set(active, Number(option.value));
  option.closest('.question').querySelector('.feedback').hidden = true;
  completed.delete(active);
  updateProgress();
});
renderQuestions();
showStory(false);
const student=`<article class="sheet student-sheet"><div class="print-brand">字樹學習園地</div><h1>${title}</h1><p class="sheet-meta">閱讀練習單　　姓名：____________　　日期：____________</p><div class="sheet-story">${passages.map(p=>`<p>${p}</p>`).join('')}</div><h2>讀一讀，圈出一個答案</h2>${questions.map((q,i)=>`<div class="sheet-question"><strong>${i+1}．${q.q}</strong><div class="sheet-options">${q.options.map((o,j)=>`<div class="sheet-option"><span class="option-mark">（${labels[j]}）</span><span>${o}</span></div>`).join('')}</div></div>`).join('')}<p class="provenance">字樹學習園地 · 原創文章與題目</p></article>`;
const parent = `
  <article class="sheet parent-sheet">
    <div class="print-brand">字樹學習園地</div>
    <h1>家長解答與線索</h1>
    <p class="sheet-meta">${title}</p>
    ${questions.map((q, i) => `
      <section class="answer">
        <h2>${i+1}．${q.q}</h2>
        <p><strong>答案：${labels[q.correct]}</strong>　${q.options[q.correct]}</p>
        <p>回看第 ${q.passages.join('、')} 段：「${q.evidence}」</p>
        <p>${q.why[q.correct]}</p>
      </section>`).join('')}
    <p class="provenance">閱讀理解 · 家長用　｜　字樹學習園地原創教材</p>
  </article>`;
const mode=new URLSearchParams(location.search).get('print');document.querySelector('#print-content').innerHTML=mode==='parent'?parent:student;if(mode==='student'||mode==='parent'){document.querySelector('#reading-app').hidden=true;document.querySelector('#print-view').hidden=false}document.querySelector('#print-button').addEventListener('click',()=>window.print());
