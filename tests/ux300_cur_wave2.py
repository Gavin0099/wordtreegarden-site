"""Exercise the Wave 2 destinations using the shared Wave 1 catalog on loopback."""
import argparse
from pathlib import Path
import re

from playwright.sync_api import expect, sync_playwright
from pypdf import PdfReader
from ux300_cur_picker import fixture_catalog, restrict_to_loopback
from r11ux_curriculum_private_helper import loopback


def send(page, base, target, kind):
    page.goto(base + '/workbench/#curriculum-management')
    manager = page.locator('#curriculum-manager')
    practice = kind == 'extension'
    manager.locator('[data-field=publisher]').select_option('南一' if practice else '康軒')
    number = 3 if practice else 9
    manager.locator(f'[data-list] input[value="{number}"]').check()
    if practice:
        for term in ['園丁', '花園']:
            manager.get_by_label(term, exact=True).check()
    else:
        manager.locator('[data-kind]').select_option(kind)
    manager.locator(f'[data-apply="{target}"]').click()
    expect(page).to_have_url(base + f'/tools/chinese-{target}/')


def conflicts(page, base, target):
    editor = page.locator('#zh-input' if target == 'worksheet' else '#words')
    for keep in [True, False]:
        send(page, base, target, 'writing')
        expect(page.locator('html')).to_have_attribute('data-await-transfer', 'yes')
        draft = '鬱' if target == 'worksheet' else '花 ㄏㄨㄚ'
        editor.fill(draft)
        if target == 'worksheet':
            page.locator('#zh-large-strokes').check()
        page.evaluate('releaseTransfer()')
        apply = page.get_by_role('button', name='套用新教材')
        expect(apply).to_be_visible()
        expect(editor).to_have_value(draft)
        if keep:
            page.get_by_role('button', name='保留目前草稿').click()
            expect(editor).to_have_value(draft)
            expect(apply).to_have_count(0)
        else:
            apply.click()
            expect(editor).to_have_value('象' if target == 'worksheet' else '象 ㄒㄧㄤˋ')
            card = page.locator('.lesson-summary')
            expect(card).to_contain_text('第 9 課｜大象')
            card.get_by_role('button', name='修改選課').click()
            expect(page.locator('[data-list] input[value="9"]')).to_be_checked()
            assert page.locator('[data-field]').evaluate_all('els => els.slice(0,4).map(e=>e.value)') == [
                '康軒', '115', '2', '1']
            if target == 'worksheet':
                expect(page.locator('#zh-large-strokes')).to_be_checked()


def worksheet(page):
    generate = page.locator('#zh-generate')
    download = page.locator('#zh-download')
    generate.click()
    expect(download).to_be_enabled()
    page.locator('#zh-input').fill('鬱')
    expect(download).to_be_disabled()
    expect(page.locator('.zh-page-frame')).to_have_count(0)
    generate.click()
    expect(download).to_be_enabled()
    expect(page.locator('.zh-page-number')).to_contain_text('/ 2 頁')
    page.locator('#zh-large-strokes').uncheck()
    expect(download).to_be_disabled()
    generate.click()
    expect(page.locator('.zh-page-number')).to_contain_text('/ 1 頁')
    # The renderer draws the character as SVG. Its printed radical and stroke count identify the row.
    expect(page.frame_locator('.zh-page-frame').locator('body')).to_contain_text(re.compile('29\\s*鬯'))
    with page.expect_download() as event:
        download.click()
    assert len(PdfReader(event.value.path()).pages) == 1


def deleted_while_confirming(page, base, target):
    course = dict(publisher='翰林', academicYear=110, grade=4, semester=2)
    if target == 'worksheet':
        key = 'edu-r11p-parent-lessons-v1'
        course.update(number=7, writing='魚', recognition='')
    else:
        key = 'edu-r11p-workbook-1151-v1'
        course.update(sourceVersion='test-workbook', versionLabel='測試字表', expectedLessons=[7],
                      lessons=[dict(number=7, status='verified', source='測試字表',
                                    characters=[dict(character='魚', kind='writing')])])
    other = page.context.new_page()
    other.goto(base + '/')
    other.evaluate("([key, course]) => localStorage.setItem(key, JSON.stringify([course]))", [key, course])
    page.goto(base + '/workbench/#curriculum-management')
    manager = page.locator('#curriculum-manager')
    manager.locator('[data-field=publisher]').select_option('翰林')
    manager.locator('[data-list] input[value="7"]').check()
    manager.locator(f'[data-apply="{target}"]').click()
    expect(page.locator('html')).to_have_attribute('data-await-transfer', 'yes')
    editor = page.locator('#zh-input' if target == 'worksheet' else '#words')
    draft = '山' if target == 'worksheet' else '山 ㄕㄢ'
    editor.fill(draft)
    page.evaluate('releaseTransfer()')
    apply = page.get_by_role('button', name='套用新教材')
    expect(apply).to_be_visible()
    if target == 'exam':
        # Also exercise confirmation before the picker receives the storage notification.
        page.evaluate("""key => window.addEventListener('storage', event => {
            if (event.key === key) event.stopImmediatePropagation();
        }, {capture:true})""", key)
    other.evaluate("key => localStorage.removeItem(key)", key)
    other.close()
    apply.click()
    status = page.locator('.zh-source-status' if target == 'worksheet' else '#status')
    expect(editor).to_have_value(draft)
    expect(status).to_contain_text('已保留')
    expect(status).to_contain_text('重新選課')
    expect(page.locator('.lesson-summary')).to_be_empty()
    page.reload()
    expect(page.locator('html')).to_have_attribute('data-await-transfer', 'yes')
    page.evaluate('releaseTransfer()')
    expect(editor).to_have_value(draft)


