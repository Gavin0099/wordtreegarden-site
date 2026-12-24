"""Wave B navigation, worksheet revision, print, download and handoff checks."""

from io import BytesIO
from pathlib import Path
import os
import sys
from unicodedata import normalize

from playwright.sync_api import expect, sync_playwright
from pypdf import PdfReader
from pypdfium2 import PdfDocument

from r11ux_curriculum_private_helper import loopback
from ux300_cur_picker import fixture_catalog, restrict_to_loopback
from ux300_cur_wave2 import send
from ux300_cur_wave3 import FAMILY


WORKSHEET = '/tools/chinese-worksheet/'
EVIDENCE = Path(os.environ.get('WAVEB_EVIDENCE_DIR', Path(__file__).resolve().parents[1] / 'artifacts/waveb-uiux/b3-b4'))
PAPER = {'a4': (595.28, 841.89, 210, 297), 'b5': (498.90, 708.66, 176, 250)}


def source(page, value):
    expect(page.locator(f'.zh-sources [data-source="{value}"]')).to_have_attribute('aria-pressed', 'true')


def fit_action_bar(page, safe_inset=0):
    nav = page.locator('.mobile-tabbar').bounding_box()
    actions = page.locator('.zh-actions').bounding_box()
    assert abs(actions['y'] + actions['height'] - nav['y']) < 1, (nav, actions)
    assert abs(nav['y'] + nav['height'] - page.viewport_size['height']) < 1, nav
    assert nav['height'] == 57 + safe_inset, nav
    for button in page.locator('.zh-actions button').all():
        assert button.bounding_box()['height'] >= 44
    assert page.evaluate("parseFloat(getComputedStyle(document.body).paddingBottom)") >= nav['height'] + actions['height']


def mobile_navigation(browser, base):
    page = browser.new_page(viewport={'width': 375, 'height': 800}, has_touch=True)
    for width in (360, 375, 390, 768, 1440):
        page.set_viewport_size({'width': width, 'height': 800})
        for path, active in (
            ('/', '/'), (WORKSHEET, '/resources/'), ('/tools/english-dictation/', '/resources/'),
            ('/reading/library/', '/reading/library/'), ('/account/', None), ('/workbench/', '/workbench/'),
        ):
            page.goto(base + path)
            bar = page.locator('.mobile-tabbar')
            if width <= 768:
                expect(bar).to_be_visible()
                assert bar.locator('a').count() == 4
                assert all(link.bounding_box()['height'] >= 44 for link in bar.locator('a').all())
                current = bar.locator('[aria-current=page]')
                if active:
                    expect(current).to_have_attribute('href', active)
                else:
                    expect(current).to_have_count(0)
                if path == WORKSHEET:
                    fit_action_bar(page)
            else:
                expect(bar).to_be_hidden()
                if path == WORKSHEET:
                    expect(page.locator('.zh-actions')).to_have_css('position', 'static')
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), (width, path)

    page.set_viewport_size({'width': 375, 'height': 800})
    page.goto(base + '/')
    page.screenshot(path=EVIDENCE / '375-home-tabbar.png')
    for href in ('/', '/resources/', '/reading/library/', '/workbench/'):
        page.goto(base + '/')
        page.locator(f'.mobile-tabbar a[href="{href}"]').tap()
        expect(page).to_have_url(base + href)
    page.goto(base + WORKSHEET)
    editor = page.locator('#zh-input')
    editor.fill('行鬱')
    page.locator('.zh-readings summary').click()
    for field in (editor, page.locator('.zh-reading-list input').first):
        field.focus()
        expect(page.locator('.mobile-tabbar')).to_be_hidden()
        expect(page.locator('.zh-actions')).to_have_css('position', 'static')
        field.scroll_into_view_if_needed()
        expect(field).to_be_in_viewport()
        field.blur()
        expect(page.locator('.zh-actions')).to_have_css('position', 'fixed')
    fit_action_bar(page)
    page.evaluate("window.scrollTo({top: document.documentElement.scrollHeight, behavior: 'instant'})")
    footer = page.locator('.unified-footer').bounding_box()
    actions = page.locator('.zh-actions').bounding_box()
    assert footer['y'] + footer['height'] <= actions['y'], (footer, actions)
    page.emulate_media(media='print')
    expect(page.locator('.mobile-tabbar')).to_be_hidden()
    expect(page.locator('.zh-actions')).to_be_hidden()
    page.close()

    # Put a nonzero Env inset into Chromium's CSS environment.
    phone = browser.new_page(viewport={'width': 375, 'height': 800}, is_mobile=True, has_touch=True)
    cdp = phone.context.new_cdp_session(phone)
    cdp.send('Emulation.setSafeAreaInsetsOverride', {'insets': {'bottom': 34, 'bottomMax': 34}})
    phone.goto(base + WORKSHEET)
    expect(phone.locator('.mobile-tabbar')).to_have_css('padding-bottom', '34px')
    fit_action_bar(phone, 34)
    phone.close()
    print('PASS B3 widths, active tab, safe area, keyboard focus, end-of-page clearance and print hiding')


