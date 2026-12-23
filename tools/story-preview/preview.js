import { story, exercises, storyboard } from './story-data.js';

const byId = id => document.getElementById(id);
const vocabulary = new Map(story.vocabulary.map(word => [word.id, word]));
const wordsBySpelling = new Map(story.vocabulary.map(word => [word.spelling.toLowerCase(), word]));
const paragraphs = new Map(story.paragraphs.map(paragraph => [paragraph.id, paragraph]));
const sentences = story.paragraphs.flatMap(paragraph => paragraph.sentences);
const sentencesById = new Map(sentences.map(sentence => [sentence.id, sentence.text]));
const spellingAnswers = new Map(exercises.parentAnswers.spelling.map(answer => [answer.questionId, answer.answer]));
const comprehensionAnswers = new Map(exercises.parentAnswers.comprehension.map(answer => [answer.questionId, answer]));
const wordPattern = /[a-z]+/gi;
const english = (element, text) => {
  element.lang = 'en';
  element.textContent = text;
  return element;
};

function node(tag, className = '', text = '') {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}

function button(label, type = 'button') {
  const element = node('button', 'wtg-action', label);
  element.type = type;
  return element;
}

function wordEvidence(word) {
  return sentences.find(sentence => sentence.text.match(wordPattern).some(token => token.toLowerCase() === word.spelling.toLowerCase())).text;
}

function appendEvidence(target, lines) {
  for (const line of lines) target.append(english(node('blockquote', 'evidence'), line));
}

const [artwork] = story.artworkManifest;
const sceneAlts = [
  'Sam 的紅帽子放在袋子上。',
  '身上有泥巴的貓坐在紅帽子上。',
  'Ben 拿抹布給 Sam，紅帽子上沾著泥巴。',
  'Sam 戴上清理乾淨的紅帽子。',
];
const reader = byId('reader');
const practice = byId('practice');
const previous = byId('previous');
const next = byId('next');
let page = 0;
let practiceReady = false;

function renderArtwork(frame, paragraph) {
  const index = paragraph ? artwork.scenes.find(scene => scene.paragraphId === paragraph.id).sceneIndex : artwork.coverSceneIndex;
  frame.hidden = false;
  frame.classList.add('scene', `scene-${index}`);
  frame.style.aspectRatio = `${storyboard.width} / ${storyboard.height}`;
  const image = node('img');
  image.src = 'storyboard.png';
  image.alt = sceneAlts[index];
  frame.replaceChildren(image);
}

function renderParagraph(text) {
  const paragraph = node('p', 'story-paragraph');
  paragraph.lang = 'en';
  const hint = node('div', 'word-hint');
  hint.id = 'word-hint';
  hint.setAttribute('role', 'status');
  let offset = 0;
  let selected;
  for (const match of text.matchAll(/([a-z]+)[.,!?;:]*/gi)) {
    const [display, token] = match;
    const word = wordsBySpelling.get(token.toLowerCase());
    paragraph.append(text.slice(offset, match.index));
    offset = match.index + display.length;
    if (!word) {
      paragraph.append(display);
      continue;
    }
    const trigger = node('button', 'word-button', display);
    trigger.type = 'button';
    trigger.setAttribute('aria-label', token);
    trigger.setAttribute('aria-pressed', 'false');
    trigger.setAttribute('aria-controls', hint.id);
    trigger.addEventListener('click', () => {
      const close = selected === trigger;
      selected?.setAttribute('aria-pressed', 'false');
      selected = close ? null : trigger;
      if (close) {
        hint.replaceChildren();
      } else {
        trigger.setAttribute('aria-pressed', 'true');
        hint.replaceChildren(english(node('strong'), word.spelling), ` ${word.ipa} · ${word.meaningCueZh}`);
      }
    });
    paragraph.append(trigger);
  }
  paragraph.append(text.slice(offset));
  byId('page-content').replaceChildren(paragraph, hint);
}

function showReader(focus = true) {
  practice.hidden = true;
  reader.hidden = false;
  const paragraph = story.paragraphs[page - 1];
  reader.classList.toggle('cover', page === 0);
  byId('page-number').textContent = page === 0 ? '封面' : `第 ${page} / ${story.paragraphs.length} 頁`;
  const title = english(byId('reader-title'), story.title.en);
  if (paragraph) {
    renderParagraph(paragraph.text);
  } else {
    byId('page-content').replaceChildren(node('p', 'cover-translation', story.title.zh));
  }
  if (storyboard) {
    const frame = byId('artwork');
    frame.className = '';
    renderArtwork(frame, paragraph);
  }
  previous.disabled = page === 0;
  next.textContent = page === 0 ? '開始閱讀' : page === story.paragraphs.length ? '開始練習' : '下一頁';
  if (focus) title.focus();
}

