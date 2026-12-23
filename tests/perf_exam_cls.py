"""Cold mobile CLS for the exam and worksheet, using loopback-only fixtures."""
import argparse
import json
import statistics
from pathlib import Path

from playwright.sync_api import expect, sync_playwright
from r11ux_curriculum_private_helper import loopback
from ux300_cur_picker import fixture_catalog, restrict_to_loopback
from ux300_cur_wave3 import FAMILY

EXAM = '/tools/chinese-exam/'
WORKSHEET = '/tools/chinese-worksheet/'
LIMIT = 0.02
RETURNING = json.dumps({
    'version': 1, 'publisher': '康軒', 'academicYear': 115, 'grade': 2, 'semester': 1,
    'editionId': 'included:[115,"康軒",2,1,"test-115"]', 'catalogId': 'test-115',
    'lessons': [1], 'contentKind': 'writing', 'savedDate': '2026-12-22'})

OBSERVE_SHIFTS = """() => {
    window.layoutShifts = [];
    const record = entries => {
        for (const entry of entries) {
            if (entry.hadRecentInput) continue;
            window.layoutShifts.push({
                time: entry.startTime, value: entry.value,
                sources: entry.sources.map(({node, previousRect, currentRect}) => ({
                    node: node?.id || node?.getAttribute?.('class') || node?.nodeName,
                    from: [previousRect.x, previousRect.y], to: [currentRect.x, currentRect.y],
                })),
            });
        }
    };
    const observer = new PerformanceObserver(list => record(list.getEntries()));
    observer.observe({type: 'layout-shift', buffered: true});
    window.readShifts = () => { record(observer.takeRecords()); return window.layoutShifts; };
}"""


def cls(shifts):
    """Return the largest session window, with times in milliseconds."""
    best = score = 0
    start = previous = None
    for entry in sorted(shifts, key=lambda item: item['time']):
        now = entry['time']
        if previous is None or now - previous >= 1000 or now - start > 5000:
            start, score = now, 0
        previous = now
        score += entry['value']
        best = max(best, score)
    return best


def measure(browser, base, path, height, scenario, catalog):
    with browser.new_context(viewport={'width': 390, 'height': height}, service_workers='block') as context:
        restrict_to_loopback(context, base)
        # Published builds enable photo input, which adds a fourth source button.
        context.route('**/photo-capability.js', lambda route: route.fulfill(
            content_type='text/javascript', body='export const photoAvailable = true;'))
        if scenario != 'public':
            context.route('**/lesson-catalog.js', lambda route: route.fulfill(
                content_type='text/javascript', body=catalog))
        if scenario == 'child':
            context.add_init_script(FAMILY + ";window.switchFamily(['synthetic', 'child']);")
        if scenario == 'returning':
            context.add_init_script(
                f"localStorage.setItem('edu-lesson-last-choice-v1:guest', {json.dumps(RETURNING)})")
        page = context.new_page()
        page.add_init_script(f'({OBSERVE_SHIFTS})();')
        cdp = context.new_cdp_session(page)
        cdp.send('Network.enable')
        cdp.send('Network.setCacheDisabled', {'cacheDisabled': True})
        cdp.send('Network.emulateNetworkConditions', {
            'offline': False, 'latency': 150,
            'downloadThroughput': 200 * 1024, 'uploadThroughput': 200 * 1024,
        })
        cdp.send('Emulation.setCPUThrottlingRate', {'rate': 4})
        page.goto(base + path, wait_until='load', timeout=60_000)
        if path == EXAM:
            ready = '#exam-picker [data-empty-actions]' if scenario == 'public' else '#exam-picker [data-filters]'
            page.locator(ready).wait_for(state='visible')
            if scenario == 'child':
                scope = page.evaluate('''async () => {
                    await window.EduFamilyLearning.ready;
                    return window.EduFamilyLearning.readToolScope();
                }''')
                assert scope['status'] == 'valid' and scope['identityKey'].startswith('child:')
        if scenario == 'returning':
            page.locator('[data-last-choice]').wait_for(state='visible')
        page.wait_for_timeout(1000)
        return page.evaluate('''() => ({
            shifts: readShifts(),
            pickerHeight: document.querySelector('#exam-picker')?.offsetHeight,
        })''')


