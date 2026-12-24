"""Save with the archived question set, then exercise the shipped revision."""
import json
import sys
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from io import BytesIO
from pathlib import Path

from playwright.sync_api import expect, sync_playwright
from pypdf import PdfReader


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


root = Path(sys.argv[1]).resolve()
tests = Path(__file__).parent
original_questions = json.loads((tests / 'fixtures/read-q-v1-questions.json').read_text(encoding='utf-8'))
third_batch = json.loads((tests.parent / 'docs/reading-quality/read-q-candidates-03.json').read_text(encoding='utf-8'))['lessons']
catalog_source = (root / 'reading-lessons.js').read_text(encoding='utf-8')
catalog = json.loads(catalog_source.split('const readingLessons = ', 1)[1].strip().removesuffix(';'))
titles_by_slug = {lesson['slug']: lesson['title'] for lesson in catalog}
revised_questions = {lesson['slug']: lesson['questions'] for lesson in catalog if lesson.get('questionVersion') == 2}
assert revised_questions.keys() == original_questions.keys()
original_catalog = catalog_source + '\n' + f'''
  for (const [slug, questions] of Object.entries({json.dumps(original_questions, ensure_ascii=False)})) {{
    const entry = readingLessons.find(lesson => lesson.slug === slug);
    entry.questions = questions;
    delete entry.questionVersion;
  }}
'''


def pdf_pages(page):
    pdf = PdfReader(BytesIO(page.pdf(prefer_css_page_size=True)))
    for sheet in pdf.pages:
        assert abs(float(sheet.mediabox.width) - 595.28) < 2
        assert abs(float(sheet.mediabox.height) - 841.89) < 2
    return len(pdf.pages)


def start_questions(page):
    while page.locator('#story-next').is_visible():
        page.locator('#story-next').click()
    page.locator('#story-questions').click()


def stored(page, key):
    return page.evaluate('key => localStorage.getItem(key)', key)


def mobile_fits(page):
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), page.url


def save_original(page, base, slug):
    page.goto(f'{base}/reading/{slug}/')
    start_questions(page)
    questions = original_questions[slug]
    for index, q in enumerate(questions, 1):
        question = page.locator(f'#question-{index}')
        expect(question.locator('h3')).to_have_text(q['q'])
        question.locator('input').nth(q['correct']).check()
        question.locator('[data-check]').click()
        if index < len(questions):
            question.locator('[data-next]').click()
    controls = page.locator('#reading-progress-controls')
    controls.locator('summary').click()
    controls.locator('[data-save]').click()
    expect(controls.get_by_role('status')).to_have_text('已保留這篇的進度。')
    original_key = f'edu-reading-local-v1:guest:{slug}'
    original = stored(page, original_key)
    assert json.loads(original)['completed'] == [0, 1, 2, 3]
    assert stored(page, f'{original_key}-q2') is None
    return original


