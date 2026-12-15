"""Exercise the on-demand legacy backup reader against two controlled identities."""
import argparse
from copy import deepcopy
from functools import partial
from http.server import ThreadingHTTPServer
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import threading
from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import expect, sync_playwright
from r11ux_family_browser import (
    ROOT, SDK, PROJECT, OWNER_A, OWNER_B, FAMILY_A, FAMILY_B, CHILD_A, CHILD_B, SDK_FIXTURE, QuietHandler,
)

SECOND = "30000000-0000-0000-0000-000000000099"


def fixture(owner_tag, word, phonetic):
    stamp = "2026-11-11T03:20:00.000Z"
    book = {"id": "book-" + owner_tag, "name": "PRIVATE_" + owner_tag, "publisher": "康軒",
            "year": 115, "grade": 2, "semester": 1, "edition": "合成"}
    word_data = {"word": word, "pronunciation": [phonetic], "blanks": [1]}
    course = {"academicYear": 115, "publisher": "康軒", "grade": 2, "semester": 1,
              "sourceVersion": "fixture", "lesson": 1, "confirmed": True}
    return {
        "format": "chinese-writing-practice-backup", "version": 1, "exportedAt": stamp,
        "vocabulary": {
            "books": [book],
            "words": [{"id": "word", "bookId": book["id"], "lesson": 1, "confirmed": True, **word_data}],
            "exams": [{"id": "exam", "createdAt": stamp, "book": book, "from": 1, "to": 1, "count": 1,
                       "seed": "fixture", "questions": [{**word_data, "sources": [{"id": "word", "lesson": 1}]}]}],
        },
        "teachingProgress": {
            "activeKey": json.dumps([115, "康軒", 2, 1, "fixture"], ensure_ascii=False, separators=(",", ":")),
            "records": [course],
        },
        "writingRecords": {word: [{"status": "can_write", "at": stamp}]},
    }


