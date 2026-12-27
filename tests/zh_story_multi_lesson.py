"""Lesson stories: lesson number, one full A4 page per lesson, several lessons, and long word lists."""
import functools, http.server, json, re, sys, tempfile, threading
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from pypdf import PdfReader

root = Path(sys.argv[1]).resolve()
keep = Path(sys.argv[3]) if len(sys.argv) > 3 else None


class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args): pass


server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Handler, directory=str(root)))
threading.Thread(target=server.serve_forever, daemon=True).start()
base = f'http://127.0.0.1:{server.server_port}'
# Synthetic lessons: the characters come from this site's own stories, not from a textbook list.
lessons = [dict(publisher='康軒', academicYear=115, grade=2, semester=1, number=n, writing=w, recognition='')
           for n, w in ((1, '故事家'), (5, '假南鄉識划'), (7, '胖街'), (99, '鑫'))]
characters = ''.join(chr(c) for c in range(0x4e00, 0x4e00 + 130))


def pdf_pages(page, folder, name):
    path = (keep or Path(folder)) / name
    page.evaluate("() => document.documentElement.classList.add('print-allowed')")
    page.pdf(path=str(path), prefer_css_page_size=True, print_background=True)
    return [''.join(p.extract_text().split()) for p in PdfReader(path).pages]


