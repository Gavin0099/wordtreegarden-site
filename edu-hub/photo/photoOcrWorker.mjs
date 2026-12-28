import { circledGlyphs, findCircledWords, findWords, isolateTextInk, redInkCrop, removeCircleInk } from './photoOcrGeometry.mjs';
import { cleanRecognizedWord } from './photoOcrText.mjs';
import { groupNumberPatches, inkComponents, matchPhotoNumbers, numberDistance, numberPatchBounds, numberPatches } from './photoOcrNumbers.mjs';

const maxPhotoWords = 150;
const assets = new URL('./photo-ocr-assets/', import.meta.url);
let recognizer;

// Every release gives the files a new date, so the browser would fetch 20 MB again after each one.
// The two large files are kept by content instead. Photos never go in here.
const modelCache = 'wtg-photo-model';
const modelDigests = {
    'ppocr-v5-rec-mobile.onnx': '5825fc7ebf84ae7a412be049820b4d86d77620f204a041697b0494669b1742c5',
    'ort-wasm-simd-threaded.wasm': '71aef04959c5c1b6de461b6538e2058e306610034a85aad2742d0c7fd4533fe4'
};
const modelKey = name => new URL(`${name}?sha256=${modelDigests[name]}`, assets).href;
async function isModel(name, buffer) {
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', buffer));
    return Array.from(digest, byte => byte.toString(16).padStart(2, '0')).join('') === modelDigests[name];
}
async function keptModel(name) {
    try {
        const cache = await caches.open(modelCache), response = await cache.match(modelKey(name));
        const buffer = await response?.arrayBuffer();
        if (buffer && await isModel(name, buffer)) return buffer;
        if (buffer) await cache.delete(modelKey(name));
    } catch { /* Storage can be blocked. Downloading still works. */ }
    return null;
}
async function keepModel(name, buffer) {
    try {
        // Files of another release stay: a tab that is still open may need them.
        const cache = await caches.open(modelCache);
        await cache.put(modelKey(name), new Response(buffer));
    } catch { /* A full device must not stop the scan. */ }
}

async function keepChecked(name, buffer) {
    // Pages without HTTPS have no digest. They work as before and keep nothing.
    if (!crypto.subtle) return buffer;
    if (!await isModel(name, buffer)) throw new Error('下載的辨識模型不完整。');
    await keepModel(name, buffer);
    return buffer;
}

async function loadRecognizer() {
    const received = new Map();
    let lastUpdate = 0;
    function showProgress() {
        const now = performance.now();
        if (now - lastUpdate < 1000) return;
        lastUpdate = now;
        const bytes = [...received.values()].reduce((sum, count) => sum + count, 0);
        self.postMessage({ status: 'model-download', bytes });
    }
    self.postMessage({ status: 'model-download', bytes: 0 });
    const ort = await import(new URL('ort.wasm.min.mjs', assets));
    ort.env.wasm.numThreads = 1;
    ort.env.wasm.proxy = false;
    ort.env.wasm.wasmPaths = assets.href;
    async function loadBinary(name) {
        const kept = await keptModel(name);
        if (kept) return kept;
        const response = await fetch(new URL(name, assets));
        if (!response.ok) throw new Error('無法下載辨識模型。');
        if (!response.body) return keepChecked(name, await response.arrayBuffer());
        const reader = response.body.getReader();
        const chunks = [];
        let bytes = 0;
        while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            chunks.push(value);
            bytes += value.byteLength;
            received.set(name, bytes);
            showProgress();
        }
        const buffer = new Uint8Array(bytes);
        let offset = 0;
        for (const chunk of chunks) {
            buffer.set(chunk, offset);
            offset += chunk.byteLength;
        }
        return keepChecked(name, buffer.buffer);
    }
    async function loadCharacters() {
        const response = await fetch(new URL('ppocr-v5-characters.json', assets));
        if (!response.ok) throw new Error('無法下載辨識字表。');
        return response.json();
    }
    const [buffer, characters, wasm] = await Promise.all([
        loadBinary('ppocr-v5-rec-mobile.onnx'),
        loadCharacters(),
        loadBinary('ort-wasm-simd-threaded.wasm')
    ]);
    self.postMessage({ status: 'model-initializing' });
    ort.env.wasm.wasmBinary = wasm;
    const session = await ort.InferenceSession.create(buffer, { executionProviders: ['wasm'] });
    return { ort, session, alphabet: ['', ...characters, ' '] };
}

