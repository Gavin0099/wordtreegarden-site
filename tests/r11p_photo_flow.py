"""Exercise the candidate in an empty browser profile using an invented worksheet only."""
from contextlib import contextmanager
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread

class LocalFiles(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, '.mjs': 'text/javascript', '.wasm': 'application/wasm'}
    def log_message(self, *args): pass

@contextmanager
def host(directory):
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(LocalFiles, directory=str(directory))) as server:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try: yield f'http://127.0.0.1:{server.server_port}'
        finally:
            server.shutdown()
            thread.join()
from playwright.sync_api import sync_playwright, expect
from pathlib import Path
from pypdf import PdfReader
from datetime import datetime
from urllib.parse import urlsplit
import argparse,hashlib,json,re,time,io
from PIL import Image, ImageDraw
a=argparse.ArgumentParser()
a.add_argument('--included-catalog',action='store_true')
a.add_argument('--width',type=int,default=375)
a.add_argument('--browser',choices=['chrome','msedge','chromium'],default='chrome')
a.add_argument('--directory', type=Path, required=True)
a.add_argument('--receipt', type=Path, required=True)
args=a.parse_args()
BUILD=args.directory.resolve()
fixture=Path(__file__).resolve().parent/'fixtures/r11p-synthetic-circles.png'
receipt={'at':datetime.now().astimezone().isoformat(),'site':str(BUILD),'mode':'fresh profile; image is synthetic', 'width':args.width,'status':'failed'}
off=[];err=[];failures=[];requests=[];photo_trace=[]
def save():
    receipt['outbound']=len(off);receipt['page_errors']=err;receipt['bad_http']=failures;receipt['recent_photo_paths']=photo_trace[-18:]
    args.receipt.write_text(json.dumps(receipt,ensure_ascii=False,indent=2),encoding='utf8')
