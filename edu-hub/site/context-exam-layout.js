const el = (tag, cls, text) => { const n=document.createElement(tag); if (cls) n.className=cls; if (text !== undefined) n.textContent=text; return n; };
function reading(value) {
  const box=el('span','ctx-phonetic');
  const neutral=value.startsWith('\u02d9');
  const tone=neutral ? '\u02d9' : /[\u02ca\u02c7\u02cb]$/.test(value) ? value.slice(-1) : '';
  const symbols=Array.from(value.replace(/[\u02d9\u02ca\u02c7\u02cb]/g,''));
  const syllable=el('span','ctx-syllable');
  symbols.forEach((symbol, index) => {
    const sym=el('span','ctx-sym',symbol);
    if (tone && ((neutral && index === 0) || (!neutral && index === symbols.length-1))) sym.append(el('span',neutral ? 'ctx-tone ctx-neutral' : 'ctx-tone',tone));
    syllable.append(sym);
  });
  box.append(syllable);
  return box;
}
const INSTRUCTIONS={writing:'看注音，在田字格裡寫出國字。', zhuyin:'看國字，在右邊空格寫出注音。', mixed:'有注音的寫國字，有國字的寫注音。'};
function header(title, role, mode, count, source) {
  const box=el('div','ctx-header'), info=el('div','ctx-info');
  box.append(el('div','ctx-exam-title',`國語考卷　${title}${role === 'answers' ? '（答案卷）' : ''}`), el('div','ctx-source',source || ''));
  for (const [label,width] of [['班級',''],['座號',''],['姓名','ctx-wide'],['日期','']]) {
    const field=el('span',`ctx-field ${width}`.trim()); field.append(el('b','',label),el('i','')); info.append(field);
  }
  info.append(el('span','ctx-score','得分'));
  box.append(info,el('div','ctx-instruction',`作答說明：${INSTRUCTIONS[mode] ?? INSTRUCTIONS.mixed}（共 ${count} 格）`));
  return box;
}
const BODY_W=188.6, BODY_H=226.6, CELL_W=16.6, CELL_H=11.5, MAX_SCALE=2;
// Largest text that keeps the whole article on one page.
function fitOnePage(split) {
  let best=null;
  for (let rows=6; rows<=30; rows++) {
    const cols=split(rows).length;
    const scale=Math.min(BODY_H/rows/CELL_H, BODY_W/cols/CELL_W);
    if (!best || scale>best.scale) best={rows,cols,scale};
  }
  const capped=best.scale>MAX_SCALE;
  if (capped) best.scale=MAX_SCALE;
  best.w=capped ? CELL_W*MAX_SCALE : BODY_W/best.cols;
  best.h=capped ? CELL_H*MAX_SCALE : BODY_H/best.rows;
  return best;
}
export function renderContextExamSheet(snapshot, options={}) {
  const role=options.role ?? 'student';
  if (!['student','answers'].includes(role)) throw Error('invalid role');
  const root=el('div','ctx-sheet');
  const items=[];
  snapshot.paragraphs.forEach((p,i) => { if (i) items.push({type:'plain',text:'　'}); let at=0; for (const token of p) { items.push(token.type === 'blank' ? token : {...token, bodyReading:token.bodyReading || options.readings?.[`${i}:${at}`]}); at++; } });
  const forbidden=/^[\u3002\uff0c\u3001\uff1f\uff01\uff1b\uff1a\u300d\u300f\uff09\u300b\u3009\u3015]$/u;
  const opening=/^[\u300c\u300e\uff08\u300a\u3010\u3008\u3014]$/u;
  const split=rows=>{ const columns=[];
  for (let start=0; start<items.length;) {
    const hardEnd=Math.min(start+rows,items.length);
    let end=hardEnd;
    while (end>start && end<items.length) {
      const before=items[end-1].text ?? '', after=items[end].text ?? '';
      if (!forbidden.test(after) && !opening.test(before) && !(before===after && (before==='\u2026' || before==='\u2014'))) break;
      end--;
    }
    if (end<=start) end=hardEnd;
    columns.push(items.slice(start,end)); start=end;
  }
  return columns; };
  let fit=fitOnePage(split);
  // Long pasted articles keep the normal size and continue on more pages.
  if (fit.scale<1 && !options.onePage) fit={rows:20,cols:11,scale:1,w:BODY_W/11,h:BODY_H/20};
  const columns=split(fit.rows);
  const pages=Math.max(1,Math.ceil(columns.length/fit.cols));
  for (let page=0;page<pages;page++) {
    const sheet=el('section','ctx-page');
    sheet.style.setProperty('--ctx-s',fit.scale.toFixed(4)); sheet.style.setProperty('--ctx-w',fit.w.toFixed(3)+'mm'); sheet.style.setProperty('--ctx-h',fit.h.toFixed(3)+'mm');
    sheet.append(header(options.title ?? snapshot.title, role, snapshot.mode, items.filter(item=>item.type === 'blank').length, options.source));
    const body=el('div','ctx-body');
    for (let col=0;col<fit.cols;col++) {
      const column=el('div','ctx-column');
      for (const token of (columns[page*fit.cols+col] ?? [])) {
        if (token.type !== 'blank') {
          const text=el('span','ctx-text',token.text);
          const bodyReadingValue = token.bodyReading || options.bodyReadings?.[token.text];
          if (options.showBodyZhuyin === true && typeof bodyReadingValue === 'string' && bodyReadingValue.trim()) {
            text.classList.add('ctx-text-with-reading');
            const bodyReading=reading(bodyReadingValue);
            bodyReading.classList.add('ctx-body-reading');
            text.append(bodyReading);
          }
          column.append(text); continue;
        }
        const cell=el('span','ctx-cell');
        const char=el('span','ctx-char'+(token.showChar ? '' : ' ctx-tian')+(role === 'answers' && !token.showChar ? ' ctx-answer' : ''), token.showChar || role === 'answers' ? token.answerChar : '');
        const phon=el('span','ctx-reading'+(role === 'answers' && !token.showZhuyin ? ' ctx-answer' : ''));
        if (token.showZhuyin || role === 'answers') phon.append(reading(token.answerZhuyin));
        cell.append(char,phon); column.append(cell);
      }
      body.append(column);
    }
    const footer=el('footer','ctx-footer',`字樹花園 · ${page+1} / ${pages}`); const qr=el('img','ctx-qr'); qr.src='/assets/qr-print-e.svg'; qr.alt=''; footer.append(qr); sheet.append(body,footer); root.append(sheet);
  }
  return root;
}