function prepare({ tones, width: cropWidth, column, rows }, binary = false) {
    const { left, width } = column;
    const glyphHeight = Math.max(width, ...rows.map(([from, to]) => to - from));
    const padding = Math.max(3, Math.round(width * .16));
    const stripWidth = padding + rows.length * (width + padding);
    const stripHeight = glyphHeight + padding * 2;
    const strip = new Uint8Array(stripWidth * stripHeight * 3).fill(255);
    for (const [index, [from, to]] of rows.entries()) {
        const targetX = padding + index * (width + padding);
        const targetY = padding + Math.floor((glyphHeight - (to - from)) / 2);
        for (let row = from; row < to; row++) {
            const sourceOffset = row * cropWidth + left;
            const targetOffset = 3 * ((targetY + row - from) * stripWidth + targetX);
            for (let col = 0; col < width; col++) {
                const tone = tones[sourceOffset + col];
                if (tone === 255) continue;
                strip.fill(binary ? 0 : tone, targetOffset + 3 * col, targetOffset + 3 * col + 3);
            }
        }
    }
    return { pixels: strip, width: stripWidth, height: stripHeight };
}

function toTensor(strip, Tensor) {
    const height = 48;
    const fitted = Math.ceil(height * strip.width / strip.height);
    const width = Math.max(320, fitted);
    const area = height * width;
    const channels = new Float32Array(3 * area);
    for (let y = 0; y < height; y++) {
        const sy = Math.max(0, (y + .5) * strip.height / height - .5);
        const top = Math.floor(sy);
        const bottom = Math.min(top + 1, strip.height - 1);
        const fy = sy - top;
        for (let x = 0; x < fitted; x++) {
            const sx = Math.max(0, (x + .5) * strip.width / fitted - .5);
            const left = Math.floor(sx);
            const right = Math.min(left + 1, strip.width - 1);
            const fx = sx - left;
            const index = y * width + x;
            for (let channel = 0; channel < 3; channel++) {
                const pixel = 2 - channel;
                const nw = strip.pixels[3 * (top * strip.width + left) + pixel];
                const ne = strip.pixels[3 * (top * strip.width + right) + pixel];
                const sw = strip.pixels[3 * (bottom * strip.width + left) + pixel];
                const se = strip.pixels[3 * (bottom * strip.width + right) + pixel];
                const value = (nw * (1 - fx) + ne * fx) * (1 - fy) + (sw * (1 - fx) + se * fx) * fy;
                channels[channel * area + index] = value / 127.5 - 1;
            }
        }
    }
    return new Tensor('float32', channels, [1, 3, height, width]);
}

function decode(output, alphabet) {
    const classes = output.dims[2];
    if (classes !== alphabet.length) throw new Error('辨識模型字表不相符。');
    let text = '';
    let previous = 0;
    const scores = [];
    for (let offset = 0; offset < output.data.length; offset += classes) {
        let index = 0;
        for (let candidate = 1; candidate < classes; candidate++) {
            if (output.data[offset + candidate] > output.data[offset + index]) index = candidate;
        }
        if (index && index !== previous) {
            text += alphabet[index];
            scores.push(output.data[offset + index]);
        }
        previous = index;
    }
    return { text: text.trim(), confidence: scores.length ? scores.reduce((sum, score) => sum + score, 0) / scores.length : 0 };
}

