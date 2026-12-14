(function (root) {
  'use strict';
  const packs = [
  {
    "id": "phonics",
    "gradeBand": "低年級",
    "topic": "自然發音",
    "entries": [
      {
        "word": "cat",
        "zh": "貓",
        "phonics": "c-a-t",
        "gradeBand": "低年級",
        "topic": "自然發音",
        "example": "The cat is small."
      },
      {
        "word": "dog",
        "zh": "狗",
        "phonics": "d-o-g",
        "gradeBand": "低年級",
        "topic": "自然發音",
        "example": "The dog can run."
      },
      {
        "word": "sun",
        "zh": "太陽",
        "phonics": "s-u-n",
        "gradeBand": "低年級",
        "topic": "自然發音",
        "example": "The sun is bright."
      },
      {
        "word": "pen",
        "zh": "筆",
        "phonics": "p-e-n",
        "gradeBand": "低年級",
        "topic": "自然發音",
        "example": "This is my pen."
      },
      {
        "word": "pig",
        "zh": "豬",
        "phonics": "p-i-g",
        "gradeBand": "低年級",
        "topic": "自然發音",
        "example": "The pig is pink."
      },
      {
        "word": "bus",
        "zh": "公車",
        "phonics": "b-u-s",
        "gradeBand": "低年級",
        "topic": "自然發音",
        "example": "The bus is big."
      },
      {
        "word": "bed",
        "zh": "床",
        "phonics": "b-e-d",
        "gradeBand": "低年級",
        "topic": "自然發音",
        "example": "I see a bed."
      },
      {
        "word": "map",
        "zh": "地圖",
        "phonics": "m-a-p",
        "gradeBand": "低年級",
        "topic": "自然發音",
        "example": "This is a map."
      }
    ]
  },
  {
    "id": "school",
    "gradeBand": "中年級",
    "topic": "校園日常",
    "entries": [
      {
        "word": "book",
        "zh": "書",
        "phonics": "b-oo-k",
        "gradeBand": "中年級",
        "topic": "校園日常",
        "example": "I read a book."
      },
      {
        "word": "desk",
        "zh": "書桌",
        "phonics": "d-e-s-k",
        "gradeBand": "中年級",
        "topic": "校園日常",
        "example": "This is my desk."
      },
      {
        "word": "bag",
        "zh": "書包",
        "phonics": "b-a-g",
        "gradeBand": "中年級",
        "topic": "校園日常",
        "example": "My bag is blue."
      },
      {
        "word": "chair",
        "zh": "椅子",
        "phonics": "ch-air",
        "gradeBand": "中年級",
        "topic": "校園日常",
        "example": "Sit on the chair."
      },
      {
        "word": "ruler",
        "zh": "尺",
        "phonics": "r-u-ler",
        "gradeBand": "中年級",
        "topic": "校園日常",
        "example": "I have a ruler."
      },
      {
        "word": "pencil",
        "zh": "鉛筆",
        "phonics": "pen-cil",
        "gradeBand": "中年級",
        "topic": "校園日常",
        "example": "This pencil is red."
      },
      {
        "word": "class",
        "zh": "班級",
        "phonics": "c-l-a-ss",
        "gradeBand": "中年級",
        "topic": "校園日常",
        "example": "Our class is kind."
      },
      {
        "word": "play",
        "zh": "玩耍",
        "phonics": "p-l-ay",
        "gradeBand": "中年級",
        "topic": "校園日常",
        "example": "We play outside."
      }
    ]
  },
  {
    "id": "animals",
    "gradeBand": "低年級",
    "topic": "動物與顏色",
    "entries": [
      {
        "word": "red",
        "zh": "紅色",
        "phonics": "r-e-d",
        "gradeBand": "低年級",
        "topic": "動物與顏色",
        "example": "The apple is red."
      },
      {
        "word": "blue",
        "zh": "藍色",
        "phonics": "b-l-ue",
        "gradeBand": "低年級",
        "topic": "動物與顏色",
        "example": "The sky is blue."
      },
      {
        "word": "green",
        "zh": "綠色",
        "phonics": "g-r-ee-n",
        "gradeBand": "低年級",
        "topic": "動物與顏色",
        "example": "The leaf is green."
      },
      {
        "word": "black",
        "zh": "黑色",
        "phonics": "b-l-a-ck",
        "gradeBand": "低年級",
        "topic": "動物與顏色",
        "example": "The cat is black."
      },
      {
        "word": "duck",
        "zh": "鴨子",
        "phonics": "d-u-ck",
        "gradeBand": "低年級",
        "topic": "動物與顏色",
        "example": "The duck can swim."
      },
      {
        "word": "frog",
        "zh": "青蛙",
        "phonics": "f-r-o-g",
        "gradeBand": "低年級",
        "topic": "動物與顏色",
        "example": "The frog can jump."
      },
      {
        "word": "fish",
        "zh": "魚",
        "phonics": "f-i-sh",
        "gradeBand": "低年級",
        "topic": "動物與顏色",
        "example": "I see a fish."
      },
      {
        "word": "bird",
        "zh": "鳥",
        "phonics": "b-ir-d",
        "gradeBand": "低年級",
        "topic": "動物與顏色",
        "example": "The bird can fly."
      }
    ]
  },
  {
    "id": "family",
    "gradeBand": "中年級",
    "topic": "家庭與食物",
    "entries": [
      {
        "word": "mother",
        "zh": "媽媽",
        "phonics": "moth-er",
        "gradeBand": "中年級",
        "topic": "家庭與食物",
        "example": "My mother is kind."
      },
      {
        "word": "father",
        "zh": "爸爸",
        "phonics": "fa-ther",
        "gradeBand": "中年級",
        "topic": "家庭與食物",
        "example": "My father can cook."
      },
      {
        "word": "sister",
        "zh": "姊妹",
        "phonics": "sis-ter",
        "gradeBand": "中年級",
        "topic": "家庭與食物",
        "example": "My sister can sing."
      },
      {
        "word": "brother",
        "zh": "兄弟",
        "phonics": "broth-er",
        "gradeBand": "中年級",
        "topic": "家庭與食物",
        "example": "My brother can run."
      },
      {
        "word": "apple",
        "zh": "蘋果",
        "phonics": "ap-ple",
        "gradeBand": "中年級",
        "topic": "家庭與食物",
        "example": "I eat an apple."
      },
      {
        "word": "rice",
        "zh": "米飯",
        "phonics": "r-i-ce",
        "gradeBand": "中年級",
        "topic": "家庭與食物",
        "example": "We eat rice."
      },
      {
        "word": "milk",
        "zh": "牛奶",
        "phonics": "m-i-lk",
        "gradeBand": "中年級",
        "topic": "家庭與食物",
        "example": "I drink milk."
      },
      {
        "word": "egg",
        "zh": "蛋",
        "phonics": "e-gg",
        "gradeBand": "中年級",
        "topic": "家庭與食物",
        "example": "I see an egg."
      }
    ]
  },
  {
    "id": "weather",
    "gradeBand": "高年級",
    "topic": "天氣與季節",
    "entries": [
      {
        "word": "sunny",
        "zh": "晴朗的",
        "phonics": "sun-ny",
        "gradeBand": "高年級",
        "topic": "天氣與季節",
        "example": "It is sunny today."
      },
      {
        "word": "rainy",
        "zh": "下雨的",
        "phonics": "rain-y",
        "gradeBand": "高年級",
        "topic": "天氣與季節",
        "example": "It is rainy today."
      },
      {
        "word": "windy",
        "zh": "多風的",
        "phonics": "wind-y",
        "gradeBand": "高年級",
        "topic": "天氣與季節",
        "example": "It is windy today."
      },
      {
        "word": "cloudy",
        "zh": "多雲的",
        "phonics": "cloud-y",
        "gradeBand": "高年級",
        "topic": "天氣與季節",
        "example": "It is cloudy today."
      },
      {
        "word": "spring",
        "zh": "春天",
        "phonics": "s-p-r-ing",
        "gradeBand": "高年級",
        "topic": "天氣與季節",
        "example": "Flowers grow in spring."
      },
      {
        "word": "summer",
        "zh": "夏天",
        "phonics": "sum-mer",
        "gradeBand": "高年級",
        "topic": "天氣與季節",
        "example": "Summer is hot."
      },
      {
        "word": "autumn",
        "zh": "秋天",
        "phonics": "au-tumn",
        "gradeBand": "高年級",
        "topic": "天氣與季節",
        "example": "Leaves fall in autumn."
      },
      {
        "word": "winter",
        "zh": "冬天",
        "phonics": "win-ter",
        "gradeBand": "高年級",
        "topic": "天氣與季節",
        "example": "Winter is cold."
      }
    ]
  },
  {
    "id": "phrases",
    "gradeBand": "高年級",
    "topic": "日常片語",
    "entries": [
      {
        "word": "get up",
        "zh": "起床",
        "phonics": "get / up",
        "gradeBand": "高年級",
        "topic": "日常片語",
        "example": "I get up early."
      },
      {
        "word": "sit down",
        "zh": "坐下",
        "phonics": "sit / down",
        "gradeBand": "高年級",
        "topic": "日常片語",
        "example": "Please sit down."
      },
      {
        "word": "stand up",
        "zh": "站起來",
        "phonics": "stand / up",
        "gradeBand": "高年級",
        "topic": "日常片語",
        "example": "Please stand up."
      },
      {
        "word": "look at",
        "zh": "看著",
        "phonics": "look / at",
        "gradeBand": "高年級",
        "topic": "日常片語",
        "example": "Look at the bird."
      },
      {
        "word": "listen to",
        "zh": "聆聽",
        "phonics": "lis-ten / to",
        "gradeBand": "高年級",
        "topic": "日常片語",
        "example": "Listen to the rain."
      },
      {
        "word": "go home",
        "zh": "回家",
        "phonics": "go / home",
        "gradeBand": "高年級",
        "topic": "日常片語",
        "example": "We go home."
      },
      {
        "word": "thank you",
        "zh": "謝謝你",
        "phonics": "thank / you",
        "gradeBand": "高年級",
        "topic": "日常片語",
        "example": "Thank you for helping."
      },
      {
        "word": "good morning",
        "zh": "早安",
        "phonics": "good / morn-ing",
        "gradeBand": "高年級",
        "topic": "日常片語",
        "example": "Good morning, Mom."
      }
    ]
  }
];
  function toText(pack, mode) {
    if (!['dictation', 'cards', 'spelling'].includes(mode)) throw new Error('Unknown format');
    return pack.entries.map(item => `${item.word} | ${item.zh}`).join('\n');
  }
  const api = {packs, toText};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.EnglishWordPacks = api;
})(typeof window === 'undefined' ? null : window);
