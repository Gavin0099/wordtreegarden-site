import functools, http.server, sys, threading
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from ux300_cur_wave3 import FAMILY

root = Path(sys.argv[1]).resolve()
server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(root)))
threading.Thread(target=server.serve_forever, daemon=True).start()
base = f'http://127.0.0.1:{server.server_port}'
try:
 with sync_playwright() as p:
  browser = p.chromium.launch(channel='chrome' if sys.argv[2] == 'chrome' else None, headless=True)
  mobile = browser.new_context(service_workers='block', viewport={'width':375,'height':812})
  mobile.add_init_script("""window.EduFamilySync={getState:()=>({authenticated:true,enabled:false,phase:'ready'})}; window.EduFamilyLearning={ready:new Promise(resolve=>window.resolveLearning=resolve),active:()=>false,selection:()=>null};""")
  mp=mobile.new_page(); mp.goto(base+'/tools/chinese-exam/'); mp.locator('[data-exam-mode=context]').click()
  mp.locator('#ctx-sample').select_option('0')
  expect(mp.locator('#ctx-targets-input')).to_have_value('陽光、長大'); expect(mp.locator('#ctx-coverage')).to_contain_text('2 / 2')
  title=mp.locator('#ctx-title').input_value(); article=mp.locator('#ctx-article').input_value()
  mp.locator('#ctx-generate').click(); expect(mp.locator('#ctx-status')).to_have_text('正在確認使用身分，確認後將自動產生考卷…'); expect(mp.locator('#ctx-article')).to_have_value(article)
  mp.evaluate('resolveLearning()'); expect(mp.locator('#print')).to_be_enabled(); expect(mp.locator('#answers')).to_be_enabled()
  expect(mp.locator('#ctx-title')).to_have_value(title); expect(mp.locator('#ctx-article')).to_have_value(article); expect(mp.locator('#ctx-targets-input')).to_have_value('陽光、長大')
  expect(mp.locator('#pages')).to_contain_text(title)
  mp.locator('#ctx-targets-input').fill('花、水'); mp.locator('#ctx-sample').select_option('1'); mp.locator('#ctx-sample').select_option('0')
  expect(mp.locator('#ctx-targets-input')).to_have_value('花、水'); expect(mp.locator('#ctx-coverage')).to_contain_text('2 / 2')
  mp.locator('#ctx-generate').click(); mp.locator('#answers').click()
  chars = mp.locator('#pages .ctx-cell .ctx-char').all_text_contents()
  assert chars and set(chars) == {'花', '水'}, chars
  mobile.close()
  ctx = browser.new_context(service_workers='block')
  page = ctx.new_page(); page.goto(base+'/tools/chinese-exam/')
  page.locator('#words').fill('晴天 ㄑㄧㄥˊ ㄊㄧㄢ')
  page.locator('[data-exam-mode=context]').click()
  expect(page.locator('#ctx-save-article')).to_be_enabled()
  page.locator('#ctx-title').fill('私人草稿甲'); page.locator('#ctx-targets-input').fill('長'); page.locator('#ctx-article').fill('長大，很長。')
  inputs = page.locator('#ctx-occurrences input:not([type=checkbox])'); inputs.nth(0).fill('ㄓㄤˇ'); inputs.nth(1).fill('ㄔㄤˊ')
  page.locator('#ctx-occurrences input[type=checkbox]').nth(1).uncheck()
  page.reload()
  expect(page.locator('#words')).to_have_value('晴天 ㄑㄧㄥˊ ㄊㄧㄢ')
  page.locator('[data-exam-mode=context]').click()
  expect(page.locator('#ctx-title')).to_have_value('私人草稿甲'); expect(page.locator('#ctx-article')).to_have_value('長大，很長。'); expect(page.locator('#ctx-targets-input')).to_have_value('長')
  expect(page.locator('#ctx-occurrences input[type=checkbox]').nth(1)).not_to_be_checked()
  page.locator('#ctx-occurrences input[type=checkbox]').nth(1).check()
  inputs = page.locator('#ctx-occurrences input:not([type=checkbox])'); expect(inputs.nth(0)).to_have_value('ㄓㄤˇ'); expect(inputs.nth(1)).to_have_value('ㄔㄤˊ')
  page.locator('#ctx-save-article').click(); expect(page.locator('#ctx-saved-list')).to_contain_text('私人草稿甲')
  page.locator('#ctx-title').fill('變更'); page.locator('#ctx-saved-list button').first.click(); expect(page.locator('#ctx-title')).to_have_value('私人草稿甲')
  page.locator('#ctx-title').fill('私人草稿更新'); page.locator('#ctx-save-article').click(); expect(page.locator('#ctx-saved-list')).to_contain_text('私人草稿更新')
  for mode in ['writing','zhuyin','mixed']:
   page.locator('#ctx-mode').select_option(mode); page.locator('#ctx-generate').click(); expect(page.locator('#print')).to_be_enabled()
   page.locator('#child').click(); expect(page.locator('#pages')).to_contain_text('私人草稿更新')
   if mode == 'writing':
    assert all(c == '' for c in page.locator('#pages .ctx-cell .ctx-char').all_text_contents())
   page.locator('#answers').click(); expect(page.locator('#pages')).to_contain_text('私人草稿更新')
   assert page.locator('#pages .ctx-cell .ctx-char').all_text_contents() == ['長', '長']
   expect(inputs.nth(0)).to_have_value('ㄓㄤˇ'); expect(inputs.nth(1)).to_have_value('ㄔㄤˊ')
  other=ctx.new_page(); other.goto(base+'/tools/chinese-exam/'); other.locator('[data-exam-mode=context]').click(); other.locator('#ctx-title').fill('私人草稿乙'); other.reload(); other.locator('[data-exam-mode=context]').click(); expect(other.locator('#ctx-title')).to_have_value('私人草稿乙')
  # Cross-tab deletion must clear savedId on the first tab instead of resurrecting deleted ID.
  old_id = page.evaluate("() => JSON.parse(localStorage.getItem('edu-context-exam-saved-v1:guest'))[0].id")
  other.locator('#ctx-saved-list button').last.click(); expect(other.locator('#ctx-saved-list')).not_to_contain_text('私人草稿更新')
  page.locator('#ctx-save-article').click()
  new_id = page.evaluate("() => JSON.parse(localStorage.getItem('edu-context-exam-saved-v1:guest'))[0].id")
  assert new_id != old_id, (old_id, new_id)
  page.reload(); page.locator('[data-exam-mode=context]').click(); expect(page.locator('#ctx-title')).to_have_value('私人草稿更新')
  for path in ['/sitemap.xml','/llms.txt','/resources.json']:
   resp=ctx.request.get(base+path); assert resp.status == 200, (path, resp.status)
   text=resp.text(); assert '私人草稿甲' not in text and '長大，很長。' not in text
  page.locator('#ctx-saved-list button').last.click(); expect(page.locator('#ctx-saved-list')).not_to_contain_text('私人草稿更新')
  family=browser.new_context(service_workers='block'); family.add_init_script(FAMILY)
  fp=family.new_page(); fp.goto(base+'/tools/chinese-exam/'); fp.locator('[data-exam-mode=context]').click()
  fp.evaluate("switchFamily(['one','A'])"); fp.locator('#ctx-title').fill('Private A'); fp.locator('#ctx-targets-input').fill('長'); fp.locator('#ctx-article').fill('長大'); fp.locator('#ctx-occurrences input:not([type=checkbox])').first.fill('ㄓㄤˇ'); fp.locator('#ctx-save-article').click()
  expect(fp.locator('#ctx-saved-list')).to_contain_text('Private A')
  fp.locator('#ctx-generate').click(); expect(fp.locator('#print')).to_be_enabled()
  # P0: if session expires without a scope event, clicking answers must fail-closed and clear preview.
  fp.evaluate("window.EduFamilySync.getState=()=>({authenticated:true,enabled:true,activeChild:null})")
  fp.locator('#answers').click()
  expect(fp.locator('#print')).to_be_disabled()
  expect(fp.locator('#ctx-title')).to_have_value(''); expect(fp.locator('#ctx-saved-list')).to_be_hidden(); expect(fp.locator('#ctx-saved-list')).not_to_contain_text('Private A'); expect(fp.locator('#pages')).not_to_contain_text('Private A')
  fp.evaluate("window.EduFamilySync.getState=()=>({authenticated:true,enabled:true,activeChild:EduFamilyLearning.selection()?.child}); switchFamily(['one','B'])"); expect(fp.locator('#ctx-title')).to_have_value(''); expect(fp.locator('#ctx-saved-list')).not_to_contain_text('Private A')
  fp.locator('#ctx-title').fill('Private B'); fp.locator('#ctx-article').fill('Article B'); fp.locator('#ctx-save-article').click()
  fp.evaluate("window.EduFamilySync.getState=()=>({pending:true}); window.dispatchEvent(new Event('edu-family-sync-changed'))")
  expect(fp.locator('#ctx-title')).to_have_value(''); expect(fp.locator('#ctx-saved-list')).to_be_hidden(); expect(fp.locator('#ctx-save-article')).to_be_disabled()
  fp.evaluate("window.EduFamilySync.getState=()=>({authenticated:true,enabled:true,activeChild:EduFamilyLearning.selection()?.child}); switchFamily(['one','A'])")
  expect(fp.locator('#ctx-saved-list')).to_contain_text('Private A'); expect(fp.locator('#ctx-saved-list')).not_to_contain_text('Private B')
  fp.locator('#ctx-saved-list button').first.click(); expect(fp.locator('#ctx-article')).to_have_value('長大')
  family.close(); browser.close()
finally:
 server.shutdown()
