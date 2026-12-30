// Recorded before grade 5-6 integration; hashes cover the entire generated paper.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {MATH_TEXTBOOKS} from '../edu-hub/site/math-textbooks.js';
import {generateMathExam} from '../edu-hub/site/math-engine.js';

const baseline = `kang-xuan 1 1 067217ac25a13427b466b71a836a44813e73a082322cdefd110e0d0da669f9b1
kang-xuan 1 2 032e152e863066fe95b73efcda9d875818cdf03b5e0b1a401c656bf300960bb6
nan-yi 1 1 b1d39bb77983450767b4902687b6a0f2f6c3614b3d26f38db7591d34ebb84f7e
nan-yi 1 2 80b26f735131d628d3b6200d9eca990475c32f52c4758dcac04873d3a3306f7f
han-lin 1 1 50825bde8240da77830bbc515507aafc26041a30613d62ff2f81ec0553e25b43
han-lin 1 2 618489bdb675c70d9779fdeb3a6d85a620b7bf0006735fb07f19eeadeb7545d0
kang-xuan 2 1 c702ba48362e1e9b33bdc1353505f71fb88198483b5daf57db67b51ac7ad7b18
kang-xuan 2 2 ea52463df795e2259710b2add20db79c376c10e5fa4a3beae39f82cd74b99d3d
nan-yi 2 1 3e8b5f5921dace9640af3c5c0c91be8119656cfa056a15d5cc45f5846bcb6218
nan-yi 2 2 337e77bacee8450cec969e597b736bab2f535f0ca6759dcf676cc0c008241dfd
han-lin 2 1 6044b92629489fbf063f868760a1615aca1da17806ff7287f1a3719addd0ba10
han-lin 2 2 8b3c0f07cfc42fa9bc10ba710760a8f407dff6d30cb7d1b6265409ceaacf7f5f
kang-xuan 3 1 b4119cd4889c0bc0902bbd65e8c40bdc307e2dff77d91c985a6f0d51feeb4d62
kang-xuan 3 2 932b0e379a6aa3747c0882a2c6b5a5e90ee8ed010e6f0a644fb96788d1277e49
nan-yi 3 1 f22edfe35d46914bc838269f84a5dae1f44e925bba1064227ddc96df08be98cd
nan-yi 3 2 f848128960c08604c1c9e01d948bbf2d66b8f6d34f8e7017e4fc22c75608a7ea
han-lin 3 1 8a7f0ca97d84d1b7fed78a166b69dd1f3bfbf5952dce372ef5530f2eaabce592
han-lin 3 2 62e162751219d478101ee98c4126e4e7e65971c47a9702722654943933dee462
kang-xuan 4 1 914bc67bf118afaf52142558c9285c71aa669ee1fe0bed267a2a9b9e3c6c9c76
kang-xuan 4 2 bea7541a3eafcf29246116609303f22b792e49a683f835499e9af0c8bb164d94
nan-yi 4 1 3ebdb609214a2b9d3a62197543431ff5223115c9cad4abf2e95b45c4bed78704
nan-yi 4 2 747a381ba226d4fee61cd32711380e1738ab4fd41c3836db8fe398fb99ecdbd0
han-lin 4 1 ee748e12ca905ab17bbb0f97d26434f836dda2f1e63aa9a34c714e89276bd9d2
han-lin 4 2 053c738a3d48045c6106d9a318c7e31be84fbe64987545a24056eb41299fa8d3`.split('\n').map(row => row.split(' '));
test('grades 1-4 retain the recorded papers for a fixed seed', () => {
  assert.equal(baseline.length, 24);
  for (const [publisher, gradeText, semesterText, expected] of baseline) {
    const grade = Number(gradeText), semester = Number(semesterText);
    const book = MATH_TEXTBOOKS.find(b => b.publisher === publisher && b.grade === grade && b.semester === semester);
    assert.ok(book, `${publisher} ${grade} ${semester}`);
    const config = {publisher, grade, units: book.units.map(u => u.id), count: 20, level: 'mixed'};
    const exam = structuredClone(generateMathExam(config, '1234abcd'));
    let state = 2166136261;
    for (const c of exam.seed + JSON.stringify(exam.config) + exam.engineVersion) state = Math.imul(state ^ c.charCodeAt(0), 16777619) >>> 0;
    exam.examId = `M${grade}-${state.toString(16).padStart(8, '0')}`;
    const actual = createHash('sha256').update(JSON.stringify(exam)).digest('hex');
    assert.equal(actual, expected, `${publisher} ${grade} ${semester}`);
  }
});
