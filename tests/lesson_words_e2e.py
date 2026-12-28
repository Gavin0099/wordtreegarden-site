import argparse
import functools
import http.server
import json
import threading
import traceback
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright, expect

WORDS = [
    {"word": "晴天", "pronunciation": ["ㄑㄧㄥˊ", "ㄊㄧㄢ"], "blanks": [1, 2]},
    {"word": "白雲", "pronunciation": ["ㄅㄞˊ", "ㄩㄣˊ"], "blanks": [1, 2]},
    {"word": "下雨", "pronunciation": ["ㄒㄧㄚˋ", "ㄩˇ"], "blanks": [1, 2]},
    {"word": "彩虹", "pronunciation": ["ㄘㄞˇ", "ㄏㄨㄥˊ"], "blanks": [1, 2]},
]
CONFLICT = [
    {"word": "晴天", "pronunciation": ["ㄑㄧㄥ", "ㄊㄧㄢ"], "blanks": [1, 2]},
]
META = {
    "publisher": "康軒",
    "year": "115",
    "grade": "3",
    "semester": "2",
    "edition": "",
    "lesson": "2",
}
PREFIX = "wordtree.teacher.guest.v1:"
VOCAB_KEY = PREFIX + "write_practice_vocabulary_v2"

parser = argparse.ArgumentParser()
parser.add_argument("--directory", required=True)
parser.add_argument("--browser", choices=("chrome", "chromium", "webkit", "msedge"), default="chrome")
parser.add_argument("--width", type=int, default=1280)
args = parser.parse_args()

root = Path(args.directory).resolve()
if not root.is_dir():
    parser.error("--directory 必須指向已建好的 hub")

catalog_data = {
    "version": "test-115",
    "attribution": "test",
    "editions": [
        {
            "publisher": publisher,
            "grade": 3,
            "lessons": [{
                "number": 2,
                "writing": "木",
                "recognition": "水",
                "title": "測試課",
                "extensions": ["木水"],
                "reference": "1234567890123",
            }],
        }
        for publisher in ("康軒", "南一", "翰林")
    ],
}
catalog = (root / "lesson-catalog.js").read_text(encoding="utf-8")
if "const INCLUDED = null;" not in catalog:
    raise SystemExit("FAIL catalog fixture: 找不到可替換的 INCLUDED")
catalog = catalog.replace(
    "const INCLUDED = null;",
    "const INCLUDED = " + json.dumps(catalog_data, ensure_ascii=False) + ";",
)
catalog = catalog.replace(
    "      if (!isVerifiedLesson(lesson))",
    "      lesson.extensions = [writing + recognition];\n"
    "      if (!isVerifiedLesson(lesson))",
)

class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        pass

class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 128  # the default of 5 refuses some of a page's parallel module requests


server = Server(
    ("127.0.0.1", 0),
    functools.partial(Handler, directory=str(root)),
)
threading.Thread(target=server.serve_forever, daemon=True).start()
base = f"http://127.0.0.1:{server.server_port}"
failures = []
requests = []
current_entries = WORDS

def check(name, fn):
    try:
        fn()
        print(f"PASS {name}", flush=True)
        return True
    except Exception as exc:
        failures.append(name)
        print(f"FAIL {name}: {type(exc).__name__}: {exc}", flush=True)
        return False

def assert_true(value, message):
    if not value:
        raise AssertionError(message)

def saved(page):
    return page.evaluate(
        """key => {
            const raw = localStorage.getItem(key);
            return raw === null ? null : JSON.parse(raw);
        }""",
        VOCAB_KEY,
    )

def raw_saved(page):
    return page.evaluate("key => localStorage.getItem(key)", VOCAB_KEY)

def open_photo(page, entries):
    global current_entries
    current_entries = entries
    # The previous photo frame stays until the new one is ready; only the new one has these entries.
    page.evaluate("document.querySelector('iframe[title=\"照片匯入詞語\"]')?.setAttribute('data-old', '')")
    page.locator(".exam-sources [data-source=photo]").click()
    expect(page.locator('iframe[title="照片匯入詞語"][data-old]')).to_have_count(0)
    frame = page.frame_locator('iframe[title="照片匯入詞語"]')
    frame.get_by_role("button", name="帶入").click()
    expect(page.locator("#words")).to_have_value("\n".join(f"{e['word']} {' '.join(e['pronunciation'])}" for e in entries))
    expect(page.locator("#lesson-words-open")).to_be_visible()

