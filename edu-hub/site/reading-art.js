'use strict';
// One manifest for library and reading hero; missing dedicated art uses genre art.
const ReadingArt = (() => {
  const assets = {
    bookshelf: {src: '/assets/story-bookshelf.webp', alt: '小安和小禾在教室看見歪斜的書架'},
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
    'lost-glove': {src: '/assets/reading-lost-glove.webp', alt: '陽光灑落的校園走廊上，一位背著書包的小女孩停下腳步望向綠意盎然的中庭'},
    'rainy-game': {src: '/assets/reading-rainy-game.webp', alt: '下雨天的教室窗邊木桌旁，一男一女兩位孩子微笑聊天，桌上放著空白紙與兩枝木鉛筆'},
    shadow: {src: '/assets/reading-shadow.webp', alt: '晴朗的無人校園操場上，一根旗桿在陽光下投出細長影子，後方是綠樹與校舍'},
    magnet: {src: '/assets/reading-magnet.webp', alt: '教室木桌白紙上擺放著一枚紅綠雙色長條磁鐵，右側分開放置迴紋針、小木塊與橡皮擦'},
    'water-drops': {src: '/assets/reading-water-drops.webp', alt: '窗邊陽光灑落的木桌上放著一只透明水杯、一張空白紙與一枝木鉛筆'},
    'seeds-travel': {src: '/assets/reading-seeds-travel.webp', alt: '校園紅磚花圃裡長滿黃色小花、絨球狀花朵與翠綠草葉，花圃磚緣放著一個綠色小澆水壺'},
    'library-sign': {src: '/assets/reading-library-sign.webp', alt: '陽光灑落的無人校園閱讀角落，矮木桌上有打開的空白書與鉛筆，後方是整齊的木頭書架與盆栽'},
    'rain-preparation': {src: '/assets/reading-rain-preparation.webp', alt: '窗外飄雨的家中玄關，木長椅上放著淺綠色雨衣、黃色摺疊傘與深綠色書包，長椅下放著一雙雨鞋'},
    'plant-care': {src: '/assets/reading-plant-care.webp', alt: '教室木窗台上擺放著一盆紅陶盆綠葉植物，旁邊立著一張空白對折小卡'},
    crosswalk: {src: '/assets/reading-crosswalk.webp', alt: '清晨綠蔭校園圍牆外的街口，背著書包的兩位孩子牽著手準備過馬路'},
    'silkworm-cocoon-diary': {src: '/assets/reading-silkworm-cocoon-diary.webp', alt: '兩位孩子在木桌旁看著竹盤裡桑葉上的一隻白色蠶寶寶'},
    'fiddler-crab-wetland': {src: '/assets/reading-fiddler-crab-wetland.webp', alt: '一隻招潮蟹在紅樹林前的泥地上移動'},
    'taiwan-black-bear-habitat': {src: '/assets/reading-taiwan-black-bear-habitat.webp', alt: '一隻黑熊背向觀者，走進長滿蕨類的山林'},
    'moon-phase-calendar': {src: '/assets/reading-moon-phase-calendar.webp', alt: '芷安坐在窗邊看著空白月曆，窗外有一輪圓月'},
    'magnifying-glass-leaf': {src: '/assets/reading-magnifying-glass-leaf.webp', alt: '木桌上，一支放大鏡斜放在一片綠葉上，旁邊有空白紙和鉛筆'},
    'rice-terrace-water': {src: '/assets/reading-rice-terrace-water.webp', alt: '山坡上彎曲的梯田逐層排列，部分田面倒映天空'},
    'market-morning-note': {src: '/assets/reading-market-morning-note.webp', alt: '阿嬤提著菜籃，牽著小晴走過晨光裡的市場紅磚拱門'},
    'hakka-oil-paper-umbrella': {src: '/assets/reading-hakka-oil-paper-umbrella.webp', alt: '老街的紅磚工作坊前，幾把畫著花葉的油紙傘在石板院子裡撐開'},
    'class-library-rules': {src: '/assets/reading-class-library-rules.webp', alt: '背著綠書包的孩子望向教室裡的木書櫃，櫃前是一張空著的綠色閱讀墊'},
    'lantern-night-walk': {src: '/assets/reading-lantern-night-walk.webp', alt: '小安和妹妹各提一盞紙燈籠，和爸爸、灰髮阿嬤走在掛著燈籠的夜街'},
    'fair-stall-budget': {src: '/assets/reading-fair-stall-budget.webp', alt: '幾位穿制服的同學在掛著三角彩旗的空攤位旁討論'},
    'raincoat-and-boots': {src: '/assets/reading-raincoat-and-boots.webp', alt: '兩個孩子穿著一綠一黃的雨衣和雨鞋，踩過積水走進校門'},
    'ants-on-the-path': {src: '/assets/reading-ants-on-the-path.webp', alt: '男孩站在校園小路上低頭看一列螞蟻'},
    'ocean-tide-schedule': {src: '/assets/reading-ocean-tide-schedule.webp', alt: '小晴和大人在海岸步道上望向海與礁石'},
    'teamwork-listening': {src: '/assets/reading-teamwork-listening.webp', alt: '同學圍著教室桌子，桌上放著空白紙和彩色筆'},
    'backstage-rain-sound': {src: '/assets/reading-backstage-rain-sound.webp', alt: '三位同學在禮堂舞台的布幕旁準備排練'},
    'taiwan-night-market-map': {src: '/assets/reading-taiwan-night-market-map.webp', alt: '一家人走向黃昏時亮著燈的夜市入口'},
    'temple-roof-porcelain-bird': {src: '/assets/reading-temple-roof-porcelain-bird.webp', alt: '沛寧和外婆在廟前抬頭看彩色屋脊'},
    'brush-teeth-timer': {src: '/assets/reading-brush-teeth-timer.webp', alt: '孩子在明亮浴室的鏡前微笑，手裡拿著牙刷'},
    'triceratops-paper-mask': {src: '/assets/reading-triceratops-paper-mask.webp', alt: '小禾坐在美勞桌前拿著空白橢圓紙，桌上有色紙、剪刀和膠水'},
    'blank-side-for-sketches': {src: '/assets/reading-blank-side-for-sketches.webp', alt: '明亮教室裡，小葵和阿佑坐在桌邊，看著一疊白紙和彩色筆'},
    'moon-changing-face': {src: '/assets/reading-moon-changing-face.webp', alt: '傍晚小安抱著闔上的筆記本，和家人在公園望向一彎細月'},
    'park-map-mystery': {src: '/assets/reading-park-map-mystery.webp', alt: '老師和同學站在公園樹下，準備一起出發'},
    'typhoon-family-plan': {src: '/assets/reading-typhoon-family-plan.webp', alt: '小恩和爸爸媽媽坐在客廳窗邊，看著平靜的天空'},
    'paper-cup-sorting': {src: '/assets/reading-paper-cup-sorting.webp', alt: '午餐後，小芸在教室桌旁拿著一個素色紙杯思考'},
    'school-bus-seat-safety': {src: '/assets/reading-school-bus-seat-safety.webp', alt: '放學後，阿凱和小芸走向校車，老師站在車門旁'},
    'taiwan-train-signal': {src: '/assets/reading-taiwan-train-signal.webp', alt: '小晴和爸爸牽手走在通往鐵路的小路上'},
    'fossil-footprint-spacing': {src: '/assets/reading-fossil-footprint-spacing.webp', alt: '老師和同學圍在展示桌旁，好奇地看著一塊石板'},
    'school-lunch-containers': {src: '/assets/reading-school-lunch-containers.webp', alt: '校慶園遊會上，小恩和小哲在操場帳篷旁說話'},
    'feather-fossil-clues': {src: '/assets/reading-feather-fossil-clues.webp', alt: '同學們走進明亮的自然史博物館展廳'},
    'solar-panel-cloudy-day': {src: '/assets/reading-solar-panel-cloudy-day.webp', alt: '同學們在操場仰望學校屋頂的太陽能板'},
    'taiwan-elephant-fossil': {src: '/assets/reading-taiwan-elephant-fossil.webp', alt: '老師和同學們在左鎮河谷步道欄杆後遠望層層岩坡'},
    'library-bookmark-code': {src: '/assets/reading-library-bookmark-code.webp', alt: '圖書館裡，小禾拿著書籤，阿哲在一旁看著'},
    'check-online-news': {src: '/assets/reading-check-online-news.webp', alt: '教室裡，小宇和小晴一起看著手機'},
    'class-debate-homework': {src: '/assets/reading-class-debate-homework.webp', alt: '班會上，品妍和宇浩站在座位旁發言，老師在一旁聽著'},
    'urban-heat-island-trees': {src: '/assets/reading-urban-heat-island-trees.webp', alt: '夏日傍晚的市區街道，乘客陸續走下剛停靠的公車'},
    'taiwan-earthquake-drill': {src: '/assets/reading-taiwan-earthquake-drill.webp', alt: '教室裡，老師向圍在身旁的同學說明事情'},
    'plastic-free-picnic': {src: '/assets/reading-plastic-free-picnic.webp', alt: '河濱公園的草地上鋪著空野餐墊，六位同學一起走過來'},
    'recording-for-the-pair': {src: '/assets/reading-recording-for-the-pair.webp', alt: '國語課教室裡，小予和以倫並肩坐在桌旁，桌上放著錄音機'},
  };
  function visual(lesson, {lazy = false} = {}) {
    const art = assets[lesson.slug];
    const fallback = () => { const el = document.createElement('div'); el.className = 'lesson-cover'; el.setAttribute('aria-hidden', 'true'); el.dataset.genre = lesson.genre || '故事'; el.textContent = ({'故事':'✦ 故事花園', '科學':'✿ 發現與觀察', '生活資訊':'❋ 生活小指南'})[lesson.genre] || '✦ 閱讀花園'; return el; };
    if (!art) return fallback();
    const img = document.createElement('img');
    img.width = 960;
    img.height = 640;
    img.alt = art.alt;
    if (lazy) img.loading = 'lazy';
    else img.fetchPriority = 'high';
    img.addEventListener('error', () => {
      const replacement = fallback();
      if (img.classList.contains('hero-art')) replacement.classList.add('hero-art');
      img.replaceWith(replacement);
    }, {once: true});
    img.src = art.src;
    return img;
  }
  return {assets, visual};
})();