def run(b,base):
    params={'viewport':{'width':args.width,'height':667 if args.width==375 else 860},'locale':'zh-TW',
            'accept_downloads':True,'service_workers':'block'}
    with b.new_context(**params) as ctx:
        def guard(route):
            off.append((route.request.method,urlsplit(route.request.url).hostname));route.abort()
        ctx.route(re.compile(r'^https?://(?!127\.0\.0\.1:'+base.split(':')[-1]+r'/)'),guard)
        page=ctx.new_page(); page.set_default_timeout(11000)
        def on_req(r):
            path=urlsplit(r.url).path
            requests.append(path)
            if path.startswith('/photo/'):photo_trace.append(path)
            if r.method!='GET':off.append((r.method,path))
        page.on('request',on_req)
        page.on('pageerror',lambda e:err.append(str(e).splitlines()[0][:160]))
        page.on('response',lambda r:failures.append([urlsplit(r.url).path,r.status]) if r.status>=400 else None)
        page.on('console',lambda m:err.append(f'console: {m.text[:165]}') if m.type=='error' and ('Content Security Policy' in m.text or 'did not finish' in m.text) else None)
        def shot(name): pass
        def pause(ms=800): pass
        for file,tag in [('chinese-worksheet','練習紙'),('chinese-exam','考卷')]:
            suffix='?source=textbook' if file=='chinese-worksheet' else ''
            response=page.goto(base+'/tools/'+file+'/'+suffix,wait_until='domcontentloaded')
            assert response.ok
            expect(page.locator('button[data-source=textbook]')).to_have_attribute('aria-pressed','true')
            picker=page.locator('.lesson-picker')
            expect(picker).to_be_visible()
            if args.included_catalog:
                expect(picker.locator('[data-empty-actions]')).to_be_hidden()
                expect(picker.locator('[data-filters]')).to_be_visible()
                expect(picker.locator('[data-term-note]')).to_be_visible()
            else:
                expect(picker.locator('[data-empty-actions]')).to_be_visible()
                expect(picker.locator('[data-filters]')).to_be_hidden()
                expect(picker.locator('[data-empty-message]')).to_contain_text('目前沒有可使用的課本課次')
                for action in ('photo','custom'):
                    expect(picker.locator(f'[data-empty-{action}]')).to_be_visible()
                manage=picker.get_by_role('link',name='前往教材管理')
                expect(manage).to_be_visible()
                expect(manage).to_have_attribute('href','/workbench/#curriculum-management')
                expect(picker.locator('.lp-advanced')).to_have_count(0)
            source_buttons=page.locator('.zh-sources button' if file=='chinese-worksheet' else '.exam-sources button')
            expect(source_buttons).to_have_count(4)
            boxes=[button.bounding_box() for button in source_buttons.all()]
            receipt[tag]={'empty_actions':not args.included_catalog,'filters_hidden':not args.included_catalog,
                          'source_min_height':min(box['height'] for box in boxes),
                          'source_bottom':max(box['y']+box['height'] for box in boxes),
                          'overflow':page.evaluate('document.documentElement.scrollWidth > innerWidth+1'),
                          'scroll_start':page.evaluate('window.scrollY')}
            assert receipt[tag]['source_min_height']>=44,receipt[tag]
            assert receipt[tag]['source_bottom']<=params['viewport']['height'],receipt[tag]
            assert receipt[tag]['scroll_start']==0,receipt[tag]
            assert not receipt[tag]['overflow']
            shot(tag+'-選課首屏')
        assert not photo_trace,'Idle route loaded the OCR frame or model'
        receipt['no_photo_asset_before_select']=True
        pause()
        photo=page.locator('button[data-source=photo]')
        expect(photo).to_be_visible()
        photo.click()
        frame=page.frame_locator('iframe[title="照片匯入詞語"]')
        expect(frame.locator('#photoInitStatus')).to_have_text('照片辨識已準備好。')
        expect(frame.locator('#photoMode')).to_be_visible()
        assert not any('/photo-ocr-assets/' in r for r in photo_trace)
        receipt['no_ocr_model_before_scan']=True
        assert frame.locator('#photoCamera').get_attribute('capture')=='environment'
        expect(frame.locator('#scanPhoto')).to_be_disabled()
        frame.locator('#photoFile').set_input_files(fixture)
        expect(frame.locator('#scanPhoto')).to_be_enabled()
        expect(frame.locator('#photoCrop')).to_be_visible()
        expect(frame.locator('#photoThumbnails button')).to_have_count(1)
        iframe = page.locator('iframe[title="照片匯入詞語"]')
        page.wait_for_timeout(300)
        expanded_height = iframe.evaluate('(node) => node.clientHeight')
        frame.locator('#clearPhotos').click()
        page.wait_for_timeout(300)
        cleared_height = iframe.evaluate('(node) => node.clientHeight')
        assert cleared_height < expanded_height, (expanded_height, cleared_height)
        receipt['resize_after_clear'] = [expanded_height, cleared_height]
        frame.locator('#photoFile').set_input_files(fixture)
        expect(frame.locator('#scanPhoto')).to_be_enabled()
        frame.locator('#photoFirstNumber').fill('1')
        frame.locator('#photoLastNumber').fill('3')
        shot('照片-準備辨識')
        pause(1100)
        start=time.perf_counter()
        frame.locator('#scanPhoto').click()
        expect(frame.locator('#photoReview')).to_be_visible(timeout=55000)
        expect(frame.locator('#scanPhoto')).to_be_enabled(timeout=75000)
        receipt['scan_seconds']=round(time.perf_counter()-start,3)
        assert any(path.endswith('/ppocr-v5-rec-mobile.onnx') for path in photo_trace), 'OCR model was not loaded'
        ready=frame.locator('#photoCandidates input[aria-label$=" 詞語"]')
        receipt['candidate_words']=ready.evaluate_all('(nodes) => nodes.map(node => node.value)')
        receipt['photoNotice']=frame.locator('#photoNotice').text_content()
        receipt['missing_notice']=frame.locator('#photoMissingNotice').text_content()
        save()
        print('scan',receipt['scan_seconds'],receipt['candidate_words'],receipt['missing_notice'],err,flush=True)
        assert len(ready.all())>=1,receipt['photoNotice']
        original=list(receipt['candidate_words'])
        known=['森林','花朵']
        receipt['recognized_exact']=sum(word in original for word in known)
        candidates=frame.locator('#photoCandidates .photo-candidate:not(.photo-candidate-gap)')
        expect(candidates).to_have_count(2)
        receipt['recognized_numbers']=[c.locator('input.photo-teacher-number').input_value() for c in candidates.all()]
        receipt['recognized_number_exact']=sum(actual==expected for actual,expected in zip(receipt['recognized_numbers'],['1','3']))
        assert receipt['recognized_numbers']==['1','3'],receipt['recognized_numbers']
        assert [c.locator('input[aria-label$=" 詞語"]').input_value() for c in candidates.all()]==known
        assert '找到 2 個圈' in receipt['photoNotice']
        # Both expected terms are determined from the synthetic source independently of OCR.
        for c in frame.locator('#photoCandidates label input[type=checkbox]').all():
            # Exclude the per-character blanks here.
            if (c.get_attribute('aria-label') or '').startswith('勾選') and c.is_checked():c.uncheck()
        choices=[('1','森林','ㄙㄣ ㄌㄧㄣˊ'),('3','花朵','ㄏㄨㄚ ㄉㄨㄛˇ')]
        missed=0
        for i,(number,word,reading) in enumerate(choices):
            card=candidates.nth(i)
            found=card.locator('input[aria-label$=" 詞語"]')
            if found.input_value()!=word:
                found.fill(word);missed+=1
            pron=card.locator('input[aria-label$=" 逐字注音"]')
            pron.fill(reading)
            select=card.locator('input[aria-label^="勾選"]')
            select.check()
            parent=card.locator('[aria-label$=" 挖空字"]')
            boxes=parent.locator('input[type=checkbox]')
            expect(boxes).to_have_count(2)
            boxes.nth(0).uncheck()
            boxes.nth(1).check()
            card.locator('input.photo-teacher-number').fill(number)
        receipt['corrected_words']=missed
        expect(frame.locator('#photoMissingNotice')).to_contain_text('1 筆待補')
        receipt['missing_number_remained']=True
        shot('照片-人工核對')
        pause(1000)
        expect(frame.locator('#savePhotoWords')).to_be_enabled()
        frame.locator('#savePhotoWords').click()
        expect(page.locator('#words')).not_to_be_empty()
        recorded=page.locator('#words').input_value()
        receipt['words_in_exam']=len(recorded.splitlines())
        assert [line.split()[0] for line in recorded.splitlines()]==[word for _,word,_ in choices]
        page.locator('#type').select_option('character')
        page.locator('#generate').click()
        expect(page.locator('#child')).to_be_enabled()
        expect(page.locator('#pages .question')).to_have_count(len(choices))
        for q in page.locator('#pages .question').all():
            visible=q.locator('.character').all_text_contents()
            assert len(visible)==2 and visible[0] and visible[1]=='　',visible
        shot('照片-孩子卷')
        pause()
        page.locator('#answers').click()
        answers=page.locator('#pages .question .word').all()
        assert len(answers)==len(choices)
        assert {''.join(a.locator('.character').all_text_contents()) for a in answers}=={word for _,word,_ in choices}
        shot('照片-家長答案')
        pause()
        pdf=page.pdf(prefer_css_page_size=True,format='A4')
        doc=PdfReader(io.BytesIO(pdf))
        assert len(doc.pages)==1
        assert abs(float(doc.pages[0].mediabox.width)-595.28)<3
        # Negative: the same outline contains only one printed glyph. A partial
        # read must not be presented as a complete horizontal term.
        negative=Image.open(fixture).convert('RGB')
        distractor=negative.crop((190,70,245,125))
        draw=ImageDraw.Draw(negative)
        draw.rectangle((250,65,310,130),fill='white')
        draw.rectangle((0,180,739,385),fill='white')
        draw.rectangle((0,45,150,145),fill='white')
        negative.paste(distractor,(80,70))
        buffer=io.BytesIO();negative.save(buffer,format='PNG')
        photo.click()
        expect(frame.locator('#photoMode')).to_be_enabled()
        frame.locator('#photoFile').set_input_files({'name':'negative.png','mimeType':'image/png','buffer':buffer.getvalue()})
        expect(frame.locator('#scanPhoto')).to_be_enabled()
        frame.locator('#scanPhoto').click()
        expect(frame.locator('#scanPhoto')).to_be_enabled(timeout=75000)
        negative_cards=frame.locator('#photoCandidates .photo-candidate:not(.photo-candidate-gap)')
        expect(negative_cards).to_have_count(1)
        receipt['negative_single_glyph_word']=negative_cards.first.locator('input[aria-label$=" 詞語"]').input_value()
        assert receipt['negative_single_glyph_word']=='',receipt['negative_single_glyph_word']
        receipt['negative_text_number']=negative_cards.first.locator('input.photo-teacher-number').input_value()
        assert receipt['negative_text_number']=='',receipt['negative_text_number']
        # Change tasks and prove the iframe disappears.
        page.locator('button[data-source=textbook]').click()
        expect(page.locator('iframe[title="照片匯入詞語"]')).to_have_count(0)
        assert page.locator('#words').input_value()==recorded
        receipt.update(a4_and_blanks=True,source_change_preserves_current_exam=True)
        assert not off and not err and not failures,(off,err,failures)
