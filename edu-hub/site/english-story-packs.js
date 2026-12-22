(function (root) {
  'use strict';

  const storyPacks = [
    {
      id: 'my-breakfast',
      title: 'My Breakfast',
      titleZh: '我的早餐',
      topicGroup: '食物與水果',
      gradeBand: '低年級',
      sourcePolicy: 'moe-108-clean-room',
      targetWords: ['bread', 'milk', 'egg', 'apple'],
      storySentences: [
        { en: 'I have bread and an egg for breakfast.', zh: '我早餐吃麵包和一顆蛋。' },
        { en: 'I drink milk from a blue cup.', zh: '我用藍色杯子喝牛奶。' },
        { en: 'I see an apple on the table.', zh: '我看見桌上有一顆蘋果。' },
        { en: 'I put the apple in my bag.', zh: '我把蘋果放進書包。' },
        { en: 'I can eat it after class.', zh: '我可以下課後再吃。' }
      ],
      partA: [
        { zh: '麵包', answer: 'bread' },
        { zh: '牛奶', answer: 'milk' },
        { zh: '蛋', answer: 'egg' },
        { zh: '蘋果', answer: 'apple' }
      ],
      partB: [
        { sentencePackId: 'food-fruits-1', pattern: 'I like ___.', zh: '我喜歡麵包。', answer: 'bread' },
        { sentencePackId: 'food-fruits-2', pattern: 'May I have some ___?', zh: '我可以喝一點牛奶嗎？', answer: 'milk' },
        { sentencePackId: 'food-fruits-3', pattern: 'The ___ is for you.', zh: '這顆蘋果是給你的。', answer: 'apple' }
      ],
      partC: [
        {
          question: 'What does the child eat with the bread?',
          options: ['An apple.', 'An egg.', 'A banana.'],
          correctIndex: 1,
          answerZh: '一顆蛋。',
          explanationZh: '第一句說早餐吃麵包和一顆蛋。'
        },
        {
          question: 'What does the child drink?',
          options: ['Milk.', 'Water.', 'Tea.'],
          correctIndex: 0,
          answerZh: '牛奶。',
          explanationZh: '第二句說孩子用藍色杯子喝牛奶。'
        },
        {
          question: 'When can the child eat the apple?',
          options: ['At breakfast.', 'Before school.', 'After class.'],
          correctIndex: 2,
          answerZh: '下課後。',
          explanationZh: '孩子把蘋果放進書包，最後一句的 it 指蘋果，可以下課後再吃。'
        }
      ]
    },
    {
      id: 'my-pet-cat',
      title: 'My Pet Cat',
      titleZh: '我的寵物貓',
      topicGroup: '動物',
      gradeBand: '低年級',
      sourcePolicy: 'moe-108-clean-room',
      targetWords: ['pet', 'cat', 'bird', 'duck'],
      storySentences: [
        { en: 'My pet is a cat.', zh: '我的寵物是一隻貓。' },
        { en: 'My cat sits by the window.', zh: '我的貓坐在窗邊。' },
        { en: 'A bird sits in a tree.', zh: '一隻鳥停在樹上。' },
        { en: 'A duck walks by the pond.', zh: '一隻鴨子在池塘邊走。' },
        { en: 'My cat watches the duck.', zh: '我的貓看著那隻鴨子。' }
      ],
      partA: [
        { zh: '寵物', answer: 'pet' },
        { zh: '貓', answer: 'cat' },
        { zh: '鳥', answer: 'bird' },
        { zh: '鴨子', answer: 'duck' }
      ],
      partB: [
        { sentencePackId: 'animals-1', pattern: 'I see a ___ outside.', zh: '我看見外面有一隻鴨子。', answer: 'duck' },
        { sentencePackId: 'animals-2', pattern: 'Is that your ___?', zh: '那是你的鳥嗎？', answer: 'bird' },
        { sentencePackId: 'animals-3', pattern: 'The ___ is in the tree.', zh: '那隻貓在樹上。', answer: 'cat' }
      ],
      partC: [
        {
          question: 'What is the child’s pet?',
          options: ['A duck.', 'A bird.', 'A cat.'],
          correctIndex: 2,
          answerZh: '一隻貓。',
          explanationZh: '第一句說孩子的寵物是一隻貓。'
        },
        {
          question: 'Where does the bird sit?',
          options: ['By the pond.', 'In a tree.', 'By the window.'],
          correctIndex: 1,
          answerZh: '在樹上。',
          explanationZh: '第三句說鳥停在樹上。'
        },
        {
          question: 'What does the cat watch?',
          options: ['The duck.', 'The bird.', 'The child.'],
          correctIndex: 0,
          answerZh: '那隻鴨子。',
          explanationZh: '最後一句說貓看著鴨子。'
        }
      ]
    },
    {
      id: 'in-my-classroom',
      title: 'In My Classroom',
      titleZh: '在我的教室裡',
      topicGroup: '學校與文具',
      gradeBand: '中年級',
      sourcePolicy: 'moe-108-clean-room',
      targetWords: ['book', 'ruler', 'notebook', 'pencil'],
      storySentences: [
        { en: 'In art class, our teacher asks us to draw a map of our classroom.', zh: '美術課上，老師請我們畫一張教室平面圖。' },
        { en: 'I look at a map in my book before I start.', zh: '開始畫之前，我先看看書裡的一張平面圖。' },
        { en: 'Yun uses a ruler to draw the desks in her notebook.', zh: '小芸用尺在筆記本裡畫課桌。' },
        { en: 'My pencil breaks, so Yun lends me one.', zh: '我的鉛筆斷了，所以小芸借我一枝。' },
        { en: 'I draw a door on my map.', zh: '我在自己的平面圖上畫了一扇門。' },
        { en: 'Yun adds a window to her map.', zh: '小芸在她的平面圖上加了一扇窗。' }
      ],
      partA: [
        { zh: '書', answer: 'book' },
        { zh: '尺', answer: 'ruler' },
        { zh: '筆記本', answer: 'notebook' },
        { zh: '鉛筆', answer: 'pencil' }
      ],
      partB: [
        { sentencePackId: 'school-stationery-1', pattern: 'This ___ is mine.', zh: '這把尺是我的。', answer: 'ruler' },
        { sentencePackId: 'school-stationery-2', pattern: 'Where is my ___?', zh: '我的筆記本在哪裡？', answer: 'notebook' },
        { sentencePackId: 'school-stationery-4', pattern: 'Can I borrow your ___?', zh: '我可以借你的鉛筆嗎？', answer: 'pencil' }
      ],
      partC: [
        {
          question: 'What does the teacher ask the class to draw?',
          options: ['A map of the classroom.', 'A map of the park.', 'A picture of the teacher.'],
          correctIndex: 0,
          answerZh: '一張教室平面圖。',
          explanationZh: '第一句交代美術課的任務是畫教室平面圖。'
        },
        {
          question: 'Why does Yun lend the child a pencil?',
          options: ['The child left a pencil at home.', 'Yun wants to borrow a book.', 'The child’s pencil breaks.'],
          correctIndex: 2,
          answerZh: '因為孩子的鉛筆斷了。',
          explanationZh: '第四句用 so 連接原因和結果。鉛筆斷了，小芸就借出一枝。'
        },
        {
          question: 'What does Yun add to her map at the end?',
          options: ['A door.', 'A window.', 'A chair.'],
          correctIndex: 1,
          answerZh: '一扇窗。',
          explanationZh: '倒數第二句說敘事者畫了一扇門，最後一句才說小芸在她的圖上加了窗。'
        }
      ]
    },
    {
      id: 'a-rainy-day',
      title: 'A Rainy Day',
      titleZh: '下雨的一天',
      topicGroup: '天氣與季節',
      gradeBand: '中年級',
      sourcePolicy: 'moe-108-clean-room',
      targetWords: ['rainy', 'winter', 'cold', 'warm'],
      storySentences: [
        { en: 'It is a rainy winter morning.', zh: '這是個下雨的冬日早晨。' },
        { en: 'Li and I want to play a game in the park.', zh: '小莉和我想去公園玩遊戲。' },
        { en: 'It feels cold by the door, so we stay inside.', zh: '門邊好冷，所以我們留在屋裡。' },
        { en: 'We make a little park with paper and put it on the table.', zh: '我們用紙做了一座小公園，把它放在桌上。' },
        { en: 'Li draws a pond, and I draw two ducks.', zh: '小莉畫了一座池塘，我畫了兩隻鴨子。' },
        { en: 'We play with our paper ducks in the warm room.', zh: '我們在溫暖的房間裡玩紙鴨子。' }
      ],
      partA: [
        { zh: '下雨的', answer: 'rainy' },
        { zh: '冬天', answer: 'winter' },
        { zh: '寒冷的', answer: 'cold' },
        { zh: '溫暖的', answer: 'warm' }
      ],
      partB: [
        { sentencePackId: 'weather-seasons-2', pattern: 'It is ___ this morning.', zh: '今天早上很冷。', answer: 'cold' },
        { sentencePackId: 'weather-seasons-3', pattern: 'I like ___ best.', zh: '我最喜歡冬天。', answer: 'winter' },
        { sentencePackId: 'weather-seasons-4', pattern: 'Is it ___ outside?', zh: '外面暖和嗎？', answer: 'warm' }
      ],
      partC: [
        {
          question: 'Where do the children want to play at first?',
          options: ['In the classroom.', 'In the park.', 'In the kitchen.'],
          correctIndex: 1,
          answerZh: '在公園。',
          explanationZh: '第二句說兩人一開始想去公園玩。'
        },
        {
          question: 'Why do the children stay inside?',
          options: ['It feels cold by the door.', 'They need to do homework.', 'They cannot find their ducks.'],
          correctIndex: 0,
          answerZh: '因為門邊很冷。',
          explanationZh: '第三句直接說明，兩人覺得門邊很冷，所以留在屋裡。'
        },
        {
          question: 'Who draws the pond?',
          options: ['The teacher.', 'The child telling the story.', 'Li.'],
          correctIndex: 2,
          answerZh: '小莉。',
          explanationZh: '第五句說小莉畫池塘，敘事者畫兩隻鴨子。'
        }
      ]
    },
    {
      id: 'sunday-with-my-family',
      title: 'Sunday with My Family',
      titleZh: '和家人過星期天',
      topicGroup: '家庭與人物',
      gradeBand: '高年級',
      sourcePolicy: 'moe-108-clean-room',
      targetWords: ['mother', 'father', 'sister', 'cousin'],
      storySentences: [
        { en: 'On Sunday, my mother brings a basket of old photos to the table.', zh: '星期天，媽媽拿了一籃舊照片到桌上。' },
        { en: 'My father wants to send Grandma one photo with a letter.', zh: '爸爸想寄一封信給奶奶，附上一張照片。' },
        { en: 'My sister picks a photo from our beach trip because Grandma loves the sea.', zh: '姊姊挑了一張我們去海邊玩的照片，因為奶奶很喜歡大海。' },
        { en: 'I pick a photo of Grandma and my cousin in the kitchen.', zh: '我挑了一張奶奶和表親在廚房的照片。' },
        { en: 'In that photo, they are making noodles, our favorite Sunday lunch.', zh: '照片裡，他們正在做麵條。這是我們星期天最喜歡吃的午餐。' },
        { en: 'We decide to send both photos and write a little story for each one.', zh: '我們決定兩張都寄，還要替每張照片寫一個小故事。' },
        { en: 'My sister writes about the beach, and I write about the noodles.', zh: '姊姊寫去海邊的事，我寫做麵條的事。' }
      ],
      partA: [
        { zh: '媽媽', answer: 'mother' },
        { zh: '爸爸', answer: 'father' },
        { zh: '姊姊／妹妹', answer: 'sister' },
        { zh: '堂表親', answer: 'cousin' }
      ],
      partB: [
        { sentencePackId: 'family-people-1', pattern: 'This is my ___.', zh: '這位是我的堂表親。', answer: 'cousin' },
        { sentencePackId: 'family-people-2', pattern: 'My ___ is at home.', zh: '我媽媽在家。', answer: 'mother' },
        { sentencePackId: 'family-people-3', pattern: 'I have a little ___.', zh: '我有一個妹妹。', answer: 'sister' }
      ],
      partC: [
        {
          question: 'What does Father want to send Grandma at first?',
          options: ['A basket of photos.', 'A letter and two photos.', 'A letter and one photo.'],
          correctIndex: 2,
          answerZh: '一封信和一張照片。',
          explanationZh: '第二句說爸爸一開始只想在信裡附一張照片，後來全家才決定寄兩張。'
        },
        {
          question: 'Why does the sister pick the beach photo?',
          options: ['Grandma took the photo.', 'Grandma loves the sea.', 'Grandma is making noodles in it.'],
          correctIndex: 1,
          answerZh: '因為奶奶很喜歡大海。',
          explanationZh: '第三句的 because 後面說明挑海邊照片的原因。'
        },
        {
          question: 'What will the two stories be about?',
          options: ['A beach trip and making noodles.', 'A beach trip and finding a basket.', 'Making noodles and going to the park.'],
          correctIndex: 0,
          answerZh: '去海邊玩和做麵條。',
          explanationZh: '最後兩句說每張照片各寫一個故事。姊姊寫海邊，敘事者寫照片裡做麵條的事。'
        }
      ]
    },
    {
      id: 'after-school-sports',
      title: 'After-School Sports',
      titleZh: '放學後的運動時間',
      topicGroup: '動作與運動',
      gradeBand: '高年級',
      sourcePolicy: 'moe-108-clean-room',
      targetWords: ['baseball', 'run', 'throw', 'catch'],
      storySentences: [
        { en: 'After school, our baseball club meets in the schoolyard.', zh: '放學後，我們的棒球社在校園的操場集合。' },
        { en: 'Mei wants to run, but Dan wants to throw the ball.', zh: '小美想跑步，小丹想丟球。' },
        { en: 'Dan says it is hard for him to catch the ball when it comes too fast.', zh: '小丹說球飛得太快時，他很難接住。' },
        { en: 'Mei puts two water bottles on the ground to show where to stand.', zh: '小美在地上放了兩個水壺，標出站的位置。' },
        { en: 'We start close to each other and throw the ball slowly.', zh: '一開始大家站得很近，慢慢地丟球。' },
        { en: 'After Dan catches it three times, we run to the next spot and try again.', zh: '小丹接住三次後，我們跑到下一個位置再試。' },
        { en: 'By the end, Dan asks to take another turn.', zh: '練習快結束時，小丹問能不能再輪到他一次。' }
      ],
      partA: [
        { zh: '棒球', answer: 'baseball' },
        { zh: '跑', answer: 'run' },
        { zh: '丟', answer: 'throw' },
        { zh: '接住', answer: 'catch' }
      ],
      partB: [
        { sentencePackId: 'actions-sports-1', pattern: 'Can you ___?', zh: '你會接球嗎？', answer: 'catch' },
        { sentencePackId: 'actions-sports-2', pattern: 'Let us ___ together.', zh: '我們一起跑吧。', answer: 'run' },
        { sentencePackId: 'actions-sports-5', pattern: 'Do you like ___?', zh: '你喜歡棒球嗎？', answer: 'baseball' }
      ],
      partC: [
        {
          question: 'When is it hard for Dan to catch the ball?',
          options: ['When it comes too fast.', 'When it comes slowly.', 'When he has just finished running.'],
          correctIndex: 0,
          answerZh: '球飛得太快時。',
          explanationZh: '第三句說小丹覺得球飛得太快就很難接住。'
        },
        {
          question: 'What do the children do to make catching easier at first?',
          options: ['They throw fast from far away.', 'They run while they throw.', 'They stand close and throw slowly.'],
          correctIndex: 2,
          answerZh: '他們站得近一點，慢慢丟球。',
          explanationZh: '小丹怕球飛太快，大家先站近一些、放慢丟球的速度。他接住三次後，大家才換位置。'
        },
        {
          question: 'What shows that Dan wants to keep practicing?',
          options: ['He puts down two water bottles.', 'He asks to take another turn.', 'He asks to stop after three catches.'],
          correctIndex: 1,
          answerZh: '他問能不能再輪到他一次。',
          explanationZh: '最後一句說小丹主動要求再輪一次，從這個舉動可以看出他想繼續練習。'
        }
      ]
    }
  ];

  function filterStoryPacks({ topicGroup, gradeBand } = {}) {
    return storyPacks.filter(pack =>
      (topicGroup === undefined || pack.topicGroup === topicGroup) &&
      (gradeBand === undefined || pack.gradeBand === gradeBand));
  }

  function toWorksheetData(id) {
    const pack = storyPacks.find(story => story.id === id);
    if (!pack) throw new RangeError(`Unknown English story pack: ${id}`);

    const { title, titleZh, topicGroup, gradeBand, storySentences, partA, partB, partC } = pack;
    return {
      id, title, titleZh, topicGroup, gradeBand,
      student: {
        storySentences: storySentences.map(({ en }) => en),
        partA: partA.map(({ zh }) => ({ zh })),
        partB: partB.map(({ pattern, zh }) => ({ pattern, zh })),
        partC: partC.map(({ question, options }) => ({ question, options: [...options] }))
      },
      parent: {
        storySentences: storySentences.map(({ en, zh }) => ({ en, zh })),
        partA: partA.map(({ answer }) => ({ answer })),
        partB: partB.map(({ answer }) => ({ answer })),
        partC: partC.map(({ options, correctIndex, answerZh, explanationZh }) => ({
          correctIndex, answer: options[correctIndex], answerZh, explanationZh
        }))
      }
    };
  }

  const api = { storyPacks, filterStoryPacks, toWorksheetData };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.EnglishStoryPacks = api;
})(typeof window === 'undefined' ? null : window);
