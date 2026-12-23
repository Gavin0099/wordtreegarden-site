"""Cold mobile request and byte counts including Service Worker installation."""
import argparse
import gzip
import threading
from contextlib import contextmanager
from http.server import ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright
from r11ux_curriculum_private_helper import QuietHandler
from sync06_reading_cloud import exercise as exercise_reading_sync
from ux300_cur_picker import restrict_to_loopback

EXAM = '/tools/chinese-exam/'
ROUTES = ('/', '/tools/chinese-worksheet/', EXAM)
READING = '/reading-lessons.js'
STORIES = '/context-exam-lesson-stories.js'
VIEWPORT = {'width': 390, 'height': 844}
LESSON_FIXTURE = """localStorage.setItem('edu-r11p-parent-lessons-v1', JSON.stringify([
  {publisher:'康軒',academicYear:115,grade:2,semester:1,number:1,writing:'故',recognition:''}
]));"""


@contextmanager
def serve(directory):
    requests = []
    payloads = {}
    for path in (READING, STORIES):
        content = (directory / path[1:]).read_bytes()
        payloads[path] = (len(content), gzip.compress(content, mtime=0))

    class Handler(QuietHandler):
        def do_GET(self):
            path = urlsplit(self.path).path
            if path not in payloads:
                return super().do_GET()
            raw_size, encoded = payloads[path]
            requests.append((path, raw_size, len(encoded)))
            self.send_response(200)
            self.send_header('Content-Type', 'text/javascript')
            self.send_header('Content-Encoding', 'gzip')
            self.send_header('Content-Length', str(len(encoded)))
            self.end_headers()
            self.wfile.write(encoded)

    with ThreadingHTTPServer(('127.0.0.1', 0), lambda *args: Handler(
            *args, directory=str(directory.resolve()))) as server:
        worker = threading.Thread(target=server.serve_forever, daemon=True)
        worker.start()
        try:
            yield f'http://127.0.0.1:{server.server_port}', requests
        finally:
            server.shutdown()
            worker.join()


def wait_for_worker(page):
    page.wait_for_function('() => navigator.serviceWorker.controller?.state === "activated"',
                           timeout=60_000)


def initial_bytes(requests, issued, name, path, assets=(READING, STORIES)):
    failures = []
    for asset in assets:
        sizes = [(raw, wire) for url, raw, wire in requests if url == asset]
        raw_bytes, wire_bytes = (sum(size[i] for size in sizes) for i in (0, 1))
        print(f'{name} {path} {asset}: {len(sizes)} HTTP requests, '
              f'{raw_bytes} raw bytes, {wire_bytes} gzip bytes', flush=True)
        if sizes or asset in issued:
            failures.append(f'{name} {path} requested {asset}')
    return failures


def cold_routes(browser, base, requests, name):
    failures = []
    for path in ROUTES:
        start = len(requests)
        with browser.new_context(viewport=VIEWPORT, service_workers='block') as context:
            restrict_to_loopback(context, base)
            page = context.new_page()
            issued = []
            page.on('request', lambda request: issued.append(urlsplit(request.url).path))
            page.goto(base + path, wait_until='load')
            if name == 'family':
                page.wait_for_function('() => window.EduFamilySync?.getState().phase === "guest"')
            failures.extend(initial_bytes(requests[start:], issued, name, path))
    return failures


def cold_worker(browser, base, requests, name):
    start = len(requests)
    with browser.new_context(viewport=VIEWPORT) as context:
        restrict_to_loopback(context, base)
        page = context.new_page()
        page.goto(base + '/', wait_until='load')
        wait_for_worker(page)
        failures = initial_bytes(requests[start:], (), name, 'with worker install /', (STORIES,))
        # An installed app must open reading offline even if it was never visited.
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        context.set_offline(True)
        page.goto(base + '/reading/')
        expect(page.locator('main input[type=radio]')).to_have_count(12)
        page.goto(base + '/reading/library/')
        page.wait_for_function('() => typeof ReadingProgress !== "undefined"')
        assert not errors, errors
        return failures


def select_lesson(page):
    picker = page.locator('#exam-picker')
    picker.locator('[data-field=publisher]').select_option('康軒')
    picker.locator('[data-field=grade]').select_option('2')
    picker.locator('[data-list] input[value="1"]').check()
    picker.locator('[data-apply]').click()
    expect(page.locator('#words')).to_have_value('故 ㄍㄨˋ')