def save_exam(page, base):
    page.goto(base + '/teacher/vocabulary.html')
    page.locator('#bookForm [name=name]').fill('測試班')
    page.locator('#bookForm [name=publisher]').fill('測試出版社')
    page.locator('#bookForm button[type=submit]').click()
    page.locator('#goToBatch').click()
    page.locator('#batchForm [name=lesson]').fill('1')
    page.locator('#batchForm textarea').fill('晴天\tㄑㄧㄥˊ ㄊㄧㄢ\t1')
    page.locator('#batchForm button[type=submit]').click()
    page.locator('#batchConfirm').check()
    page.locator('#commitBatch').click()
    expect(page.locator('#batchNotice')).to_contain_text('已儲存 1 個詞語')
    page.locator('#goToExam').click()
    form = page.locator('#examForm')
    form.locator('[name=from]').fill('1')
    form.locator('[name=to]').fill('1')
    form.locator('[name=count]').fill('2')
    form.locator('button[type=submit]').click()
    expect(page.locator('#examNotice')).to_contain_text('只有 1 題可抽')
    form.locator('[name=count]').fill('1')
    form.locator('button[type=submit]').click()
    expect(page.locator('#examNotice')).to_contain_text('已儲存 1 題')
    saved = page.locator('#examHistory a').filter(has_text='開啟考卷與解答').first
    saved.click()
    expect(page.locator('#examControls')).to_be_visible()
    return page.url


def exam(page, base):
    for kind, char, label in [('writing', '象', '習寫字'), ('recognition', '林', '認讀字')]:
        send(page, base, 'exam', kind)
        expect(page.locator('#words')).to_have_value(re.compile('^' + char + ' \\S+$'))
        expect(page.locator('.lesson-summary')).to_contain_text(label)
    send(page, base, 'exam', 'extension')
    card = page.locator('.lesson-summary')
    for value in ['南一', '114 學年度', '1 年級下學期', '字樹自編練習', '2 詞／4 字']:
        expect(card).to_contain_text(value)
    card.get_by_role('button', name='修改選課').click()
    for term in ['園丁', '花園']:
        expect(page.get_by_label(term, exact=True)).to_be_checked()
    rows = [line.split() for line in page.locator('#words').input_value().splitlines()]
    assert [row[0] for row in rows] == ['園丁', '花園']
    for mode in ['character', 'zhuyin', 'mixed']:
        page.locator('#type').select_option(mode)
        page.locator('#generate').click()
        questions = page.locator('#pages .question')
        expect(questions).to_have_count(2)
        for i, (word, *readings) in enumerate(rows):
            row = questions.nth(i)
            shown = row.locator('.reading').all_text_contents()
            # In a mixed paper every character is drawn on its own: one side is given, the other is blank.
            asks = [mode == 'zhuyin' or (mode == 'mixed' and text == '＿＿＿') for text in shown]
            assert shown == ['＿＿＿' if ask else reading for ask, reading in zip(asks, readings)]
            assert row.locator('.character').all_text_contents() == [char if ask else '　' for ask, char in zip(asks, word)]
            assert row.locator('.question-type').text_content() == '\n'.join(name for name, ask in (('寫國字', False), ('寫注音', True)) if ask in asks)
        if mode == 'mixed':
            assert questions.locator('.reading').all_text_contents().count('＿＿＿') == 2
        page.locator('#answers').click()
        for i, (word, *readings) in enumerate(rows):
            assert questions.nth(i).locator('.character').all_text_contents() == list(word)
            assert questions.nth(i).locator('.reading').all_text_contents() == readings


