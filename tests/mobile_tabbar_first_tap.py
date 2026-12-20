"""The first tap on a button near the bottom edge must work while a field is focused.

The phone tab bar hides while a text field has focus. Tapping a button where the
bar sits blurs the field first; the bar must not reappear under the finger before
the click lands. Usage: mobile_tabbar_first_tap.py <site> [chromium|webkit].
"""
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright, expect
from r11ux_curriculum_private_helper import loopback

engine = sys.argv[2] if len(sys.argv) > 2 else 'chromium'


def context_mode(page):
    page.locator('[data-exam-mode=context]').click()
    page.locator('#ctx-targets-input').fill('長、長大')
    page.locator('#ctx-title').fill('小樹')
    page.locator('#ctx-article').fill('小樹長大了，枝葉很長。')
    if not page.locator('#ctx-occurrence-editor').evaluate('e => e.open'):
        page.locator('#ctx-occurrence-summary').click()
    page.locator('#ctx-occurrences input:not([type=checkbox])').nth(2).fill('ㄓㄤˇ')
    return '#ctx-generate', lambda: expect(page.locator('#print')).to_be_enabled()


def word_mode(page):
    page.locator('#exam-example').click()
    page.locator('#words').focus()
    return '#generate', lambda: expect(page.locator('#print')).to_be_enabled()


with loopback(Path(sys.argv[1]).resolve()) as base, sync_playwright() as pw:
    browser = pw.webkit.launch() if engine == 'webkit' else pw.chromium.launch(channel=engine)
    for width, height in ((375, 812), (390, 844)):
        for setup in (context_mode, word_mode):
            context = browser.new_context(viewport={'width': width, 'height': height}, is_mobile=engine != 'webkit',
                                          has_touch=True, service_workers='block')
            page = context.new_page()
            page.goto(base + '/tools/chinese-exam/')
            button, generated = setup(page)
            expect(page.locator('.mobile-tabbar')).to_be_hidden()
            page.evaluate("window.clicks = []; addEventListener('click', e => clicks.push(e.target.closest('[id]')?.id || e.target.tagName), true)")
            # Put the button where the hidden tab bar would reappear.
            page.evaluate("""selector => { const r = document.querySelector(selector).getBoundingClientRect();
                scrollBy(0, r.top + r.height / 2 - (innerHeight - 28)); }""", button)
            box = page.locator(button).bounding_box()
            assert box['y'] + box['height'] / 2 > height - 57, (setup.__name__, box)
            page.mouse.click(box['x'] + box['width'] / 2, box['y'] + box['height'] / 2)
            assert page.evaluate('clicks') == [button[1:]], (engine, width, setup.__name__, page.evaluate('clicks'))
            generated()
            page.evaluate('document.activeElement.blur()')
            expect(page.locator('.mobile-tabbar')).to_be_visible()
            context.close()
    browser.close()
print(f'PASS first tap near the phone tab bar ({engine})')
