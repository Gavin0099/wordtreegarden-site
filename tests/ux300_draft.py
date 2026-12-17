"""Worksheet draft checks on a local build. No account, lesson fixture or runtime data."""
from pathlib import Path
import sys
from playwright.sync_api import expect, sync_playwright
from r11ux_curriculum_private_helper import loopback


def draft(browser, base):
    page = browser.new_page(locale="zh-TW")
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(base + '/tools/chinese-worksheet/?new=1')
    text = page.locator('#zh-input')
    make = page.locator('#zh-generate')
    download = page.locator('#zh-download')
    readings = page.locator('.zh-reading-list input')
    problem = page.locator('#zh-problem')
    back = page.locator('.zh-work .workspace-back')
    preview = page.locator('[data-zh-preview] iframe')
    expect(back).to_be_hidden()
    expect(make).to_be_disabled()
    page.locator('.zh-sources [data-source=custom]').click()
    text.fill('  、\n,，;；')
    expect(make).to_be_disabled()
    text.fill('蘋、果\n學 校,朋；友ABC123！')
    expect(problem).to_contain_text('A')
    expect(make).to_be_disabled()
    page.locator('.zh-clean').click()
    expect(text).to_have_value('蘋、果\n學 校,朋；友')
    expect(readings).to_have_count(2)
    expect(page.get_by_label('第 1 字 蘋 的注音')).to_have_count(1)
    expect(page.get_by_label('第 4 字 校 的注音')).to_have_count(1)
    expect(make).to_be_enabled(timeout=20000)
    make.click()
    expect(download).to_be_enabled(timeout=30000)
    expect(back).to_be_visible()
    expect(preview).to_have_count(1)
    expect(page.locator('.zh-readings')).not_to_have_attribute('open', '')
    page.locator('.zh-readings summary').click()
    readings.first.fill('bad')
    expect(make).to_be_disabled()
    expect(download).to_be_disabled()
    expect(preview).to_have_count(0)
    expect(back).to_be_hidden()
    # A reload while correcting invalid input must keep the editable draft.
    text.fill('蘋校X')
    readings.first.fill('bad')
    page.reload()
    expect(page.locator('.zh-readings')).not_to_have_attribute('open', '')
    page.locator('.zh-readings summary').click()
    expect(text).to_have_value('蘋校X')
    expect(readings.first).to_have_value('bad')
    expect(problem).to_contain_text('X')
    expect(make).to_be_disabled()
    page.locator('.zh-clean').click()
    expect(problem).to_contain_text('注音')
    text.fill('行行鬱')
    readings.first.fill('ㄏㄤˊ')
    readings.nth(1).fill('ㄒㄧㄥˊ')
    large = page.locator('#zh-large-strokes')
    large.check()
    page.locator('.zh-clear').click()
    expect(text).to_have_value('')
    expect(readings).to_have_count(0)
    expect(make).to_be_disabled()
    page.locator('.zh-undo').click()
    expect(text).to_have_value('行行鬱')
    expect(readings.first).to_have_value('ㄏㄤˊ')
    expect(readings.nth(1)).to_have_value('ㄒㄧㄥˊ')
    expect(large).to_be_checked()
    expect(download).to_be_disabled()
    text.fill('行鬱')
    expect(readings.first).to_have_value('')
    text.fill('木'*4001)
    expect(make).to_be_disabled()
    expect(problem).to_contain_text('分批')
    text.fill('木')
    text.evaluate("""e => {
        e.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true}));
        e.value='木ㄕ';
        e.dispatchEvent(new InputEvent('input',{bubbles:true,isComposing:true}));
    }""")
    expect(text).to_have_value('木ㄕ')
    expect(make).to_be_disabled()
    expect(problem).to_have_text('')
    text.evaluate("""e => {
        e.value='木水';
        e.dispatchEvent(new CompositionEvent('compositionend',{bubbles:true}));
    }""")
    expect(readings).to_have_count(0)
    expect(make).to_be_enabled()
    # A pending generation must not paint or enable a replaced draft.
    page.evaluate("""() => {
        const w=document.querySelector('.zh-engine').contentWindow;
        const prepare=w.prepareWorksheetStrokes;
        w.prepareWorksheetStrokes=()=>new Promise(resolve=>{
            window.finish=()=>{w.prepareWorksheetStrokes=prepare; resolve()};
        });
    }""")
    make.click()
    text.fill('𠀀')
    page.evaluate('finish()')
    expect(make).to_be_enabled()
    expect(problem).to_have_text('')
    expect(download).to_be_disabled()
    expect(preview).to_have_count(0)
    make.click()
    expect(download).to_be_enabled(timeout=20000)
    expect(page.locator('.zh-warning')).to_contain_text('筆順資料')
    page.locator('.zh-sources [data-source=textbook]').click()
    expect(preview).to_have_count(0)
    expect(download).to_be_disabled()
    expect(text).to_have_value('𠀀')
    text.fill('學校')
    page.locator('.zh-advanced summary').click()
    with page.expect_popup() as new_tab:
        page.locator('.zh-fallback').click()
    expect(new_tab.value).to_have_url(base + '/zh-worksheet/index.html?local=1')
    new_tab.value.wait_for_load_state('load')
    new_tab.value.close()
    expect(text).to_have_value('學校')
    page.locator('.zh-clear').click()
    page.evaluate("""() => {
        const read=EduWeek.readScope;
        EduWeek.readScope=()=>({ok:true,value:'different-test-scope'});
        window.dispatchEvent(new Event('edu-family-sync-changed'));
        EduWeek.readScope=read;
    }""")
    expect(page.locator('.zh-undo')).to_be_hidden()
    assert not errors, errors
    page.close()


def narrow(browser, base):
    for width in [360, 390]:
        page = browser.new_page(viewport={'width': width, 'height': 740}, has_touch=True)
        page.goto(base + '/tools/chinese-worksheet/')
        for item in ('textbook', 'custom'):
            tab = page.locator(f'.zh-sources [data-source={item}]')
            expect(tab).to_be_in_viewport()
            assert tab.bounding_box()['height'] >= 44
        page.locator('.zh-sources [data-source=custom]').tap()
        page.locator('#zh-input').fill('山水日月木林雨' * 5)
        page.locator('#zh-generate').tap()
        expect(page.locator('#zh-download')).to_be_enabled(timeout=25000)
        for w, h in [(width, 740), (740, width), (width, 740)]:
            page.set_viewport_size({'width': w, 'height': h})
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        page.locator('.preview-zoom-controls button').tap()
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        page.close()


with loopback(Path(sys.argv[1])) as origin, sync_playwright() as pw:
    browser = pw.chromium.launch(channel=sys.argv[2])
    draft(browser, origin)
    narrow(browser, origin)
    browser.close()
print('PASS draft, readings, stale generation, recovery, isolation and narrow Chrome viewports')
