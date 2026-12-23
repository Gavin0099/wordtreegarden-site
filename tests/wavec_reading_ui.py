"""Browser integration for the Wave C reading experience."""
import sys, threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from io import BytesIO
from pathlib import Path
from playwright.sync_api import expect, sync_playwright
from pypdf import PdfReader

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args): pass

def expect_isolated_progress(page):
    assert page.evaluate('''() => {
      const saved = ReadingProgress.parse(
        lesson.slug, localStorage.getItem('edu-reading-local-v1:guest:' + lesson.slug)
      ).value;
      return saved.completed.length === lesson.questions.length &&
        readingLessons.filter(item => item.contentVersion).every(
          item => localStorage.getItem(ReadingProgress.prefix + item.slug) === null
        );
    }''')

root = Path(sys.argv[1]).resolve()
server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(root)))
threading.Thread(target=server.serve_forever, daemon=True).start()
base = f'http://127.0.0.1:{server.server_port}'
try:
    with sync_playwright() as p:
        browser = p.chromium.launch(channel=sys.argv[2], headless=True)
        page = browser.new_page()
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.on('response', lambda response: errors.append(response.url) if response.status == 404 and '/assets/' in response.url else None)
        page.goto(base + '/reading/library/')
        for width in (390, 1280):
            page.set_viewport_size({'width': width, 'height': 900})
            while page.locator('#library-more').is_visible():
                page.locator('#library-more').click()
            page.locator('.lesson-card img').evaluate_all("imgs => imgs.forEach(img => { img.loading = 'eager'; })")
            page.wait_for_function("() => Array.from(document.querySelectorAll('.lesson-card img')).every(img => img.complete && img.naturalWidth > 0)")
            assert page.locator('.lesson-card img').count() == 60
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        page.reload()
        expected_total = page.evaluate('() => readingLessons.length + 1')
        assert expected_total >= 24
        assert page.locator('.lesson-card').count() == expected_total
        expect(page.locator('.lesson-card:visible')).to_have_count(9)
        page.locator('#library-more').click()
        expect(page.locator('.lesson-card:visible')).to_have_count(18)
        search = page.get_by_role('searchbox', name='搜尋文章標題')
        search.fill('小書架')
        expect(page.locator('.lesson-card:visible')).to_have_count(1)
        expect(page.locator('.lesson-card:visible h2')).to_have_text('小書架，站起來了')
        search.fill('沒有這篇文章')
        page.locator('#library-reset').click()
        expect(search).to_be_focused()
        expect(page.locator('.lesson-card:visible')).to_have_count(9)
        for band in ('low', 'middle', 'high'):
            page.locator(f'[data-band="{band}"]').click()
            for genre in ('故事', '科學', '生活資訊'):
                page.locator(f'[data-genre-filter="{genre}"]').click()
                visible = page.locator('.lesson-card:visible')
                assert visible.count() > 0
                assert all(x == band for x in visible.evaluate_all('(es) => es.map(e => e.dataset.grade)'))
                assert all(x == genre for x in visible.evaluate_all('(es) => es.map(e => e.dataset.genre)'))
        for width in (360, 375, 390, 768, 1440):
            page.set_viewport_size({'width': width, 'height': 900})
            for path in ('/reading/library/', '/reading/middle-science/'):
                page.goto(base + path)
                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), (width, path)
                assert page.locator('img').evaluate_all('(es) => es.every(e => !e.complete || e.naturalWidth > 0)')
        page.set_viewport_size({'width': 360, 'height': 900})
        diagrams = (
            ('rice-terrace-water', '', 'rice-terrace-water'),
            ('urban-heat-island-trees', '', 'urban-heat-island-trees'),
            ('moon-phase-calendar', '', 'moon-phase-calendar'),
            ('rice-terrace-water', '?lesson=urban-heat-island-trees', 'urban-heat-island-trees'),
        )
        for slug, query, cover_slug in diagrams:
            page.goto(base + f'/reading/{slug}/{query}')
            diagram = page.locator('#reading-diagram')
            expect(diagram).to_be_hidden()
            if cover_slug:
                cover = page.locator('img.hero-art')
                expect(cover).to_be_visible()
                expect(cover).to_have_attribute('src', f'/assets/reading-{cover_slug}.webp')
                cover.evaluate('(img) => img.decode()')
            else:
                expect(page.locator('.lesson-cover.hero-art')).to_be_visible()
            while page.locator('#story-next').is_visible():
                page.locator('#story-next').click()
            page.locator('#story-questions').click()
            answers = page.evaluate('questions.map(item => item.correct)')
            for index, answer in enumerate(answers):
                question = page.locator(f'#question-{index + 1}')
                expect(diagram).to_be_hidden()
                question.locator('input').nth(answer).check()
                question.locator('[data-check]').click()
                if index < len(answers) - 1:
                    question.locator('[data-next]').click()
            if query:
                expect(diagram).to_be_hidden()
                continue
            expect(diagram).to_be_visible()
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), slug
            image = diagram.locator('img')
            image.scroll_into_view_if_needed()
            image.evaluate('(img) => img.decode()')
            box = image.bounding_box()
            assert box and 0 < box['width'] <= 360 and abs(box['width'] / box['height'] - 1.5) < .02
            question.locator('input').nth((answer + 1) % 3).check()
            expect(diagram).to_be_hidden()
        for width, minimum in ((390, 300), (1440, 500)):
            page.set_viewport_size({'width': width, 'height': 900})
            page.goto(base + '/reading/low-story/')
            return_link = page.locator('.reading-return a')
            expect(return_link).to_be_visible()
            layout = page.evaluate('''() => {
              const rect = selector => document.querySelector(selector).getBoundingClientRect();
              const image = document.querySelector('.hero-art');
              const r = image.getBoundingClientRect();
              return {positions: ['.reading-return a', '.hero h1', '.hero-art', '#story-passages'].map(s => rect(s).top),
                width: r.width, ratio: r.width / r.height,
                naturalRatio: image.naturalWidth / image.naturalHeight,
                fit: getComputedStyle(image).objectFit,
                overflow: document.documentElement.scrollWidth > innerWidth};
            }''')
            assert layout['positions'] == sorted(layout['positions']), layout
            assert layout['width'] >= minimum and abs(layout['ratio'] - 1.5) < .02, layout
            assert abs(layout['naturalRatio'] - 1.5) < .02 and layout['fit'] == 'contain', layout
            assert not layout['overflow'], layout
            while page.locator('#story-next').is_visible(): page.locator('#story-next').click()
            page.locator('#story-questions').click()
            visible_heights = page.locator('.choice:visible').evaluate_all('(es) => es.map(e => e.getBoundingClientRect().height)')
            assert len(visible_heights) >= 1
            assert all(height >= 44 for height in visible_heights), visible_heights
        page.goto(base + '/reading/middle-science/')
        data = page.evaluate('() => ({questions, pageCount})')
        while page.locator('#story-next').is_visible(): page.locator('#story-next').click()
        page.locator('#story-questions').click()
        for i, item in enumerate(data['questions']):
            q = page.locator(f'#question-{i+1}')
            q.locator('input').nth(item['correct']).check()
            q.locator('[data-check]').click()
            assert item['evidence'] in q.locator('.feedback').inner_text()
            assert item['why'][item['correct']] in q.locator('.feedback').inner_text()
            if i < len(data['questions']) - 1: q.locator('[data-next]').click()
        assert '推薦下一篇' in page.locator('#reading-recommendation').inner_text()
        expect(page.locator('#reading-app .privacy')).to_contain_text('在這個瀏覽器保留進度')
        page.locator('#reading-progress-controls summary').click()
        page.locator('[data-save]').click()
        expect_isolated_progress(page)
        page.locator('#reading-recommendation a').click()
        assert '/reading/' in page.url and 'middle-science' not in page.url
        page.goto(base + '/reading/library/')
        urls = page.locator('.lesson-card a').evaluate_all('(es) => es.slice(0,12).map(e => e.href)')
        for url in urls:
            page.goto(url)
            assert page.locator('#story-passages p').count() == 4
            assert page.evaluate('''() => {
              const l = lesson || bookshelfLesson;
              const saved = {version:1, contentId:ReadingProgress.identity(l), stage:'questions', page:0,
                active:0, answers:l.questions.map(q => q.correct), completed:l.questions.map((_, i) => i)};
              const raw = JSON.stringify(saved);
              if (l.contentVersion) return false;
              localStorage.setItem(ReadingProgress.prefix + l.slug, raw);
              return ReadingProgress.parse(l.slug, raw).value.completed.length === l.questions.length;
            }''')
        page.goto(base + '/reading/library/')
        assert page.locator('.lesson-card').first.inner_text().find('已完成') >= 0
        new_card = page.locator('[data-slug="middle-science"]')
        expect(new_card).to_contain_text('已完成')

        page.add_init_script('''(() => {
          const identity = {owner:'owner', session:'session', family:'family', child:'child', expires:Date.now()/1000+3600};
          sessionStorage.setItem('edu-family-scope-v1', JSON.stringify(identity));
          window.EduFamilySync = {getState: () => ({authenticated:true, enabled:true, activeChild:'child'})};
          const guestKey = 'edu-reading-local-v1:guest:middle-science';
          const familyKey = 'edu-reading-local-v1:' + encodeURIComponent(JSON.stringify(['owner','session','family','child'])) + ':middle-science';
          if (!sessionStorage.getItem('fixture-readings')) localStorage.setItem(familyKey, localStorage.getItem(guestKey));
          window.familyReadings = JSON.parse(sessionStorage.getItem('fixture-readings') || '{}');
          window.familyWrites = [];
          window.EduFamilyLearning = {
            active: () => true, selection: () => identity,
            store: { curriculumPreference: () => null,
              readings: () => window.familyReadings,
              saveReading: (slug, value, prior) => {
                window.familyWrites.push([slug, value, prior]);
                if (value === null) delete window.familyReadings[slug];
                else window.familyReadings[slug] = JSON.parse(value);
                sessionStorage.setItem('fixture-readings', JSON.stringify(window.familyReadings));
                localStorage.removeItem(familyKey);
              }
            }
          };
        })()''')
        page.on('dialog', lambda dialog: dialog.accept())
        page.goto(base + '/reading/middle-science/')
        expect(page.locator('#reading-progress-controls details p')).to_contain_text('會同步到選定孩子')
        page.locator('[data-resume]').click()
        expect(page.locator('#reading-progress')).to_contain_text('四題都完成了')
        page.locator('#reading-progress-controls summary').click()
        page.locator('[data-clear]').click()
        assert page.evaluate("ReadingLocalProgress.read(lesson.slug) === null")
        page.locator('[data-save]').click()
        assert page.evaluate('ReadingProgress.readSaved(lesson.slug) !== null')
        assert page.evaluate('window.familyWrites.length === 2 && window.familyWrites.every(write => write[2] === null)')

        page.goto(base + '/reading/library/')
        old_card = page.locator('[data-slug="bookshelf"]')
        expect(new_card).to_contain_text('已完成')
        expect(old_card).not_to_contain_text('已完成')
        page.evaluate('''() => {
          window.familyReadings.bookshelf = JSON.parse(localStorage.getItem(ReadingProgress.prefix + 'bookshelf'));
          window.dispatchEvent(new Event('edu-reading-changed'));
        }''')
        expect(old_card).to_contain_text('已完成')
        expect(new_card).to_contain_text('已完成')
        for slug in ('middle-science', 'high-life'):
            page.goto(base + f'/reading/{slug}/?print=student')
            page.emulate_media(media='print')
            assert not page.locator('header').is_visible()
            pdf = PdfReader(BytesIO(page.pdf(prefer_css_page_size=True)))
            assert len(pdf.pages) >= 1
            for sheet in pdf.pages:
                assert abs(float(sheet.mediabox.width) - 595.28) < 2
                assert abs(float(sheet.mediabox.height) - 841.89) < 2
            page.emulate_media(media='screen')
        assert not errors, errors
        browser.close()
    print('Wave C reading UI checks passed')
finally:
    server.shutdown()
