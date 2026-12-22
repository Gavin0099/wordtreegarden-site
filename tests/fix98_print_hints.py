import sys
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from io import BytesIO
from pathlib import Path
from playwright.sync_api import sync_playwright
from pypdf import PdfReader

SELECTOR = "[data-pwa-install], [data-inapp-browser-hint], [data-inapp-print-hint]"
IOS = "Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 Version/16.0 Mobile/15E148 Safari/604.1"

def main(directory, channel):
    handler = partial(SimpleHTTPRequestHandler, directory=str(Path(directory).resolve()))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch(channel=channel)
                for suffix in ("", " Line/13.0", " FBAN/FBIOS FBAV/400", " Instagram 300"):
                    context = browser.new_context(user_agent=IOS + suffix, viewport={"width": 390, "height": 844})
                    page = context.new_page()
                    page.goto(f"http://127.0.0.1:{server.server_port}/tools/english-story-exam/", wait_until="domcontentloaded")
                    hint = page.locator(SELECTOR)
                    assert hint.count() and hint.first.is_visible(), suffix
                    for answers in (False, True):
                        page.locator("#story-with-answers").set_checked(answers)
                        page.emulate_media(media="print")
                        assert not hint.first.is_visible(), suffix
                        pdf = page.pdf(prefer_css_page_size=True)
                        pages = PdfReader(BytesIO(pdf)).pages
                        assert len(pages) == (2 if answers else 1), (suffix, answers, len(pages))
                        assert "\u7b54\u6848\u8207\u89e3\u6790" not in pages[0].extract_text()
                        if answers: assert "\u7b54\u6848\u8207\u89e3\u6790" in pages[1].extract_text()
                        hint.evaluate_all("nodes => nodes.forEach(n => n.remove())")
                        baseline = PdfReader(BytesIO(page.pdf(prefer_css_page_size=True))).pages
                        assert len(pages) == len(baseline), suffix
                        page.emulate_media(media="screen")
                        page.reload(wait_until="domcontentloaded")
                    context.close()
                for route in ("tools/chinese-worksheet/", "tools/chinese-exam/", "tools/english-dictation/", "reading/crosswalk/"):
                    context = browser.new_context(user_agent=IOS)
                    page = context.new_page()
                    page.goto(f"http://127.0.0.1:{server.server_port}/{route}", wait_until="domcontentloaded")
                    hint = page.locator(SELECTOR)
                    assert hint.first.is_visible(), route
                    page.emulate_media(media="print")
                    assert not hint.first.is_visible(), route
                    context.close()
                browser.close()
        finally:
            server.shutdown()
            thread.join()

if __name__ == "__main__": main(*sys.argv[1:])

