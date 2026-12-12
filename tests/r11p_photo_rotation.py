"""Exercise rotation and multi-photo draft preservation on local synthetic inputs."""
import argparse,json,io,re
from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from PIL import Image,ImageDraw,ImageFont
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('--site',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
img=Image.open(Path(__file__).parent/'fixtures/r11p-synthetic-circles.png').convert('RGB').rotate(90,expand=True)
img.save(a.out/'rotated-original.png')
other=Image.new('RGB',(740,386),'white');d=ImageDraw.Draw(other);f=ImageFont.truetype('C:/Windows/Fonts/msjh.ttc',54);d.text((190,64),'山水',font=f,fill='black');d.ellipse((160,48,345,150),outline=(200,20,20),width=6);other.save(a.out/'independent.png')
class H(SimpleHTTPRequestHandler):
 extensions_map={**SimpleHTTPRequestHandler.extensions_map,'.js':'text/javascript','.mjs':'text/javascript','.wasm':'application/wasm'}
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(H,directory=str(a.site.resolve())));thread=Thread(target=server.serve_forever,daemon=True);thread.start();rec={'status':'failed','outbound':[],'errors':[]}
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(channel='chrome',headless=True);pg=b.new_page(viewport={'width':375,'height':667});pg.route('**/*',lambda r:r.continue_() if r.request.url.startswith('http://127.0.0.1:') else (rec['outbound'].append(r.request.url),r.abort()));pg.on('pageerror',lambda e:rec['errors'].append(str(e)))
  pg.goto(f'http://127.0.0.1:{server.server_port}/tools/chinese-exam/');pg.locator('button[data-source=photo]').click();fr=pg.frame_locator('iframe[title="照片匯入詞語"]');expect(fr.locator('#photoInitStatus')).to_have_text('照片辨識已準備好。')
  fr.locator('#photoFile').set_input_files([a.out/'rotated-original.png',a.out/'independent.png']);expect(fr.locator('#photoThumbnails button')).to_have_count(2)
  fr.locator('#rotatePhoto').click();fr.locator('#photoFirstNumber').fill('1');fr.locator('#photoLastNumber').fill('3');fr.locator('#scanPhoto').click();expect(fr.locator('#cancelPhotoScan')).to_be_visible();fr.locator('#cancelPhotoScan').click();expect(fr.locator('#scanPhoto')).to_be_enabled(timeout=120000);expect(fr.locator('#photoNotice')).to_contain_text('已取消');rec['cancelled_before_retry']=True;fr.locator('#scanPhoto').click();expect(fr.locator('#scanPhoto')).to_be_enabled(timeout=120000)
  cards=fr.locator('#photoCandidates .photo-candidate:not(.photo-candidate-gap)');expect(cards).to_have_count(3)
  rec['after_rotation']=[{'word':c.locator('input[aria-label$=" 詞語"]').input_value(),'number':c.locator('input.photo-teacher-number').input_value()} for c in cards.all()]
  assert [x['word'] for x in rec['after_rotation'][:2]]==['森林','花朵'],rec
  assert [x['number'] for x in rec['after_rotation'][:2]]==['1','3'],rec
  expect(fr.locator('#photoMissingNotice')).to_contain_text('1 筆待補')
  cards.nth(0).locator('input[aria-label$=" 詞語"]').fill('天地');cards.nth(0).locator('input[aria-label$=" 逐字注音"]').fill('ㄊㄧㄢ ㄉㄧˋ')
  first=cards.nth(0); first.locator('input[aria-label^="勾選"]').check(); fr.locator('#photoThumbnails button').nth(0).click();fr.locator('#rotatePhoto').click()
  expect(first.locator('input[aria-label^="勾選"]')).not_to_be_checked();expect(first.locator('input[aria-label^="勾選"]')).to_be_disabled();expect(fr.locator('#savePhotoWords')).to_be_disabled();assert first.locator('input[aria-label$=" 詞語"]').input_value()=='天地'
  second=cards.nth(2);second.locator('input[aria-label$=" 逐字注音"]').fill('ㄕㄢ ㄕㄨㄟˇ');second.locator('input[aria-label^="勾選"]').check();expect(fr.locator('#savePhotoWords')).to_be_enabled();rec['stale_blocked_other_selectable']=True
  second.locator('input[aria-label^="勾選"]').uncheck();fr.locator('#rotatePhoto').click();fr.locator('#rotatePhoto').click();fr.locator('#rotatePhoto').click();fr.locator('#scanPhoto').click();expect(fr.locator('#scanPhoto')).to_be_enabled(timeout=120000)
  first=fr.locator('#photoCandidates .photo-candidate:not(.photo-candidate-gap)').filter(has=fr.locator('input[value=天地]'))
  # Locate by the edited property, since input values do not update HTML attributes.
  edited=fr.locator('#photoCandidates input[aria-label$=" 詞語"]').evaluate_all('(a)=>a.map(x=>x.value)');assert '天地' in edited
  rec['draft_after_rotation_rescan']=edited
  edited_input=fr.locator('#photoCandidates input[aria-label$=" 詞語"]').nth(edited.index('天地'));edited_card=edited_input.locator('xpath=ancestor::li[1]');expect(edited_card.locator('input[aria-label^="勾選"]')).to_be_enabled();expect(edited_card.locator('input[aria-label^="勾選"]')).not_to_be_checked();rec['rescan_requires_reselect']=True
  fr.locator('#photoThumbnails button').nth(1).click();fr.locator('#rotatePhoto').click();fr.locator('#rotatePhoto').click();fr.locator('#rotatePhoto').click();fr.locator('#rotatePhoto').click();fr.locator('#scanPhoto').click();expect(fr.locator('#scanPhoto')).to_be_enabled(timeout=120000)
  words=fr.locator('#photoCandidates input[aria-label$=" 詞語"]').evaluate_all('(a)=>a.map(x=>x.value)');rec['after_other_retry']=words;assert '天地' in words and '花朵' in words
  fr.locator('#photoThumbnails button').nth(0).click()
  for _ in range(4): fr.locator('#rotatePhoto').click()
  fr.locator('#scanPhoto').click();expect(fr.locator('#cancelPhotoScan')).to_be_visible();fr.locator('#cancelPhotoScan').click();expect(fr.locator('#scanPhoto')).to_be_enabled(timeout=120000)
  assert '天地' in fr.locator('#photoCandidates input[aria-label$=" 詞語"]').evaluate_all('(a)=>a.map(x=>x.value)')
  fr.locator('#scanPhoto').click();expect(fr.locator('#scanPhoto')).to_be_enabled(timeout=120000)
  rec['same_photo_draft_after_cancel_retry']=fr.locator('#photoCandidates input[aria-label$=" 詞語"]').evaluate_all('(a)=>a.map(x=>x.value)');assert '天地' in rec['same_photo_draft_after_cancel_retry']
  # Fresh flow proves an unaffected photo can actually be submitted while the rotated photo stays blocked.
  pg2=b.new_page(viewport={'width':375,'height':667}); pg2.goto(f'http://127.0.0.1:{server.server_port}/tools/chinese-exam/');pg2.locator('button[data-source=photo]').click();f2=pg2.frame_locator('iframe[title="照片匯入詞語"]');expect(f2.locator('#photoMode')).to_be_enabled();f2.locator('#photoFile').set_input_files([a.out/'rotated-original.png',a.out/'independent.png']);f2.locator('#rotatePhoto').click();f2.locator('#scanPhoto').click();expect(f2.locator('#scanPhoto')).to_be_enabled(timeout=120000)
  cs=f2.locator('#photoCandidates .photo-candidate:not(.photo-candidate-gap)');expect(cs).to_have_count(3);cs.nth(0).locator('input[aria-label$=" 逐字注音"]').fill('ㄙㄣ ㄌㄧㄣˊ');cs.nth(0).locator('input[aria-label^="勾選"]').check();f2.locator('#rotatePhoto').click();expect(cs.nth(0).locator('input[aria-label^="勾選"]')).to_be_disabled();cs.nth(2).locator('input[aria-label$=" 逐字注音"]').fill('ㄕㄢ ㄕㄨㄟˇ');cs.nth(2).locator('input[aria-label^="勾選"]').check();f2.locator('#savePhotoWords').click();expect(pg2.locator('#words')).not_to_be_empty();rec['submitted_while_other_stale']=pg2.locator('#words').input_value();assert rec['submitted_while_other_stale'].split()[0]=='山水' and '森林' not in rec['submitted_while_other_stale'];pg2.close()
  assert not rec['outbound'] and not rec['errors'];rec['status']='passed';b.close()
finally:
 (a.out/'receipt.json').write_text(json.dumps(rec,ensure_ascii=False,indent=2),encoding='utf8');server.shutdown();thread.join()
