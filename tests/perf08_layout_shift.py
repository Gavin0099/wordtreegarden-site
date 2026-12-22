import sys, threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args): pass

server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(Path(sys.argv[1]).resolve())))
threading.Thread(target=server.serve_forever, daemon=True).start()
try:
    with sync_playwright() as p:
        browser = p.chromium.launch(channel=sys.argv[2], headless=True)
        for width, height in [(390, 844), (1280, 800)]:
            for path in ('/reading/library/', '/tools/chinese-exam/'):
                page = browser.new_page(viewport={'width': width, 'height': height})
                page.add_init_script("""window.shifts=[]; new PerformanceObserver(list => { for (const e of list.getEntries()) if (!e.hadRecentInput) window.shifts.push({value:e.value,sources:e.sources.map(s => s.node && (s.node.id || s.node.className || s.node.tagName))}); }).observe({type:'layout-shift',buffered:true});""")
                cdp = page.context.new_cdp_session(page)
                cdp.send('Network.enable')
                cdp.send('Network.emulateNetworkConditions', {'offline': False, 'latency': 150, 'downloadThroughput': 200 * 1024, 'uploadThroughput': 200 * 1024})
                page.goto(f'http://127.0.0.1:{server.server_port}{path}', wait_until='load', timeout=120000)
                page.wait_for_timeout(1000)
                shifts = page.evaluate('window.shifts')
                cls = sum(x['value'] for x in shifts)
                print(width, path, cls, shifts, flush=True)
                if path == '/reading/library/': assert cls < 0.02, cls
                page.close()
            page = browser.new_page(java_script_enabled=False)
            page.goto(f'http://127.0.0.1:{server.server_port}/reading/library/')
            assert not page.locator('.library-filters').first.is_visible()
            assert not page.locator('.library-topic').is_visible()
            assert not page.locator('.library-search').is_visible()
            links = page.locator('#library-result .lesson-card a')
            assert links.count() > 0
            for link in links.all():
                assert link.is_visible() and link.get_attribute('href')
            page.close()
        browser.close()
finally:
    server.shutdown()