try:
    with tempfile.TemporaryDirectory() as tmp, sync_playwright() as p:
        browser = p.chromium.launch(channel='chrome' if sys.argv[2] == 'chrome' else None)
        ctx = browser.new_context(service_workers='block')
        ctx.add_init_script(f"localStorage.setItem('edu-r11p-parent-lessons-v1', {json.dumps(json.dumps(lessons))})")
        page = ctx.new_page()
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('dialog', lambda d: d.accept())
        page.goto(base + '/tools/chinese-exam/')
        picker = page.locator('#exam-picker')

        def choose(*numbers):
            if not picker.is_visible(): page.locator('[data-source=textbook]').click()
            picker.locator('[data-field=publisher]').select_option('康軒')
            picker.locator('[data-field=grade]').select_option('2')
            for box in picker.locator('[data-list] input').all():
                box.set_checked(int(box.get_attribute('value')) in numbers)
            picker.locator('[data-apply]').click()

        choose(7)
        expect(page.locator('#words')).to_have_value(re.compile('胖'))
        # Applying a lesson shows the generate button; generating shows the paper.
        expect(page.locator('#generate')).to_be_focused()
        expect(page.locator('#generate')).to_be_in_viewport(ratio=1)
        page.locator('#generate').click()
        expect(page.locator('.sheet-source').first).to_have_text('康軒版　二年級上學期　第 7 課')
        expect(page.locator('#pages .sheet h2').first).to_be_in_viewport()
        page.locator('#words').fill('蘋果 ㄆㄧㄥˊ ㄍㄨㄛˇ')
        page.locator('#generate').click()
        expect(page.locator('#pages .sheet')).to_have_count(1)
        expect(page.locator('.sheet-source')).to_have_count(0)
        choose(7)
        expect(page.locator('#words')).to_have_value(re.compile('胖'))
        page.locator('[data-exam-mode=context]').click()
        expect(page.locator('#ctx-source')).to_contain_text('第 7 課')
        page.locator('#ctx-generate').click()
        expect(page.locator('.ctx-header')).to_contain_text('第 7 課　衣服破了')
        single = page.locator('.ctx-body').inner_text()
        pages = pdf_pages(page, tmp, 'single.pdf')
        assert len(pages) == 1 and '第7課' in pages[0], pages

        choose(1, 5, 7)
        expect(page.locator('#ctx-source')).to_contain_text('第 1、5、7 課')
        expect(page.locator('#ctx-article')).to_have_js_property('readOnly', True)
        page.locator('#ctx-generate').click()
        expect(page.locator('#print')).to_be_enabled()
        expect(page.locator('.ctx-page')).to_have_count(3)
        for i, n in enumerate((1, 5, 7)):
            expect(page.locator('.ctx-header').nth(i)).to_contain_text(f'第 {n} 課')
            expect(page.locator('.ctx-footer').nth(i)).to_contain_text(f'{i + 1} / 3')
        # A lesson prints the same questions whether it is chosen alone or with others.
        assert page.locator('.ctx-body').nth(2).inner_text() == single
        pages = pdf_pages(page, tmp, 'multi.pdf')
        assert len(pages) == 3 and all(f'第{n}課' in t for n, t in zip((1, 5, 7), pages)), pages
        page.locator('#answers').click()
        expect(page.locator('.ctx-page')).to_have_count(3)
        assert all('答案卷' in t for t in pdf_pages(page, tmp, 'multi-answers.pdf'))

        expect(page.locator('#ctx-body-zhuyin')).to_be_checked()
        expect(page.locator('.ctx-source').nth(2)).to_have_text('康軒版　二年級上學期')
        missing = page.evaluate(r"() => [...document.querySelectorAll('.ctx-text')].filter(e => /^\p{Script=Han}/u.test(e.textContent) && !e.querySelector('.ctx-body-reading')).map(e => e.textContent)")
        assert not missing, missing
        pdf_pages(page, tmp, 'multi-zhuyin.pdf')
        page.locator('#ctx-body-zhuyin').uncheck()
        page.locator('#ctx-generate').click()
        expect(page.locator('.ctx-field')).to_have_count(12)
        assert page.locator('.ctx-tian').count() == page.locator('.ctx-cell').count()

        page.reload()
        page.locator('[data-exam-mode=context]').click()
        expect(page.locator('#ctx-source')).to_contain_text('第 1、5、7 課')
        page.locator('#ctx-generate').click()
        expect(page.locator('.ctx-page')).to_have_count(3)

        choose(1, 7, 99)
        expect(page.locator('#ctx-lesson-status')).to_contain_text('第 99 課還沒有原創短文')
        page.locator('#ctx-generate').click()
        page.locator('#ctx-confirm-partial').click()
        expect(page.locator('.ctx-page')).to_have_count(2)
        choose(7)
        expect(page.locator('#ctx-title')).to_have_value('衣服破了')
        expect(page.locator('#ctx-article')).to_have_js_property('readOnly', False)
        print('STORY LESSONS PASS', flush=True)

        page.locator('[data-exam-mode=words]').click()
        page.locator('[data-source=custom]').click()
        page.locator('#type').select_option('zhuyin')

        def words(count):
            page.locator('#words').fill('\n'.join(f'{c} ㄅㄚ' for c in (characters * 3)[:count]))
            page.locator('#generate').click()
        words(60); expect(page.locator('.sheet')).to_have_count(2)
        words(130)
        # The vertical paper holds up to 35 one-character questions a page.
        expect(page.locator('.sheet')).to_have_count(4); expect(page.locator('.question')).to_have_count(130)
        assert len(pdf_pages(page, tmp, 'words.pdf')) == 4
        words(301); expect(page.locator('#status')).to_contain_text('一次最多 300 題，目前有 301 題')
        expect(page.locator('#print')).to_be_disabled()
        print('LONG WORD LIST PASS', flush=True)

        # Every shipped story stays on one page, fills it, and does not overflow.
        page.set_content('<!doctype html><html><head><meta charset=utf-8></head><body></body></html>')
        page.add_style_tag(url='/context-exam.css')
        bad = page.evaluate("""async () => {
          const {contextExamLessonStories:stories}=await import('/context-exam-lesson-stories.js');
          const {renderContextExamSheet}=await import('/context-exam-layout.js');
          const bad=[]; let low=9;
          for (const s of stories) for (const blanks of [false,true]) {
            const paragraphs=s.paragraphs.map(t=>Array.from(t,c=>/\\p{Script=Han}/u.test(c) && blanks
              ? {type:'blank',showChar:false,showZhuyin:true,answerChar:c,answerZhuyin:'ㄓㄨㄤˋ'} : {type:'plain',text:c}));
            const root=renderContextExamSheet({title:s.title,paragraphs},{onePage:true,showBodyZhuyin:true,bodyReadings:new Proxy({},{get:()=>'ㄓㄨㄤˋ'})});
            document.body.replaceChildren(root);
            const pages=[...root.children], body=root.querySelector('.ctx-body').getBoundingClientRect();
            const cells=[...root.querySelectorAll('.ctx-text,.ctx-cell')].map(e=>e.getBoundingClientRect());
            const scale=Number(pages[0].style.getPropertyValue('--ctx-s')); low=Math.min(low,scale);
            const left=Math.min(...cells.map(r=>r.left)), bottom=Math.max(...cells.map(r=>r.bottom));
            const out=cells.some(r=>r.left<body.left-1||r.right>body.right+1||r.bottom>body.bottom+1);
            const over=[...root.querySelectorAll('.ctx-body,.ctx-column,.ctx-char,.ctx-reading,.ctx-text')].some(e=>e.scrollHeight>e.clientHeight+1||e.scrollWidth>e.clientWidth+1);
            if (pages.length!==1 || out || over || left-body.left>body.width*.05 || body.bottom-bottom>body.height*.08) bad.push([s.id,blanks,pages.length,scale,out,over,left-body.left,body.bottom-bottom]);
          }
          return {bad,low,count:stories.length};
        }""")
        print('smallest scale', bad['low'], 'stories', bad['count'], flush=True)
        assert not bad['bad'], (len(bad['bad']), bad['bad'][:6])
        assert bad['low'] >= .72, bad['low']
        assert not errors, errors
        browser.close()
        print('ALL STORIES FIT PASS')
finally:
    server.shutdown()
