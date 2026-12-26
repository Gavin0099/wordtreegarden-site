import {CHARACTER_BANK, CHARACTER_BANK_VERSION} from './character-bank.js';
import {characterPaper, characterStudentView, renderCharacterPaper} from './character-paper.js';

const $ = id => document.getElementById(id), chosen = name => document.querySelector(`input[name=${name}]:checked`).value;
function fit() {
  const area = $('idiom-preview'), sheet = area.firstElementChild, zoom = Math.min(1, area.clientWidth / (210 * 96 / 25.4));
  area.style.setProperty('--idiom-zoom', zoom);
  area.style.setProperty('height', `${Math.ceil(sheet.offsetHeight * zoom)}px`);
}
function draw() {
  const paper = characterPaper(CHARACTER_BANK, CHARACTER_BANK_VERSION, chosen('character-band')), answers = chosen('character-part') === 'answers', sheet = document.createElement('div');
  sheet.className = 'idiom-paper';
  $('idiom-preview').replaceChildren(sheet);
  renderCharacterPaper(sheet, answers ? paper : characterStudentView(paper), {answers});
  fit();
}
await document.fonts?.ready;
$('character-settings').addEventListener('change', draw);
$('character-print').addEventListener('click', () => window.print());
window.addEventListener('resize', fit);
draw();
