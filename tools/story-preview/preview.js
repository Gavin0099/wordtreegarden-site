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

function renderArtwork(paragraph) {
  const frame = byId('artwork');
  if (!storyboard) return;
  const index = paragraph ? artwork.scenes.find(scene => scene.paragraphId === paragraph.id).sceneIndex : artwork.coverSceneIndex;
  frame.hidden = false;
  frame.className = `scene scene-${index}`;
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
  renderArtwork(paragraph);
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
