// Finding the words on a photo, with solid blocks in place of characters: no fonts, no recognition model.
import test from 'node:test';
import assert from 'node:assert/strict';
import { findWords } from '../edu-hub/photo/photoOcrGeometry.mjs';

const S = 60;
function page(width = 900, height = 900) {
    const ink = new Uint8Array(width * height), normalized = new Uint8Array(width * height).fill(255);
    const image = { ink, normalized, width, height, block(x, y, w = S, h = S) {
        for (let j = Math.max(0, y); j < Math.min(height, y + h); j++) for (let i = Math.max(0, x); i < Math.min(width, x + w); i++) { ink[j * width + i] = 1; normalized[j * width + i] = 40; }
        return image;
    } };
    return image;
}
const lengths = ({ words }) => words.map(({ cells }) => cells.length);
const starts = ({ words }) => words.map(({ box }) => [box.x, box.y]);
/** rows of words written across: each number is a word of that many characters. */
function across(rows, { pitch = 66, space = 110, line = 120, x = 80, y = 80 } = {}) {
    const image = page();
    rows.forEach((row, j) => { let at = x; for (const count of row) { for (let i = 0; i < count; i++) image.block(at + i * pitch, y + j * line); at += (count - 1) * pitch + S + space; } });
    return image;
}
function down(columns, { pitch = 66, line = 120 } = {}) {
    const image = page();
    columns.forEach((count, j) => { for (let i = 0; i < count; i++) image.block(760 - j * line, 80 + i * pitch); });
    return image;
}
function tilted(image, degrees) {
    const { width, height } = image, result = page(width, height), a = degrees * Math.PI / 180;
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
        const dx = x - width / 2, dy = y - height / 2;
        const sx = Math.round(dx * Math.cos(a) + dy * Math.sin(a) + width / 2), sy = Math.round(-dx * Math.sin(a) + dy * Math.cos(a) + height / 2);
        if (sx < 0 || sy < 0 || sx >= width || sy >= height) continue;
        result.ink[y * width + x] = image.ink[sy * width + sx]; result.normalized[y * width + x] = image.normalized[sy * width + sx];
    }
    return result;
}

test('one word per row is read across, from the top', () => {
    const found = findWords(across([[2], [3], [2], [4]]));
    assert.equal(found.vertical, false);
    assert.deepEqual(lengths(found), [2, 3, 2, 4]);
    assert.deepEqual(starts(found).map(([, y]) => y), [80, 200, 320, 440]);
});

test('two words in a row stay two words, left before right', () => {
    const found = findWords(across([[2, 3], [2, 2]]));
    assert.deepEqual(lengths(found), [2, 3, 2, 2]);
    assert.ok(found.words[0].box.x < found.words[1].box.x);
});

test('one word per column is read down, from the right', () => {
    const found = findWords(down([2, 4, 3]));
    assert.equal(found.vertical, true);
    assert.deepEqual(lengths(found), [2, 4, 3]);
    assert.deepEqual(starts(found).map(([x]) => x), [760, 640, 520]);
});

test('the chosen direction is followed', () => {
    const image = across([[2], [2]], { line: 66 });
    assert.deepEqual(lengths(findWords(image, 'vertical')), [2, 2]);
    assert.equal(findWords(image, 'vertical').vertical, true);
    assert.equal(findWords(image, 'horizontal').vertical, false);
});

test('a tilted photo is straightened and each word is still outlined where it is in the photo', () => {
    for (const degrees of [-6, 4, 9]) for (const image of [across([[2], [3], [2], [4]]), across([[2, 2, 2], [3, 1, 2], [2, 2, 2]], { line: 90 }), down([2, 4, 3])]) {
        const straight = findWords(image), found = findWords(tilted(image, degrees));
        assert.deepEqual(lengths(found), lengths(straight), `${degrees}`);
        const a = degrees * Math.PI / 180;
        found.words.forEach(({ box }, i) => {
            const plain = straight.words[i].box, dx = plain.x + plain.width / 2 - 450, dy = plain.y + plain.height / 2 - 450;
            const x = dx * Math.cos(a) - dy * Math.sin(a) + 450, y = dx * Math.sin(a) + dy * Math.cos(a) + 450;
            assert.ok(Math.hypot(box.x + box.width / 2 - x, box.y + box.height / 2 - y) < 12, `${degrees} word ${i}`);
        });
    }
});