def check_failure(browser, base):
    for script in ('lesson-picker.js', 'lesson-catalog.js'):
        with browser.new_context(viewport={'width': 390, 'height': 844}, service_workers='block') as context:
            restrict_to_loopback(context, base)
            page = context.new_page()
            held = []
            page.route(f'**/{script}', lambda route: held.append(route))
            with page.expect_request(f'**/{script}'):
                page.goto(base + EXAM, wait_until='domcontentloaded')
            placeholder = page.locator('.exam-picker-placeholder')
            expect(placeholder).to_be_visible()
            expect(page.locator('#words')).to_be_visible()
            assert placeholder.evaluate('(node) => node.offsetHeight') > 0
            assert len(held) == 1, script
            held[0].abort()
            expect(placeholder).to_be_hidden()
            if script == 'lesson-picker.js':
                expect(page.locator('#exam-picker')).to_be_hidden()
                assert page.locator('.exam-picker-disclosure').evaluate('(node) => node.offsetHeight') == 0
            else:
                expect(page.locator('#exam-picker [data-catalog-retry]')).to_be_visible()
            print(f'PASS {script} failure removes the placeholder', flush=True)


def check_source_switch(browser, base):
    """Leaving the textbook source while it loads must not strand the placeholder."""
    with browser.new_context(viewport={'width': 390, 'height': 844}, service_workers='block') as context:
        restrict_to_loopback(context, base)
        page = context.new_page()
        held = []
        page.route('**/lesson-picker.js', lambda route: held.append(route))
        with page.expect_request('**/lesson-picker.js'):
            page.goto(base + EXAM, wait_until='domcontentloaded')
        placeholder = page.locator('.exam-picker-placeholder')
        expect(placeholder).to_be_visible()
        page.locator('[data-source=custom]').click()
        expect(placeholder).to_be_hidden()
        held[0].continue_()
        page.locator('[data-source=textbook]').click()
        expect(page.locator('#exam-picker .lesson-picker')).to_be_visible()
        expect(placeholder).to_be_hidden()
        print('PASS switching source while loading hides the placeholder', flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('directory', type=Path)
    parser.add_argument('channel', default='chromium', nargs='?')
    parser.add_argument('--heights', type=int, nargs='+', default=[664, 844])
    args = parser.parse_args()
    catalog = fixture_catalog(args.directory)
    failures = []
    with loopback(args.directory) as base, sync_playwright() as pw:
        browser = pw.chromium.launch(**({'channel': args.channel} if args.channel != 'chromium' else {}))
        for height in args.heights:
            for path, scenario in ((EXAM, 'included'), (WORKSHEET, 'included'),
                                   (EXAM, 'public'), (EXAM, 'child'),
                                   (EXAM, 'returning'), (WORKSHEET, 'returning')):
                values = []
                for run in range(1, 4):
                    result = measure(browser, base, path, height, scenario, catalog)
                    score = cls(result['shifts'])
                    values.append(score)
                    print(f'390x{height} {path} {scenario} #{run}: CLS={score:.6f} '
                          f'picker={result["pickerHeight"]} {result["shifts"]}', flush=True)
                median = statistics.median(values)
                print(f'median 390x{height} {path} {scenario}: {median:.6f}', flush=True)
                exceeds_limit = median >= LIMIT if path == EXAM or scenario == 'returning' else median != 0
                if exceeds_limit:
                    failures.append((height, path, scenario, median))
        if not failures:
            check_failure(browser, base)
            check_source_switch(browser, base)
        browser.close()
    if failures:
        raise AssertionError(f'CLS threshold exceeded: {failures}')


if __name__ == '__main__':
    main()