def exercise(browser, base):
    backup = {OWNER_A: fixture("A", "山", "ㄕㄢ"), OWNER_B: fixture("B", "月", "ㄩㄝˋ")}
    backups_before = deepcopy(backup)
    family = {OWNER_A: (FAMILY_A, [CHILD_A, SECOND]), OWNER_B: (FAMILY_B, [CHILD_B])}
    control = {"login": OWNER_A, "hold": False, "hold_child": False, "invalid": False, "empty": False}
    expect_reads = []
    queued = []
    queued_child = []
    unwanted = []
    allowed = {"Access-Control-Allow-Origin":"*", "Access-Control-Allow-Headers":"x-fixture-owner",
               "Access-Control-Allow-Methods":"POST, OPTIONS"}

    def serve(response, payload, status=200):
        response.fulfill(status=status, headers=allowed, content_type="application/json", body=json.dumps(payload))

    def intercept(route):
        request = route.request
        url = request.url
        if url.startswith(base + "/"):
            route.continue_()
        elif url == SDK:
            route.fulfill(content_type="text/javascript", headers=allowed, body=SDK_FIXTURE)
        elif url.startswith(PROJECT + "/auth/v1/authorize?"):
            callback = base + "/account/sync.html"
            assert parse_qs(urlsplit(url).query)["next"] == [callback]
            route.fulfill(status=302,headers={"Location":callback + "?code=" + control["login"]})
        elif url.startswith(PROJECT + "/rest/v1/rpc/"):
            if request.method == "OPTIONS":
                route.fulfill(status=204, headers=allowed)
                return
            owner = request.headers.get("x-fixture-owner")
            expected_family, children = family[owner]
            rpc = url.rsplit("/", 1)[1]
            if rpc == "hub_family_children_v1":
                assert request.post_data_json == {"p_provision":False}
                serve(route, {"familyId":expected_family,
                              "children":[{"id":item,"primary":i == 0} for i,item in enumerate(children)]})
                return
            if rpc == "hub_read_child_v1":
                request_body = request.post_data_json
                assert request_body["p_family_id"] == expected_family
                child = request_body["p_child_id"]
                assert child in children
                response = {"familyId":expected_family, "childId":child, "revision":0, "snapshot":None}
                if control["hold_child"]:
                    queued_child.append((route, response))
                else:
                    serve(route, response)
                return
            assert rpc == "read_family_backup", rpc
            assert request.post_data_json is None
            expect_reads.append(owner)
            response = {"revision":4,"backup":backup[owner]}
            if control["invalid"]:
                response = {"revision":4,"backup":{**backup[owner],"version":2}}
            if control["empty"]:
                response = {"revision":0,"backup":None}
            if control["hold"]:
                queued.append((route,response))
            else:
                serve(route, response)
        else:
            unwanted.append(url)
            route.abort()

    def open_profile():
        context = browser.new_context(service_workers='block', accept_downloads=True)
        context.route("**/*", intercept)
        page = context.new_page()
        page.set_default_timeout(9000)
        page.on("dialog", lambda dialog: dialog.accept())
        return context, page

    def settings(page):
        details = page.locator(".family-settings")
        if not details.evaluate("item => item.open"):
            details.locator("summary").click()
        return details

    def login(page, owner, already_open=False):
        control["login"] = owner
        if not already_open:
            page.goto(base + "/account/")
        page.get_by_role("button", name="使用 Google 帳號登入").click()
        expect(page.get_by_text("已登入。").first).to_be_visible()
        return settings(page)

    def preview(page):
        settings(page).get_by_role("button", name="查看原國語教材").click()
        expect(page.get_by_text("原國語備份有 1 本班級詞庫、1 個詞、1 份考卷、1 筆教學進度及 1 筆習寫紀錄。")).to_be_visible()
        assert "PRIVATE_" not in page.locator("body").inner_text()

    def confirm_exact_download(page, owner):
        with page.expect_download() as download:
            settings(page).get_by_role("button", name="下載原國語備份").click()
        item = download.value
        assert item.suggested_filename == "chinese-writing-practice_backup_2026-11-11.json"
        assert json.loads(Path(item.path()).read_text(encoding="utf-8")) == backup[owner]

    ctx_a, first = open_profile()
    ctx_b, second = open_profile()
    try:
        first.goto(base + "/account/")
        expect(first.get_by_role("button", name="使用 Google 帳號登入")).to_be_visible()
        assert first.get_by_role("button", name="查看原國語教材").count() == 0
        login(first, OWNER_A, already_open=True)
        assert first.get_by_role("button", name="查看原國語教材").count() == 0
        first.get_by_label("選擇孩子").select_option(CHILD_A)
        assert not expect_reads
        assert not first.evaluate("window.EduFamilySync.getState().enabled")
        preview(first)
        confirm_exact_download(first, OWNER_A)

        login(second, OWNER_B)
        second.get_by_label("選擇孩子").select_option(CHILD_B)
        preview(second)
        confirm_exact_download(second, OWNER_B)
        assert expect_reads == [OWNER_A, OWNER_B]

        first.get_by_label("選擇孩子").select_option(SECOND)
        expect(first.get_by_role("button", name="查看原國語教材")).to_have_count(0)
        expect(first.get_by_role("button", name="下載原國語備份")).to_have_count(0)
        assert expect_reads == [OWNER_A, OWNER_B]

        first.get_by_label("選擇孩子").select_option(CHILD_A)
        settings(first).get_by_role("button", name="啟用同步").click()
        first.wait_for_function("() => window.EduFamilySync.getState().enabled")
        control["hold"] = True
        control["hold_child"] = True
        with first.expect_request(lambda req: req.url.endswith("/rpc/read_family_backup") and req.method == "POST"):
            settings(first).get_by_role("button", name="查看原國語教材").click()
        with first.expect_request(lambda req: req.url.endswith("/rpc/hub_read_child_v1") and req.method == "POST"):
            first.get_by_label("選擇孩子").select_option(SECOND)
        expect(first.get_by_role("button", name="查看原國語教材")).to_have_count(0)
        assert len(queued) == 1 and len(queued_child) == 1
        request, response = queued.pop()
        with first.expect_response(lambda reply: reply.url.endswith("/rpc/read_family_backup")):
            serve(request, response)
        first.evaluate("() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))")
        expect(first.get_by_role("button", name="下載原國語備份")).to_have_count(0)
        assert first.evaluate("window.EduFamilySync.getState().legacyCounts") is None
        request, response = queued_child.pop()
        serve(request, response)
        control["hold"] = False
        control["hold_child"] = False
        first.wait_for_function("(child) => window.EduFamilySync.getState().activeChild === child", arg=SECOND)
        first.get_by_label("選擇孩子").select_option(CHILD_A)
        expect(first.get_by_role("button", name="查看原國語教材")).to_be_visible()
        expect(first.get_by_role("button", name="下載原國語備份")).to_have_count(0)

        control["invalid"] = True
        settings(first).get_by_role("button", name="查看原國語教材").click()
        expect(first.get_by_text("原國語備份格式無法確認")).to_be_visible()
        control["invalid"] = False

        control["hold"] = True
        with first.expect_request(lambda req: req.url.endswith("/rpc/read_family_backup") and req.method == "POST"):
            settings(first).get_by_role("button", name="查看原國語教材").click()
        settings(first).get_by_role("button", name="登出", exact=True).click()
        expect(first.get_by_role("button", name="使用 Google 帳號登入")).to_be_visible()
        request, response = queued.pop()
        with first.expect_response(lambda reply: reply.url.endswith("/rpc/read_family_backup")):
            serve(request, response)
        control["hold"] = False
        login(first, OWNER_B, already_open=True)
        first.get_by_label("選擇孩子").select_option(CHILD_B)
        expect(first.get_by_role("button", name="下載原國語備份")).to_have_count(0)
        assert first.evaluate("window.EduFamilySync.getState().legacyCounts") is None

        control["empty"] = True
        settings(first).get_by_role("button", name="查看原國語教材").click()
        expect(first.get_by_text("這個帳號尚無原國語雲端備份。")).to_be_visible()
        for page in (first, second):
            assert page.evaluate("""
              async () => {
                const storage = [...Object.values(localStorage), ...Object.values(sessionStorage)];
                const db = (await indexedDB.databases()).find(db => db.name === 'edu-family-learning-v1');
                const records = !db ? [] : await new Promise((resolve,reject) => {
                  const request = indexedDB.open(db.name);
                  request.onerror = () => reject(request.error);
                  request.onsuccess = () => {
                    const database = request.result;
                    const tx = database.transaction('queue');
                    const values = tx.objectStore('queue').getAll();
                    tx.oncomplete = () => { database.close(); resolve(values.result); };
                    tx.onerror = () => { database.close(); reject(tx.error); };
                  };
                });
                return [...storage, ...records.map(v => JSON.stringify(v))]
                  .every(v => !v.includes('chinese-writing-practice-backup') && !v.includes('PRIVATE_'));
              }
            """)
        assert backup == backups_before
        assert not unwanted, unwanted
    finally:
        ctx_a.close()
        ctx_b.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--directory", required=True, type=Path)
    parser.add_argument("--receipt", required=True, type=Path)
    parser.add_argument("--channel", choices=("chrome","chromium","msedge"), default="chrome")
    args = parser.parse_args()
    assert ROOT not in args.receipt.resolve().parents
    assert not (args.directory / "account/legacy-backup-format.js").exists()
    with tempfile.TemporaryDirectory(prefix="edu-legacy-read-") as temp:
        root = Path(temp) / "hub"
        shutil.copytree(args.directory, root)
        env = {name:os.environ[name] for name in ("PATH","SystemRoot") if name in os.environ}
        env.update(SUPABASE_URL=PROJECT,SUPABASE_PUBLISHABLE_KEY="sb_publishable_synthetic_family")
        subprocess.run(["node","tools/build_chinese_account_preview.mjs",str(root),"--family-sync"], cwd=ROOT, env=env, check=True)
        with ThreadingHTTPServer(("127.0.0.1",0),partial(QuietHandler,directory=root)) as server:
            worker = threading.Thread(target=server.serve_forever,daemon=True)
            worker.start()
            try:
                with sync_playwright() as playwright:
                    browser = playwright.chromium.launch(channel=None if args.channel == "chromium" else args.channel)
                    exercise(browser, f"http://127.0.0.1:{server.server_port}")
                    browser.close()
            finally:
                server.shutdown()
                worker.join()
    args.receipt.parent.mkdir(parents=True,exist_ok=True)
    args.receipt.write_text(json.dumps({
        "status":"passed","provider":"controlled browser OAuth/RPC fixture","browser":args.channel,"profiles":2,
        "checks":["only activated by request and selecting existing primary child","non-primary child denied",
                  "original schema validated and both accounts downloaded their own exact backup",
                  "DOM counts only, no backup stored or provider writes","no cross-child stale response",
                  "no cross-account stale response","invalid/empty legacy response handling","public isolation"],
    },indent=2) + "\n",encoding="utf-8")
    print("PASS original backup is read-only, explicitly requested and scoped in two browser profiles")


if __name__ == "__main__":
    main()
