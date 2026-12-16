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
