"""Real photo recognition, from a photo of a word list to a printed exam.

The photos in fixtures/photo-practice are made by this project: no pupil work and no textbook page.
answers.json holds the words a person reads in each photo.

Usage: python tests/photo_practice_words.py <hub built with photo assets> chrome|chromium|webkit [--out report.json]
       A running site can be given as a URL in place of the folder.
"""
import argparse, functools, http.server, json, re, threading, time
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument('site'); parser.add_argument('browser'); parser.add_argument('--out')
args = parser.parse_args()
PHOTOS = Path(__file__).resolve().parent / 'fixtures/photo-practice'
ANSWERS = json.loads((PHOTOS / 'answers.json').read_text(encoding='utf-8'))
READINGS = {'晴天': 'ㄑㄧㄥˊ ㄊㄧㄢ', '白雲': 'ㄅㄞˊ ㄩㄣˊ', '鞦韆': 'ㄑㄧㄡ ㄑㄧㄢ', '彩虹': 'ㄘㄞˇ ㄏㄨㄥˊ'}
LESSON = {'publisher': '康軒', 'grade': '3', 'semester': '2', 'year': '115', 'lesson': '2'}
WORD = '#photoCandidates input[aria-label$=" 詞語"]'
READING = '#photoCandidates input[aria-label$=" 逐字注音"]'
report = {'browser': args.browser, 'photos': {}}


class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm'}
    def log_message(self, *_): pass


class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 128  # the default of 5 refuses some of a page's parallel module requests


if args.site.startswith('http'):
    base = args.site.rstrip('/')
else:
    server = Server(('127.0.0.1', 0), functools.partial(Handler, directory=args.site))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base = f'http://127.0.0.1:{server.server_port}'
outside = []


def distance(a, b):
    row = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        row, before = [i], row
        for j, y in enumerate(b, 1): row.append(min(before[j] + 1, row[-1] + 1, before[j - 1] + (x != y)))
    return row[-1]


def guard(context):
    def handle(route):
        url = urlsplit(route.request.url)
        # A photo cannot travel in a request for one of the site's own files: no body, no long address.
        own = url.netloc == urlsplit(base).netloc and route.request.method == 'GET' and len(url.path + url.query) < 200
        if url.scheme in ('blob', 'data') or own: return route.continue_()
        outside.append(f'{route.request.method} {url.netloc}{url.path}')
        route.abort()
    context.route('**/*', handle)
    return context


def scan(frame, files):
    """frame: the page or the photo frame. Returns the words offered and the message shown."""
    frame.locator('#photoFile').set_input_files(files)
    expect(frame.locator('#photoFile')).to_be_enabled()
    if not frame.locator('#scanPhoto').is_enabled(): return [], frame.locator('#photoLoadNotice').inner_text()
    frame.locator('#scanPhoto').click()
    expect(frame.locator('#cancelPhotoScan')).to_be_hidden(timeout=120000)
    expect(frame.locator('#scanPhoto')).to_be_enabled(timeout=120000)
    return frame.locator(WORD).evaluate_all('a => a.map(x => x.value)'), frame.locator('#photoNotice').inner_text()


# The digests the build checks: whatever else is kept under a model's name is not the public file.
MODELS = re.findall(r"'[\w.-]+\.(?:onnx|wasm)': '([0-9a-f]{64})'", (Path(__file__).resolve().parents[1] / 'tools/build_site.py').read_text(encoding='utf-8'))


def kept(page):
    assert len(MODELS) == 2
    return page.evaluate("""async models => {
      const found = [];
      for (const store of [localStorage, sessionStorage]) for (let i = 0; i < store.length; i++) {
        const text = store.key(i) + ' ' + store.getItem(store.key(i));
        if (/data:image|blob:|base64|\\/9j\\//i.test(text) || text.length > 200000) found.push(store.key(i));
      }
      for (const db of await (indexedDB.databases?.() ?? [])) found.push('indexedDB ' + db.name);
      // The service worker is off here. Only the two public model files may be kept.
      for (const name of await caches.keys()) for (const request of await (await caches.open(name)).keys())
        if (name !== 'wtg-photo-model' || !/\\/photo-ocr-assets\\/(ppocr-v5-rec-mobile\\.onnx|ort-wasm-simd-threaded\\.wasm)\\?sha256=[0-9a-f]{64}$/.test(request.url)) found.push(`cache ${name} ${request.url}`);
        else {  // The name is not enough: the content has to be the public file as well.
          const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', await (await (await caches.open(name)).match(request)).arrayBuffer()));
          const hex = Array.from(digest, byte => byte.toString(16).padStart(2, '0')).join('');
          if (!models.includes(hex) || !request.url.endsWith(hex)) found.push(`content ${request.url}`);
        }
      return found;
    }""", MODELS)


