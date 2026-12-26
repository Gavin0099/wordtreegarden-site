// Draws an idiom paper as fixed-size A4 pages. The student paper receives studentView() data only.
import {el} from './math-draw.js';
import {IDIOM_BANDS, IDIOM_KINDS} from './idiom-engine.js';
const HOW = {fill: '看注音，在格子裡寫出國字。', meaning: '把正確意思的編號寫在（　）裡。', context: '把最適合的成語編號寫在（　）裡，讓句子說得通。'};
const MARKS = ['①', '②', '③'], blank = () => el('i', 'idiom-blank');

// One character with its zhuyin on the right. The tone sits beside the last symbol; the light tone sits on top.
export function cell(character, zhuyin, write = false) {
  const [, light, symbols, tone] = /^(˙?)([ㄅ-ㄩ]+)([ˊˇˋ]?)$/.exec(zhuyin);
  const sound = el('span', 'idiom-zhuyin', light ? el('i', '', light) : null, ...[...symbols].map((c, i) => el('span', '', c, i === symbols.length - 1 && tone ? el('b', '', tone) : null)));
  return el('span', write ? 'idiom-cell idiom-write' : 'idiom-cell', el('span', 'idiom-character', character ?? ''), sound);
}
// Grades 1–2 see zhuyin beside every idiom; older children only beside the characters they write.
const word = (term, zhuyin, low) => low ? el('span', 'idiom-word', ...[...term].map((c, i) => cell(c, zhuyin[i]))) : term;

// Fixed sentences of the paper, with the readings grades 1–2 see. '-' stands for punctuation.
const SOUNDS = {
  "看注音，在格子裡寫出國字。": "ㄎㄢˋ ㄓㄨˋ ㄧㄣ - ㄗㄞˋ ㄍㄜˊ ˙ㄗ ㄌㄧˇ ㄒㄧㄝˇ ㄔㄨ ㄍㄨㄛˊ ㄗˋ -",
  "把正確意思的編號寫在（　）裡。": "ㄅㄚˇ ㄓㄥˋ ㄑㄩㄝˋ ㄧˋ ˙ㄙ ˙ㄉㄜ ㄅㄧㄢ ㄏㄠˋ ㄒㄧㄝˇ ㄗㄞˋ - - - ㄌㄧˇ -",
  "把最適合的成語編號寫在（　）裡，讓句子說得通。": "ㄅㄚˇ ㄗㄨㄟˋ ㄕˋ ㄏㄜˊ ˙ㄉㄜ ㄔㄥˊ ㄩˇ ㄅㄧㄢ ㄏㄠˋ ㄒㄧㄝˇ ㄗㄞˋ - - - ㄌㄧˇ - ㄖㄤˋ ㄐㄩˋ ˙ㄗ ㄕㄨㄛ ˙ㄉㄜ ㄊㄨㄥ -",
  "看注音寫國字": "ㄎㄢˋ ㄓㄨˋ ㄧㄣ ㄒㄧㄝˇ ㄍㄨㄛˊ ㄗˋ",
  "選出正確的意思": "ㄒㄩㄢˇ ㄔㄨ ㄓㄥˋ ㄑㄩㄝˋ ˙ㄉㄜ ㄧˋ ˙ㄙ",
  "選出適合的成語": "ㄒㄩㄢˇ ㄔㄨ ㄕˋ ㄏㄜˊ ˙ㄉㄜ ㄔㄥˊ ㄩˇ",
  "是什麼意思？": "ㄕˋ ㄕㄣˊ ˙ㄇㄜ ㄧˋ ˙ㄙ -"
};
const sounds = text => SOUNDS[text].split(' ').map(z => z === '-' ? '' : z);
// Text with zhuyin beside every character. A mark stays with the character it belongs to, so no line starts with a comma.
export function spell(text, zhuyin) {
  const pieces = [], opens = '「『（';
  let waiting = '';
  [...text].forEach((c, i) => {
    if (zhuyin[i]) { pieces.push(el('span', 'idiom-word', waiting || null, cell(c, zhuyin[i]))); waiting = ''; }
    else if (waiting || opens.includes(c) || !pieces.length) waiting += c;
    else pieces.at(-1).append(c);
  });
  return waiting ? [...pieces, waiting] : pieces;
}
const fixed = (text, low) => low ? spell(text, sounds(text)) : [text];

// The gap is one piece, so it never breaks over two lines.
function gap(prompt, zhuyin) {
  const at = prompt.indexOf('（　　）'), part = (from, to) => zhuyin ? spell(prompt.slice(from, to), zhuyin.slice(from, to)) : [prompt.slice(from, to)];
  return [...part(0, at), el('i', 'idiom-gap'), ...part(at + 4)];
}

