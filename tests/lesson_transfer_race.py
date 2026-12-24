"""Curriculum handoff races on loopback with a synthetic catalog and identities."""
import argparse
import shutil
from collections import Counter
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import urlsplit

from playwright.sync_api import Error, expect, sync_playwright

from r11ux_curriculum_private_helper import loopback
from ux300_cur_picker import fixture_catalog
from ux300_cur_wave2 import send
from ux300_cur_wave3 import EDITOR, FAMILY, MANAGER, STATUS, TRANSFER


GUEST = """() => {
    window.EduFamilyLearning = {active: () => false, ready: new Promise(resolve => window.releaseFamily = resolve)};
    window.EduFamilySync = {getState: () => ({authenticated:false, enabled:false})};
}"""


def target_path(target):
    return '/tools/chinese-' + target + '/'


def applied(page, target):
    expect(page.locator('.lesson-summary')).to_contain_text('大象')
    expect(page.locator(EDITOR[target])).not_to_have_value('')
    assert TRANSFER not in page.evaluate('Object.keys(sessionStorage)')


def matrix(page, base, target, mode):
    if mode == 'warm':
        page.goto(base + target_path(target))
        expect(page.locator(EDITOR[target])).to_be_visible()
    if mode == 'delayed':
        page.add_init_script(f"if (location.pathname === '{target_path(target)}') ({GUEST})();")
    send(page, base, target, 'writing')
    if mode == 'delayed':
        expect(page.locator(EDITOR[target])).to_be_visible()
        assert TRANSFER in page.evaluate('Object.keys(sessionStorage)')
        page.evaluate('releaseFamily()')
    applied(page, target)


def change_selection(page, base, target):
    page.goto(base + MANAGER)
    manager = page.locator('#curriculum-manager')
    manager.locator('[data-field=publisher]').select_option('康軒')
    manager.locator('[data-list] input[value="9"]').check()
    page.evaluate(GUEST)
    page.evaluate("""target => {
        const action = document.querySelector('[data-apply="' + target + '"]');
        action.click();
        action.dispatchEvent(new MouseEvent('click', {bubbles:true}));
        const other = document.querySelector('[data-list] input[value="1"]');
        other.click();
        releaseFamily();
    }""", target)
    expect(manager.locator('[data-result]')).to_contain_text('再按一次')
    expect(page).to_have_url(base + MANAGER)
    assert TRANSFER not in page.evaluate('Object.keys(sessionStorage)')
    manager.locator(f'[data-apply="{target}"]').click()
    expect(page.locator('.lesson-summary')).to_contain_text('樹木')
    applied(page, target)


def change_source(page, base, target):
    held = []
    pattern = '**/lesson-receiver.js'
    page.route(pattern, lambda route: held.append(route))
    with page.expect_request(pattern):
        send(page, base, target, 'writing')
    pressed = 'false' if target == 'worksheet' else 'true'
    expect(page.locator('[data-source=textbook]')).to_have_attribute('aria-pressed', pressed)
    page.locator('[data-source=textbook]' if target == 'worksheet' else '[data-source=custom]').click()
    assert len(held) == 1
    held[0].continue_()
    page.unroute(pattern)
    expect(page.locator(STATUS[target])).to_contain_text('重新整理')
    expect(page.locator(EDITOR[target])).to_have_value('')
    assert TRANSFER in page.evaluate('Object.keys(sessionStorage)')
    page.reload()
    applied(page, target)


def redraw_while_sending(page, base, target):
    page.goto(base + MANAGER)
    manager = page.locator('#curriculum-manager')
    manager.locator('[data-field=publisher]').select_option('康軒')
    manager.locator('[data-list] input[value="9"]').check()
    page.evaluate(GUEST)
    rebuilt = page.evaluate("""target => {
        const checkbox = '[data-list] input[value="9"]';
        const before = document.querySelector(checkbox);
        document.querySelector('[data-apply="' + target + '"]').click();
        window.dispatchEvent(new StorageEvent('storage', {key:'edu-r11p-curricula-v1'}));
        const after = document.querySelector(checkbox);
        releaseFamily();
        return before !== after && after.checked;
    }""", target)
    assert rebuilt, 'Expected a new checkbox for the same selected lesson'
    expect(page).to_have_url(base + target_path(target))
    applied(page, target)


