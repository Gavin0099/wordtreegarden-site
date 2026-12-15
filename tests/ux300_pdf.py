"""Observe the actual host, download and PDF. Fault injection stays on loopback."""
from io import BytesIO
from pathlib import Path
import sys

from playwright.sync_api import expect, sync_playwright
from pypdf import PdfReader
from r11ux_curriculum_private_helper import loopback


def exercise(browser, base):
    page = browser.new_page(service_workers='block', locale='zh-TW', viewport={'width': 1366, 'height': 900})
    downloads, errors = [], []
    page.on('download', lambda item: downloads.append(item))
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(base + '/tools/chinese-worksheet/?new=1')
    page.locator('.zh-sources [data-source=custom]').click()
    text = page.locator('#zh-input')
    button = page.locator('#zh-download')
    status = page.locator('.zh-status')
    generate = page.locator('#zh-generate')
    text.fill('蘋果學校朋友')
    generate.click()
    expect(button).to_be_enabled(timeout=30000)
    engine = page.frame_locator('.zh-engine')
    expect(engine.locator('#sheets-container .sheet-page')).to_have_count(1)
    page.evaluate("""() => {
        window.messages = [];
        const s=document.querySelector('.zh-status');
        new MutationObserver(()=>messages.push(s.textContent)).observe(s, {childList:true});
    }""")
    # First request fails before the inner toolbar changes state.
    page.route('**/vendor/jspdf.umd.min.js', lambda route: route.abort())
    button.click()
    expect(status).to_contain_text('這次沒能下載 PDF')
    expect(button).to_be_enabled()
    expect(text).to_have_value('蘋果學校朋友')
    assert not downloads
    page.unroute('**/vendor/jspdf.umd.min.js')
    page.evaluate('messages.length=0')
    with page.expect_download(timeout=45000) as event:
        button.evaluate('e=>{e.click();e.click()}')
    expect(status).to_contain_text('PDF 已產生')
    assert not any('未開始' in m or '失敗' in m or '沒能下載' in m for m in page.evaluate('messages'))
    pdf = PdfReader(BytesIO(event.value.path().read_bytes()))
    assert len(pdf.pages) == 1
    first = pdf.pages[0]
    assert abs(float(first.mediabox.width) - 595.28) < 2
    assert abs(float(first.mediabox.height) - 841.89) < 2
    assert len(first.images) and first.images[0].image.width > 1000
    assert len(downloads) == 1
    # Hold the real renderer, then supersede its input. No late save is allowed.
    def hold():
        page.evaluate("""() => {
            const w = document.querySelector('.zh-engine').contentWindow;
            const capture = w.html2canvas;
            window.captureReady = new Promise(resolve => { window.ready = resolve; });
            w.html2canvas = () => new Promise(resolve => {
                window.ready(); window.resume = () => { w.html2canvas = capture; resolve(w.document.createElement('canvas')); };
            });
        }""")
    hold()
    button.click()
    expect(status).to_contain_text('正在準備')
    expect(button).to_be_disabled()
    page.evaluate('captureReady')
    text.fill('木')
    page.evaluate('resume()')
    expect(button).to_be_disabled()
    generate.click()
    expect(button).to_be_enabled()
    hold()
    # Advance only the export deadline. Leave the other timers and assets real.
    page.evaluate("""() => {
        const original=window.setTimeout;
        window.setTimeout=(fn, delay, ...args) => {
            if (delay !== 90000) return original(fn,delay,...args);
            window.setTimeout=original; window.deadline=fn;
            return original(fn,delay,...args);
        };
    }""")
    button.click()
    page.evaluate('captureReady')
    page.evaluate('deadline()')
    expect(status).to_contain_text('逾時')
    expect(button).to_be_enabled()
    page.evaluate('resume()')
    page.wait_for_timeout(250)
    assert len(downloads) == 1
    expect(status).to_contain_text('逾時')
    # A platform that reports cancellation must not be treated as a download.
    page.evaluate("""() => {
        const w=document.querySelector('.zh-engine').contentWindow, real=w.exportWorksheet;
        w.exportWorksheet=async () => {w.exportWorksheet=real; throw new DOMException('cancel','AbortError')};
    }""")
    button.click()
    expect(status).to_contain_text('取消')
    with page.expect_download(timeout=45000) as retry:
        button.click()
    expect(status).to_contain_text('PDF 已產生')
    assert len(downloads) == 2 and not errors
    assert retry.value.path().stat().st_size > 1000
    page.close()


with loopback(Path(sys.argv[1])) as origin, sync_playwright() as pw:
    browser = pw.chromium.launch(channel=sys.argv[2])
    exercise(browser, origin)
    browser.close()
print('PASS worksheet PDF, failure, retry, duplicate click, stale input, timeout and cancellation')
