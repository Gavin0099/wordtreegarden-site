"""Local two-photo text-mode preservation using the existing synthetic hand-drawn sample."""
import argparse,json
from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from PIL import Image,ImageDraw,ImageFont
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('--site',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
im=Image.new('RGB',(350,250),'white');d=ImageDraw.Draw(im);d.line([(159,35),(127,100),(100,172),(61,203)],fill='#272727',width=13);d.line([(137,94),(205,164),(251,193)],fill='#272727',width=14);im.save(a.out/'handdrawn-person.png')
im=Image.new('RGB',(620,255),'white');ImageDraw.Draw(im).text((100,73),'森林　花朵',font=ImageFont.truetype('C:/Windows/Fonts/msjhbd.ttc',66),fill='#202126');im.save(a.out/'printed.png')
class H(SimpleHTTPRequestHandler):
 extensions_map={**SimpleHTTPRequestHandler.extensions_map,'.js':'text/javascript','.mjs':'text/javascript','.wasm':'application/wasm'}
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(H,directory=str(a.site.resolve())));thread=Thread(target=server.serve_forever,daemon=True);thread.start();rec={'status':'failed','outbound':[]}
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(channel='chrome');pg=b.new_page(viewport={'width':375,'height':667});pg.route('**/*',lambda r:r.continue_() if r.request.url.startswith('http://127.0.0.1:') else (rec['outbound'].append(r.request.url),r.abort()))
  pg.goto(f'http://127.0.0.1:{server.server_port}/tools/chinese-exam/');pg.locator('button[data-source=photo]').click();fr=pg.frame_locator('iframe[title="照片匯入詞語"]');expect(fr.locator('#photoMode')).to_be_enabled();fr.locator('#photoMode').select_option('text');fr.locator('#photoFile').set_input_files([a.out/'handdrawn-person.png',a.out/'printed.png']);fr.locator('#photoTextDirection').select_option('horizontal');fr.locator('#scanPhoto').click();expect(fr.locator('#scanPhoto')).to_be_enabled(timeout=120000)
  inputs=fr.locator('#photoCandidates input[aria-label$=" 詞語"]');rec['initial']=inputs.evaluate_all('(a)=>a.map(x=>x.value)');assert '人' in rec['initial'],rec
  idx=rec['initial'].index('人');inputs.nth(idx).fill('大人');fr.locator('#photoCandidates input[aria-label$=" 逐字注音"]').nth(idx).fill('ㄉㄚˋ ㄖㄣˊ')
  fr.locator('#photoThumbnails button').nth(1).click()
  for _ in range(4):fr.locator('#rotatePhoto').click()
  fr.locator('#scanPhoto').click();expect(fr.locator('#scanPhoto')).to_be_enabled(timeout=120000)
  rec['after_other_photo_retry']=inputs.evaluate_all('(a)=>a.map(x=>x.value)');assert '大人' in rec['after_other_photo_retry'];assert not rec['outbound'];rec['status']='passed';b.close()
finally:
 (a.out/'receipt.json').write_text(json.dumps(rec,ensure_ascii=False,indent=2),encoding='utf8');server.shutdown();thread.join()