def dimensions(pdf, paper, count, tolerance):
    assert len(pdf.pages) == count, len(pdf.pages)
    measured = [(float(p.mediabox.width), float(p.mediabox.height)) for p in pdf.pages]
    for actual in measured:
        assert all(abs(a - b) <= tolerance for a, b in zip(actual, PAPER[paper][:2])), (paper, measured)
    return f'{measured[0][0]:.2f} × {measured[0][1]:.2f} pt'


def stale(page):
    expect(page.locator('.zh-page-frame')).to_have_count(0)
    expect(page.locator('#zh-download')).to_be_disabled()
    expect(page.locator('#zh-print')).to_be_disabled()


def generate(page):
    page.locator('#zh-generate').click(timeout=20000)
    expect(page.locator('#zh-download')).to_be_enabled(timeout=30000)
    expect(page.locator('#zh-print')).to_be_enabled()


def check_sheet(sheet, paper, grid, zhuyin, reading='ㄏㄤ'):
    expect(sheet).to_have_attribute('data-paper', paper)
    expect(sheet).to_have_attribute('data-grid', grid)
    expect(sheet).to_have_attribute('data-zhuyin', 'on' if zhuyin else 'off')
    box = expect(sheet.locator('.zhuyin-box').first)
    if zhuyin:
        box.to_be_visible()
        expect(sheet.locator('.zhuyin-symbols').first).to_have_text(reading)
        expect(sheet.locator('.zhuyin-tone').first).to_have_text('ˊ')
    else:
        box.to_be_hidden()
    flags = sheet.locator('.practice-cell').nth(2).evaluate("""cell => ({
        cross: getComputedStyle(cell, '::before').content !== 'none',
        secondAxis: getComputedStyle(cell, '::after').content !== 'none',
        diagonals: getComputedStyle(cell).backgroundImage.includes('linear-gradient')
    })""")
    assert flags == {'cross': grid != 'square', 'secondAxis': grid != 'square', 'diagonals': grid == 'mi'}, flags
    bounds = sheet.evaluate('el => {const box = el.getBoundingClientRect(); return [box.width, box.height]}')
    assert all(abs(px - mm * 96 / 25.4) <= 1.1 for px, mm in zip(bounds, PAPER[paper][2:])), bounds


def watch_canonical_output(engine):
    engine.eval_on_selector('body', """body => {
        window.originalSheets = [...body.querySelectorAll('.sheet-page')];
        window.pdfCaptured = [];
        const capture = window.originalCapture ??= window.html2canvas;
        window.html2canvas = (sheet, options) => {
            window.pdfCaptured.push(window.originalSheets.indexOf(sheet));
            return capture(sheet, options);
        };
        window.print = () => {
            const current = [...document.querySelectorAll('.sheet-page')];
            body.dataset.printedSheets = current.map(sheet => window.originalSheets.indexOf(sheet)).join(',');
            const root = document.documentElement.cloneNode(true);
            root.querySelectorAll('script').forEach(el => el.remove());
            root.querySelectorAll('link[href]').forEach(link => link.href = link.href);
            window.printMarkup = '<!doctype html>' + root.outerHTML;
            window.dispatchEvent(new Event('afterprint'));
        };
    }""")


def native_print(page, base, markup, paper, grid, zhuyin, count):
    # Render the exact DOM passed to window.print in a top-level Chromium print job.
    # Playwright's page.pdf API operates on a page rather than a subframe.
    job = page.context.new_page()
    url = base + '/waveb-print-fixture'
    job.route(url, lambda route: route.fulfill(content_type='text/html', body=markup))
    job.goto(url)
    job.emulate_media(media='print')
    first_sheet = job.locator('.sheet-page').first
    check_sheet(first_sheet, paper, grid, zhuyin)
    data = job.pdf(prefer_css_page_size=True, print_background=True)
    pdf = PdfReader(BytesIO(data))
    print(f'Native print {paper.upper()}: {dimensions(pdf, paper, count, 2)} ({count} pages)')
    for index, sheet in enumerate(pdf.pages):
        expected = '國字練習簿' if not index else '筆順放大圖'
        assert expected in normalize('NFKC', sheet.extract_text()).replace(' ', ''), index
    with PdfDocument(data) as document:
        bitmap = document[0].render(scale=2)
        cell_pixels(first_sheet, bitmap.to_pil(), grid)
        bitmap.close()
    job.close()


