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
    'lost-glove': {src: '/assets/reading-lost-glove.webp', alt: '冬日傍晚的校園走廊木長椅與書包旁，孩子在溫柔斜陽中停下腳步張望'},
    'rainy-game': {src: '/assets/reading-rainy-game.webp', alt: '下雨天的教室木頭走廊上，兩位小朋友坐在乾燥的地板上笑著交流互動，窗外細雨綿綿'},
    shadow: {src: '/assets/reading-shadow.webp', alt: '晴朗早晨的校園草地與小樹旁，一位孩子好奇地低頭觀察陽光下的光影變化'},
    magnet: {src: '/assets/reading-magnet.webp', alt: '自然教室木桌上擺放著一枚馬蹄形紅藍磁鐵，旁邊放著幾樣日常小物件與空白觀察本'},
    'water-drops': {src: '/assets/reading-water-drops.webp', alt: '夏日陽光灑落的木桌上放著一只盛著清涼白開水的透明玻璃杯與空白記事本'},
    'seeds-travel': {src: '/assets/reading-seeds-travel.webp', alt: '微風吹拂的春日野地草原上，蒲公英絨毛隨風飄揚，展現自然界的生命力'},
    'library-sign': {src: '/assets/reading-library-sign.webp', alt: '安靜整潔的校園圖書館櫃檯前，擺著整齊繪本與素色木質立牌，孩子帶著笑容準備借書'},
    'rain-preparation': {src: '/assets/reading-rain-preparation.webp', alt: '清晨微陰的家門口玄關，木鞋櫃旁放著書包與摺疊雨傘，窗外飄著淡淡灰雲'},
    'plant-care': {src: '/assets/reading-plant-care.webp', alt: '教室靠窗的木架上排著幾盆翠綠的小盆栽，旁邊靜靜放著小灑水壺與木鉛筆'},
    crosswalk: {src: '/assets/reading-crosswalk.webp', alt: '清晨上學時刻的社區街口，大人牽著孩子站在整齊的斑馬線人行道旁安全等候過馬路'},
  };
  function visual(lesson) {
    const art = assets[lesson.slug];
    const fallback = () => { const el = document.createElement('div'); el.className = 'lesson-cover'; el.setAttribute('aria-hidden', 'true'); el.dataset.genre = lesson.genre || '故事'; el.textContent = ({'故事':'✦ 故事花園', '科學':'✿ 發現與觀察', '生活資訊':'❋ 生活小指南'})[lesson.genre] || '✦ 閱讀花園'; return el; };
    if (!art) return fallback();
    const img = document.createElement('img'); img.src = art.src; img.alt = art.alt; img.addEventListener('error', () => { const replacement = fallback(); if (img.classList.contains('hero-art')) replacement.classList.add('hero-art'); img.replaceWith(replacement); }, {once:true}); return img;
  }
  return {assets, visual};
})();
