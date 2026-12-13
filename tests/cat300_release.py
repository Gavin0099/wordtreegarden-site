"""Read the unmodified family site in four clean profiles, without storage setup."""
import argparse
from contextlib import nullcontext
from hashlib import sha256
import json
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from cat300_fresh_browser import EXPECTED, ROUTES, choose, preview
from r11ux_curriculum_private_helper import loopback

# Independent comparison against the agreed lesson sets (not derived from the served site).
REFERENCE = 'd4899ff6a7e7fae56d8393f8714b0aad80749633a697158f019777b651b8d19f'


def check(browser, base, tool, width, evidence):
    path, selector = ROUTES[tool]
    with browser.new_context(viewport={'width': width, 'height': 812}, locale='zh-TW') as ctx:
        page = ctx.new_page()
        page.on('dialog', lambda d: d.accept())
        response = page.goto(base + path, wait_until='domcontentloaded', timeout=45000)
        assert response.ok and page.url.startswith(base + '/')
        picker = page.locator(selector)
        expect(picker.locator('[data-filters]')).to_be_visible(timeout=30000)
        expect(picker.locator('[data-quick-start]')).to_be_hidden()
        expect(picker.locator('[data-term-note]')).to_be_visible()
        courses = page.evaluate("""async () => {
            const {includedCourses} = await import('/lesson-catalog.js');
            return includedCourses().map(c => [c.publisher, c.grade, c.lessons.map(row => {
                const chars = kind => row.characters.filter(x => x.kind === kind)
                    .map(x => x.character).join('');
                return [row.number, chars('writing'), chars('recognition')];
            })]);
        }""")
        rows = sorted([pub, g, n, w, r] for pub, g, lessons in courses for n, w, r in lessons)
        raw = json.dumps(rows, ensure_ascii=False, separators=(',', ':')).encode()
        assert len(courses) == 18 and sha256(raw).hexdigest() == REFERENCE
        for publisher, count in EXPECTED.items():
            assert sum(row[0] == publisher for row in rows) == count
            for grade in range(1, 7):
                group = [row for row in rows if row[:2] == [publisher, grade]]
                boxes = choose(picker, publisher, grade)
                ids = boxes.evaluate_all('els => els.map(el => Number(el.value))')
                assert ids and ids == [row[2] for row in group]
                if grade == 2:
                    if evidence and publisher == '康軒':
                        picker.evaluate("p => p.scrollIntoView({block:'start'})")
                        page.screenshot(path=evidence / f'{tool}-{width}.png')
                    index = ids.index(6)
                    _, _, _, writing, recognition = group[index]
                    preview(page, picker, tool, boxes.nth(index),
                            {'writing': writing, 'recognition': recognition})
                    if evidence:
                        target = '[data-zh-preview]' if tool == 'worksheet' else '#pages'
                        page.locator(target).first.scroll_into_view_if_needed()
                        page.screenshot(path=evidence / f'{tool}-{width}-preview.png')
        print(f'PASS {tool} {width}: 194 lesson identities and categories, three lesson 6 outputs',
              flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument('--directory', type=Path)
    source.add_argument('--url', choices=('https://wordtreegarden.com',))
    parser.add_argument('--channel', default='chrome')
    parser.add_argument('--evidence', type=Path)
    args = parser.parse_args()
    if args.evidence:
        args.evidence.mkdir(parents=True, exist_ok=True)
    server = loopback(args.directory) if args.directory else nullcontext(args.url)
    with server as origin, sync_playwright() as pw:
        browser = pw.chromium.launch(channel=args.channel)
        for tool in ROUTES:
            for width in (375, 1366):
                check(browser, origin, tool, width, args.evidence)
        browser.close()
