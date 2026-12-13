"""CI exercises the inclusion path with artificial data that never enters a build."""
from pathlib import Path
import sys

from playwright.sync_api import sync_playwright

from cat300_fresh_browser import PUBLISHERS, ROUTES
from cat300_private import exercise
from r11ux_curriculum_private_helper import loopback


def main():
    site = Path(sys.argv[1])
    fixture = {'attribution': '合成測試', 'version': 'synthetic', 'editions': [
        {'publisher': name, 'grade': 2, 'lessons': [
            {'number': 1, 'writing': '木', 'recognition': '雨'},
            {'number': 2, 'writing': '踮', 'recognition': '吔'}]}
        for name in PUBLISHERS]}
    with loopback(site) as base, sync_playwright() as p:
        browser = p.chromium.launch(channel=sys.argv[2])
        for tool in ROUTES:
            result = exercise(browser, base, site, fixture, tool)
            assert result['counts'] == dict.fromkeys(PUBLISHERS, 2)
        browser.close()
    print('Synthetic picker integration only. Not public curriculum evidence.')


if __name__ == '__main__':
    main()
