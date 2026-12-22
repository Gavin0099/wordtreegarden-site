'use strict';
const groups = document.querySelectorAll('.library-filters');
const search = document.querySelector('#library-query');
const topic = document.querySelector('#library-topic');
topic.closest('.library-topic').hidden = false;
search.closest('.library-search').hidden = false;
const empty = document.querySelector('.library-empty');
const count = document.querySelector('#library-count');
const items = document.querySelectorAll('[data-grade]');
const more = document.querySelector('#library-more');
const batchSize = 9;
let limit = batchSize;

count.hidden = false;
function updateResults() {
  const band = document.querySelector('[data-band][aria-pressed="true"]').dataset.band;
  const genre = document.querySelector('[data-genre-filter][aria-pressed="true"]').dataset.genreFilter;
  const query = search.value.trim().normalize('NFKC').toLowerCase();
  let matches = 0;
  for (const item of items) {
    const title = item.querySelector('h2').textContent.normalize('NFKC').toLowerCase();
    const matchesFilters = (!band || item.dataset.grade === band) &&
      (!genre || item.dataset.genre === genre) &&
      (!topic.value || item.dataset.topic === topic.value) && title.includes(query);
    if (matchesFilters) matches++;
    item.hidden = !matchesFilters || matches > limit;
  }
  const visibleCount = Math.min(matches, limit);
  empty.hidden = matches > 0;
  more.hidden = visibleCount === matches;
  count.textContent = `顯示 ${visibleCount} / ${matches} 篇`;
}
for (const group of groups) {
  group.hidden = false;
  group.addEventListener('click', event => {
    const selected = event.target.closest('button');
    if (!selected) return;
    for (const button of group.querySelectorAll('button')) {
      button.setAttribute('aria-pressed', String(button === selected));
    }
    limit = batchSize;
    updateResults();
  });
}
search.addEventListener('input', () => {
  limit = batchSize;
  updateResults();
});
topic.addEventListener('change', () => {
  limit = batchSize;
  updateResults();
});
more.addEventListener('click', () => {
  const firstNewCard = [...items].filter(item => !item.hidden).length;
  limit += batchSize;
  updateResults();
  [...items].filter(item => !item.hidden)[firstNewCard]?.querySelector('a').focus();
});
document.querySelector('#library-reset').addEventListener('click', () => {
  search.value = '';
  topic.value = '';
  for (const group of groups) group.querySelector('button').click();
  search.focus();
});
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
