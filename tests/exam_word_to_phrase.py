"""Exercise conversion on the built site at desktop and mobile widths."""
import sys
from pathlib import Path
from playwright.sync_api import expect, sync_playwright
from r11ux_curriculum_private_helper import loopback
from ux300_cur_picker import fixture_catalog

directory, channel = Path(sys.argv[1]), sys.argv[2]
with loopback(directory) as base, sync_playwright() as playwright:
    browser = playwright.chromium.launch(channel=channel)
    for width in (375, 1280):
        with browser.new_context(viewport={'width': width, 'height': 850}, service_workers='block') as context:
            page = context.new_page()
            page.goto(base + '/tools/chinese-exam/?source=custom')
            words = page.locator('#words')
            original = '山 ㄕㄢ\n水 ㄕㄨㄟˇ\n晴天 ㄑㄧㄥˊ ㄊㄧㄢ'
            words.fill(original)
            page.locator('#convert-words').click()
            expect(page.locator('#status')).to_contain_text('已將 2 個單字轉成詞語')
            lines = words.input_value().splitlines()
            assert all(len(line.split()[0]) == 2 and len(line.split()) == 3 for line in lines[:2]), lines
            assert lines[2] == original.splitlines()[2]
            page.locator('#generate').click()
            expect(page.locator('#child')).to_be_enabled()
            expect(page.locator('#pages .question')).to_have_count(3)
            page.locator('#answers').click()
            expect(page.locator('#pages h2')).to_contain_text('答案')
            page.locator('#undo-convert-words').click()
            expect(words).to_have_value(original)
            expect(page.locator('#undo-convert-words')).to_be_hidden()
            words.fill('晴天 ㄑㄧㄥˊ ㄊㄧㄢ')
            page.locator('#convert-words').click()
            expect(page.locator('#status')).to_have_text('目前內容都已是詞語，不需要轉換。')
            words.fill('山 ㄕㄢ')
            page.locator('#convert-words').click()
            expect(page.locator('#undo-convert-words')).to_be_visible()
            words.fill('水 ㄕㄨㄟˇ')
            expect(page.locator('#undo-convert-words')).to_be_hidden()
            words.fill('幾')
            page.locator('#convert-words').click()
            expect(page.locator('#status')).to_contain_text('已將 1 個單字')
            assert words.input_value() == '幾個 ㄐㄧˇ ˙ㄍㄜ', words.input_value()
            if width == 375:
                for selector in ('#convert-words', '#generate'):
                    element = page.locator(selector)
                    element.scroll_into_view_if_needed()
                    assert element.is_visible()
                    assert page.evaluate('''selector => {
                      const a = document.querySelector(selector).getBoundingClientRect();
                      const b = document.querySelector('.mobile-tabbar').getBoundingClientRect();
                      return a.bottom <= b.top || a.top >= b.bottom || a.right <= b.left || a.left >= b.right;
                    }''', selector)
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    with browser.new_context(service_workers='block') as context:
        context.route('**/lesson-catalog.js', lambda route: route.fulfill(content_type='text/javascript', body=fixture_catalog(directory)))
        context.add_init_script("""(() => {
          const append = Element.prototype.append;
          Element.prototype.append = function(...nodes) {
            const node = nodes[0];
            if (node?.src && node.src.includes('/zh-worksheet/db_core.js')) { window.releaseDb = () => append.call(this, node); return; }
            return append.apply(this, nodes);
          };
        })()""")
        page = context.new_page()
        page.on('dialog', lambda dialog: dialog.accept())
        page.goto(base + '/tools/chinese-exam/')
        page.locator('[data-source=textbook]').click()
        picker = page.locator('#exam-picker')
        picker.locator('[data-field=publisher]').select_option('康軒')
        picker.locator('[data-list] input[value="1"]').check()
        words = page.locator('#words')
        words.fill('山')
        page.locator('#convert-words').click()
        page.wait_for_function('() => typeof window.releaseDb === "function"')
        picker.locator('[data-apply]').click()
        page.evaluate('releaseDb()')
        expect(picker.locator('[data-result]')).to_contain_text('已帶入')
        imported = words.input_value()
        assert imported.split()[0] == '木', imported
        page.wait_for_timeout(300)
        assert words.input_value() == imported
        words.fill('山')
        page.locator('#convert-words').click()
        expect(page.locator('#undo-convert-words')).to_be_visible()
        page.get_by_role('button', name='修改選課').click()
        picker.locator('[data-list] input[value="1"]').uncheck()
        expect(page.locator('#undo-convert-words')).to_be_hidden()
        page.locator('#undo-convert-words').evaluate('(button) => button.click()')
        assert words.input_value() != '山'
    with browser.new_context(service_workers='block') as context:
        context.route('**/zh-worksheet/db_core.js', lambda route: route.abort())
        page = context.new_page()
        page.goto(base + '/tools/chinese-exam/?source=custom')
        words = page.locator('#words')
        original = '反 ㄈㄢˇ\n夜 ㄧㄝˋ\n樂 ㄩㄝˋ\n行  ㄏㄤˊ'
        words.fill(original)
        page.locator('#convert-words').click()
        expect(page.locator('#status')).to_contain_text('已將 3 個單字')
        expect(page.locator('#status')).to_contain_text('1 個詞語注音未確認，已保留原單字及注音')
        expect(words).to_have_value('相反 ㄒㄧㄤ ㄈㄢˇ\n夜空 ㄧㄝˋ ㄎㄨㄥ\n音樂 ㄧㄣ ㄩㄝˋ\n行  ㄏㄤˊ')
        page.locator('#generate').click()
        expect(page.locator('#pages .question')).to_have_count(4)
        page.locator('#undo-convert-words').click()
        expect(words).to_have_value(original)
    with browser.new_context(service_workers='block') as context:
        context.route('**/zh-worksheet/db_core.js', lambda route: route.abort())
        context.route('**/phonetic-fallback-data.json', lambda route: route.abort())
        page = context.new_page()
        page.goto(base + '/tools/chinese-exam/?source=custom')
        words = page.locator('#words')
        words.fill('冬 ㄉㄨㄥ')
        page.locator('#convert-words').click()
        expect(page.locator('#status')).to_contain_text('已保留原單字及注音')
        expect(words).to_have_value('冬 ㄉㄨㄥ')
        page.locator('#generate').click()
        expect(page.locator('#pages .question')).to_have_count(1)
    browser.close()
print('word-to-phrase browser checks passed')