def check_candidate_progress(page, base, slug, original):
    article = f'{base}/reading/{slug}/'
    original_key = f'edu-reading-local-v1:guest:{slug}'
    revised_key = f'{original_key}-q2'
    controls = page.locator('#reading-progress-controls')
    status = controls.get_by_role('status')
    updated = '題目已更新，之前的紀錄有保留。'
    reading = page.locator('[data-reading]')
    link = reading.get_by_role('link')

    page.goto(base + '/reading/library/')
    page.locator('#library-query').fill(titles_by_slug[slug])
    card = page.locator(f'[data-slug="{slug}"]')
    expect(card).to_be_visible()
    expect(card).not_to_contain_text('已完成')
    mobile_fits(page)
    card.get_by_role('link').click()
    page.wait_for_url(article, wait_until='load')
    controls.locator('summary').click()
    expect(status).to_have_text(updated)
    expect(controls.locator('[data-resume]')).to_be_hidden()
    expect(controls.locator('[data-clear]')).to_be_disabled()
    mobile_fits(page)

    start_questions(page)
    question = page.locator('#question-1')
    first = revised_questions[slug][0]
    expect(question.locator('h3')).to_have_text(first['q'])
    question.locator('input').nth(first['correct']).check()
    question.locator('[data-check]').click()
    expect(question.locator('.feedback')).to_contain_text(first['why'][first['correct']])
    if not controls.locator('details').evaluate('details => details.open'):
        controls.locator('summary').click()
    controls.locator('[data-save]').click()
    expect(status).to_have_text('已保留這篇的進度。')
    assert stored(page, revised_key) and stored(page, original_key) == original

    page.reload()
    controls.locator('summary').click()
    controls.locator('[data-resume]').click()
    expect(status).to_have_text('已接續保留的進度。')
    expect(question.locator('input:checked')).to_have_value(str(first['correct']))
    mobile_fits(page)
    for index, q in enumerate(revised_questions[slug][1:], 2):
        question.locator('[data-next]').click()
        question = page.locator(f'#question-{index}')
        expect(question.locator('h3')).to_have_text(q['q'])
        question.locator('input').nth(q['correct']).check()
        question.locator('[data-check]').click()
        expect(question.locator('.feedback')).to_contain_text(q['why'][q['correct']])
        mobile_fits(page)

    page.goto(base + '/workbench/')
    expect(link).to_have_count(1)
    expect(link).to_have_attribute('href', f'/reading/{slug}/#reading-progress-controls')
    expect(link).to_contain_text('作答')
    mobile_fits(page)
    link.click()
    if not controls.locator('details').evaluate('details => details.open'):
        controls.locator('summary').click()
    controls.locator('[data-clear]').click()
    expect(status).to_have_text('已清除保留的進度。')
    assert stored(page, revised_key) is None and stored(page, original_key) == original
    page.reload()
    controls.locator('summary').click()
    expect(status).to_have_text(updated)
    page.goto(base + '/workbench/')
    expect(link).to_have_count(0)
    mobile_fits(page)
    print(f'{slug}: upgrade, save, reload, clear and original bytes passed')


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
            slug = 'high-story'
            article = f'{base}/reading/{slug}/'
            original_key = f'edu-reading-local-v1:guest:{slug}'
            revised_key = f'{original_key}-q2'
            controls = page.locator('#reading-progress-controls')
            status = controls.get_by_role('status')
            readback = lambda key: page.evaluate('key => localStorage.getItem(key)', key)
            fits = lambda: page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            print_url = lambda item, mode: f'{base}/reading/?lesson={item}&print={mode}'
            catalog_route = '**/reading-lessons.js'
            context.route(catalog_route, lambda route: route.fulfill(content_type='text/javascript', body=original_catalog))

            old_page_counts = {}
            for item, questions in original_questions.items():
                page.goto(print_url(item, 'student'))
                expect(page.locator('.sheet-question > strong')).to_have_text([
                    f'{index}．{q["q"]}' for index, q in enumerate(questions, 1)
                ])
                old_page_counts[item] = pdf_pages(page)

            candidate_records = {item['slug']: save_original(page, base, item['slug']) for item in third_batch}
            original = save_original(page, base, slug)

            # The same origin now serves the unmodified built revision.
            context.unroute(catalog_route)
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

            page.goto(base + '/reading/library/')
            page.locator('#library-query').fill('公告欄上的空白')
            card = page.locator(f'[data-slug="{slug}"]')
            expect(card).to_be_visible()
            expect(card).not_to_contain_text('已完成')
            assert fits()
            card.get_by_role('link').click()
            page.wait_for_url(article, wait_until='load')
            start_questions(page)
            question = page.locator('#question-1')
            first = revised_questions[slug][0]
            expect(question.locator('h3')).to_have_text(first['q'])
            question.locator('input').nth(first['correct']).check()
            question.locator('[data-check]').click()
            expect(question.locator('.feedback')).to_contain_text(first['why'][first['correct']])
            controls.locator('summary').click()
            controls.locator('[data-save]').click()
            expect(status).to_have_text('已保留這篇的進度。')
            revised = readback(revised_key)
            assert revised and readback(original_key) == original

            page.reload()
            controls.locator('summary').click()
            controls.locator('[data-resume]').click()
            expect(question.locator('input:checked')).to_have_count(1)
            assert question.locator('input:checked').input_value() == str(first['correct'])
            expect(status).to_have_text('已接續保留的進度。')
            assert fits()

            page.goto(base + '/account/#backup')
            page.locator('.week-backup summary').click()
            page.wait_for_function('() => typeof ReadingProgress !== "undefined" && !!window.ReadingLocalProgress')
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
            if not controls.locator('details').evaluate('details => details.open'):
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

            for item, raw in candidate_records.items():
                check_candidate_progress(page, base, item, raw)
            for item, raw in candidate_records.items():
                assert stored(page, f'edu-reading-local-v1:guest:{item}') == raw, item

            page.goto(base + '/account/#backup')
            page.locator('.week-backup summary').click()
            page.wait_for_function('() => typeof ReadingProgress !== "undefined" && !!window.ReadingLocalProgress')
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
            assert fits()

            for item, questions in revised_questions.items():
                titles = [f'{index}．{q["q"]}' for index, q in enumerate(questions, 1)]
                page.goto(print_url(item, 'student'))
                expect(page.locator('.sheet-question > strong')).to_have_text(titles)
                expect(page.locator('.sheet-option > span:last-child')).to_have_text([
                    option for q in questions for option in q['options']
                ])
                count = pdf_pages(page)
                assert 0 < count <= old_page_counts[item], (item, old_page_counts[item], count)
                print(f'{item}: A4 student pages {old_page_counts[item]} -> {count}')
                page.goto(print_url(item, 'parent'))
                expect(page.locator('.parent-sheet .answer h2')).to_have_text(titles)
                for answer, q in zip(page.locator('.parent-sheet .answer').all(), questions, strict=True):
                    expect(answer).to_contain_text(q['options'][q['correct']])
                    expect(answer).to_contain_text(q['evidence'])
                    expect(answer).to_contain_text(q['why'][q['correct']])
            assert not errors, errors
            browser.close()
            print('Question version upgrade, library, save/reload/resume, workbench, clear, backup/restore, print and 390px layout passed')
    finally:
        server.shutdown()
        thread.join()
