"""Generate and run a fixed, synthetic-only corpus against the local OCR worker."""
import argparse, json, base64
from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from PIL import Image, ImageEnhance, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright

p=argparse.ArgumentParser(); p.add_argument('--site',type=Path,required=True); p.add_argument('--out',type=Path,required=True); a=p.parse_args()
a.out.mkdir(parents=True,exist_ok=True)
source=Image.open(Path(__file__).parent/'fixtures/r11p-synthetic-circles.png').convert('RGB')
variants={'baseline':source,'dim':ImageEnhance.Brightness(source).enhance(.83),'tilt_2deg':source.rotate(2,resample=Image.Resampling.BICUBIC,expand=False,fillcolor='white')}
blue=source.copy(); px=blue.load()
for y in range(blue.height):
    for x in range(blue.width):
        r,g,b=px[x,y]
        if max(r,g,b)<140 and abs(r-g)<20 and abs(r-b)<20: px[x,y]=(int(r*.65),int(g*.8),min(255,int(b*1.1+30)))
variants['blue_print']=blue
# Deliberately change the contour while preserving the closed red boundary.
hand=source.copy(); draw=ImageDraw.Draw(hand); draw.line([(178,84),(179,78),(183,73),(188,70)],fill=(190,20,25),width=3); variants['handdrawn_red']=hand
# Fixed English negative with a black numeral outside the red circle.
negative=Image.new('RGB',(740,386),'white'); draw=ImageDraw.Draw(negative)
font=ImageFont.truetype('C:/Windows/Fonts/arial.ttf',50)
draw.text((190,65),'ABC',font=font,fill='black'); draw.ellipse((160,45,340,145),outline=(190,20,25),width=5)
draw.text((380,70),'9',font=font,fill='black'); variants['negative_english_outside_number']=negative
negative_label=source.copy(); nd=ImageDraw.Draw(negative_label); nd.rectangle((0,45,150,150),fill='white'); nd.text((72,76),'ABC',font=ImageFont.truetype('C:/Windows/Fonts/arial.ttf',25),fill=(20,25,74)); variants['blue_english_near_circle']=negative_label
variants['vertical_rotated']=source.rotate(90,expand=True,fillcolor='white')
truth={'words':['森林','花朵'],'numbers':['1','3'],'missing':['2'],'origin':'synthetic fixture, no real photos'}
for name,im in variants.items(): im.save(a.out/(name+'.png'))
ground={k:dict(truth) for k in variants}; ground['negative_english_outside_number']={'words':[],'numbers':[],'origin':'synthetic English and unrelated printed digit'}; ground['blue_english_near_circle']['numbers']=['', '3']; ground['vertical_rotated']['orientation']='whole image rotated 90 degrees'
(a.out/'ground-truth.json').write_text(json.dumps(ground,ensure_ascii=False,indent=2),encoding='utf8')
class Handler(SimpleHTTPRequestHandler):
    extensions_map={**SimpleHTTPRequestHandler.extensions_map,'.js':'text/javascript','.mjs':'text/javascript','.wasm':'application/wasm'}
    def log_message(self,*args): pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(a.site.resolve())))
thread=Thread(target=server.serve_forever,daemon=True); thread.start()
result={'ground_truth':truth,'cases':{},'outbound':[],'errors':[]}
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(channel='chrome',headless=True); page=browser.new_page()
  page.route('**/*',lambda route: route.continue_() if route.request.url.startswith('http://127.0.0.1:') else (result['outbound'].append(route.request.url),route.abort()))
  page.on('pageerror',lambda e:result['errors'].append(str(e)))
  page.goto(f'http://127.0.0.1:{server.server_port}/photo/'); page.evaluate("window.w = new Worker('/photo/photoOcrWorker.js',{type:'module'})")
  for name in variants:
   data=base64.b64encode((a.out/(name+'.png')).read_bytes()).decode()
   events=page.evaluate('''async (data) => { const img = new Image(); img.src='data:image/png;base64,'+data; await img.decode(); const c=document.createElement('canvas'); c.width=img.width;c.height=img.height;c.getContext('2d').drawImage(img,0,0); const image=c.getContext('2d').getImageData(0,0,c.width,c.height); return await new Promise((resolve,reject)=>{const events=[]; const timer=setTimeout(()=>reject(Error('timeout')),120000); w.onmessage=({data})=>{if (['circles','word','done','failed','text-done'].includes(data.status)) events.push(data); if (['done','failed','text-done'].includes(data.status)){clearTimeout(timer);resolve(events)}}; w.onerror=e=>reject(Error(e.message)); w.postMessage({image,scale:Math.max(c.width,c.height)/1280,mode:'circles'},[image.data.buffer])}) }''',data)
   result['cases'][name]=events
   (a.out/'worker-receipt.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf8')
  browser.close()
finally: server.shutdown();thread.join()