function prepareInk(group, box, sourceWidth, padX = 6, padY = 4, horizontalScale = 1) {
    const inkWidth = box.right - box.x;
    const inkHeight = box.bottom - box.y;
    const mask = new Uint8Array(inkWidth * inkHeight);
    for (const part of group) {
        for (const point of part.points) {
            const x = point % sourceWidth;
            const y = (point - x) / sourceWidth;
            mask[(y - box.y) * inkWidth + x - box.x] = 1;
        }
    }
    const scaledWidth = Math.max(1, Math.round(inkWidth * horizontalScale));
    const width = scaledWidth + padX * 2;
    const height = inkHeight + padY * 2;
    const pixels = new Uint8Array(width * height * 3).fill(255);
    for (let y = 0; y < inkHeight; y++) {
        for (let x = 0; x < scaledWidth; x++) {
            if (mask[y * inkWidth + Math.floor(x * inkWidth / scaledWidth)]) {
                const offset = ((y + padY) * width + x + padX) * 3;
                pixels.fill(0, offset, offset + 3);
            }
        }
    }
    return { pixels, width, height };
}

async function recognizeNumbers(image, circles, ink, scale, recognize) {
    removeCircleInk(ink, image, circles, scale);
    const parts = numberPatches(ink, image.width, image.height, scale);
    const marks = [];
    const groups = groupNumberPatches(parts, scale).flatMap(group => {
        const box = numberPatchBounds(group);
        const distance = Math.min(...circles.map(circle => numberDistance(circle, box, scale)));
        return Number.isFinite(distance) ? [{ group, box, distance }] : [];
    });
    groups.sort((a, b) => a.distance - b.distance);
    for (const { group, box } of groups.slice(0, 100)) {
        // Plain upright strokes often come back as I, l, or blank in the model.
        const ones = group.every(({ w, h }) => w / h < .36);
        const strokeConfidence = group.length === 1 && group[0].w / group[0].h < .3 ? .84 : .77;
        const { text, confidence } = ones ? { text: '1'.repeat(group.length), confidence: strokeConfidence }
            : await recognize(prepareInk(group, box, image.width));
        const digits = text.normalize('NFKC').replace(/\s+/gu, '').replace(/^[Il](?=[0-9]$)/u, '1');
        if (/^[1-9][0-9]?$/u.test(digits)) marks.push({ ...box, group, number: Number(digits), confidence });
    }
    const result = matchPhotoNumbers(circles, marks, scale);
    // Printed labels may be black and sit to the left of a horizontal circle.
    // Restrict the mask to a small same-line zone outside every circle.
    const black = new Uint8Array(image.width * image.height);
    for (let p = 0; p < black.length; p++) {
        const x = p % image.width, y = Math.floor(p / image.width);
        if (!circles.some(c => c.width > c.height * 1.35 && x < c.x - 5 * scale &&
            x >= c.x - c.width * .65 && y >= c.y + c.height * .15 && y <= c.y + c.height * .85)) continue;
        const i = p * 4, r = image.data[i], g = image.data[i + 1], b = image.data[i + 2];
        const neutral = Math.max(r, g, b) < 155 && Math.max(r, g, b) - Math.min(r, g, b) < 45;
        const bluePrint = r < 100 && b < 155 && b >= g && g >= r && b - r < 90 && b - g < 75;
        if (neutral || bluePrint) black[p] = 1;
    }
    const blackParts = numberPatches(black, image.width, image.height, scale);
    const proposals = [];
    for (const [index, circle] of circles.entries()) {
        if (result[index] || circle.width <= circle.height * 1.35) continue;
        const nearby = blackParts.filter(part => part.right < circle.x - 7 * scale &&
            part.x > circle.x - circle.width * .65 + 2 * scale && part.y > circle.y + circle.height * .15 + 2 * scale &&
            part.bottom < circle.y + circle.height * .85 - 2 * scale && part.h <= circle.height * .55 &&
            part.w <= circle.height * .4);
        // Multiple components can be a line of text or an ambiguous label.
        if (nearby.length !== 1 || circles.filter(c => nearby[0].y < c.y + c.height && nearby[0].bottom > c.y).length !== 1) continue;
        const part = nearby[0], box = numberPatchBounds([part]);
        const { text, confidence } = await recognize(prepareInk([part], box, image.width));
        const digit = text.normalize('NFKC').trim().replace(/^[Il]$/u, '1');
        if (/^[1-9]$/u.test(digit) && confidence >= .90) proposals.push({ index, part, number: Number(digit) });
    }
    for (const proposal of proposals) {
        if (!Object.values(result).some(mark => mark.number === proposal.number) &&
            proposals.filter(other => other.part === proposal.part || other.number === proposal.number).length === 1) {
            result[proposal.index] = { number: proposal.number, inferred: false };
        }
    }
    return result;
}

