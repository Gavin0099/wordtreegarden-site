'CAT-300. A clean-browser diagnostic, never a substitute for rights or device evidence.'
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import threading
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

PUBLISHERS = ('康軒', '南一', '翰林')
EXPECTED = dict(zip(PUBLISHERS, (64, 67, 63)))
ROUTES = {'worksheet': ('/tools/chinese-worksheet/?source=textbook', '.zh-picker'),
          'exam': ('/tools/chinese-exam/', '#exam-picker')}


def qualify(receipt):
    return (receipt.get('fresh_context') is True and receipt.get('setup') == 'none'
            and receipt.get('synthetic') is False and receipt.get('complete') is True
            and receipt.get('counts') == EXPECTED and receipt.get('previews') == 194
            and receipt.get('failure') is None)


def production_probe(origin, results):
    return (origin == 'https://wordtreegarden.com' and len(results) == 4
            and {(r['tool'], r['width']) for r in results} ==
            {(t, w) for t in ROUTES for w in (375, 1366)}
            and all(qualify(r) for r in results))


def choose(picker, publisher, grade):
    for name, value in (('publisher', publisher), ('year', '115'), ('grade', str(grade)), ('semester', '1')):
        picker.locator(f'[data-field="{name}"]').select_option(value)
    edition = picker.locator('[data-field="edition"]')
    if edition.is_visible() or not edition.input_value().startswith('included:'):
        raise ValueError('not a unique included edition')
    return picker.locator('[data-list] input')


def preview(page, picker, tool, box, expected=None):
    box.check()
    def group(name):
        value = picker.locator(f'[data-{name}]').inner_text()
        return '' if value == '無' else value
    writing, recognition = group('writing'), group('recognition')
    if expected and (writing != expected['writing'] or recognition != expected['recognition']):
        raise ValueError('classification mismatch')
    text = writing + recognition
    if not text:
        raise ValueError('empty lesson')
    picker.locator('[data-kind]').select_option('both')
    picker.locator('[data-apply]').click()
    expect(picker.locator('[data-apply]')).to_be_enabled(timeout=20000)
    expect(picker.locator('[data-result]')).to_contain_text('已帶入')
    if tool == 'worksheet':
        if page.locator('#zh-input').input_value() != text:
            raise ValueError('worksheet transfer')
        page.locator('#zh-generate').click(timeout=30000)
        expect(page.locator('#zh-download')).to_be_enabled(timeout=30000)
        expect(page.frame_locator('[data-zh-preview] iframe').locator('.sheet-page')).to_be_visible()
        if '缺少注音' in page.locator('.zh-warning').inner_text():
            raise ValueError('missing readings')
    else:
        rows = [line.split() for line in page.locator('#words').input_value().splitlines()]
        if any(len(row) != 2 for row in rows) or ''.join(row[0] for row in rows) != text:
            raise ValueError('exam transfer')
        page.locator('#type').select_option('mixed')
        page.locator('#generate').click()
        expect(page.locator('#pages .sheet').first).to_be_visible()
        expect(page.locator('#pages .question')).to_have_count(len(text))
        page.locator('#answers').click()
        if (page.locator('#pages .character').all_text_contents() != list(text)
                or page.locator('#pages .reading').all_text_contents() != [row[1] for row in rows]):
            raise ValueError('answer mismatch')
    page.get_by_role('button', name='修改選課', exact=True).click()
    box.uncheck()


def probe(browser, base, width, tool, screenshot=None):
    route, selector = ROUTES[tool]
    result = {'fresh_context': True, 'setup': 'none', 'synthetic': False,
              'width': width, 'tool': tool, 'counts': {}, 'previews': 0,
              'complete': False, 'failure': None}
    with browser.new_context(viewport={'width': width, 'height': 800}, locale='zh-TW',
                             accept_downloads=False) as context:
        page = context.new_page()
        page.set_default_timeout(7000)
        page.on('dialog', lambda dialog: dialog.accept())
        try:
            response = page.goto(base + route, wait_until='domcontentloaded', timeout=30000)
            if not response.ok or not page.url.startswith(base + '/'):
                raise ValueError('unexpected route')
            picker = page.locator(selector)
            expect(picker.locator('[data-catalog-status]')).to_be_attached(timeout=20000)
            expect(picker.locator('[data-catalog-status]')).not_to_contain_text('正在讀取', timeout=20000)
            if not picker.locator('[data-filters]').is_visible():
                result['failure'] = 'fresh_browser_catalog_unavailable'
                if screenshot:
                    page.screenshot(path=str(screenshot), full_page=False)
                return result
            for publisher in PUBLISHERS:
                result['counts'][publisher] = 0
                for grade in range(1, 7):
                    boxes = choose(picker, publisher, grade)
                    ids = boxes.evaluate_all('els=>els.map(el=>el.value)')
                    if not ids or len(ids) != len(set(ids)):
                        raise ValueError('missing or duplicate lesson')
                    result['counts'][publisher] += len(ids)
                    for i in range(len(ids)):
                        preview(page, picker, tool, boxes.nth(i))
                        result['previews'] += 1
            result['complete'] = result['counts'] == EXPECTED
            if not result['complete']:
                result['failure'] = 'coverage_count_mismatch'
        except Exception as exc:
            # No page text, lesson identifiers, troubleshooting traces or family data in receipts.
            result['failure'] = 'browser_operation_failed:' + type(exc).__name__
    return result


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument('--url', help='real site origin, e.g. https://wordtreegarden.com')
    source.add_argument('--directory', type=Path, help='built artifact served on loopback')
    parser.add_argument('--receipt', type=Path, required=True)
    parser.add_argument('--channel', choices=('chrome', 'chromium', 'msedge'), default='chrome')
    parser.add_argument('--capture-empty', action='store_true', help='Screenshot only the empty state')
    args = parser.parse_args()
    args.receipt.parent.mkdir(parents=True, exist_ok=True)
    server = None
    if args.directory:
        server = ThreadingHTTPServer(('127.0.0.1', 0), partial(QuietHandler, directory=args.directory.resolve()))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        base = f'http://127.0.0.1:{server.server_port}'
    else:
        parsed = urlsplit(args.url)
        if parsed.scheme not in ('https', 'http') or not parsed.netloc or parsed.path not in ('', '/') or parsed.query or parsed.fragment or parsed.username or parsed.password:
            parser.error('URL must be an origin without credentials or path')
        base = args.url.rstrip('/')
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel=args.channel)
            try:
                observations = [probe(browser, base, width, tool, args.receipt.with_name(
                    f'{args.receipt.stem}-{tool}-{width}.png') if args.capture_empty else None)
                    for width in (375, 1366) for tool in ROUTES]
                version = browser.version
            finally:
                browser.close()
        receipt = {'origin': base, 'browser_channel': args.channel, 'browser_version': version,
                   'observations': observations, 'browser_probe': 'PASS' if production_probe(base, observations) else 'NOT_MET',
                   'final_outcome': 'NOT_VERIFIED', 'remaining_gates': ['exact_lesson_identity_and_eight_exclusions', 'rights_trace', 'public_deployment_revision', 'physical_phone']}
        args.receipt.write_text(json.dumps(receipt, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
        print('browser_probe=' + receipt['browser_probe'] + '; final_outcome=NOT_VERIFIED')
        if receipt['browser_probe'] != 'PASS':
            raise SystemExit(1)
    finally:
        if server:
            server.shutdown()


if __name__ == '__main__':
    main()