test('zhuyin beside the characters is left out', () => {
    const image = page();
    for (let row = 0; row < 3; row++) for (let i = 0; i < 2; i++) {
        const x = 80 + i * 96, y = 80 + row * 120;
        image.block(x, y);
        for (let mark = 0; mark < 3; mark++) image.block(x + 66, y + 4 + mark * 18, 14, 14);
    }
    const found = findWords(image);
    assert.deepEqual(lengths(found), [2, 2, 2]);
    assert.ok(found.words.every(({ cells }) => cells.every(cell => cell.right - cell.x === S)));
});

test('a character of small strokes on its own is not taken for zhuyin', () => {
    const image = page().block(80, 80).block(80, 200).block(80, 320);
    for (const [x, y] of [[300, 320], [334, 320], [300, 354], [334, 354]]) image.block(x, y, 26, 26);
    for (const [x, y] of [[300, 200], [340, 200], [300, 240], [340, 240]]) image.block(x, y, 20, 20);
    const cells = findWords(image).words.flatMap(word => word.cells);
    assert.equal(cells.length, 5);
    assert.equal(cells.filter(({ parts }) => parts.length === 4).length, 2);
});

test('the strokes of 二, 三 and 川 stay one character', () => {
    const image = across([[2], [2], [2]]);
    image.block(80, 440 + 6, 60, 9).block(80, 440 + 48, 60, 9).block(146, 440);
    image.block(80, 560, 60, 8).block(84, 560 + 26, 52, 8).block(80, 560 + 52, 60, 8).block(146, 560);
    image.block(80, 680, 9, 60).block(106, 680, 9, 60).block(131, 680, 9, 60).block(146 + 6, 680);
    assert.deepEqual(lengths(findWords(image)), [2, 2, 2, 2, 2, 2]);
});

test('boxes, rules and the edge of the paper are not words', () => {
    const image = across([[2], [2], [2]]);
    for (const y of [170, 290, 410]) image.block(0, y, 900, 3);
    image.block(600, 0, 3, 900);
    assert.deepEqual(lengths(findWords(image)), [2, 2, 2]);
});

test('a character framed tightly is kept', () => {
    const image = page(200, 200).block(0, 80, 200, 34).block(80, 0, 34, 200);
    assert.deepEqual(lengths(findWords(image)), [1]);
    assert.deepEqual(lengths(findWords(page(200, 80).block(0, 34, 180, 14))), [1]);
});

test('empty and tiny photos give nothing', () => {
    for (const [w, h] of [[1, 1], [3, 3], [40, 2], [300, 300]]) assert.deepEqual(findWords(page(w, h)).words, []);
    assert.deepEqual(findWords(page(3, 3).block(0, 0, 3, 3)).words, []);
});

test('a photo full of texture is given up on quickly', () => {
    const image = page(1600, 1200);
    for (let i = 0; i < 6000; i++) image.block(4 + i % 100 * 15, 4 + Math.floor(i / 100) * 15, 10, 10);
    const started = performance.now();
    assert.deepEqual(findWords(image).words, []);
    assert.ok(performance.now() - started < 3000, `${Math.round(performance.now() - started)} ms`);
});

test('the kept model files carry the digests the build checks', async () => {
  const {readFile} = await import('node:fs/promises');
  const [worker, build] = await Promise.all(['../edu-hub/photo/photoOcrWorker.mjs', '../tools/build_site.py'].map(path => readFile(new URL(path, import.meta.url), 'utf8')));
  for (const name of ['ppocr-v5-rec-mobile.onnx', 'ort-wasm-simd-threaded.wasm']) {
    const wanted = new RegExp(`'${name.replaceAll('.', '\\.')}': '([0-9a-f]{64})'`);
    assert.ok(worker.match(wanted), name); assert.equal(worker.match(wanted)[1], build.match(wanted)?.[1], name);
  }
});