async function getRecognizer() {
    if (!recognizer) recognizer = loadRecognizer().catch(error => { recognizer = null; throw error; });
    const { ort, session, alphabet } = await recognizer;
    return async strip => {
        const tensor = toTensor(strip, ort.Tensor);
        const outputs = await session.run({ [session.inputNames[0]]: tensor });
        return decode(outputs[session.outputNames[0]], alphabet);
    };
}

async function recognizePrintedWord(image, circle, scale, recognize) {
    // Wide outlines can contain a horizontal term. Preserve every printed
    // pixel inside this outline, instead of selecting one vertical column.
    if (circle.width > circle.height * 1.35) {
        const { x, y, width, height, interior } = circle;
        const pixels = new Uint8Array(width * height * 3).fill(255);
        for (const point of interior) {
            const offset = point * 4;
            const r = image.data[offset], g = image.data[offset + 1], b = image.data[offset + 2];
            if (r - g > 19 && r - b > 16) continue;
            const tone = Math.round((2 * r + g + b) / 4);
            if (tone >= 175) continue;
            const target = 3 * ((Math.floor(point / image.width) - y) * width + point % image.width - x);
            pixels.fill(tone, target, target + 3);
        }
        const { text, confidence } = await recognize({ pixels, width, height });
        const word = cleanRecognizedWord(text);
        // A single character from a wide region may be a truncated term.
        return { word: [...word].length >= 2 && confidence >= .8 ? word : '', uncertain: true };
    }
    const glyphs = circledGlyphs(image, circle, scale);
    if (!glyphs?.rows.length || glyphs.rows.length > 10) return { word: '', uncertain: true };
    const expected = glyphs.rows.length;
    async function read(strip) {
        const { text, confidence } = await recognize(strip);
        const word = cleanRecognizedWord(text);
        return { word, length: [...word].length, confidence };
    }

    const first = await read(prepare(glyphs));
    if (first.length === expected && first.confidence >= .85 && expected > 1) return { word: first.word, uncertain: false };
    const binary = await read(prepare(glyphs, true));
    if (first.length === expected && first.word === binary.word && Math.max(first.confidence, binary.confidence) >= .72) {
        return { word: first.word, uncertain: false };
    }
    const best = [first, binary].filter(reading => reading.length === expected)
        .sort((a, b) => b.confidence - a.confidence)[0];
    if (best?.confidence >= .85 || expected === 1) {
        return { word: best?.confidence >= .72 ? best.word : '', uncertain: true };
    }

    // Confirm a high-confidence short read against a crop excluding only a row
    // that touches the outline. Keep the suggestion flagged for review.
    const shorter = [first, binary].filter(reading => reading.length === expected - 1 && reading.confidence >= .87);
    if (expected >= 3 && shorter.length) {
        for (const rows of glyphs.edgeTrims) {
            const trimmed = await read(prepare({ ...glyphs, rows }));
            if (trimmed.confidence >= .87 && shorter.some(reading => reading.word === trimmed.word)) {
                return { word: trimmed.word, uncertain: true };
            }
        }
    }

    // A weak line decode can hide a glyph even when the geometry found its row.
    // Only use the isolated readings when every row produces a usable character.
    const characters = [];
    for (const row of glyphs.rows) {
        const single = { ...glyphs, rows: [row] };
        let result = await read(prepare(single));
        if (result.length !== 1 || result.confidence < .72) result = await read(prepare(single, true));
        if (result.length !== 1 || result.confidence < .72) return { word: best?.confidence >= .72 ? best.word : '', uncertain: true };
        characters.push(result.word);
    }
    return { word: characters.join(''), uncertain: true };
}