def degraded_transfers(page, base, target):
    send(page, base, target, 'writing')
    expect(page.locator('.lesson-summary')).to_contain_text('第 9 課')
    original = page.evaluate('window.incomingLesson')
    editor = page.locator('#zh-input' if target == 'worksheet' else '#words')
    status = page.locator('.zh-source-status' if target == 'worksheet' else '#status')
    draft = '水' if target == 'worksheet' else '水 ㄕㄨㄟˇ'
    editor.fill(draft)
    for reason, message in [('expired', '已過期'), ('replayed', '已使用'), ('invalid', '資料不完整'),
                            ('target', '目的工具不符'), ('scope', '孩子與傳入教材不符'), ('content', '只帶入文字')]:
        page.evaluate("""({original, reason}) => {
          if (reason !== 'replayed') original.transferId = crypto.randomUUID();
          original.createdAt = Date.now() - (reason === 'expired' ? 310000 : 0);
          if (reason === 'invalid') original.selection.lessons = [];
          if (reason === 'target') original.target = original.target === 'exam' ? 'worksheet' : 'exam';
          if (reason === 'scope') original.scope = 'other-child';
          if (reason === 'content') original.selection.text = '山';
          sessionStorage.setItem('edu-lesson-tool-transfer-v1', JSON.stringify(original));
        }""", dict(original=original, reason=reason))
        page.reload()
        if reason == 'content':
            expect(editor).to_have_value(draft)
            page.get_by_role('button', name='套用新教材').click()
            expect(status).to_contain_text('已保留目前草稿')
            expect(editor).to_have_value(draft)
            # The same mismatch can still fall back to text when the editor is empty.
            editor.fill('')
            page.evaluate("""original => sessionStorage.setItem('edu-lesson-tool-transfer-v1',
                JSON.stringify({...original, selection:{...original.selection, text:'山'},
                    transferId:crypto.randomUUID(), createdAt:Date.now()}))""", original)
            page.reload()
        expect(status).to_contain_text(message)
        if reason not in ('scope', 'content'):
            expect(editor).to_have_value(draft)
            expect(page.locator('.lesson-summary [data-edited]')).to_be_visible()
            page.reload()
            expect(editor).to_have_value(draft)
        elif reason == 'content':
            expect(editor).to_have_value(re.compile('^山(?: ㄕㄢ)?$'))
            expect(page.locator('.lesson-summary')).to_be_empty()
        else:
            expect(editor).to_have_value('')
            expect(page.locator('.lesson-summary')).to_be_empty()
            # A foreign transfer must leave the current owner's saved draft intact.
            page.reload()
            expect(editor).to_have_value(draft)


def edited_while_confirming(page, base, target, catalog):
    editor = page.locator('#zh-input' if target == 'worksheet' else '#words')
    status = page.locator('.zh-source-status' if target == 'worksheet' else '#status')
    key = 'edu-lesson-draft-v1-' + target
    send(page, base, target, 'writing')
    expect(page.locator('.lesson-summary')).to_contain_text('第 9 課')
    editor.fill('')
    page.locator('[data-source="custom"]').click()
    editor.fill('山')
    def delay_destination(route):
        if '/workbench/' in route.request.frame.url:
            route.fallback()
            return
        route.fulfill(content_type='text/javascript', body=
                      "document.documentElement.dataset.waitingCatalog = 'yes';\n"
                      'await new Promise(resolve => window.releaseCatalog = resolve);\n' + catalog)
    page.route('**/lesson-catalog.js', delay_destination)
    send(page, base, target, 'writing')
    apply = page.get_by_role('button', name='套用新教材')
    expect(apply).to_be_visible()
    expect(editor).to_have_value('山')
    apply.click()
    expect(page.locator('html')).to_have_attribute('data-waiting-catalog', 'yes')
    editor.fill('山水')
    saved = page.evaluate('key => JSON.parse(sessionStorage.getItem(key))', key)
    content = saved['data']['content']
    assert (content['recipe']['text'] if target == 'worksheet' else content['words']) == '山水'
    page.evaluate('releaseCatalog()')
    expect(status).to_have_text('已保留最新編輯，套用新教材已取消。')
    expect(editor).to_have_value('山水')
    expect(page.locator('.lesson-summary')).to_be_empty()
    assert page.evaluate('key => JSON.parse(sessionStorage.getItem(key))', key) == saved


