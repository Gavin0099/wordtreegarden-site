"""Local-only CAT-UX browser comparison. Never use private inputs on a remote origin."""

import argparse
import json
import re
from pathlib import Path
from r11ux_curriculum_private_helper import loopback, run_safely
from playwright.sync_api import sync_playwright, expect
from pypdf import PdfReader


def choose(picker, year, pub, grade, term, lesson):
    for k, v in zip(['publisher', 'year', 'grade', 'semester'], [pub, year, grade, term]):
        picker.locator(f'[data-field={k}]').select_option(str(v))
    picker.locator(f'[data-list] input[value="{lesson}"]').check()


def check(browser, root, width, out, workbook, expected, baseline=False):
    sample = expected[(114, 2, "康軒", 2, 1)]
    title = re.split('[：:]', sample['title'], maxsplit=1)[1].strip()
    out.mkdir(exist_ok=True, parents=True)
    with loopback(root) as base, browser.new_context(
        viewport={'width': width, 'height': 745}, locale='zh-TW'
    ) as c:
        c.set_default_timeout(12000)
        c.route(
            "**/*",
            lambda r: (
                r.continue_() if r.request.url.startswith((base + '/', "blob:", "data:")) else r.abort()
            ),
        )
        p = c.new_page()
        errors = []
        p.on('pageerror', lambda e: errors.append(str(e)[:95]))
        p.on('dialog', lambda d: d.accept())
        before = baseline
        if not before:
            p.goto(base + '/workbench/?materials=1#curriculum-management')
            p.locator('[data-workbook-consent]').check()
            p.locator('[data-workbook-file]').set_input_files(workbook)
            expect(p.locator('[data-workbook-status]')).to_contain_text('已核對', timeout=18000)
            if width == 375:
                allcourses = p.evaluate(
                    """async()=> (await import('/lesson-catalog.js')).readImportedLessonCatalog().courses"""
                )
                assert len(allcourses) == 36
                got = set()
                for course in allcourses:
                    for l in course['lessons']:
                        coord = (
                            course['academicYear'],
                            course['semester'],
                            course['publisher'],
                            course['grade'],
                            l['number'],
                        )
                        assert coord not in got
                        got.add(coord)
                        row = expected[coord]
                        for role in ['writing', 'recognition']:
                            assert sorted(row[role]) == sorted(
                                i['character'] for i in l['characters'] if i['kind'] == role
                            )
                        assert l['title'] == re.split('[：:]', row['title'], maxsplit=1)[1].strip()
                        assert l['titleSource'] == row['url']
                        assert l['pediaWords'] == [
                            w for w in row['pediaWords'] if re.fullmatch(r'[\u3400-\u9fff]{2,6}', w)
                        ]
                assert got == set(expected) and len(got) == 389
                print(
                    '36 groups, 389 × two categories, lesson titles, URL and Pedia words match', flush=True
                )
        for kind, route, sel in [
            ('worksheet', '/tools/chinese-worksheet/?source=textbook', '.zh-picker'),
            ('exam', '/tools/chinese-exam/', '#exam-picker'),
        ]:
            p.goto(base + route)
            picker = p.locator(sel)
            expect(picker.locator('[data-filters]')).to_be_visible(timeout=13000)
            choose(picker, 115, '康軒', 2, 1, 1)
            if before:
                picker.screenshot(path=out / f'before-{kind}-{width}.png')
                continue
            expect(picker.locator('[data-selection-context]')).not_to_contain_text('待確認')
            expect(picker.locator('[data-unavailable]')).to_be_visible()
            assert picker.locator('[data-field=semester] option[value="2"]').evaluate(
                '(e)=>e.disabled'
            ), picker.locator('[data-field=semester]').inner_html()
            picker.locator('[data-apply]').click()
            expect(picker.locator('[data-result]')).to_contain_text('已帶入')
            editor = p.locator('#words' if kind == 'exam' else '#zh-input')
            assert editor.input_value().strip()
            picker.locator('[data-field=year]').select_option('114')
            expect(editor).to_have_value('')
            expect(picker.locator('[data-selection-context]')).to_be_hidden()
            choose(picker, 114, '康軒', 2, 2, 1)
            expect(picker.locator('[data-selection-context]')).to_contain_text(title)
            assert picker.locator('[data-list] input').count() == 11
            assert not picker.locator('[data-list] input[value="11"]').count()
            expect(picker.locator('[data-status]')).to_contain_text('部分')
            assert p.evaluate('document.documentElement.scrollWidth <= innerWidth')
            picker.screenshot(path=out / f'after-{kind}-{width}.png')
            picker.locator('[data-extensions] summary').click()
            for key in ['pedia', 'extension']:
                assert picker.locator(f'[data-{key}-list] input').count() > 0
                picker.locator(f'[data-{key}-list] input').first.check()
            words = picker.locator('[data-extensions] label:has(input:checked)').all_text_contents()
            assert len(words) == 2
            picker.locator('[data-extensions]').screenshot(path=out / f'words-{kind}-{width}.png')
            picker.locator('[data-apply]').click()
            expect(picker.locator('[data-result]')).to_contain_text('已帶入')
            assert not errors
            assert [line.split()[0] for line in editor.input_value().splitlines()] == words
            if kind == 'worksheet':
                p.locator('#zh-generate').click()
                expect(p.locator('#zh-download')).to_be_enabled(timeout=30000)
                with p.expect_download(timeout=45000) as wait:
                    p.locator('#zh-download').click()
                pdf = out / f'worksheet-{width}.pdf'
                wait.value.save_as(pdf)
                expect(p.locator('.zh-status')).to_contain_text('PDF 已產生')
                assert len(PdfReader(pdf).pages) == 1
            else:
                p.locator('#type').select_option('zhuyin')
                p.locator('#generate').click()
                expect(p.locator('#pages .question')).to_have_count(2)
                for part in ['child', 'answers']:
                    p.locator('#' + part).click()
                    assert ''.join(p.locator('#pages .word .character').all_text_contents()) == ''.join(
                        words
                    )
                    pdf = out / f'{part}-{width}.pdf'
                    p.pdf(path=pdf, format='A4', prefer_css_page_size=True, print_background=True)
                    assert len(PdfReader(pdf).pages) == 1
            editor.fill('木')
            picker.locator('[data-field=year]').select_option('115')
            expect(editor).to_have_value('木')
            assert not errors, errors
            p.reload()
            expect(picker.locator('[data-field=publisher] option')).not_to_have_count(1)
            choose(picker, 114, '康軒', 2, 2, 1)
            expect(picker.locator('[data-selection-context]')).to_contain_text(title)
            print(width, kind, 'reopened OK', flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for key in ('directory', 'workbook', 'comparison', 'evidence'):
        parser.add_argument('--' + key, type=Path, required=True)
    parser.add_argument('--baseline', type=Path)
    args = parser.parse_args()
    evidence = args.evidence.resolve()
    if any((p / '.git').exists() for p in (evidence, *evidence.parents)):
        raise ValueError('Store PDF and screen captures outside Git')
    ref = json.loads(args.comparison.read_text('utf-8'))
    expected = {
        (x['year'], x['semester'], x['publisher'], x['grade'], x['number']): x for x in ref if x['match']
    }
    assert len(expected) == 389
    with sync_playwright() as w:
        browser = w.chromium.launch(channel='chrome')
        for width in (375, 1366):
            if args.baseline:
                check(browser, args.baseline, width, evidence, args.workbook, expected, True)
            check(browser, args.directory, width, evidence, args.workbook, expected)
        browser.close()


if __name__ == '__main__':
    run_safely(main)
