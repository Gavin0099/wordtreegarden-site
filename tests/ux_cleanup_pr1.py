"""Focused browser regression for the PR 1 parent-facing cleanup."""
import sys
from pathlib import Path
from playwright.sync_api import expect, sync_playwright
from r11ux_curriculum_private_helper import loopback

with loopback(Path(sys.argv[1])) as base, sync_playwright() as pw:
    browser = pw.chromium.launch(channel=sys.argv[2] if len(sys.argv) > 2 else 'chrome', headless=True)
    for width in (390, 1440):
        page = browser.new_page(viewport={'width': width, 'height': 900}, locale='zh-TW')
        page.goto(base + '/reading/low-story/')
        page.locator('#story').focus()
        layout = page.evaluate('''() => {
          const box = s => document.querySelector(s).getBoundingClientRect();
          const artEl = document.querySelector('.hero-art');
          const imgReady = artEl.tagName !== 'IMG' || (artEl.complete && artEl.naturalWidth > 0);
          return {hero: box('.hero').bottom, art: box('.hero-art').bottom,
                  story: box('.story').top, imgReady, overflow: document.documentElement.scrollWidth > innerWidth};
        }''')
        assert layout['imgReady'] and layout['art'] < layout['hero'] and layout['story'] - layout['hero'] >= 12 and not layout['overflow'], layout
        while page.locator('#story-next').is_visible(): page.locator('#story-next').click()
        page.locator('#story-questions').click()
        q = page.locator('.question:visible').first
        bounds = q.evaluate('''q => {
          const box = s => q.querySelector(s).getBoundingClientRect();
          return {choices:box('.choices').bottom, checkTop:box('[data-check]').top,
                  checkBottom:box('[data-check]').bottom, nav:box('.question-nav').top,
                  overflow:document.documentElement.scrollWidth > innerWidth};
        }''')
        assert bounds['checkTop'] - bounds['choices'] >= 10 and bounds['nav'] - bounds['checkBottom'] >= 10 and not bounds['overflow'], bounds
        page.goto(base + '/resources/')
        expect(page.get_by_text('國字課次查詢')).to_have_count(0)
        page.goto(base + '/tools/chinese-worksheet/?new=1')
        readings = page.locator('details.zh-readings')
        expect(readings).not_to_have_attribute('open', '')
        page.locator('#zh-input').fill('行')
        expect(readings.locator('input').first).to_be_hidden()
        readings.locator('summary').focus()
        page.keyboard.press('Enter')
        expect(readings.locator('input').first).to_be_visible()
        readings.locator('input').first.fill('ㄏㄤˊ')
        expect(readings.locator('input').first).to_have_value('ㄏㄤˊ')
        advanced = page.locator('details.zh-advanced')
        expect(advanced).not_to_have_attribute('open', '')
        expect(advanced.locator('.zh-fallback')).to_have_count(1)
        expect(advanced.locator('.zh-fallback')).to_be_hidden()
        expect(page.locator('.zh-actions .zh-fallback')).to_have_count(0)
        advanced.locator('summary').focus()
        page.keyboard.press('Enter')
        expect(advanced.locator('.zh-fallback')).to_be_visible()
        page.close()
    browser.close()
    print('PASS PR 1 cleanup at 390px and 1440px')
