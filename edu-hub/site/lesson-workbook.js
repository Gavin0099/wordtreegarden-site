const HASH = '7fbcca0bf5ea8893948215dc6cfc0742833d305c63c1a0e769f859af3844c343';
const SOURCE = 'https://ball.ling.sinica.edu.tw/brain/edu/radical.html';
const SHEETS = ['南一', '康軒', '翰林'];
// Coordinates of unresolved comparison records, including unnumbered groups.
const EXCLUDED = new Set(['0/1/null', '1/1/null', '1/3/2', '1/6/2', '2/2/2', '2/5/11', '2/6/3', '2/6/11']);
// Exact-match exclusions are scoped to the pinned workbook, never shared across terms.
const EXCLUDED_114 = new Set(['0/5/1', '0/5/3', '0/5/11', '1/2/11', '1/5/5', '1/5/9', '1/5/11', '2/2/1', '2/2/2', '2/2/12', '2/5/7', '2/5/11']);
const TOTAL_114 = 195;
const EXTRA_COLUMNS = ['生字常見程度','音旁','同音旁課內字(常見程度)','同音旁課外字(常見程度)',
  '字首雙字詞in_EDU(常見程度)','字首雙字詞not_EDU(常見程度)','字尾雙字詞in_EDU(常見程度)',
  '字尾雙字詞not_EDU(常見程度)','三字或以上詞彙in_EDU(常見程度)','三字或以上詞彙not_EDU(常見程度)'];

// The EDU flag describes corpus membership, not assignment to a particular textbook.
// Keep the first valid suggestion per position and character. No raw corpus or frequency list is stored.
export function suggestedWords(values, character) {
  const terms = [];
  for (const column of [11, 13, 15]) {
    for (const item of String(values[column] || '').split(',')) {
      const match = /^(\p{Script=Han}{2,6})\([1-6]\)$/u.exec(item.trim());
      if (!match) continue;
      const chars = [...match[1]];
      if (column === 15 ? chars.length < 3 || !chars.includes(character)
          : chars.length !== 2 || chars[column === 11 ? 0 : 1] !== character) continue;
      terms.push(match[1]);
      break;
    }
  }
  return terms;
}

const NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const fail = () => { throw new Error('無法驗證這份教材，請選擇符合的原始檔。'); };

function xml(bytes) {
  const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  if (/<!DOCTYPE|<!ENTITY/i.test(text)) fail();
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  if (doc.querySelector('parsererror')) fail();
  return doc;
}

async function parts(buffer) {
  const bytes = new Uint8Array(buffer), view = new DataView(buffer);
  const u16 = i => view.getUint16(i, true), u32 = i => view.getUint32(i, true);
  let end = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
    if (u32(i) === 0x06054b50 && i + 22 + u16(i + 20) === bytes.length) { end = i; break; }
  }
  if (end < 0 || u16(end + 4) || u16(end + 6)) fail();
  const count = u16(end + 10), offset = u32(end + 16), entries = new Map();
  let cursor = offset;
  for (let n = 0; n < count; n++) {
    if (cursor + 46 > end || u32(cursor) !== 0x02014b50) fail();
    const method = u16(cursor + 10), compressed = u32(cursor + 20), size = u32(cursor + 24);
    const nameLength = u16(cursor + 28), extra = u16(cursor + 30), comment = u16(cursor + 32), local = u32(cursor + 42);
    if (cursor + 46 + nameLength + extra + comment > end || size > 3000000 || local + 30 > bytes.length) fail();
    const name = new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(cursor + 46, cursor + 46 + nameLength));
    if (entries.has(name) || u32(local) !== 0x04034b50 || (u16(cursor + 8) & 1)) fail();
    const start = local + 30 + u16(local + 26) + u16(local + 28);
    if (start + compressed > offset) fail();
    entries.set(name, { method, size, start, compressed });
    cursor += 46 + nameLength + extra + comment;
  }
  async function read(name) {
    const e = entries.get(name); if (!e || ![0, 8].includes(e.method)) fail();
    let data = bytes.slice(e.start, e.start + e.compressed);
    if (e.method === 8) {
      const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      data = new Uint8Array(await new Response(stream).arrayBuffer());
    }
    if (data.length !== e.size) fail();
    return xml(data);
  }
  return read;
}

