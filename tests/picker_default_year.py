"""The newest school year is preselected, older years stay selectable and are not silently replaced."""
import json
import sys
from pathlib import Path
from playwright.sync_api import expect, sync_playwright
from r11ux_curriculum_private_helper import loopback

site = Path(sys.argv[1]).resolve()
channel = sys.argv[2] if len(sys.argv) > 2 else 'chromium'
textbook = [{'number': 1, 'writing': '木', 'recognition': '水', 'title': '樹木', 'reference': '1234567890123'}]
practice = [{'number': 3, 'title': '花園', 'reference': '1234567890125', 'recognition': '',
             'words': ['花園', '園丁', '丁字', '字形', '形象'], 'writing': '花園丁字形象'}]
editions = [edition for publisher in ('康軒', '南一') for edition in (
    {'publisher': publisher, 'grade': 2, 'lessons': textbook},
    {'publisher': publisher, 'year': 114, 'semester': 2, 'practice': True, 'grade': 2, 'lessons': practice})]
editions.append({'publisher': '翰林', 'grade': 2, 'lessons': textbook})
source = (site / 'lesson-catalog.js').read_text(encoding='utf-8')
assert source.count('const INCLUDED = null;') == 1
source = source.replace('const INCLUDED = null;', 'const INCLUDED = ' + json.dumps(
    {'version': 'test-115', 'attribution': '合成教材', 'editions': editions}) + ';')

with loopback(site) as base, sync_playwright() as pw:
    browser = pw.chromium.launch(**({'channel': channel} if channel != 'chromium' else {}))
    for path in ('/tools/chinese-exam/', '/tools/chinese-worksheet/'):
        context = browser.new_context(service_workers='block', viewport={'width': 390, 'height': 664})
        context.route('**/*', lambda route: route.continue_() if route.request.url.startswith(base + '/') else route.abort())
        context.route('**/lesson-catalog.js', lambda route: route.fulfill(content_type='text/javascript', body=source))
        page = context.new_page()
        page.goto(base + path)
        page.locator('[data-source=textbook]').first.click()
        field = lambda name: page.locator(f'[data-field={name}]').first
        expect(field('publisher').locator('option')).to_have_count(4)
        assert field('year').input_value() == ''
        # Publisher and grade are enough: year and semester follow.
        field('publisher').select_option('康軒')
        expect(field('year')).to_have_value('115')
        assert field('year').locator('option').evaluate_all('o => o.map(x => x.value)') == ['', '115', '114']
        assert field('grade').locator('option').evaluate_all('o => o.map(x => x.value)') == ['', '2']
        expect(field('semester')).to_have_value('1')
        expect(page.locator('[data-list] input[value="1"]').first).to_be_visible()
        assert '暫不提供' not in page.locator('[data-status]').first.inner_text()
        # An older year is one choice away and survives a publisher change.
        field('year').select_option('114')
        expect(field('semester')).to_have_value('2')
        expect(page.locator('[data-list] input[value="3"]').first).to_be_visible()
        # Lessons 1 and 2 are not in this edition: the list says so instead of just being short.
        expect(page.locator('[data-status]').first).to_contain_text('第 1、2 課還沒有練習詞，暫不提供')
        field('publisher').select_option('南一')
        expect(field('year')).to_have_value('114')
        expect(page.locator('[data-list] input:checked')).to_have_count(0)
        # A publisher without that year falls back to what it has.
        field('publisher').select_option('翰林')
        expect(field('year')).to_have_value('115')
        context.close()
    browser.close()
print('PASS newest school year preselected; older year selectable and kept')
