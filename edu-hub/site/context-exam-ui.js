import { mixedCharacters, newDraw } from '/exam-mix.js';
import {checkedLessonScope, readToolScope, captureToolScope, checkToolScope} from '/lesson-transfer.js';
import {retestId} from '/retest-store.js';
import {contextDraftKey, readLessonState, writeLessonState, onLessonScopeCheck} from '/lesson-session.js';
import {validateContextExamSpec, buildContextExamSnapshot} from '/context-exam-contract.js';
import {renderContextExamSheet} from '/context-exam-layout.js';
import {contextExamSamples} from '/context-exam-samples.js';
import {lessonSourceLabel} from '/lesson-ui.js';

export function mountContextExam({loadReadings, phraseReadings, invalidate, editorScopeValid, getWords, getLessonCharacters, onGenerated, onLessonChange}) {
  const $ = id => document.getElementById(id), panel = $('context-exam-panel');
  panel.innerHTML = `<section class="ctx-step">
    <p id="ctx-story-load-status" role="status" hidden></p>
    <button type="button" id="ctx-story-retry" hidden>重試載入原創短文</button>
    <p id="ctx-source" hidden>本課原創短文</p>
    <p id="ctx-lesson-status" role="status" hidden></p>
    <button type="button" id="ctx-use-lesson-story" hidden>改用本課原創短文</button>
    <label for="ctx-title">文章標題</label><input id="ctx-title" type="text">
    <label for="ctx-article">文章內容</label><textarea id="ctx-article" rows="4"></textarea>
    <details class="ctx-library"><summary>本機文章庫與保存</summary>
      <div class="ctx-library-actions"><button type="button" id="ctx-save-article">儲存文章</button><button type="button" id="ctx-save-copy">另存新文章</button></div>
      <div id="ctx-saved-list"></div>
    </details>
  </section>
  <section class="ctx-step">
    <label for="ctx-targets-input">目標生字／詞語</label><textarea id="ctx-targets-input" rows="2" placeholder="以空白、逗號或換行分隔"></textarea>
    <p id="ctx-coverage" aria-live="polite"></p>
    <div class="ctx-fallback-actions">
      <button type="button" id="ctx-sync">從字詞練習帶入目標</button>
      <button type="button" id="ctx-use-sample-targets" hidden>改用本篇示範考詞（例如：陽光、長大）</button>
      <button type="button" id="ctx-copy-ai-prompt" hidden>複製 AI 寫作提示詞</button>
    </div>
    <details id="ctx-occurrence-editor" hidden><summary id="ctx-occurrence-summary">題項與注音</summary><div id="ctx-occurrences" role="region" aria-labelledby="ctx-occurrence-summary" tabindex="0"></div></details>
    <label for="ctx-mode">題型</label><select id="ctx-mode"><option value="writing">看注音寫國字</option><option value="zhuyin">看國字寫注音</option><option value="mixed">混合題型</option></select>
    <label><input type="checkbox" id="ctx-body-zhuyin" checked> 其他字也加上注音</label>
    <button type="button" id="ctx-generate">產生文章情境考卷</button><button type="button" id="ctx-confirm-partial" hidden></button>
    <p id="ctx-status" role="status" aria-live="polite"></p>
  </section>`;
  let mode = 'words', revision = 0, snapshot = null, lastTargets = [], occurrences = [], db = null, sample = null, modeVersion = 0;
  let lessonMeta = null, lessonStory = null, lessonItems = null, snapshotToken = null;
  let owner = undefined, scopeKey = null, savedId = null, initialized = false, userTypedBeforeReady = false, pendingGenerate = false;
  let storyData, storyLoading, storyAttempts = 0, restoredStoryId = null;
  let storyRefreshPending = false, articleEditedBeforeStories = false;
  // Several lessons become one read-only article; each part keeps its lesson and prints on its own page.
  function combineStories(stories) {
    if (stories.length < 2) return stories[0] || null;
    const paragraphs = [], readings = {}, parts = [];
    for (const story of stories) {
      const from = paragraphs.length;
      paragraphs.push(...story.paragraphs);
      for (const [key, value] of Object.entries(story.readings || {})) {
        const [index, position] = key.split(':');
        readings[`${from + Number(index)}:${position}`] = value;
      }
      parts.push({story, from, to: paragraphs.length});
    }
    return {...stories[0], id: stories.map(story => story.id).join('+'),
      title: `第 ${stories.map(story => story.lessonNumber).join('、')} 課原創短文`, paragraphs, readings, parts};
  }
  const lessonStories = meta => !storyData || !meta ? [] : (meta.lessons?.length > 1
    ? [...meta.lessons].sort((a, b) => a.number - b.number).map(lesson => storyData.findLessonStory({...meta, lessonNumber: lesson.number, lessons: [lesson]}))
    : [storyData.findLessonStory(meta)]).filter(Boolean);
  const findLessonStory = meta => combineStories(lessonStories(meta));
  // With several lessons, a page asks only for the characters of its own lesson.
  function inOwnLesson(paragraphIndex, text) {
    const part = lessonStory?.parts?.find(p => paragraphIndex >= p.from && paragraphIndex < p.to);
    const own = part && getLessonCharacters?.(part.story);
    return !own || Array.from(text).every(char => own.includes(char));
  }
  const covered = (text, list) => list.some((p, i) => p.includes(text) && inOwnLesson(i, text));
  const sourceLabel = () => {
    $('ctx-source').hidden = !lessonStory;
    const parts = lessonStory?.parts;
    $('ctx-source').textContent = !lessonStory ? '' : parts
      ? `本課原創短文（第 ${parts.map(p => p.story.lessonNumber).join('、')} 課），一課印一頁。要修改文章，請只選一課。`
      : `本課原創短文（第 ${lessonStory.lessonNumber} 課）`;
    $('ctx-title').readOnly = $('ctx-article').readOnly = !!parts;
    $('ctx-sync').hidden = !!lessonMeta;
    const status = $('ctx-lesson-status');
    const found = lessonStories(lessonMeta).map(story => story.lessonNumber);
    const without = found.length && lessonStory ? (lessonMeta?.lessons || []).filter(lesson => !found.includes(Number(lesson.number))) : [];
    status.hidden = !storyData || !lessonMeta || (!without.length && (!!found.length || !!$('ctx-article').value.trim()));
    status.textContent = status.hidden ? '' : without.length
      ? `第 ${without.map(lesson => lesson.number).join('、')} 課還沒有原創短文，不會印出。`
      : lessonMeta.lessons?.length > 1
      ? '這幾課還沒有原創短文。貼上文章就能出卷。'
      : '這一課還沒有原創短文。貼上文章就能出卷。';
  };
  function restoreStoryReference() {
    if (!storyData || !restoredStoryId) return;
    const stories = restoredStoryId.split('+').map(id => storyData.contextExamLessonStories.find(story => story.id === id));
    const story = stories.every(Boolean) ? combineStories(stories) : null;
    lessonStory = story?.paragraphs.join('\n') === $('ctx-article').value ? story : null;
    restoredStoryId = null;
  }
  function refreshLessonStory() {
    const scope = checkedLessonScope();
    if (!storyData || !scope?.ok || currentKey(scope) !== scopeKey || scope.value !== owner) return;
    storyRefreshPending = false;
    restoreStoryReference();
    if (mode === 'context' && lessonMeta) applyLesson(lessonMeta, null, !articleEditedBeforeStories);
    else sourceLabel();
  }
  function loadLessonStories() {
    if (storyData || storyLoading) return;
    const status = $('ctx-story-load-status'), retry = $('ctx-story-retry');
    retry.hidden = true;
    status.textContent = '正在載入本課原創短文…';
    status.hidden = false;
    // Failed module fetches are remembered by URL for the lifetime of the page.
    const path = storyAttempts ? `/context-exam-lesson-stories.js?retry=${storyAttempts}` : '/context-exam-lesson-stories.js';
    storyAttempts++;
    storyLoading = import(path);
    void storyLoading.then(data => {
      storyLoading = null;
      storyData = data;
      storyRefreshPending = true;
      status.hidden = true;
      status.textContent = '';
      refreshLessonStory();
    }, () => {
      storyLoading = null;
      status.textContent = '原創短文載入失敗。可重試，或貼上自己的文章出卷。';
      retry.hidden = false;
    });
  }
  $('ctx-story-retry').addEventListener('click', loadLessonStories);
  let lastKinds = null;
  const payload = () => ({title:$('ctx-title').value, article:$('ctx-article').value, paragraphs:paragraphs(), targetsText:$('ctx-targets-input').value, occurrences:structuredClone(occurrences), mode:$('ctx-mode').value, bodyZhuyin:$('ctx-body-zhuyin').checked, bodyZhuyinChosen:true, sampleId:sample?.id || null, lessonStoryId:lessonStory?.id || restoredStoryId, id:savedId});
  function saveDraft() { if (initialized && scopeKey !== null && checkedLessonScope()?.value === owner) writeLessonState(contextDraftKey,payload(),owner); }
  function currentKey(scope) { if (!scope) return null; if (scope.mode === 'signed-in-local') return 'signed-in-local:' + scope.value; if (scope.value === null) return 'guest'; const identity=window.EduFamilyLearning?.selection?.(); return identity?.child ? 'child:' + JSON.stringify([identity.owner,identity.family,identity.child]) : null; }
  const storageKey = () => 'edu-context-exam-saved-v1:' + scopeKey;
  function records() {
    const current = checkedLessonScope();
    if (scopeKey === null || current?.value !== owner || currentKey(current) !== scopeKey) return [];
    try {
      const rows = JSON.parse(localStorage.getItem(storageKey()) || '[]');
      return Array.isArray(rows) ? rows.filter(row => row && typeof row.id === 'string') : [];
    } catch { return []; }
  }
  function loadState(data) {
    if (!data || typeof data.title !== 'string' || typeof data.targetsText !== 'string' || !Array.isArray(data.occurrences)) return;
    $('ctx-title').value = data.title;
    $('ctx-article').value = typeof data.article === 'string' ? data.article : (data.paragraphs || []).join('\n');
    lessonStory = null;
    restoredStoryId = data.lessonStoryId || null;
    if (restoredStoryId) {
      if (storyData) restoreStoryReference();
      else loadLessonStories();
    }
    $('ctx-targets-input').value = data.targetsText;
    $('ctx-mode').value = ['writing','zhuyin','mixed'].includes(data.mode) ? data.mode : 'writing';
    // Drafts from when this was off by default did not record a choice.
    $('ctx-body-zhuyin').checked = !!data.bodyZhuyin || !data.bodyZhuyinChosen;
    sample = contextExamSamples.find(x => x.id === data.sampleId) || null;
    savedId = data.id || null;
    occurrences = data.occurrences;
    scan();
    sourceLabel();
  }
  function clearEditor() { $('ctx-confirm-partial').hidden=true; $('ctx-confirm-partial').textContent=''; pendingGenerate=false; lessonMeta=null; lessonStory=null; restoredStoryId=null; articleEditedBeforeStories=false; lessonItems=null; $('ctx-use-lesson-story').hidden=true; $('ctx-title').value=''; $('ctx-article').value=''; $('ctx-targets-input').value=''; $('ctx-mode').value='writing'; $('ctx-body-zhuyin').checked=true; sample=null; savedId=null; occurrences=[]; lastTargets=[]; scan(); sourceLabel(); onLessonChange?.(false); revision++; snapshot=null; invalidate(); }
  function showSaved() { const root=$('ctx-saved-list'); root.replaceChildren(); root.hidden=scopeKey===null; $('ctx-save-article').disabled=$('ctx-save-copy').disabled=scopeKey===null; if(scopeKey===null) return; const rowKey=scopeKey; for(const item of records()) { const row=document.createElement('div'), open=document.createElement('button'), del=document.createElement('button'); open.type=del.type='button'; open.textContent=item.title || '未命名文章'; del.textContent='刪除'; open.addEventListener('click',()=>{if(!row.isConnected||scopeKey!==rowKey||!validScope())return; loadState(item); dirty();}); del.addEventListener('click',()=>{if(!row.isConnected||scopeKey!==rowKey||!validScope())return; try { localStorage.setItem(storageKey(),JSON.stringify(records().filter(x=>x.id!==item.id))); if(savedId===item.id) savedId=null; showSaved(); saveDraft(); } catch {} }); row.append(open,del); root.append(row); } }
  function validScope() {
    if (!editorScopeValid()) {
      // Invalid identity: the article library (titles, saved rows) belongs to the old scope too.
      if (readToolScope().status === 'invalid' && scopeKey !== null) { clearEditor(); scopeKey=null; owner=undefined; showSaved(); }
      return false;
    }
    if (readToolScope().status === 'transient') return false;
    const current=checkedLessonScope(), nextKey=currentKey(current);
    if (!current?.ok || nextKey===null) {
      if (scopeKey?.startsWith('child:') || scopeKey?.startsWith('signed-in-local:')) {
        clearEditor(); scopeKey=null; owner=undefined; showSaved();
        $('ctx-status').textContent='目前家庭或登入身分無法確認，已保護並清除編輯內容，請重新整理或重新登入後再試。';
      } else $('ctx-status').textContent='正在確認使用身分，請稍候再按一次產生考卷。';
      return false;
    }
    if (owner===undefined && scopeKey===null) { owner=current.value; scopeKey=nextKey; showSaved(); saveDraft(); return true; }
    if (current.value!==owner || nextKey!==scopeKey) {
      clearEditor(); owner=current.value; scopeKey=nextKey; showSaved();
      $('ctx-status').textContent='使用身分已切換，已清除上一位使用者的編輯內容。'; return false;
    }
    return true;
  }
  function scopeCheck() { const scope=checkedLessonScope(), key=currentKey(scope); if(!initialized) return; const fam=window.EduFamilySync?.getState?.(); if(key===null && scopeKey && scopeKey.startsWith('child:') && fam?.authenticated && fam?.enabled && fam?.activeChild && (fam.phase==='syncing' || fam.pending)) { const id=window.EduFamilyLearning?.selection?.(); if(id?.child && 'child:' + JSON.stringify([id.owner,id.family,id.child]) === scopeKey) return; } if(key!==scopeKey || (scope?.value !== owner)) { if (!(userTypedBeforeReady && owner === undefined && key !== null)) clearEditor(); scopeKey=key; owner=scope?.value; if(key!==null) { if(userTypedBeforeReady) { userTypedBeforeReady=false; saveDraft(); } else loadState(readLessonState(contextDraftKey)); } } showSaved(); if(key!==null) refreshReadings(); if(key!==null && scope?.ok && pendingGenerate && mode==='context') { pendingGenerate=false; runGenerate(); } }
  function saveArticle(copy=false) { if(!validScope()) return; const latest=records(); const id=(!copy && savedId && latest.some(x=>x.id===savedId) && savedId) || crypto.randomUUID(), item={...payload(),sampleId:null,id,updatedAt:new Date().toISOString()}; try { const list=latest.filter(x=>x.id!==id); list.push(item); localStorage.setItem(storageKey(),JSON.stringify(list)); savedId=id; sample=null; sourceLabel(); showSaved(); saveDraft(); } catch { $('ctx-status').textContent='無法保存，請檢查瀏覽器儲存空間。'; } }
  $('ctx-save-article').addEventListener('click',()=>saveArticle()); $('ctx-save-copy').addEventListener('click',()=>saveArticle(true));
  $('ctx-save-article').disabled=$('ctx-save-copy').disabled=true; $('ctx-saved-list').hidden=true;
  window.addEventListener('storage', e=>{if(e.key===storageKey() && savedId && checkedLessonScope()?.value===owner && !records().some(x=>x.id===savedId)) { savedId=null; saveDraft(); }});
  const loadingUnverified = () => {
    const bridge = window.EduFamilyLearning;
    return (bridge?.loadPending || bridge?.loadFailed) && !checkedLessonScope();
  };
  function guardedScopeCheck() {
    if (loadingUnverified()) {
      userTypedBeforeReady = false;
      pendingGenerate = false;
    }
    if (readToolScope().status === 'transient') {
      editorScopeValid();
      return;
    }
    scopeCheck();
    if (storyRefreshPending) refreshLessonStory();
  }
  onLessonScopeCheck(guardedScopeCheck); Promise.resolve(window.EduFamilyLearning?.ready).then(()=>{initialized=true; guardedScopeCheck(); if(scopeKey===null) Promise.resolve().then(guardedScopeCheck);},()=>{initialized=true; guardedScopeCheck(); if(scopeKey===null) Promise.resolve().then(guardedScopeCheck);});
  const overlaps = (a,b) => a.paragraphIndex === b.paragraphIndex && a.start < b.start + b.text.length && b.start < a.start + a.text.length;
  const valid = v => /^(?:˙(?:[\u3105-\u3119][\u3127-\u3129]?[\u311a-\u3126]?|[\u3127-\u3129][\u311a-\u3126]?|[\u311a-\u3126])|(?:[\u3105-\u3119][\u3127-\u3129]?[\u311a-\u3126]?|[\u3127-\u3129][\u311a-\u3126]?|[\u311a-\u3126])[ˊˇˋ]?)$/u.test(v);
  const readings = char => [...new Set((Array.isArray(db?.[char]?.zhuyin) ? db[char].zhuyin : [db?.[char]?.zhuyin]).filter(x => typeof x === 'string').flatMap(x => x.split('<br>')).map(x => x.trim().replace(/ˉ$/u,'')).filter(valid))];
  const dirty = () => { pendingGenerate=false; $('ctx-confirm-partial').hidden=true; revision++; snapshot = null; lastTargets = []; invalidate(); delete $('ctx-status').dataset.tone; $('ctx-status').textContent = ''; saveDraft(); };
  const paragraphs = () => $('ctx-article').value.split(/\r?\n/u).filter(x => x.trim());
  const targets = () => [...new Set($('ctx-targets-input').value.split(/[\s,，、]+/u).filter(x => /^\p{Script=Han}+$/u.test(x)))];
  function scan() {
    const old = new Map(occurrences.map(o => [o.key,o])), ps = paragraphs(), ts = targets(), counts = new Map(), found = [];
    const missing = ts.filter(t => !covered(t, ps));
    $('ctx-coverage').textContent = ts.length && ps.length ? `目標生字涵蓋：${ts.length - missing.length} / ${ts.length}` : '';
    $('ctx-use-sample-targets').hidden = !(sample && ts.length && missing.length === ts.length);
    $('ctx-copy-ai-prompt').hidden = missing.length === 0;
    if (missing.length && ps.length) $('ctx-coverage').textContent += `。尚未出現於文章中：${missing.join('、')}。`;
    ps.forEach((p, pi) => {
      const candidates=[];
      for (const text of ts) for (let pos=p.indexOf(text); pos!==-1; pos=p.indexOf(text,pos+1)) candidates.push({pos,text});
      for (const {pos,text} of candidates.sort((a,b)=>a.pos-b.pos || b.text.length-a.text.length)) {
        const key = `${pi}:${pos}:${text}`, number = (counts.get(text) || 0)+1; counts.set(text,number);
        const previous = old.get(key), verified = sample?.targets.find(t => t.paragraphIndex===pi && t.start===pos && t.text===text);
        const phrase = verified?.readings || phraseReadings[text];
        const storyPos = Array.from(p.slice(0,pos)).length;
        const activeLessonStory = lessonStory && $('ctx-article').value===lessonStory.paragraphs.join('\n') ? lessonStory : null;
        found.push(previous ? {...previous, number} : {key, paragraphIndex:pi,start:pos,text,number,checked:false,isNew:true,readings:Array.from(text,(c,i)=>activeLessonStory?.readings?.[`${pi}:${storyPos+i}`] || phrase?.[i] || (readings(c).length===1 ? readings(c)[0] : '')), touched:[]});
      }
    });
    for (const o of [...found].sort((a,b)=>b.text.length-a.text.length || a.start-b.start)) {
      if (o.isNew) { o.checked = inOwnLesson(o.paragraphIndex, o.text) && !found.some(other => other !== o && other.checked && overlaps(o,other)); delete o.isNew; }
    }
    occurrences = found;
    const editor = $('ctx-occurrence-editor');
    editor.hidden = !found.length;
    if (!found.length) editor.open = false;
    $('ctx-occurrence-summary').textContent = '題項與注音（' + found.length + ' 項）';
    draw();
  }
  function updateChoices(container, o, i, char, input) {
    container.replaceChildren();
    const choices = readings(char).filter(value => value !== input.value.trim());
    container.hidden = !choices.length;
    for (const value of choices) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = value;
      button.addEventListener('click', () => {
        o.readings[i] = input.value = value;
        o.touched[i] = true;
        dirty();
        input.focus({preventScroll:true});
        updateChoices(container, o, i, char, input);
      });
      container.append(button);
    }
  }
  function draw() {
    const root = $('ctx-occurrences'), scroll = root.scrollTop;
    root.replaceChildren();
    occurrences.forEach(o => {
      const group = document.createElement('fieldset');
      const label = document.createElement('label'), check = document.createElement('input');
      check.type = 'checkbox';
      check.checked = o.checked;
      check.addEventListener('change', () => {
        o.checked = check.checked;
        if (o.checked) occurrences.forEach(other => { if (other !== o && overlaps(o, other)) other.checked = false; });
        dirty();
        draw();
        root.querySelector('[data-key="' + CSS.escape(o.key) + '"] input[type="checkbox"]')?.focus({preventScroll:true});
      });
      label.append(check, document.createTextNode(' 第 ' + (o.paragraphIndex + 1) + ' 段「' + o.text + '」#' + o.number));
      group.append(label);
      if (o.checked) Array.from(o.text).forEach((char, i) => {
        const row = document.createElement('div'), field = document.createElement('label');
        const input = document.createElement('input'), choices = document.createElement('span');
        row.className = 'ctx-reading-row';
        field.textContent = char + ' 的注音' + (readings(char).length > 1 && !o.readings[i] ? '（請確認讀音）' : '');
        input.value = o.readings[i];
        input.dataset.index = i;
        input.setAttribute('aria-label', '第 ' + (o.paragraphIndex + 1) + ' 段 ' + o.text + ' #' + o.number + ' ' + char + ' 注音');
        input.addEventListener('input', () => {
          o.readings[i] = input.value.trim();
          o.touched[i] = true;
          dirty();
          updateChoices(choices, o, i, char, input);
        });
        input.addEventListener('blur', () => { if (!o.touched[i] && !input.value) input.value = o.readings[i]; });
        choices.dataset.choices = i;
        field.append(input);
        row.append(field, choices);
        group.append(row);
        updateChoices(choices, o, i, char, input);
      });
      group.dataset.key = o.key;
      root.append(group);
    });
    root.scrollTop = scroll;
  }
  for (const id of ['ctx-targets-input','ctx-title','ctx-article']) $(id).addEventListener('input',()=>{
    if (owner === undefined && scopeKey === null && !loadingUnverified()) userTypedBeforeReady = true;
    if (id === 'ctx-article' && $('ctx-article').value !== lessonStory?.paragraphs.join('\n')) {
      restoredStoryId = null;
      lessonStory = null;
      for (const o of occurrences) Array.from(o.text).forEach((c,i)=>{ if(!o.touched?.[i] && readings(c).length>1) o.readings[i]=''; });
    }
    if (id === 'ctx-title' || id === 'ctx-article') {
      if (!storyData) articleEditedBeforeStories = true;
      sample = null;
      sourceLabel();
      $('ctx-use-lesson-story').hidden = !findLessonStory(lessonMeta);
    }
    scan();
    dirty();
  });
  for (const id of ['ctx-mode','ctx-body-zhuyin']) $(id).addEventListener('change',dirty);
  function applyLesson(meta, items, autoFill = true) {
    if (meta !== lessonMeta || items) lessonItems = items || null;
    lessonMeta = meta || null;
    const hasCustomDraft = ($('ctx-article').value.trim() || $('ctx-title').value.trim()) && !sample && !lessonStory;
    const story = findLessonStory(lessonMeta);
    if (storyData && !story && lessonStory) {
      lessonStory = null;
      $('ctx-title').value = '';
      $('ctx-article').value = '';
      occurrences = [];
      savedId = null;
      scan();
      dirty();
    }
    if (items && (mode === 'context' || !hasCustomDraft)) applyTargets(items);
    if (autoFill && story && lessonStory?.id !== story.id && !hasCustomDraft) useLessonStory();
    $('ctx-use-lesson-story').hidden = !story || lessonStory?.id === story.id;
    sourceLabel();
    if (mode === 'context') onLessonChange?.(!!lessonMeta);
  }
  function useLessonStory() {
    const story = findLessonStory(lessonMeta);
    if (!story) return;
    lessonStory = story;
    restoredStoryId = null;
    sample = null;
    $('ctx-title').value = story.title;
    $('ctx-article').value = story.paragraphs.join('\n');
    occurrences = [];
    savedId = null;
    $('ctx-use-lesson-story').hidden = true;
    $('ctx-occurrence-editor').open = false;
    scan();
    sourceLabel();
    dirty();
  }
  $('ctx-use-lesson-story').addEventListener('click',()=>{
    if (lessonItems) applyTargets(lessonItems);
    useLessonStory();
  });
  $('ctx-use-sample-targets').addEventListener('click',()=>{if(!sample) return; $('ctx-targets-input').value=[...new Set(sample.targets.map(t=>t.text))].join('、'); scan(); dirty();});
  $('ctx-copy-ai-prompt').addEventListener('click',async()=>{if(!validScope()) return; const token=captureToolScope(); if(!token) return; const still=()=>checkToolScope(token).status==='valid'; const text=`請使用以下全部目標生字或詞語：${targets().join('、')}。請用這些字創作一篇約 150 字、溫馨自然、適合國小生的原創繁體中文短文。不可包含注音或解說，只輸出純文字段落。`; try { if(navigator.clipboard?.writeText) await navigator.clipboard.writeText(text); else throw new Error('clipboard unavailable'); } catch { if(!still()) return; const input=document.createElement('textarea'); let copied=false; try { input.value=text; input.style.position='fixed'; input.style.opacity='0'; document.body.append(input); input.select(); copied=document.execCommand('copy'); } catch { copied=false; } finally { input.remove(); } if(!copied) { $('ctx-status').textContent='複製失敗，請檢查瀏覽器剪貼簿權限後再試。'; return; } } if(!still()) return; $('ctx-status').textContent='已複製 AI 寫作提示詞，產生故事後請貼回文章欄位。';});
  $('ctx-sync').addEventListener('click',()=>applyLesson(lessonMeta,getWords().split(/\r?\n/u).map(x=>x.trim().split(/\s+/u)[0]).filter(Boolean)));
  function applyTargets(items){$('ctx-targets-input').value=items.join('、');dirty();scan();}
  const currentSnapshot = () => snapshot && snapshot.revision === revision && checkToolScope(snapshotToken).status === 'valid';
  const blocked = reason => window.wtgToolStep?.('generate_blocked', reason);
  function render(role='child') {if(!validScope() || !currentSnapshot()) return; $('child').setAttribute('aria-pressed',String(role==='child'));$('answers').setAttribute('aria-pressed',String(role==='answers'));const sheets=snapshot.parts.map(part=>renderContextExamSheet(part.sheet,{title:part.title,onePage:part.onePage,source:part.source,readings:part.readings,role:role==='child'?'student':'answers',showBodyZhuyin:$('ctx-body-zhuyin').checked,bodyReadings:Object.fromEntries(Array.from(new Set(paragraphs().join(''))).map(c=>[c,readings(c)]).filter(([,r])=>r.length===1).map(([c,r])=>[c,r[0]]))}));
    const root=sheets[0]; for (const sheet of sheets.slice(1)) root.append(...sheet.children);
    const footers=[...root.querySelectorAll('.ctx-footer')]; footers.forEach((footer,i)=>{ footer.firstChild.data=`字樹花園 · ${i+1} / ${footers.length}`; });
    $('pages').replaceChildren(root);
  }
  function runGenerate(allowPartial=false){
    delete $('ctx-status').dataset.tone;
    if (loadingUnverified()) {
      if (window.EduFamilyLearning?.loadFailed) blocked('load_failed');
      return;
    }
    if(scopeKey===null && owner===undefined && checkedLessonScope()===null) { pendingGenerate=true; $('ctx-status').textContent='正在確認使用身分，確認後將自動產生考卷…'; Promise.resolve().then(guardedScopeCheck); return; }
    if(!validScope()) { blocked('other'); return; }
    if(!$('ctx-title').value.trim()) { blocked('empty'); $('ctx-status').textContent='請填寫文章標題。'; return; }
    if(!paragraphs().length) { blocked('empty'); $('ctx-status').textContent='請填寫文章內容。'; return; }
    if(!targets().length) { blocked('empty'); $('ctx-status').textContent='請填寫目標生字或詞語。'; return; }
    if(!occurrences.length) { blocked('invalid_input'); const hints=[!$('ctx-use-sample-targets').hidden?'「改用本篇示範考詞」':'',!$('ctx-copy-ai-prompt').hidden?'「複製 AI 寫作提示詞」':''].filter(Boolean).join('／'); $('ctx-status').textContent=`目前的文章中沒有包含任何目標生字（0 / ${targets().length}），請貼上包含這些字的文章${hints ? `，或點${hints}` : ''}。`; return; }
    if(!occurrences.some(o=>o.checked)) { blocked('invalid_input'); $('ctx-status').textContent='請至少選擇一個題項。'; return; }
    const selected=occurrences.filter(o=>o.checked), missing=selected.filter(o=>o.readings.some(r=>!valid(r)));
    const totalTargets=targets().length, coveredTargets=targets().filter(t=>covered(t,paragraphs())).length;
    if(coveredTargets<totalTargets && !allowPartial) { blocked('invalid_input'); $('ctx-status').textContent=`本次選擇 ${totalTargets} 個生字，文章僅包含 ${coveredTargets} 個。是否只練習這 ${coveredTargets} 個字？`; $('ctx-confirm-partial').textContent=`確認只練習這 ${coveredTargets} 個字`; $('ctx-confirm-partial').hidden=false; return; }
    if(missing.length){blocked('needs_reading'); $('ctx-occurrence-editor').open=true;$('ctx-status').textContent=`請確認讀音：${missing.map(o=>`第 ${o.paragraphIndex+1} 段「${o.text}」#${o.number}`).join('、')}`;return;}
    const gradeBand=sample?.gradeBand || (lessonStory ? (lessonStory.grade<=2?'low':lessonStory.grade<=4?'middle':'high') : 'middle'), all=paragraphs();
    const parts=(lessonStory?.parts || [{story:lessonStory,from:0,to:all.length}]).map(({story,from,to})=>{
      const title=lessonStory?.parts ? story.title : $('ctx-title').value.trim();
      return {title:story ? `第 ${story.lessonNumber} 課　${title}` : title, onePage:!!story, source:story ? lessonSourceLabel(story) : '',
        lessonLabel:story ? `${story.publisher} ${story.grade}年級第${story.lessonNumber}課` : title || '文章情境',
        readings:story?.readings || null, spec:{version:1,id:story?.id || 'custom-context',title,gradeBand,source:(sample || story)?'original-sample':'user-pasted',paragraphs:all.slice(from,to),
          targets:selected.filter(o=>o.paragraphIndex>=from && o.paragraphIndex<to).map((o,i)=>({id:`target-${i}`,paragraphIndex:o.paragraphIndex-from,start:o.start,length:o.text.length,text:o.text,readings:o.readings,promptType:'mixed'}))}};
    }).filter(part=>part.spec.targets.length);
    if(!parts.length || !parts.every(part=>validateContextExamSpec(part.spec).valid)){blocked('invalid_input'); $('ctx-status').textContent='請填寫標題、文章並選擇至少一個有效題項。';return;}
    snapshotToken = captureToolScope();
    if (!snapshotToken) { blocked('other'); return; }
    // Every press draws a new arrangement; a short story has few, so draw again while it is the one just shown.
    const texts=parts.flatMap(part=>[...part.spec.targets].sort((a,b)=>a.paragraphIndex-b.paragraphIndex||a.start-b.start).map(t=>t.text));
    let kinds=null;
    if($('ctx-mode').value==='mixed') for(let tries=0; tries<20; tries++) { kinds=mixedCharacters(texts,newDraw()); if(JSON.stringify([...kinds])!==lastKinds) break; }
    lastKinds=kinds && JSON.stringify([...kinds]);
    $('ctx-confirm-partial').hidden=true; snapshot={revision,parts:parts.map(({spec,...part})=>({...part,sheet:buildContextExamSnapshot(spec,$('ctx-mode').value,1,{revision,showBodyZhuyin:$('ctx-body-zhuyin').checked,...(kinds && {kinds})})}))};lastTargets=parts.flatMap(part=>part.spec.targets.map(t=>({text:t.text,readings:[...t.readings],lessonLabel:part.lessonLabel})));render();$('ctx-occurrence-editor').open=false;for(const id of ['child','answers','print']) $(id).disabled=false;$('ctx-occurrence-editor').open=false;$('ctx-status').dataset.tone='success';
    // Only built-in stories carry readings chosen for the context; other articles leave these blank.
    const blank=$('ctx-body-zhuyin').checked ? new Set([...$('pages').querySelectorAll('.ctx-text')].filter(e=>/^\p{Script=Han}/u.test(e.textContent) && !e.querySelector('.ctx-body-reading')).map(e=>e.textContent)) : [];
    $('ctx-status').textContent='已產生，請核對讀音後列印。'+(kinds?'再按一次產生會換一種排法。':'')+(blank.size ? `另有 ${blank.size} 個字有多種讀音，沒有自動標注音：${[...blank].slice(0,12).join('、')}${blank.size>12?'等':''}。` : ''); onGenerated?.();
  }
  $('ctx-generate').addEventListener('click',()=>runGenerate());
  $('ctx-confirm-partial').addEventListener('click',()=>runGenerate(true));
  document.querySelectorAll('[data-exam-mode]').forEach(button=>button.addEventListener('click',()=>{
    if (mode===button.dataset.examMode) return;
    mode=button.dataset.examMode;
    modeVersion++;
    document.querySelectorAll('[data-exam-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
    $('word-exam-panel').hidden=mode==='context';
    panel.hidden=mode!=='context';
    dirty();
    if (mode==='context') {
      loadLessonStories();
      if (lessonMeta) applyLesson(lessonMeta);
    } else onLessonChange?.(false);
  }));
  function refreshReadings() {
    const scope = checkedLessonScope();
    if (!db || !scope || scope.value !== owner || currentKey(scope) !== scopeKey) return;
    for (const occurrence of occurrences) {
      const phrase = phraseReadings[occurrence.text];
      Array.from(occurrence.text).forEach((character, index) => {
        if (occurrence.touched[index] || occurrence.readings[index]) return;
        const choices = readings(character);
        occurrence.readings[index] = phrase?.[index] || (choices.length === 1 ? choices[0] : '');
      });
    }
    for (const group of $('ctx-occurrences').querySelectorAll('fieldset')) {
      const occurrence = occurrences.find(item => item.key === group.dataset.key);
      if (!occurrence) continue;
      for (const input of group.querySelectorAll('input[data-index]')) {
        const index = Number(input.dataset.index);
        if (!occurrence.touched[index] && !input.value && document.activeElement !== input) input.value = occurrence.readings[index];
        updateChoices(input.closest('.ctx-reading-row').querySelector('[data-choices]'), occurrence, index, Array.from(occurrence.text)[index], input);
      }
    }
    if (snapshot && mode === 'context') render($('answers').getAttribute('aria-pressed') === 'true' ? 'answers' : 'child');
  }
  loadReadings().then(data => { db = data; refreshReadings(); }).catch(() => {});
  return {retestItems:()=>currentSnapshot() ? [...new Map(lastTargets.map(t=>[retestId(t.text,t.readings),t])).values()].map(t=>({word:t.text,readings:[...t.readings],lessonLabel:t.lessonLabel})) : [],active:()=>mode==='context',modeRevision:()=>modeVersion,applyTargets,applyLesson,captureDraft:()=>({targetsText:$('ctx-targets-input').value,occurrences:structuredClone(occurrences)}),restoreDraft:(d)=>{if(!d){applyTargets([]);return;} $('ctx-targets-input').value=d.targetsText || ''; occurrences=Array.isArray(d.occurrences)?structuredClone(d.occurrences):[]; scan(); dirty();},render,canPrint:()=>mode==='context' && validScope() && Boolean(currentSnapshot()),reset:()=>{lessonMeta=null; lessonStory=null; clearEditor();},
    // Identity invalidated: drop the article library view of the old scope; the next valid check re-adopts.
    forgetScope:()=>{scopeKey=null; owner=undefined; showSaved(); if(initialized) guardedScopeCheck();}};
}
