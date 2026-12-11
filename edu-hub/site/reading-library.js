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
    item.hidden = item.dataset.grade !== band || Boolean(genre && item.dataset.genre !== genre);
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
