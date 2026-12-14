import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {packs,toText}=createRequire(import.meta.url)('../edu-hub/site/english-word-packs.js');
test('word packs have complete shared entries and compatible formats',()=>{
  assert.ok(packs.length>=6); assert.equal(new Set(packs.map(p=>p.id)).size,packs.length);
  assert.deepEqual(new Set(packs.map(p=>p.gradeBand)),new Set(['低年級','中年級','高年級']));
  for (const pack of packs) {
    assert.ok(pack.entries.length>=8 && pack.entries.length<=12);
    for(const e of pack.entries) {
      for(const k of ['word','zh','phonics','gradeBand','topic','example']) assert.ok(typeof e[k]==='string' && e[k].trim());
      assert.match(e.zh,/[\u3400-\u9fff]/); assert.equal(e.gradeBand,pack.gradeBand); assert.equal(e.topic,pack.topic);
    }
    for(const mode of ['dictation','cards','spelling']) assert.deepEqual(toText(pack,mode).split('\n'),pack.entries.map(e=>`${e.word} | ${e.zh}`));
  }
});
