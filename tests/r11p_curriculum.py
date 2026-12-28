"""Exercise private curriculum import and lookup using only synthetic material."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import threading

from playwright.sync_api import expect, sync_playwright


ROUTE = "/tools/chinese-curriculum/"


def upload(name, data):
    return {"name": name, "mimeType": "application/json", "buffer": json.dumps(data).encode("utf-8")}


def materials(publisher, digest, word, *, year=115, grade=2, term=1):
    edition = {"academic_year": year, "publisher": publisher, "grade": grade, "semester": term}
    lessons = [
        {"number": number, "characters": [{"character": char, "kind": kind}], "pedia": {
            "status": status,
            "title": f"合成課次 {number}",
            "url": f"https://pedia.cloud.edu.tw/Bookmark/TCollection?TextNameId={9900 + number}",
        }}
        for number, char, kind, status in (
            (1, word, "writing", "match"),
            (2, "雨", "recognition", "match"),
            (3, "雲", "writing", "different"),
        )
    ]
    source = {"file": "synthetic.xlsx", "sha256": digest * 64}
    return [
        upload("candidate.json", {
            "schema_version": 1, "status": "candidate", "source": source,
            "editions": [{**edition, "lessons": lessons}],
        }),
        upload("comparison.json", {
            "workbook": source,
            "results": [
                {**edition, "lesson": lesson["number"], "detail_url": lesson["pedia"]["url"], "status": lesson["pedia"]["status"]}
                for lesson in lessons
            ],
        }),
    ]


def import_files(page, files):
    options = page.locator("#import-options")
    if not options.evaluate("element => element.open"):
        options.locator("summary").click()
    page.locator("#curriculum-files").set_input_files(files)
    page.get_by_role("button", name="匯入到此裝置").click()


def check(browser, base, screenshot):
    blocked = []
    with browser.new_context(service_workers='block', viewport={"width": 390, "height": 844}, locale="zh-TW") as context:
        def pin_to_loopback(route):
            if route.request.url.startswith(base + "/"):
                route.continue_()
            else:
                blocked.append(route.request.url)
                route.abort()

        context.route("**/*", pin_to_loopback)
        page = context.new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(base + "/workbench/")
        resources = page.get_by_role("navigation", name="準備其他練習")
        expect(resources.get_by_role("link", name="國字課次查詢 →", exact=True)).to_have_count(0)
        page.goto(base + ROUTE)
        assert page.url == base + ROUTE
        assert "noindex" in page.locator('meta[name="robots"]').get_attribute("content")
        expect(page.get_by_role("button", name="查詢", exact=True)).to_be_disabled()
        other_tab = context.new_page()
        other_tab.goto(base + ROUTE)

        import_files(page, materials("康軒", "a", "木"))
        expect(page.locator("#import-status")).to_have_text("已匯入 1 個教材版本。")
        expect(page.locator("#coverage")).to_contain_text("2 / 3")
        import_files(other_tab, materials("南一", "b", "林"))
        expect(other_tab.locator("#import-status")).to_have_text("已匯入 1 個教材版本。")

        page.reload()
        publishers = page.locator("#curriculum-publisher")
        expect(publishers.locator("option")).to_have_count(2)
        expect(page.locator("#import-options")).not_to_have_attribute("open", "")
        import_files(page, materials("翰林", "c", "花", year=114, grade=3, term=2))
        expect(publishers.locator("option")).to_have_count(3)
        expect(publishers).to_have_value("翰林")
        expect(page.locator("#curriculum-year")).to_have_value("114")
        expect(page.locator("#curriculum-grade")).to_have_value("3")
        expect(page.locator("#curriculum-term")).to_have_value("2")
        publishers.select_option("康軒")
        expect(page.locator("#curriculum-year")).to_have_value("115")
        expect(page.locator("#curriculum-grade")).to_have_value("2")
        expect(page.locator("#curriculum-term")).to_have_value("1")
        expect(page.locator("#curriculum-course option:checked")).to_contain_text("aaaaaaaa")
        page.locator("#curriculum-characters").fill("木雨雲")
        page.get_by_role("button", name="查詢", exact=True).click()
        results = page.locator("#lookup-results > li")
        expect(results.nth(0)).to_contain_text("第 1 課 合成課次 1・習寫")
        expect(results.nth(1)).to_contain_text("第 2 課 合成課次 2・認讀")
        expect(results.nth(2)).to_contain_text("未找到比對一致的收錄課次")

        page.locator("#curriculum-lesson").select_option("2")
        page.get_by_role("button", name="查詢", exact=True).click()
        expect(results.nth(0)).to_contain_text("未找到比對一致的收錄課次")
        expect(results.nth(1)).to_contain_text("認讀")
        expect(page.locator("#practice-lesson")).to_be_hidden()
        page.locator("#curriculum-lesson").select_option("1")
        page.locator("#practice-lesson").click()
        expect(page.locator("#zh-input")).to_have_value("木")
        assert "木" not in page.url
        page.locator("#zh-generate").click()
        expect(page.locator("#zh-download")).to_be_enabled(timeout=16000)
        with page.expect_download(timeout=45000) as output:
            page.locator("#zh-download").click()
        assert output.value.path().read_bytes().startswith(b"%PDF-")
        page.goto(base + ROUTE)

        import_files(page, {"name": "invalid.json", "mimeType": "application/json", "buffer": b"{"})
        expect(page.locator("#import-status")).to_contain_text("無法讀取 JSON")
        expect(publishers.locator("option")).to_have_count(3)
        page.reload()
        expect(publishers.locator("option")).to_have_count(3)
        expect(publishers.locator("option").nth(1)).to_contain_text("南一")
        page.locator("#curriculum-characters").fill("木雨雲")
        page.get_by_role("button", name="查詢", exact=True).click()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1")
        if screenshot:
            screenshot.parent.mkdir(parents=True, exist_ok=True)
            page.screenshot(path=screenshot, full_page=True)
        assert not blocked and not errors, (blocked, errors)

    with browser.new_context() as other:
        page = other.new_page()
        page.goto(base + ROUTE)
        expect(page.get_by_role("button", name="查詢", exact=True)).to_be_disabled()
        expect(page.locator("#curriculum-course")).to_have_text("請先匯入教材")


class QuietHandler(SimpleHTTPRequestHandler):
    # Reuse connections: a new one for every file runs a busy machine out of ports, and
    # scripts then go missing at random (ERR_ADDRESS_IN_USE, ERR_NO_BUFFER_SPACE).
    protocol_version = 'HTTP/1.1'

    def log_message(self, *args):
        pass


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--directory", type=Path, required=True)
    parser.add_argument("--receipt", type=Path, required=True)
    parser.add_argument("--screenshot", type=Path)
    parser.add_argument("--channel", choices=("chrome", "msedge", "chromium"), default="chrome")
    args = parser.parse_args()
    handler = partial(QuietHandler, directory=args.directory.resolve())
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            with sync_playwright() as playwright:
                browser = playwright.chromium.launch(channel=None if args.channel == "chromium" else args.channel)
                check(browser, f"http://127.0.0.1:{server.server_port}", args.screenshot)
                browser.close()
        finally:
            server.shutdown()
            thread.join()
    receipt = {"status": "passed", "channel": args.channel, "fixture": "synthetic", "route": ROUTE,
               "checks": ["empty state", "candidate and comparison import", "two tabs preserve both versions",
                          "three publisher filters with synthetic inputs", "lesson and literacy category lookup",
                          "writing characters to PDF", "mismatches excluded", "invalid JSON preserves prior data",
                          "reload", "separate browser context", "mobile-sized viewport", "zero outbound requests"]}
    args.receipt.parent.mkdir(parents=True, exist_ok=True)
    args.receipt.write_text(json.dumps(receipt, indent=2) + "\n", encoding="utf-8")
    print("Private curriculum import and lookup passed.")


if __name__ == "__main__":
    main()
