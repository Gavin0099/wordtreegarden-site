(function (root) {
  'use strict';
  // Each row: English, translation, pattern, target word, situation.
  const groups = [
    ['food-fruits', '食物與水果', [
      ['I like apple juice.', '我喜歡蘋果汁。', 'I like ___.', 'apple', '點飲料'],
      ['May I have some rice?', '我可以吃一些飯嗎？', 'May I have some ___?', 'rice', '用餐'],
      ['The banana is for you.', '這根香蕉是給你的。', 'The ___ is for you.', 'banana', '分享點心'],
      ['Would you like some milk?', '你想喝一些牛奶嗎？', 'Would you like some ___?', 'milk', '招待朋友'],
      ['We can share the cake after dinner.', '晚餐後我們可以一起分享蛋糕。', 'We can share the ___ after dinner.', 'cake', '慶祝']]],
    ['animals', '動物', [
      ['I see a cat outside.', '我看見外面有一隻貓。', 'I see a ___ outside.', 'cat', '觀察動物'],
      ['Is that your dog?', '那是你的狗嗎？', 'Is that your ___?', 'dog', '詢問寵物'],
      ['The bird is in the tree.', '那隻鳥在樹上。', 'The ___ is in the tree.', 'bird', '戶外觀察'],
      ['Can a frog jump?', '青蛙會跳嗎？', 'Can a ___ jump?', 'frog', '認識動物'],
      ['My favorite animal is the rabbit because it is cute.', '我最喜歡的動物是兔子，因為牠很可愛。', 'My favorite animal is the ___ because it is cute.', 'rabbit', '分享喜好']]],
    ['family-people', '家庭與人物', [
      ['This is my mother.', '這是我的媽媽。', 'This is my ___.', 'mother', '介紹家人'],
      ['My father is at home.', '我爸爸在家。', 'My ___ is at home.', 'father', '談論家人'],
      ['I have a little brother.', '我有一個弟弟。', 'I have a little ___.', 'brother', '介紹手足'],
      ['Is your sister at school?', '你的姊姊／妹妹在學校嗎？', 'Is your ___ at school?', 'sister', '詢問家人'],
      ['My friend and I walk to school together every day.', '我和朋友每天一起走路上學。', 'My ___ and I walk to school together every day.', 'friend', '與朋友同行']]],
    ['school-stationery', '學校與文具', [
      ['This book is mine.', '這本書是我的。', 'This ___ is mine.', 'book', '辨認物品'],
      ['Where is my pencil?', '我的鉛筆在哪裡？', 'Where is my ___?', 'pencil', '尋找文具'],
      ['Please open your notebook.', '請打開你的筆記本。', 'Please open your ___.', 'notebook', '上課'],
      ['Can I borrow your ruler?', '我可以借你的尺嗎？', 'Can I borrow your ___?', 'ruler', '借文具'],
      ['Our teacher reads to us after lunch every day.', '我們的老師每天午餐後念書給我們聽。', 'Our ___ reads to us after lunch every day.', 'teacher', '課堂時間']]],
    ['colors-shapes', '顏色與形狀', [
      ['I like the red one.', '我喜歡紅色的那個。', 'I like the ___ one.', 'red', '挑選物品'],
      ['The box is blue.', '這個盒子是藍色的。', 'The box is ___.', 'blue', '描述顏色'],
      ['Can you draw a circle?', '你可以畫一個圓形嗎？', 'Can you draw a ___?', 'circle', '畫畫'],
      ['I see a yellow star.', '我看見一顆黃色的星星。', 'I see a yellow ___.', 'star', '認識形狀'],
      ['Which color do you want for your new bag?', '你的新包包想要什麼顏色？', 'Which ___ do you want for your new bag?', 'color', '選顏色']]],
    ['numbers-time', '數字與時間', [
      ['I have two hands.', '我有兩隻手。', 'I have ___ hands.', 'two', '認識數字'],
      ['We have five minutes.', '我們有五分鐘。', 'We have ___ minutes.', 'five', '提醒時間'],
      ['What time is lunch?', '午餐是幾點？', 'What ___ is lunch?', 'time', '詢問時間'],
      ['See you tomorrow!', '明天見！', 'See you ___!', 'tomorrow', '道別'],
      ['The clock on the wall tells us when to go home.', '牆上的時鐘告訴我們什麼時候回家。', 'The ___ on the wall tells us when to go home.', 'clock', '觀察教室']]],
    ['clothes-accessories', '衣物與配件', [
      ['Put on your hat.', '戴上你的帽子。', 'Put on your ___.', 'hat', '出門準備'],
      ['My shirt is clean.', '我的襯衫是乾淨的。', 'My ___ is clean.', 'shirt', '描述衣物'],
      ['Where is your coat?', '你的外套在哪裡？', 'Where is your ___?', 'coat', '尋找衣物'],
      ['I need an umbrella today.', '我今天需要一把雨傘。', 'I need a/an ___ today.', 'umbrella', '雨天出門'],
      ['These socks are too big, so I need a smaller pair.', '這雙襪子太大了，所以我需要小一點的一雙。', 'These ___ are too big, so I need a smaller pair.', 'socks', '試穿衣物']]],
    ['weather-seasons', '天氣與季節', [
      ['The sun is so bright.', '太陽好明亮。', 'The ___ is so bright.', 'sun', '觀察天氣'],
      ['It is rainy this morning.', '今天早上下雨。', 'It is ___ this morning.', 'rainy', '早晨天氣'],
      ['I like spring best.', '我最喜歡春天。', 'I like ___ best.', 'spring', '談論季節'],
      ['Is it cold outside?', '外面冷嗎？', 'Is it ___ outside?', 'cold', '出門前'],
      ['The wind is strong today, so take your hat with you.', '今天風很大，所以把帽子帶在身邊。', 'The ___ is strong today, so take your hat with you.', 'wind', '天氣觀察']]],
    ['transportation', '交通工具', [
      ['The bus is here.', '公車來了。', 'The ___ is here.', 'bus', '等車'],
      ['I ride my bike to school.', '我騎腳踏車去學校。', 'I ride my ___ to school.', 'bike', '上學'],
      ['Is this your car?', '這是你的車嗎？', 'Is this your ___?', 'car', '辨認車輛'],
      ['We can take the train.', '我們可以搭火車。', 'We can take the ___.', 'train', '規劃出遊'],
      ['Please keep your ticket until you get off the train.', '請保留車票直到下火車。', 'Please keep your ___ until you get off the train.', 'ticket', '搭乘交通工具']]],
    ['home-places', '居家與場所', [
      ['Open the door, please.', '請打開門。', 'Open the ___, please.', 'door', '進門'],
      ['My bed is next to the window.', '我的床在窗戶旁邊。', 'My ___ is next to the window.', 'bed', '介紹房間'],
      ['Let us meet at the park.', '我們在公園見面吧。', 'Let us meet at the ___.', 'park', '約見面'],
      ['Where is the bathroom?', '浴室在哪裡？', 'Where is the ___?', 'bathroom', '詢問位置'],
      ['We visit the zoo when the weather is nice.', '天氣好的時候我們會去動物園。', 'We visit the ___ when the weather is nice.', 'zoo', '假日活動']]],
    ['actions-sports', '動作與運動', [
      ['Can you swim?', '你會游泳嗎？', 'Can you ___?', 'swim', '詢問能力'],
      ['Let us play together.', '我們一起玩吧。', 'Let us ___ together.', 'play', '邀請朋友'],
      ['I want to draw a tree.', '我想畫一棵樹。', 'I want to ___ a tree.', 'draw', '美術課'],
      ['Please help me carry this box to the classroom.', '請幫我把這個箱子拿到教室。', 'Please ___ me carry this box to the classroom.', 'help', '請求幫忙'],
      ['Do you like basketball?', '你喜歡籃球嗎？', 'Do you like ___?', 'basketball', '談論運動']]],
    ['feelings-emotions', '情緒與感受', [
      ['I am happy to see you.', '見到你我很開心。', 'I am ___ to see you.', 'happy', '見面'],
      ['Are you hungry now?', '你現在餓了嗎？', 'Are you ___ now?', 'hungry', '關心朋友'],
      ['I feel tired after school.', '放學後我覺得累。', 'I feel ___ after school.', 'tired', '表達感受'],
      ['She is proud of her work.', '她為自己的作品感到驕傲。', 'She is ___ of her work.', 'proud', '分享成果'],
      ['It is okay to feel shy when you meet new people.', '遇到新朋友時覺得害羞也沒關係。', 'It is okay to feel ___ when you meet new people.', 'shy', '安慰朋友']]]
  ];
  // Bands are assigned per sentence, according to vocabulary and sentence structure.
  const bands = [
    ['低年級', '中年級', '低年級', '中年級', '高年級'],
    ['低年級', '低年級', '中年級', '中年級', '高年級'],
    ['低年級', '低年級', '中年級', '中年級', '高年級'],
    ['中年級', '低年級', '低年級', '中年級', '高年級'],
    ['低年級', '低年級', '中年級', '中年級', '高年級'],
    ['低年級', '中年級', '中年級', '低年級', '高年級'],
    ['低年級', '低年級', '中年級', '中年級', '高年級'],
    ['低年級', '中年級', '中年級', '低年級', '高年級'],
    ['低年級', '中年級', '低年級', '中年級', '高年級'],
    ['低年級', '中年級', '中年級', '低年級', '高年級'],
    ['低年級', '中年級', '中年級', '高年級', '低年級'],
    ['低年級', '低年級', '中年級', '中年級', '高年級']
  ];
  const topics = groups.map(([id, name]) => ({ id, name }));
  const sentencePacks = groups.flatMap(([id, topicGroup, rows], groupIndex) => rows.map(([en, zh, pattern, word, situation], index) => ({
    id: `${id}-${index + 1}`, en, zh, pattern,
    gradeBand: bands[groupIndex][index],
    topicGroup, targetWords: [word], situation, sourcePolicy: 'moe-108-clean-room'
  })));
  function filterSentencePacks({ topicGroup, gradeBand } = {}) {
    return sentencePacks.filter(s => (topicGroup === undefined || s.topicGroup === topicGroup) &&
      (gradeBand === undefined || s.gradeBand === gradeBand));
  }
  function toText(sentences) {
    return sentences.map(s => `${s.en} | ${s.zh}`).join('\n');
  }
  const api = { sentencePacks, topics, filterSentencePacks, toText };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.EnglishSentencePacks = api;
})(typeof window === 'undefined' ? null : window);
