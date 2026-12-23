(() => {
  'use strict';

  const grade = document.querySelector('#story-grade');
  const topic = document.querySelector('#story-topic');
  const choice = document.querySelector('#story-choice');
  const includeAnswers = document.querySelector('#story-with-answers');
  const print = document.querySelector('#story-print');
  const status = document.querySelector('#story-exam-status');
  const preview = document.querySelector('#story-preview');
  const packs = window.EnglishStoryPacks;
  const illustrations = {
    'my-breakfast': { src: '/assets/story-breakfast.webp', alt: '孩子坐在餐桌前，椅旁放著書包。', width: 960, height: 640 },
    'my-pet-cat': { src: '/assets/story-pet-cat.webp', alt: '一隻貓安靜坐在窗邊。', width: 960, height: 640 },
    'in-my-classroom': { src: '/assets/story-in-my-classroom.webp', alt: '兩位同學並肩坐在課桌前，桌上各放著一張空白畫紙。', width: 960, height: 640 },
    'a-rainy-day': { src: '/assets/story-a-rainy-day.webp', alt: '兩個孩子並肩坐在窗臺旁，看雨水沿著玻璃滑落。', width: 960, height: 640 },
    'sunday-with-my-family': { src: '/assets/story-sunday-with-my-family.webp', alt: '一家四口圍坐桌旁，桌中央放著一個蓋起來的藤籃。', width: 960, height: 640 },
    'after-school-sports': { src: '/assets/story-after-school-sports.webp', alt: '幾個孩子在操場上集合，其中一人戴著棒球手套。', width: 960, height: 640 }
  };
  if (!packs) {
    status.textContent = '短文載入失敗，請重新整理頁面。';
    return;
  }

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function english(tag, text) {
    const node = element(tag, text);
    node.lang = 'en';
    return node;
  }

  function sheet(data, className, label) {
    const page = element('article', undefined, `story-exam-sheet ${className}`);
    const header = element('header', undefined, 'story-sheet-header');
    const title = english('h2', data.title);
    header.append(element('p', label), title, element('p', `${data.titleZh} · ${data.topicGroup} · 建議${data.gradeBand}`));
    page.append(header);
    return page;
  }

  function section(page, title, instructions) {
    const part = element('section', undefined, 'story-exam-part');
    part.append(element('h3', title));
    if (instructions) part.append(element('p', instructions, 'story-exam-instructions'));
    page.append(part);
    return part;
  }

  function orderedQuestions(part, items, renderItem) {
    const list = element('ol', undefined, 'story-exam-questions');
    items.forEach((question, index) => {
      const row = element('li');
      renderItem(row, question, index);
      list.append(row);
    });
    part.append(list);
    return list;
  }

  function addFooter(page) {
    page.append(element('footer', '字樹花園 · wordtreegarden.com', 'story-sheet-footer'));
  }

  function studentSheet(data) {
    const page = sheet(data, 'student-sheet', '英文情境短文考卷 · 學生卷');
    const { storySentences, partA, partB, partC } = data.student;
    const identity = element('div', undefined, 'story-exam-identity');
    for (const label of ['姓名', '日期']) {
      const field = element('span', label);
      field.append(element('span', undefined, 'story-writing-line'));
      identity.append(field);
    }
    page.append(identity);

    const passage = english('p', storySentences.join(' '));
    passage.className = 'story-exam-passage';
    const art = illustrations[data.id];
    if (art) {
      const image = element('img', undefined, 'story-exam-art');
      image.addEventListener('error', () => image.remove(), { once: true });
      Object.assign(image, art);
      passage.prepend(image);
    }
    page.append(passage);

    const vocabulary = section(page, 'Part A 單字', '看中文，在格線上寫出英文單字。');
    const words = orderedQuestions(vocabulary, partA, (row, { zh }) => {
      row.append(element('span', zh), element('span', undefined, 'story-writing-line'));
    });
    words.classList.add('story-exam-vocabulary');

    const sentences = section(page, 'Part B 句型填空', '依中文提示，填入缺少的英文單字。');
    orderedQuestions(sentences, partB, (row, { pattern, zh }) => {
      const [before, after] = pattern.split('___');
      const prompt = english('span');
      const blank = element('span', undefined, 'story-writing-line');
      blank.setAttribute('role', 'img');
      blank.setAttribute('aria-label', 'Blank');
      prompt.append(before, blank, after);
      row.append(prompt, element('span', zh, 'story-exam-hint'));
    });

    const reading = section(page, 'Part C 閱讀理解', '讀完短文，圈出每題的正確選項。');
    orderedQuestions(reading, partC, (row, { question, options }) => {
      const choices = element('ol', undefined, 'story-exam-options');
      choices.append(...options.map(option => english('li', option)));
      row.append(english('span', question), choices);
    });
    addFooter(page);
    return page;
  }

  function parentSheet(data) {
    const page = sheet(data, 'parent-answer-sheet', '家長答案與解析');
    const { storySentences, partA, partB, partC } = data.parent;
    section(page, '短文繁中譯文').append(element('p', storySentences.map(({ zh }) => zh).join(''), 'story-exam-passage'));

    const vocabulary = section(page, 'Part A 單字答案');
    const words = orderedQuestions(vocabulary, partA, (row, { answer }, index) => {
      row.append(`${data.student.partA[index].zh}：`, english('strong', answer));
    });
    words.classList.add('story-exam-vocabulary');

    const sentences = section(page, 'Part B 句型答案');
    orderedQuestions(sentences, partB, (row, { answer }, index) => {
      const { pattern, zh } = data.student.partB[index];
      row.append(english('strong', pattern.replace('___', answer)), element('span', zh, 'story-exam-hint'));
    });

    const reading = section(page, 'Part C 閱讀理解答案與解析');
    orderedQuestions(reading, partC, (row, { correctIndex, answer, answerZh, explanationZh }) => {
      row.append(english('strong', `${'ABC'[correctIndex]}. ${answer}`), element('span', answerZh, 'story-exam-hint'), element('p', explanationZh));
    });
    addFooter(page);
    return page;
  }

  function renderPreview() {
    const hasStory = Boolean(choice.value);
    print.disabled = !hasStory;
    includeAnswers.disabled = !hasStory;
    if (!hasStory) {
      preview.replaceChildren();
      return;
    }
    const data = packs.toWorksheetData(choice.value);
    preview.replaceChildren(studentSheet(data));
    if (includeAnswers.checked) preview.append(parentSheet(data));
  }

  function trackGeneration() {
    window.wtgTrack?.('tool_generate', {tool: 'en_story_exam'});
  }

  function applyFilters(event) {
    const matches = packs.filterStoryPacks({ gradeBand: grade.value || undefined, topicGroup: topic.value || undefined });
    const selected = choice.value;
    choice.replaceChildren(...matches.map(pack => new Option(`${pack.titleZh} · ${pack.title}`, pack.id)));
    if (matches.some(pack => pack.id === selected)) choice.value = selected;
    choice.disabled = !matches.length;
    status.textContent = matches.length ? `共 ${matches.length} 篇短文` : '沒有符合條件的短文，請更換年段或主題。';
    renderPreview();
    if (event?.isTrusted && !matches.length) window.wtgToolStep?.('generate_blocked', 'empty');
    if (event && choice.value && choice.value !== selected) trackGeneration();
  }

  for (const name of new Set(packs.storyPacks.map(pack => pack.topicGroup))) {
    topic.add(new Option(name, name));
  }
  grade.disabled = false;
  topic.disabled = false;
  grade.addEventListener('change', applyFilters);
  topic.addEventListener('change', applyFilters);
  choice.addEventListener('change', () => {
    renderPreview();
    if (choice.value) trackGeneration();
  });
  includeAnswers.addEventListener('change', renderPreview);
  print.addEventListener('click', async () => {
    const student = preview.querySelector('.student-sheet');
    const image = student?.querySelector('.story-exam-art');
    // Print synchronously once loaded; iOS may drop a print that follows an await.
    if (image && !(image.complete && image.naturalWidth)) {
      print.disabled = true;
      await image.decode().catch(() => image.remove());
      if (!student.isConnected) return;
      print.disabled = false;
    }
    window.wtgTrack?.('print_request', {tool: 'en_story_exam', method: 'print_dialog'});
    window.print();
  });
  applyFilters();
})();