function studentItem(item, kind, low) {
  const lines = {
    fill: () => [el('p', 'idiom-sentence', ...low ? spell(item.before, item.beforeZhuyin) : [item.before], el('span', 'idiom-word', ...item.characters.map((c, i) => c && !low ? el('span', 'idiom-cell', el('span', 'idiom-character', c)) : cell(c, item.zhuyin[i], !c))), ...low ? spell(item.after, item.afterZhuyin) : [item.after])],
    meaning: () => [el('p', 'idiom-lead', el('span', 'idiom-pick', '（　　）'), '「', word(item.term, item.zhuyin, low), ...low ? ['」', ...fixed('是什麼意思？', true)] : ['」是什麼意思？']),
      el('p', 'idiom-options', ...item.options.map((o, i) => el('span', '', `${MARKS[i]} `, ...low ? spell(o, item.optionZhuyin[i]) : [o])))],
    context: () => [el('p', 'idiom-lead', el('span', 'idiom-pick', '（　　）'), ...gap(item.prompt, low && item.textZhuyin)),
      el('p', 'idiom-options idiom-short', ...item.options.map((o, i) => el('span', '', `${MARKS[i]} `, word(o, item.optionZhuyin[i], low))))],
  };
  return el('div', 'idiom-item', el('span', 'idiom-number', `${item.number}.`), el('div', '', ...lines[kind]()));
}
function answerItem(item, kind) {
  const answer = kind === 'fill' ? item.answerText : `${MARKS[item.answer]} ${item.answerText}`;
  return el('div', 'idiom-item', el('span', 'idiom-number', `${item.number}.`), el('div', '',
    el('p', '', el('strong', '', `答案：${answer}`)), el('p', '', `解析：${item.explanation}`), el('p', 'idiom-meaning', `「${item.term}」：${item.meaning}。`)));
}
function header(data, answers) {
  const count = data.sections.reduce((n, s) => n + s.items.length, 0);
  return el('header', 'idiom-head', el('p', 'print-brand', '字樹花園 · 字樹學習園地 · wordtreegarden.com'),
    el('h2', '', `國小成語練習單${answers ? '　答案與解析' : ''}`),
    el('p', 'idiom-subtitle', `${IDIOM_BANDS[data.config.band]}${data.config.themes.length ? `｜主題：${data.config.themes.join('、')}` : ''}｜共 ${count} 題`),
    answers ? el('p', 'idiom-note', '給家長：請和孩子的練習單分開列印。先聽孩子說說為什麼，再一起看解析。')
      : el('p', 'idiom-fields', ...['班級', '座號', '姓名', '日期', '得分'].map(name => el('span', '', name, blank()))));
}
// Share the empty space of a page between its questions.
export function fill(page) {
  const body = page.querySelector('.idiom-body');
  for (let extra = 16; extra > 0; extra -= 1) {
    page.style.setProperty('--idiom-extra', `${extra}mm`);
    if (body.scrollHeight <= body.clientHeight) return;
  }
  page.style.setProperty('--idiom-extra', '0mm');
}

export async function renderIdiomPaper(container, data, {answers = false} = {}) {
  await document.fonts?.ready;
  container.replaceChildren();
  const pages = [], low = data.config.band === 'low';
  let body;
  const newPage = () => {
    body = el('div', 'idiom-body');
    pages.push(el('article', `idiom-page${answers ? ' idiom-answers' : ''}`, body, el('footer', 'idiom-foot')));
    container.append(pages.at(-1));
  };
  const place = (...nodes) => {
    const box = el('section', 'idiom-chunk', ...nodes);
    body.append(box);
    if (body.scrollHeight <= body.clientHeight) return true;
    box.remove();
    return false;
  };
  newPage(); body.append(header(data, answers));
  data.sections.forEach(({kind, items}, k) => items.forEach((item, i) => {
    const nodes = () => [i ? null : el('h3', '', `${'一二三'[k]}、`, ...fixed(IDIOM_KINDS[kind], low && !answers), answers ? null : el('small', '', ...fixed(HOW[kind], low))), answers ? answerItem(item, kind) : studentItem(item, kind, low)];
    if (place(...nodes())) return;
    newPage();
    if (!place(...nodes())) throw new Error('A question is taller than one page');
  }));
  if (answers) {
    const about = () => el('p', 'idiom-about', '題目由字樹花園原創，內容待教師審閱。詞目與讀音查核自教育部《成語典》與《重編國語辭典修訂本》。年段是字樹花園的建議，不是課綱指定的清單。');
    if (!place(about())) { newPage(); place(about()); }
  } else pages.forEach(fill);
  pages.forEach((page, i) => page.querySelector('.idiom-foot').append(el('span', '', `練習單編號 ${data.paperId}`), el('span', '', '字樹花園 wordtreegarden.com'), el('span', '', `第 ${i + 1} 頁，共 ${pages.length} 頁`)));
  return pages.length;
}