def check_context(browser, base, requests):
    with browser.new_context(viewport=VIEWPORT) as context:
        restrict_to_loopback(context, base)
        context.add_init_script(LESSON_FIXTURE)
        page = context.new_page()
        page.goto(base + '/')
        wait_for_worker(page)
        page.goto(base + EXAM)
        start = len(requests)
        select_lesson(page)
        assert len(requests) == start, requests[start:]
        with page.expect_request(f'**{STORIES}'):
            page.locator('[data-exam-mode=context]').click()
        expect(page.locator('#ctx-source')).to_be_visible()
        title = page.locator('#ctx-title').input_value()
        assert title
        assert [path for path, _, _ in requests[start:]] == [STORIES], requests[start:]
        _, raw, wire = requests[start]
        print(f'context mode: {raw} raw bytes, {wire} gzip bytes', flush=True)
        page.locator('#ctx-generate').click()
        expect(page.locator('#print')).to_be_enabled()
        expect(page.locator('#pages')).to_contain_text(title)
        # The story data is cached once used and restores a story-backed draft offline.
        page.wait_for_function('async path => !!(await caches.match(path))', arg=STORIES)
        context.set_offline(True)
        with page.expect_request(f'**{STORIES}'):
            page.reload(wait_until='load')
        page.locator('[data-exam-mode=context]').click()
        expect(page.locator('#ctx-title')).to_have_value(title)
        expect(page.locator('#ctx-source')).to_be_visible()
        page.locator('#ctx-generate').click()
        expect(page.locator('#print')).to_be_enabled()


def check_retry(browser, base):
    with browser.new_context(viewport=VIEWPORT, service_workers='block') as context:
        restrict_to_loopback(context, base)
        context.add_init_script(LESSON_FIXTURE)
        page = context.new_page()
        pending = []
        page.route(lambda url: urlsplit(url).path == STORIES, lambda route: pending.append(route))
        page.goto(base + EXAM)
        select_lesson(page)
        with page.expect_request(f'**{STORIES}'):
            page.locator('[data-exam-mode=context]').click()
        status = page.locator('#ctx-story-load-status')
        expect(status).to_have_text('正在載入本課原創短文…')
        pending.pop().abort()
        expect(status).to_contain_text('原創短文載入失敗')
        page.locator('#ctx-title').fill('合成文章')
        page.locator('#ctx-article').fill('木和水。')
        page.locator('#ctx-targets-input').fill('木')
        page.locator('#ctx-generate').click()
        expect(page.locator('#print')).to_be_enabled()
        with page.expect_request(lambda req: urlsplit(req.url).path == STORIES and bool(urlsplit(req.url).query)):
            page.locator('#ctx-story-retry').click()
        expect(status).to_have_text('正在載入本課原創短文…')
        pending.pop().continue_()
        expect(status).to_be_hidden()
        expect(page.locator('#ctx-use-lesson-story')).to_be_visible()
        expect(page.locator('#ctx-title')).to_have_value('合成文章')
        expect(page.locator('#ctx-article')).to_have_value('木和水。')
        expect(page.locator('#ctx-targets-input')).to_have_value('木')
        expect(page.locator('#print')).to_be_enabled()
        expect(page.locator('#pages')).to_contain_text('合成文章')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('hub', type=Path)
    parser.add_argument('channel', nargs='?', default='chromium')
    parser.add_argument('--family', type=Path)
    args = parser.parse_args()
    with sync_playwright() as pw, serve(args.hub) as (base, requests):
        browser = pw.chromium.launch(channel=args.channel)
        failures = cold_routes(browser, base, requests, 'hub')
        failures.extend(cold_worker(browser, base, requests, 'hub'))
        if args.family:
            with serve(args.family) as (family_base, family_requests):
                failures.extend(cold_routes(browser, family_base, family_requests, 'family'))
                failures.extend(cold_worker(browser, family_base, family_requests, 'family'))
                assert not failures, failures
                exercise_reading_sync(browser, family_base, retry_from_tool=True)
                print('PASS Family tool retry preserves then syncs reading progress', flush=True)
        assert not failures, failures
        check_context(browser, base, requests)
        check_retry(browser, base)
        browser.close()
    print('PASS context loading, draft restoration, offline cache and retry')


if __name__ == '__main__':
    main()
