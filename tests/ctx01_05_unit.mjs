import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const load = async p => import('data:text/javascript;base64,' + Buffer.from(await readFile(new URL(p,import.meta.url))).toString('base64'));
const {validateContextExamSpec: validate, buildContextExamSnapshot: build} = await load('../edu-hub/site/context-exam-contract.js');
const {contextExamSamples:samples,contextExamManifest:manifest} = await load('../edu-hub/site/context-exam-samples.js');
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


test('rejects sparse and invalid paragraphs and targets',()=>{
 for (const mutate of [s=>s.paragraphs=new Array(2),s=>s.targets=new Array(1),s=>s.paragraphs=['  '],s=>s.paragraphs=[1],s=>s.targets=[[]]]) {
  const s=structuredClone(samples[0]); mutate(s);
  assert.equal(validate(s).valid,false); assert.throws(()=>build(s));
 }
});
test('mixed mode honors each target and only alternates mixed targets',()=>{
 const s={version:1,id:'test',title:'test',gradeBand:'middle',source:'user-pasted',paragraphs:['\u5929\u5730\u4eba'],targets:[
  {id:'a',paragraphIndex:0,start:0,length:1,text:'\u5929',readings:['\u310a\u3127\u3122'],promptType:'writing'},
  {id:'b',paragraphIndex:0,start:1,length:1,text:'\u5730',readings:['\u3109\u3127\u02cb'],promptType:'zhuyin'},
  {id:'c',paragraphIndex:0,start:2,length:1,text:'\u4eba',readings:['\u3116\u3123\u02ca'],promptType:'mixed'}]};
 for (const seed of [0,1]) {
  const a=build(s,'mixed',seed).answers;
  assert.equal(a[0].showZhuyin,true); assert.equal(a[1].showChar,true);
  assert.equal(a[2].showZhuyin,seed===0);
  assert.ok(build(s,'writing',seed).answers.every(t=>t.showZhuyin));
  assert.ok(build(s,'zhuyin',seed).answers.every(t=>t.showChar));
 }
});
test('fingerprint tracks spec and settings, revision is immutable',()=>{
 const s=structuredClone(samples[0]); const original=build(s);
 assert.equal(original.revision,1); assert.equal(build(s,'mixed',1,{revision:2}).revision,2);
 assert.notEqual(build(s,'mixed',1,{revision:2}).specHash,original.specHash);
 assert.throws(()=>build(s,'mixed',1,{revision:1.5}));
 for (const change of [x=>x.title+='!',x=>x.paragraphs[0]+='\u5b57',x=>x.targets.pop(),x=>x.targets[0].readings[0]='\u3105',x=>x.targets[0].promptType='writing']) {
  const next=structuredClone(s); change(next); assert.notEqual(build(next).specHash,original.specHash);
 }
 assert.notEqual(build(s,'mixed',2).specHash,original.specHash);
 assert.notEqual(build(s,'writing',1).specHash,original.specHash);
 assert.notEqual(build(s,'mixed',1,{revision:1,showBodyZhuyin:true}).specHash,build(s,'mixed',1,{revision:1,showBodyZhuyin:false}).specHash);
 assert.ok(Object.isFrozen(original));
});

test('fingerprint ignores input array toJSON overrides',()=>{
 const s={version:1,id:'test',title:'test',gradeBand:'middle',source:'user-pasted',paragraphs:['\u5929\u5c71'],targets:[{id:'a',paragraphIndex:0,start:0,length:1,text:'\u5929',readings:['\u310a\u3127\u3122'],promptType:'writing'}]};
 s.paragraphs.toJSON=()=>['\u5929\u5c71']; s.targets.toJSON=()=>[]; s.targets[0].readings.toJSON=()=>[];
 const original=build(s).specHash; s.paragraphs[0]='\u5929\u6d77';
 assert.notEqual(build(s).specHash,original);
 const changed=build(s).specHash; s.targets[0].readings[0]='\u310a\u3127\u3122\u02ca';
 assert.notEqual(build(s).specHash,changed);
});

test('original manifest matches every sample and is deeply frozen',()=>{ assert.ok(Object.isFrozen(manifest)); assert.equal(manifest.length,samples.length); assert.equal(new Set(manifest.map(x=>x.id)).size,samples.length); for(const [i,m] of manifest.entries()){ const s=samples[i]; assert.ok(Object.isFrozen(m) && Object.isFrozen(m.targetCoverage)); assert.deepEqual(m,{id:s.id,version:s.version,title:s.title,gradeBand:s.gradeBand,targetCoverage:[...new Set(s.targets.map(t=>t.text))],source:'original-sample',rights:'WordTreeGarden original sample (public)',reviewStatus:'reviewed',availableScope:'public'}); } });
