"""Synthetic homophone paper and lazy reading data checks."""
import functools
import http.server
import sys
import threading
from playwright.sync_api import expect, sync_playwright

ROOT, CHANNEL = sys.argv[1], sys.argv[2]
class Handler(http.server.SimpleHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    def log_message(self, *args):
        pass
class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 128
server = Server(('127.0.0.1', 0), functools.partial(Handler, directory=ROOT))
threading.Thread(target=server.serve_forever, daemon=True).start()
with sync_playwright() as p:
    browser = p.webkit.launch(timeout=60000) if CHANNEL == 'webkit' else p.chromium.launch(channel=None if CHANNEL == 'chromium' else CHANNEL, timeout=60000)
    page = browser.new_context(service_workers='block').new_page()
    requests = []
    page.on('request', lambda r: requests.append(r.url))
    page.goto(f'http://127.0.0.1:{server.server_port}/tools/chinese-exam/?source=custom')
    words, status, questions = page.locator('#words'), page.locator('#status'), page.locator('#pages .question')
    words.fill('天 ㄊㄧㄢ\n地 ㄉㄧˋ')
    page.locator('#generate').click()
    expect(questions).to_have_count(2)
    assert not any('homophone-phrases.js' in url for url in requests)
    text = '力 ㄌㄧˋ\n麗 ㄌㄧˋ\n天 ㄊㄧㄢ'
    words.fill(text)
    page.locator('#type').select_option('character')
    page.locator('#generate').click()
    expect(questions).to_have_count(3, timeout=30000)
    expect(words).to_have_value(text)
    expect(status).to_contain_text('「力、麗」讀音相同')
    child = questions.all_text_contents()
    assert not any(c in ''.join(child) for c in '力麗天'), child
    page.locator('#answers').click()
    assert all(c in ''.join(questions.all_text_contents()) for c in '力麗天')
    words.fill('力 ㄌㄧˋ\n麗 ㄌㄧˋ\n立 ㄌㄧˋ')
    page.locator('#type').select_option('mixed')
    page.locator('#generate').click()
    expect(questions).to_have_count(3)
    # Mixed papers already keep these apart by showing the characters, so nothing is replaced.
    expect(status).not_to_contain_text('讀音相同')
    page.locator('#type').select_option('character')
    page.locator('#generate').click()
    expect(status).to_contain_text('「力、麗、立」')
    assert sum('homophone-phrases.js' in url for url in requests) == 1, 'the table is loaded once'
    page.locator('#type').select_option('zhuyin')
    page.locator('#generate').click()
    expect(questions).to_have_count(3)
    expect(status).not_to_contain_text('讀音相同')
    words.fill('權利 ㄑㄩㄢˊ ㄌㄧˋ\n權力 ㄑㄩㄢˊ ㄌㄧˋ')
    page.locator('#type').select_option('character')
    page.locator('#generate').click()
    expect(status).to_contain_text('可能相同')
    words.fill('利 ㄌㄧˋ\n例 ㄌㄧˋ')
    page.locator('#generate').click()
    expect(status).to_contain_text('可能相同')
    retry = browser.new_context(service_workers='block').new_page()
    attempts = []
    def refuse_once(route):
        attempts.append(route.request.url)
        if len(attempts) == 1:
            route.abort()
        else:
            route.continue_()
    retry.route('**/homophone-phrases.js*', refuse_once)
    retry.goto(f'http://127.0.0.1:{server.server_port}/tools/chinese-exam/?source=custom')
    retry.locator('#words').fill(text)
    retry.locator('#type').select_option('character')
    retry.locator('#generate').click()
    expect(retry.locator('#status')).to_contain_text('可能相同')
    retry.locator('#generate').click()
    expect(retry.locator('#pages .question')).to_have_count(3)
    assert len(attempts) == 2 and attempts[0] != attempts[1]
    stale = browser.new_context(service_workers='block').new_page()
    def edit_during_load(route):
        stale.locator('#words').fill('山 ㄕㄢ')
        route.continue_()
    stale.route('**/homophone-phrases.js*', edit_during_load)
    stale.goto(f'http://127.0.0.1:{server.server_port}/tools/chinese-exam/?source=custom')
    stale.locator('#words').fill(text)
    stale.locator('#type').select_option('character')
    stale.locator('#generate').click()
    expect(stale.locator('#words')).to_have_value('山 ㄕㄢ')
    expect(stale.locator('#pages .question')).to_have_count(0)
    stale.locator('#generate').click()
    expect(stale.locator('#pages .question')).to_have_count(1)
    # The words are still on their way when the parent edits and presses again.
    slow = browser.new_context(service_workers='block').new_page()
    held = []
    slow.route('**/homophone-phrases.js*', lambda route: held.append(route))
    slow.goto(f'http://127.0.0.1:{server.server_port}/tools/chinese-exam/?source=custom')
    slow.locator('#words').fill(text)
    slow.locator('#type').select_option('character')
    slow.locator('#generate').click()
    expect(slow.locator('#status')).to_contain_text('正在把同音的字')
    slow.locator('#words').fill('山 ㄕㄢ')
    slow.locator('#generate').click()
    expect(slow.locator('#pages .question')).to_have_count(1)
    assert len(held) == 1
    held[0].continue_()
    slow.wait_for_timeout(500)
    expect(slow.locator('#pages .question')).to_have_count(1)
    browser.close()
server.shutdown()
print('PASS homophone phrases', CHANNEL)
