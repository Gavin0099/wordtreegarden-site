// Which words a paper asks, and how its questions share the pages. No page state here.
const random = n => crypto.getRandomValues(new Uint32Array(1))[0] % n;
function shuffled(list) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) { const j = random(i + 1); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}
export const wordKey = ({word, pronunciation}) => JSON.stringify([word, pronunciation]);

// Draw `limit` words at random. Words in `asked` (keys of earlier papers) wait until the others had their turn.
// Two words that could look the same on the paper are never drawn together, so the paper may come out shorter.
export function drawWords(words, limit, type, asked = new Set()) {
  if (!limit || words.length <= limit) return {words, asked:new Set()};
  const readings = new Set(), texts = new Set(), drawn = [];
  const take = list => {
    for (const word of shuffled(list)) {
      if (drawn.length === limit) return;
      const reading = word.pronunciation.join(' ');
      if ((type !== 'zhuyin' && readings.has(reading)) || (type !== 'character' && texts.has(word.word))) continue;
      readings.add(reading); texts.add(word.word); drawn.push(word);
    }
  };
  const fresh = words.filter(word => !asked.has(wordKey(word)));
  take(fresh);
  // A new round starts once every word was asked. Words held back only because they look like a drawn one still wait.
  const wrapped = fresh.every(word => drawn.includes(word)) && drawn.length < limit;
  if (drawn.length < limit) take(words.filter(word => asked.has(wordKey(word))));
  // Long words of a page stand side by side, so the short ones do not leave tall gaps.
  const mixed = shuffled(drawn), ordered = [];
  for (let i = 0; i < mixed.length; i += PER_PAGE) ordered.push(...mixed.slice(i, i + PER_PAGE).sort((a, b) => Array.from(b.word).length - Array.from(a.word).length));
  return {words:ordered, asked:new Set([...(wrapped ? [] : asked), ...drawn.map(wordKey)])};
}

// Sizes are millimetres. A column holds a number, a label, the cells, and zhuyin on their right.
// A page holds up to 20 words, or 35 single characters. Each tier is as tall as its own longest word needs.
export const PER_PAGE = 20, CHARACTERS_PER_PAGE = 35;
const LIST_WIDTH = 180, LIST_HEIGHT = 190, HEAD_HEIGHT = 17, COLUMN_GAP = 3, CELL_WIDTH = 1.5, MIN_CELL = 11.5, MAX_CELL = 26;
function pageLayout(lengths) {
  const options = [];
  for (let columns = 1; columns <= lengths.length; columns++) {
    const longest = [];
    for (let i = 0; i < lengths.length; i += columns) longest.push(Math.max(...lengths.slice(i, i + columns)));
    const cell = Math.min(MAX_CELL, (LIST_WIDTH / columns - COLUMN_GAP) / CELL_WIDTH,
      (LIST_HEIGHT - HEAD_HEIGHT * longest.length) / longest.reduce((a, b) => a + b));
    const empty = columns * longest.length - lengths.length;
    options.push({columns, longest, cell, empty});
  }
  // Slightly smaller cells are worth it when they leave fewer holes in the last tier.
  const largest = Math.max(...options.map(o => o.cell)), enough = Math.max(largest * .9, Math.min(largest, MIN_CELL));
  return options.filter(o => o.cell >= enough).reduce((a, b) => b.empty < a.empty || (b.empty === a.empty && b.cell > a.cell) ? b : a);
}
export function paperPages(lengths) {
  const pages = [];
  for (let start = 0; start < lengths.length;) {
    const single = lengths.slice(start, start + CHARACTERS_PER_PAGE).every(n => n === 1);
    let count = Math.min(single ? CHARACTERS_PER_PAGE : PER_PAGE, lengths.length - start), layout;
    while ((layout = pageLayout(lengths.slice(start, start + count))).cell < MIN_CELL && count > 1) count--;
    const cell = Math.floor(layout.cell * 10) / 10;
    pages.push({start, count, columns:layout.columns, cell, tiers:layout.longest.map(n => Math.round(HEAD_HEIGHT + cell * n))});
    start += count;
  }
  return pages;
}