def photo_after_clear(browser, base):
    photo_frame = '''<!doctype html><button type="button">套用測試照片</button><script>
    document.querySelector('button').addEventListener('click', () => {
        parent.postMessage({type:'photo-apply', id:1, entries:[
            {word:'森林', pronunciation:['ㄙㄣ','ㄌㄧㄣˊ'], blanks:[2]}
        ]}, location.origin);
    });
    </script>'''
    with browser.new_context(service_workers='block', locale='zh-TW') as context:
        context.route('**/photo/index.html', lambda route: route.fulfill(content_type='text/html', body=photo_frame))
        page = context.new_page()
        for tool, field, transferred in (
            ('chinese-worksheet', '#zh-input', '森林'),
            ('chinese-exam', '#words', '森林 ㄙㄣ ㄌㄧㄣˊ'),
        ):
            for starts_empty in (False, True):
                page.goto(base + '/tools/' + tool + '/?starts-empty=' + str(starts_empty).lower())
                editor = page.locator(field)
                if not starts_empty:
                    editor.fill('原有草稿')
                page.locator('button[data-source=photo]').click()
                apply = page.frame_locator('iframe[title="照片匯入詞語"]').get_by_role('button', name='套用測試照片')
                expect(apply).to_be_enabled()
                if starts_empty:
                    editor.fill('暫時草稿')
                if tool == 'chinese-worksheet':
                    page.locator('.zh-clear').click()
                else:
                    editor.fill('')
                apply.click()
                choice = page.get_by_role('button', name='改用辨識結果')
                expect(choice).to_be_visible()
                expect(editor).to_have_value('')
                choice.click()
                expect(editor).to_have_value(transferred)
                expect(choice).to_be_hidden(timeout=5000)
    receipt['clear_during_photo_preserved'] = ['chinese-worksheet', 'chinese-exam']


try:
    with host(BUILD) as base, sync_playwright() as pw:
        b=pw.chromium.launch(channel=args.browser, headless=True)
        receipt['browser']=b.version
        try:
            photo_after_clear(b, base)
            run(b, base)
            receipt['status'] = 'passed'
        finally:
            b.close()
finally:save()
