import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const load = async p => import('data:text/javascript;base64,' + Buffer.from(await readFile(new URL(p,import.meta.url))).toString('base64'));
const {validateContextExamSpec: validate, buildContextExamSnapshot: build} = await load('../edu-hub/site/context-exam-contract.js');
const {contextExamSamples:samples,contextExamManifest:manifest} = await load('../edu-hub/site/context-exam-samples.js');
const {contextExamLessonStories:stories,findLessonStory} = await load('../edu-hub/site/context-exam-lesson-stories.js');
test('lesson stories paginate for A4 and fit lower grades on one page', async()=>{
 const {renderContextExamSheet:render}=await load('../edu-hub/site/context-exam-layout.js');
 const previous=globalThis.document;
 globalThis.document={createElement:()=>({children:[],style:{setProperty(){}},classList:{add(){}},append(...nodes){this.children.push(...nodes);}})};
 try { for(const s of stories) {
  const [key,reading]=Object.entries(s.readings)[0]; const [paragraphIndex,pos]=key.split(':').map(Number);
  const start=Array.from(s.paragraphs[paragraphIndex]).slice(0,pos).join('').length;
  const text=Array.from(s.paragraphs[paragraphIndex])[pos];
  const gradeBand=s.grade<=2 ? 'low' : s.grade<=4 ? 'middle' : 'high';
  const spec={version:1,id:s.id,title:s.title,gradeBand,source:'original-sample',paragraphs:s.paragraphs,targets:[{id:'target',paragraphIndex,start,length:text.length,text,readings:[reading],promptType:'mixed'}]};
  const sheet=render(build(spec),{onePage:true});
  assert.equal(sheet.children.length,1,s.id);
  if (gradeBand === 'low') assert.equal(sheet.children.length,1,s.id);
  for (const page of sheet.children) assert.ok(page.children[1].children.length<=16,s.id);
 } } finally {globalThis.document=previous;}
});
test('lesson stories have frozen valid occurrence readings',()=>{
 assert.ok(Object.isFrozen(stories));
 assert.equal(stories.length,194);
 assert.equal(new Set(stories.map(s=>s.id)).size,stories.length);
 for(const s of stories) {
  assert.ok(Object.isFrozen(s) && Object.isFrozen(s.paragraphs) && Object.isFrozen(s.readings));
  const count=[...s.paragraphs.join('')].filter(c=>/\p{Script=Han}/u.test(c)).length;
  const [min,max]=s.grade<=2 ? [60,140] : s.grade<=4 ? [120,240] : [180,360];
  assert.ok(count>=min && count<=max, `${s.id}: ${count}`);
  for(const [key,value] of Object.entries(s.readings)) {
   assert.match(key,/^\d+:\d+$/); const [pi,pos]=key.split(':').map(Number);
   assert.ok(pi<s.paragraphs.length && pos<[...s.paragraphs[pi]].length && /\p{Script=Han}/u.test([...s.paragraphs[pi]][pos]), `${s.id}: ${key}`);
   assert.match(value,/^[\u3105-\u312fˊˇˋ˙]+$/u);
  }
 }
 // The reading follows the word: each phrase below must occur, and always with this reading.
 for(const [phrase,at,reading] of [['暑假',1,'ㄐㄧㄚˋ'],['假裝',0,'ㄐㄧㄚˇ'],['跌倒',0,'ㄉㄧㄝˊ'],['睡著',1,'ㄓㄠˊ'],['音樂',1,'ㄩㄝˋ'],['角色',0,'ㄐㄩㄝˊ'],['爸爸',1,'˙ㄅㄚ'],['一會兒',1,'ㄏㄨㄟˇ']]) {
  let seen=0;
  for(const s of stories) s.paragraphs.forEach((p,pi)=>{ for(let i=p.indexOf(phrase);i>=0;i=p.indexOf(phrase,i+1)) { seen++; assert.equal(s.readings[`${pi}:${i+at}`],reading,`${s.id}: ${phrase}`); } });
  assert.ok(seen,phrase);
 }
 const lesson = {publisher:'康軒', academicYear:115, grade:1, semester:1, lessonNumber:6};
 assert.equal(findLessonStory(lesson)?.title,'紙花生日禮物');
 assert.equal(findLessonStory({...lesson,academicYear:114}),null);
});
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
test('drawn kinds decide mixed blanks by character and enter the fingerprint',()=>{
 const chars=[...new Set(build(samples[0]).answers.map(a=>a.answerChar))];
 const kinds=new Map(chars.map((c,i)=>[c,i%3===0?0:1])), a=build(samples[0],'mixed',1,{kinds});
 for(const t of a.answers) { assert.equal(t.showZhuyin,kinds.get(t.answerChar)===0); assert.notEqual(t.showChar,t.showZhuyin); }
 const turned=new Map([...kinds].map(([c,k])=>[c,1-k]));
 assert.notEqual(build(samples[0],'mixed',1,{kinds:turned}).specHash,a.specHash);
 assert.ok(build(samples[0],'writing',1,{kinds}).answers.every(t=>t.showZhuyin));
});
