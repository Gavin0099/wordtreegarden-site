"""The photo word bank under trouble: two tabs at once, other years and publishers, full storage, other data.

Usage: python tests/lesson_words_gaps_e2e.py <hub> chrome|chromium|webkit
"""
import functools, http.server, json, sys, threading
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

ROOT, CHANNEL = sys.argv[1:3]
BANK = 'wordtree.teacher.guest.v1:write_practice_vocabulary_v2'
BASE_META = {'publisher': '康軒', 'grade': '3', 'semester': '2', 'year': '115', 'lesson': '2'}
SETS = {
    'first': {'晴天': 'ㄑㄧㄥˊ ㄊㄧㄢ', '白雲': 'ㄅㄞˊ ㄩㄣˊ'},
    'second': {'下雨': 'ㄒㄧㄚˋ ㄩˇ', '彩虹': 'ㄘㄞˇ ㄏㄨㄥˊ'},
    'third': {'森林': 'ㄙㄣ ㄌㄧㄣˊ'},
}
OTHER = {'edu-r11p-parent-lessons-v1': json.dumps([{'publisher': '康軒', 'academicYear': 115, 'grade': 3, 'semester': 2, 'number': 2, 'writing': '木', 'recognition': '水'}], ensure_ascii=False),
         'edu-retest-bank-v1:guest': '{"schema":1,"items":[]}', 'unrelated': 'kept'}


class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_): pass


class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 128  # the default of 5 refuses some of a page's parallel module requests


server = Server(('127.0.0.1', 0), functools.partial(Handler, directory=ROOT))
threading.Thread(target=server.serve_forever, daemon=True).start()
base = f'http://127.0.0.1:{server.server_port}'
outside = []


def context_for(browser, storage=None, script=None):
    context = browser.new_context(service_workers='block', viewport={'width': 390, 'height': 844})
    context.set_default_timeout(8000)
    chosen = {}

    def handle(route):
        url = urlsplit(route.request.url)
        if url.hostname != '127.0.0.1' or route.request.method != 'GET':
            outside.append(route.request.url)
            return route.abort()
        if url.path == '/photo-capability.js':
            return route.fulfill(content_type='text/javascript', body='export const photoAvailable = true;')
        if url.path == '/photo/index.html':
            return route.fulfill(content_type='text/html', body='<!doctype html><meta charset="utf-8"><button>帶入</button><script>'
                'document.querySelector("button").onclick = () => parent.postMessage({type:"photo-apply", id:1, entries:JSON.parse(parent.name)}, location.origin)</script>')
        route.continue_()
    context.route('**/*', handle)
    if script: context.add_init_script(script)
    page = context.new_page()
    page.goto(base + '/robots.txt')
    if storage: page.evaluate('items => Object.entries(items).forEach(([k, v]) => localStorage.setItem(k, v))', storage)
    page.close()
    return context


def exam(context):
    page = context.new_page()
    page.on('dialog', lambda dialog: dialog.accept())
    page.goto(base + '/tools/chinese-exam/')
    return page


def ready_to_save(page, words, **changes):
    """Bring the words in as confirmed photo words and stop before the save button."""
    entries = [{'word': w, 'pronunciation': r.split(), 'blanks': [1, 2]} for w, r in words.items()]
    page.evaluate('entries => { window.name = JSON.stringify(entries); }', entries)
    page.locator('.exam-sources [data-source=photo]').click()
    page.frame_locator('iframe[title="照片匯入詞語"]').get_by_role('button', name='帶入').click()
    expect(page.locator('#words')).to_have_value('\n'.join(f'{w} {r}' for w, r in words.items()))
    page.locator('#lesson-words-open').click()
    form, meta = page.locator('form[data-lw-form]'), {**BASE_META, **changes}
    for field in ('publisher', 'grade', 'semester'): form.locator(f'[name={field}]').select_option(meta[field])
    for field in ('year', 'lesson'): form.locator(f'[name={field}]').fill(meta[field])
    form.locator('[data-lw-preview]').click()
    expect(form.locator('[data-lw-row]')).to_have_count(len(words))
    return form.locator('[data-lw-commit]')


def saved(page): expect(page.locator('#lesson-words-save [data-lw-status]')).to_contain_text('已儲存')
def bank(page): return json.loads(page.evaluate('key => localStorage.getItem(key)', BANK) or '{"books":[],"words":[]}')
def everything(page): return page.evaluate('() => Object.fromEntries(Object.keys(localStorage).map(k => [k, localStorage.getItem(k)]))')


