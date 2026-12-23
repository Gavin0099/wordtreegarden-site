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


STORY_ART = {
    'my-breakfast': 'breakfast',
    'my-pet-cat': 'pet-cat',
    'in-my-classroom': 'in-my-classroom',
    'a-rainy-day': 'a-rainy-day',
    'sunday-with-my-family': 'sunday-with-my-family',
    'after-school-sports': 'after-school-sports',
}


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


def wait_until(page, expression):
    # wait_for_function evaluates strings inside the page, which the site CSP blocks in Chromium.
    for _ in range(100):
        if page.evaluate(expression):
            return
        page.wait_for_timeout(100)
    raise AssertionError(f'Timed out: {expression}')


def check_print_headroom(page, story_id):
    # A4 leaves 273mm inside the margins. Fonts differ by device, so keep spare room for extra lines.
    page.set_viewport_size({'width': 703, 'height': 900})  # 186mm, the printable width
    try:
        height = page.locator('.student-sheet').bounding_box()['height'] * 25.4 / 96
        assert height <= 263, (story_id, f'{height:.1f}mm of 273mm')
    finally:
        page.set_viewport_size({'width': 1440, 'height': 900})


def check_art(page, story_id, width):
    image = page.locator('.student-sheet .story-exam-art')
    slug = STORY_ART[story_id]
    expect(page.locator('.parent-answer-sheet .story-exam-art')).to_have_count(0)
    expect(image).to_be_visible()
    expect(image).to_have_attribute('src', f'/assets/story-{slug}.webp')
    assert image.get_attribute('alt').strip()
    assert image.evaluate('async img => { await img.decode(); return [img.naturalWidth, img.naturalHeight]; }') == [960, 640]
    if width == 390:
        layout = image.evaluate('''img => {
            const passage = img.parentElement;
            const text = document.createRange();
            text.selectNode(passage.lastChild);
            const art = img.getBoundingClientRect();
            const box = passage.getBoundingClientRect();
            return {centerOffset: art.left + art.width / 2 - (box.left + box.width / 2),
                    aboveText: art.bottom <= text.getBoundingClientRect().top};
        }''')
        assert abs(layout['centerOffset']) < 1 and layout['aboveText'], layout
    page.emulate_media(media='print')
    try:
        assert 45 <= image.bounding_box()['width'] * 25.4 / 96 <= 55, story_id
        if width == 1440:
            check_print_headroom(page, story_id)
    finally:
        page.emulate_media(media='null')


def check_pdf(page, title, with_answers, with_art=False):
    pdf = page.pdf(prefer_css_page_size=True)
    assert pdf.startswith(b'%PDF'), title
    pages = PdfReader(BytesIO(pdf)).pages
    assert len(pages) == (2 if with_answers else 1), (title, with_answers, len(pages))
    for index, sheet in enumerate(pages):
        assert abs(float(sheet.mediabox.width) - 595.28) < 2, (title, sheet.mediabox)
        assert abs(float(sheet.mediabox.height) - 841.89) < 2, (title, sheet.mediabox)
        assert len(sheet.images) == int(with_art and index == 0), (title, index, list(sheet.images.keys()))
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
    check_art(page, 'my-breakfast', width)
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

    check_art(page, 'my-pet-cat', width)
    check_pdf(page, 'My Pet Cat', with_answers=False, with_art=True)
    answers.check()
    expect(parent.get_by_role('heading', name='My Pet Cat', exact=True)).to_be_visible()
    expect(parent).to_contain_text(TRANSLATION)
    expect(parent).to_contain_text('貓：cat')
    expect(parent).to_contain_text('I see a duck outside.')
    expect(parent).to_contain_text('C. A cat.')
    expect(parent).to_contain_text(EXPLANATION)
    expect(student).not_to_contain_text(TRANSLATION)
    assert_no_overflow(page, width)
    check_pdf(page, 'My Pet Cat', with_answers=True, with_art=True)

    answers.uncheck()
    expect(parent).to_have_count(0)
    check_art(page, 'my-pet-cat', width)
    page.evaluate('''() => {
        window.print = () => { window.storyPrintRequested = true; };
        document.querySelector('#story-print').addEventListener('click', () => {
            window.storyPrintedDuringClick = window.storyPrintRequested === true;
        }, { once: true });
    }''')
    print_button.click()
    assert page.evaluate('window.storyPrintedDuringClick === true')

    topic.select_option('')
    grade.select_option('')
    for stories in STORIES_BY_GRADE.values():
        for story_id, title in stories.items():
            choice.select_option(story_id)
            expect(student.get_by_role('heading', name=title, exact=True)).to_be_visible()
            check_art(page, story_id, width)
            assert_no_overflow(page, width)
            if width == 1440:
                check_pdf(page, title, with_answers=False, with_art=True)
                answers.check()
                expect(parent.get_by_role('heading', name=title, exact=True)).to_be_visible()
                check_art(page, story_id, width)
                check_pdf(page, title, with_answers=True, with_art=True)
                answers.uncheck()


def check_print_waits_for_art(browser, base, fail_image):
    page = browser.new_page(viewport={'width': 390, 'height': 900}, service_workers='block')
    try:
        held_requests = []
        slug = 'a-rainy-day' if fail_image else 'breakfast'
        page.route(f'**/assets/story-{slug}.webp', lambda route: held_requests.append(route))
        page.goto(f'{base}/tools/english-story-exam/', wait_until='domcontentloaded')
        if fail_image:
            page.locator('#story-choice').select_option('a-rainy-day')
        page.evaluate('''() => {
            window.print = () => {
                const image = document.querySelector('.story-exam-art');
                window.printedArt = image ? image.naturalWidth : 0;
            };
        }''')
        image = page.locator('.story-exam-art')
        expect(image).to_be_visible()
        button = page.locator('#story-print')
        button.click()
        expect(button).to_be_disabled()
        assert page.evaluate('window.printedArt === undefined')
        assert len(held_requests) == 1
        if fail_image:
            held_requests[0].abort()
            wait_until(page, 'window.printedArt === 0')
            expect(image).to_have_count(0)
            assert_no_overflow(page, 390)
            check_pdf(page, 'A Rainy Day', with_answers=False)
        else:
            held_requests[0].continue_()
            wait_until(page, 'window.printedArt === 960')
        expect(button).to_be_enabled()
    finally:
        page.close()


def main(directory, channel):
    handler = partial(QuietHandler, directory=str(Path(directory).resolve()))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server:
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch(channel=channel)
                base = f'http://127.0.0.1:{server.server_port}'
                for width in (360, 390, 1440):
                    page = browser.new_page(viewport={'width': width, 'height': 900})
                    errors = []
                    page.on('pageerror', lambda error: errors.append(str(error)))
                    check_story_exam(page, base, width)
                    assert not errors, (width, errors)
                    page.close()
                for fail_image in (False, True):
                    check_print_waits_for_art(browser, base, fail_image)
                browser.close()
        finally:
            server.shutdown()
            thread.join()
    print('EN-TW07 story exam UI checks passed (360/390/1440px, A4 PDFs for six stories, delayed and failed art)')


if __name__ == '__main__':
    main(*sys.argv[1:])
