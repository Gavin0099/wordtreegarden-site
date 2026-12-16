import sys, threading, functools, http.server, tempfile, unicodedata
from pathlib import Path
from playwright.sync_api import sync_playwright
from pypdf import PdfReader
root=Path(sys.argv[1]).resolve()
class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
try:
 with tempfile.TemporaryDirectory() as tmp, sync_playwright() as p:
  browser=p.chromium.launch(channel='chrome' if sys.argv[2]=='chrome' else None,headless=True)
  page=browser.new_page()
  page.goto(f'http://127.0.0.1:{server.server_port}/')
  page.set_content('<!doctype html><html><head><meta charset=utf-8></head><body></body></html>')
  page.add_style_tag(url='/context-exam.css')
  for sample in [0,2]:
   for mode in ['writing','zhuyin','mixed']:
    for role in ['student','answers']:
     result=page.evaluate("""async ({sample,mode,role}) => {
       const {contextExamSamples}=await import('/context-exam-samples.js');
       const {buildContextExamSnapshot}=await import('/context-exam-contract.js');
       const {renderContextExamSheet}=await import('/context-exam-layout.js');
       const s=buildContextExamSnapshot(contextExamSamples[sample],mode,1);
       document.body.replaceChildren(renderContextExamSheet(s,{role}));
       const cells=[...document.querySelectorAll('.ctx-cell')];
       const rect=e=>{const r=e.getBoundingClientRect(); return {top:r.top,bottom:r.bottom,height:r.height,center:(r.top+r.bottom)/2};};
       const tones=[...document.querySelectorAll('.ctx-tone')].map(t=>({tone:rect(t),symbols:[...t.closest('.ctx-syllable').querySelectorAll('.ctx-sym')].map(rect),neutral:t.classList.contains('ctx-neutral')}));
       return {style:getComputedStyle(document.querySelector('.ctx-body')).writingMode, cells:cells.map(c=>[c.querySelector('.ctx-char').textContent,c.querySelector('.ctx-reading').textContent]), answers:s.answers, tones, pages:document.querySelectorAll('.ctx-page').length, firsts:[...document.querySelectorAll('.ctx-column')].filter(c=>c.firstElementChild).map(c=>c.firstElementChild.textContent), pageFirsts:[...document.querySelectorAll('.ctx-page')].map(p=>p.querySelector('.ctx-column').firstElementChild?.textContent ?? ''), visible:document.body.innerText, overflow:[...document.querySelectorAll('.ctx-body,.ctx-column,.ctx-char,.ctx-reading')].some(e=>e.scrollHeight>e.clientHeight+1 || e.scrollWidth>e.clientWidth+1)};
     }""",dict(sample=sample,mode=mode,role=role))
     assert result['style']=='vertical-rl' and not result['overflow'],result
     assert len(result['cells']) == len(result['answers'])
     for pos in result['tones']:
      tone=pos['tone']; symbols=pos['symbols']
      if pos['neutral']: assert tone['bottom'] <= symbols[0]['top'] + 1
      else: assert abs(tone['center']-symbols[-1]['center']) < symbols[-1]['height']
     assert all(first[0] not in '\u3002\uff0c\u3001\uff1f\uff01\uff1b\uff1a\u300d\u300f\uff09\u300b\u3009' for first in result['firsts'] if first)
     assert all(first[0] not in '\u3002\uff0c\u3001\uff1f\uff01\uff1b\uff1a\u300d\u300f\uff09\u300b\u3009' for first in result['pageFirsts'] if first)
     if sample == 2: assert result['pages'] > 1 and not result['pageFirsts'][1].startswith('\u3002')
     for cell,a in zip(result['cells'],result['answers']):
      assert cell[0]==(a['answerChar'] if role=='answers' or a['showChar'] else '')
      assert bool(cell[1])==(role=='answers' or a['showZhuyin'])
     page.evaluate('() => document.fonts ? document.fonts.ready : Promise.resolve()')
     pdf=Path(tmp)/'proof.pdf'; page.pdf(path=str(pdf),format='A4',print_background=True,prefer_css_page_size=True)
     reader=PdfReader(pdf); assert len(reader.pages)==result['pages']
     assert all(abs(float(x.mediabox.width)-595.28)<2 and abs(float(x.mediabox.height)-841.89)<2 for x in reader.pages)
     text=''.join(x.extract_text() for x in reader.pages)
     assert text.strip()
     norm=lambda s: unicodedata.normalize('NFKC', s).replace('\u2ed1', '長')
     text=norm(text)
     visible=norm(result['visible'])
     for cell,a in zip(result['cells'],result['answers']):
      char=norm(a['answerChar'])
      assert text.count(char)==visible.count(char), (role,char)
      if role=='answers': assert char in text
  extreme=page.evaluate('''async () => {
    const {renderContextExamSheet}=await import('/context-exam-layout.js');
    const text=('\u5929\u5730\u7384\u9ec3\u5b87\u5b99\u6d2a\u8352\uff0c\u3002\u300c\u65e5\u6708\u76c8\u6603\u300d\uff0c\u8fb0\u5bbf\u5217\u5f35\uff01'.repeat(45));
    const tokens=Array.from(text, text=>({type:'plain',text}));
    tokens[0].bodyReading='\u310a\u3127\u3122';
    tokens.splice(100,0,{type:'blank',showChar:false,showZhuyin:true,answerChar:'\u5b57',answerZhuyin:'\u3117\u02cb'});
    const snapshot={title:'\u9577\u6587',paragraphs:[tokens]};
    document.body.replaceChildren(renderContextExamSheet(snapshot));
    const defaultReadings=document.querySelectorAll('.ctx-text .ctx-phonetic').length;
    document.body.replaceChildren(renderContextExamSheet(snapshot,{showBodyZhuyin:true}));
    const pages=[...document.querySelectorAll('.ctx-page')];
    const firsts=[...document.querySelectorAll('.ctx-column')].filter(e=>e.firstElementChild).map(e=>e.firstElementChild.textContent[0]);
    const lasts=[...document.querySelectorAll('.ctx-column')].filter(e=>e.lastElementChild).map(e=>e.lastElementChild.textContent[0]);
    const overflow=[...document.querySelectorAll('.ctx-body,.ctx-column,.ctx-char,.ctx-reading,.ctx-text')].filter(e=>e.scrollHeight>e.clientHeight+1 || e.scrollWidth>e.clientWidth+1).map(e=>[e.className,e.scrollHeight,e.clientHeight,e.scrollWidth,e.clientWidth]);
    const cells=[...document.querySelectorAll('.ctx-cell')].every(e=>{const a=e.getBoundingClientRect(), b=e.closest('.ctx-page').getBoundingClientRect(); return a.top>=b.top && a.bottom<=b.bottom && a.left>=b.left && a.right<=b.right;});
    const box=document.querySelector('.ctx-body-reading').getBoundingClientRect();
    const symbols=[...document.querySelectorAll('.ctx-body-reading .ctx-sym')].map(e=>{const r=e.getBoundingClientRect(); return {top:r.top,bottom:r.bottom,left:r.left,right:r.right};});
    return {box:{top:box.top,bottom:box.bottom,left:box.left,right:box.right},symbols,pages:pages.length,firsts,lasts,overflow,cells,defaultReadings,bodyReadings:document.querySelectorAll('.ctx-text .ctx-phonetic').length,plain:document.querySelectorAll('.ctx-text').length};
  }''')
  box=extreme['box']; symbols=extreme['symbols']
  assert len(symbols)==3 and symbols[0]['top'] < symbols[1]['top'] < symbols[2]['top']
  assert all(r['top'] >= box['top'] and r['bottom'] <= box['bottom'] and r['left'] >= box['left'] and r['right'] <= box['right'] for r in symbols), (box,symbols)
  assert extreme['pages'] > 2 and not extreme['overflow'] and extreme['cells'], extreme
  assert extreme['defaultReadings']==0 and extreme['bodyReadings']==1 and extreme['plain']>1
  assert all(c not in '\u3002\uff0c\u3001\uff1f\uff01\uff1b\uff1a\u300d\u300f\uff09\u300b\u3009' for c in extreme['firsts'])
  assert all(c not in '\u300c\u300e\uff08\u300a\u3008' for c in extreme['lasts'])
  page.evaluate('() => document.fonts ? document.fonts.ready : Promise.resolve()')
  pdf=Path(tmp)/'extreme.pdf'; page.pdf(path=str(pdf),format='A4',print_background=True,prefer_css_page_size=True)
  assert len(PdfReader(pdf).pages)==extreme['pages']
  boundaries=page.evaluate("""async () => {
    const {renderContextExamSheet}=await import('/context-exam-layout.js');
    return ['\u5929'.repeat(479)+'\u2026\u2026\u5c71','\u5929'.repeat(239)+'\u3010\u5c71\u3011','\u5929'.repeat(19)+'\u3002'.repeat(20), '\u5929'.repeat(239)+'\u2014\u2014\u5c71'].map(text=>{
      document.body.replaceChildren(renderContextExamSheet({title:'test',paragraphs:[Array.from(text,text=>({type:'plain',text}))]}));
      const columns=[...document.querySelectorAll('.ctx-column')].map(c=>c.textContent).filter(Boolean);
      const pages=[...document.querySelectorAll('.ctx-page')].map(p=>p.querySelector('.ctx-body').textContent);
      return {columns,pages,text:columns.join('')};
    });
  }""")
  for result, expected in zip(boundaries, ['\u5929'*479+'\u2026\u2026\u5c71','\u5929'*239+'\u3010\u5c71\u3011','\u5929'*19+'\u3002'*20,'\u5929'*239+'\u2014\u2014\u5c71']):
   assert result['text']==expected
  for result, mark in [(boundaries[0],'\u2026'),(boundaries[3],'\u2014')]:
   assert all(not (a.endswith(mark) and b.startswith(mark)) for a,b in zip(result['columns'],result['columns'][1:]))
   assert all(not (a.endswith(mark) and b.startswith(mark)) for a,b in zip(result['pages'],result['pages'][1:]))
  assert all(not c.endswith('\u3010') for c in boundaries[1]['columns'])
  assert all(not p.endswith('\u3010') for p in boundaries[1]['pages'])
  positions=page.evaluate('''async () => {
    const {renderContextExamSheet}=await import('/context-exam-layout.js');
    const readings=['\u3117\u02c7','\u3127\u3124\u02ca','\u310f\u3128\u3122\u02ca','\u02d9\u3107','\u3107\u02cb'];
    const tokens=readings.map((r,i)=>({type:'blank',showChar:false,showZhuyin:true,answerChar:'\u5b57',answerZhuyin:r,questionNumber:i+1}));
    document.body.replaceChildren(renderContextExamSheet({title:'\u6e2c\u8a66',paragraphs:[tokens]}));
    const rect=e=>{const r=e.getBoundingClientRect(); return {top:r.top,bottom:r.bottom,height:r.height,center:(r.top+r.bottom)/2};};
    return [...document.querySelectorAll('.ctx-phonetic')].map(p=>({symbols:[...p.querySelectorAll('.ctx-sym')].map(rect),tone:rect(p.querySelector('.ctx-tone')),neutral:!!p.querySelector('.ctx-neutral')}));
  }''')
  assert [len(p['symbols']) for p in positions] == [1, 2, 3, 1, 1]
  for pos in positions:
   tone=pos['tone']; symbols=pos['symbols']
   if pos['neutral']: assert tone['bottom'] <= symbols[0]['top'] + 1
   else: assert abs(tone['center']-symbols[-1]['center']) < symbols[-1]['height']
  assert positions[2]['tone']['top']-positions[0]['tone']['top'] > positions[0]['symbols'][0]['height']
  browser.close()
finally: server.shutdown()
print('Vertical layout and A4 PDF proof passed')