def download(page, paper, count):
    with page.expect_download(timeout=45000) as event:
        page.locator('#zh-download').click()
    pdf = PdfReader(event.value.path())
    measured = dimensions(pdf, paper, count, 0.1)
    image_keys = []
    for sheet in pdf.pages:
        drawn = [args[0] for args, op in sheet.get_contents().operations if op == b'Do']
        assert len(drawn) == 1, drawn
        image = sheet['/Resources']['/XObject'][drawn[0]]
        assert image['/Subtype'] == '/Image' and image['/Width'] > 1000, image['/Width']
        image_keys.extend(drawn)
    assert len(set(image_keys)) == count, image_keys
    return measured, pdf.pages[0].images[image_keys[0]].image


def cell_pixels(sheet, image, grid):
    left, top, width, height = sheet.locator('.practice-cell').nth(2).evaluate("""cell => {
        const box = cell.getBoundingClientRect(), sheet = cell.closest('.sheet-page').getBoundingClientRect();
        return [(box.left - sheet.left) / sheet.width, (box.top - sheet.top) / sheet.height,
                box.width / sheet.width, box.height / sheet.height];
    }""")
    gray = image.convert('L')

    def darkest(x, y, radius=3):
        x = round((left + x * width) * gray.width)
        y = round((top + y * height) * gray.height)
        return gray.crop((x-radius, y-radius, x+radius+1, y+radius+1)).getextrema()[0]

    actual = [darkest(.5, .30), darkest(.29, .29), darkest(.71, .29)]
    assert [value < 210 for value in actual] == [grid != 'square', grid == 'mi', grid == 'mi'], (grid, actual)