async function recognizeHandwriting(image) {
    const ink = redInkCrop(image);
    if (!ink || ink.width < 9 || ink.height < 9) return '';
    const recognize = await getRecognizer();
    const readings = new Set();
    for (const paddingRatio of [.05, .12, .18]) {
        const pad = Math.max(4, Math.round(Math.max(ink.width, ink.height) * paddingRatio));
        const width = ink.width + pad * 2, height = ink.height + pad * 2;
        const pixels = new Uint8Array(width * height * 3).fill(255);
        for (let y = 0; y < ink.height; y++) {
            for (let x = 0; x < ink.width; x++) {
                if (!ink.mask[(ink.top + y) * image.width + ink.left + x]) continue;
                const offset = 3 * ((y + pad) * width + x + pad);
                pixels.fill(0, offset, offset + 3);
            }
        }
        const { text, confidence } = await recognize({ pixels, width, height });
        if (!/^\p{Script=Han}$/u.test(text) || confidence < .82) continue;
        readings.add(cleanRecognizedWord(text));
    }
    return readings.size === 1 ? readings.keys().next().value : '';
}

function nearbyCircle(box, circle, scale) {
    const width = box.right - box.x;
    const height = box.bottom - box.y;
    const horizontal = Math.abs(box.x + width * .42 - circle.x - circle.width * .4) / scale;
    const below = box.y - (circle.y + circle.height);
    const above = circle.y - box.bottom;
    const before = above > below;
    const gap = (before ? above : below) / scale;
    if (horizontal > 91 || gap < -16 || gap > 60 ||
        (before && box.y + height / 2 >= circle.y) || (!before && box.bottom <= circle.y + circle.height)) return null;
    return { before, distance: horizontal * .8 + Math.abs(gap) + (before ? 11 : 0) };
}

async function readRedGroup(group, box, sourceWidth, recognize) {
    const size = Math.max(box.right - box.x, box.bottom - box.y);
    const votes = new Map();
    let numeric = 0;
    for (const [padding, widthScale] of [[.06, 1], [.15, 1], [.09, .78]]) {
        const pad = Math.max(4, Math.round(size * padding));
        const { text, confidence } = await recognize(prepareInk(group, box, sourceWidth, pad, pad, widthScale));
        if (/^\d{1,2}$/u.test(text.normalize('NFKC')) && confidence >= .55) numeric++;
        if (!/^\p{Script=Han}$/u.test(text) || confidence < .78) continue;
        const word = cleanRecognizedWord(text);
        votes.set(word, (votes.get(word) ?? 0) + 1);
    }
    const [word, votesForWord] = votes.size === 1 ? votes.entries().next().value : ['', 0];
    return { word, reliable: votesForWord >= 2, numeric: numeric > 0 && !votes.size };
}