function showPractice() {
  if (!practiceReady) {
    renderWordCards();
    renderSpelling();
    renderOrder();
    renderComprehension();
    practiceReady = true;
  }
  reader.hidden = true;
  practice.hidden = false;
  byId('practice-title').focus();
}

function renderWordCards() {
  for (const item of exercises.visualVocabulary) {
    const word = vocabulary.get(item.vocabularyId);
    const card = node('details', 'word-card');
    card.append(english(node('summary'), word.spelling));
    card.addEventListener('toggle', () => {
      if (!card.open || card.childElementCount > 1) return;
      card.append(node('p', '', `${word.ipa} · ${word.meaningCueZh}`),
        node('p', '', item.cueZh), english(node('p'), item.phonics.join(' · ')));
      appendEvidence(card, [wordEvidence(word)]);
    });
    byId('word-cards').append(card);
  }
}

function feedback() {
  const element = node('div', 'answer-feedback');
  element.setAttribute('role', 'status');
  return element;
}

function showFeedback(target, correct, evidence, explanation = '') {
  target.dataset.correct = String(correct);
  target.replaceChildren(node('strong', '', correct ? '答對了' : '答錯了，再試一次'), node('div', '', '依據句'));
  appendEvidence(target, evidence);
  if (explanation) target.append(node('div', '', explanation));
}

function clearFeedback(target) {
  delete target.dataset.correct;
  target.replaceChildren();
}

function renderSpelling() {
  for (const question of exercises.spelling) {
    const word = vocabulary.get(question.vocabularyId);
    const form = node('form', 'practice-question');
    const row = node('div', 'spelling-row');
    const input = node('input');
    input.id = question.id;
    input.maxLength = 1;
    input.required = true;
    input.pattern = '[a-zA-Z]';
    input.autocomplete = 'off';
    input.setAttribute('autocapitalize', 'off');
    input.spellcheck = false;
    const mask = english(node('label'), question.mask);
    mask.htmlFor = input.id;
    const result = feedback();
    row.append(mask, input, button('檢查拼字', 'submit'));
    form.append(row, result);
    form.addEventListener('input', () => clearFeedback(result));
    form.addEventListener('submit', event => {
      event.preventDefault();
      const spelling = question.mask.replace('_', input.value.toLowerCase());
      showFeedback(result, spelling === spellingAnswers.get(question.id), [wordEvidence(word)]);
    });
    byId('spelling').append(form);
  }
}

function renderOrder() {
  const { cards, promptZh } = exercises.storyOrder;
  const answers = exercises.parentAnswers.storyOrder;
  const list = byId('order-cards');
  const result = byId('order-feedback');
  const order = cards.map((_, index) => index);
  byId('order-prompt').textContent = promptZh;

  function draw() {
    list.replaceChildren(...order.map((cardIndex, position) => {
      const card = cards[cardIndex];
      const item = node('li');
      const row = node('div', 'order-row');
      const controls = node('div', 'order-buttons');
      for (const [delta, name, arrow] of [[-1, '往前移', '↑'], [1, '往後移', '↓']]) {
        const move = button(arrow);
        move.setAttribute('aria-label', `${name}：${card.textZh}`);
        move.disabled = position + delta < 0 || position + delta >= order.length;
        move.addEventListener('click', () => {
          const destination = position + delta;
          [order[position], order[destination]] = [order[destination], order[position]];
          clearFeedback(result);
          draw();
          const moved = list.children[destination].querySelectorAll('button');
          const sameDirection = moved[delta < 0 ? 0 : 1];
          (sameDirection.disabled ? [...moved].find(control => !control.disabled) : sameDirection).focus();
        });
        controls.append(move);
      }
      row.append(node('span', '', card.textZh), controls);
      item.append(row);
      return item;
    }));
  }

  draw();
  byId('check-order').addEventListener('click', () => {
    const correct = order.every((value, index) => value === answers[index]);
    const evidence = answers.flatMap(index => paragraphs.get(cards[index].paragraphId).sentences.map(sentence => sentence.text));
    showFeedback(result, correct, evidence);
  });
}

function renderComprehension() {
  for (const question of exercises.comprehension) {
    const form = node('form', 'practice-question');
    const field = node('fieldset');
    const result = feedback();
    field.append(node('legend', '', question.promptZh));
    question.options.forEach((option, index) => {
      const label = node('label', 'answer-option');
      const input = node('input');
      input.type = 'radio';
      input.name = question.id;
      input.value = index;
      input.required = true;
      label.append(input, option);
      field.append(label);
    });
    form.append(field, button('檢查答案', 'submit'), result);
    form.addEventListener('change', () => clearFeedback(result));
    form.addEventListener('submit', event => {
      event.preventDefault();
      const selected = Number(new FormData(form).get(question.id));
      const answer = comprehensionAnswers.get(question.id);
      showFeedback(result, selected === answer.optionIndex,
        answer.evidenceSentenceIds.map(id => sentencesById.get(id)), answer.explanationZh);
    });
    byId('comprehension').append(form);
  }
}

