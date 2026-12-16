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
export function renderContextExamSheet(snapshot, options={}) {
  const role=options.role ?? 'student';
  if (!['student','answers'].includes(role)) throw Error('invalid role');
  const root=el('div','ctx-sheet');
  const items=[];
  snapshot.paragraphs.forEach((p,i) => { if (i) items.push({type:'plain',text:'　'}); items.push(...p); });
  const forbidden=/^[\u3002\uff0c\u3001\uff1f\uff01\uff1b\uff1a\u300d\u300f\uff09\u300b\u3009\u3015]$/u;
  const opening=/^[\u300c\u300e\uff08\u300a\u3010\u3008\u3014]$/u;
  const columns=[];
  for (let start=0; start<items.length;) {
    const hardEnd=Math.min(start+20,items.length);
    let end=hardEnd;
    while (end>start && end<items.length) {
      const before=items[end-1].text ?? '', after=items[end].text ?? '';
      if (!forbidden.test(after) && !opening.test(before) && !(before===after && (before==='\u2026' || before==='\u2014'))) break;
      end--;
    }
    if (end<=start) end=hardEnd;
    columns.push(items.slice(start,end)); start=end;
  }
  const pages=Math.max(1,Math.ceil(columns.length/12));
  for (let page=0;page<pages;page++) {
    const sheet=el('section','ctx-page');
    sheet.append(el('div','ctx-header',`${options.title ?? snapshot.title}（${role === 'student' ? '學生卷' : '答案卷'}）　姓名：＿＿＿＿＿　日期：＿＿＿＿＿`));
    const body=el('div','ctx-body');
    for (let col=0;col<12;col++) {
      const column=el('div','ctx-column');
      for (const token of (columns[page*12+col] ?? [])) {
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
        const char=el('span','ctx-char'+(role === 'answers' && !token.showChar ? ' ctx-answer' : ''), token.showChar || role === 'answers' ? token.answerChar : '');
        const phon=el('span','ctx-reading'+(role === 'answers' && !token.showZhuyin ? ' ctx-answer' : ''));
        if (token.showZhuyin || role === 'answers') phon.append(reading(token.answerZhuyin));
        cell.append(char,phon); column.append(cell);
      }
      body.append(column);
    }
    const footer=el('footer','ctx-footer',`字樹花園 · ${page+1} / ${pages}`); const qr=el('img','ctx-qr'); qr.src='/assets/qr-wordtreegarden.svg'; qr.alt=''; footer.append(qr); sheet.append(body,footer); root.append(sheet);
  }
  return root;
}