def worksheet_outputs(browser, base):
    # Exercise mobile UA as well as viewport so 「下載 PDF」 dispatches a file there.
    context = browser.new_context(service_workers='block', viewport={'width': 375, 'height': 800}, has_touch=True,
        user_agent='Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0 Mobile Safari/537.36')
    page = context.new_page()
    page.goto(base + WORKSHEET)
    source(page, 'custom')
    expect(page.locator('.zh-picker')).to_be_hidden()
    stale(page)
    page.locator('#zh-input').fill('行鬱')
    page.locator('.zh-readings summary').click()
    page.locator('.zh-reading-list input').first.fill('ㄏㄤˊ')
    page.locator('.zh-reading-list input').first.blur()
    page.evaluate('window.scrollTo(0, document.documentElement.scrollHeight)')
    expect(page.locator('#zh-generate')).to_be_in_viewport()
    generate(page)
    page.locator('.zh-preview').scroll_into_view_if_needed()
    page.screenshot(path=EVIDENCE / '375-worksheet-sticky.png')

    frame = page.frame_locator('.zh-engine')
    engine = page.locator('.zh-engine').element_handle().content_frame()
    rendered = frame.locator('.sheet-page').first
    preview = page.frame_locator('.zh-page-frame').locator('.sheet-page')
    check_sheet(preview, 'a4', 'tian', True)
    a4, tian_image = download(page, 'a4', 1)
    cell_pixels(rendered, tian_image, 'tian')
    # Mobile print must export a PDF and never invoke the iframe's native print.
    watch_canonical_output(engine)
    page.evaluate("() => { window.open = () => null; }")
    page.locator('#zh-print').click()
    expect(page.locator('.zh-pdf-print-fallback')).to_be_visible(timeout=100000)
    assert frame.locator('body').get_attribute('data-printed-sheets') is None
    assert engine.evaluate('window.pdfCaptured') == [0]
    context.close()

    # Repeat the canonical output checks under a desktop user agent.
    context = browser.new_context(service_workers='block', viewport={'width': 1440, 'height': 980})
    page = context.new_page()
    page.goto(base + WORKSHEET)
    page.locator('#zh-input').fill('行鬱')
    page.locator('.zh-readings summary').click()
    page.locator('.zh-reading-list input').first.fill('ㄏㄤˊ')
    page.locator('.zh-reading-list input').first.blur()
    generate(page)
    frame = page.frame_locator('.zh-engine')
    engine = page.locator('.zh-engine').element_handle().content_frame()
    rendered = frame.locator('.sheet-page').first
    preview = page.frame_locator('.zh-page-frame').locator('.sheet-page')
    download(page, 'a4', 1)
    for paper, grid, zhuyin, count in (
        ('a4', 'tian', True, 1), ('b5', 'mi', False, 2), ('b5', 'square', True, 1),
    ):
        if grid == 'mi':
            for selector, action in (
                ('#zh-grid', lambda el: el.select_option('mi')),
                ('#zh-show-zhuyin', lambda el: el.uncheck()),
                ('#zh-paper', lambda el: el.select_option('b5')),
                ('#zh-large-strokes', lambda el: el.check()),
            ):
                action(page.locator(selector))
                stale(page)
                generate(page)
            expect(page.locator('.zh-page-number')).to_contain_text('/ 2 頁')
        elif grid == 'square':
            page.locator('#zh-grid').select_option('square')
            stale(page)
            page.locator('#zh-show-zhuyin').check()
            page.locator('#zh-large-strokes').uncheck()
            generate(page)
        check_sheet(preview, paper, grid, zhuyin)
        watch_canonical_output(engine)
        page.locator('#zh-print').click()
        expect(page.locator('.zh-status')).to_contain_text('列印畫面已關閉')
        app_pages = list(range(count))
        expect(frame.locator('body')).to_have_attribute('data-printed-sheets', ','.join(map(str, app_pages)))
        markup = engine.evaluate('window.printMarkup')
        native_print(page, base, markup, paper, grid, zhuyin, count)
        size, image = download(page, paper, count)
        assert engine.evaluate('window.pdfCaptured') == app_pages
        cell_pixels(rendered, image, grid)
        print(f'Download {paper.upper()} / {grid}: {size} ({count} pages, same sheet nodes for print and PDF)')
    assert a4 == '595.28 × 841.89 pt', a4

    engine.evaluate("""() => {
        const exportSheet = window.exportWorksheet;
        delete document.body.dataset.printedSheets;
        window.exportWorksheet = (signal, action) => {
            window.latePrint = new Promise(resolve => {
                window.releasePrint = () => resolve(exportSheet(signal, action));
            }).catch(error => error.name);
            return window.latePrint;
        };
    }""")
    page.locator('#zh-print').click()
    expect(page.locator('.zh-status')).to_contain_text('正在準備列印')
    page.locator('#zh-paper').select_option('a4')
    stale(page)
    assert engine.evaluate('() => { window.releasePrint(); return window.latePrint; }') == 'AbortError'
    assert frame.locator('body').get_attribute('data-printed-sheets') is None
    context.close()