function renderParentAnswers() {
  const content = byId('parent-content');
  content.append(node('h3', '', '拼字填空'));
  const spelling = node('ul');
  for (const { id } of exercises.spelling) spelling.append(english(node('li'), spellingAnswers.get(id)));
  content.append(spelling, node('h3', '', '故事排序'));
  const order = node('ol');
  for (const index of exercises.parentAnswers.storyOrder) order.append(node('li', '', exercises.storyOrder.cards[index].textZh));
  content.append(order, node('h3', '', '閱讀理解'));
  const comprehension = node('ol');
  for (const question of exercises.comprehension) {
    const answer = comprehensionAnswers.get(question.id);
    const item = node('li', 'parent-answer');
    item.append(node('strong', '', question.promptZh), node('p', '', question.options[answer.optionIndex]));
    appendEvidence(item, answer.evidenceSentenceIds.map(id => sentencesById.get(id)));
    item.append(node('p', '', answer.explanationZh));
    comprehension.append(item);
  }
  content.append(comprehension);
}

previous.addEventListener('click', () => {
  page -= 1;
  showReader();
});
next.addEventListener('click', () => {
  if (page === story.paragraphs.length) {
    showPractice();
  } else {
    page += 1;
    showReader();
  }
});
byId('back-to-story').addEventListener('click', () => showReader());
byId('parent-answers').addEventListener('toggle', event => {
  if (event.currentTarget.open && !byId('parent-content').hasChildNodes()) renderParentAnswers();
});
showReader(false);

const printPages = byId('print-pages');
const printButton = byId('print-button');
const printStatus = byId('print-status');
const printOptions = ['story', 'student', 'parent'].map(section => byId(`print-${section}`));
const printWords = exercises.visualVocabulary.map(item => vocabulary.get(item.vocabularyId));
const optionLabel = (index, text) => `${String.fromCharCode(65 + index)}. ${text}`;

function printSheet(title, section, label) {
  const sheet = node('section', 'print-sheet');
  sheet.dataset.section = section;
  sheet.append(node('p', 'print-kicker', label), node('h2', '', title));
  return sheet;
}

function printStory() {
  return [null, ...story.paragraphs].map((paragraph, index) => {
    const label = index === 0 ? '封面' : `故事第 ${index} 頁`;
    const sheet = printSheet(story.title.en, 'story', label);
    sheet.querySelector('h2').lang = 'en';
    if (storyboard) {
      const frame = node('div', 'print-scene');
      renderArtwork(frame, paragraph);
      // Fit one whole scene within the illustration area, including tall artwork.
      frame.style.width = `${Math.min(186, 176 * storyboard.width / storyboard.height)}mm`;
      frame.firstElementChild.addEventListener('error', () => { frame.hidden = true; });
      sheet.append(frame);
    }
    const text = node('p', 'print-story-text', paragraph ? paragraph.text : story.title.zh);
    if (paragraph) text.lang = 'en';
    sheet.append(text);
    return sheet;
  });
}

// Use the unmarked questions from the source, even after an online attempt.
function printStudent() {
  const words = printSheet('單字意思', 'student', '學生練習 1 / 3');
  words.append(node('p', '', '讀一讀英文單字，在橫線上寫出中文意思。'));
  const wordList = node('ol');
  for (const word of printWords) {
    const item = node('li', 'print-question');
    const row = node('div', 'print-response');
    row.append(english(node('strong', 'print-word'), word.spelling), node('span', 'print-line'));
    item.append(row);
    wordList.append(item);
  }
  words.append(wordList);

  const spelling = printSheet('拼字填空與故事排序', 'student', '學生練習 2 / 3');
  spelling.append(node('h3', '', '拼字填空'), node('p', '', '在方格裡填入缺少的一個英文字母。'));
  const masks = node('ol');
  for (const { mask } of exercises.spelling) {
    const item = node('li', 'print-question');
    const row = node('div', 'print-response');
    const word = english(node('span', 'print-mask'), '');
    const [left, right] = mask.split('_');
    word.append(left, node('span', 'print-box'), right);
    row.append(word);
    item.append(row);
    masks.append(item);
  }
  spelling.append(masks, node('h3', '', '故事排序'),
    node('p', '', '在每張卡前的方格填入 1 到 4。最先發生的填 1。'));
  const cards = node('ul', 'print-order'); // No item numbers beside boxes that ask for numbers.
  // The exercise JSON stores the cards in their shuffled display order.
  for (const card of exercises.storyOrder.cards) {
    const item = node('li', 'print-question');
    const row = node('div', 'print-response');
    row.append(node('span', 'print-box'), node('span', '', card.textZh));
    item.append(row);
    cards.append(item);
  }
  spelling.append(cards);

  const reading = printSheet('閱讀理解', 'student', '學生練習 3 / 3');
  reading.append(node('p', '', '圈出每題最適合的答案。'));
  const questions = node('ol');
  for (const question of exercises.comprehension) {
    const item = node('li', 'print-question');
    const choices = node('div', 'print-choice-list');
    question.options.forEach((option, index) => choices.append(node('span', '', optionLabel(index, option))));
    item.append(node('p', '', question.promptZh), choices);
    questions.append(item);
  }
  reading.append(questions);
  return [words, spelling, reading];
}