def lost_script(page, base, target, script, failed):
    pattern = '**/' + script
    # Fail only on the receiving page. Keep the workbench's own scripts intact.
    page.route(pattern, lambda route: route.abort('connectionrefused')
               if urlsplit(route.request.frame.url).path == target_path(target) else route.continue_())
    with page.expect_event('requestfailed', predicate=lambda req: urlsplit(req.url).path == '/' + script):
        send(page, base, target, 'writing')
    assert (script, 'net::ERR_CONNECTION_REFUSED') in failed
    page.get_by_role('status').filter(has_text='重新整理').wait_for(state='visible', timeout=5000)
    assert TRANSFER in page.evaluate('Object.keys(sessionStorage)')
    page.unroute(pattern)
    page.reload()
    applied(page, target)


def history(page, base, target):
    send(page, base, target, 'writing')
    applied(page, target)
    page.go_back()
    expect(page).to_have_url(base + MANAGER)
    expect(page.locator('#curriculum-manager [data-list] input[value="9"]')).to_be_checked()
    page.locator(f'#curriculum-manager [data-apply="{target}"]').click()
    applied(page, target)
    page.reload()
    applied(page, target)


def changed_child(page, base, target):
    page.add_init_script(FAMILY)
    page.goto(base + MANAGER)
    page.evaluate('switchFamily(["test-owner","A"])')
    held = []
    pattern = '**/lesson-receiver.js'
    page.route(pattern, lambda route: held.append(route))
    with page.expect_request(pattern):
        send(page, base, target, 'writing')
    page.evaluate('switchFamily(["test-owner","B"])')
    assert len(held) == 1
    held[0].continue_()
    expect(page.locator(STATUS[target])).to_contain_text('重新選課')
    expect(page.locator(EDITOR[target])).to_have_value('')
    assert TRANSFER not in page.evaluate('Object.keys(sessionStorage)')


def child_during_picker_load(page, base, target):
    page.add_init_script(FAMILY)
    page.goto(base + MANAGER)
    page.evaluate('switchFamily(["test-owner","A"])')
    held = []
    pattern = '**/lesson-picker.js'
    page.route(pattern, lambda route: held.append(route))
    with page.expect_request(pattern):
        page.goto(base + target_path(target))
    page.evaluate('switchFamily(["test-owner","B"])')
    assert len(held) == 1
    held[0].continue_()
    # The picker opens for the new child without another press.
    publisher = page.locator('#exam-picker [data-field=publisher]')
    expect(publisher).to_be_visible()
    publisher.select_option('康軒')
    expect(page.locator('#exam-picker')).not_to_have_attribute('aria-busy', 'true')
    expect(page.locator(EDITOR[target])).to_have_value('')


def child_during_receiver_load(page, base, target):
    page.add_init_script(FAMILY)
    page.goto(base + MANAGER)
    page.evaluate('switchFamily(["test-owner","A"])')
    held = []
    pattern = '**/lesson-receiver.js'
    page.route(pattern, lambda route: held.append(route))
    with page.expect_request(pattern):
        page.goto(base + target_path(target))
    page.evaluate('switchFamily(["test-owner","B"])')
    for route in held:
        route.continue_()
    expect(page.locator('#exam-picker [data-field=publisher]')).to_be_visible()


def child_with_pending_draft(page, base, target):
    page.add_init_script(FAMILY)
    page.goto(base + MANAGER)
    page.evaluate('switchFamily(["test-owner","A"])')
    send(page, base, target, 'writing')
    applied(page, target)
    page.locator(EDITOR[target]).fill('山')
    send(page, base, target, 'writing')
    expect(page.get_by_role('button', name='套用新教材')).to_be_visible()
    assert TRANSFER in page.evaluate('Object.keys(sessionStorage)'), 'Transfer must survive while a draft decision is pending'
    page.evaluate('switchFamily(["test-owner","B"])')
    expect(page.locator(EDITOR[target])).to_have_value('')
    expect(page.get_by_role('button', name='套用新教材')).to_have_count(0)
    assert TRANSFER not in page.evaluate('Object.keys(sessionStorage)')