def accuracy(browser):
    page = guard(browser.new_context(service_workers='block', viewport={'width': 390, 'height': 844})).new_page()
    page.goto(base + '/photo/index.html')
    expect(page.locator('#photoMode')).to_be_enabled()
    page.locator('#photoMode').select_option('text')
    right = total = 0
    for name, answer in ANSWERS.items():
        if answer['kind'] == 'flow': continue
        got, notice = scan(page, str(PHOTOS / f'{name}.jpg'))
        wanted, offered = ''.join(answer['words']), ''.join(got)
        wrong = distance(wanted, offered)
        report['photos'][name] = {'kind': answer['kind'], 'characters': len(wanted), 'wrong': wrong, 'words': got, 'notice': notice}
        if answer['kind'] == 'none':
            assert not got and '找不到' in notice and '已帶入' not in notice, (name, got, notice)
            continue
        assert len(got) == len(answer['words']), (name, 'words split or joined', got)
        assert wrong <= max(1, len(wanted) * .1), (name, got)
        if answer['kind'] == 'clear': right, total = right + len(wanted) - wrong, total + len(wanted)
    assert total >= 60 and right / total >= .95, f'clear photos: {right}/{total}'
    report['clear'] = f'{right}/{total}'
    got, notice = scan(page, {'name': 'broken.jpg', 'mimeType': 'image/jpeg', 'buffer': b'\xff\xd8\xff\xe0 not a photo'})
    assert not got and '無法開啟' in notice, notice
    assert not kept(page), kept(page)
    page.context.close()
    print(f'PASS clear photos {right}/{total}; dim, glare, tilt, notebook, zhuyin; blank and broken photos offer nothing', flush=True)


def model_kept(browser):
    """The large files are fetched once, also after a new release, and never trusted when their content is wrong.

    Every visit is a new tab. WebKit's test build sometimes crashes when the recognition engine starts a second
    time in one tab, also on a page without any site code. The holder tab keeps the private test storage alive.
    """
    def visit(context, large=None):
        page = context.new_page()
        if large is not None: page.on('request', lambda r: large.append(r.url.split('/')[-1]) if r.url.endswith(('.onnx', '.wasm')) else None)
        page.goto(base + '/photo/index.html'); expect(page.locator('#photoMode')).to_be_enabled(timeout=15000)
        page.locator('#photoMode').select_option('text')
        words = scan(page, str(PHOTOS / 'flow-four-words.jpg'))[0]
        page.close()
        return words

    entries = "async () => (await (await caches.open('wtg-photo-model')).keys()).map(r => r.url)"
    context = guard(browser.new_context(service_workers='block')); holder = context.new_page()
    holder.goto(base + '/photo/index.html'); holder.evaluate(entries)
    large = []; words = visit(context, large); assert len(words) == 4 and sorted(large) == ['ort-wasm-simd-threaded.wasm', 'ppocr-v5-rec-mobile.onnx'], (words, large)
    # A release changes the date and ETag of every file, so the browser's own cache no longer helps.
    for kind in ('onnx', 'wasm'): context.route(f'**/*.{kind}', lambda route: route.abort())
    large = []; assert visit(context, large) == words and not large, large
    for kind in ('onnx', 'wasm'): context.unroute(f'**/*.{kind}')
    holder.evaluate("""async () => { const c = await caches.open('wtg-photo-model');
      for (const r of await c.keys()) if (r.url.includes('.onnx')) await c.put(r, new Response('damaged')); }""")
    assert any(entry.startswith('content') for entry in kept(holder)), 'other content under a model name has to be reported'
    # Wrong bytes from the network are refused as well, and the next try works.
    context.route('**/*.onnx', lambda route: route.fulfill(status=200, body=b'not the model'))
    assert visit(context) == []
    context.unroute('**/*.onnx')
    large = []; assert visit(context, large) == words and large == ['ppocr-v5-rec-mobile.onnx'], large
    assert len(holder.evaluate(entries)) == 2 and not kept(holder), kept(holder)
    context.close()
    # Private windows and full devices refuse storage. The scan still has to work.
    context = guard(browser.new_context(service_workers='block')); holder = context.new_page()
    holder.goto(base + '/photo/index.html'); holder.evaluate(entries)
    blocked = []

    def block(route):
        blocked.append(1); response = route.fetch()
        route.fulfill(response=response, body="CacheStorage.prototype.open = () => Promise.reject(new DOMException('full', 'QuotaExceededError'));\n" + response.text())
    context.route('**/photoOcrWorker.js', block)
    words_without = visit(context); left = holder.evaluate(entries)
    context.close()
    assert words_without == words and left == [], left
    assert blocked
    print('PASS model files kept by content, damaged ones fetched again, no storage still scans', flush=True)


