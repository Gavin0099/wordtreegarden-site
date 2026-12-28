import { inkComponents } from './photoOcrNumbers.mjs';
function inkHue(red, green, blue, max, difference) {
    if (!difference) return 0;
    if (max === red) return ((green - blue) / difference + 6) % 6 * 30;
    if (max === green) return ((blue - red) / difference + 2) * 30;
    return ((red - green) / difference + 4) * 30;
}

export function isRedInk(red, green, blue, saturation, hue) {
    return saturation >= 110 && red >= 85 && (hue <= 13 || hue >= 169) && red - green > 46 && red - blue > 43;
}

export function redInkCrop({ data, width, height }) {
    const mask = new Uint8Array(width * height);
    let left = width, top = height, right = -1, bottom = -1;
    for (let point = 0; point < mask.length; point++) {
        const offset = 4 * point;
        const red = data[offset], green = data[offset + 1], blue = data[offset + 2];
        if (red - green <= 46 || red - blue <= 43) continue;
        const difference = red - Math.min(green, blue);
        if (!isRedInk(red, green, blue, difference * 255 / red, inkHue(red, green, blue, red, difference))) continue;
        mask[point] = 1;
        const x = point % width, y = Math.floor(point / width);
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
    }
    if (right < left || bottom < top) return null;
    return { mask, left, top, width: right - left + 1, height: bottom - top + 1 };
}

function printedTone(red, green, blue) {
    // Reject pen ink, including the lighter red antialiasing along the outline.
    if (red - green > 19 && red - blue > 16) return 255;
    return Math.round((2 * red + green + blue) / 4);
}

export function findCircledWords({ data, width, height }) {
    const size = width * height;
    const redInk = new Uint8Array(size);
    for (let index = 0; index < size; index++) {
        const offset = 4 * index;
        const red = data[offset];
        const green = data[offset + 1];
        const blue = data[offset + 2];
        if (red - green <= 46 || red - blue <= 43) continue;
        const difference = red - Math.min(green, blue);
        if (isRedInk(red, green, blue, difference * 255 / red, inkHue(red, green, blue, red, difference))) {
            redInk[index] = 1;
        }
    }

    const remainingInk = redInk.slice();
    const queue = new Int32Array(size);
    const circles = [];
    for (let index = 0; index < size; index++) {
        if (redInk[index]) continue;
        let tail = 0;
        const visit = point => {
            if (redInk[point]) return;
            redInk[point] = 1;
            queue[tail++] = point;
        };
        visit(index);
        let left = width, top = height, right = -1, bottom = -1;
        for (let head = 0; head < tail; head++) {
            const point = queue[head];
            const x = point % width;
            const y = (point - x) / width;
            left = Math.min(left, x);
            right = Math.max(right, x);
            top = Math.min(top, y);
            bottom = Math.max(bottom, y);
            if (x > 0) visit(point - 1);
            if (x + 1 < width) visit(point + 1);
            if (y > 0) visit(point - width);
            if (y + 1 < height) visit(point + width);
        }
        const w = right - left + 1;
        const h = bottom - top + 1;
        if (left === 0 || right + 1 === width || top === 0 || bottom + 1 === height) continue;
        if (w < 16 || w > 200 || h < 12 || h > 240 || tail < w * h * .36) continue;
        let paper = 0, text = 0;
        for (let head = 0; head < tail; head++) {
            const offset = queue[head] * 4;
            const red = data[offset], green = data[offset + 1], blue = data[offset + 2];
            const light = Math.min(red, green, blue);
            if (light >= 150 && Math.max(red, green, blue) - light <= 45) paper++;
            if (printedTone(red, green, blue) < 165) text++;
        }
        // A circle on a textbook combines a pale interior with printed strokes.
        // Color alone also detects enclosed regions in illustrations.
        if (paper < tail * .6 || text < 20) continue;
        circles.push({ x: left, y: top, width: w, height: h, interior: queue.slice(0, tail) });
    }
    return { circles: circles.sort((a, b) => a.y - b.y || b.x - a.x).slice(0, 60), remainingInk };
}