def two_tabs(browser):
    context = context_for(browser)
    pages = [exam(context), exam(context)]
    buttons = [ready_to_save(page, SETS[name]) for page, name in zip(pages, ('first', 'second'))]
    # Hold the bank's lock so that both tabs are really waiting for it at the same moment.
    holder = context.new_page()
    holder.goto(base + '/robots.txt')
    pages[0].evaluate("""() => { window.seen = []; const ask = navigator.locks.request.bind(navigator.locks);
      navigator.locks.request = (name, ...rest) => { window.seen.push(name); return ask(name, ...rest); }; }""")
    buttons[0].click()
    saved(pages[0])
    name = pages[0].evaluate('() => window.seen[0]')
    assert name, 'the save did not use a lock'
    third = ready_to_save(pages[0], SETS['third'])
    holder.evaluate("""name => new Promise(started => navigator.locks.request(name, () => { started(); return new Promise(free => { window.free = free; }); }))""", name)
    third.click(no_wait_after=True)
    buttons[1].click(no_wait_after=True)
    # Both tabs must be queued for the lock before it is let go.
    holder.evaluate("""async name => { for (let i = 0; i < 400; i++) {
      if ((await navigator.locks.query()).pending.filter(lock => lock.name === name).length === 2) return;
      await new Promise(wait => setTimeout(wait, 20)); }
      throw new Error('the two saves did not both wait for the lock'); }""", name)
    assert {w['word'] for w in bank(holder)['words']} == set(SETS['first']), 'a tab wrote without waiting for the lock'
    holder.evaluate('() => window.free()')
    holder.evaluate("""([key, count]) => new Promise((done, fail) => { const end = Date.now() + 8000, look = () =>
      JSON.parse(localStorage.getItem(key)).words.length >= count ? done() : Date.now() > end ? fail(new Error('words missing')) : setTimeout(look, 20); look(); })""",
      [BANK, sum(map(len, SETS.values()))])
    for page in pages: saved(page)
    data = bank(pages[0])
    assert sorted(w['word'] for w in data['words']) == sorted([*SETS['first'], *SETS['second'], *SETS['third']]), data['words']
    assert len(data['books']) == 1, 'one book for one course'
    context.close()
    print('PASS two tabs saving at the same moment keep all words, once, in one book', flush=True)


def courses(browser):
    context = context_for(browser)
    page = exam(context)
    places = [('115 學年度', 'first', {}), ('114 學年度', 'second', {'year': '114'}), ('南一', 'third', {'publisher': '南一'})]
    for _, name, changes in places:
        ready_to_save(page, SETS[name], **changes).click()
        saved(page)
    page.reload()
    page.locator('.exam-sources [data-source=textbook]').click()
    library = page.locator('#lesson-words-library')
    library.locator('summary').click()
    choice = library.locator('[data-lw-lesson]')
    labels = choice.locator('option').all_inner_texts()
    assert len(labels) == 3, labels
    for label, name, changes in places:
        option = next(x for x in labels if label in x and changes.get('publisher', '康軒') in x)
        choice.select_option(label=option)
        expect(library.locator('[data-lw-word]')).to_have_count(len(SETS[name]))
        library.locator('[data-lw-use]').click()
        expect(page.locator('#words')).to_have_value('\n'.join(f'{w} {r}' for w, r in SETS[name].items()))
    context.close()
    print('PASS each year and publisher gives only its own words', flush=True)


def full_storage(browser):
    context = context_for(browser, OTHER, """(() => { const write = Storage.prototype.setItem;
      Storage.prototype.setItem = function (key, value) {
        if (window.storageFull && key.startsWith('wordtree.teacher.guest.v1:')) throw new DOMException('full', 'QuotaExceededError');
        return write.call(this, key, value); }; })()""")
    page = exam(context)
    before = everything(page)
    page.evaluate('() => { window.storageFull = true; }')
    commit = ready_to_save(page, SETS['first'])
    commit.click()
    status = page.locator('#lesson-words-save [data-lw-status]')
    expect(status).to_contain_text('沒有儲存')
    assert '已儲存' not in status.inner_text() and bank(page)['words'] == []
    page.evaluate('() => { window.storageFull = false; }')
    commit.click()  # the same form, nothing typed again
    saved(page)
    assert [w['word'] for w in bank(page)['words']] == list(SETS['first'])
    after = everything(page)
    changed = {key for key in {**before, **after} if before.get(key) != after.get(key)}
    assert changed == {BANK}, ('only the word bank may change', changed)
    context.close()
    print('PASS a full browser keeps the form, the next try saves once, and no other data changes', flush=True)


with sync_playwright() as p:
    browser = p.webkit.launch() if CHANNEL == 'webkit' else p.chromium.launch(channel=None if CHANNEL == 'chromium' else CHANNEL)
    try:
        for check in (two_tabs, courses, full_storage): check(browser)
        assert not outside, outside
        print('PASS nothing left this computer', flush=True)
    finally:
        browser.close()
