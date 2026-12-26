// Radical, component and look-alike character questions: checks the bank and draws one fixed A4 paper for each band.
// Offline candidate. It borrows the page styles and the zhuyin drawing of the idiom paper.
import {el} from './math-draw.js';
import {fill, spell} from './idiom-layout.js';

export const CHARACTER_BANDS = Object.freeze({low: '低年級', middle: '中年級', high: '高年級'});
export const CHARACTER_TYPES = Object.freeze({radical: '部首', component: '部件', choose: '選字'});
const MARKS = ['①', '②', '③'], HAN = /\p{Script=Han}/u, SOUND = /^˙?[ㄅ-ㄩ]{1,3}[ˊˇˋ]?$/;
const filled = value => typeof value === 'string' && value.trim() !== '';

// Lists every problem in the bank. An empty list means it can be used.
export function validateCharacters(bank) {
  const out = [], ids = new Set(), prompts = new Set();
  for (const e of bank) {
    const add = why => out.push(`${e.id}: ${why}`), options = Array.isArray(e.options) ? e.options : [], right = options[e.answer];
    if (!/^chr-[lmh]\d+$/.test(e.id) || !Object.hasOwn(CHARACTER_BANDS, e.gradeBand) || e.id[4] !== e.gradeBand[0]) add('bad id or band');
    if (ids.has(e.id)) add('duplicate id'); ids.add(e.id);
    if (prompts.has(e.prompt)) add('duplicate question'); prompts.add(e.prompt);
    if (!Object.hasOwn(CHARACTER_TYPES, e.type)) add('bad type');
    if (!Number.isInteger(e.contentVersion) || e.contentVersion < 1) add('bad version');
    if (!filled(e.prompt) || !filled(e.explanation)) add('missing text');
    if (options.length !== 3 || new Set(options).size !== 3 || !options.every(filled)) add('needs three different choices');
    if (![0, 1, 2].includes(e.answer)) add('bad answer');
    if (!e.curriculumRefs?.length || e.curriculumRefs.some(x => !/^(4|Ab)-[ⅠⅡⅢ]-\d{1,2}$/.test(x))) add('bad curriculum code');
    if (!filled(e.sourceRef?.name) || !/^https:\/\//.test(e.sourceRef.url) || !/^\d{4}-\d{2}-\d{2}$/.test(e.sourceRef.checkedAt)) add('no source');
    const checked = new Map((e.checks ?? []).map(c => [c.character, c]));
    if (!checked.has(e.focus) || [...checked.values()].some(c => !HAN.test(c.radical ?? '') || !SOUND.test(c.zhuyin))) add('dictionary check missing');
    // The answer must agree with the dictionary record: a component of a character is not its radical.
    if (e.type === 'radical' && right !== `${checked.get(e.focus)?.radical}部`) add('radical differs from the dictionary');
    if (e.type !== 'radical' && options.some(o => !checked.has(o))) add('choice was not looked up');
    if (e.type === 'choose' && String(e.prompt).split('（　）').length !== 2) add('needs one gap');
    if (e.type === 'choose' && right !== e.focus) add('answer is not the word that was checked');
    const texts = [e.prompt, ...options], fits = t => e.readings?.[t]?.length === t.length && [...t].every((c, i) => HAN.test(c) ? SOUND.test(e.readings[t][i]) : e.readings[t][i] === '');
    if (e.gradeBand === 'low' ? !texts.every(t => typeof t === 'string' && fits(t)) : e.readings !== undefined) add('zhuyin does not fit the text');
  }
  return out;
}

// The answer moves to a fixed place that depends on the question number, so the paper is always the same.
export function characterPaper(bank, version, band) {
  if (!Object.hasOwn(CHARACTER_BANDS, band)) throw new Error('BAD_BAND');
  const items = bank.filter(e => e.gradeBand === band).map((e, i) => {
    const to = [1, 2, 0][i % 3], order = [0, 1, 2].filter(k => k !== e.answer); order.splice(to, 0, e.answer);
    return {number: i + 1, id: e.id, contentVersion: e.contentVersion, type: e.type, prompt: e.prompt, options: order.map(k => e.options[k]), answer: to, explanation: e.explanation, ...e.readings && {readings: e.readings}};
  });
  return {paperId: `K${version}-${band[0].toUpperCase()}`, band, items};
}
export const characterStudentView = ({paperId, band, items}) => ({paperId, band, items: items.map(({number, type, prompt, options, readings}) => ({number, type, prompt, options, ...readings && {readings}}))});

export function renderCharacterPaper(container, data, {answers = false} = {}) {
  const say = (item, text) => item.readings && !answers ? spell(text, item.readings[text]) : [text];
  const body = el('div', 'idiom-body', el('header', 'idiom-head', el('p', 'print-brand', '字樹花園 · 字樹學習園地 · wordtreegarden.com'),
    el('h2', '', `國小認字練習單${answers ? '　答案與解析' : ''}`), el('p', 'idiom-subtitle', `${CHARACTER_BANDS[data.band]}｜共 ${data.items.length} 題`),
    answers ? el('p', 'idiom-note', '給家長：請和孩子的練習單分開列印。') : el('p', 'idiom-fields', ...['班級', '座號', '姓名', '日期', '得分'].map(name => el('span', '', name, el('i', 'idiom-blank'))))));
  if (!answers) body.append(el('p', 'idiom-note', '把正確答案的編號寫在每題前面的（　　）裡。'));
  for (const item of data.items) body.append(el('section', 'idiom-chunk', el('div', 'idiom-item', el('span', 'idiom-number', `${item.number}.`), el('div', '',
    el('p', 'idiom-lead', el('span', 'idiom-pick', answers ? `（${MARKS[item.answer]}）` : '（　　）'), ...say(item, item.prompt)),
    el('p', 'idiom-options idiom-short', ...item.options.map((o, i) => el('span', '', `${MARKS[i]} `, ...say(item, o)))),
    ...answers ? [el('p', '', el('strong', '', `答案：${MARKS[item.answer]} ${item.options[item.answer]}`)), el('p', '', `解析：${item.explanation}`)] : []))));
  if (answers) body.append(el('p', 'idiom-about', '題目由字樹花園原創，內容待教師審閱。部首與讀音查核自教育部《重編國語辭典修訂本》。'));
  const page = el('article', `idiom-page${answers ? ' idiom-answers' : ''}`, body, el('footer', 'idiom-foot', el('span', '', `練習單編號 ${data.paperId}`), el('span', '', '字樹花園 wordtreegarden.com'), el('span', '', '第 1 頁，共 1 頁')));
  container.replaceChildren(page);
  if (body.scrollHeight > body.clientHeight) throw new Error('The paper is taller than one page');
  if (!answers) fill(page);
}
