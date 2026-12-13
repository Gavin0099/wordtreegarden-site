"""Verify workbook decoding in an offline local browser; never print private data."""
import argparse
import json
from hashlib import sha256
from pathlib import Path
from playwright.sync_api import sync_playwright
from r11ux_curriculum_private_helper import load_verified_source, loopback, run_safely


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--source', type=Path, required=True)
    parser.add_argument('--parser', type=Path, required=True)
    args = parser.parse_args()
    raw, candidate, matched, excluded = load_verified_source(args.source, args.parser)
    root = Path(__file__).resolve().parents[1] / 'edu-hub' / 'site'
    expected = {}
    for edition in candidate['editions']:
        for lesson in edition['lessons']:
            key = (edition['academic_year'], edition['publisher'], edition['grade'], edition['semester'], lesson['number'])
            if key in matched:
                expected[key] = [(item['character'], item['kind']) for item in lesson['characters']]
    with loopback(root) as base, sync_playwright() as p:
        browser = p.chromium.launch(channel='chrome', headless=True)
        page = browser.new_page()
        page.route('**/*', lambda route: route.continue_() if route.request.url.startswith(base + '/') else route.abort())
        page.goto(base + '/lesson-workbook.js')
        page.evaluate("document.body.innerHTML = '<input type=file>'")
        page.locator('input').set_input_files({'name': '115上114下學期生字表_大腦與語言實驗室_20260723.xlsx', 'mimeType': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'buffer': raw['sinica-20260723.xlsx']})
        courses = page.evaluate("async () => (await import('/lesson-workbook.js')).readLessonWorkbook(document.querySelector('input').files[0])")
        actual = {}
        for course in courses:
            assert course['sourceVersion'] == candidate['source']['sha256']
            for lesson in course['lessons']:
                key = (course['academicYear'], course['publisher'], course['grade'], course['semester'], lesson['number'])
                actual[key] = [(item['character'], item['kind']) for item in lesson['characters']]
        assert len(courses) == 36 and not actual.keys() & excluded
        assert {key: row for key, row in actual.items() if key[0] == 115} == expected
        # Independent 114-2 Pedia comparison, both character classes and lesson coordinates.
        verified = sorted([publisher, grade, number,
                           ''.join(sorted(char for char, kind in chars if kind == 'writing')),
                           ''.join(sorted(char for char, kind in chars if kind == 'recognition'))]
                          for (year, publisher, grade, semester, number), chars in actual.items()
                          if (year, semester) == (114, 2))
        digest = sha256(json.dumps(verified, ensure_ascii=False, separators=(',', ':')).encode()).hexdigest()
        assert len(verified) == 195 and digest == '7acea1b53dcbc6b5a5c93b400c177285fcb62bb80d32a9093b8239e90e172b0b'
        page.locator('input').set_input_files({'name': 'renamed.xlsx', 'mimeType': 'application/octet-stream', 'buffer': raw['sinica-20260723.xlsx']})
        renamed = page.evaluate("async () => (await import('/lesson-workbook.js')).readLessonWorkbook(document.querySelector('input').files[0])")
        assert len(renamed) == 36 and all(a['sourceVersion'] == b['sourceVersion'] and a['lessons'] == b['lessons'] for a, b in zip(courses, renamed))
        corrupt = bytearray(raw['sinica-20260723.xlsx'])
        corrupt[len(corrupt) // 2] ^= 1
        page.locator('input').set_input_files({'name': 'renamed.xlsx', 'mimeType': 'application/octet-stream', 'buffer': bytes(corrupt)})
        assert page.evaluate("async () => { try { await (await import('/lesson-workbook.js')).readLessonWorkbook(document.querySelector('input').files[0]); return false; } catch { return true; } }")
        browser.close()
    print('PASS courses=36 matched=389 excluded=21 official_name=accepted renamed=accepted corrupted=rejected')

if __name__ == '__main__':
    run_safely(main)