def worksheet_handoff(browser, base, directory):
    context = browser.new_context(service_workers='block', viewport={'width': 1440, 'height': 980}, locale='zh-TW')
    external = restrict_to_loopback(context, base)
    context.route('**/lesson-catalog.js', lambda route: route.fulfill(
        content_type='text/javascript', body=fixture_catalog(directory)))
    page = context.new_page()
    editor = page.locator('#zh-input')
    v1 = """() => sessionStorage.setItem('edu-lesson-tool-transfer-v1', JSON.stringify({
        version:1, target:'worksheet', scope:null, text:'行鬱', kind:'writing', createdAt:Date.now()
    }))"""
    page.goto(base + WORKSHEET)
    source(page, 'custom')
    page.locator('#zh-paper').select_option('b5')
    # Settings are written once the page has finished starting up; reload only after that.
    page.wait_for_function("() => Object.values(sessionStorage).some(value => value.includes('\"b5\"'))")
    page.reload()
    expect(page.locator('#zh-paper')).to_have_value('b5')
    source(page, 'custom')
    page.evaluate(v1)
    page.goto(base + WORKSHEET)
    source(page, 'textbook')
    expect(page.locator('.zh-source-status')).to_contain_text('舊版教材')
    expect(editor).to_have_value('行鬱')
    expect(page.locator('#zh-paper')).to_have_value('b5')
    page.reload()
    source(page, 'textbook')
    expect(editor).to_have_value('行鬱')

    send(page, base, 'worksheet', 'writing')
    expect(page.locator('.lesson-summary')).to_contain_text('第 9 課｜大象')
    source(page, 'textbook')
    expect(editor).to_have_value('象')
    expect(page.locator('#zh-paper')).to_have_value('b5')
    editor.fill('行行鬱')
    page.locator('.zh-readings summary').click()
    readings = page.locator('.zh-reading-list input')
    readings.nth(0).fill('ㄏㄤˊ')
    readings.nth(1).fill('ㄒㄧㄥˊ')
    page.locator('#zh-grid').select_option('mi')
    page.locator('#zh-show-zhuyin').uncheck()
    page.locator('#zh-large-strokes').check()

    def restored():
        expect(editor).to_have_value('行行鬱')
        expect(readings.nth(0)).to_have_value('ㄏㄤˊ')
        expect(readings.nth(1)).to_have_value('ㄒㄧㄥˊ')
        expect(page.locator('#zh-grid')).to_have_value('mi')
        expect(page.locator('#zh-paper')).to_have_value('b5')
        expect(page.locator('#zh-show-zhuyin')).not_to_be_checked()
        expect(page.locator('#zh-large-strokes')).to_be_checked()
        source(page, 'textbook')
        expect(page.locator('.lesson-summary')).to_contain_text('第 9 課｜大象')
        expect(page.locator('.zh-picker [data-list] input[value="9"]')).to_be_checked()
        stale(page)

    page.evaluate("sessionStorage.setItem('test-waveb-legacy-source', '1')")
    page.add_init_script("""() => {
        if (!sessionStorage.getItem('test-waveb-legacy-source')) return;
        sessionStorage.removeItem('test-waveb-legacy-source');
        const key = 'edu-lesson-draft-v1-worksheet';
        const draft = JSON.parse(sessionStorage.getItem(key));
        draft.data.source = 'lesson';
        sessionStorage.setItem(key, JSON.stringify(draft));
    }""")
    page.reload()
    restored()
    send(page, base, 'worksheet', 'extension')
    page.get_by_role('button', name='保留目前草稿').click()
    restored()
    page.locator('.zh-to-exam').click()
    expect(page).to_have_url(base + '/tools/chinese-exam/')
    expect(page.locator('#words')).to_have_value('行 ㄏㄤˊ\n行 ㄒㄧㄥˊ\n鬱 ㄩˋ')
    page.go_back()
    restored()
    generate(page)
    page.locator('.zh-options').scroll_into_view_if_needed()
    page.screenshot(path=EVIDENCE / '1440-worksheet-options.png')
    assert not external, external
    context.close()
    print('PASS B4 source priority, V1 and V2, scoped settings, reused readings, reload and exam round trip')


def worksheet_settings_scope(browser, base):
    page = browser.new_page()
    page.add_init_script(FAMILY)
    page.goto(base + WORKSHEET)
    expect(page.locator('.week-status')).to_be_visible()
    page.evaluate('switchFamily(["one", "A"])')
    page.locator('#zh-input').fill('鬱')
    page.locator('#zh-grid').select_option('mi')
    page.locator('#zh-paper').select_option('b5')
    page.locator('#zh-show-zhuyin').uncheck()
    page.locator('#zh-large-strokes').check()
    assert page.evaluate("JSON.parse(sessionStorage.getItem('edu-worksheet-settings-v1')).data.paper") == 'b5'
    page.evaluate('switchFamily(["one", "B"])')
    for attempt in range(2):
        expect(page.locator('#zh-input')).to_have_value('')
        expect(page.locator('#zh-grid')).to_have_value('tian')
        expect(page.locator('#zh-paper')).to_have_value('a4')
        expect(page.locator('#zh-show-zhuyin')).to_be_checked()
        expect(page.locator('#zh-large-strokes')).not_to_be_checked()
        stale(page)
        assert page.evaluate("sessionStorage.getItem('edu-worksheet-settings-v1')") is None
        if attempt == 0:
            page.reload()
    page.close()
    print('PASS B4 worksheet settings and draft isolation after switching children')


def main():
    directory = Path(sys.argv[1]).resolve()
    channel = sys.argv[2] if len(sys.argv) > 2 else 'chrome'
    EVIDENCE.mkdir(parents=True, exist_ok=True)
    with loopback(directory) as base, sync_playwright() as pw:
        browser = pw.chromium.launch(channel=channel)
        mobile_navigation(browser, base)
        worksheet_outputs(browser, base)
        worksheet_handoff(browser, base, directory)
        worksheet_settings_scope(browser, base)
        browser.close()


if __name__ == '__main__':
    main()