def interrupted_transfer(page, base, target, catalog):
    send(page, base, target, 'writing')
    expect(page.locator('.lesson-summary')).to_contain_text('第 9 課')
    editor = page.locator('#zh-input' if target == 'worksheet' else '#words')
    draft = '火' if target == 'worksheet' else '火 ㄏㄨㄛˇ'
    editor.fill(draft)
    page.evaluate("""() => {
        const next = {...window.incomingLesson, transferId:crypto.randomUUID(), createdAt:Date.now()};
        sessionStorage.setItem('edu-lesson-tool-transfer-v1', JSON.stringify(next));
    }""")
    # Interrupt a valid incoming transfer while it waits for its catalog.
    url = '**/lesson-catalog.js'
    def delay(route):
        route.fulfill(content_type='text/javascript', body=
            "document.documentElement.dataset.waitingCatalog = 'yes'; await new Promise(() => {});\n" + catalog)
    page.route(url, delay)
    page.reload()
    expect(page.locator('html')).to_have_attribute('data-waiting-catalog', 'yes')
    transfer_key = 'edu-lesson-tool-transfer-v1'
    assert transfer_key in page.evaluate('Object.keys(sessionStorage)')
    expect(editor).to_have_value('')
    page.unroute(url, delay)
    page.reload()
    expect(editor).to_have_value(draft)
    keep = page.get_by_role('button', name='保留目前草稿')
    expect(keep).to_be_visible()
    assert transfer_key in page.evaluate('Object.keys(sessionStorage)')
    keep.click()
    expect(editor).to_have_value(draft)
    assert transfer_key not in page.evaluate('Object.keys(sessionStorage)')
    expect(page.locator('.lesson-summary [data-edited]')).to_be_visible()


def saved_draft_and_review(page, base):
    page.evaluate("""() => localStorage.setItem('edu-week-v2', JSON.stringify({version:2, subjects:{
      en:null, zh:{auto:true, review:[0], recipe:{text:'行鬱', largeStrokes:true,
        readings:[{char:'行', zhuyin:'ㄏㄤˊ'}, {char:'鬱', zhuyin:'ㄩˋ'}]}}}}))""")
    send(page, base, 'worksheet', 'writing')
    page.get_by_role('button', name='保留目前草稿').click()
    expect(page.locator('#zh-input')).to_have_value('行鬱')
    expect(page.locator('#zh-large-strokes')).to_be_checked()
    expect(page.get_by_label('第 1 字 行 的注音')).to_have_value('ㄏㄤˊ')
    page.once('dialog', lambda dialog: dialog.accept())
    page.locator('.zh-sources [data-source=review]').click()
    expect(page.locator('#zh-input')).to_have_value('行')
    expect(page.get_by_label('第 1 字 行 的注音')).to_have_value('ㄏㄤˊ')
    page.goto(base + '/tools/chinese-exam/?source=review')
    expect(page.locator('#words')).to_have_value('行 ㄏㄤˊ')


def run(directory, channel):
    with loopback(directory) as base, sync_playwright() as pw:
        browser = pw.chromium.launch(channel=channel)
        context = browser.new_context(service_workers='block', locale='zh-TW')
        external = restrict_to_loopback(context, base)
        context.add_init_script("window.incomingLesson = JSON.parse(sessionStorage.getItem('edu-lesson-tool-transfer-v1'))")
        src = fixture_catalog(directory)
        context.route('**/lesson-catalog.js', lambda r: r.fulfill(content_type='text/javascript', body=src))
        page = context.new_page()
        # Pause only delivery, allowing real editor operations before consumption.
        receiver = (directory / 'lesson-receiver.js').read_text(encoding='utf8')
        url = '**/lesson-receiver.js'
        page.route(url, lambda r: r.fulfill(content_type='text/javascript',
                   body='document.documentElement.dataset.awaitTransfer = "yes"; await new Promise(resolve => window.releaseTransfer = resolve);\n' + receiver))
        conflicts(page, base, 'worksheet')
        worksheet(page)
        conflicts(page, base, 'exam')
        for target in ['worksheet', 'exam']:
            deleted_while_confirming(page, base, target)
        page.close()
        page = context.new_page()
        saved_url = save_exam(page, base)
        saved_exams = "JSON.parse(localStorage.getItem('wordtree.teacher.guest.v1:write_practice_vocabulary_v2')).exams"
        before = page.evaluate(saved_exams)
        exam(page, base)
        assert page.evaluate(saved_exams) == before
        for target in ['worksheet', 'exam']:
            page.close()
            page = context.new_page()
            edited_while_confirming(page, base, target, src)
            page.close()
            page = context.new_page()
            degraded_transfers(page, base, target)
            page.close()
            page = context.new_page()
            interrupted_transfer(page, base, target, src)
        page.close()
        page = context.new_page()
        page.goto(saved_url)
        expect(page.locator('#examControls')).to_be_visible()
        saved_draft_and_review(page, base)
        assert not external, external
        browser.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('directory', type=Path)
    parser.add_argument('channel', nargs='?', default='chrome')
    args = parser.parse_args()
    run(args.directory.resolve(), args.channel)
    print('PASS worksheet restoration, draft choice, settings, preview/PDF, exam words, types, answers and saved history')
