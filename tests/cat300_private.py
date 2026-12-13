"""Local-only integration. No export of catalog, raw text, browser state or lesson identifiers."""
import argparse
from collections import Counter
import json
from pathlib import Path

from playwright.sync_api import sync_playwright
from cat300_fresh_browser import EXPECTED, ROUTES, choose, preview
from r11ux_curriculum_private_helper import load_verified_source, loopback, separated, run_safely


def minimize(source):
    _, candidate, matched, isolated = load_verified_source(source)
    editions = []
    for e in candidate['editions']:
        lessons = []
        for lesson in e['lessons']:
            number = lesson['number']
            key = (e['academic_year'], e['publisher'], e['grade'], e['semester'], number)
            if key not in matched:
                assert key in isolated
                continue
            row = {'number': number}
            for kind in ('writing', 'recognition'):
                row[kind] = ''.join(x['character'] for x in lesson['characters'] if x['kind'] == kind)
            assert len(row['writing'] + row['recognition']) == len(lesson['characters'])
            lessons.append(row)
        editions.append({'publisher': e['publisher'], 'grade': e['grade'], 'lessons': lessons})
    assert Counter(e['publisher'] for e in editions for _ in e['lessons']) == EXPECTED
    return {'attribution': '隔離驗證，未公開', 'version': 'private-test', 'editions': editions}


def exercise(browser, base, site, catalog, tool):
    # Interception exists only in this context, never in the site or public probe.
    source = (site / 'lesson-catalog.js').read_text('utf8')
    marker = 'const INCLUDED = null;'
    assert source.count(marker) == 1
    module = source.replace(marker, 'const INCLUDED = ' + json.dumps(catalog) + ';')
    external, errors = [], []

    def route_request(route):
        if route.request.url == base + '/lesson-catalog.js':
            route.fulfill(content_type='text/javascript', body=module, headers={'Cache-Control': 'no-store'})
        elif route.request.url.startswith(base + '/'):
            route.continue_()
        else:
            external.append(True)
            route.abort()

    route, selector = ROUTES[tool]
    counts = Counter()
    warnings = Counter()
    with browser.new_context(locale='zh-TW', viewport={'width': 390, 'height': 844},
                             service_workers='block', accept_downloads=False) as ctx:
        ctx.route('**/*', route_request)
        page = ctx.new_page()
        page.set_default_timeout(6000)
        page.on('dialog', lambda d: d.accept())
        page.on('pageerror', lambda e: errors.append(True))
        page.goto(base + route, wait_until='networkidle')
        picker = page.locator(selector)
        for edition in catalog['editions']:
            publisher = edition['publisher']
            boxes = choose(picker, publisher, edition['grade'])
            ids = boxes.evaluate_all('els=>els.map(el=>Number(el.value))')
            rows = {row['number']: row for row in edition['lessons']}
            assert sorted(rows) == sorted(ids)
            for i, number in enumerate(ids):
                preview(page, picker, tool, boxes.nth(i), rows[number])
                if tool == 'worksheet' and '筆順資料' in page.locator('.zh-warning').inner_text():
                    warnings['lesson_with_stroke_warning'] += 1
                counts[publisher] += 1
            print(tool, sum(counts.values()), 'previews', flush=True)
        assert not external and not errors
        assert not page.evaluate("""() => Object.keys(localStorage).some(
            k=>k.startsWith('edu-r11p-workbook') || k.startsWith('edu-r11p-curricula'))""")
    return {'counts': dict(counts), 'warnings': dict(warnings), 'outbound': 0, 'page_errors': 0}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--directory', required=True, type=Path)
    parser.add_argument('--source', required=True, type=Path)
    parser.add_argument('--receipt', required=True, type=Path)
    parser.add_argument('--tool', choices=ROUTES, required=True)
    args = parser.parse_args()
    separated(args.source, args.directory, args.receipt)
    catalog = minimize(args.source)
    with loopback(args.directory) as base, sync_playwright() as p:
        browser = p.chromium.launch(channel='chrome')
        result = exercise(browser, base, args.directory, catalog, args.tool)
        result.update(tool=args.tool, scope='private_intercept_only', browser=browser.version,
                      public_eligible=False, excluded=8, rights='UNRESOLVED')
        browser.close()
    assert result['counts'] == EXPECTED
    args.receipt.write_text(json.dumps(result, indent=2, ensure_ascii=False) + '\n', encoding='utf8')


if __name__ == '__main__':
    run_safely(main)