export function removeCircleInk(ink, { width, height }, circles, scale, padding = 6) {
    const radius = Math.min(12, Math.max(3, Math.round(padding * scale)));
    const spans = Array.from({ length: 2 * radius + 1 }, (_, i) => {
        const dy = i - radius;
        return [dy, Math.round(Math.sqrt(radius ** 2 - dy ** 2))];
    });
    // Only the edge pixels need dilation. Interior pixels contain no red ink.
    for (const { interior } of circles) {
        const inside = new Set(interior);
        for (const point of interior) {
            if (inside.has(point - 1) && inside.has(point + 1) &&
                inside.has(point - width) && inside.has(point + width)) continue;
            const col = point % width;
            const row = (point - col) / width;
            for (const [dy, dx] of spans) {
                if (row + dy < 0 || row + dy >= height) continue;
                const start = (row + dy) * width;
                ink.fill(0, start + Math.max(0, col - dx), start + Math.min(width, col + dx + 1));
            }
        }
    }
}

export function cropPixels(width, height, { left, top, right, bottom }) {
    const x = Math.floor(width * left / 100);
    const y = Math.floor(height * top / 100);
    return { x, y, width: Math.ceil(width * right / 100) - x, height: Math.ceil(height * bottom / 100) - y };
}

// Compare each pixel with its local background so a shadow across the page
// does not become part of the text.
export function isolateTextInk({ data, width, height }) {
    const gray = new Uint8Array(width * height);
    const stride = width + 1;
    const sums = new Float64Array(stride * (height + 1));
    for (let y = 0; y < height; y++) {
        let row = 0;
        for (let x = 0; x < width; x++) {
            const i = y * width + x;
            gray[i] = Math.round((77 * data[i * 4] + 150 * data[i * 4 + 1] + 29 * data[i * 4 + 2]) / 256);
            row += gray[i];
            sums[(y + 1) * stride + x + 1] = sums[y * stride + x + 1] + row;
        }
    }
    const radius = Math.max(8, Math.min(26, Math.round(Math.min(width, height) / 7)));
    const normalized = new Uint8Array(gray.length);
    const ink = new Uint8Array(gray.length);
    for (let y = 0; y < height; y++) {
        const top = Math.max(0, y - radius), bottom = Math.min(height, y + radius + 1);
        for (let x = 0; x < width; x++) {
            const left = Math.max(0, x - radius), right = Math.min(width, x + radius + 1);
            const total = sums[bottom * stride + right] - sums[top * stride + right]
                - sums[bottom * stride + left] + sums[top * stride + left];
            const background = total / ((right - left) * (bottom - top));
            const i = y * width + x;
            normalized[i] = Math.min(255, Math.round(255 * gray[i] / Math.max(1, background)));
            ink[i] = background - gray[i] >= 22 && normalized[i] <= 207 ? 1 : 0;
        }
    }
    return { normalized, ink, width, height };
}

function inkSpans(counts, minimum, gap) {
    const spans = [];
    for (let i = 0; i < counts.length; i++) {
        if (counts[i] < minimum) continue;
        const previous = spans.at(-1);
        if (previous && i - previous[1] <= gap) previous[1] = i + 1;
        else spans.push([i, i + 1]);
    }
    return spans.filter(([start, end]) => end - start >= 4);
}

// The size of one character. Many characters are printed as separate strokes, so the
// typical part is too small; the larger parts are close to a full character.
function characterSize(parts) {
    const sized = parts.map(({ w, h }) => ({ size: Math.max(w, h), weight: w * h })).sort((a, b) => a.size - b.size);
    const total = sized.reduce((sum, { weight }) => sum + weight, 0);
    const at = share => {
        let rest = total * share;
        for (const { size, weight } of sized) if ((rest -= weight) <= 0) return size;
        return sized.at(-1)?.size ?? 0;
    };
    return Math.min(at(.88) * 1.03, at(.5) * 1.8);
}

// With only a word or two there may be no full-size part to go by: use the height of the line instead.
function lineSize(all, size) {
    const parts = all.filter(({ w, h }) => Math.max(w, h) > size * .15);
    if (parts.length > 30) return size;
    const thickness = (from, to) => {
        const bands = [];
        for (const part of [...parts].sort((a, b) => a[from] - b[from])) {
            const band = bands.at(-1);
            if (band && part[from] <= band[1] + size * .1) band[1] = Math.max(band[1], part[to]); else bands.push([part[from], part[to]]);
        }
        return Math.max(0, ...bands.map(([start, end]) => end - start));
    };
    const fitting = [thickness('y', 'bottom'), thickness('x', 'right')].filter(value => value >= size * .95 && value <= size * 1.6);
    return fitting.length ? Math.min(...fitting) * 1.05 : size * 1.05;
}

