import sys
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from io import BytesIO
from pathlib import Path
from unicodedata import normalize

from playwright.sync_api import expect, sync_playwright
from pypdf import PdfReader


STORIES_BY_GRADE = {
    '低年級': {'my-breakfast': 'My Breakfast', 'my-pet-cat': 'My Pet Cat'},
    '中年級': {'in-my-classroom': 'In My Classroom', 'a-rainy-day': 'A Rainy Day'},
    '高年級': {'sunday-with-my-family': 'Sunday with My Family', 'after-school-sports': 'After-School Sports'},
}
TRANSLATION = '我的寵物是一隻貓。'
EXPLANATION = '第三句說鳥停在樹上。'


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def copyfile(self, source, outputfile):
        try:
            super().copyfile(source, outputfile)
        except ConnectionError:
            # Closing or navigating the browser can cancel pending asset requests.
            pass


def assert_no_overflow(page, width):
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), f'Horizontal overflow at {width}px'


def check_pdf(page, title, with_answers):
    pdf = page.pdf(prefer_css_page_size=True)
    assert pdf.startswith(b'%PDF'), title
    pages = PdfReader(BytesIO(pdf)).pages
    assert len(pages) == (2 if with_answers else 1), (title, with_answers, len(pages))
    for sheet in pages:
        assert abs(float(sheet.mediabox.width) - 595.28) < 2, (title, sheet.mediabox)
        assert abs(float(sheet.mediabox.height) - 841.89) < 2, (title, sheet.mediabox)
        content = ' '.join(sheet.extract_text().split())
        for required in (title, 'Part A', 'Part B', 'Part C', 'wordtreegarden.com'):
            assert required in content, (title, required)
        assert 'PDF' not in content, (title, 'Print controls are visible in PDF')
    # PDF font mappings can use equivalent CJK compatibility characters.
    student = ''.join(normalize('NFKC', pages[0].extract_text()).split())
    assert '答案與解析' not in student and TRANSLATION not in student
    if with_answers:
        parent = ''.join(normalize('NFKC', pages[1].extract_text()).split())
        assert '答案與解析' in parent and '短文繁中譯文' in parent, title
        if title == 'My Pet Cat':
            assert TRANSLATION in parent and EXPLANATION in parent, parent


def check_story_exam(page, base, width):
    page.goto(f'{base}/resources/')
    page.locator('#english').get_by_role('link', name='英文情境短文考卷').click()
    expect(page).to_have_url(f'{base}/tools/english-story-exam/')
    expect(page.get_by_text('依台灣國小基礎字彙與生活句型自編原創，非出版社課本。')).to_be_visible()

    grade = page.get_by_label('年段', exact=True)
    topic = page.get_by_label('主題', exact=True)
    choice = page.get_by_label('篇目', exact=True)
    answers = page.get_by_role('checkbox', name='附家長答案與解析頁')
    print_button = page.get_by_role('button', name='列印／存成 PDF')
    student = page.locator('.student-sheet')
    parent = page.locator('.parent-answer-sheet')

    expect(choice.locator('option')).to_have_count(6)
    expect(student.get_by_role('heading', name='My Breakfast', exact=True)).to_be_visible()
    expect(answers).not_to_be_checked()
    expect(parent).to_have_count(0)
    expect(student.get_by_text('姓名', exact=True)).to_be_visible()
    expect(student.get_by_text('日期', exact=True)).to_be_visible()
    expect(student.locator('.story-exam-vocabulary > li .story-writing-line')).to_have_count(4)
    expect(student.get_by_role('img', name='Blank')).to_have_count(3)
    expect(student.locator('.story-exam-options')).to_have_count(3)
    expect(student.locator('.story-exam-options > li')).to_have_count(9)
    assert_no_overflow(page, width)

    for band, stories in STORIES_BY_GRADE.items():
        grade.select_option(label=band)
        assert choice.locator('option').evaluate_all('options => options.map(option => option.value)') == list(stories)
    grade.select_option(label='低年級')
    choice.select_option('my-pet-cat')
    expect(student.get_by_role('heading', name='My Pet Cat', exact=True)).to_be_visible()
    expect(student.get_by_text('My pet is a cat.', exact=False)).to_be_visible()
    expect(student).not_to_contain_text(TRANSLATION)

    topic.select_option(label='學校與文具')
    expect(choice).to_be_disabled()
    expect(print_button).to_be_disabled()
    expect(student).to_have_count(0)
    expect(page.get_by_text('沒有符合條件的短文，請更換年段或主題。')).to_be_visible()
    topic.select_option(label='動物')
    expect(choice.locator('option')).to_have_count(1)
    expect(choice).to_have_value('my-pet-cat')

    check_pdf(page, 'My Pet Cat', with_answers=False)
    answers.check()
    expect(parent.get_by_role('heading', name='My Pet Cat', exact=True)).to_be_visible()
    expect(parent).to_contain_text(TRANSLATION)
    expect(parent).to_contain_text('貓：cat')
    expect(parent).to_contain_text('I see a duck outside.')
    expect(parent).to_contain_text('C. A cat.')
    expect(parent).to_contain_text(EXPLANATION)
    expect(student).not_to_contain_text(TRANSLATION)
    assert_no_overflow(page, width)
    check_pdf(page, 'My Pet Cat', with_answers=True)

    answers.uncheck()
    expect(parent).to_have_count(0)
    check_pdf(page, 'My Pet Cat', with_answers=False)
    page.evaluate('window.print = () => { window.storyPrintRequested = true; }')
    print_button.click()
    assert page.evaluate('window.storyPrintRequested === true')

    if width == 1440:
        topic.select_option('')
        grade.select_option('')
        answers.check()
        for stories in STORIES_BY_GRADE.values():
            for story_id, title in stories.items():
                choice.select_option(story_id)
                expect(parent.get_by_role('heading', name=title, exact=True)).to_be_visible()
                check_pdf(page, title, with_answers=True)


def main(directory, channel):
    handler = partial(QuietHandler, directory=str(Path(directory).resolve()))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server:
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch(channel=channel)
                for width in (360, 1440):
                    page = browser.new_page(viewport={'width': width, 'height': 900})
                    errors = []
                    page.on('pageerror', lambda error: errors.append(str(error)))
                    check_story_exam(page, f'http://127.0.0.1:{server.server_port}', width)
                    assert not errors, (width, errors)
                    page.close()
                browser.close()
        finally:
            server.shutdown()
            thread.join()
    print('EN-TW07 story exam UI checks passed (360px and 1440px, 0 pageerror, A4 PDFs for all six stories)')


if __name__ == '__main__':
    main(*sys.argv[1:])
