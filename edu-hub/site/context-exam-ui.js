import {validateContextExamSpec, buildContextExamSnapshot} from '/context-exam-contract.js';
import {renderContextExamSheet} from '/context-exam-layout.js';
import {contextExamSamples} from '/context-exam-samples.js';

export function mountContextExam({loadReadings, phraseReadings, invalidate, getWords}) {
  const $ = id => document.getElementById(id), panel = $('context-exam-panel');
  panel.innerHTML = `<label for="ctx-targets-input">本次目標生字／詞語</label><textarea id="ctx-targets-input" rows="3" placeholder="以空白、逗號或換行分隔"></textarea><button type="button" id="ctx-sync">從字詞練習帶入目標</button>
  <label for="ctx-sample">原創示範文章</label><select id="ctx-sample"><option value="">選擇原創示範文章</option><option value="0">低年段：小小花園</option><option value="1">中年段：雨後的路</option><option value="2">高年段：河邊的約定</option></select>
  <label for="ctx-title">文章標題</label><input id="ctx-title" type="text"><label for="ctx-article">文章內容（請貼上有權使用的純文字）</label><textarea id="ctx-article" rows="10"></textarea><p id="ctx-coverage" aria-live="polite"></p><div id="ctx-occurrences"></div>
  <label for="ctx-mode">題型</label><select id="ctx-mode"><option value="writing">看注音寫國字</option><option value="zhuyin">看國字寫注音</option><option value="mixed">混合題型</option></select><label><input type="checkbox" id="ctx-body-zhuyin"> 正文顯示注音</label><button type="button" id="ctx-generate">產生文章情境考卷</button><p id="ctx-status" role="status" aria-live="polite"></p>`;
  let mode = 'words', revision = 0, snapshot = null, occurrences = [], db = null, sample = null, modeVersion = 0;
  const overlaps = (a,b) => a.paragraphIndex === b.paragraphIndex && a.start < b.start + b.text.length && b.start < a.start + a.text.length;
  const valid = v => /^(?:˙(?:[\u3105-\u3119][\u3127-\u3129]?[\u311a-\u3126]?|[\u3127-\u3129][\u311a-\u3126]?|[\u311a-\u3126])|(?:[\u3105-\u3119][\u3127-\u3129]?[\u311a-\u3126]?|[\u3127-\u3129][\u311a-\u3126]?|[\u311a-\u3126])[ˊˇˋ]?)$/u.test(v);
  const readings = char => [...new Set((Array.isArray(db?.[char]?.zhuyin) ? db[char].zhuyin : [db?.[char]?.zhuyin]).filter(x => typeof x === 'string').flatMap(x => x.split('<br>')).map(x => x.trim().replace(/ˉ$/u,'')).filter(valid))];
  const dirty = () => { revision++; snapshot = null; invalidate(); $('ctx-status').textContent = ''; };
  const paragraphs = () => $('ctx-article').value.split(/\r?\n/u).filter(x => x.trim());
  const targets = () => [...new Set($('ctx-targets-input').value.split(/[\s,，、]+/u).filter(x => /^\p{Script=Han}+$/u.test(x)))];
  function scan() {
    const old = new Map(occurrences.map(o => [o.key,o])), ps = paragraphs(), ts = targets(), counts = new Map(), found = [];
    $('ctx-coverage').textContent = `目標生字涵蓋：${ts.filter(t => ps.some(p => p.includes(t))).length} / ${ts.length}`;
    const missing = ts.filter(t => !ps.some(p => p.includes(t)));
    if (missing.length) $('ctx-coverage').textContent += `。尚未出現於文章中：${missing.join('、')}。可修改文章或貼入自備文章。`;
    ps.forEach((p, pi) => {
      const candidates=[];
      for (const text of ts) for (let pos=p.indexOf(text); pos!==-1; pos=p.indexOf(text,pos+1)) candidates.push({pos,text});
      for (const {pos,text} of candidates.sort((a,b)=>a.pos-b.pos || b.text.length-a.text.length)) {
        const key = `${pi}:${pos}:${text}`, number = (counts.get(text) || 0)+1; counts.set(text,number);
        const previous = old.get(key), verified = sample?.targets.find(t => t.paragraphIndex===pi && t.start===pos && t.text===text);
        const phrase = verified?.readings || phraseReadings[text];
        found.push(previous ? {...previous, number} : {key, paragraphIndex:pi,start:pos,text,number,checked:false,isNew:true,readings:Array.from(text,(c,i)=>phrase?.[i] || (readings(c).length===1 ? readings(c)[0] : '')), touched:[]});
      }
    });
    for (const o of [...found].sort((a,b)=>b.text.length-a.text.length || a.start-b.start)) {
      if (o.isNew) { o.checked = !found.some(other => other !== o && other.checked && overlaps(o,other)); delete o.isNew; }
    }
    occurrences = found; draw();
  }
  function updateChoices(container,o,i,char,input) {
    container.replaceChildren();
    for (const value of readings(char)) {
      const button=document.createElement('button'); button.type='button'; button.textContent=value;
      button.addEventListener('click',()=>{o.readings[i]=value; o.touched[i]=true; input.value=value; dirty();});
      container.append(button);
    }
  }
  function draw() {
    const root=$('ctx-occurrences'); root.replaceChildren();
    occurrences.forEach(o => {
      const group=document.createElement('fieldset'), label=document.createElement('label'), check=document.createElement('input');
      check.type='checkbox'; check.checked=o.checked; check.addEventListener('change',()=>{o.checked=check.checked; if(o.checked) occurrences.forEach(other=>{if(other!==o && overlaps(o,other)) other.checked=false;}); dirty(); draw();});
      label.append(check,document.createTextNode(` 第 ${o.paragraphIndex+1} 段「${o.text}」#${o.number}`)); group.append(label);
      if (o.checked) Array.from(o.text).forEach((char,i)=>{
        const l=document.createElement('label'), input=document.createElement('input'); l.textContent=`${char} 的注音${readings(char).length>1 && !o.readings[i] ? '（多音字／請確認讀音）' : ''}`;
        input.value=o.readings[i]; input.dataset.index=i; input.setAttribute('aria-label',`第 ${o.paragraphIndex+1} 段 ${o.text} #${o.number} ${char} 注音`); input.addEventListener('input',()=>{o.readings[i]=input.value.trim();o.touched[i]=true;dirty();}); input.addEventListener('blur',()=>{if(!o.touched[i] && !input.value) input.value=o.readings[i];}); l.append(input); const choices=document.createElement('span'); choices.dataset.choices=i; l.append(choices); group.append(l); updateChoices(choices,o,i,char,input);
      }); group.dataset.key=o.key; root.append(group);
    });
  }
  for (const id of ['ctx-targets-input','ctx-title','ctx-article']) $(id).addEventListener('input',()=>{if(id==='ctx-article') sample=null;dirty(); if(id!=='ctx-title') scan();});
  for (const id of ['ctx-mode','ctx-body-zhuyin']) $(id).addEventListener('change',dirty);
  $('ctx-sample').addEventListener('change',()=>{const n=$('ctx-sample').value;if(n==='') return; sample=contextExamSamples[Number(n)]; $('ctx-title').value=sample.title;$('ctx-article').value=sample.paragraphs.join('\n');occurrences=[];dirty();scan();});
  $('ctx-sync').addEventListener('click',()=>applyTargets(getWords().split(/\r?\n/u).map(x=>x.trim().split(/\s+/u)[0]).filter(Boolean)));
  function applyTargets(items){$('ctx-targets-input').value=items.join('、');dirty();scan();}
  function render(role='child') {if(!snapshot || snapshot.revision!==revision) return; $('child').setAttribute('aria-pressed',String(role==='child'));$('answers').setAttribute('aria-pressed',String(role==='answers'));$('pages').replaceChildren(renderContextExamSheet(snapshot,{role:role==='child'?'student':'answers',showBodyZhuyin:$('ctx-body-zhuyin').checked,bodyReadings:Object.fromEntries(Array.from(new Set(paragraphs().join(''))).map(c=>[c,readings(c)]).filter(([,r])=>r.length===1).map(([c,r])=>[c,r[0]]))}));}
  $('ctx-generate').addEventListener('click',()=>{
    const selected=occurrences.filter(o=>o.checked), missing=selected.filter(o=>o.readings.some(r=>!valid(r)));
    if(missing.length){$('ctx-status').textContent=`請確認讀音：${missing.map(o=>`第 ${o.paragraphIndex+1} 段「${o.text}」#${o.number}`).join('、')}`;return;}
    const spec={version:1,id:'custom-context',title:$('ctx-title').value.trim(),gradeBand:sample?.gradeBand || 'middle',source:sample?'original-sample':'user-pasted',paragraphs:paragraphs(),targets:selected.map((o,i)=>({id:`target-${i}`,paragraphIndex:o.paragraphIndex,start:o.start,length:o.text.length,text:o.text,readings:o.readings,promptType:'mixed'}))};
    const check=validateContextExamSpec(spec);if(!check.valid){$('ctx-status').textContent='請填寫標題、文章並選擇至少一個有效題項。';return;}
    snapshot=buildContextExamSnapshot(spec,$('ctx-mode').value,1,{revision});render();for(const id of ['child','answers','print']) $(id).disabled=false;$('ctx-status').textContent='已產生，請核對讀音後列印。';
  });
  document.querySelectorAll('[data-exam-mode]').forEach(button=>button.addEventListener('click',()=>{if(mode===button.dataset.examMode)return;mode=button.dataset.examMode;modeVersion++;document.querySelectorAll('[data-exam-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));$('word-exam-panel').hidden=mode==='context';panel.hidden=mode!=='context';dirty();}));
  loadReadings().then(data=>{if (snapshot) dirty(); db=data; occurrences.forEach(o=>{const phrase=phraseReadings[o.text];Array.from(o.text).forEach((c,i)=>{if(!o.touched[i]&&!o.readings[i]) o.readings[i]=phrase?.[i] || (readings(c).length===1 ? readings(c)[0] : '');});});document.querySelectorAll('#ctx-occurrences fieldset').forEach(group=>{const o=occurrences.find(item=>item.key===group.dataset.key); if(!o)return; group.querySelectorAll('input[data-index]').forEach(input=>{const i=Number(input.dataset.index); if(!o.touched[i] && !input.value && document.activeElement!==input) input.value=o.readings[i]; const char=Array.from(o.text)[i]; updateChoices(input.parentElement.querySelector('[data-choices]'),o,i,char,input);});});}).catch(()=>{});
  return {active:()=>mode==='context',modeRevision:()=>modeVersion,applyTargets,render,canPrint:()=>mode==='context' && !!snapshot && snapshot.revision===revision,reset:()=>{panel.querySelectorAll('textarea,input[type=text]').forEach(e=>e.value='');occurrences=[];sample=null;dirty();scan();}};
}
