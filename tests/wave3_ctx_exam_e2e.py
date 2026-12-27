import functools, http.server, sys, threading, tempfile, json
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from pypdf import PdfReader
from ux300_cur_picker import fixture_catalog

root=Path(sys.argv[1]).resolve()
release_db=threading.Event()
class Handler(http.server.SimpleHTTPRequestHandler):
 def do_GET(self):
  if self.path.startswith('/zh-worksheet/db_core.js') and self.headers.get('X-Delay-Db') == 'yes': release_db.wait(20)
  return super().do_GET()
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
try:
 with tempfile.TemporaryDirectory() as tmp, sync_playwright() as p:
  browser=p.chromium.launch(channel='chrome' if sys.argv[2]=='chrome' else None,headless=True)
  ctx=browser.new_context(service_workers='block',viewport={'width':1280,'height':900})
  catalog_data={'version':'test-115','attribution':'test','editions':[{'publisher':name,'grade':2,'lessons':[{'number':1,'writing':word,'recognition':'水','title':'test','extensions':[word+'\u6c34'],'reference':'1234567890123'}]} for name,word in [('康軒','木'),('南一','花'),('翰林','山')]]}
  catalog=(root/'lesson-catalog.js').read_text(encoding='utf8').replace('const INCLUDED = null;', 'const INCLUDED = '+json.dumps(catalog_data)+';')
  catalog=catalog.replace("      if (!isVerifiedLesson(lesson))", "      lesson.extensions = [writing + recognition];\n      if (!isVerifiedLesson(lesson))")
  ctx.route('**/lesson-catalog.js',lambda r:r.fulfill(content_type='text/javascript',body=catalog))
  page=ctx.new_page();page.goto(base+'/tools/chinese-exam/')
  page.locator('#words').fill('\u5c71')
  page.locator('#convert-words').click()
  expect(page.locator('#undo-convert-words')).to_be_visible()
  converted=page.locator('#words').input_value()
  page.locator('[data-exam-mode=context]').click()
  picker=page.locator('#exam-picker')
  picker_summary=page.locator('.exam-picker-disclosure > summary')
  for publisher,word in [('康軒','木'),('南一','花'),('翰林','山')]:
   if not picker.is_visible(): picker_summary.click()
   picker.locator('[data-field=publisher]').select_option(publisher)
   picker.locator('[data-list] input[value="1"]').check()
   picker.locator('[data-apply]').click()
   expect(page.locator('#ctx-targets-input')).to_have_value(word)
   for kind, expected in [('recognition','\u6c34'),('both',word+'\u3001\u6c34'),('writing',word)]:
    picker_summary.click()
    picker.locator('[data-kind]').select_option(kind); picker.locator('[data-apply]').click()
    expect(page.locator('#ctx-targets-input')).to_have_value(expected)
   picker_summary.click()
   picker.locator('[data-extensions]').evaluate('(e) => e.open = true')
   picker.locator('[data-extension-list] input').first.check()
   picker.locator('[data-apply]').click(); expect(page.locator('#ctx-targets-input')).to_have_value(word+'\u6c34')
   picker_summary.click()
   picker.locator('[data-kind]').select_option('writing'); picker.locator('[data-apply]').click()
   page.locator('#ctx-article').fill(word)
   expect(page.locator('#ctx-coverage')).to_contain_text('1 / 1')
   page.locator('#ctx-article').fill('水')
   expect(page.locator('#ctx-coverage')).to_contain_text('尚未出現於文章中')
  picker_summary.click()
  semester=picker.locator('[data-field=semester]')
  original_semester=semester.input_value()
  alternatives=[v for v in semester.locator('option').evaluate_all('(options) => options.map(o => o.value)') if v != original_semester]
  assert alternatives
  semester.select_option(alternatives[0]); semester.select_option(original_semester)
  page.locator('[data-exam-mode=words]').click()
  expect(page.locator('#words')).to_have_value(converted); expect(page.locator('#undo-convert-words')).to_be_visible()
  page.locator('#undo-convert-words').click(); expect(page.locator('#words')).to_have_value('\u5c71')
  page.locator('#words').fill('\u5c71 \u3115\u3122')
  page.locator('[data-exam-mode=context]').click()
  page.locator('#ctx-targets-input').fill('\u9577\u3001\u9577\u5927')
  page.locator('#ctx-title').fill('test')
  page.locator('#ctx-article').fill('\u9577\u5927')
  groups=page.locator('#ctx-occurrences fieldset')
  assert groups.count()==2
  long=groups.filter(has_text='\u300c\u9577\u5927\u300d'); short=groups.filter(has_text='\u300c\u9577\u300d')
  expect(long.locator('input[type=checkbox]')).to_be_checked(); expect(short.locator('input[type=checkbox]')).not_to_be_checked()
  page.locator('#ctx-occurrence-summary').click()
  short.locator('input[type=checkbox]').check(); expect(long.locator('input[type=checkbox]')).not_to_be_checked()
  short.locator('input:not([type=checkbox])').fill('\u3114\u3124\u02ca')
  page.locator('#ctx-article').fill('\u9577\u5927\u3002')
  expect(short.locator('input[type=checkbox]')).to_be_checked(); expect(short.locator('input:not([type=checkbox])')).to_have_value('\u3114\u3124\u02ca')
  page.locator('#ctx-generate').click(); expect(page.locator('#ctx-confirm-partial')).to_be_hidden(); expect(page.locator('#print')).to_be_enabled()
  page.locator('#ctx-targets-input').fill('長')
  page.locator('#ctx-title').fill('測試文章')
  page.locator('#ctx-article').fill('長大，很長。<script>window.__xss=1</script>')
  assert page.evaluate('typeof window.__xss') == 'undefined'
  assert page.locator('#ctx-occurrences fieldset').count()==2
  inputs=page.locator('#ctx-occurrences input:not([type=checkbox])')
  page.locator('#ctx-occurrence-summary').click()
  inputs.nth(0).fill('');inputs.nth(1).fill('')
  page.locator('#ctx-generate').click();expect(page.locator('#ctx-status')).to_contain_text('請確認讀音')
  inputs.nth(0).fill('ㄓㄤˇ');inputs.nth(1).fill('ㄔㄤˊ')
  for mode in ['writing','zhuyin','mixed']:
   page.locator('#ctx-mode').select_option(mode);page.locator('#ctx-generate').click();expect(page.locator('#print')).to_be_enabled()
   for role in ['child','answers']:
    page.locator('#'+role).click(); path=Path(tmp)/f'{mode}-{role}.pdf';page.pdf(path=str(path),format='A4',print_background=True,prefer_css_page_size=True)
    pdf=PdfReader(path);assert len(pdf.pages)==1;assert abs(float(pdf.pages[0].mediabox.width)-595.28)<2
    import unicodedata
    text=unicodedata.normalize('NFKC',pdf.pages[0].extract_text()).replace('⻑','長')
    assert '字樹花園' in text and '姓名' in text and '日期' in text, repr(text)
    if mode=='writing':
     import unicodedata
     text=unicodedata.normalize('NFKC',text).replace('⻑','長')
     assert ('長' in text) == (role=='answers')
   page.locator('#ctx-body-zhuyin').uncheck();expect(page.locator('#print')).to_be_disabled();page.locator('#ctx-body-zhuyin').check()
  river=page.evaluate("async () => (await import('/context-exam-samples.js')).contextExamSamples.find(s => s.id === 'river')")
  page.locator('#ctx-title').fill(river['title'])
  page.locator('#ctx-article').fill('\n'.join(river['paragraphs']))
  page.locator('#ctx-targets-input').fill('風景')
  page.locator('#ctx-occurrence-summary').click()
  inputs.nth(0).fill('ㄈㄥ'); inputs.nth(1).fill('ㄐㄧㄥˇ')
  page.locator('#ctx-generate').click(); expect(page.locator('#print')).to_be_enabled()
  for mode in ['writing','zhuyin','mixed']:
   page.locator('#ctx-mode').select_option(mode); page.locator('#ctx-generate').click()
   for role in ['child','answers']:
    page.locator('#'+role).click(); path=Path(tmp)/'long.pdf'
    page.pdf(path=str(path),format='A4',prefer_css_page_size=True)
    assert len(PdfReader(path).pages)>=2
  # Mixed: every press gives another arrangement, one character is asked in one way, and the answers match the child's paper.
  cells=lambda: page.evaluate("()=>[...document.querySelectorAll('#pages .ctx-cell')].map(c=>[c.querySelector('.ctx-char').textContent,c.querySelector('.ctx-reading').textContent.trim()])")
  previous=None
  for _ in range(5):
   page.locator('#ctx-generate').click();page.locator('#child').click();child=cells();page.locator('#answers').click();answers=cells();asks={}
   for (char,reading),(full,sound) in zip(child,answers,strict=True):
    assert full and sound and (char,reading) in ((full,''),('',sound)),(char,reading,full,sound)
    asks.setdefault(full,set()).add(bool(char))
   assert all(len(kinds)==1 for kinds in asks.values()) and len({k for kinds in asks.values() for k in kinds})==2,asks
   assert child!=previous;previous=child
  page.locator('#ctx-article').fill('木');expect(page.locator('#print')).to_be_disabled();expect(page.locator('#ctx-coverage')).to_contain_text('尚未出現於文章中')
  page.set_viewport_size({'width':375,'height':800})
  assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
  page.locator('#ctx-generate').scroll_into_view_if_needed()
  assert page.locator('#ctx-generate').evaluate("e => { const r=e.getBoundingClientRect(), n=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2); return e===n || e.contains(n); }")
  characters = '冬冷夜季待春期梨火煙相臺貨雛雪飯木林'
  page.locator('#ctx-targets-input').fill('、'.join(characters))
  page.locator('#ctx-title').fill('行動考卷')
  page.locator('#ctx-article').fill(characters)
  list_box = page.locator('#ctx-occurrences')
  if not page.locator('#ctx-occurrence-editor').evaluate('e => e.open'): page.locator('#ctx-occurrence-summary').click()
  expect(list_box.locator('fieldset')).to_have_count(18)
  assert list_box.evaluate('(list) => list.scrollHeight > list.clientHeight && list.clientHeight <= 256')
  for row in list_box.locator('input[data-index]').all():
   if not row.input_value(): row.fill('ㄇㄨˋ')
  page.locator('#ctx-generate').click(); expect(page.locator('#print')).to_be_enabled()
  expect(list_box).to_be_hidden()
  page.locator('#ctx-occurrence-editor summary').click()
  expect(list_box.locator('input[type=checkbox]:checked')).to_have_count(18)
  page.locator('#ctx-occurrence-editor summary').click()
  for selector in ('#ctx-generate','#print'):
   element=page.locator(selector); element.scroll_into_view_if_needed()
   assert element.evaluate("e => {const r=e.getBoundingClientRect(), t=document.querySelector('.mobile-tabbar').getBoundingClientRect(); return r.bottom <= t.top || r.top >= t.bottom || r.right <= t.left || r.left >= t.right;}")
  dense_targets = '天地玄黃宇宙洪荒日月盈昃辰宿列張寒來'
  page.locator('#ctx-title').fill('十八個目標生字')
  page.locator('#ctx-article').fill(dense_targets)
  page.locator('#ctx-targets-input').fill('、'.join(dense_targets))
  dense = page.locator('#ctx-occurrences')
  expect(dense.locator('fieldset')).to_have_count(18)
  expect(page.locator('#ctx-occurrence-editor')).to_have_js_property('open', False)
  page.locator('#ctx-occurrence-summary').click()
  assert dense.evaluate('(e) => e.clientHeight < e.scrollHeight && e.clientHeight <= 240')
  dense.focus()
  dense.press('End')
  page.wait_for_function("() => document.querySelector('#ctx-occurrences').scrollTop > 0")
  last = dense.locator('fieldset').last
  box = last.get_by_role('checkbox')
  box.press('Space')
  expect(box).not_to_be_checked()
  expect(box).to_be_focused()
  box.press('Space')
  expect(box).to_be_checked()
  for field in dense.locator('[data-index]').all():
   field.fill('ㄕㄢ')
  page.locator('#ctx-generate').click()
  expect(page.locator('#print')).to_be_enabled()
  expect(page.locator('#ctx-occurrence-editor')).to_have_js_property('open', False)
  page.locator('#ctx-occurrence-summary').press('Enter')
  expect(page.locator('#ctx-occurrence-editor')).to_have_js_property('open', True)
  expect(dense.locator('[data-index]')).to_have_count(18)
  assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
  page.locator('[data-exam-mode=words]').click();expect(page.locator('#words')).to_have_value('山 ㄕㄢ');page.locator('#generate').click();expect(page.locator('#print')).to_be_enabled()
  page.set_viewport_size({'width':375,'height':800});assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
  slow=browser.new_context(service_workers='block',extra_http_headers={'X-Delay-Db':'yes'})
  late=slow.new_page(); late.goto(base+'/tools/chinese-exam/',wait_until='domcontentloaded')
  late.locator('[data-exam-mode=context]').click()
  late.locator('#ctx-targets-input').fill('\u9577'); late.locator('#ctx-article').fill('\u9577')
  late.locator('#ctx-occurrence-summary').click()
  reading=late.locator('#ctx-occurrences input:not([type=checkbox])'); reading.fill('\u3114\u3124\u02ca'); reading.focus()
  release_db.set(); late.wait_for_function('() => window.MOE_DATA !== undefined')
  late.wait_for_timeout(300)
  expect(reading).to_have_value('\u3114\u3124\u02ca'); assert reading.evaluate('(e) => document.activeElement === e')
  slow.close()
  browser.close()
 print('wave3 context exam browser checks passed')
finally:
 server.shutdown();server.server_close()