// Printed boxes, table rules and the edge of the paper are ink, but not text.
function withoutRules(parts, page) {
    let kept = parts.filter(({ w, h, points }) => Math.max(w, h) < page * .35 || points.length >= w * h * .1);
    for (let pass = 0; pass < 3; pass++) {
        const size = characterSize(kept.filter(({ w, h, points }) => points.length >= w * h * .12 && Math.max(w, h) < Math.min(w, h) * 6));
        const next = kept.filter(({ w, h, points }) => {
            const long = Math.max(w, h), short = Math.min(w, h);
            return !(size && ((long > size * 1.9 && points.length < w * h * .2) || (long > size * 2.2 && short < size * .3) ||
                (long > size * 1.1 && short > size * .8 && points.length < w * h * .12)));
        });
        if (next.length === kept.length) break;
        kept = next;
    }
    return kept;
}

// The desk around the paper leaves long outlines that run off the photo.
function withoutPageEdge({ ink, width, height }) {
    const cleaned = ink.slice(), reach = Math.max(width, height) * .2;
    let removed = 0;
    // A character framed tightly also touches the edge, but it is about as wide as it is tall and better filled.
    for (const { x, y, right, bottom, points } of inkComponents(ink, width, height, (w, h, area) =>
        Math.max(w, h) > reach && (area < w * h * .1 || Math.max(w, h) > Math.min(w, h) * 2.5))) {
        if (x < 3 || y < 3 || right > width - 3 || bottom > height - 3) for (const point of points) { cleaned[point] = 0; removed++; }
    }
    // When nothing else is left, the long stroke was the text itself, such as 一.
    return removed && !cleaned.includes(1) ? ink : cleaned;
}

// The tilt that makes the lines of ink sharpest, in degrees; 0 when the photo is straight enough.
export function textTilt(parts, limit = 12) {
    const total = parts.reduce((sum, { points }) => sum + points.length, 0);
    const step = Math.max(1, Math.floor(total / 16000));
    const xs = [], ys = [];
    let index = 0;
    for (const { points, width } of parts) for (const point of points) {
        if (index++ % step) continue;
        xs.push(point % width); ys.push(Math.floor(point / width));
    }
    if (xs.length < 200) return 0;
    const score = degrees => {
        const cos = Math.cos(degrees * Math.PI / 180), sin = Math.sin(degrees * Math.PI / 180);
        const rows = new Map(), columns = new Map();
        for (let i = 0; i < xs.length; i++) {
            const row = Math.round((ys[i] * cos - xs[i] * sin) / 3), column = Math.round((xs[i] * cos + ys[i] * sin) / 3);
            rows.set(row, (rows.get(row) ?? 0) + 1); columns.set(column, (columns.get(column) ?? 0) + 1);
        }
        const sharpness = counts => { let sum = 0; for (const count of counts.values()) sum += count * count; return sum; };
        return sharpness(rows) + sharpness(columns);
    };
    const straight = score(0);
    let best = 0, highest = straight;
    for (let degrees = -limit; degrees <= limit; degrees += .5) {
        const value = score(degrees);
        if (value > highest) { highest = value; best = degrees; }
    }
    return Math.abs(best) >= 1 && highest > straight * 1.04 ? best : 0;
}

