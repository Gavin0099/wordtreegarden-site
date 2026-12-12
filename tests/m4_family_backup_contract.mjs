import { strict as assert } from 'node:assert';
import { readFile } from 'node:fs/promises';

// Exercise the pinned backup adapter against the actual teacher modules without
// copying or changing the vendor files. All data in this fixture is synthetic.
const vendor = new URL('../edu-hub/chinese-account/vendor/backupData.mjs', import.meta.url);
const teacher = new URL('../edu-hub/teacher/', import.meta.url);
const source = (await readFile(vendor, 'utf8')).replace(/from '\.\/([^']+\.mjs)'/g,
    (_, name) => `from '${new URL(name, teacher).href}'`);
const { validateBackup } = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
const book = { id:'book-1', name:'測試班', publisher:'測試', year:115, grade:1, semester:1, edition:'' };
const word = { id:'word-1', bookId:book.id, lesson:1, word:'天空', pronunciation:['ㄊㄧㄢ','ㄎㄨㄥ'], blanks:[1], confirmed:true };
const exam = { id:'exam-1', createdAt:'2026-01-01T00:00:00.000Z', book, from:1, to:1, count:2,
    seed:'fixture-seed', examType:'mixed', questions:[
        { word:'天空', pronunciation:['ㄊㄧㄢ','ㄎㄨㄥ'], blanks:[1], sources:[{id:'word-1',lesson:1}], target:'character' },
        { word:'天空', pronunciation:['ㄊㄧㄢ','ㄎㄨㄥ'], blanks:[2], sources:[{id:'word-1',lesson:1}], target:'zhuyin' },
    ] };
const backup = { format:'chinese-writing-practice-backup', version:1, exportedAt:'2026-01-01T00:00:00.000Z',
    vocabulary:{ books:[book], words:[word], exams:[exam] }, teachingProgress:{activeKey:null,records:[]}, writingRecords:{} };
const result = validateBackup(JSON.parse(JSON.stringify(backup)));
assert.deepEqual(result.vocabulary.exams[0], exam);
assert.deepEqual(validateBackup(JSON.parse(JSON.stringify(result))).vocabulary.exams[0], exam);
assert.throws(() => validateBackup({...backup, vocabulary:{...backup.vocabulary,
    exams:[{...exam, questions:[{...exam.questions[0], target:'invalid'},exam.questions[1]]}]}}));
console.log('synthetic mixed exam backup round-trip: PASS');
