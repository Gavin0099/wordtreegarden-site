"""Exercise the embedded worksheet's deferred PDF dependencies locally."""
import argparse
import io
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from pypdf import PdfReader

parser = argparse.ArgumentParser()
parser.add_argument('--directory', type=Path, required=True)
args = parser.parse_args()

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args): pass

server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(args.directory.resolve())))
threading.Thread(target=server.serve_forever, daemon=True).start()
base = f'http://127.0.0.1:{server.server_port}'
try:
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome')
        page = browser.new_page(service_workers='block', accept_downloads=True)
        seen = []
        page.on('request', lambda request: seen.append(request.url))
        page.goto(base + '/zh-worksheet/embedded.html?local=1')
        assert not any('html2canvas' in url or 'jspdf' in url for url in seen)
        page.locator('#characters').fill('山水日月')
        page.locator('#generateBtn').click()
        expect(page.locator('.sheet-page')).to_have_count(1, timeout=30000)
        assert not any('html2canvas' in url or 'jspdf' in url for url in seen)
        page.route('**/vendor/jspdf.umd.min.js', lambda route: route.abort())
        dialogs = []
        page.on('dialog', lambda dialog: (dialogs.append(dialog.message), dialog.accept()))
        page.locator('#worksheetPdf').click()
        page.wait_for_timeout(500)
        assert dialogs and '失敗' in dialogs[-1]
        assert page.locator('#characters').input_value() == '山水日月'
        page.unroute('**/vendor/jspdf.umd.min.js')
        with page.expect_download(timeout=60000) as download:
            page.locator('#worksheetPdf').click()
        assert len(PdfReader(io.BytesIO(download.value.path().read_bytes())).pages) == 1
        assert page.locator('#characters').input_value() == '山水日月'
        count = page.evaluate('Object.keys(WORKSHEET_STROKE_INDEX.counts).length')
        page.goto(base + '/zh-worksheet/index.html?local=1')
        assert page.evaluate('Object.keys(WORKSHEET_STROKE_INDEX.counts).length') == count == 3017
        mobile = browser.new_page(user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1', viewport={'width':375,'height':667})
        mobile_requests = []
        mobile.on('request', lambda request: mobile_requests.append(request.url))
        mobile.add_init_script('window.print = () => { document.body.setAttribute("data-print-called", "yes"); }')
        mobile.goto(base + '/zh-worksheet/embedded.html?local=1')
        mobile.locator('#characters').fill('山水日月')
        mobile.locator('#generateBtn').click()
        expect(mobile.locator('.sheet-page')).to_have_count(1, timeout=30000)
        mobile.locator('#worksheetPrint').click()
        expect(mobile.locator('body')).to_have_attribute('data-print-called', 'yes', timeout=30000)
        assert not any('html2canvas' in url or 'jspdf' in url for url in mobile_requests)
        print('PASS: deferred dependencies, failure/retry, preserved input, A4 PDF, mobile print, 3017 glyphs')
        browser.close()
finally:
    server.shutdown()
    server.server_close()
