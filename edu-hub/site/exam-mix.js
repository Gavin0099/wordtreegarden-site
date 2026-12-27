// Which blank of a mixed paper asks for the character (0) and which for its zhuyin (1). One word may have both.
// The same draw always gives the same paper, so a shared link can rebuild it. Draw 0 is the plain turn-by-turn order of links made before this.
export const maxDraw = 9999;
export const newDraw = () => 1 + crypto.getRandomValues(new Uint32Array(1))[0] % maxDraw;
const turns = list => list.every((v, i) => !i || v !== list[i - 1]);
const runs = list => list.some((v, i) => i > 2 && v === list[i - 1] && v === list[i - 2] && v === list[i - 3]);

export function mixedTargets(count, draw) {
  if (!draw) return Array.from({length: count}, (_, i) => i % 2);
  let state = Math.imul(draw, 2654435761) >>> 0;
  const below = n => {
    state = state + 0x6D2B79F5 >>> 0;
    let t = Math.imul(state ^ state >>> 15, state | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) % n;
  };
  const first = below(2), left = [Math.ceil(count / 2), Math.floor(count / 2)];
  const list = [];
  // Draw one at a time by what is left. A kind that would run past three, or strand the other kind, gives way.
  while (list.length < count) {
    const total = left[0] + left[1];
    let pick = below(total) < left[0] ? 0 : 1;
    if (list.length > 2 && list.slice(-3).every(v => v === pick) && left[1 - pick]) pick = 1 - pick;
    if (left[1 - pick] > 3 * (left[pick])) pick = 1 - pick;
    left[pick]--; list.push(pick);
  }
  // Too even is as easy to foresee as too long a run.
  if (count > 3 && turns(list)) [list[1], list[2]] = [list[2], list[1]];
  if (runs(list)) return mixedTargets(count, draw + maxDraw);
  return list.map(v => v === 0 ? first : 1 - first);
}

// A story keeps one kind for each character, on every page: asked both ways, one place would print the answer of the other.
// `texts` holds the asked words in reading order; the result maps each character to 0 or 1.
export function mixedCharacters(texts, draw) {
  const chars = [...new Set(texts.flatMap(text => Array.from(text)))], kinds = mixedTargets(chars.length, draw);
  return new Map(chars.map((char, i) => [char, kinds[i]]));
}

// What the child sees of a word: the reading of a character to write, or the character whose reading is asked.
const seen = ({word, pronunciation, blanks}, targets) => JSON.stringify(Array.from(word, (char, i) =>
  !blanks.includes(i + 1) ? [char, pronunciation[i]] : targets[i] === 0 ? [null, pronunciation[i]] : [char, null]));

// One target for every character of every word, or null when two words that look the same would keep different answers.
export function mixedCells(entries, draw) {
  const flat = mixedTargets(entries.reduce((n, entry) => n + entry.blanks.length, 0), draw);
  let next = 0;
  const cells = entries.map(entry => alike(entry, Array.from(entry.word, (_, i) => entry.blanks.includes(i + 1) ? flat[next++] : 0)));
  const used = new Set();
  for (let e = 0; e < entries.length; e++) {
    const entry = entries[e], wanted = cells[e];
    // Turn over as few characters as possible until the word looks different from every earlier one.
    const flips = Array.from({length: 2 ** entry.blanks.length}, (_, mask) => mask)
      .sort((a, b) => ones(a) - ones(b) || a - b);
    const mask = used.has(seen(entry, wanted)) ? flips.find(m => !used.has(seen(entry, turn(entry, wanted, m)))) : 0;
    if (mask === undefined) return null;
    cells[e] = turn(entry, wanted, mask);
    used.add(seen(entry, cells[e]));
  }
  return cells;
}
const ones = mask => mask.toString(2).replaceAll('0', '').length;
const turn = (entry, targets, mask) => alike(entry, targets.map((v, i) => { const k = entry.blanks.indexOf(i + 1); return k >= 0 && mask >> k & 1 ? 1 - v : v; }));
// A character that comes twice in a word is asked the same way both times, or one would give the other away.
function alike({word, blanks}, targets) {
  const chars = Array.from(word), blank = i => blanks.includes(i + 1);
  return targets.map((v, i) => blank(i) ? targets[chars.findIndex((c, j) => c === chars[i] && blank(j))] : v);
}
