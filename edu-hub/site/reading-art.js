'use strict';
// One manifest for library and reading hero; missing dedicated art uses genre art.
const ReadingArt = (() => {
  const assets = {
    bookshelf: {src: '/assets/story-bookshelf.png', alt: '小安和小禾在教室看見歪斜的書架'},
    'low-story': {src: '/assets/reading-low-story.webp', alt: '下雨的放學時刻，小女孩站在校園木屋簷與空傘架旁看著細雨'},
    'low-science': {src: '/assets/reading-low-science.webp', alt: '自然教室窗邊木桌上，白色小碟盛著一塊透明冰塊，旁邊放著空白畫紙與木鉛筆'},
    'low-life': {src: '/assets/reading-low-life.webp', alt: '校園走廊洗手台前，一位孩子專心搓洗泡泡，另一位同學在後方有禮貌地排隊等候'},
    'middle-story': {src: '/assets/reading-middle-story.webp', alt: '教室木桌旁，一男一女兩位同學一起檢查裝著空白手工道具與畫筆的紙箱'},
    'middle-science': {src: '/assets/reading-middle-science.webp', alt: '教室木桌上擺放兩盆相同大小的菜苗、空白觀察筆記本、鉛筆與木尺'},
    'middle-life': {src: '/assets/reading-middle-life.webp', alt: '整齊明亮的教室木桌上平放著一台平板電腦、綠色筆記本與木鉛筆'},
    'high-story': {src: '/assets/reading-high-story.webp', alt: '寧靜教室角落的木框軟木公告欄貼著幾張空白便條紙，下方是整齊的低矮書架與小盆栽'},
    'high-science': {src: '/assets/reading-high-science.webp', alt: '雨後開闊的校園草地中央，木架上直立擺放著一個無刻度透明圓筒雨量器'},
    'high-life': {src: '/assets/reading-high-life.webp', alt: '溫馨社區圖書館角落裡有木頭書架、空白記事本與放著兩張素色空白傳單的立架'},
    'seed-cup': {src: '/assets/reading-seed-cup.webp', alt: '推開的教室木窗台上，一個裝著濕潤泥土的小紙杯沐浴在晨光中，窗外綠意盎然'},
  };
  function visual(lesson) {
    const art = assets[lesson.slug];
    const fallback = () => { const el = document.createElement('div'); el.className = 'lesson-cover'; el.setAttribute('aria-hidden', 'true'); el.dataset.genre = lesson.genre || '故事'; el.textContent = ({'故事':'✦ 故事花園', '科學':'✿ 發現與觀察', '生活資訊':'❋ 生活小指南'})[lesson.genre] || '✦ 閱讀花園'; return el; };
    if (!art) return fallback();
    const img = document.createElement('img'); img.src = art.src; img.alt = art.alt; img.addEventListener('error', () => { const replacement = fallback(); if (img.classList.contains('hero-art')) replacement.classList.add('hero-art'); img.replaceWith(replacement); }, {once:true}); return img;
  }
  return {assets, visual};
})();
