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


def check_practice(page, picker, tool, width, evidence):
    courses = page.evaluate("""async () => (await import('/lesson-catalog.js')).includedCourses()
        .filter(c => c.academicYear === 114 && c.semester === 2 && c.original)""")
    assert len(courses) == 18
    assert len({(c['publisher'], c['grade']) for c in courses}) == 18
    pairs = []
    for c in courses:
        for lesson in c['lessons']:
            assert lesson['title'] and lesson['titleSource'].startswith(
                'https://pedia.cloud.edu.tw/Bookmark/TCollection?TextNameId=')
            pairs.append([lesson['titleSource'].split('=')[-1], lesson['title']])
            words = lesson['gardenWords']
            assert len(set(words)) == len(words) == 5
            assert ''.join(dict.fromkeys(''.join(words))) == ''.join(i['character'] for i in lesson['characters'])
    digest = sha256(json.dumps(sorted(pairs), ensure_ascii=False, separators=(',', ':')).encode()).hexdigest()
    assert len(pairs) == 195 and digest == 'f0c2f9e59046984e265c4ef5a4dc390741b5f1116b19ae04010189c5bebbc123'
    for publisher, count in {'康軒': 65, '南一': 66, '翰林': 64}.items():
        assert sum(len(c['lessons']) for c in courses if c['publisher'] == publisher) == count
        for grade in range(1, 7):
            for key, value in [('publisher', publisher), ('year', '114'), ('grade', str(grade)), ('semester', '2')]:
                picker.locator(f'[data-field={key}]').select_option(value)
            expect(picker.locator('[data-field=edition]')).to_be_hidden()
            group, = [c for c in courses if c['publisher'] == publisher and c['grade'] == grade]
            labels = picker.locator('[data-list] label').all_text_contents()
            assert labels == [f"第 {row['number']} 課｜{row['title']}" for row in group['lessons']]
            if grade != 2:
                continue
            first = group['lessons'][0]
            picker.locator('[data-list] input').first.check()
            expect(picker.locator('[data-selection-context]')).to_contain_text(first['title'])
            expect(picker.locator('[data-origin]')).to_contain_text('字樹')
            expect(picker.locator('[data-garden-list] input')).to_have_count(5)
            picker.locator('[data-all-words]').click()
            expect(picker.locator('[data-garden-list] input:checked')).to_have_count(5)
            if evidence and publisher == '康軒':
                picker.screenshot(path=evidence / f'{tool}-{width}-114.png')
            picker.locator('[data-apply]').click()
            expect(picker.locator('[data-result]')).to_contain_text('已帶入', timeout=30000)
            words = first['gardenWords']
            if tool == 'worksheet':
                assert page.locator('#zh-input').input_value().splitlines() == words
                page.locator('#zh-generate').click()
                expect(page.locator('#zh-download')).to_be_enabled(timeout=45000)
                expect(page.frame_locator('[data-zh-preview] iframe').locator('.sheet-page').first).to_be_visible()
                assert '沒有可用筆順' not in page.locator('.zh-warning').inner_text()
            else:
                rows = [line.split() for line in page.locator('#words').input_value().splitlines()]
                assert [r[0] for r in rows] == words and all(len(r) == 3 for r in rows)
                page.locator('#type').select_option('zhuyin')
                page.locator('#generate').click()
                expect(page.locator('#pages .question')).to_have_count(5)
                for part in ('child', 'answers'):
                    page.locator('#'+part).click()
                    assert ''.join(page.locator('#pages .word .character').all_text_contents()) == ''.join(words)
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            page.get_by_role('button', name='修改選課', exact=True).click()
    assert page.evaluate("localStorage.getItem('edu-r11p-workbook-1151-v1') === null")
    print(f'PASS 114-2 {tool} {width}: 195 linked topics, 975 original word exercises, no file import',flush=True)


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
            return includedCourses().filter(c => c.academicYear === 115 && c.semester === 1).map(c => [c.publisher, c.grade, c.lessons.map(row => {
                const chars = kind => row.characters.filter(x => x.kind === kind)
                    .map(x => x.character).join('');
                return [row.number, chars('writing'), chars('recognition')];
            })]);
        }""")
        rows = sorted([pub, g, n, w, r] for pub, g, lessons in courses for n, w, r in lessons)
        raw = json.dumps(rows, ensure_ascii=False, separators=(',', ':')).encode()
        assert len(courses) == 18 and sha256(raw).hexdigest() == REFERENCE
        if tool == 'exam' and width == 1366:
            missing = page.evaluate("""async rows => {
                const { findLessonStory } = await import('/context-exam-lesson-stories.js');
                return rows.flatMap(([publisher, grade, lessonNumber, writing, recognition]) => {
                    const story = findLessonStory({ publisher, academicYear: 115, grade, semester: 1, lessonNumber });
                    const text = story?.paragraphs.join('') ?? '';
                    const absent = [...new Set(writing + recognition)].filter(char => !text.includes(char));
                    return absent.length ? [[publisher, grade, lessonNumber, absent.join('')]] : [];
                });
            }""", rows)
            assert not missing, f'Original lesson stories missing target characters: {missing}'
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
        check_practice(page, picker, tool, width, evidence)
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
