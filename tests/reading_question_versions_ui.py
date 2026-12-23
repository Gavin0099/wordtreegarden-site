"""Inject a revised question set and exercise the shipped reading and workbench pages."""
import json
import sys
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


root = Path(sys.argv[1]).resolve()
with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=root)) as server:
    base = f'http://127.0.0.1:{server.server_port}'
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(channel=sys.argv[2])
            context = browser.new_context(viewport={'width': 390, 'height': 844}, service_workers='block')
            context.route('**/*', lambda route: route.continue_() if route.request.url.startswith(base + '/') else route.abort())
            page = context.new_page()
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.on('dialog', lambda dialog: dialog.accept())
            slug = 'low-story'
            article = f'{base}/reading/{slug}/'
            original_key = f'edu-reading-local-v1:guest:{slug}'
            revised_key = f'{original_key}-q2'
            controls = page.locator('#reading-progress-controls')
            status = controls.get_by_role('status')
            readback = lambda key: page.evaluate('key => localStorage.getItem(key)', key)
            fits = lambda: page.evaluate('document.documentElement.scrollWidth <= innerWidth')

            page.goto(article)
            controls.locator('summary').click()
            controls.locator('[data-save]').click()
            expect(status).to_have_text('已保留這篇的進度。')
            original = readback(original_key)
            assert original and readback(revised_key) is None

            injected = (root / 'reading-lessons.js').read_text(encoding='utf-8') + f'''
              const fixtureLesson = readingLessons.find(item => item.slug === '{slug}');
              fixtureLesson.questionVersion = 2;
              fixtureLesson.questions[0].q += '（測試題）';
            '''
            context.route('**/reading-lessons.js', lambda route: route.fulfill(content_type='text/javascript', body=injected))
            page.reload()
            controls.locator('summary').click()
            expect(status).to_have_text('題目已更新，之前的紀錄有保留。')
            expect(controls.locator('[data-resume]')).to_be_hidden()
            expect(controls.locator('[data-clear]')).to_be_disabled()
            assert fits()

            page.goto(base + '/workbench/')
            reading = page.locator('[data-reading]')
            expect(reading).to_contain_text('尚未保留閱讀進度')
            expect(reading.locator('a')).to_have_count(0)
            assert fits()

            page.goto(article)
            while page.locator('#story-next').is_visible():
                page.locator('#story-next').click()
            page.locator('#story-questions').click()
            question = page.locator('#question-1')
            question.locator('input').nth(page.evaluate('questions[0].correct')).check()
            question.locator('[data-check]').click()
            controls.locator('summary').click()
            controls.locator('[data-save]').click()
            expect(status).to_have_text('已保留這篇的進度。')
            revised = readback(revised_key)
            assert revised and readback(original_key) == original

            page.reload()
            controls.locator('summary').click()
            controls.locator('[data-resume]').click()
            expect(question.locator('input:checked')).to_have_count(1)
            expect(status).to_have_text('已接續保留的進度。')
            assert fits()

            page.goto(base + '/account/#backup')
            page.locator('.week-backup summary').click()
            page.wait_for_function('typeof ReadingProgress !== "undefined" && !!window.ReadingLocalProgress')
            with page.expect_download() as download:
                page.locator('[data-family-export]').click()
            backup = json.loads(download.value.path().read_text(encoding='utf-8'))
            assert list(backup['reading']) == [f'{slug}-q2']

            page.goto(base + '/workbench/')
            link = reading.get_by_role('link')
            expect(link).to_have_count(1)
            expect(link).to_have_attribute('href', f'/reading/{slug}/#reading-progress-controls')
            expect(link).to_contain_text('作答')
            assert fits()
            link.click()
            if not controls.evaluate('details => details.open'):
                controls.locator('summary').click()
            controls.locator('[data-clear]').click()
            expect(status).to_have_text('已清除保留的進度。')
            assert readback(revised_key) is None and readback(original_key) == original
            page.reload()
            controls.locator('summary').click()
            expect(status).to_have_text('題目已更新，之前的紀錄有保留。')
            page.goto(base + '/workbench/')
            expect(reading).to_contain_text('尚未保留閱讀進度')
            assert fits()

            page.goto(base + '/account/#backup')
            page.locator('.week-backup summary').click()
            page.wait_for_function('typeof ReadingProgress !== "undefined" && !!window.ReadingLocalProgress')
            backup['reading'][slug] = {**json.loads(original), 'active': 1}
            page.locator('[data-import]').set_input_files({
                'name': 'reading-fixture.json', 'mimeType': 'application/json',
                'buffer': json.dumps(backup).encode('utf-8'),
            })
            page.locator('[data-confirm]').click()
            expect(page.locator('[data-status]')).to_have_text('已還原家庭本機資料。')
            assert readback(revised_key) == revised and readback(original_key) == original
            page.goto(base + '/workbench/')
            expect(reading.get_by_role('link')).to_have_count(1)
            assert fits() and not errors, errors
            browser.close()
            print('Question version upgrade, save/reload/resume, workbench, clear, backup/restore and 390px layout passed')
    finally:
        server.shutdown()
        thread.join()