def early_source(page, base, target, source):
    """A source tapped before the page finishes starting must keep its draft and summary."""
    held = []
    pattern = '**/lesson-receiver.js'
    page.route(pattern, lambda route: held.append(route))
    with page.expect_request(pattern):
        page.goto(base + target_path(target), wait_until='commit')
    expect(page.locator('#exam-picker [data-field=publisher]')).to_be_visible()
    page.locator(f'[data-source={source}]').click()
    for route in held:
        route.continue_()
    page.unroute(pattern)
    page.evaluate("import('/lesson-receiver.js').then(() => new Promise(done => setTimeout(done, 300)))")
    editor = page.locator(EDITOR[target])
    if source == 'textbook':
        picker = page.locator('#exam-picker')
        picker.locator('[data-field=publisher]').select_option('康軒')
        picker.locator('[data-list] input[value="9"]').check()
        picker.locator('[data-apply]').click()
        applied(page, target)
        expect(page.get_by_role('button', name='傳到電腦')).to_be_visible()
    else:
        editor.fill('山 ㄕㄢ')
    kept = editor.input_value()
    page.reload()
    expect(editor).to_have_value(kept)


def run(browser, base):
    results = Counter()

    def case(group, step, target, check, *, inject_failure=False):
        with browser.new_context(locale='zh-TW', viewport={'width': 390, 'height': 850},
                                 service_workers='block') as context:
            page = context.new_page()
            cdp = context.new_cdp_session(page)
            cdp.send('Network.enable')
            cdp.send('Network.setBlockedURLs', {'urls': ['https://*']})
            failed, errors = [], []
            page.on('requestfailed', lambda req: failed.append((urlsplit(req.url).path.rsplit('/', 1)[-1], req.failure)))
            page.on('pageerror', lambda error: errors.append(str(error)))
            try:
                check(page, failed)
                assert not errors, errors
                if not inject_failure:
                    assert not [entry for entry in failed if entry[1] not in
                                ('net::ERR_ABORTED', 'net::ERR_BLOCKED_BY_CLIENT')], failed
            except (AssertionError, Error) as error:
                keys = page.evaluate('Object.keys(sessionStorage)') if urlsplit(page.url).hostname == '127.0.0.1' else []
                print(f'FAIL {target} {step}\n{error}\nrequestfailed={failed}; pageerror={errors}; sessionStorage keys={keys}')
                results[group, target, 'fail'] += 1
            else:
                results[group, target, 'pass'] += 1

    for target in EDITOR:
        for mode in ('cold', 'warm', 'delayed'):
            for n in range(1, 9):
                case(mode, f'{mode} {n}/8', target, lambda page, _: matrix(page, base, target, mode))
        for check in (change_selection, redraw_while_sending, change_source, changed_child, child_with_pending_draft, history):
            case(check.__name__, check.__name__, target, lambda page, _: check(page, base, target))
        if target == 'exam':
            for check in (child_during_picker_load, child_during_receiver_load):
                case(check.__name__, check.__name__, target, lambda page, _: check(page, base, target))
            for source in ('textbook', 'custom'):
                case('early_source', f'early {source}', target, lambda page, _: early_source(page, base, target, source))
        scripts = ('exam.js', 'week.js') if target == 'exam' else ('site.js', 'private-surface.js', 'week.js')
        for script in scripts:
            case(script, 'drop ' + script, target,
                 lambda page, failed: lost_script(page, base, target, script, failed), inject_failure=True)
    for group, target in dict.fromkeys((group, target) for group, target, _ in results):
        passed, failed = results[group, target, 'pass'], results[group, target, 'fail']
        print(f'{target} {group}: {passed}/{passed + failed} pass')
    matrix_pass = sum(results[mode, target, 'pass'] for target in EDITOR for mode in ('cold', 'warm', 'delayed'))
    matrix_total = sum(count for (group, _, _), count in results.items() if group in ('cold', 'warm', 'delayed'))
    print(f'Matrix: {matrix_pass}/{matrix_total} pass')
    return any(outcome == 'fail' for _, _, outcome in results)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('build', type=Path)
    parser.add_argument('channel', nargs='?', default='chromium')
    args = parser.parse_args()
    # Serve the synthetic catalog from disk so Playwright routing does not disable the HTTP cache in the matrix.
    with TemporaryDirectory(prefix='lesson-transfer-race-') as tmp, sync_playwright() as pw:
        build = Path(tmp) / 'site'
        shutil.copytree(args.build, build)
        (build / 'lesson-catalog.js').write_text(fixture_catalog(args.build), encoding='utf-8')
        with loopback(build) as base:
            browser = pw.chromium.launch(channel=args.channel,
                args=['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'])
            try:
                return run(browser, base)
            finally:
                browser.close()


if __name__ == '__main__':
    raise SystemExit(main())
