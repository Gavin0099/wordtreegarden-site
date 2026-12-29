"""Exercise exam lesson ranges with synthetic catalogue data."""
import sys
from pathlib import Path
from playwright.sync_api import expect, sync_playwright
from exam_apply_selected_lesson import Exam, exam, OWN_WORDS
from lesson_last_choice import catalog_source, WORKSHEET
from r11ux_curriculum_private_helper import loopback

CHARS = '天地人日月水火山石田禾竹木林花草風雨雲星光明春夏秋冬東西南北上下左右大小多少長短高低白黑紅青魚鳥牛羊馬犬貓門車書字金土心手口耳目足'
CATALOG = {'version': 'synthetic-range-01', 'attribution': '合成測試', 'editions': [
    {'publisher': '康軒', 'grade': 1, 'lessons': [
        {'number': n, 'writing': CHARS[(n-1)*5:n*5], 'recognition': '',
         'title': f'合成{n}', 'reference': str(1234567890100+n)} for n in range(1, 13)]}]}


def main():
    site, channel = Path(sys.argv[1]).resolve(), sys.argv[2]
    source = catalog_source(site, CATALOG)
    with loopback(site) as base, sync_playwright() as p:
        browser = p.webkit.launch(timeout=60000) if channel == 'webkit' else p.chromium.launch(channel=None if channel == 'chromium' else channel, timeout=60000)
        with exam(browser, base, source) as t:
            t.page.set_viewport_size({'width': 360, 'height': 800})
            t.open()
            t.choose()
            picker = t.page.locator('#exam-picker')
            for name, numbers in [('mid', list(range(1, 7))), ('final', list(range(7, 13))), ('all', list(range(1, 13)))]:
                button = picker.locator(f'[data-range={name}]')
                button.click()
                assert picker.locator('[data-list] input:checked').evaluate_all('xs => xs.map(x => Number(x.value))') == numbers
                expect(button).to_have_attribute('aria-pressed', 'true')
            expect(t.page.locator('#type')).to_have_value('mixed')
            expect(t.page.locator('#limit')).to_have_value('30')
            picker.locator('[data-list] input').first.uncheck()
            expect(picker.locator('[data-range=all]')).to_have_attribute('aria-pressed', 'false')
            picker.locator('[data-range=all]').focus()
            picker.locator('[data-range=all]').press('Enter')
            t.generate()
            expect(t.page.locator('#status')).to_contain_text('30 題')
            assert t.page.locator('#pages .questions li').count() == 30
            assert t.page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        with exam(browser, base, source) as t:
            t.open()
            t.words.fill(OWN_WORDS)
            t.choose()
            t.page.locator('[data-range=mid]').click()
            t.generate()
            expect(t.words).to_have_value(OWN_WORDS)
            assert len(t.dialogs) == 1
        with browser.new_context(service_workers='block') as context:
            from lesson_last_choice import use_catalog
            use_catalog(context, source)
            page = context.new_page()
            page.goto(base + WORKSHEET)
            page.locator('[data-source=textbook]').first.click()
            expect(page.locator('[data-field=publisher] option', has_text='康軒')).to_have_count(1)
            page.locator('[data-field=publisher]').select_option('康軒')
            page.locator('[data-field=grade]').select_option('1')
            assert page.locator('[data-range]').count() == 0
        browser.close()
    print('PASS exam lesson ranges')


if __name__ == '__main__':
    main()