def form_fill(page):
    page.locator("#lesson-words-open").click()
    form = page.locator("form[data-lw-form]")
    expect(form).to_be_visible()
    for name in ("publisher", "grade", "semester"):
        form.locator(f'[name="{name}"]').select_option(META[name])
    for name in ("year", "edition", "lesson"):
        form.locator(f'[name="{name}"]').fill(META[name])
    return form

def preview(page, entries):
    form = form_fill(page)
    form.locator("[data-lw-preview]").click()
    rows = form.locator("[data-lw-row]")
    expect(rows).to_have_count(len(entries))
    for i, entry in enumerate(entries):
        expect(rows.nth(i)).to_contain_text(entry["word"])
        for syllable in entry["pronunciation"]:
            expect(rows.nth(i)).to_contain_text(syllable)
    return form, rows

def commit(form):
    form.locator("[data-lw-commit]").click()

def success(page):
    status = page.locator("#lesson-words-save [data-lw-status]")
    expect(status).to_contain_text("已儲存")
    expect(status).to_contain_text("這台瀏覽器")

def failure(page):
    status = page.locator("#lesson-words-save [data-lw-status]")
    expect(status).to_contain_text("沒有儲存")
    assert_true("已儲存" not in status.inner_text(), "失敗時不可顯示成功")

def library(page):
    page.locator('.exam-sources [data-source="textbook"]').click()
    details = page.locator("#lesson-words-library")
    expect(details).to_be_visible()
    if not details.evaluate("(e) => e.open"):
        details.locator("summary").click()
    return details

def paper_words(page):
    """The words as printed: the characters of each question, in order."""
    return page.locator("#pages .question").evaluate_all(
        "rows => rows.map(row => [...row.querySelectorAll('.character')].map(c => c.textContent).join(''))")

def accept_dialogs(page):
    page.on("dialog", lambda dialog: dialog.accept())

def check_storage_privacy(page):
    leaks = page.evaluate(
        """() => {
            const found = [];
            for (const [name, storage] of [
                ['localStorage', localStorage], ['sessionStorage', sessionStorage]
            ]) {
                for (let i = 0; i < storage.length; i++) {
                    const key = storage.key(i);
                    if (/data:image|blob:/i.test(key + ' ' + storage.getItem(key))) {
                        found.push(name + ':' + key);
                    }
                }
            }
            return found;
        }"""
    )
    assert_true(not leaks, f"儲存空間包含圖片資料: {leaks}")