function turned({ normalized, ink, width, height }, degrees) {
    const cos = Math.cos(degrees * Math.PI / 180), sin = Math.sin(degrees * Math.PI / 180);
    const newWidth = Math.ceil(width * Math.abs(cos) + height * Math.abs(sin)), newHeight = Math.ceil(height * Math.abs(cos) + width * Math.abs(sin));
    const source = (x, y) => {
        const dx = x - newWidth / 2, dy = y - newHeight / 2;
        return [dx * cos - dy * sin + width / 2, dx * sin + dy * cos + height / 2];
    };
    const result = { normalized: new Uint8Array(newWidth * newHeight).fill(255), ink: new Uint8Array(newWidth * newHeight), width: newWidth, height: newHeight, source };
    for (let y = 0; y < newHeight; y++) for (let x = 0; x < newWidth; x++) {
        const [sx, sy] = source(x, y), left = Math.floor(sx), top = Math.floor(sy);
        if (left < 0 || top < 0 || left + 1 >= width || top + 1 >= height) continue;
        const fx = sx - left, fy = sy - top, at = top * width + left;
        const mix = values => (values[at] * (1 - fx) + values[at + 1] * fx) * (1 - fy) + (values[at + width] * (1 - fx) + values[at + width + 1] * fx) * fy;
        result.normalized[y * newWidth + x] = Math.round(mix(normalized));
        result.ink[y * newWidth + x] = mix(ink) >= .5 ? 1 : 0;
    }
    return result;
}

const gapBetween = (a, b) => Math.max(b.x - a.right, a.x - b.right, b.y - a.bottom, a.y - b.bottom, 0);
const joined = (a, b) => ({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), right: Math.max(a.right, b.right), bottom: Math.max(a.bottom, b.bottom), parts: [...a.parts, ...b.parts] });
const overlap = (a, b, from, to) => Math.min(a[to], b[to]) - Math.max(a[from], b[from]);

// Join the separate strokes of each character, nearest first, never beyond the size of one character.
function characterCells(parts, size) {
    const cells = parts.map(part => ({ x: part.x, y: part.y, right: part.right, bottom: part.bottom, parts: [part] }));
    const fits = (a, b) => Math.max(a.right, b.right) - Math.min(a.x, b.x) <= size * 1.16 && Math.max(a.bottom, b.bottom) - Math.min(a.y, b.y) <= size * 1.16;
    const small = cell => cell.parts.every(({ w, h }) => Math.max(w, h) < size * .45);
    for (const reach of [0, .04, .08, .13, .2, .35]) {
        const apart = reach > .2;  // only loose strokes that are no character yet may be this far apart
        for (let changed = true; changed;) {
            changed = false;
            cells.sort((a, b) => a.y - b.y);
            for (let i = 0; i < cells.length; i++) for (let j = i + 1; j < cells.length && cells[j].y - cells[i].bottom <= size * reach; j++) {
                if (gapBetween(cells[i], cells[j]) > size * reach || !fits(cells[i], cells[j]) || (apart && !(small(cells[i]) && small(cells[j])))) continue;
                cells[i] = joined(cells[i], cells[j]);
                cells.splice(j--, 1);
                changed = true;
            }
        }
    }
    // 二 and 三 are flat strokes one above the other, 川 is upright strokes side by side:
    // both are further apart than the strokes of other characters.
    const flat = cell => cell.parts.every(({ w, h }) => w > size * .3 && h < size * .3 && w > h * 1.8);
    const upright = cell => cell.parts.every(({ w, h }) => h > size * .5 && w < size * .27 && h > w * 2);
    const stacked = (a, b, from, to, crossFrom, crossTo) => b[from] >= a[from] && b[from] - a[to] <= size * .75 && b[to] - a[from] <= size * 1.04 &&
        overlap(a, b, crossFrom, crossTo) >= Math.min(a[crossTo] - a[crossFrom], b[crossTo] - b[crossFrom]) * .75;
    for (const [kind, ...axes] of [[flat, 'y', 'bottom', 'x', 'right'], [upright, 'x', 'right', 'y', 'bottom']]) {
        cells.sort((a, b) => a[axes[0]] - b[axes[0]]);
        for (let i = 0; i < cells.length; i++) for (let j = i + 1; j < cells.length; j++) {
            if (!kind(cells[i]) || !kind(cells[j]) || !stacked(cells[i], cells[j], ...axes)) continue;
            cells[i] = joined(cells[i], cells[j]);
            cells.splice(j--, 1);
        }
    }
    return cells;
}