export async function readLessonWorkbook(file) {
  if (!(file instanceof File) || file.size > 2_000_000 || !file.size) fail();
  const buffer = await file.arrayBuffer();
  const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', buffer))].map(x => x.toString(16).padStart(2, '0')).join('');
  if (hash !== HASH) fail();
  const read = await parts(buffer);
  const shared = [...(await read('xl/sharedStrings.xml')).getElementsByTagNameNS(NS, 'si')]
    .map(si => [...si.getElementsByTagNameNS(NS, 't')].map(t => t.textContent).join(''));
  const courses = [];
  for (let index = 0; index < SHEETS.length; index++) {
    const doc = await read('xl/worksheets/sheet' + (index + 1) + '.xml');
    const groups = new Map(), seen = new Set();
    for (const row of doc.getElementsByTagNameNS(NS, 'row')) {
      const values = [];
      for (const cell of row.getElementsByTagNameNS(NS, 'c')) {
        const match = /^([A-Q])\d+$/.exec(cell.getAttribute('r') || '');
        if (!match) continue;
        const raw = cell.getElementsByTagNameNS(NS, 'v')[0]?.textContent;
        if (raw !== undefined)
          values[match[1].charCodeAt(0) - 65] = cell.getAttribute('t') === 's' ? shared[Number(raw)] : Number(raw);
      }
      if (Number(row.getAttribute('r')) === 1) {
        if (JSON.stringify(values.slice(0, 7)) !== JSON.stringify(['冊','年度','年級','學期','課次','類型','生字'])) fail();
        if (values.length > 7 && values.slice(7).join('|') !== EXTRA_COLUMNS.join('|')) fail();
        continue;
      }
      const [book, year, grade, semester, number, kind, character] = values;
      if (!((year === 115 && semester === 1) || (year === 114 && semester === 2))) fail();
      if (typeof book !== 'string' || !book.startsWith(String(year)) || !Number.isInteger(grade) || grade < 1 || grade > 6 ||
          (number !== undefined && (!Number.isInteger(number) || number < 1)) ||
          !['習寫字','認讀字'].includes(kind) || typeof character !== 'string' || !/^\p{Script=Han}$/u.test(character)) fail();
      const n = number ?? null;
      const key = [year, semester, grade, n, kind, character].join('/');
      if (seen.has(key)) fail();
      seen.add(key);
      const id = [year, semester, grade].join('/');
      if (!groups.has(id)) groups.set(id, {year, grade, semester, byNumber: new Map()});
      const {byNumber} = groups.get(id);
      if (!byNumber.has(n)) byNumber.set(n, {characters: [], extensions: new Set()});
      const lesson = byNumber.get(n);
      lesson.characters.push({character, kind: kind === '習寫字' ? 'writing' : 'recognition'});
      for (const word of suggestedWords(values, character)) lesson.extensions.add(word);
    }
    for (const {year, grade, semester, byNumber} of groups.values()) {
      const expectedLessons = [...byNumber.keys()].filter(n => n !== null).sort((a,b) => a-b);
      const excluded = year === 115 ? EXCLUDED : EXCLUDED_114;
      const lessons = expectedLessons.filter(n => !excluded.has([index, grade, n].join('/'))).map(number => {
        const {characters, extensions} = byNumber.get(number);
        if (new Set(characters.map(c => c.character)).size !== characters.length) fail();
        return {number, status: 'verified', source: SOURCE, characters, extensions: [...extensions]};
      });
      courses.push({academicYear: year, publisher: SHEETS[index], grade, semester,
        sourceVersion: HASH, versionLabel: year + (semester === 1 ? ' 上' : ' 下') + '・中研院 2026-07-23',
        expectedLessons, lessons, coverageComplete: !byNumber.has(null) &&
          lessons.length === expectedLessons.length && expectedLessons.every((n, i) => n === i + 1)});
    }
  }
  for (const [year, total] of [[115, 194], [114, TOTAL_114]]) {
    const term = courses.filter(c => c.academicYear === year);
    if (year === 114 && !term.length) continue;
    if (term.length !== 18 || term.reduce((sum, c) => sum + c.lessons.length, 0) !== total) fail();
  }
  return courses;
}