def model_missing(browser):
    page = guard(browser.new_context(service_workers='block')).new_page()
    page.route('**/*.onnx', lambda route: route.abort())
    page.goto(base + '/photo/index.html')
    expect(page.locator('#photoMode')).to_be_enabled()
    page.locator('#photoMode').select_option('text')
    got, notice = scan(page, str(PHOTOS / 'flow-four-words.jpg'))
    assert not got and '未完成' in notice and '已帶入' not in notice, (got, notice)
    page.unroute('**/*.onnx')
    page.locator('#scanPhoto').click()  # the same photo, without choosing it again
    expect(page.locator(WORD)).to_have_count(4, timeout=120000)
    page.context.close()
    print('PASS a failed model download is reported, and the same photo can be tried again', flush=True)


def photo_to_exam(browser):
    words, started = ANSWERS['flow-four-words']['words'], time.time()
    page = guard(browser.new_context(service_workers='block', viewport={'width': 390, 'height': 844})).new_page()
    page.on('dialog', lambda dialog: dialog.accept())
    page.goto(base + '/tools/chinese-exam/')
    page.locator('.exam-sources [data-source=photo]').click()
    frame = page.frame_locator('iframe[title="照片匯入詞語"]')
    expect(frame.locator('#photoMode')).to_be_enabled()
    frame.locator('#photoMode').select_option('text')
    got, _ = scan(frame, str(PHOTOS / 'flow-four-words.jpg'))
    assert len(got) == 4, got
    corrected = 0
    for i, word in enumerate(words):  # what a parent does: compare with the photo, correct, tick
        if frame.locator(WORD).nth(i).input_value() != word:
            frame.locator(WORD).nth(i).fill(word); corrected += 1
        frame.locator(READING).nth(i).fill(READINGS[word])
        frame.locator('#photoCandidates input[aria-label$=" 加入詞庫"]').nth(i).check()
    # Only 天 is asked in 晴天, and only 白 in 白雲.
    frame.locator('#photoCandidates fieldset').nth(0).locator('input').nth(0).uncheck()
    frame.locator('#photoCandidates fieldset').nth(1).locator('input').nth(1).uncheck()
    frame.locator('#savePhotoWords').click()
    expect(page.locator('#words')).to_have_value('\n'.join(f'{word} {READINGS[word]}' for word in words))
    page.locator('#lesson-words-open').click()
    form = page.locator('form[data-lw-form]')
    for field in ('publisher', 'grade', 'semester'): form.locator(f'[name={field}]').select_option(LESSON[field])
    for field in ('year', 'lesson'): form.locator(f'[name={field}]').fill(LESSON[field])
    form.locator('[data-lw-preview]').click()
    form.locator('[data-lw-commit]').click()
    expect(page.locator('#lesson-words-save [data-lw-status]')).to_contain_text('已儲存')
    page.reload()
    page.locator('.exam-sources [data-source=textbook]').click()
    library = page.locator('#lesson-words-library')
    library.locator('summary').click()
    expect(library.locator('[data-lw-word]')).to_have_count(4)
    library.locator('[data-lw-use]').click()
    page.locator('#type').select_option('character')
    page.locator('#generate').click()
    pupil = page.locator('#pages .question').evaluate_all("rows => rows.map(row => [...row.querySelectorAll('.character')].map(c => c.textContent.trim() || '□').join(''))")
    assert sorted(pupil) == sorted(['晴□', '□雲', '□□', '□□']), pupil
    page.locator('#type').select_option('mixed')
    page.locator('#generate').click()
    page.locator('#answers').click()
    printed = page.locator('#pages .question').evaluate_all("""rows => rows.map(row => [...row.querySelectorAll('.character')].map(c => c.textContent).join('')
      + ' ' + [...row.querySelectorAll('.reading')].map(c => c.textContent).join(' '))""")
    assert sorted(printed) == sorted(f'{word} {READINGS[word]}' for word in words), printed
    assert not kept(page), kept(page)
    seconds = time.time() - started
    assert seconds < 600, seconds
    report['photo_to_exam'] = {'seconds': round(seconds, 1), 'corrected': corrected, 'read': got}
    page.context.close()
    print(f'PASS photo, {corrected} correction, saved, found again, printed: {seconds:.0f} s by script', flush=True)


with sync_playwright() as p:
    browser = p.webkit.launch() if args.browser == 'webkit' else p.chromium.launch(channel=None if args.browser == 'chromium' else args.browser)
    try:
        for check in (accuracy, model_missing, model_kept, photo_to_exam): check(browser)
        assert not outside, outside
        print('PASS nothing was sent anywhere and no photo was kept', flush=True)
    finally:
        report['outside'] = outside
        if args.out: Path(args.out).write_text(json.dumps(report, ensure_ascii=False, indent=1), encoding='utf-8')
        browser.close()