function printParent() {
  const sheet = printSheet('家長答案', 'parent', story.title.zh);
  const keys = node('div', 'print-keys');
  const meanings = node('section');
  const wordList = node('ol');
  for (const word of printWords) {
    const item = node('li');
    item.append(english(node('span'), word.spelling), `：${word.meaningCueZh}`);
    wordList.append(item);
  }
  meanings.append(node('h3', '', '單字意思'), wordList);
  const spelling = node('section');
  const wordAnswers = node('ol');
  for (const { id } of exercises.spelling) wordAnswers.append(english(node('li'), spellingAnswers.get(id)));
  spelling.append(node('h3', '', '拼字填空'), wordAnswers);
  keys.append(meanings, spelling);
  const order = exercises.storyOrder.cards.map((_, index) => exercises.parentAnswers.storyOrder.indexOf(index) + 1);
  sheet.append(keys, node('h3', '', '故事排序'), node('p', '', `從上到下的方格依序填：${order.join('、')}`),
    node('h3', '', '閱讀理解'));
  const reading = node('ol');
  for (const question of exercises.comprehension) {
    const answer = comprehensionAnswers.get(question.id);
    const item = node('li', 'print-question');
    item.append(node('strong', '', optionLabel(answer.optionIndex, question.options[answer.optionIndex])),
      node('p', '', answer.explanationZh));
    appendEvidence(item, answer.evidenceSentenceIds.map(id => sentencesById.get(id)));
    reading.append(item);
  }
  sheet.append(reading);
  return [sheet];
}

const printSections = [printStory, printStudent, printParent];
const maxSheetHeight = 263 * 96 / 25.4; // A4 less 12 mm margins and 10 mm of clearance.
let pendingPrint = null;
let printing = false;

function updatePrintSelection() {
  const cancelled = pendingPrint !== null;
  pendingPrint = null;
  printPages.replaceChildren(...printSections.flatMap((render, index) => printOptions[index].checked ? render() : []));
  printButton.disabled = !printPages.childElementCount;
  printStatus.textContent = printButton.disabled ? '請至少勾選一項列印內容。' :
    cancelled ? '列印內容已變更，請再按一次列印。' : '';
}

for (const option of printOptions) option.addEventListener('change', updatePrintSelection);
updatePrintSelection();

printButton.addEventListener('click', () => {
  if (printing || pendingPrint || !printPages.childElementCount) return;
  const images = [...printPages.querySelectorAll('img')];
  const pending = images.filter(image => !image.complete);

  function printSelected() {
    const failed = images.filter(image => !image.naturalWidth);
    for (const image of failed) image.parentElement.hidden = true;
    if ([...printPages.children].some(sheet => sheet.getBoundingClientRect().height > maxSheetHeight)) {
      printStatus.textContent = '有頁面超出 A4 列印範圍，請縮小瀏覽器文字後再試。';
      printButton.disabled = false;
      return;
    }
    printing = true;
    printButton.disabled = true;
    for (const option of printOptions) option.disabled = true;
    printStatus.textContent = failed.length ? '插圖無法載入，將列印文字。' : '';
    window.print();
    setTimeout(finishPrint, 3000); // Some iOS versions do not send afterprint.
  }

  if (!pending.length) {
    printSelected(); // Keep the print call in the click event on iOS.
    return;
  }
  printButton.disabled = true;
  printStatus.textContent = '正在載入插圖，請稍候。';
  const request = Promise.allSettled(pending.map(image => image.decode()));
  pendingPrint = request;
  request.then(() => {
    if (pendingPrint !== request) return;
    pendingPrint = null;
    printSelected();
  });
});

function finishPrint() {
  if (!printing) return;
  printing = false;
  for (const option of printOptions) option.disabled = false;
  printButton.disabled = false;
}
window.addEventListener('afterprint', finishPrint);