try:
    with sync_playwright() as playwright:
        if args.browser == "webkit":
            browser = playwright.webkit.launch(headless=True)
        else:
            browser = playwright.chromium.launch(channel=None if args.browser == "chromium" else args.browser, headless=True)

        context = browser.new_context(
            service_workers="block",
            viewport={"width": args.width, "height": 900},
        )
        context.set_default_timeout(3000)
        expect.set_options(timeout=3000)

        def route_request(route):
            request = route.request
            parsed = urlparse(request.url)
            if parsed.hostname != "127.0.0.1" or request.method != "GET":
                requests.append(f"{request.method} {request.url}")
                route.abort()
                return
            if parsed.path == "/photo-capability.js":
                route.fulfill(
                    content_type="text/javascript",
                    body="export const photoAvailable = true;",
                )
            elif parsed.path == "/photo/index.html":
                entries = json.dumps(current_entries, ensure_ascii=False).replace("<", "\\u003c")
                route.fulfill(
                    content_type="text/html",
                    body=(
                        '<!doctype html><meta charset="utf-8">'
                        '<button type="button" id="apply">帶入</button>'
                        "<script>"
                        f"const entries = {entries};"
                        "document.querySelector('#apply').onclick = () => "
                        "parent.postMessage({type:'photo-apply',id:'fixture',entries},location.origin);"
                        "</script>"
                    ),
                )
            elif parsed.path == "/lesson-catalog.js":
                route.fulfill(content_type="text/javascript", body=catalog)
            else:
                route.continue_()

        context.route("**/*", route_request)
        page = context.new_page()
        accept_dialogs(page)
        page.goto(base + "/tools/chinese-exam/", wait_until="domcontentloaded")

        ready = check("訪客可帶入照片詞語並看到儲存按鈕", lambda: open_photo(page, WORDS))

        if ready:
            def list_test():
                form = form_fill(page)
                form.locator('[name="kind"]').select_option('list')
                form.locator('[name="listName"]').fill('期中考複習')
                form.locator('[name="year"]').fill('115')
                form.locator('[name="grade"]').select_option('3')
                form.locator('[name="semester"]').select_option('2')
                form.locator('[data-lw-preview]').click()
                expect(form.locator('[data-lw-row]')).to_have_count(4)
                commit(form)
                success(page)
                page.reload(wait_until='domcontentloaded')
                details = library(page)
                details.locator('[data-lw-lesson]').select_option(label='期中考複習（自訂詞單，4 個詞）')
                details.locator('[data-lw-none]').click()
                details.locator('[data-lw-all]').click()
                details.locator('[data-lw-use]').click()
                assert_true('晴天' in page.locator('#words').input_value(), '未帶入詞語')
                details.locator('[data-lw-delete-list]').click()
                # Deleting waits for the storage lock, so look only once the page shows the result.
                expect(details.locator('[data-lw-lesson] option')).to_have_count(0)
                assert_true(not any(b['name'] == '期中考複習' for b in saved(page)['books']), '詞單未刪除')
                open_photo(page, WORDS)
            check('照片詞語存成詞單，重新載入、使用並刪除', list_test)

            def cancel_test():
                before = raw_saved(page)
                form, rows = preview(page, WORDS)
                for i in range(4):
                    assert_true(rows.nth(i).get_attribute("data-state") == "new", "應為新增")
                form.locator("[data-lw-cancel]").click()
                expect(form).to_be_hidden()
                assert_true(raw_saved(page) == before, "取消後詞庫被修改")
            check("取消不寫入", cancel_test)

            def first_save():
                form, rows = preview(page, WORDS)
                for i in range(4):
                    expect(rows.nth(i)).to_have_attribute("data-state", "new")
                button = form.locator("[data-lw-commit]")
                button.evaluate("(e) => { e.click(); e.click(); }")
                success(page)
                data = saved(page)
                assert_true(data is not None, "沒有寫入訪客詞庫")
                matched = [w for w in data["words"] if w["word"] in [x["word"] for x in WORDS]]
                assert_true(len(matched) == 4, f"應有 4 個詞，實際 {len(matched)}")
                assert_true(all(w["confirmed"] for w in matched), "詞語應已確認")
                assert_true(
                    all(
                        next(w for w in matched if w["word"] == entry["word"])["pronunciation"]
                        == entry["pronunciation"]
                        for entry in WORDS
                    ),
                    "儲存的注音不符",
                )
            saved_ok = check("連按兩次只儲存一次，並寫入四個已確認詞語", first_save)

            if saved_ok:
                def repeat_test():
                    form, rows = preview(page, WORDS)
                    for i in range(4):
                        expect(rows.nth(i)).to_have_attribute("data-state", "same")
                        expect(rows.nth(i)).to_contain_text("已有")
                    before = saved(page)
                    commit(form)
                    success(page)
                    after = saved(page)
                    assert_true(len(after["words"]) == len(before["words"]), "重複儲存新增了詞語")
                check("重複儲存顯示已有", repeat_test)

                def conflict_test():
                    open_photo(page, CONFLICT)
                    form, rows = preview(page, CONFLICT)
                    row = rows.first
                    expect(row).to_have_attribute("data-state", "conflict")
                    expect(row).to_contain_text("注音不同")
                    expect(row).to_contain_text("ㄑㄧㄥˊ")
                    expect(row.locator("[data-lw-replace]")).not_to_be_checked()
                    commit(form)
                    success(page)
                    word = next(w for w in saved(page)["words"] if w["word"] == "晴天")
                    assert_true(word["pronunciation"] == WORDS[0]["pronunciation"], "原注音遭取代")
                    # Ticking the box replaces it; saving the first reading again puts it back.
                    for entries in (CONFLICT, WORDS[:1]):
                        open_photo(page, entries)
                        form, rows = preview(page, entries)
                        rows.first.locator("[data-lw-replace]").check()
                        commit(form)
                        success(page)
                        word = next(w for w in saved(page)["words"] if w["word"] == "晴天")
                        assert_true(word["pronunciation"] == entries[0]["pronunciation"], "勾選後沒有取代注音")
                check("注音不同時預設保留原注音", conflict_test)

                def moved_lines_test():
                    two = [dict(WORDS[0], word="長大", pronunciation=["ㄓㄤˇ", "ㄉㄚˋ"], blanks=[1]),
                           dict(WORDS[0], word="長大", pronunciation=["ㄔㄤˊ", "ㄉㄚˋ"], blanks=[2])]
                    open_photo(page, two)
                    lines = page.locator("#words").input_value().splitlines()
                    page.locator("#words").fill("\n".join(reversed(lines)))
                    form, rows = preview(page, two[::-1])
                    form.locator("[data-lw-commit]").click()
                    success(page)
                    word = next(w for w in saved(page)["words"] if w["word"] == "長大")
                    assert_true(word["pronunciation"] == two[1]["pronunciation"] and word["blanks"] == [2],
                                f"移動行後挖空跟錯注音: {word}")
                    page.evaluate("""key => { const d = JSON.parse(localStorage.getItem(key));
                        d.words = d.words.filter(w => w.word !== '長大'); localStorage.setItem(key, JSON.stringify(d)); }""", VOCAB_KEY)
                check("移動詞語的行，挖空仍跟著原本的注音", moved_lines_test)

                def reopen_test():
                    page.close()
                    reopened = context.new_page()
                    accept_dialogs(reopened)
                    reopened.goto(base + "/tools/chinese-exam/", wait_until="domcontentloaded")
                    return reopened
                page = reopen_test()

                def use_and_exam():
                    details = library(page)
                    expect(details.locator("summary")).to_contain_text("我的詞庫（1 份）")
                    expect(details.locator("[data-lw-word]")).to_have_count(4)
                    for checkbox in details.locator("[data-lw-word] input[type=checkbox]").all():
                        expect(checkbox).to_be_checked()
                    details.locator("[data-lw-use]").click()
                    text = page.locator("#words").input_value()
                    for entry in WORDS:
                        assert_true(entry["word"] in text, f"缺少 {entry['word']}")
                    assert_true(len([line for line in text.splitlines() if line.strip()]) == 4, "輸入應有四行")
                    page.locator("#type").select_option("character")
                    page.locator("#generate").click()
                    expect(page.locator("#child")).to_be_enabled()
                    expect(page.locator("#answers")).to_be_enabled()
                    page.locator("#child").click()
                    child = paper_words(page)
                    page.locator("#answers").click()
                    answers = paper_words(page)
                    assert_true(sorted(answers) == sorted(e["word"] for e in WORDS), f"答案不符: {answers}")
                    assert_true(child == ["　　"] * 4, f"孩子卷洩漏: {child}")
                    page.locator("#type").select_option("mixed")
                    page.locator("#generate").click()
                    expect(page.locator("#child")).to_be_enabled()
                    page.locator("#child").click()
                    mixed_child = paper_words(page)
                    mixed_blanks = page.locator("#pages .reading-write").count()
                    page.locator("#answers").click()
                    mixed_answers = paper_words(page)
                    assert_true(sorted(mixed_answers) == sorted(e["word"] for e in WORDS), f"混合答案不符: {mixed_answers}")
                    hidden = sum(word.count("　") for word in mixed_child)
                    assert_true(hidden + mixed_blanks == 8, f"混合題型每字應只考一種: {hidden}+{mixed_blanks}")
                check("重開後從課本詞庫使用四詞並產生孩子卷、答案與混合題型", use_and_exam)

                def edit_test():
                    details = library(page)
                    row = details.locator("[data-lw-word]").filter(has_text="彩虹")
                    row.locator("[data-lw-edit]").click()
                    edit = details.locator("form[data-lw-edit-form]")
                    edit.locator('[name="word"]').fill("彩霞")
                    edit.locator('[name="pronunciation"]').fill("ㄘㄞˇ ㄒㄧㄚˊ")
                    edit.locator("[data-lw-edit-save]").click()
                    expect(edit).to_have_count(0)  # the open form also shows the new word
                    expect(details.locator("[data-lw-word]").filter(has_text="彩霞")).to_be_visible()
                    assert_true(any(w["word"] == "彩霞" for w in saved(page)["words"]), "編輯未保存")
                check("編輯已存詞語", edit_test)

                def delete_test():
                    details = library(page)
                    details.locator("[data-lw-word]").filter(has_text="彩霞").locator("[data-lw-delete]").click()
                    expect(details.locator("[data-lw-word]")).to_have_count(3)
                    assert_true(not any(w["word"] == "彩霞" for w in saved(page)["words"]), "刪除未保存")
                check("確認後刪除詞語", delete_test)

                def merge_test():
                    page.locator("#words").fill("大海 ㄉㄚˋ ㄏㄞˇ")
                    details = library(page)
                    details.locator("[data-lw-merge]").click()
                    text = page.locator("#words").input_value()
                    assert_true("大海" in text and "晴天" in text and "白雲" in text and "下雨" in text,
                                f"合併內容不完整: {text}")
                check("合併詞庫至目前內容", merge_test)

                def worksheet_test():
                    worksheet = context.new_page()
                    accept_dialogs(worksheet)
                    try:
                        worksheet.goto(base + "/tools/chinese-worksheet/", wait_until="domcontentloaded")
                        worksheet.locator('[data-source="textbook"]').click()
                        details = worksheet.locator("#lesson-words-library")
                        expect(details).to_be_visible()
                        expect(details.locator("summary")).to_contain_text("我的詞庫（1 份）")
                        if not details.evaluate("(e) => e.open"):
                            details.locator("summary").click()
                        details.locator("[data-lw-use]").click()
                        text = worksheet.locator("#zh-input").input_value()
                        for word in ("晴天", "白雲", "下雨"):
                            assert_true(word in text, f"練習紙缺少 {word}")
                    finally:
                        worksheet.close()
                check("練習紙可找到詞庫並帶入", worksheet_test)

        def storage_failure_test(kind):
            test_context = browser.new_context(
                service_workers="block",
                viewport={"width": args.width, "height": 900},
            )
            test_context.set_default_timeout(3000)
            test_context.route("**/*", route_request)
            if kind == "no-locks":
                test_context.add_init_script(
                    "Object.defineProperty(navigator, 'locks', {value: undefined, configurable: true});"
                )
            elif kind == "quota":
                test_context.add_init_script(
                    """(() => {
                        const original = Storage.prototype.setItem;
                        Storage.prototype.setItem = function(key, value) {
                            if (key.startsWith('wordtree.teacher.guest.v1:')) {
                                throw new DOMException('quota exceeded', 'QuotaExceededError');
                            }
                            return original.call(this, key, value);
                        };
                    })();"""
                )
            p = test_context.new_page()
            accept_dialogs(p)
            try:
                p.goto(base + "/tools/chinese-exam/", wait_until="domcontentloaded")
                open_photo(p, WORDS)
                form, _ = preview(p, WORDS)
                before = raw_saved(p)
                commit(form)
                failure(p)
                expect(form).to_be_visible()
                expect(form.locator("[data-lw-row]")).to_have_count(4)
                assert_true(raw_saved(p) == before, "失敗時仍寫入詞庫")
                check_storage_privacy(p)
            finally:
                test_context.close()

        check("沒有 Web Locks 時失敗且保留表單", lambda: storage_failure_test("no-locks"))
        check("localStorage 空間不足時失敗且保留表單", lambda: storage_failure_test("quota"))

        def offline_test():
            offline_context = browser.new_context(service_workers="block")
            offline_context.set_default_timeout(3000)
            offline_context.route("**/*", route_request)
            p = offline_context.new_page()
            accept_dialogs(p)
            try:
                p.goto(base + "/tools/chinese-exam/", wait_until="domcontentloaded")
                open_photo(p, WORDS)
                form, _ = preview(p, WORDS)
                offline_context.set_offline(True)
                commit(form)
                success(p)
                assert_true(len(saved(p)["words"]) == 4, "離線儲存未寫入四個詞語")
                check_storage_privacy(p)
            finally:
                offline_context.close()
        check("離線時仍可儲存", offline_test)

        def responsive_test():
            details = library(page)
            for width in (360, 390, 1280):
                page.set_viewport_size({"width": width, "height": 900})
                wide = page.evaluate("""() => document.documentElement.scrollWidth <= document.documentElement.clientWidth ? [] :
                    [...document.querySelectorAll('body *')].filter(e => e.getBoundingClientRect().right > document.documentElement.clientWidth + 1)
                      .slice(0, 8).map(e => `${e.tagName}#${e.id}.${e.className} ${Math.round(e.getBoundingClientRect().right)}`)
                      .concat(String(document.documentElement.scrollWidth))""")
                assert_true(not wide, f"{width}px 有水平捲動: {wide}")
                for button in details.locator("button:visible").all():
                    rect = button.bounding_box()
                    assert_true(rect and rect["width"] >= 44 and rect["height"] >= 44,
                                f"{width}px 觸控目標不足 44px: {button.inner_text()}")
        check("360、390、1280 無水平捲動且詞庫按鈕可觸控", responsive_test)
        check("localStorage 與 sessionStorage 不含圖片資料", lambda: check_storage_privacy(page))
        check("所有請求均為 127.0.0.1 的 GET", lambda: assert_true(not requests, str(requests)))
        context.close()
        browser.close()
finally:
    server.shutdown()
    server.server_close()

if failures:
    raise SystemExit(1)
