(function () {
  'use strict';
  const PAGE_SIZE = 8, SPELLING_PAGE_SIZE = 6, MAX_WORDS = 120, MAX_WORD = 100, MAX_HINT = 60;
  function mount(host, options = {}) {
    const spelling = options.mode === "spelling", cards = options.mode === "cards";
    const TRACK_TOOL = spelling ? "en_spelling" : cards ? "en_cards" : "en_dictation";
    const QR_CODE = spelling ? "s" : cards ? "c" : "d";
    const toolLabel = cards ? '英文單字卡' : spelling ? '英文拼字練習單' : '英文單字聽寫卷';
    host.innerHTML = `<section class="dictation" aria-label="${toolLabel}製作工具">
      <div class="dictation-editor">
      <label for="english-material-type">教材種類</label><select id="english-material-type"><option value="words">單字教材（300字）</option><option value="sentences">基礎句型（60句）</option></select>
      <div class="english-pack-picker" id="english-word-picker"><button type="button" id="english-example">一鍵使用範例</button><label for="english-topic">主題</label><select id="english-topic"><option value="">全部主題</option></select><label for="english-grade">年段</label><select id="english-grade"><option value="">全部年段</option></select><label for="english-pack">選擇現成字包</label><select id="english-pack"><option value="">請選擇教材包</option></select><p id="english-pack-meta" aria-live="polite"></p></div>
      <div class="english-pack-picker" id="english-sentence-picker" hidden><label for="sentence-topic">主題</label><select id="sentence-topic"><option value="">全部主題</option></select><label for="sentence-grade">年段</label><select id="sentence-grade"><option value="">全部年段</option></select><button type="button" id="sentence-apply">帶入句型並產生預覽</button><p id="sentence-meta" aria-live="polite"></p></div>
      <label for="dictation-input">輸入英文單字</label>
      <p id="dictation-help">每行一個單字或片語。中文提示選填，例如 <strong>cat | 貓</strong>。</p>
      <textarea id="dictation-input" rows="7" aria-describedby="dictation-help dictation-status" placeholder="cat | 貓&#10;sun | 太陽">
      </textarea>
      <div class="dictation-actions">
      <label><input type="checkbox" id="dictation-random"> 隨機排序</label>
      <details class="dictation-advanced">
        <summary>進階設定</summary>
        <label>重現出題順序的號碼 <input id="dictation-seed" type="number" min="0" max="4294967295" value="1"></label>
        <p>依輸入順序出題時，保留大小寫、連字號、空格及重複項目。最多 120 題，英文每項 100 字、提示 60 字。</p>
      </details>
      <button type="button" id="dictation-shuffle">${cards ? '重新排序' : '重新抽題'}</button>
      <label>${cards ? '卡片張數' : '出題數'}（留白為全部） <input id="dictation-question-count" type="number" min="1" max="120" placeholder="全部"></label>
      <span id="dictation-count" aria-live="polite">0 項</span>
      <button type="button" id="dictation-generate">產生預覽</button>
      <span id="dictation-status" role="status" aria-live="polite">請先輸入單字，產生預覽。</span>
      </div>
      </div>
      <div class="dictation-results" hidden>
      <div class="dictation-toolbar">
      <fieldset>
      <legend>選擇預覽與列印版本</legend>
      <label>
      <input type="radio" name="dictation-role" data-dictation-role="child" value="child" checked> 孩子卷</label>
      <label>
      <input type="radio" name="dictation-role" data-dictation-role="parent" value="parent"> 家長朗讀表</label>
      <label>
      <input type="radio" name="dictation-role" data-dictation-role="both" value="both"> 兩份一起</label>
      </fieldset>
      <button type="button" id="dictation-print">列印 / 儲存 PDF</button>
      <p>列印預覽選 A4、實際大小，並關閉瀏覽器的頁首與頁尾。預覽內容即為列印內容。</p>
      </div>
      <div class="dictation-preview-scroll">
      <div data-dictation-preview>
      </div>
      </div>
      <aside class="english-app-card"><strong>想讓孩子繼續練習英文？</strong><p>下載字樹花園 App，陪孩子一起學習。</p><a href="https://apps.apple.com/tw/app/id6797821317">下載字樹花園 App</a></aside>
      </div>
      ${cards ? '<section class="cards-empty" aria-label="單字卡預覽"><h2>單字卡預覽</h2><p>輸入英文單字或使用範例，按「產生預覽」就能查看卡片。</p></section>' : ''}
      </section>`;
    const input = host.querySelector('#dictation-input');
    const status = host.querySelector('#dictation-status');
    const picker = host.querySelector('#english-pack');
    const packs = window.EnglishWordPacks;
    const packList = Array.isArray(packs?.packs) ? packs.packs : [];
    const topic = host.querySelector('#english-topic');
    const grade = host.querySelector('#english-grade');
    const meta = host.querySelector('#english-pack-meta');
    (packs?.topics || []).forEach(item => topic.add(new Option(item.name, item.name)));
    ['低年級', '中年級', '高年級'].forEach(value => grade.add(new Option(value, value)));
    function updatePacks() {
      const filtered = packs?.filterPacks ? packs.filterPacks({topicGroup: topic.value || undefined, gradeBand: grade.value || undefined}) : packList;
      picker.replaceChildren(new Option(filtered.length ? '請選擇教材包' : '此條件目前沒有符合的教材包', ''));
      filtered.forEach(pack => picker.add(new Option(`${pack.gradeBand}・${pack.topic}（${pack.entries.length} 字）`, pack.id)));
      meta.textContent = filtered.length ? '' : '此篩選條件目前沒有對應教材包，請改選其他主題或年段。';
    }
    topic.addEventListener('change', updatePacks);
    grade.addEventListener('change', updatePacks);
    updatePacks();
    function applyPack(pack) {
      if (!pack || !packs?.toText) return false;
      if (input.value.trim() && !window.confirm('目前已有輸入內容，換成現成字包會取代這些文字。要繼續嗎？')) return false;
      input.value = packs.toText(pack, cards ? 'cards' : spelling ? 'spelling' : 'dictation');
      input.dispatchEvent(new Event('input', {bubbles:true}));
      meta.textContent = `${pack.gradeBand}・${pack.topic}：${pack.entries.length} 字${pack.stage === 'basic-300' ? `（含 ${pack.entries.filter(item => item.coreSpelling).length} 個站方建議核心拼寫）；參考 108 課綱基本字詞獨立編選` : '；示範字包'}`;
      status.textContent = '已放入字包，按「產生預覽」即可查看。';
      return true;
    }
    picker.addEventListener('change', () => {
      const pack = packList.find(item => item.id === picker.value);
      if (pack && !applyPack(pack)) picker.value = '';
    });
    host.querySelector('#english-example').addEventListener('click', () => {
      if (packList[0] && applyPack(packList[0])) { topic.value = ''; grade.value = ''; updatePacks(); picker.value = packList[0].id; meta.textContent = `${packList[0].gradeBand}・${packList[0].topic}：${packList[0].entries.length} 字；示範字包`; }
    });
    const results = host.querySelector('.dictation-results');
    const preview = host.querySelector('[data-dictation-preview]');
    let items=[], materials=[], order=[], shuffled=false, dirty=true;
    let previousMaterialCount = 0, countEdited = false;
    const questionCount = host.querySelector('#dictation-question-count');
    const sentencePacks = window.EnglishSentencePacks;
    const sentenceTopic = host.querySelector('#sentence-topic');
    const sentenceGrade = host.querySelector('#sentence-grade');
    (sentencePacks?.topics || []).forEach(item => sentenceTopic.add(new Option(item.name, item.name)));
    ['低年級', '中年級', '高年級'].forEach(value => sentenceGrade.add(new Option(value, value)));
    host.querySelector('#english-material-type').addEventListener('change', event => {
      const isSentence = event.target.value === 'sentences';
      host.querySelector('#english-word-picker').hidden = isSentence;
      host.querySelector('#english-sentence-picker').hidden = !isSentence;
    });
    host.querySelector('#sentence-apply').addEventListener('click', () => {
      const sentences = sentencePacks?.filterSentencePacks({topicGroup: sentenceTopic.value || undefined, gradeBand: sentenceGrade.value || undefined}) || [];
      const message = host.querySelector('#sentence-meta');
      if (!sentences.length) { message.textContent = '沒有符合條件的句型，請調整篩選。'; return; }
      if (input.value.trim() && !window.confirm('目前已有輸入內容，帶入句型會取代這些文字。要繼續嗎？')) return;
      input.value = sentencePacks.toText(sentences);
      picker.value = '';
      input.dispatchEvent(new Event('input', {bubbles:true}));
      questionCount.value = cards && sentences.length > 30 ? '30' : '';
      countEdited = false;
      message.textContent = `已帶入 ${sentences.length} 句。${cards && sentences.length > 30 ? '單字卡每次預覽 30 句，可調整篩選以選擇其他句型。' : ''}`;
      host.querySelector('#dictation-generate').click();
    });
    function selectedCount() {
      if (questionCount.value === '') { if (cards && materials.length > 30) throw Error('單字卡最多 30 張，請填寫卡片張數。'); return materials.length; }
      const count = Number(questionCount.value);
      if (!Number.isInteger(count) || count < 1 || count > materials.length || (cards && count > 30))
        throw Error(`出題數請填 1 至 ${cards ? Math.min(30, materials.length) : materials.length}，或留白使用全部。`);
      return count;
    }
    function adjustInheritedCount() {
      const count = Number(questionCount.value);
      if (questionCount.value !== '' && !countEdited && Number.isInteger(count) &&
          count > materials.length && count <= previousMaterialCount &&
          materials.length < previousMaterialCount) {
        questionCount.value = String(materials.length);
        return `素材減少，出題數已調整為 ${materials.length} 題。`;
      }
      return '';
    }
    function acceptSettings() {
      previousMaterialCount = materials.length;
      countEdited = false;
      dirty = false;
    }
    const seedInput=host.querySelector('#dictation-seed');
    function seedValue() {
      const seed = Number(seedInput.value);
      if (seedInput.value === '' || !Number.isInteger(seed) || seed < 0 || seed > 4294967295)
        throw Error('排序碼請輸入 0 至 4294967295 的整數。');
      return seed;
    }
    function ordered(seed) {
      let state = seed >>> 0;
      const result = materials.map((_, index) => index);
      for (let i = result.length - 1; i > 0; i--) {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
        const j = Math.floor(state / 4294967296 * (i + 1));
        [result[i], result[j]] = [result[j], result[i]];
      }
      return result;
    }
    function applyOrder() {
      items = order.slice(0, selectedCount()).map(index => materials[index]);
    }
    function getRecipe(){
      if (dirty || !items.length) throw Error('內容或設定已變更，請重新產生預覽後再使用。');
      return {version:1, materials:materials.map(x=>({...x})), order:[...order], seed:seedValue(), shuffled, count:selectedCount()};
    }
    function loadRecipe(recipe){
      if(!recipe || recipe.version!==1 || !Array.isArray(recipe.materials) || !Array.isArray(recipe.order)) throw Error('練習資料格式錯誤。');
      if (recipe.materials.some(x => !x || typeof x.word !== 'string' || typeof x.hint !== 'string' || /[|\r\n]/.test(x.word) || /[|\r\n]/.test(x.hint))) throw Error('練習資料格式錯誤。');
      const old=input.value; input.value=recipe.materials.map(x=>`${x.word}${x.hint?' | '+x.hint:''}`).join('\n');
      let parsed; try { parsed=parse(); } catch(e) { input.value=old; throw e; }
      if(recipe.order.length!==parsed.length || new Set(recipe.order).size!==parsed.length || recipe.order.some(i=>!Number.isInteger(i)||i<0||i>=parsed.length) || !Number.isInteger(recipe.seed)||recipe.seed<0||recipe.seed>4294967295 || typeof recipe.shuffled!=='boolean' || !Number.isInteger(recipe.count) || recipe.count<1 || recipe.count>parsed.length) { input.value=old; throw Error('練習順序格式錯誤。'); }
      const projectedCount = cards ? Math.min(recipe.count, 30) : recipe.count;
      materials=parsed; order=[...recipe.order]; shuffled=recipe.shuffled; questionCount.value=projectedCount===parsed.length?'':projectedCount; seedInput.value=recipe.seed; host.querySelector('#dictation-random').checked=shuffled; applyOrder(); acceptSettings(); results.hidden=false; updateCount(); render();
      if (cards) status.textContent = `已載入 ${materials.length} 項教材，依原順序選取 ${projectedCount} 張${recipe.count > 30 ? `（原出題數 ${recipe.count}，單字卡最多 30 張）` : ''}。可修改張數或調整文字，再重新產生預覽；原保留教材不會自動變更。`;
    }
    function updateCount(){host.querySelector('#dictation-count').textContent=`${input.value.split(/\r\n|\r|\n/).filter(x=>x.trim()).length} 項`;}

    const escape = value => value.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    function parse() {
      const lines = input.value.split(/\r\n|\r|\n/);
      const rows = [];
      for(let i=0;i<lines.length;i++) {
        const line = lines[i].trim();
        if (!line) continue;
        const parts = line.split('|');
        if(parts.length>2) throw Error(`第 ${i+1} 行的分隔符號太多了。請參考 cat | 貓，每行只留一個 |。`);
        const word = parts[0].trim();
        const hint = (parts[1] || '').trim();
        if(!word) throw Error(`第 ${i+1} 行缺少英文單字或詞組。`);
        if(cards && !/\p{Script=Latin}/u.test(word))
          throw Error('第 ' + (i + 1) + ' 行請輸入英文單字或片語，例如 ice cream。');
        if(word.length>MAX_WORD || hint.length>MAX_HINT) throw Error(`第 ${i+1} 行太長：英文最多 ${MAX_WORD} 字，提示最多 ${MAX_HINT} 字。`);
        rows.push({word,hint});
      }
      if(!rows.length) throw Error('還沒有單字喔！可按「一鍵使用範例」，或每行輸入一個英文單字。');
      if(rows.length>MAX_WORDS) throw Error(`最多 ${MAX_WORDS} 項，目前有 ${rows.length} 項。`);
      return rows;
    }
    function cardPage(slice, pageIndex, totalPages) {
      return `<div class="dictation-page-frame"><article class="dictation-page cards-page" data-sheet="cards" aria-label="單字卡 第 ${pageIndex+1} 頁">
      <header class="cards-head">英文單字卡 · 字樹花園 · 字樹學習園地 · wordtreegarden.com <span>沿線剪下 · ${pageIndex+1} / ${totalPages}</span></header>
      <div class="cards-grid">${slice.map(item => `<div class="word-card"><strong>${escape(item.word)}</strong>${item.hint ? '<span>' + escape(item.hint) + '</span>' : ''}</div>`).join('')}</div>
      <div class="print-brand-footer"><img src="/assets/qr-print-${QR_CODE}.svg" alt=""><span>字樹花園 wordtreegarden.com · 免費國小國語、英文與閱讀練習單</span></div></article></div>`;
    }
    function page(role, slice, pageIndex, totalPages, offset = pageIndex * (spelling ? SPELLING_PAGE_SIZE : PAGE_SIZE), columns = false) {
      const child=role==='child';
      const pageSize = spelling ? SPELLING_PAGE_SIZE : PAGE_SIZE;
      return `<div class="dictation-page-frame">
      <article class="dictation-page ${!spelling && columns ? 'dictation-two-column' : ''} ${!spelling && !child ? 'dictation-parent' : ''} ${!spelling && !child && slice.some(item => item.word.length > 25 || item.hint.length > 30) ? 'dictation-parent-long' : ''}" data-sheet="${role}" aria-label="${child?'孩子卷':'家長朗讀表'} 第 ${pageIndex+1} 頁">
      <div class="print-brand">字樹花園 · 字樹學習園地 · wordtreegarden.com</div>
      <header class="dictation-page-head">
      <div>
      <small>${spelling?'ENGLISH SPELLING':'ENGLISH DICTATION'}</small>
      <h2>${spelling?'英文拼字練習':(child?'英文單字聽寫卷':'家長朗讀表')}</h2>
      </div>
      <div class="dictation-page-meta">姓名：________________<br>日期：________________</div>
      </header>
      <p class="dictation-page-intro">${spelling?'看範例抄寫一次，再遮住範例，憑記憶寫一次。':(child?'請聽家長朗讀，在橫線上寫下英文。':'依題號朗讀英文；提示僅供家長參考。')}</p>
      <ol class="dictation-rows ${spelling?'spelling-rows':''}" start="${offset+1}">${slice.map((item,i)=>`<li value="${offset+i+1}">
      <span class="dictation-number">${offset+i+1}.</span>${spelling?`<div class="spelling-exercise"><span class="spelling-model">${escape(item.word)}</span><span class="spelling-line">抄寫</span><span class="spelling-line">遮住後默寫</span></div>`:child?'<span class="dictation-line"></span>':`<span class="dictation-answer">${escape(item.word)}</span>
      <span class="dictation-hint">${escape(item.hint)}</span>`}</li>`).join('')}</ol>
      <footer class="dictation-page-foot">${spelling?'拼字練習':(child?'孩子卷':'家長朗讀表')} · 第 ${pageIndex+1} 頁，共 ${totalPages} 頁</footer>
      <div class="print-brand-footer"><img src="/assets/qr-print-${QR_CODE}.svg" alt=""><span>字樹花園 wordtreegarden.com · 免費國小國語、英文與閱讀練習單</span></div>
      </article>
      </div>`;
    }
    function sizePreview() {
      const pageWidth = 210 * 96 / 25.4;
      const scale = Math.min(1, preview.clientWidth / pageWidth);
      preview.style.setProperty('--dictation-scale', String(scale));
    }
    new ResizeObserver(sizePreview).observe(preview);
    function render() {
      const role = (spelling || cards) ? 'child' : host.querySelector('input[name="dictation-role"]:checked').value;
      const roles = role === 'both' ? ['child', 'parent'] : [role];
      preview.innerHTML = roles.flatMap(roleName => {
        // Keep a full-length phrase on a single line; paginate each role independently.
        const compactChild = items.length > PAGE_SIZE &&
          items.every(item => item.word.length <= 16 && !/\s/.test(item.word));
        const pageSize = cards ? 6 : spelling ? SPELLING_PAGE_SIZE : roleName === 'child' ? (compactChild ? 10 : PAGE_SIZE) : (items.some(item => item.word.length > 25 || item.hint.length > 30) ? 8 : 16);
        const pages = Math.ceil(items.length / pageSize);
        return Array.from({ length: pages }, (_, index) => {
          const offset = index * pageSize, slice = items.slice(offset, offset + pageSize);
          return cards ? cardPage(slice, index, pages) : page(roleName, slice, index, pages, offset, !spelling && roleName === 'child' && compactChild);
        });
      }).join('');
      sizePreview();
    }
    host.querySelector('#dictation-generate').addEventListener('click', () => {
      try {
        materials = parse();
        const adjustment = adjustInheritedCount();
        shuffled=host.querySelector('#dictation-random').checked; seedValue(); order=shuffled?ordered(seedValue()):materials.map((_,i)=>i); applyOrder(); acceptSettings();
        results.hidden = false;
        render();
        window.wtgTrack?.('tool_generate', {tool: TRACK_TOOL});
        status.textContent = `${adjustment}已產生 ${items.length} ${cards ? '張單字卡' : '題'}，請先核對預覽。`;
      } catch (error) {
        items = []; dirty=true;
        results.hidden = true;
        preview.replaceChildren();
        status.textContent = error.message;
      }
    });
    input.addEventListener('input', () => {
      updateCount(); dirty=true;
      if (items.length) {
        items = []; dirty=true;
        results.hidden = true;
        preview.replaceChildren();
        status.textContent = '內容已變更，請重新產生預覽。';
      }
    });
    host.querySelectorAll('input[name="dictation-role"]').forEach(radio => {
      radio.addEventListener('change', render);
    });
    host.querySelector('#dictation-shuffle').addEventListener('click', () => {
      try { materials=parse(); const adjustment=adjustInheritedCount(); const next=(seedValue()+1)>>>0; seedInput.value=next; shuffled=true; host.querySelector('#dictation-random').checked=true; order=ordered(next); applyOrder(); acceptSettings(); results.hidden=false; render(); status.textContent=`${adjustment}已${cards ? '重新排序' : '重新抽題'}。`; } catch(e){ dirty=true; items=[]; results.hidden=true; preview.replaceChildren(); status.textContent=e.message; }
    });
    questionCount.addEventListener('input',()=>{countEdited=true; dirty=true; if(items.length){items=[];results.hidden=true;preview.replaceChildren();status.textContent=(cards ? '卡片張數' : '出題數') + '已變更，請重新產生預覽。';}});
    host.querySelector('#dictation-random').addEventListener('change',()=>{dirty=true; if(items.length){items=[];results.hidden=true;preview.replaceChildren();status.textContent='排序設定已變更，請重新產生預覽。';}});
    seedInput.addEventListener('input',()=>{ dirty=true; if(items.length){items=[];results.hidden=true;preview.replaceChildren();status.textContent='設定已變更，請重新產生預覽。';} });
    if(spelling || cards){host.querySelector('.dictation-toolbar fieldset').hidden=true; host.querySelector('label[for="dictation-input"]').textContent=cards?'輸入單字卡內容':'輸入拼字練習單字';}
    if(cards){host.querySelector('#dictation-help').textContent='每行一個英文單字或詞組，可用 | 加上中文提示。最多選 30 張；英文最多 100 字、提示最多 60 字。'; questionCount.max='30'; host.querySelector('.dictation-toolbar p').textContent='單面列印，沿線剪下；英文與提示在同一面。選 A4、實際大小，關閉頁首與頁尾。';}
    host.querySelector('#dictation-print').addEventListener('click', () => { window.wtgTrack?.('print_request', {tool: TRACK_TOOL, method: 'print_dialog'}); window.print(); });
    return {getRecipe,loadRecipe};
  }
  window.EduDictation={mount};
})();

