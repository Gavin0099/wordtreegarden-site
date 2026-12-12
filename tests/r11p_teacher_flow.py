"""Synthetic guest vocabulary workflow; pass the output directory of build_site.py."""
import argparse, functools, http.server, threading, io, re
from pypdf import PdfReader
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

class LocalFiles(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.mjs': 'text/javascript', '.wasm': 'application/wasm'}
    def log_message(self, *args): pass

parser = argparse.ArgumentParser()
parser.add_argument("site", type=Path)
parser.add_argument("--screenshots", type=Path)
parser.add_argument("--channel", default="chrome")
args = parser.parse_args()
server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(LocalFiles, directory=str(args.site)))
threading.Thread(target=server.serve_forever, daemon=True).start()
base = f"http://127.0.0.1:{server.server_port}"
with sync_playwright() as p:
    browser = p.chromium.launch(channel=None if args.channel == "chromium" else args.channel)
    context = browser.new_context(service_workers="block")
    outbound = []
    def block_outbound(route):
        outbound.append(route.request.url)
        route.abort()
    context.route(re.compile(r"^https?://(?!127\.0\.0\.1:" + str(server.server_port) + r"/)"), block_outbound)
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(base + '/teacher/vocabulary.html')
    page.locator('[name="name"]').first.fill('測試班')
    page.locator('[name="publisher"]').first.fill('測試出版社')
    page.locator('#bookForm button[type=submit]').click()
    expect(page.locator('#bookNotice')).to_contain_text('已建立')
    page.goto(base + '/tools/chinese-exam/')
    page.locator('button[data-source=photo]').click()
    frame = page.frame_locator('iframe[title="照片匯入詞語"]')
    expect(frame.locator('#photoInitStatus')).to_have_text('照片辨識已準備好。')
    frame.locator('#photoFile').set_input_files(Path(__file__).parent / 'fixtures/r11p-synthetic-circles.png')
    frame.locator('#photoFirstNumber').fill('1')
    frame.locator('#photoLastNumber').fill('3')
    frame.locator('#scanPhoto').click()
    expect(frame.locator('#photoReview')).to_be_visible(timeout=55000)
    expect(frame.locator('#scanPhoto')).to_be_enabled(timeout=75000)
    candidates = frame.locator('#photoCandidates .photo-candidate:not(.photo-candidate-gap)')
    expect(candidates).to_have_count(2)
    expect(candidates.first.locator('input[aria-label$=" 詞語"]')).to_have_value('森林', timeout=75000)
    assert candidates.nth(1).locator('input[aria-label$=" 詞語"]').input_value() == '花朵'
    for choice in frame.locator('#photoCandidates input[aria-label^="勾選"]').all():
        if choice.is_checked(): choice.uncheck()
    candidates.first.locator('input[aria-label$=" 逐字注音"]').fill('ㄙㄣ ㄌㄧㄣˊ')
    candidates.first.locator('input[aria-label^="勾選"]').check()
    blanks = candidates.first.locator('[aria-label$=" 挖空字"] input[type=checkbox]')
    blanks.nth(0).uncheck()
    blanks.nth(1).check()
    frame.locator('#savePhotoWords').click()
    expect(page.locator('#photo-to-class')).to_be_visible()
    page.locator('#photo-to-class').click()
    expect(page.get_by_role('button', name='帶入批次預覽')).to_be_visible()
    page.get_by_role('button', name='帶入批次預覽').click()
    expect(page.locator('#batchForm textarea')).to_have_value('森林\tㄙㄣ ㄌㄧㄣˊ\t2')
    page.locator('#batchForm [name="lesson"]').fill('1')
    page.locator('#batchForm button[type="submit"]').click()
    page.locator('#batchConfirm').check()
    page.locator('#commitBatch').click()
    expect(page.locator('#batchNotice')).to_contain_text('已儲存 1 個詞語')
    page.goto(base + '/tools/chinese-exam/')
    page.locator('#words').fill('學校 ㄒㄩㄝˊ ㄒㄧㄠˋ\n晴天 ㄑㄧㄥˊ ㄊㄧㄢ')
    page.locator('#generate').click()
    expect(page.locator('#print')).to_be_enabled()
    for selector in ('#child', '#answers'):
        page.locator(selector).click()
        pdf = PdfReader(io.BytesIO(page.pdf(format='A4', prefer_css_page_size=True)))
        assert len(pdf.pages) == 1
        assert abs(float(pdf.pages[0].mediabox.width) - 595.28) < 3
    page.goto(base + "/teacher/vocabulary.html")
    if args.screenshots:
        args.screenshots.mkdir(parents=True, exist_ok=True)
        page.screenshot(path=str(args.screenshots / 'teacher-class.png'), full_page=True)
    page.locator("#goToBatch").click()
    for lesson, word in [('2', '晴天\tㄑㄧㄥˊ ㄊㄧㄢ\t1')]:
        page.locator('#batchForm [name="lesson"]').fill(lesson)
        page.locator('#batchForm textarea[name="words"]').fill(word)
        page.locator('#batchForm button[type="submit"]').click()
        page.locator("#batchConfirm").check()
        page.locator("#commitBatch").click()
        expect(page.locator("#batchNotice")).to_contain_text("已儲存 1 個詞語")
    assert page.evaluate("localStorage.getItem('write_practice_vocabulary_v2')") is None
    assert page.evaluate("JSON.parse(localStorage.getItem('wordtree.teacher.guest.v1:write_practice_vocabulary_v2')).words.length") == 2
    page.locator('#shareDetails').evaluate('(el) => el.open = true')
    page.locator('#shareToggleAll').click()
    with page.expect_download() as info: page.locator('#shareDownload').click()
    share = info.value.path()
    page.locator('#shareFile').set_input_files(share)
    page.locator('#shareTarget').select_option('')
    page.locator('#shareName').fill('分享匯入班')
    page.locator('#shareConfirmReadings').check()
    page.locator('#shareApply').click()
    expect(page.locator('#shareImportNotice')).to_contain_text('已將 2 個詞語匯入')
    page.locator('#bookSelect').select_option(index=0)
    page.reload()
    expect(page.locator("#bookSelect")).to_contain_text("測試班")
    page.locator('#examForm [name="from"]').fill('1')
    page.locator('#examForm [name="to"]').fill('2')
    page.locator('#examForm [name="count"]').fill('2')
    page.locator('#examForm details').evaluate('(el) => el.open = true')
    page.locator('#examForm [name="seed"]').fill('synthetic-seed')
    page.locator('#examForm button[type="submit"]').click()
    expect(page.locator('#examNotice')).to_contain_text('已儲存 2 題')
    get_exams = lambda: page.evaluate("JSON.parse(localStorage.getItem('wordtree.teacher.guest.v1:write_practice_vocabulary_v2')).exams")
    first = get_exams()[-1]
    assert {source['lesson'] for q in first['questions'] for source in q['sources']} == {1, 2}
    assert {q['word'] for q in first['questions']} == {'森林', '晴天'}
    page.locator('#examForm button[type="submit"]').click()
    expect(page.locator('#examHistoryNotice')).to_contain_text('已保存 2 份')
    second = get_exams()[-1]
    assert [(q['word'], q['sources']) for q in first['questions']] == [(q['word'], q['sources']) for q in second['questions']]
    page.locator('#examHistory a').filter(has_text='開啟考卷與解答').first.click()
    expect(page.locator('#examControls')).to_be_visible()
    saved_exam_url = page.url
    page.reload()
    expect(page.locator('#examControls')).to_be_visible()
    assert page.url == saved_exam_url
    if args.screenshots: page.screenshot(path=str(args.screenshots / 'teacher-exam.png'), full_page=True)
    assert len(PdfReader(io.BytesIO(page.pdf(format='A4', prefer_css_page_size=True))).pages) == 2
    page.locator('#questions').click()
    assert len(PdfReader(io.BytesIO(page.pdf(format='A4', prefer_css_page_size=True))).pages) == 1
    page.locator('#answers').click()
    assert len(PdfReader(io.BytesIO(page.pdf(format='A4', prefer_css_page_size=True))).pages) == 1
    page.locator('#recordReview').click()
    expect(page.locator('#reviewQuestions input')).to_have_count(2)
    page.locator('#childDetails').evaluate('(el) => el.open = true')
    page.locator('#childForm [name=name]').fill('小測')
    page.locator('#childForm button[type=submit]').click()
    chosen_word = first['questions'][0]['word']
    page.locator('#reviewQuestions input').first.check()
    page.locator('#saveReviewGrade').click()
    expect(page.locator('#reviewNotice')).to_contain_text('已將這次紀錄')
    first_child = page.locator('#reviewChild').input_value()
    page.locator('#childDetails').evaluate('(el) => el.open = true')
    page.locator('#childForm [name=name]').fill('另一位孩子')
    page.locator('#childForm button[type=submit]').click()
    expect(page.locator('#pendingReview')).to_contain_text('目前沒有')
    expect(page.locator('#retakeSubmit')).to_be_disabled()
    page.locator('#reviewChild').select_option(first_child)
    expect(page.locator('#retakeSubmit')).to_be_enabled()
    page.locator('#retakeSubmit').click()
    expect(page.locator('#examControls')).to_be_visible()
    exams = get_exams()
    assert len(exams) == 3
    assert [q['word'] for q in exams[-1]['questions']] == [chosen_word]
    page.goto(base + '/teacher/vocabulary.html')
    page.evaluate("""() => sessionStorage.setItem('edu-teacher-photo-transfer', JSON.stringify({createdAt:Date.now(),entries:[{word:'花園',pronunciation:['ㄏㄨㄚ','ㄩㄢˊ'],blanks:[2]}]}))""")
    page.goto(base + '/teacher/vocabulary.html?photo=1')
    page.get_by_role('button', name='帶入批次預覽').click()
    expect(page.locator('#batchForm textarea')).to_have_value('花園\tㄏㄨㄚ ㄩㄢˊ\t2')
    assert page.evaluate("sessionStorage.getItem('edu-teacher-photo-transfer')") is None
    assert not errors, errors
    page.evaluate("localStorage.setItem('write-practice-auth:test', 'marker')")
    for route in ('vocabulary.html', 'exam.html', 'review.html'):
        page.goto(base + '/teacher/' + route)
        expect(page.locator('#guestGuard')).to_be_visible()
        assert page.locator('html').get_attribute('data-guest-locked') == 'true'
    page.goto(base + '/teacher/vocabulary.html')
    expect(page.locator('#bookWorkspace')).to_be_hidden()
    page.evaluate("localStorage.removeItem('write-practice-auth:test')")
    page.reload()
    expect(page.locator('#bookWorkspace')).to_be_visible()
    other = page.context.new_page()
    other.goto(base + '/workbench/')
    other.evaluate("localStorage.setItem('write_practice_key', 'marker')")
    expect(page.locator('#guestGuard')).to_be_visible()
    other.evaluate("localStorage.removeItem('write_practice_key')")
    page.reload()
    page.evaluate("sessionStorage.setItem('edu-family-scope-v1', 'bad')")
    page.reload()
    expect(page.locator('#guestGuard')).to_be_visible()
    assert not outbound, outbound
    browser.close()
server.shutdown()
print("teacher guest batch workflow passed")
