// Marks today's practice, or the next one, in the weekly plan. Nothing is stored or sent.
(() => {
  const items = [...document.querySelectorAll('.week-plan [data-day]')], today = new Date().getDay();
  if (!items.length) return;
  const wait = item => (Number(item.dataset.day) - today + 7) % 7, next = items.reduce((a, b) => wait(a) <= wait(b) ? a : b);
  const mark = document.createElement('em');
  mark.textContent = wait(next) ? '接下來' : '今天';
  next.classList.add('week-plan-next');
  next.querySelector('small').append(mark);
})();
