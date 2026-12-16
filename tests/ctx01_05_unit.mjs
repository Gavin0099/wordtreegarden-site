import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const load = async p => import('data:text/javascript;base64,' + Buffer.from(await readFile(new URL(p,import.meta.url))).toString('base64'));
const {validateContextExamSpec: validate, buildContextExamSnapshot: build} = await load('../edu-hub/site/context-exam-contract.js');
const {contextExamSamples:samples} = await load('../edu-hub/site/context-exam-samples.js');
test('samples and invalid contracts',()=>{
 for(const s of samples) assert.deepEqual(validate(s),{valid:true,errors:[]});
 for(const mutate of [s=>s.targets.push({...s.targets[0],id:'duplicate-location'}),s=>s.targets[0].start++,s=>s.targets[0].readings=[],s=>s.targets[0].readings[0]='bad']) { const s=structuredClone(samples[0]); mutate(s); assert.equal(validate(s).valid,false); assert.throws(()=>build(s)); }
});
test('snapshots are deterministic, frozen, preserve punctuation and occurrence readings',()=>{
 for(const mode of ['writing','zhuyin','mixed']) { const a=build(samples[1],mode,42); assert.deepEqual(a,build(samples[1],mode,42)); assert.ok(Object.isFrozen(a.paragraphs[0][0])); assert.ok(a.paragraphs.flat().some(t=>t.type==='punctuation' && t.text==='。')); for(const t of a.answers) assert.notEqual(t.showChar,t.showZhuyin); if(mode==='writing') assert.ok(a.answers.every(t=>t.showZhuyin)); if(mode==='zhuyin') assert.ok(a.answers.every(t=>t.showChar)); assert.deepEqual(a.answers.filter(t=>t.answerChar==='長').map(t=>t.answerZhuyin),['ㄔㄤˊ','ㄓㄤˇ']); }
});

test('rejects sparse and malformed readings and alternates at the safe integer limit',()=>{
 for (const readings of [new Array(2), ['\u3105\u3105\u3105','\u3107'], ['\u3107\u02d9','\u3107']]) {
  const s=structuredClone(samples[0]);
  const t=s.targets.find(t=>Array.from(t.text).length===2);
  assert.ok(t); t.readings=readings;
  assert.equal(validate(s).valid,false);
 }
 const answers=build(samples[0],'mixed',Number.MAX_SAFE_INTEGER).answers;
 assert.ok(answers.length>1);
 answers.forEach((a,i)=>assert.equal(a.showChar,i%2===0));
});