async function matchHandwriting(image, circles, ink, scale, recognize) {
    removeCircleInk(ink, image, circles, scale, 5);
    const parts = inkComponents(ink, image.width, image.height, (w, h, area) =>
        w >= 5 * scale && w <= 170 * scale && h >= 7 * scale && h <= 116 * scale && area >= 35 * scale ** 2);
    const big = part => part.w >= 32 * scale && part.h >= 38 * scale && part.points.length >= 350 * scale ** 2;
    const groups = [];
    const majors = parts.filter(big);
    for (const [i, part] of majors.entries()) {
        for (const right of majors.slice(i + 1)) {
            if (right.x - part.right > 9 * scale) break;
            const overlap = Math.min(part.bottom, right.bottom) - Math.max(part.y, right.y);
            const box = numberPatchBounds([part, right]);
            const maxHeight = Math.max(part.h, right.h);
            if (Math.min(part.h, right.h) < maxHeight * .63 ||
                overlap < maxHeight * .62 || part.right - right.x > Math.min(part.w, right.w) * .35 ||
                (box.right - box.x) / (box.bottom - box.y) > 1.65) continue;
            groups.push([part, right]);
        }
    }
    for (const part of majors) {
        const nearby = parts.filter(dot => dot !== part && !big(dot) &&
            dot.x >= part.x && dot.right <= part.right + 19 * scale &&
            dot.y >= part.y && dot.bottom <= part.bottom + 3 * scale &&
            dot.points.length < part.points.length * .22);
        groups.push(nearby.length ? [part, ...nearby] : [part]);
        if (nearby.length) groups.push([part]);
    }
    const candidates = groups.flatMap(group => {
        const box = numberPatchBounds(group);
        const matches = circles.flatMap((circle, index) => {
            const match = nearbyCircle(box, circle, scale);
            return match ? [{ ...match, index }] : [];
        }).sort((a, b) => a.distance - b.distance);
        return matches.length ? [{ group, box, matches }] : [];
    });
    // Test whole characters before isolated radicals, and limit work per photo.
    const reliableParts = new Set();
    const uncertain = [];
    const byCircle = new Map();
    for (const { group, box, matches } of candidates.slice(0, 48)) {
        if (group.some(part => reliableParts.has(part))) continue;
        const { word, reliable, numeric } = await readRedGroup(group, box, image.width, recognize);
        if (numeric) continue;
        const [nearest, second] = matches;
        const confident = reliable && !nearest.before && (!second || second.distance - nearest.distance >= 15);
        const mark = { ...box, word, before: nearest.before, confident };
        if (confident) {
            for (const part of group) reliableParts.add(part);
            const choices = byCircle.get(nearest.index) ?? [];
            choices.push(mark);
            byCircle.set(nearest.index, choices);
        } else if (reliable || nearest.distance <= 66) {
            uncertain.push({ index: nearest.index, group, mark });
        }
    }
    for (const { index, group, mark } of uncertain) {
        if (!byCircle.has(index) && !group.some(part => reliableParts.has(part))) byCircle.set(index, [mark]);
    }
    return Object.fromEntries([...byCircle].map(([index, choices]) => [
        index, { ...choices[0], confident: choices.length === 1 && choices[0].confident }
    ]));
}

// Lay the characters of one word side by side, whichever way they were written, so the
// recogniser reads a line of text without the zhuyin or box lines around it.
function wordStrip({ normalized, width, height }, cells, size, strengthen) {
    const margin = Math.max(4, Math.round(size * .14)), edge = Math.max(1, Math.round(size * .03));
    const tall = Math.max(size, ...cells.map(cell => cell.bottom - cell.y));
    const slots = cells.map(cell => Math.max(cell.right - cell.x, Math.round(size * .9)) + margin);
    const strip = { width: slots.reduce((sum, slot) => sum + slot, margin), height: Math.round(tall + margin * 2) };
    const pixels = new Uint8Array(strip.width * strip.height * 3).fill(255);
    const radius = strengthen ? Math.max(1, Math.min(3, Math.round(size / 60))) : edge;
    let left = margin;
    cells.forEach((cell, index) => {
        const shiftX = left + Math.floor((slots[index] - margin - (cell.right - cell.x)) / 2) - cell.x;
        const shiftY = margin + Math.floor((tall - (cell.bottom - cell.y)) / 2) - cell.y;
        for (const { points } of cell.parts) for (const point of points) {
            const px = point % width, py = Math.floor(point / width), own = normalized[point];
            for (let dy = -radius; dy <= radius; dy++) for (let dx = -radius; dx <= radius; dx++) {
                const x = px + dx + shiftX, y = py + dy + shiftY;
                if (x < 0 || y < 0 || x >= strip.width || y >= strip.height) continue;
                const inside = px + dx >= 0 && px + dx < width && py + dy >= 0 && py + dy < height;
                const tone = strengthen ? own : inside ? normalized[point + dy * width + dx] : 255;
                const offset = 3 * (y * strip.width + x);
                if (tone < pixels[offset]) pixels.fill(tone, offset, offset + 3);
            }
        }
        left += slots[index];
    });
    return { pixels, ...strip };
}

