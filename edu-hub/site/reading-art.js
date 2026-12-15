'use strict';
// One manifest for library and reading hero; missing dedicated art uses genre art.
const ReadingArt = (() => {
  const assets = {
    bookshelf: {src: '/assets/story-bookshelf.png', alt: '小安和小禾在教室看見歪斜的書架'},
    'low-story': {src: '/assets/reading-low-story.webp', alt: '下雨的放學時刻，小女孩站在校園木屋簷與空傘架旁看著細雨'},
    'middle-science': {src: '/assets/reading-middle-science.webp', alt: '教室木桌上擺放兩盆相同大小的菜苗、空白觀察筆記本、鉛筆與木尺'},
    'low-life': {src: '/assets/reading-low-life.webp', alt: '校園走廊洗手台前，一位孩子專心搓洗泡泡，另一位同學在後方有禮貌地排隊等候'},
  };
  function visual(lesson) {
    const art = assets[lesson.slug];
    const fallback = () => { const el = document.createElement('div'); el.className = 'lesson-cover'; el.setAttribute('aria-hidden', 'true'); el.dataset.genre = lesson.genre || '故事'; el.textContent = ({'故事':'✦ 故事花園', '科學':'✿ 發現與觀察', '生活資訊':'❋ 生活小指南'})[lesson.genre] || '✦ 閱讀花園'; return el; };
    if (!art) return fallback();
    const img = document.createElement('img'); img.src = art.src; img.alt = art.alt; img.addEventListener('error', () => { const replacement = fallback(); if (img.classList.contains('hero-art')) replacement.classList.add('hero-art'); img.replaceWith(replacement); }, {once:true}); return img;
  }
  return {assets, visual};
})();
