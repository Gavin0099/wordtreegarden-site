"""CUR-01 browser baseline. Pass a built hub directory containing the family catalog."""
import argparse
import hashlib
from pathlib import Path
import re
import unicodedata
from urllib.request import urlopen

from playwright.sync_api import expect, sync_playwright
from r11ux_curriculum_private_helper import loopback
from ux300_cur_picker import restrict_to_loopback


FILTERS = dict(publisher='康軒', year='115', grade='2', semester='1')
OUT = Path(__file__).resolve().parents[1] / 'artifacts/ux300-cur/cur05-06-after'


def use_baseline_catalog(page, directory):
    """Use only the pinned release's INCLUDED data with the current local loader."""
    url = 'https://wordtreegarden.com/lesson-catalog.js'
    with urlopen(url, timeout=20) as response:
        raw = response.read()
    digest = '43bc098c2b558aba89d0ded5321e0a9a51b13554a0d7f3659967910349b0a4fd'
    if hashlib.sha256(raw).hexdigest() != digest:
        raise ValueError('Deployed catalog changed. Supply a local family build instead.')
    marker = 'const INCLUDED = null;'
    declaration = next(line for line in raw.decode('utf-8').splitlines() if line.startswith('const INCLUDED = '))
    local = (directory / 'lesson-catalog.js').read_text(encoding='utf-8')
    if local.count(marker) != 1:
        raise ValueError('--baseline-catalog expects a plain hub build')
    page.route('**/lesson-catalog.js', lambda route: route.fulfill(
        content_type='application/javascript', body=local.replace(marker, declaration)))


def snapshot(page, filename):
    page.screenshot(path=OUT / filename, full_page=True, animations='disabled')


def select_lesson(picker):
    for field, value in FILTERS.items():
        picker.locator(f'[data-field="{field}"]').select_option(value)
    box = picker.locator('[data-list] input[value="9"]')
    title = box.locator('..').inner_text().split('｜', 1)[1].strip()
    assert unicodedata.normalize('NFKC', title) == '大象有多重?', title
    box.check()
    picker.locator('[data-kind]').select_option('writing')
    text = ''.join(re.findall(r'[\u3400-\u9fff]', picker.locator('[data-writing]').inner_text()))
    assert text, 'Source lesson has no writing characters'
    return title, text


def exercise(page, base, target, failures):
    page.goto(base + '/workbench/#curriculum-management')
    manager = page.locator('#curriculum-manager')
    expect(manager.locator('[data-field="publisher"] option', has_text='康軒')).to_have_count(1)
    if target == 'worksheet':
        if manager.get_by_text('進階教材管理', exact=True).is_visible():
            failures.append('一般教材頁仍顯示進階教材管理')
    title, writing = select_lesson(manager)
    edition = manager.locator('[data-field="edition"]').input_value()
    manager.locator(f'[data-apply="{target}"]').click()
    page.wait_for_url(base + f'/tools/chinese-{target}/')
    is_sheet = target == 'worksheet'
    picker = page.locator('.zh-picker' if is_sheet else '#exam-picker')
    expect(picker.locator('[data-field="publisher"] option', has_text='康軒')).to_have_count(1)
    editor = page.locator('#zh-input' if is_sheet else '#words')
    expect(editor).to_have_value(re.compile(r'.+'), timeout=20000)
    raw = editor.input_value()
    actual = raw if is_sheet else ''.join(line.split()[0] for line in raw.splitlines())
    assert actual == writing, (target, writing, raw)
    payload = page.evaluate('window.cur01Transfer')
    assert payload and payload['selection']['text'] == writing and payload['target'] == target, payload
    filters = {key: picker.locator(f'[data-field="{key}"]').input_value() for key in FILTERS}
    checked = picker.locator('[data-list] input:checked').evaluate_all('(items) => items.map(i=>i.value)')
    expect(page.locator('.lesson-summary')).to_contain_text(title)
    snapshot(page, f'{target}-restored.png')
    expected = dict(publisher='康軒', academicYear=115, grade=2, semester=1,
                    lessons=[dict(number=9, title=title)], contentKind='writing', editionId=edition, sourceType='textbook')
    mismatches = [key for key, value in expected.items() if payload['selection'].get(key) != value]
    if payload.get('version') != 2 or mismatches:
        failures.append(f'{target} V{payload.get("version")} 教材契約缺漏或不符 {mismatches}')
    if filters != FILTERS or checked != ['9']:
        failures.append(f'{target} 選課未還原 {filters}, checked={checked}')


def main():
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument('directory', type=Path)
    args.add_argument('--baseline-catalog', action='store_true', help='Replay the pinned release data on a plain hub build')
    args.add_argument('--channel', default='chrome')
    options = args.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    failures = []
    with loopback(options.directory.resolve()) as base, sync_playwright() as pw:
        browser = pw.chromium.launch(channel=options.channel)
        page = browser.new_page(service_workers='block', locale='zh-TW', viewport={'width': 1280, 'height': 900})
        external = restrict_to_loopback(page.context, base)
        if options.baseline_catalog:
            use_baseline_catalog(page, options.directory)
        page.goto(base + '/tools/chinese-curriculum/')
        expect(page.locator('#curriculum-course')).to_have_count(1)
        # Observe the real value before the destination consumes and removes it.
        page.add_init_script(r"""for (const key of Object.keys(sessionStorage)) {
          if (/^edu-lesson-tool-transfer-v\d+$/.test(key)) {
            window.cur01Transfer = JSON.parse(sessionStorage.getItem(key));
          }
        }""")
        for target in ('worksheet', 'exam'):
            exercise(page, base, target, failures)
        assert not external, external
        browser.close()
    assert not failures, '\n' + '\n'.join(failures)
    print('PASS specified 115-1 lesson, V2 selection and editor content in both tools')


if __name__ == '__main__':
    main()