async function readWords(image, words, size, recognize) {
    const candidates = [];
    for (const { box, cells } of words) {
        const used = cells.slice(0, 10);
        const read = async (part, strengthen = false) => {
            const { text, confidence } = await recognize(wordStrip(image, part, size, strengthen));
            const word = cleanRecognizedWord(text);
            return { word, length: [...word].length, confidence: word ? confidence : 0 };
        };
        let best = await read(used);
        const whole = reading => reading.length === used.length && reading.confidence >= .8;
        if (!whole(best)) {
            const bold = await read(used, true);
            if (whole(bold) || (bold.length >= best.length && bold.confidence > best.confidence)) best = bold;
        }
        if (!whole(best) && used.length > 1) {
            // Read one character at a time only when the line lost or doubted some of them.
            let word = '', lowest = 1;
            for (const cell of used) {
                let single = await read([cell]);
                if (single.length !== 1 || single.confidence < .8) {
                    const bold = await read([cell], true);
                    if (bold.length === 1 && (single.length !== 1 || bold.confidence > single.confidence)) single = bold;
                }
                if (single.length !== 1 || single.confidence < .38) continue;
                word += single.word;
                lowest = Math.min(lowest, single.confidence);
            }
            const length = [...word].length;
            if (length > best.length || (length === used.length && best.length !== used.length)) best = { word, length, confidence: lowest };
        }
        if (best.word && best.confidence >= .38) {
            candidates.push({ box, word: best.word, incomplete: best.length !== cells.length || best.confidence < .6 });
        }
    }
    return candidates;
}

async function recognizeText(source, direction, circleCount) {
    const { image, words, size } = findWords(isolateTextInk(source), direction);
    const regions = words.slice(0, maxPhotoWords);
    self.postMessage({ status: 'text-regions', circleCount, regionCount: words.length, unread: words.length - regions.length });
    if (!regions.length) {
        self.postMessage({ status: 'text-done', reason: 'no-regions', candidates: [] });
        return;
    }
    const candidates = await readWords(image, regions, size, await getRecognizer());
    self.postMessage({
        status: 'text-done', reason: candidates.length ? 'recognized' : 'no-han',
        regionCount: words.length, candidates
    });
}

self.onmessage = async ({ data: { image, scale, mode, direction = 'auto' } }) => {
    let boxes = [];
    try {
        if (mode === 'handwriting') {
            const word = await recognizeHandwriting(image);
            self.postMessage({ status: 'handwriting', word });
            return;
        }
        if (mode === 'text') {
            await recognizeText(image, direction, null);
            return;
        }
        const { circles, remainingInk } = findCircledWords(image);
        boxes = circles.map(({ x, y, width, height }) => ({ x, y, width, height }));
        if (!circles.length) {
            await recognizeText(image, direction, 0);
            return;
        }
        self.postMessage({ status: 'circles', boxes });
        const recognize = await getRecognizer();
        for (const [index, circle] of circles.entries()) {
            const result = await recognizePrintedWord(image, circle, scale, recognize);
            self.postMessage({ status: 'word', index, ...result });
        }
        let numbering = {};
        let handwriting = {};
        const handwritingInk = remainingInk.slice();
        try {
            numbering = await recognizeNumbers(image, circles, remainingInk, scale, recognize);
        } catch (error) {
            console.warn('Photo numbering did not finish.', error);
        }
        try {
            handwriting = await matchHandwriting(image, circles, handwritingInk, scale, recognize);
        } catch (error) {
            console.warn('Photo handwriting pairing did not finish.', error);
        }
        self.postMessage({ status: 'done', numbering, handwriting });
    } catch (error) {
        console.error('Photo OCR did not finish.', error);
        self.postMessage({ status: 'failed', boxes });
    }
};