// Zhuyin printed beside a character: a narrow stack of small marks just right of something bigger.
function withoutZhuyin(cells, size) {
    const wide = cell => cell.right - cell.x, tall = cell => cell.bottom - cell.y;
    const small = cell => wide(cell) < size * .72 && cell.parts.every(({ w, h }) => w < size * .42 && h < size * .42);
    const big = cells.filter(cell => !small(cell) && Math.max(wide(cell), tall(cell)) >= size * .45);
    const beside = cell => big.some(other => cell.x >= other.right - size * .15 && cell.x - other.right < size * .5 && overlap(cell, other, 'y', 'bottom') > 0);
    return cells.filter(cell => Math.max(wide(cell), tall(cell)) >= size * .45 && !(small(cell) && beside(cell)));
}

function nearestGaps(cells, size, from, to, crossFrom, crossTo) {
    return cells.flatMap(cell => {
        const gaps = cells.filter(other => other !== cell && other[from] + other[to] > cell[from] + cell[to] &&
            other[from] >= cell[to] - size * .3 && overlap(cell, other, crossFrom, crossTo) > size * .2).map(other => (other[from] + other[to] - cell[from] - cell[to]) / 2);
        return gaps.length ? [Math.min(...gaps)] : [];
    }).sort((a, b) => a - b);
}

// Find the words: straighten the photo, find each character, then split lines where the space is wider
// than between the characters of one word. Characters of a word are closer to each other than to the next line.
export function findWords(page, direction = 'auto') {
    const measure = image => withoutRules(inkComponents(image.ink, image.width, image.height, (w, h, area) => area >= 6 && Math.max(w, h) >= 4)
        .map(part => ({ ...part, width: image.width })), Math.max(image.width, image.height));
    let image = { ...page, ink: withoutPageEdge(page) }, parts = measure(image);
    const degrees = textTilt(parts);
    if (degrees) { image = turned(image, degrees); parts = measure(image); }
    const size = lineSize(parts, characterSize(parts));
    if (size < 8 || parts.length > 5000) return { image, words: [], vertical: direction === 'vertical', size, degrees };
    const cells = withoutZhuyin(characterCells(parts.filter(({ w, h }) => Math.max(w, h) >= size * .06), size), size);
    const across = nearestGaps(cells, size, 'x', 'right', 'y', 'bottom'), down = nearestGaps(cells, size, 'y', 'bottom', 'x', 'right');
    const typical = gaps => gaps.length ? gaps[Math.floor(gaps.length * .3)] : Infinity;
    const vertical = direction === 'vertical' || (direction === 'auto' && typical(down) < typical(across) * .92);
    const [from, to, crossFrom, crossTo] = vertical ? ['y', 'bottom', 'x', 'right'] : ['x', 'right', 'y', 'bottom'];
    const pitch = Math.min(typical(vertical ? down : across), size * 1.9);
    const middle = (cell, a, b) => (cell[a] + cell[b]) / 2;
    const words = [];
    for (const cell of [...cells].sort((a, b) => middle(a, from, to) - middle(b, from, to))) {
        const word = words.filter(({ cells: line }) => {
            const last = line.at(-1), distance = middle(cell, from, to) - middle(last, from, to);
            return distance > size * .5 && distance <= Math.max(pitch * 1.35, size * 1.4) && Math.abs(middle(cell, crossFrom, crossTo) - middle(last, crossFrom, crossTo)) < size * .45;
        }).sort((a, b) => Math.abs(middle(a.cells.at(-1), crossFrom, crossTo) - middle(cell, crossFrom, crossTo)) - Math.abs(middle(b.cells.at(-1), crossFrom, crossTo) - middle(cell, crossFrom, crossTo)))[0];
        if (word) word.cells.push(cell); else words.push({ cells: [cell] });
    }
    for (const word of words) {
        const box = word.cells.reduce((a, b) => joined(a, { ...b, parts: [] }), { ...word.cells[0], parts: [] });
        const corners = [[box.x, box.y], [box.right, box.y], [box.x, box.bottom], [box.right, box.bottom]].map(([x, y]) => image.source ? image.source(x, y) : [x, y]);
        const clamp = (value, limit) => Math.max(0, Math.min(limit, Math.round(value)));
        const x = clamp(Math.min(...corners.map(corner => corner[0])), page.width - 1), y = clamp(Math.min(...corners.map(corner => corner[1])), page.height - 1);
        word.box = { x, y, width: Math.max(1, clamp(Math.max(...corners.map(corner => corner[0])), page.width) - x), height: Math.max(1, clamp(Math.max(...corners.map(corner => corner[1])), page.height) - y) };
        word.line = middle(box, crossFrom, crossTo); word.start = box[from];
    }
    // Reading order: rows from the top, or columns from the right; words of one line stay together.
    words.sort((a, b) => vertical ? b.line - a.line : a.line - b.line);
    let line = 0;
    words.forEach((word, i) => { if (i && Math.abs(word.line - words[i - 1].line) > size * .6) line++; word.row = line; });
    words.sort((a, b) => a.row - b.row || a.start - b.start);
    return { image, words, vertical, size, degrees };
}

