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
  packs.push(...[
  {
    "id": "tw-food-1",
    "stage": "basic-300",
    "gradeBand": "低年級",
    "difficulty": "基礎",
    "topicId": "food-fruits",
    "topic": "食物與水果（一）",
    "topicGroup": "食物與水果",
    "sourcePolicy": "moe-108-clean-room",
    "entries": [
      {
        "word": "apple",
        "zh": "蘋果",
        "pos": "n.",
        "phonics": "ap-ple",
        "gradeBand": "低年級",
        "topic": "食物與水果（一）",
        "coreSpelling": true,
        "example": "I cut an apple."
      },
      {
        "word": "banana",
        "zh": "香蕉",
        "pos": "n.",
        "phonics": "ba-na-na",
        "gradeBand": "低年級",
        "topic": "食物與水果（一）",
        "coreSpelling": true,
        "example": "A banana is on my plate."
      },
      {
        "word": "rice",
        "zh": "米飯",
        "pos": "n.",
        "phonics": "r-ice",
        "gradeBand": "低年級",
        "topic": "食物與水果（一）",
        "coreSpelling": true,
        "example": "We have rice for lunch."
      },
      {
        "word": "milk",
        "zh": "牛奶",
        "pos": "n.",
        "phonics": "m-ilk",
        "gradeBand": "低年級",
        "topic": "食物與水果（一）",
        "coreSpelling": true,
        "example": "I drink milk at home."
      },
      {
        "word": "egg",
        "zh": "蛋",
        "pos": "n.",
        "phonics": "e-gg",
        "gradeBand": "低年級",
        "topic": "食物與水果（一）",
        "coreSpelling": true,
        "example": "The egg is in the bowl."
      },
      {
        "word": "bread",
        "zh": "麵包",
        "pos": "n.",
        "phonics": "br-ead",
        "gradeBand": "低年級",
        "topic": "食物與水果（一）",
        "coreSpelling": true,
        "example": "Dad cuts the bread."
      },
      {
        "word": "water",
        "zh": "水",
        "pos": "n.",
        "phonics": "wa-ter",
        "gradeBand": "低年級",
        "topic": "食物與水果（一）",
        "coreSpelling": true,
        "example": "The cup has water in it."
      },
      {
        "word": "fish",
        "zh": "魚",
        "pos": "n.",
        "phonics": "f-i-sh",
        "gradeBand": "低年級",
        "topic": "食物與水果（一）",
        "coreSpelling": true,
        "example": "The fish is on the dish."
      },
      {
        "word": "cake",
        "zh": "蛋糕",
        "pos": "n.",
        "phonics": "c-ake",
        "gradeBand": "低年級",
        "topic": "食物與水果（一）",
        "coreSpelling": true,
        "example": "We share the cake."
      },
      {
        "word": "orange",
        "zh": "柳橙",
        "pos": "n.",
        "phonics": "or-ange",
        "gradeBand": "低年級",
        "topic": "食物與水果（一）",
        "coreSpelling": true,
        "example": "This orange is sweet."
      }
    ]
  },
  {
    "id": "tw-food-2",
    "stage": "basic-300",
    "gradeBand": "中年級",
    "difficulty": "基礎",
    "topicId": "food-fruits",
    "topic": "食物與水果（二）",
    "topicGroup": "食物與水果",
    "sourcePolicy": "moe-108-clean-room",
    "entries": [
      {
        "word": "tea",
        "zh": "茶",
        "pos": "n.",
        "phonics": "t-ea",
        "gradeBand": "中年級",
        "topic": "食物與水果（二）",
        "coreSpelling": true,
        "example": "Mom drinks hot tea."
      },
      {
        "word": "juice",
        "zh": "果汁",
        "pos": "n.",
        "phonics": "j-uice",
        "gradeBand": "中年級",
        "topic": "食物與水果（二）",
        "coreSpelling": true,
        "example": "I like cold juice."
      },
      {
        "word": "soup",
        "zh": "湯",
        "pos": "n.",
        "phonics": "s-oup",
        "gradeBand": "中年級",
        "topic": "食物與水果（二）",
        "coreSpelling": true,
        "example": "The soup is warm."
      },
      {
        "word": "noodle",
        "zh": "麵條",
        "pos": "n.",
        "phonics": "noo-dle",
        "gradeBand": "中年級",
        "topic": "食物與水果（二）",
        "coreSpelling": false,
        "example": "I eat a bowl of noodle soup."
      },
      {
        "word": "meat",
        "zh": "肉",
        "pos": "n.",
        "phonics": "m-eat",
        "gradeBand": "中年級",
        "topic": "食物與水果（二）",
        "coreSpelling": true,
        "example": "We cook meat for dinner."
      },
      {
        "word": "chicken",
        "zh": "雞肉",
        "pos": "n.",
        "phonics": "chick-en",
        "gradeBand": "中年級",
        "topic": "食物與水果（二）",
        "coreSpelling": true,
        "example": "The chicken smells good."
      },
      {
        "word": "pork",
        "zh": "豬肉",
        "pos": "n.",
        "phonics": "p-ork",
        "gradeBand": "中年級",
        "topic": "食物與水果（二）",
        "coreSpelling": false,
        "example": "Dad buys fresh pork."
      },
      {
        "word": "beef",
        "zh": "牛肉",
        "pos": "n.",
        "phonics": "b-eef",
        "gradeBand": "中年級",
        "topic": "食物與水果（二）",
        "coreSpelling": false,
        "example": "This beef soup is hot."
      },
      {
        "word": "salad",
        "zh": "沙拉",
        "pos": "n.",
        "phonics": "sal-ad",
        "gradeBand": "中年級",
        "topic": "食物與水果（二）",
        "coreSpelling": false,
        "example": "She makes green salad."
      },
      {
        "word": "pizza",
        "zh": "披薩",
        "pos": "n.",
        "phonics": "piz-za",
        "gradeBand": "中年級",
        "topic": "食物與水果（二）",
        "coreSpelling": true,
        "example": "We share a big pizza."
      }
    ]
  },
  {
    "id": "tw-food-3",
    "stage": "basic-300",
    "gradeBand": "高年級",
    "difficulty": "基礎",
    "topicId": "food-fruits",
    "topic": "食物與水果（三）",
    "topicGroup": "食物與水果",
    "sourcePolicy": "moe-108-clean-room",
    "entries": [
      {
        "word": "grape",
        "zh": "葡萄",
        "pos": "n.",
        "phonics": "gr-ape",
        "gradeBand": "高年級",
        "topic": "食物與水果（三）",
        "coreSpelling": false,
        "example": "The grape is purple."
      },
      {
        "word": "lemon",
        "zh": "檸檬",
        "pos": "n.",
        "phonics": "lem-on",
        "gradeBand": "高年級",
        "topic": "食物與水果（三）",
        "coreSpelling": false,
        "example": "This lemon is sour."
      },
      {
        "word": "peach",
        "zh": "桃子",
        "pos": "n.",
        "phonics": "p-each",
        "gradeBand": "高年級",
        "topic": "食物與水果（三）",
        "coreSpelling": false,
        "example": "The peach is soft."
      },
      {
        "word": "pear",
        "zh": "梨子",
        "pos": "n.",
        "phonics": "p-ear",
        "gradeBand": "高年級",
        "topic": "食物與水果（三）",
        "coreSpelling": false,
        "example": "I wash a yellow pear."
      },
      {
        "word": "watermelon",
        "zh": "西瓜",
        "pos": "n.",
        "phonics": "wa-ter-mel-on",
        "gradeBand": "高年級",
        "topic": "食物與水果（三）",
        "coreSpelling": false,
        "example": "We eat watermelon in summer."
      },
      {
        "word": "tomato",
        "zh": "番茄",
        "pos": "n.",
        "phonics": "to-ma-to",
        "gradeBand": "高年級",
        "topic": "食物與水果（三）",
        "coreSpelling": false,
        "example": "A red tomato is on the table."
      },
      {
        "word": "strawberry",
        "zh": "草莓",
        "pos": "n.",
        "phonics": "straw-ber-ry",
        "gradeBand": "高年級",
        "topic": "食物與水果（三）",
        "coreSpelling": false,
        "example": "This strawberry is red and sweet."
      },
      {
        "word": "cookie",
        "zh": "餅乾",
        "pos": "n.",
        "phonics": "cook-ie",
        "gradeBand": "高年級",
        "topic": "食物與水果（三）",
        "coreSpelling": true,
        "example": "I have one cookie."
      },
      {
        "word": "candy",
        "zh": "糖果",
        "pos": "n.",
        "phonics": "can-dy",
        "gradeBand": "高年級",
        "topic": "食物與水果（三）",
        "coreSpelling": true,
        "example": "Do not eat too much candy."
      },
      {
        "word": "ice cream",
        "zh": "冰淇淋",
        "pos": "n.",
        "phonics": "ice / cr-eam",
        "gradeBand": "高年級",
        "topic": "食物與水果（三）",
        "coreSpelling": false,
        "example": "Ice cream is cold and sweet."
      }
    ]
  },
  {
    "id": "tw-animals-1",
    "stage": "basic-300",
    "gradeBand": "低年級",
    "difficulty": "基礎",
    "topicId": "animals",
    "topic": "動物（一）",
    "topicGroup": "動物",
    "sourcePolicy": "moe-108-clean-room",
    "entries": [
      {
        "word": "cat",
        "zh": "貓",
        "pos": "n.",
        "phonics": "c-a-t",
        "gradeBand": "低年級",
        "topic": "動物（一）",
        "coreSpelling": true,
        "example": "The cat naps on the mat."
      },
      {
        "word": "dog",
        "zh": "狗",
        "pos": "n.",
        "phonics": "d-o-g",
        "gradeBand": "低年級",
        "topic": "動物（一）",
        "coreSpelling": true,
        "example": "My dog runs to me."
      },
      {
        "word": "bird",
        "zh": "鳥",
        "pos": "n.",
        "phonics": "b-ir-d",
        "gradeBand": "低年級",
        "topic": "動物（一）",
        "coreSpelling": true,
        "example": "A bird sits in the tree."
      },
      {
        "word": "duck",
        "zh": "鴨子",
        "pos": "n.",
        "phonics": "d-u-ck",
        "gradeBand": "低年級",
        "topic": "動物（一）",
        "coreSpelling": true,
        "example": "The duck swims by."
      },
      {
        "word": "frog",
        "zh": "青蛙",
        "pos": "n.",
        "phonics": "fr-o-g",
        "gradeBand": "低年級",
        "topic": "動物（一）",
        "coreSpelling": true,
        "example": "A frog can jump."
      },
      {
        "word": "pig",
        "zh": "豬",
        "pos": "n.",
        "phonics": "p-i-g",
        "gradeBand": "低年級",
        "topic": "動物（一）",
        "coreSpelling": true,
        "example": "The pig is in the mud."
      },
      {
        "word": "cow",
        "zh": "乳牛",
        "pos": "n.",
        "phonics": "c-ow",
        "gradeBand": "低年級",
        "topic": "動物（一）",
        "coreSpelling": true,
        "example": "The cow eats grass."
      },
      {
        "word": "horse",
        "zh": "馬",
        "pos": "n.",
        "phonics": "h-or-se",
        "gradeBand": "低年級",
        "topic": "動物（一）",
        "coreSpelling": true,
        "example": "The horse is in the field."
      },
      {
        "word": "rabbit",
        "zh": "兔子",
        "pos": "n.",
        "phonics": "rab-bit",
        "gradeBand": "低年級",
        "topic": "動物（一）",
        "coreSpelling": true,
        "example": "The rabbit has long ears."
      },
      {
        "word": "sheep",
        "zh": "綿羊",
        "pos": "n.",
        "phonics": "sh-ee-p",
        "gradeBand": "低年級",
        "topic": "動物（一）",
        "coreSpelling": true,
        "example": "The sheep has soft wool."
      }
    ]
  },
  {
    "id": "tw-animals-2",
    "stage": "basic-300",
    "gradeBand": "中年級",
    "difficulty": "基礎",
    "topicId": "animals",
    "topic": "動物（二）",
    "topicGroup": "動物",
    "sourcePolicy": "moe-108-clean-room",
    "entries": [
      {
        "word": "bear",
        "zh": "熊",
        "pos": "n.",
        "phonics": "b-ear",
        "gradeBand": "中年級",
        "topic": "動物（二）",
        "coreSpelling": true,
        "example": "The bear is big and brown."
      },
      {
        "word": "lion",
        "zh": "獅子",
        "pos": "n.",
        "phonics": "li-on",
        "gradeBand": "中年級",
        "topic": "動物（二）",
        "coreSpelling": true,
        "example": "The lion rests under a tree."
      },
      {
        "word": "tiger",
        "zh": "老虎",
        "pos": "n.",
        "phonics": "ti-ger",
        "gradeBand": "中年級",
        "topic": "動物（二）",
        "coreSpelling": true,
        "example": "A tiger runs very fast."
      },
      {
        "word": "monkey",
        "zh": "猴子",
        "pos": "n.",
        "phonics": "mon-key",
        "gradeBand": "中年級",
        "topic": "動物（二）",
        "coreSpelling": true,
        "example": "The monkey climbs up high."
      },
      {
        "word": "elephant",
        "zh": "大象",
        "pos": "n.",
        "phonics": "el-e-phant",
        "gradeBand": "中年級",
        "topic": "動物（二）",
        "coreSpelling": true,
        "example": "The elephant has a long nose."
      },
      {
        "word": "zebra",
        "zh": "斑馬",
        "pos": "n.",
        "phonics": "ze-bra",
        "gradeBand": "中年級",
        "topic": "動物（二）",
        "coreSpelling": false,
        "example": "A zebra has black stripes."
      },
      {
        "word": "hen",
        "zh": "母雞",
        "pos": "n.",
        "phonics": "h-e-n",
        "gradeBand": "中年級",
        "topic": "動物（二）",
        "coreSpelling": true,
        "example": "The hen lays an egg."
      },
      {
        "word": "fox",
        "zh": "狐狸",
        "pos": "n.",
        "phonics": "f-o-x",
        "gradeBand": "中年級",
        "topic": "動物（二）",
        "coreSpelling": false,
        "example": "The fox hides in the grass."
      },
      {
        "word": "mouse",
        "zh": "老鼠",
        "pos": "n.",
        "phonics": "m-ouse",
        "gradeBand": "中年級",
        "topic": "動物（二）",
        "coreSpelling": true,
        "example": "A small mouse ran away."
      },
      {
        "word": "snake",
        "zh": "蛇",
        "pos": "n.",
        "phonics": "sn-ake",
        "gradeBand": "中年級",
        "topic": "動物（二）",
        "coreSpelling": false,
        "example": "The green snake is long."
      }
    ]
  },
  {
    "id": "tw-animals-3",
    "stage": "basic-300",
    "gradeBand": "高年級",
    "difficulty": "基礎",
    "topicId": "animals",
    "topic": "動物（三）",
    "topicGroup": "動物",
    "sourcePolicy": "moe-108-clean-room",
    "entries": [
      {
        "word": "bee",
        "zh": "蜜蜂",
        "pos": "n.",
        "phonics": "b-ee",
        "gradeBand": "高年級",
        "topic": "動物（三）",
        "coreSpelling": true,
        "example": "A bee flies near the flower."
      },
      {
        "word": "ant",
        "zh": "螞蟻",
        "pos": "n.",
        "phonics": "a-n-t",
        "gradeBand": "高年級",
        "topic": "動物（三）",
        "coreSpelling": true,
        "example": "The ant carries a crumb."
      },
      {
        "word": "butterfly",
        "zh": "蝴蝶",
        "pos": "n.",
        "phonics": "but-ter-fly",
        "gradeBand": "高年級",
        "topic": "動物（三）",
        "coreSpelling": false,
        "example": "A butterfly lands on a leaf."
      },
      {
        "word": "turtle",
        "zh": "烏龜",
        "pos": "n.",
        "phonics": "tur-tle",
        "gradeBand": "高年級",
        "topic": "動物（三）",
        "coreSpelling": false,
        "example": "The turtle walks slowly."
      },
      {
        "word": "bat",
        "zh": "蝙蝠",
        "pos": "n.",
        "phonics": "b-a-t",
        "gradeBand": "高年級",
        "topic": "動物（三）",
        "coreSpelling": false,
        "example": "A bat flies at night."
      },
      {
        "word": "spider",
        "zh": "蜘蛛",
        "pos": "n.",
        "phonics": "spi-der",
        "gradeBand": "高年級",
        "topic": "動物（三）",
        "coreSpelling": false,
        "example": "The spider spins a web."
      },
      {
        "word": "goat",
        "zh": "山羊",
        "pos": "n.",
        "phonics": "g-oat",
        "gradeBand": "高年級",
        "topic": "動物（三）",
        "coreSpelling": false,
        "example": "The goat stands on the hill."
      },
      {
        "word": "pet",
        "zh": "寵物",
        "pos": "n.",
        "phonics": "p-e-t",
        "gradeBand": "高年級",
        "topic": "動物（三）",
        "coreSpelling": true,
        "example": "She takes care of her pet."
      },
      {
        "word": "animal",
        "zh": "動物",
        "pos": "n.",
        "phonics": "an-i-mal",
        "gradeBand": "高年級",
        "topic": "動物（三）",
        "coreSpelling": true,
        "example": "We see many animals at the zoo."
      },
      {
        "word": "tail",
        "zh": "尾巴",
        "pos": "n.",
        "phonics": "t-ail",
        "gradeBand": "高年級",
        "topic": "動物（三）",
        "coreSpelling": false,
        "example": "The dog wags its tail."
      }
    ]
  },
  {
    "id": "tw-family-1",
    "stage": "basic-300",
    "gradeBand": "低年級",
    "difficulty": "基礎",
    "topicId": "family-people",
    "topic": "家庭與人物（一）",
    "topicGroup": "家庭與人物",
    "sourcePolicy": "moe-108-clean-room",
    "entries": [
      {
        "word": "father",
        "zh": "爸爸",
        "pos": "n.",
        "phonics": "fa-ther",
        "gradeBand": "低年級",
        "topic": "家庭與人物（一）",
        "coreSpelling": true,
        "example": "My father cooks dinner."
      },
      {
        "word": "mother",
        "zh": "媽媽",
        "pos": "n.",
        "phonics": "moth-er",
        "gradeBand": "低年級",
        "topic": "家庭與人物（一）",
        "coreSpelling": true,
        "example": "My mother reads with me."
      },
      {
        "word": "brother",
        "zh": "兄弟",
        "pos": "n.",
        "phonics": "broth-er",
        "gradeBand": "低年級",
        "topic": "家庭與人物（一）",
        "coreSpelling": true,
        "example": "My brother plays ball."
      },
      {
        "word": "sister",
        "zh": "姊妹",
        "pos": "n.",
        "phonics": "sis-ter",
        "gradeBand": "低年級",
        "topic": "家庭與人物（一）",
        "coreSpelling": true,
        "example": "My sister draws a tree."
      },
      {
        "word": "baby",
        "zh": "寶寶",
        "pos": "n.",
        "phonics": "ba-by",
        "gradeBand": "低年級",
        "topic": "家庭與人物（一）",
        "coreSpelling": true,
        "example": "The baby smiles at us."
      },
      {
        "word": "boy",
        "zh": "男孩",
        "pos": "n.",
        "phonics": "b-oy",
        "gradeBand": "低年級",
        "topic": "家庭與人物（一）",
        "coreSpelling": true,
        "example": "The boy rides a bike."
      },
      {
        "word": "girl",
        "zh": "女孩",
        "pos": "n.",
        "phonics": "g-irl",
        "gradeBand": "低年級",
        "topic": "家庭與人物（一）",
        "coreSpelling": true,
        "example": "The girl sings a song."
      },
      {
        "word": "man",
        "zh": "男人",
        "pos": "n.",
        "phonics": "m-a-n",
        "gradeBand": "低年級",
        "topic": "家庭與人物（一）",
        "coreSpelling": true,
        "example": "The tall man waves hello."
      },
      {
        "word": "woman",
        "zh": "女人",
        "pos": "n.",
        "phonics": "wom-an",
        "gradeBand": "低年級",
        "topic": "家庭與人物（一）",
        "coreSpelling": true,
        "example": "The woman carries a bag."
      },
      {
        "word": "family",
        "zh": "家庭",
        "pos": "n.",
        "phonics": "fam-i-ly",
        "gradeBand": "低年級",
        "topic": "家庭與人物（一）",
        "coreSpelling": true,
        "example": "My family walks in the park."
      }
    ]
  },
  {
    "id": "tw-family-2",
    "stage": "basic-300",
    "gradeBand": "中年級",
    "difficulty": "基礎",
    "topicId": "family-people",
    "topic": "家庭與人物（二）",
    "topicGroup": "家庭與人物",
    "sourcePolicy": "moe-108-clean-room",
    "entries": [
      {
        "word": "grandfather",
        "zh": "祖父",
        "pos": "n.",
        "phonics": "grand-fa-ther",
        "gradeBand": "中年級",
        "topic": "家庭與人物（二）",
        "coreSpelling": false,
        "example": "My grandfather waters the plants."
      },
      {
        "word": "grandmother",
        "zh": "祖母",
        "pos": "n.",
        "phonics": "grand-moth-er",
        "gradeBand": "中年級",
        "topic": "家庭與人物（二）",
        "coreSpelling": false,
        "example": "My grandmother tells a story."
      },
      {
        "word": "uncle",
        "zh": "叔叔",
        "pos": "n.",
        "phonics": "un-cle",
        "gradeBand": "中年級",
        "topic": "家庭與人物（二）",
        "coreSpelling": true,
        "example": "My uncle visits on Sunday."
      },
      {
        "word": "aunt",
        "zh": "阿姨",
        "pos": "n.",
        "phonics": "aunt",
        "gradeBand": "中年級",
        "topic": "家庭與人物（二）",
        "coreSpelling": true,
        "example": "My aunt bakes good pies."
      },
      {
        "word": "cousin",
        "zh": "堂表親",
        "pos": "n.",
        "phonics": "cous-in",
        "gradeBand": "中年級",
        "topic": "家庭與人物（二）",
        "coreSpelling": false,
        "example": "My cousin lives nearby."
      },
      {
        "word": "friend",
        "zh": "朋友",
        "pos": "n.",
        "phonics": "fr-iend",
        "gradeBand": "中年級",
        "topic": "家庭與人物（二）",
        "coreSpelling": true,
        "example": "She is my good friend."
      },
      {
        "word": "child",
        "zh": "小孩",
        "pos": "n.",
        "phonics": "ch-ild",
        "gradeBand": "中年級",
        "topic": "家庭與人物（二）",
        "coreSpelling": true,
        "example": "The child opens the book."
      },
      {
        "word": "kid",
        "zh": "孩子",
        "pos": "n.",
        "phonics": "k-i-d",
        "gradeBand": "中年級",
        "topic": "家庭與人物（二）",
        "coreSpelling": true,
        "example": "Each kid gets a sticker."
      },
      {
        "word": "people",
        "zh": "人們",
        "pos": "n.",
        "phonics": "peo-ple",
        "gradeBand": "中年級",
        "topic": "家庭與人物（二）",
        "coreSpelling": true,
        "example": "Many people walk here."
      },
      {
        "word": "person",
        "zh": "人",
        "pos": "n.",
        "phonics": "per-son",
        "gradeBand": "中年級",
        "topic": "家庭與人物（二）",
        "coreSpelling": false,
        "example": "He is a kind person."
      }
    ]
  },
  {
    "id": "tw-school-1",
    "stage": "basic-300",
    "gradeBand": "低年級",
    "difficulty": "基礎",
    "topicId": "school-stationery",
    "topic": "學校與文具（一）",
    "topicGroup": "學校與文具",
    "sourcePolicy": "moe-108-clean-room",
    "entries": [
      {
        "word": "school",
        "zh": "學校",
        "pos": "n.",
        "phonics": "sch-ool",
        "gradeBand": "低年級",
        "topic": "學校與文具（一）",
        "coreSpelling": true,
        "example": "I walk to school every day."
      },
      {
        "word": "teacher",
        "zh": "老師",
        "pos": "n.",
        "phonics": "teach-er",
        "gradeBand": "低年級",
        "topic": "學校與文具（一）",
        "coreSpelling": true,
        "example": "Our teacher smiles in class."
      },
      {
        "word": "student",
        "zh": "學生",
        "pos": "n.",
        "phonics": "stu-dent",
        "gradeBand": "低年級",
        "topic": "學校與文具（一）",
        "coreSpelling": true,
        "example": "The student raises a hand."
      },
      {
        "word": "class",
        "zh": "班級",
        "pos": "n.",
        "phonics": "cl-ass",
        "gradeBand": "低年級",
        "topic": "學校與文具（一）",
        "coreSpelling": true,
        "example": "Our class starts at eight."
      },
      {
        "word": "book",
        "zh": "書",
        "pos": "n.",
        "phonics": "b-ook",
        "gradeBand": "低年級",
        "topic": "學校與文具（一）",
        "coreSpelling": true,
        "example": "I open my story book."
      },
      {
        "word": "pen",
        "zh": "筆",
        "pos": "n.",
        "phonics": "p-e-n",
        "gradeBand": "低年級",
        "topic": "學校與文具（一）",
        "coreSpelling": true,
        "example": "I write with a blue pen."
      },
      {
        "word": "pencil",
        "zh": "鉛筆",
        "pos": "n.",
        "phonics": "pen-cil",
        "gradeBand": "低年級",
        "topic": "學校與文具（一）",
        "coreSpelling": true,
        "example": "Please pass the pencil."
      },
      {
        "word": "ruler",
        "zh": "尺",
        "pos": "n.",
        "phonics": "ru-ler",
        "gradeBand": "低年級",
        "topic": "學校與文具（一）",
        "coreSpelling": true,
        "example": "Use a ruler to draw a line."
      },
      {
        "word": "eraser",
        "zh": "橡皮擦",
        "pos": "n.",
        "phonics": "e-ra-ser",
        "gradeBand": "低年級",
        "topic": "學校與文具（一）",
        "coreSpelling": true,
        "example": "I need an eraser."
      },
      {
        "word": "bag",
        "zh": "書包",
        "pos": "n.",
        "phonics": "b-a-g",
        "gradeBand": "低年級",
        "topic": "學校與文具（一）",
        "coreSpelling": true,
        "example": "Put the book in your bag."
      }
    ]
  },
  {
    "id": "tw-school-2",
    "stage": "basic-300",
    "gradeBand": "中年級",
    "difficulty": "基礎",
    "topicId": "school-stationery",
    "topic": "學校與文具（二）",
    "topicGroup": "學校與文具",
    "sourcePolicy": "moe-108-clean-room",
    "entries": [
      {
        "word": "desk",
        "zh": "書桌",
        "pos": "n.",
        "phonics": "d-e-sk",
        "gradeBand": "中年級",
        "topic": "學校與文具（二）",
        "coreSpelling": true,
        "example": "My notebook is on the desk."
      },
      {
        "word": "chair",
        "zh": "椅子",
        "pos": "n.",
        "phonics": "ch-air",
        "gradeBand": "中年級",
        "topic": "學校與文具（二）",
        "coreSpelling": true,
        "example": "Push your chair in."
      },
      {
        "word": "classroom",
        "zh": "教室",
        "pos": "n.",
        "phonics": "class-room",
        "gradeBand": "中年級",
        "topic": "學校與文具（二）",
        "coreSpelling": true,
        "example": "The classroom is bright."
      },
      {
        "word": "blackboard",
        "zh": "黑板",
        "pos": "n.",
        "phonics": "black-board",
        "gradeBand": "中年級",
        "topic": "學校與文具（二）",
        "coreSpelling": false,
        "example": "Look at the blackboard."
      },
      {
        "word": "chalk",
        "zh": "粉筆",
        "pos": "n.",
        "phonics": "ch-alk",
        "gradeBand": "中年級",
        "topic": "學校與文具（二）",
        "coreSpelling": false,
        "example": "The teacher holds white chalk."
      },
      {
        "word": "paper",
        "zh": "紙",
        "pos": "n.",
        "phonics": "pa-per",
        "gradeBand": "中年級",
        "topic": "學校與文具（二）",
        "coreSpelling": true,
        "example": "Fold the paper in half."
      },
      {
        "word": "notebook",
        "zh": "筆記本",
        "pos": "n.",
        "phonics": "note-book",
        "gradeBand": "中年級",
        "topic": "學校與文具（二）",
        "coreSpelling": false,
        "example": "Write the words in your notebook."
      },
      {
        "word": "marker",
        "zh": "彩色筆",
        "pos": "n.",
        "phonics": "mar-ker",
        "gradeBand": "中年級",
        "topic": "學校與文具（二）",
        "coreSpelling": false,
        "example": "I draw with a green marker."
      },
      {
        "word": "glue",
        "zh": "膠水",
        "pos": "n.",
        "phonics": "gl-ue",
        "gradeBand": "中年級",
        "topic": "學校與文具（二）",
        "coreSpelling": false,
        "example": "Use glue for the craft."
      },
      {
        "word": "tape",
        "zh": "膠帶",
        "pos": "n.",
        "phonics": "t-ape",
        "gradeBand": "中年級",
        "topic": "學校與文具（二）",
        "coreSpelling": false,
        "example": "Cut a piece of tape."
      }
    ]
  },
  {
    "id": "tw-school-3",
    "stage": "basic-300",
    "gradeBand": "高年級",
    "difficulty": "基礎",
    "topicId": "school-stationery",
    "topic": "學校與文具（三）",
    "topicGroup": "學校與文具",
    "sourcePolicy": "moe-108-clean-room",
    "entries": [
      {
        "word": "homework",
        "zh": "回家作業",
        "pos": "n.",
        "phonics": "home-work",
        "gradeBand": "高年級",
        "topic": "學校與文具（三）",
        "coreSpelling": true,
        "example": "I finish my homework first."
      },
      {
        "word": "test",
        "zh": "測驗",
        "pos": "n.",
        "phonics": "t-e-st",
        "gradeBand": "高年級",
        "topic": "學校與文具（三）",
        "coreSpelling": true,
        "example": "We have a math test today."
      },
      {
        "word": "quiz",
        "zh": "小考",
        "pos": "n.",
        "phonics": "qu-iz",
        "gradeBand": "高年級",
        "topic": "學校與文具（三）",
        "coreSpelling": false,
        "example": "The spelling quiz is short."
      },
      {
        "word": "grade",
        "zh": "年級",
        "pos": "n.",
        "phonics": "gr-ade",
        "gradeBand": "高年級",
        "topic": "學校與文具（三）",
        "coreSpelling": false,
        "example": "She is in the fifth grade."
      },
      {
        "word": "lesson",
        "zh": "課",
        "pos": "n.",
        "phonics": "les-son",
        "gradeBand": "高年級",
        "topic": "學校與文具（三）",
        "coreSpelling": false,
        "example": "Today we read lesson two."
      },
      {
        "word": "math",
        "zh": "數學",
        "pos": "n.",
        "phonics": "m-a-th",
        "gradeBand": "高年級",
        "topic": "學校與文具（三）",
        "coreSpelling": true,
        "example": "Math helps us count."
      },
      {
        "word": "music",
        "zh": "音樂",
        "pos": "n.",
        "phonics": "mu-sic",
        "gradeBand": "高年級",
        "topic": "學校與文具（三）",
        "coreSpelling": true,
        "example": "We sing in music class."
      },
      {
        "word": "art",
        "zh": "美術",
        "pos": "n.",
        "phonics": "ar-t",
        "gradeBand": "高年級",
        "topic": "學校與文具（三）",
        "coreSpelling": true,
        "example": "He paints in art class."
      },
      {
        "word": "library",
        "zh": "圖書館",
        "pos": "n.",
        "phonics": "li-brar-y",
        "gradeBand": "高年級",
        "topic": "學校與文具（三）",
        "coreSpelling": true,
        "example": "Be quiet in the library."
      },
      {
        "word": "classmate",
        "zh": "同學",
        "pos": "n.",
        "phonics": "class-mate",
        "gradeBand": "高年級",
        "topic": "學校與文具（三）",
        "coreSpelling": false,
        "example": "My classmate helps me."
      }
    ]
  },
  {
    "id": "tw-colors-1",
    "stage": "basic-300",
    "gradeBand": "低年級",
    "difficulty": "基礎",
    "topicId": "colors-shapes",
    "topic": "顏色與形狀（一）",
    "topicGroup": "顏色與形狀",
    "sourcePolicy": "moe-108-clean-room",
    "entries": [
      {
        "word": "red",
        "zh": "紅色",
        "pos": "adj.",
        "phonics": "r-e-d",
        "gradeBand": "低年級",
        "topic": "顏色與形狀（一）",
        "coreSpelling": true,
        "example": "The flower is red."
      },
      {
        "word": "blue",
        "zh": "藍色",
        "pos": "adj.",
        "phonics": "bl-ue",
        "gradeBand": "低年級",
        "topic": "顏色與形狀（一）",
        "coreSpelling": true,
        "example": "The sky looks blue."
      },
      {
        "word": "green",
        "zh": "綠色",
        "pos": "adj.",
        "phonics": "gr-een",
        "gradeBand": "低年級",
        "topic": "顏色與形狀（一）",
        "coreSpelling": true,
        "example": "The grass is green."
      },
      {
        "word": "yellow",
        "zh": "黃色",
        "pos": "adj.",
        "phonics": "yel-low",
        "gradeBand": "低年級",
        "topic": "顏色與形狀（一）",
        "coreSpelling": true,
        "example": "The star is yellow."
      },
      {
        "word": "black",
        "zh": "黑色",
        "pos": "adj.",
        "phonics": "bl-ack",
        "gradeBand": "低年級",
        "topic": "顏色與形狀（一）",
        "coreSpelling": true,
        "example": "My shoes are black."
      },
      {
        "word": "white",
        "zh": "白色",
        "pos": "adj.",
        "phonics": "wh-ite",
        "gradeBand": "低年級",
        "topic": "顏色與形狀（一）",
        "coreSpelling": true,
        "example": "The cloud is white."
      },
      {
        "word": "pink",
        "zh": "粉紅色",
        "pos": "adj.",
        "phonics": "p-ink",
        "gradeBand": "低年級",
        "topic": "顏色與形狀（一）",
        "coreSpelling": true,
        "example": "She wears a pink hat."
      },
      {
        "word": "brown",
        "zh": "棕色",
        "pos": "adj.",
        "phonics": "br-own",
        "gradeBand": "低年級",
        "topic": "顏色與形狀（一）",
        "coreSpelling": true,
        "example": "The box is brown."
      },
      {
        "word": "purple",
        "zh": "紫色",
        "pos": "adj.",
        "phonics": "pur-ple",
        "gradeBand": "低年級",
        "topic": "顏色與形狀（一）",
        "coreSpelling": false,
        "example": "He likes purple grapes."
      },
      {
        "word": "gray",
        "zh": "灰色",
        "pos": "adj.",
        "phonics": "gr-ay",
        "gradeBand": "低年級",
        "topic": "顏色與形狀（一）",
        "coreSpelling": false,
        "example": "The rainy sky is gray."
      }
    ]
  },
  {
    "id": "tw-colors-2",
    "stage": "basic-300",
    "gradeBand": "中年級",
    "difficulty": "基礎",
    "topicId": "colors-shapes",
    "topic": "顏色與形狀（二）",
    "topicGroup": "顏色與形狀",
    "sourcePolicy": "moe-108-clean-room",
    "entries": [
      {
        "word": "color",
        "zh": "顏色",
        "pos": "n.",
        "phonics": "col-or",
        "gradeBand": "中年級",
        "topic": "顏色與形狀（二）",
        "coreSpelling": true,
        "example": "What color do you like?"
      },
      {
        "word": "circle",
        "zh": "圓形",
        "pos": "n.",
        "phonics": "cir-cle",
        "gradeBand": "中年級",
        "topic": "顏色與形狀（二）",
        "coreSpelling": true,
        "example": "Draw a big circle."
      },
      {
        "word": "square",
        "zh": "正方形",
        "pos": "n.",
        "phonics": "squ-are",
        "gradeBand": "中年級",
        "topic": "顏色與形狀（二）",
        "coreSpelling": false,
        "example": "This card is a square."
      },
      {
        "word": "bright",
        "zh": "明亮的",
        "pos": "adj.",
        "phonics": "br-ight",
        "gradeBand": "中年級",
        "topic": "顏色與形狀（二）",
        "coreSpelling": false,
        "example": "The room looks bright."
      },
      {
        "word": "line",
        "zh": "線條",
        "pos": "n.",
        "phonics": "l-ine",
        "gradeBand": "中年級",
        "topic": "顏色與形狀（二）",
        "coreSpelling": true,
        "example": "Stand in a straight line."
      },
      {
        "word": "dot",
        "zh": "圓點",
        "pos": "n.",
        "phonics": "d-o-t",
        "gradeBand": "中年級",
        "topic": "顏色與形狀（二）",
        "coreSpelling": false,
        "example": "Put a dot at the end."
      },
      {
        "word": "star",
        "zh": "星星",
        "pos": "n.",
        "phonics": "st-ar",
        "gradeBand": "中年級",
        "topic": "顏色與形狀（二）",
        "coreSpelling": true,
        "example": "I see a bright star."
      },
      {
        "word": "heart",
        "zh": "愛心",
        "pos": "n.",
        "phonics": "h-eart",
        "gradeBand": "中年級",
        "topic": "顏色與形狀（二）",
        "coreSpelling": true,
        "example": "She draws a red heart."
      },
      {
        "word": "shape",
        "zh": "形狀",
        "pos": "n.",
        "phonics": "sh-ape",
        "gradeBand": "中年級",
        "topic": "顏色與形狀（二）",
        "coreSpelling": false,
        "example": "Name the shape on the board."
      },
      {
        "word": "round",
        "zh": "圓的",
        "pos": "adj.",
        "phonics": "r-ound",
        "gradeBand": "中年級",
        "topic": "顏色與形狀（二）",
        "coreSpelling": false,
        "example": "The ball is round."
      }
    ]
  },
  {
    "id": "tw-numbers-1",
    "stage": "basic-300",
    "gradeBand": "低年級",
    "difficulty": "基礎",
    "topicId": "numbers-time",
    "topic": "數字與時間（一）",
    "topicGroup": "數字與時間",
    "sourcePolicy": "moe-108-clean-room",
    "entries": [
      {
        "word": "one",
        "zh": "一",
        "pos": "n.",
        "phonics": "one",
        "gradeBand": "低年級",
        "topic": "數字與時間（一）",
        "coreSpelling": true,
        "example": "I have one book."
      },
      {
        "word": "two",
        "zh": "二",
        "pos": "n.",
        "phonics": "two",
        "gradeBand": "低年級",
        "topic": "數字與時間（一）",
        "coreSpelling": true,
        "example": "There are two cups."
      },
      {
        "word": "three",
        "zh": "三",
        "pos": "n.",
        "phonics": "thr-ee",
        "gradeBand": "低年級",
        "topic": "數字與時間（一）",
        "coreSpelling": true,
        "example": "Count to three."
      },
      {
        "word": "four",
        "zh": "四",
        "pos": "n.",
        "phonics": "f-our",
        "gradeBand": "低年級",
        "topic": "數字與時間（一）",
        "coreSpelling": true,
        "example": "A table has four legs."
      },
      {
        "word": "five",
        "zh": "五",
        "pos": "n.",
        "phonics": "f-ive",
        "gradeBand": "低年級",
        "topic": "數字與時間（一）",
        "coreSpelling": true,
        "example": "Give me five."
      },
      {
        "word": "six",
        "zh": "六",
        "pos": "n.",
        "phonics": "s-i-x",
        "gradeBand": "低年級",
        "topic": "數字與時間（一）",
        "coreSpelling": true,
        "example": "I wake up at six."
      },
      {
        "word": "seven",
        "zh": "七",
        "pos": "n.",
        "phonics": "sev-en",
        "gradeBand": "低年級",
        "topic": "數字與時間（一）",
        "coreSpelling": true,
        "example": "Seven days make a week."
      },
      {
        "word": "eight",
        "zh": "八",
        "pos": "n.",
        "phonics": "eight",
        "gradeBand": "低年級",
        "topic": "數字與時間（一）",
        "coreSpelling": true,
        "example": "School begins at eight."
      },
      {
        "word": "nine",
        "zh": "九",
        "pos": "n.",
        "phonics": "n-ine",
        "gradeBand": "低年級",
        "topic": "數字與時間（一）",
        "coreSpelling": true,
        "example": "She is nine years old."
      },
      {
        "word": "ten",
        "zh": "十",
        "pos": "n.",
        "phonics": "t-e-n",
        "gradeBand": "低年級",
        "topic": "數字與時間（一）",
        "coreSpelling": true,
        "example": "I have ten fingers."
      }
    ]
  },
  {
    "id": "tw-numbers-2",
    "stage": "basic-300",
    "gradeBand": "中年級",
    "difficulty": "基礎",
    "topicId": "numbers-time",
    "topic": "數字與時間（二）",
    "topicGroup": "數字與時間",
    "sourcePolicy": "moe-108-clean-room",
    "entries": [
      {
        "word": "zero",
        "zh": "零",
        "pos": "n.",
        "phonics": "ze-ro",
        "gradeBand": "中年級",
        "topic": "數字與時間（二）",
        "coreSpelling": false,
        "example": "Start counting from zero."
      },
      {
        "word": "eleven",
        "zh": "十一",
        "pos": "n.",
        "phonics": "e-lev-en",
        "gradeBand": "中年級",
        "topic": "數字與時間（二）",
        "coreSpelling": false,
        "example": "It is eleven o'clock."
      },
      {
        "word": "twelve",
        "zh": "十二",
        "pos": "n.",
        "phonics": "tw-elve",
        "gradeBand": "中年級",
        "topic": "數字與時間（二）",
        "coreSpelling": false,
        "example": "We eat lunch at twelve."
      },
      {
        "word": "twenty",
        "zh": "二十",
        "pos": "n.",
        "phonics": "twen-ty",
        "gradeBand": "中年級",
        "topic": "數字與時間（二）",
        "coreSpelling": false,
        "example": "There are twenty chairs."
      },
      {
        "word": "hundred",
        "zh": "百",
        "pos": "n.",
        "phonics": "hun-dred",
        "gradeBand": "中年級",
        "topic": "數字與時間（二）",
        "coreSpelling": false,
        "example": "One hundred is a big number."
      },
      {
        "word": "day",
        "zh": "天",
        "pos": "n.",
        "phonics": "d-ay",
        "gradeBand": "中年級",
        "topic": "數字與時間（二）",
        "coreSpelling": true,
        "example": "Have a nice day."
      },
      {
        "word": "week",
        "zh": "星期",
        "pos": "n.",
        "phonics": "w-eek",
        "gradeBand": "中年級",
        "topic": "數字與時間（二）",
        "coreSpelling": true,
        "example": "We swim twice a week."
      },
      {
        "word": "month",
        "zh": "月份",
        "pos": "n.",
        "phonics": "m-onth",
        "gradeBand": "中年級",
        "topic": "數字與時間（二）",
        "coreSpelling": true,
        "example": "May is my favorite month."
      },
      {
        "word": "year",
        "zh": "年",
        "pos": "n.",
        "phonics": "y-ear",
        "gradeBand": "中年級",
        "topic": "數字與時間（二）",
        "coreSpelling": true,
        "example": "Happy new year."
      },
      {
        "word": "time",
        "zh": "時間",
        "pos": "n.",
        "phonics": "t-ime",
        "gradeBand": "中年級",
        "topic": "數字與時間（二）",
        "coreSpelling": true,
        "example": "What time is it now?"
      }
    ]
  },
  {
    "id": "tw-numbers-3",
    "stage": "basic-300",
    "gradeBand": "高年級",
    "difficulty": "基礎",
    "topicId": "numbers-time",
    "topic": "數字與時間（三）",
    "topicGroup": "數字與時間",
    "sourcePolicy": "moe-108-clean-room",
    "entries": [
      {
        "word": "morning",
        "zh": "早上",
        "pos": "n.",
        "phonics": "mor-ning",
        "gradeBand": "高年級",
        "topic": "數字與時間（三）",
        "coreSpelling": true,
        "example": "I brush my teeth in the morning."
      },
      {
        "word": "afternoon",
        "zh": "下午",
        "pos": "n.",
        "phonics": "af-ter-noon",
        "gradeBand": "高年級",
        "topic": "數字與時間（三）",
        "coreSpelling": true,
        "example": "We play games in the afternoon."
      },
      {
        "word": "evening",
        "zh": "傍晚",
        "pos": "n.",
        "phonics": "eve-ning",
        "gradeBand": "高年級",
        "topic": "數字與時間（三）",
        "coreSpelling": false,
        "example": "We walk the dog in the evening."
      },
      {
        "word": "night",
        "zh": "夜晚",
        "pos": "n.",
        "phonics": "n-ight",
        "gradeBand": "高年級",
        "topic": "數字與時間（三）",
        "coreSpelling": true,
        "example": "Good night, everyone."
      },
      {
        "word": "today",
        "zh": "今天",
        "pos": "n.",
        "phonics": "to-day",
        "gradeBand": "高年級",
        "topic": "數字與時間（三）",
        "coreSpelling": true,
        "example": "Today is sunny."
      },
      {
        "word": "tomorrow",
        "zh": "明天",
        "pos": "n.",
        "phonics": "to-mor-row",
        "gradeBand": "高年級",
        "topic": "數字與時間（三）",
        "coreSpelling": true,
        "example": "See you tomorrow."
      },
      {
        "word": "yesterday",
        "zh": "昨天",
        "pos": "n.",
        "phonics": "yes-ter-day",
        "gradeBand": "高年級",
        "topic": "數字與時間（三）",
        "coreSpelling": false,
        "example": "It rained yesterday."
      },
      {
        "word": "hour",
        "zh": "小時",
        "pos": "n.",
        "phonics": "h-our",
        "gradeBand": "高年級",
        "topic": "數字與時間（三）",
        "coreSpelling": false,
        "example": "We read for one hour."
      },
      {
        "word": "minute",
        "zh": "分鐘",
        "pos": "n.",
        "phonics": "min-ute",
        "gradeBand": "高年級",
        "topic": "數字與時間（三）",
        "coreSpelling": false,
        "example": "Wait one minute, please."
      },
      {
        "word": "clock",
        "zh": "時鐘",
        "pos": "n.",
        "phonics": "cl-ock",
        "gradeBand": "高年級",
        "topic": "數字與時間（三）",
        "coreSpelling": true,
        "example": "The clock is on the wall."
      }
    ]
  },
  {
    "id": "tw-clothes-1",
    "stage": "basic-300",
    "gradeBand": "低年級",
    "difficulty": "基礎",
    "topicId": "clothes-accessories",
    "topic": "衣物與配件（一）",
    "topicGroup": "衣物與配件",
    "sourcePolicy": "moe-108-clean-room",
    "entries": [
      {
        "word": "hat",
        "zh": "帽子",
        "pos": "n.",
        "phonics": "h-a-t",
        "gradeBand": "低年級",
        "topic": "衣物與配件（一）",
        "coreSpelling": true,
        "example": "Put on your sun hat."
      },
      {
        "word": "cap",
        "zh": "鴨舌帽",
        "pos": "n.",
        "phonics": "c-a-p",
        "gradeBand": "低年級",
        "topic": "衣物與配件（一）",
        "coreSpelling": true,
        "example": "He wears a blue cap."
      },
      {
        "word": "shirt",
        "zh": "襯衫",
        "pos": "n.",
        "phonics": "sh-irt",
        "gradeBand": "低年級",
        "topic": "衣物與配件（一）",
        "coreSpelling": true,
        "example": "My shirt is clean."
      },
      {
        "word": "coat",
        "zh": "外套",
        "pos": "n.",
        "phonics": "c-oat",
        "gradeBand": "低年級",
        "topic": "衣物與配件（一）",
        "coreSpelling": true,
        "example": "Take a coat outside."
      },
      {
        "word": "dress",
        "zh": "洋裝",
        "pos": "n.",
        "phonics": "dr-ess",
        "gradeBand": "低年級",
        "topic": "衣物與配件（一）",
        "coreSpelling": true,
        "example": "Her dress has flowers."
      },
      {
        "word": "skirt",
        "zh": "裙子",
        "pos": "n.",
        "phonics": "sk-irt",
        "gradeBand": "低年級",
        "topic": "衣物與配件（一）",
        "coreSpelling": true,
        "example": "The skirt is light blue."
      },
      {
        "word": "pants",
        "zh": "長褲",
        "pos": "n.",
        "phonics": "p-ants",
        "gradeBand": "低年級",
        "topic": "衣物與配件（一）",
        "coreSpelling": true,
        "example": "He wears warm pants."
      },
      {
        "word": "shorts",
        "zh": "短褲",
        "pos": "n.",
        "phonics": "sh-orts",
        "gradeBand": "低年級",
        "topic": "衣物與配件（一）",
        "coreSpelling": false,
        "example": "I wear shorts in summer."
      },
      {
        "word": "shoe",
        "zh": "鞋子",
        "pos": "n.",
        "phonics": "sh-oe",
        "gradeBand": "低年級",
        "topic": "衣物與配件（一）",
        "coreSpelling": true,
        "example": "Tie your shoe lace."
      },
      {
        "word": "socks",
        "zh": "襪子",
        "pos": "n.",
        "phonics": "s-ocks",
        "gradeBand": "低年級",
        "topic": "衣物與配件（一）",
        "coreSpelling": true,
        "example": "Put on your clean socks."
      }
    ]
  },
  {
    "id": "tw-clothes-2",
    "stage": "basic-300",
    "gradeBand": "中年級",
    "difficulty": "基礎",
    "topicId": "clothes-accessories",
    "topic": "衣物與配件（二）",
    "topicGroup": "衣物與配件",
    "sourcePolicy": "moe-108-clean-room",
    "entries": [
      {
        "word": "jacket",
        "zh": "夾克",
        "pos": "n.",
        "phonics": "jack-et",
        "gradeBand": "中年級",
        "topic": "衣物與配件（二）",
        "coreSpelling": true,
        "example": "Zip up your jacket."
      },
      {
        "word": "sweater",
        "zh": "毛衣",
        "pos": "n.",
        "phonics": "sweat-er",
        "gradeBand": "中年級",
        "topic": "衣物與配件（二）",
        "coreSpelling": false,
        "example": "This sweater feels warm."
      },
      {
        "word": "jeans",
        "zh": "牛仔褲",
        "pos": "n.",
        "phonics": "j-eans",
        "gradeBand": "中年級",
        "topic": "衣物與配件（二）",
        "coreSpelling": false,
        "example": "She wears blue jeans."
      },
      {
        "word": "uniform",
        "zh": "制服",
        "pos": "n.",
        "phonics": "u-ni-form",
        "gradeBand": "中年級",
        "topic": "衣物與配件（二）",
        "coreSpelling": false,
        "example": "Students wear a school uniform."
      },
      {
        "word": "glasses",
        "zh": "眼鏡",
        "pos": "n.",
        "phonics": "glass-es",
        "gradeBand": "中年級",
        "topic": "衣物與配件（二）",
        "coreSpelling": true,
        "example": "Grandpa wears glasses."
      },
      {
        "word": "watch",
        "zh": "手錶",
        "pos": "n.",
        "phonics": "w-atch",
        "gradeBand": "中年級",
        "topic": "衣物與配件（二）",
        "coreSpelling": true,
        "example": "Check the time on your watch."
      },
      {
        "word": "belt",
        "zh": "皮帶",
        "pos": "n.",
        "phonics": "b-elt",
        "gradeBand": "中年級",
        "topic": "衣物與配件（二）",
        "coreSpelling": false,
        "example": "He buckles his belt."
      },
      {
        "word": "glove",
        "zh": "手套",
        "pos": "n.",
        "phonics": "gl-ove",
        "gradeBand": "中年級",
        "topic": "衣物與配件（二）",
        "coreSpelling": false,
        "example": "Wear a glove in winter."
      },
      {
        "word": "umbrella",
        "zh": "雨傘",
        "pos": "n.",
        "phonics": "um-brel-la",
        "gradeBand": "中年級",
        "topic": "衣物與配件（二）",
        "coreSpelling": true,
        "example": "Bring an umbrella today."
      },
      {
        "word": "pocket",
        "zh": "口袋",
        "pos": "n.",
        "phonics": "pock-et",
        "gradeBand": "中年級",
        "topic": "衣物與配件（二）",
        "coreSpelling": false,
        "example": "Put the key in your pocket."
      }
    ]
  },
  {
    "id": "tw-weather-1",
    "stage": "basic-300",
    "gradeBand": "低年級",
    "difficulty": "基礎",
    "topicId": "weather-seasons",
    "topic": "天氣與季節（一）",
    "topicGroup": "天氣與季節",
    "sourcePolicy": "moe-108-clean-room",
    "entries": [
      {
        "word": "sun",
        "zh": "太陽",
        "pos": "n.",
        "phonics": "s-u-n",
        "gradeBand": "低年級",
        "topic": "天氣與季節（一）",
        "coreSpelling": true,
        "example": "The sun rises early."
      },
      {
        "word": "rain",
        "zh": "雨",
        "pos": "n.",
        "phonics": "r-ain",
        "gradeBand": "低年級",
        "topic": "天氣與季節（一）",
        "coreSpelling": true,
        "example": "The rain falls softly."
      },
      {
        "word": "wind",
        "zh": "風",
        "pos": "n.",
        "phonics": "w-ind",
        "gradeBand": "低年級",
        "topic": "天氣與季節（一）",
        "coreSpelling": true,
        "example": "The wind blows the leaves."
      },
      {
        "word": "cloud",
        "zh": "雲",
        "pos": "n.",
        "phonics": "cl-oud",
        "gradeBand": "低年級",
        "topic": "天氣與季節（一）",
        "coreSpelling": true,
        "example": "A cloud floats in the sky."
      },
      {
        "word": "snow",
        "zh": "雪",
        "pos": "n.",
        "phonics": "sn-ow",
        "gradeBand": "低年級",
        "topic": "天氣與季節（一）",
        "coreSpelling": true,
        "example": "Snow covers the mountain."
      },
      {
        "word": "hot",
        "zh": "炎熱的",
        "pos": "adj.",
        "phonics": "h-o-t",
        "gradeBand": "低年級",
        "topic": "天氣與季節（一）",
        "coreSpelling": true,
        "example": "Summer days are hot."
      },
      {
        "word": "cold",
        "zh": "寒冷的",
        "pos": "adj.",
        "phonics": "c-old",
        "gradeBand": "低年級",
        "topic": "天氣與季節（一）",
        "coreSpelling": true,
        "example": "The wind feels cold."
      },
      {
        "word": "warm",
        "zh": "溫暖的",
        "pos": "adj.",
        "phonics": "w-arm",
        "gradeBand": "低年級",
        "topic": "天氣與季節（一）",
        "coreSpelling": true,
        "example": "Spring air is warm."
      },
      {
        "word": "cool",
        "zh": "涼爽的",
        "pos": "adj.",
        "phonics": "c-ool",
        "gradeBand": "低年級",
        "topic": "天氣與季節（一）",
        "coreSpelling": true,
        "example": "Autumn evenings are cool."
      },
      {
        "word": "sky",
        "zh": "天空",
        "pos": "n.",
        "phonics": "sk-y",
        "gradeBand": "低年級",
        "topic": "天氣與季節（一）",
        "coreSpelling": true,
        "example": "Birds fly across the sky."
      }
    ]
  },
  {
    "id": "tw-weather-2",
    "stage": "basic-300",
    "gradeBand": "中年級",
    "difficulty": "基礎",
    "topicId": "weather-seasons",
    "topic": "天氣與季節（二）",
    "topicGroup": "天氣與季節",
    "sourcePolicy": "moe-108-clean-room",
    "entries": [
      {
        "word": "sunny",
        "zh": "晴朗的",
        "pos": "adj.",
        "phonics": "sun-ny",
        "gradeBand": "中年級",
        "topic": "天氣與季節（二）",
        "coreSpelling": true,
        "example": "It is a sunny morning."
      },
      {
        "word": "rainy",
        "zh": "下雨的",
        "pos": "adj.",
        "phonics": "rain-y",
        "gradeBand": "中年級",
        "topic": "天氣與季節（二）",
        "coreSpelling": true,
        "example": "Stay inside on a rainy day."
      },
      {
        "word": "windy",
        "zh": "多風的",
        "pos": "adj.",
        "phonics": "wind-y",
        "gradeBand": "中年級",
        "topic": "天氣與季節（二）",
        "coreSpelling": true,
        "example": "It is too windy to fly paper."
      },
      {
        "word": "cloudy",
        "zh": "多雲的",
        "pos": "adj.",
        "phonics": "cloud-y",
        "gradeBand": "中年級",
        "topic": "天氣與季節（二）",
        "coreSpelling": true,
        "example": "The sky looks cloudy."
      },
      {
        "word": "spring",
        "zh": "春天",
        "pos": "n.",
        "phonics": "spr-ing",
        "gradeBand": "中年級",
        "topic": "天氣與季節（二）",
        "coreSpelling": true,
        "example": "Flowers bloom in spring."
      },
      {
        "word": "summer",
        "zh": "夏天",
        "pos": "n.",
        "phonics": "sum-mer",
        "gradeBand": "中年級",
        "topic": "天氣與季節（二）",
        "coreSpelling": true,
        "example": "We swim in summer."
      },
      {
        "word": "fall",
        "zh": "秋天",
        "pos": "n.",
        "phonics": "f-all",
        "gradeBand": "中年級",
        "topic": "天氣與季節（二）",
        "coreSpelling": false,
        "example": "Leaves turn red in fall."
      },
      {
        "word": "winter",
        "zh": "冬天",
        "pos": "n.",
        "phonics": "win-ter",
        "gradeBand": "中年級",
        "topic": "天氣與季節（二）",
        "coreSpelling": true,
        "example": "Wear a coat in winter."
      },
      {
        "word": "weather",
        "zh": "天氣",
        "pos": "n.",
        "phonics": "weath-er",
        "gradeBand": "中年級",
        "topic": "天氣與季節（二）",
        "coreSpelling": true,
        "example": "How is the weather today?"
      },
      {
        "word": "season",
        "zh": "季節",
        "pos": "n.",
        "phonics": "sea-son",
        "gradeBand": "中年級",
        "topic": "天氣與季節（二）",
        "coreSpelling": false,
        "example": "Which season do you like?"
      }
    ]
  },
  {
    "id": "tw-transport-1",
    "stage": "basic-300",
    "gradeBand": "低年級",
    "difficulty": "基礎",
    "topicId": "transportation",
    "topic": "交通工具（一）",
    "topicGroup": "交通工具",
    "sourcePolicy": "moe-108-clean-room",
    "entries": [
      {
        "word": "car",
        "zh": "汽車",
        "pos": "n.",
        "phonics": "c-ar",
        "gradeBand": "低年級",
        "topic": "交通工具（一）",
        "coreSpelling": true,
        "example": "Dad drives the car."
      },
      {
        "word": "bus",
        "zh": "公車",
        "pos": "n.",
        "phonics": "b-u-s",
        "gradeBand": "低年級",
        "topic": "交通工具（一）",
        "coreSpelling": true,
        "example": "We wait for the bus."
      },
      {
        "word": "bike",
        "zh": "腳踏車",
        "pos": "n.",
        "phonics": "b-ike",
        "gradeBand": "低年級",
        "topic": "交通工具（一）",
        "coreSpelling": true,
        "example": "I ride my bike to the park."
      },
      {
        "word": "train",
        "zh": "火車",
        "pos": "n.",
        "phonics": "tr-ain",
        "gradeBand": "低年級",
        "topic": "交通工具（一）",
        "coreSpelling": true,
        "example": "The train arrives on time."
      },
      {
        "word": "boat",
        "zh": "小船",
        "pos": "n.",
        "phonics": "b-oat",
        "gradeBand": "低年級",
        "topic": "交通工具（一）",
        "coreSpelling": true,
        "example": "A boat sails on the lake."
      },
      {
        "word": "ship",
        "zh": "輪船",
        "pos": "n.",
        "phonics": "sh-ip",
        "gradeBand": "低年級",
        "topic": "交通工具（一）",
        "coreSpelling": true,
        "example": "The big ship crosses the sea."
      },
      {
        "word": "plane",
        "zh": "飛機",
        "pos": "n.",
        "phonics": "pl-ane",
        "gradeBand": "低年級",
        "topic": "交通工具（一）",
        "coreSpelling": true,
        "example": "The plane flies above clouds."
      },
      {
        "word": "taxi",
        "zh": "計程車",
        "pos": "n.",
        "phonics": "tax-i",
        "gradeBand": "低年級",
        "topic": "交通工具（一）",
        "coreSpelling": true,
        "example": "We take a taxi home."
      },
      {
        "word": "truck",
        "zh": "卡車",
        "pos": "n.",
        "phonics": "tr-uck",
        "gradeBand": "低年級",
        "topic": "交通工具（一）",
        "coreSpelling": false,
        "example": "The truck carries boxes."
      },
      {
        "word": "ticket",
        "zh": "車票",
        "pos": "n.",
        "phonics": "tick-et",
        "gradeBand": "低年級",
        "topic": "交通工具（一）",
        "coreSpelling": false,
        "example": "Hold your train ticket."
      }
    ]
  },
  {
    "id": "tw-transport-2",
    "stage": "basic-300",
    "gradeBand": "高年級",
    "difficulty": "基礎",
    "topicId": "transportation",
    "topic": "交通工具（二）",
    "topicGroup": "交通工具",
    "sourcePolicy": "moe-108-clean-room",
    "entries": [
      {
        "word": "bicycle",
        "zh": "自行車",
        "pos": "n.",
        "phonics": "bi-cy-cle",
        "gradeBand": "高年級",
        "topic": "交通工具（二）",
        "coreSpelling": false,
        "example": "She locks her bicycle."
      },
      {
        "word": "airplane",
        "zh": "飛機",
        "pos": "n.",
        "phonics": "air-plane",
        "gradeBand": "高年級",
        "topic": "交通工具（二）",
        "coreSpelling": false,
        "example": "Look at the airplane in the sky."
      },
      {
        "word": "motorcycle",
        "zh": "機車",
        "pos": "n.",
        "phonics": "mo-tor-cy-cle",
        "gradeBand": "高年級",
        "topic": "交通工具（二）",
        "coreSpelling": false,
        "example": "Wear a helmet on a motorcycle."
      },
      {
        "word": "scooter",
        "zh": "速克達機車",
        "pos": "n.",
        "phonics": "scoo-ter",
        "gradeBand": "高年級",
        "topic": "交通工具（二）",
        "coreSpelling": false,
        "example": "Mom parks the scooter outside."
      },
      {
        "word": "metro",
        "zh": "捷運",
        "pos": "n.",
        "phonics": "met-ro",
        "gradeBand": "高年級",
        "topic": "交通工具（二）",
        "coreSpelling": false,
        "example": "We take the metro downtown."
      },
      {
        "word": "airport",
        "zh": "機場",
        "pos": "n.",
        "phonics": "air-port",
        "gradeBand": "高年級",
        "topic": "交通工具（二）",
        "coreSpelling": true,
        "example": "Planes land at the airport."
      },
      {
        "word": "station",
        "zh": "車站",
        "pos": "n.",
        "phonics": "sta-tion",
        "gradeBand": "高年級",
        "topic": "交通工具（二）",
        "coreSpelling": true,
        "example": "Meet me at the train station."
      },
      {
        "word": "road",
        "zh": "道路",
        "pos": "n.",
        "phonics": "r-oad",
        "gradeBand": "高年級",
        "topic": "交通工具（二）",
        "coreSpelling": true,
        "example": "Look both ways on the road."
      },
      {
        "word": "street",
        "zh": "街道",
        "pos": "n.",
        "phonics": "str-eet",
        "gradeBand": "高年級",
        "topic": "交通工具（二）",
        "coreSpelling": true,
        "example": "Our shop is on this street."
      },
      {
        "word": "bridge",
        "zh": "橋",
        "pos": "n.",
        "phonics": "br-idge",
        "gradeBand": "高年級",
        "topic": "交通工具（二）",
        "coreSpelling": false,
        "example": "Walk across the stone bridge."
      }
    ]
  },
  {
    "id": "tw-home-1",
    "stage": "basic-300",
    "gradeBand": "低年級",
    "difficulty": "基礎",
    "topicId": "home-places",
    "topic": "居家與場所（一）",
    "topicGroup": "居家與場所",
    "sourcePolicy": "moe-108-clean-room",
    "entries": [
      {
        "word": "home",
        "zh": "家",
        "pos": "n.",
        "phonics": "h-ome",
        "gradeBand": "低年級",
        "topic": "居家與場所（一）",
        "coreSpelling": true,
        "example": "I go home after school."
      },
      {
        "word": "house",
        "zh": "房子",
        "pos": "n.",
        "phonics": "h-ouse",
        "gradeBand": "低年級",
        "topic": "居家與場所（一）",
        "coreSpelling": true,
        "example": "Their house has a yard."
      },
      {
        "word": "room",
        "zh": "房間",
        "pos": "n.",
        "phonics": "r-oom",
        "gradeBand": "低年級",
        "topic": "居家與場所（一）",
        "coreSpelling": true,
        "example": "Keep your room tidy."
      },
      {
        "word": "bed",
        "zh": "床",
        "pos": "n.",
        "phonics": "b-e-d",
        "gradeBand": "低年級",
        "topic": "居家與場所（一）",
        "coreSpelling": true,
        "example": "Make your bed each morning."
      },
      {
        "word": "table",
        "zh": "桌子",
        "pos": "n.",
        "phonics": "ta-ble",
        "gradeBand": "低年級",
        "topic": "居家與場所（一）",
        "coreSpelling": true,
        "example": "Set the plates on the table."
      },
      {
        "word": "door",
        "zh": "門",
        "pos": "n.",
        "phonics": "d-oor",
        "gradeBand": "低年級",
        "topic": "居家與場所（一）",
        "coreSpelling": true,
        "example": "Please close the door."
      },
      {
        "word": "window",
        "zh": "窗戶",
        "pos": "n.",
        "phonics": "win-dow",
        "gradeBand": "低年級",
        "topic": "居家與場所（一）",
        "coreSpelling": true,
        "example": "Open the window for fresh air."
      },
      {
        "word": "kitchen",
        "zh": "廚房",
        "pos": "n.",
        "phonics": "kitch-en",
        "gradeBand": "低年級",
        "topic": "居家與場所（一）",
        "coreSpelling": true,
        "example": "Dad cooks in the kitchen."
      },
      {
        "word": "bathroom",
        "zh": "浴室",
        "pos": "n.",
        "phonics": "bath-room",
        "gradeBand": "低年級",
        "topic": "居家與場所（一）",
        "coreSpelling": true,
        "example": "Wash your hands in the bathroom."
      },
      {
        "word": "bedroom",
        "zh": "臥室",
        "pos": "n.",
        "phonics": "bed-room",
        "gradeBand": "低年級",
        "topic": "居家與場所（一）",
        "coreSpelling": true,
        "example": "My bed is in the bedroom."
      }
    ]
  },
  {
    "id": "tw-home-2",
    "stage": "basic-300",
    "gradeBand": "中年級",
    "difficulty": "基礎",
    "topicId": "home-places",
    "topic": "居家與場所（二）",
    "topicGroup": "居家與場所",
    "sourcePolicy": "moe-108-clean-room",
    "entries": [
      {
        "word": "park",
        "zh": "公園",
        "pos": "n.",
        "phonics": "p-ark",
        "gradeBand": "中年級",
        "topic": "居家與場所（二）",
        "coreSpelling": true,
        "example": "We fly kites at the park."
      },
      {
        "word": "zoo",
        "zh": "動物園",
        "pos": "n.",
        "phonics": "z-oo",
        "gradeBand": "中年級",
        "topic": "居家與場所（二）",
        "coreSpelling": true,
        "example": "Let us visit the zoo."
      },
      {
        "word": "store",
        "zh": "商店",
        "pos": "n.",
        "phonics": "st-ore",
        "gradeBand": "中年級",
        "topic": "居家與場所（二）",
        "coreSpelling": true,
        "example": "We buy milk at the store."
      },
      {
        "word": "shop",
        "zh": "店鋪",
        "pos": "n.",
        "phonics": "sh-op",
        "gradeBand": "中年級",
        "topic": "居家與場所（二）",
        "coreSpelling": true,
        "example": "The bakery shop smells nice."
      },
      {
        "word": "market",
        "zh": "市場",
        "pos": "n.",
        "phonics": "mar-ket",
        "gradeBand": "中年級",
        "topic": "居家與場所（二）",
        "coreSpelling": false,
        "example": "Grandma goes to the market."
      },
      {
        "word": "hospital",
        "zh": "醫院",
        "pos": "n.",
        "phonics": "hos-pi-tal",
        "gradeBand": "中年級",
        "topic": "居家與場所（二）",
        "coreSpelling": true,
        "example": "Doctors work at the hospital."
      },
      {
        "word": "bank",
        "zh": "銀行",
        "pos": "n.",
        "phonics": "b-ank",
        "gradeBand": "中年級",
        "topic": "居家與場所（二）",
        "coreSpelling": false,
        "example": "Mom stops by the bank."
      },
      {
        "word": "restaurant",
        "zh": "餐廳",
        "pos": "n.",
        "phonics": "res-tau-rant",
        "gradeBand": "中年級",
        "topic": "居家與場所（二）",
        "coreSpelling": false,
        "example": "We eat at a quiet restaurant."
      },
      {
        "word": "garden",
        "zh": "花園",
        "pos": "n.",
        "phonics": "gar-den",
        "gradeBand": "中年級",
        "topic": "居家與場所（二）",
        "coreSpelling": true,
        "example": "Flowers grow in the garden."
      },
      {
        "word": "farm",
        "zh": "農場",
        "pos": "n.",
        "phonics": "f-arm",
        "gradeBand": "中年級",
        "topic": "居家與場所（二）",
        "coreSpelling": true,
        "example": "Cows live on the farm."
      }
    ]
  },
  {
    "id": "tw-home-3",
    "stage": "basic-300",
    "gradeBand": "高年級",
    "difficulty": "基礎",
    "topicId": "home-places",
    "topic": "居家與場所（三）",
    "topicGroup": "居家與場所",
    "sourcePolicy": "moe-108-clean-room",
    "entries": [
      {
        "word": "city",
        "zh": "城市",
        "pos": "n.",
        "phonics": "cit-y",
        "gradeBand": "高年級",
        "topic": "居家與場所（三）",
        "coreSpelling": true,
        "example": "This city has tall buildings."
      },
      {
        "word": "town",
        "zh": "城鎮",
        "pos": "n.",
        "phonics": "t-own",
        "gradeBand": "高年級",
        "topic": "居家與場所（三）",
        "coreSpelling": false,
        "example": "Our town is peaceful."
      },
      {
        "word": "beach",
        "zh": "海灘",
        "pos": "n.",
        "phonics": "b-each",
        "gradeBand": "高年級",
        "topic": "居家與場所（三）",
        "coreSpelling": true,
        "example": "We build castles at the beach."
      },
      {
        "word": "river",
        "zh": "河流",
        "pos": "n.",
        "phonics": "riv-er",
        "gradeBand": "高年級",
        "topic": "居家與場所（三）",
        "coreSpelling": true,
        "example": "Boats float on the river."
      },
      {
        "word": "lake",
        "zh": "湖泊",
        "pos": "n.",
        "phonics": "l-ake",
        "gradeBand": "高年級",
        "topic": "居家與場所（三）",
        "coreSpelling": true,
        "example": "Ducks swim in the lake."
      },
      {
        "word": "mountain",
        "zh": "山",
        "pos": "n.",
        "phonics": "moun-tain",
        "gradeBand": "高年級",
        "topic": "居家與場所（三）",
        "coreSpelling": false,
        "example": "We hike up the mountain."
      },
      {
        "word": "museum",
        "zh": "博物館",
        "pos": "n.",
        "phonics": "mu-se-um",
        "gradeBand": "高年級",
        "topic": "居家與場所（三）",
        "coreSpelling": false,
        "example": "Our class visits the museum."
      },
      {
        "word": "theater",
        "zh": "劇院",
        "pos": "n.",
        "phonics": "the-a-ter",
        "gradeBand": "高年級",
        "topic": "居家與場所（三）",
        "coreSpelling": false,
        "example": "We watch a movie at the theater."
      },
      {
        "word": "office",
        "zh": "辦公室",
        "pos": "n.",
        "phonics": "of-fice",
        "gradeBand": "高年級",
        "topic": "居家與場所（三）",
        "coreSpelling": false,
        "example": "Dad works in an office."
      },
      {
        "word": "post office",
        "zh": "郵局",
        "pos": "n.",
        "phonics": "post / of-fice",
        "gradeBand": "高年級",
        "topic": "居家與場所（三）",
        "coreSpelling": false,
        "example": "Send the letter at the post office."
      }
    ]
  },
  {
    "id": "tw-actions-1",
    "stage": "basic-300",
    "gradeBand": "低年級",
    "difficulty": "基礎",
    "topicId": "actions-sports",
    "topic": "動作與運動（一）",
    "topicGroup": "動作與運動",
    "sourcePolicy": "moe-108-clean-room",
    "entries": [
      {
        "word": "run",
        "zh": "跑",
        "pos": "v.",
        "phonics": "r-u-n",
        "gradeBand": "低年級",
        "topic": "動作與運動（一）",
        "coreSpelling": true,
        "example": "I can run fast."
      },
      {
        "word": "walk",
        "zh": "走",
        "pos": "v.",
        "phonics": "w-alk",
        "gradeBand": "低年級",
        "topic": "動作與運動（一）",
        "coreSpelling": true,
        "example": "Let us walk together."
      },
      {
        "word": "jump",
        "zh": "跳",
        "pos": "v.",
        "phonics": "j-ump",
        "gradeBand": "低年級",
        "topic": "動作與運動（一）",
        "coreSpelling": true,
        "example": "Jump over the rope."
      },
      {
        "word": "swim",
        "zh": "游泳",
        "pos": "v.",
        "phonics": "sw-im",
        "gradeBand": "低年級",
        "topic": "動作與運動（一）",
        "coreSpelling": true,
        "example": "We swim in the pool."
      },
      {
        "word": "play",
        "zh": "玩",
        "pos": "v.",
        "phonics": "pl-ay",
        "gradeBand": "低年級",
        "topic": "動作與運動（一）",
        "coreSpelling": true,
        "example": "Children play after school."
      },
      {
        "word": "read",
        "zh": "閱讀",
        "pos": "v.",
        "phonics": "r-ead",
        "gradeBand": "低年級",
        "topic": "動作與運動（一）",
        "coreSpelling": true,
        "example": "I read before bed."
      },
      {
        "word": "write",
        "zh": "寫",
        "pos": "v.",
        "phonics": "wr-ite",
        "gradeBand": "低年級",
        "topic": "動作與運動（一）",
        "coreSpelling": true,
        "example": "Write your name clearly."
      },
      {
        "word": "draw",
        "zh": "畫",
        "pos": "v.",
        "phonics": "dr-aw",
        "gradeBand": "低年級",
        "topic": "動作與運動（一）",
        "coreSpelling": true,
        "example": "Draw your favorite fruit."
      },
      {
        "word": "sing",
        "zh": "唱歌",
        "pos": "v.",
        "phonics": "s-ing",
        "gradeBand": "低年級",
        "topic": "動作與運動（一）",
        "coreSpelling": true,
        "example": "We sing a cheerful song."
      },
      {
        "word": "dance",
        "zh": "跳舞",
        "pos": "v.",
        "phonics": "d-ance",
        "gradeBand": "低年級",
        "topic": "動作與運動（一）",
        "coreSpelling": true,
        "example": "They dance to the music."
      }
    ]
  },
  {
    "id": "tw-actions-2",
    "stage": "basic-300",
    "gradeBand": "中年級",
    "difficulty": "基礎",
    "topicId": "actions-sports",
    "topic": "動作與運動（二）",
    "topicGroup": "動作與運動",
    "sourcePolicy": "moe-108-clean-room",
    "entries": [
      {
        "word": "eat",
        "zh": "吃",
        "pos": "v.",
        "phonics": "e-at",
        "gradeBand": "中年級",
        "topic": "動作與運動（二）",
        "coreSpelling": true,
        "example": "Eat your breakfast slowly."
      },
      {
        "word": "drink",
        "zh": "喝",
        "pos": "v.",
        "phonics": "dr-ink",
        "gradeBand": "中年級",
        "topic": "動作與運動（二）",
        "coreSpelling": true,
        "example": "Drink plenty of water."
      },
      {
        "word": "sleep",
        "zh": "睡覺",
        "pos": "v.",
        "phonics": "sl-eep",
        "gradeBand": "中年級",
        "topic": "動作與運動（二）",
        "coreSpelling": true,
        "example": "Go to sleep early."
      },
      {
        "word": "sit",
        "zh": "坐",
        "pos": "v.",
        "phonics": "s-i-t",
        "gradeBand": "中年級",
        "topic": "動作與運動（二）",
        "coreSpelling": true,
        "example": "Please sit down here."
      },
      {
        "word": "stand",
        "zh": "站",
        "pos": "v.",
        "phonics": "st-and",
        "gradeBand": "中年級",
        "topic": "動作與運動（二）",
        "coreSpelling": true,
        "example": "Stand up and stretch."
      },
      {
        "word": "open",
        "zh": "打開",
        "pos": "v.",
        "phonics": "o-pen",
        "gradeBand": "中年級",
        "topic": "動作與運動（二）",
        "coreSpelling": true,
        "example": "Open the story book."
      },
      {
        "word": "close",
        "zh": "關閉",
        "pos": "v.",
        "phonics": "cl-ose",
        "gradeBand": "中年級",
        "topic": "動作與運動（二）",
        "coreSpelling": true,
        "example": "Close the box tightly."
      },
      {
        "word": "look",
        "zh": "看",
        "pos": "v.",
        "phonics": "l-ook",
        "gradeBand": "中年級",
        "topic": "動作與運動（二）",
        "coreSpelling": true,
        "example": "Look at the bright moon."
      },
      {
        "word": "listen",
        "zh": "聆聽",
        "pos": "v.",
        "phonics": "lis-ten",
        "gradeBand": "中年級",
        "topic": "動作與運動（二）",
        "coreSpelling": true,
        "example": "Listen to the teacher."
      },
      {
        "word": "speak",
        "zh": "說話",
        "pos": "v.",
        "phonics": "sp-eak",
        "gradeBand": "中年級",
        "topic": "動作與運動（二）",
        "coreSpelling": true,
        "example": "Speak clearly in class."
      }
    ]
  },
  {
    "id": "tw-actions-3",
    "stage": "basic-300",
    "gradeBand": "高年級",
    "difficulty": "基礎",
    "topicId": "actions-sports",
    "topic": "動作與運動（三）",
    "topicGroup": "動作與運動",
    "sourcePolicy": "moe-108-clean-room",
    "entries": [
      {
        "word": "wash",
        "zh": "洗",
        "pos": "v.",
        "phonics": "w-ash",
        "gradeBand": "高年級",
        "topic": "動作與運動（三）",
        "coreSpelling": true,
        "example": "Wash your hands before meals."
      },
      {
        "word": "cook",
        "zh": "煮飯",
        "pos": "v.",
        "phonics": "c-ook",
        "gradeBand": "高年級",
        "topic": "動作與運動（三）",
        "coreSpelling": true,
        "example": "We cook soup together."
      },
      {
        "word": "clean",
        "zh": "打掃",
        "pos": "v.",
        "phonics": "cl-ean",
        "gradeBand": "高年級",
        "topic": "動作與運動（三）",
        "coreSpelling": true,
        "example": "Clean your desk after class."
      },
      {
        "word": "help",
        "zh": "幫忙",
        "pos": "v.",
        "phonics": "h-elp",
        "gradeBand": "高年級",
        "topic": "動作與運動（三）",
        "coreSpelling": true,
        "example": "Can I help you carry that?"
      },
      {
        "word": "study",
        "zh": "學習",
        "pos": "v.",
        "phonics": "stud-y",
        "gradeBand": "高年級",
        "topic": "動作與運動（三）",
        "coreSpelling": true,
        "example": "I study English every day."
      },
      {
        "word": "kick",
        "zh": "踢",
        "pos": "v.",
        "phonics": "k-ick",
        "gradeBand": "高年級",
        "topic": "動作與運動（三）",
        "coreSpelling": false,
        "example": "Kick the ball into the net."
      },
      {
        "word": "throw",
        "zh": "丟",
        "pos": "v.",
        "phonics": "thr-ow",
        "gradeBand": "高年級",
        "topic": "動作與運動（三）",
        "coreSpelling": false,
        "example": "Throw the ball to me."
      },
      {
        "word": "catch",
        "zh": "接住",
        "pos": "v.",
        "phonics": "c-atch",
        "gradeBand": "高年級",
        "topic": "動作與運動（三）",
        "coreSpelling": false,
        "example": "Catch the ball with both hands."
      },
      {
        "word": "baseball",
        "zh": "棒球",
        "pos": "n.",
        "phonics": "base-ball",
        "gradeBand": "高年級",
        "topic": "動作與運動（三）",
        "coreSpelling": false,
        "example": "They play baseball on Saturday."
      },
      {
        "word": "basketball",
        "zh": "籃球",
        "pos": "n.",
        "phonics": "bas-ket-ball",
        "gradeBand": "高年級",
        "topic": "動作與運動（三）",
        "coreSpelling": false,
        "example": "He shoots the basketball."
      }
    ]
  },
  {
    "id": "tw-feelings-1",
    "stage": "basic-300",
    "gradeBand": "低年級",
    "difficulty": "基礎",
    "topicId": "feelings-emotions",
    "topic": "情緒與感受（一）",
    "topicGroup": "情緒與感受",
    "sourcePolicy": "moe-108-clean-room",
    "entries": [
      {
        "word": "happy",
        "zh": "快樂的",
        "pos": "adj.",
        "phonics": "hap-py",
        "gradeBand": "低年級",
        "topic": "情緒與感受（一）",
        "coreSpelling": true,
        "example": "I feel happy today."
      },
      {
        "word": "sad",
        "zh": "難過的",
        "pos": "adj.",
        "phonics": "s-a-d",
        "gradeBand": "低年級",
        "topic": "情緒與感受（一）",
        "coreSpelling": true,
        "example": "Do not be sad."
      },
      {
        "word": "angry",
        "zh": "生氣的",
        "pos": "adj.",
        "phonics": "an-gry",
        "gradeBand": "低年級",
        "topic": "情緒與感受（一）",
        "coreSpelling": true,
        "example": "Take a breath when angry."
      },
      {
        "word": "hungry",
        "zh": "飢餓的",
        "pos": "adj.",
        "phonics": "hun-gry",
        "gradeBand": "低年級",
        "topic": "情緒與感受（一）",
        "coreSpelling": true,
        "example": "I am hungry for lunch."
      },
      {
        "word": "thirsty",
        "zh": "口渴的",
        "pos": "adj.",
        "phonics": "thirs-ty",
        "gradeBand": "低年級",
        "topic": "情緒與感受（一）",
        "coreSpelling": true,
        "example": "She is thirsty after running."
      },
      {
        "word": "tired",
        "zh": "疲累的",
        "pos": "adj.",
        "phonics": "ti-red",
        "gradeBand": "低年級",
        "topic": "情緒與感受（一）",
        "coreSpelling": true,
        "example": "He feels tired at night."
      },
      {
        "word": "sick",
        "zh": "生病的",
        "pos": "adj.",
        "phonics": "s-ick",
        "gradeBand": "低年級",
        "topic": "情緒與感受（一）",
        "coreSpelling": true,
        "example": "Rest well when you are sick."
      },
      {
        "word": "good",
        "zh": "好的",
        "pos": "adj.",
        "phonics": "g-ood",
        "gradeBand": "低年級",
        "topic": "情緒與感受（一）",
        "coreSpelling": true,
        "example": "You did a good job."
      },
      {
        "word": "fine",
        "zh": "很好的",
        "pos": "adj.",
        "phonics": "f-ine",
        "gradeBand": "低年級",
        "topic": "情緒與感受（一）",
        "coreSpelling": true,
        "example": "I am fine, thank you."
      },
      {
        "word": "glad",
        "zh": "高興的",
        "pos": "adj.",
        "phonics": "gl-ad",
        "gradeBand": "低年級",
        "topic": "情緒與感受（一）",
        "coreSpelling": true,
        "example": "I am glad to see you."
      }
    ]
  },
  {
    "id": "tw-feelings-2",
    "stage": "basic-300",
    "gradeBand": "高年級",
    "difficulty": "基礎",
    "topicId": "feelings-emotions",
    "topic": "情緒與感受（二）",
    "topicGroup": "情緒與感受",
    "sourcePolicy": "moe-108-clean-room",
    "entries": [
      {
        "word": "afraid",
        "zh": "害怕的",
        "pos": "adj.",
        "phonics": "a-fraid",
        "gradeBand": "高年級",
        "topic": "情緒與感受（二）",
        "coreSpelling": false,
        "example": "Do not be afraid of the dark."
      },
      {
        "word": "sorry",
        "zh": "抱歉的",
        "pos": "adj.",
        "phonics": "sor-ry",
        "gradeBand": "高年級",
        "topic": "情緒與感受（二）",
        "coreSpelling": true,
        "example": "I am sorry for being late."
      },
      {
        "word": "proud",
        "zh": "驕傲的",
        "pos": "adj.",
        "phonics": "pr-oud",
        "gradeBand": "高年級",
        "topic": "情緒與感受（二）",
        "coreSpelling": false,
        "example": "We are proud of our work."
      },
      {
        "word": "shy",
        "zh": "害羞的",
        "pos": "adj.",
        "phonics": "sh-y",
        "gradeBand": "高年級",
        "topic": "情緒與感受（二）",
        "coreSpelling": false,
        "example": "The new student feels shy."
      },
      {
        "word": "excited",
        "zh": "興奮的",
        "pos": "adj.",
        "phonics": "ex-cit-ed",
        "gradeBand": "高年級",
        "topic": "情緒與感受（二）",
        "coreSpelling": false,
        "example": "Kids are excited for the trip."
      },
      {
        "word": "scared",
        "zh": "驚恐的",
        "pos": "adj.",
        "phonics": "sc-ared",
        "gradeBand": "高年級",
        "topic": "情緒與感受（二）",
        "coreSpelling": false,
        "example": "The puppy felt scared."
      },
      {
        "word": "bored",
        "zh": "無聊的",
        "pos": "adj.",
        "phonics": "b-ored",
        "gradeBand": "高年級",
        "topic": "情緒與感受（二）",
        "coreSpelling": false,
        "example": "Read a book when you feel bored."
      },
      {
        "word": "surprised",
        "zh": "驚訝的",
        "pos": "adj.",
        "phonics": "sur-prised",
        "gradeBand": "高年級",
        "topic": "情緒與感受（二）",
        "coreSpelling": false,
        "example": "He was surprised by the gift."
      },
      {
        "word": "lonely",
        "zh": "孤單的",
        "pos": "adj.",
        "phonics": "lone-ly",
        "gradeBand": "高年級",
        "topic": "情緒與感受（二）",
        "coreSpelling": false,
        "example": "Call a friend if you feel lonely."
      },
      {
        "word": "kind",
        "zh": "親切的",
        "pos": "adj.",
        "phonics": "k-ind",
        "gradeBand": "高年級",
        "topic": "情緒與感受（二）",
        "coreSpelling": true,
        "example": "Be kind to everyone."
      }
    ]
  }
]);
  function toText(pack, mode) {
    if (!['dictation', 'cards', 'spelling'].includes(mode)) throw new Error('Unknown format');
    return pack.entries.map(item => `${item.word} | ${item.zh}`).join('\n');
  }
  const topics = [
    ['food-fruits', '食物與水果'],
    ['animals', '動物'],
    ['family-people', '家庭與人物'],
    ['school-stationery', '學校與文具'],
    ['colors-shapes', '顏色與形狀'],
    ['numbers-time', '數字與時間'],
    ['clothes-accessories', '衣物與配件'],
    ['weather-seasons', '天氣與季節'],
    ['transportation', '交通工具'],
    ['home-places', '居家與場所'],
    ['actions-sports', '動作與運動'],
    ['feelings-emotions', '情緒與感受'],
  ].map(([id, name]) => ({id, name}));
  function filterPacks({topicGroup, gradeBand, stage} = {}) {
    return packs.filter(pack =>
      (topicGroup === undefined || pack.topicGroup === topicGroup) &&
      (gradeBand === undefined || pack.gradeBand === gradeBand) &&
      (stage === undefined || pack.stage === stage));
  }
  const api = {packs, toText, topics, filterPacks};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.EnglishWordPacks = api;
})(typeof window === 'undefined' ? null : window);
