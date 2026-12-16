"""Local-only browser regression for phonetic fallback and manual override."""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from r11ux_curriculum_private_helper import loopback

with loopback(Path(sys.argv[1])) as url, sync_playwright() as pw:
    browser = pw.chromium.launch(channel=sys.argv[2] if len(sys.argv) > 2 else 'chrome', headless=True)
    page = browser.new_page(service_workers='block', locale='zh-TW')
    blocked = []
    def guard(route):
        if route.request.url.startswith(url + '/') or route.request.url.startswith('about:'):
            route.continue_()
        else:
            blocked.append(1); route.abort()
    page.route('**/*', guard)
    page.goto(url + '/tools/chinese-worksheet/', wait_until='networkidle')
    page.locator('#zh-input').fill('吔踮')
    expect(page.locator('#zh-generate')).to_be_enabled(timeout=20000)
    page.locator('#zh-generate').click()
    expect(page.locator('#zh-download')).to_be_enabled(timeout=30000)
    frame = page.frame_locator('.zh-page-frame').first
    expect(frame.locator('.zhuyin-missing')).to_have_count(0)
    expect(frame.locator('.tone-neutral').first).to_be_visible()
    page.locator('.zh-readings summary').click()
    page.get_by_label('第 1 字 吔 的注音').fill('ㄧㄝˋ')
    page.locator('#zh-generate').click()
    expect(page.locator('#zh-download')).to_be_enabled(timeout=30000)
    expect(page.frame_locator('.zh-page-frame').first.locator('.tone-neutral')).to_have_count(0)
    assert not blocked
    print('worksheet fallback and override passed; external requests:', len(blocked))
    page.goto(url + '/tools/chinese-exam/', wait_until='networkidle')
    # A manually supplied exam must continue to work without a catalog.
    page.locator('#words').fill('木 ㄇㄨˋ')
    page.locator('#generate').click()
    expect(page.locator('#pages .question')).to_have_count(1)
    assert not blocked
    browser.close()