export function findGlyphColumn(projection, scale) {
    const gap = Math.max(2, Math.round(2.5 * scale));
    const columns = inkSpans(projection, 2, gap);
    let best = null;
    let bestInk = 0;
    for (const [left, right] of columns) {
        const ink = projection.subarray(left, right).reduce((sum, count) => sum + count, 0);
        if (ink <= bestInk) continue;
        best = { left, width: right - left };
        bestInk = ink;
    }
    return best;
}

export function glyphRows(projection, glyphWidth) {
    const minimum = Math.max(4, Math.round(.33 * glyphWidth));
    const gap = Math.max(2, Math.round(.14 * glyphWidth));
    const maxGlyph = Math.max(12, Math.round(1.22 * glyphWidth));
    const ranges = [];
    let start = -1, last = -1, peak = 0;
    const addRange = () => {
        const end = last + 1;
        // A short but wide stroke can be a complete glyph in a vertical column.
        if (end - start < minimum && peak < .45 * glyphWidth) return;
        if (end - start <= maxGlyph) {
            ranges.push([start, end]);
            return;
        }
        const middle = (start + end) / 2;
        let cut = Math.floor(middle);
        for (let row = start + minimum; row <= end - minimum; row++) {
            if (projection[row] < projection[cut] ||
                (projection[row] === projection[cut] && Math.abs(row - middle) < Math.abs(cut - middle))) cut = row;
        }
        if (projection[cut] <= peak * .25) ranges.push([start, cut], [cut, end]);
        else ranges.push([start, end]);
    };
    for (let row = 0; row < projection.length; row++) {
        if (projection[row] < 2) continue;
        if (start < 0 || row - last > gap) {
            if (start >= 0) addRange();
            start = row;
            peak = 0;
        }
        last = row;
        peak = Math.max(peak, projection[row]);
    }
    if (start >= 0) addRange();
    return ranges;
}

export function circledGlyphs(source, circle, scale) {
    const { x, y, width, height, interior } = circle;
    const tones = new Uint8Array(width * height).fill(255);
    const projection = new Uint16Array(width);
    for (const point of interior) {
        const col = point % source.width - x, row = Math.floor(point / source.width) - y;
        const offset = point * 4;
        const tone = printedTone(source.data[offset], source.data[offset + 1], source.data[offset + 2]);
        if (tone >= 175) continue;
        tones[row * width + col] = tone;
        projection[col]++;
    }
    const column = findGlyphColumn(projection, scale);
    if (!column) return null;
    const counts = new Uint16Array(height);
    for (let row = 0; row < height; row++) {
        for (let col = column.left; col < column.left + column.width; col++) {
            if (tones[row * width + col] !== 255) counts[row]++;
        }
    }
    const rows = glyphRows(counts, column.width);
    const edgeTrims = [];
    if (rows.length >= 3) {
        const inside = new Set(interior);
        const reach = Math.max(1, Math.round(.08 * column.width)) * source.width;
        const clipped = ([from, to], outward) => {
            let hits = 0;
            for (let row = from; row < to; row++) {
                for (let col = column.left; col < column.left + column.width; col++) {
                    if (tones[row * width + col] === 255) continue;
                    const point = (y + row) * source.width + x + col;
                    if (!inside.has(point + outward * reach)) hits++;
                }
            }
            return hits >= .1 * column.width;
        };
        // A neighboring character cut by the outline can still project as a row.
        // Offer shorter strips only when ink at that end contacts the outline.
        if (clipped(rows[0], -1)) edgeTrims.push(rows.slice(1));
        if (clipped(rows.at(-1), 1)) edgeTrims.push(rows.slice(0, -1));
    }
    return { tones, width, column, rows, edgeTrims };
}
