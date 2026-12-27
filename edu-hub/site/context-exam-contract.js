const readingPattern = /^(?:\u02d9(?:[\u3105-\u3119][\u3127-\u3129]?[\u311a-\u3126]?|[\u3127-\u3129][\u311a-\u3126]?|[\u311a-\u3126])|(?:[\u3105-\u3119][\u3127-\u3129]?[\u311a-\u3126]?|[\u3127-\u3129][\u311a-\u3126]?|[\u311a-\u3126])[\u02ca\u02c7\u02cb]?)$/u;
const modes = ['writing', 'zhuyin', 'mixed'];
export function validateContextExamSpec(spec) {
  const errors = [];
  if (!spec || typeof spec !== 'object') return {valid:false, errors:['spec must be an object']};
  if (spec.version !== 1) errors.push('version must be 1');
  for (const k of ['id','title']) if (typeof spec[k] !== 'string' || !spec[k].trim()) errors.push(`${k} is required`);
  if (!['low','middle','high'].includes(spec.gradeBand)) errors.push('invalid gradeBand');
  if (!['original-sample','user-pasted'].includes(spec.source)) errors.push('invalid source');
  if (!Array.isArray(spec.paragraphs) || !spec.paragraphs.length) errors.push('paragraphs must be nonblank strings');
  else for (let i = 0; i < spec.paragraphs.length; i++) {
    if (!Object.hasOwn(spec.paragraphs, i) || typeof spec.paragraphs[i] !== 'string' || !spec.paragraphs[i].trim()) errors.push(`paragraph ${i} invalid`);
  }
  if (!Array.isArray(spec.targets) || !spec.targets.length) errors.push('targets are required');
  const spans = [], ids = new Set();
  for (let i = 0; i < (Array.isArray(spec.targets) ? spec.targets.length : 0); i++) {
    const t = spec.targets[i];
    if (!Object.hasOwn(spec.targets, i) || !t || typeof t !== 'object' || Array.isArray(t)) { errors.push(`target ${i} invalid`); continue; }
    if (typeof t.id !== 'string' || !t.id.trim() || ids.has(t.id)) errors.push(`target ${i} id invalid or duplicate`); else ids.add(t.id);
    if (!modes.includes(t.promptType)) errors.push(`target ${i} invalid promptType`);
    const p = Array.isArray(spec.paragraphs) ? spec.paragraphs[t.paragraphIndex] : undefined;
    const range = Number.isInteger(t.paragraphIndex) && typeof p === 'string' && Number.isInteger(t.start) && t.start >= 0 && Number.isInteger(t.length) && t.length > 0 && t.start + t.length <= p.length;
    if (!range || typeof t.text !== 'string' || p.slice(t.start,t.start+t.length) !== t.text || !/^\p{Script=Han}+$/u.test(t.text)) errors.push(`target ${i} range or text mismatch`);
    const chars = typeof t.text === 'string' ? Array.from(t.text) : [];
    let readingsValid = Array.isArray(t.readings) && typeof t.text === 'string' && t.readings.length === chars.length;
    if (readingsValid) for (let j = 0; j < chars.length; j++) {
      if (!Object.hasOwn(t.readings, j) || typeof t.readings[j] !== 'string' || !readingPattern.test(t.readings[j])) { readingsValid = false; break; }
    }
    if (!readingsValid) errors.push(`target ${i} missing or invalid readings`);
    if (range) { if (spans.some(s => s.p === t.paragraphIndex && t.start < s.end && s.start < t.start+t.length)) errors.push(`target ${i} overlaps another target`); spans.push({p:t.paragraphIndex,start:t.start,end:t.start+t.length}); }
  }
  return {valid:errors.length === 0, errors};
}
function freeze(value) { if (value && typeof value === 'object') { Object.values(value).forEach(freeze); Object.freeze(value); } return value; }
export function buildContextExamSnapshot(spec, mode='mixed', seed=1, options={}) {
  const result = validateContextExamSpec(spec);
  if (!result.valid) throw new Error(result.errors.join('; '));
  if (!modes.includes(mode) || !Number.isSafeInteger(seed)) throw new Error('invalid mode or seed');
  const revision = options?.revision ?? 1;
  if (!Number.isSafeInteger(revision)) throw new Error('invalid revision');
  // A canonical, lossless fingerprint avoids collisions from fixed-width hashes.
  const paragraphFingerprint = [];
  for (let i = 0; i < spec.paragraphs.length; i++) paragraphFingerprint.push(spec.paragraphs[i]);
  const targetFingerprint = [];
  for (let i = 0; i < spec.targets.length; i++) {
    const t = spec.targets[i];
    const readings = [];
    for (let j = 0; j < t.readings.length; j++) readings.push(t.readings[j]);
    targetFingerprint.push({id:t.id,paragraphIndex:t.paragraphIndex,start:t.start,length:t.length,text:t.text,readings,promptType:t.promptType});
  }
  const specHash = JSON.stringify([spec.version,spec.id,spec.title,spec.gradeBand,spec.source,paragraphFingerprint,targetFingerprint,mode,seed,revision,Boolean(options.showBodyZhuyin),...(options.kinds ? [[...options.kinds]] : [])]);
  const targets = [...spec.targets].sort((a,b) => a.paragraphIndex-b.paragraphIndex || a.start-b.start);
  const answers = []; let questionNumber = 0;
  const baseParity = Math.abs(seed % 2);
  const paragraphs = [];
  for (let pi = 0; pi < spec.paragraphs.length; pi++) {
    const p = spec.paragraphs[pi];
    const tokens=[]; let offset=0;
    for (const t of targets.filter(t => t.paragraphIndex === pi)) {
      addText(p.slice(offset,t.start), tokens);
      let j=0;
      for (const char of Array.from(t.text)) {
        const n=++questionNumber, selected = mode !== 'mixed' ? mode : t.promptType !== 'mixed' ? t.promptType : ((options.kinds?.get(char) ?? (baseParity+n-1)%2) === 0 ? 'writing' : 'zhuyin');
        const token={type:'blank', showChar:selected === 'zhuyin', showZhuyin:selected === 'writing', answerChar:char, answerZhuyin:t.readings[j++], questionNumber:n};
        tokens.push(token); answers.push({...token, targetId:t.id});
      }
      offset=t.start+t.length;
    }
    addText(p.slice(offset),tokens); paragraphs.push(tokens);
  }
  return freeze({version:1,id:spec.id,title:spec.title,gradeBand:spec.gradeBand,source:spec.source,mode,seed,revision,specHash,paragraphs,answers});
}
function addText(text,tokens) { for (const c of Array.from(text)) tokens.push({type:/\p{P}/u.test(c) ? 'punctuation':'plain', text:c}); }
