'use strict';
const groups = document.querySelectorAll('.library-filters');
const container = document.querySelector('#library-result');
const empty = document.querySelector('.library-empty');
const count = document.querySelector('#library-count');
const items = document.querySelectorAll('[data-grade]');

count.hidden = false;
function updateResults() {
  const band = document.querySelector('[data-band][aria-pressed="true"]').dataset.band;
  const genre = document.querySelector('[data-genre-filter][aria-pressed="true"]').dataset.genreFilter;
  let visibleCount = 0;
  for (const item of items) {
    item.hidden = (band && item.dataset.grade !== band) || Boolean(genre && item.dataset.genre !== genre);
    if (!item.hidden) visibleCount++;
  }
  empty.hidden = visibleCount > 0;
  count.textContent = `顯示 ${visibleCount} 篇`;
}
for (const group of groups) {
  group.hidden = false;
  group.addEventListener('click', event => {
    const selected = event.target.closest('button');
    if (!selected) return;
    for (const button of group.querySelectorAll('button')) {
      button.setAttribute('aria-pressed', String(button === selected));
    }
    updateResults();
  });
}
updateResults();

for (const card of items) {
  const lesson = card.dataset.slug === 'bookshelf' ? bookshelfLesson : readingLessons.find(x => x.slug === card.dataset.slug);
  if (!lesson) continue;
  const art = ReadingArt.visual(lesson);
  const existing = card.querySelector('img');
  if (existing) existing.replaceWith(art); else card.prepend(art);
  const details = document.createElement('p');
  const length = lesson.passages.join('').replace(/\s/g, '').length;
  const summary = `約 ${length} 字 · 閱讀約 ${Math.max(1, Math.ceil(length / 250))} 分鐘`;
  const refresh = () => {
    details.textContent = summary;
    try {
      const raw = lesson.contentVersion
        ? ReadingLocalProgress.read(lesson.slug)
        : ReadingProgress.readSaved(lesson.slug);
      if (raw && ReadingProgress.parse(lesson.slug, raw).value.completed.length === lesson.questions.length) details.textContent += ' · 已完成';
    } catch (_) { /* Unavailable or invalid progress is not completion. */ }
  };
  refresh();
  window.addEventListener('edu-reading-changed', refresh);
  if (lesson.contentVersion) ReadingLocalProgress.onChange(refresh);
  card.querySelector('div:last-child').append(details);
}
