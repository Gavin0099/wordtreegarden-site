// All question templates. Each file holds the topics named in docs/math-300/CONTRACT.md.
import {TEMPLATES as grade1} from './math-questions-1.js';
import {TEMPLATES as grade2} from './math-questions-2.js';
import {TEMPLATES as measure} from './math-questions-measure.js';
import {TEMPLATES as shape} from './math-questions-shape.js';
import {TEMPLATES as number3} from './math-questions-3-number.js';
import {TEMPLATES as part3} from './math-questions-3-part.js';
import {TEMPLATES as measure3} from './math-questions-3-measure.js';
import {TEMPLATES as number4} from './math-questions-4-number.js';
import {TEMPLATES as part4} from './math-questions-4-part.js';
import {TEMPLATES as shape4} from './math-questions-4-shape.js';
import {TEMPLATES as upper} from './math-upper-questions.js';
import {UPPER_TOPICS} from './math-upper.js';
const upperById = new Map(upper.map(t => [t.id, t]));
const publishedUpper = Object.entries(UPPER_TOPICS).flatMap(([topic, [, , ids]]) => ids.split(' ').map(id => ({...upperById.get(id), topic})));
export const MATH_TEMPLATES = [...grade1, ...grade2, ...measure, ...shape, ...number3, ...part3, ...measure3, ...number4, ...part4, ...shape4, ...publishedUpper];
