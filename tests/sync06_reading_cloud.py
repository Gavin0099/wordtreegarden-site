"""Exercise versioned reading progress through the real Family Sync browser bundle."""
import argparse
import json
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
import threading

from playwright.sync_api import expect, sync_playwright
from r11p_google import QuietHandler
from r11ux_family_browser import CHILD_A, CHILD_B, FAMILY_A, OWNER_A, PROJECT, SDK, SDK_FIXTURE


def exercise(browser, base, *, retry_from_tool=False):
    records = {child: {"revision": 0, "snapshot": None} for child in (CHILD_A, CHILD_B)}
    saves, errors, dialogs = [], [], []
    reject_saves = False
    held_saves = []
    hold_save = False
    accept_dialog = True
    block_catalog = False
    catalog_attempts = []
    headers = {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "x-fixture-owner",
               "Access-Control-Allow-Methods": "POST, OPTIONS"}

    def intercept(route):
        request = route.request
        if request.url.startswith(base + "/"):
            if request.url == base + "/reading-lessons.js":
                catalog_attempts.append(block_catalog)
                if block_catalog:
                    return route.abort()
            return route.continue_()
        if request.url == SDK:
            return route.fulfill(content_type="text/javascript", headers=headers, body=SDK_FIXTURE)
        if request.url.startswith(PROJECT + "/auth/v1/authorize?"):
            return route.fulfill(status=302, headers={"Location": base + "/account/sync.html?code=" + OWNER_A})
        if not request.url.startswith(PROJECT + "/rest/v1/rpc/"):
            return route.abort()
        if request.method == "OPTIONS":
            return route.fulfill(status=204, headers=headers)
        assert request.headers["x-fixture-owner"] == OWNER_A
        name = request.url.rsplit("/", 1)[-1]
        data = request.post_data_json
        status = 200
        if name == "hub_family_children_v1":
            value = {"familyId": FAMILY_A, "children": [{"id": child, "primary": child == CHILD_A} for child in records]}
        else:
            assert data["p_family_id"] == FAMILY_A
            child = data["p_child_id"]
            record = records[child]
            if name == "hub_read_child_v1":
                value = {"familyId": FAMILY_A, "childId": child, **record}
            else:
                assert name == "hub_save_child_v1", name
                saves.append(data)
                if reject_saves:
                    status, value = 503, {"code": "fixture_unavailable"}
                else:
                    assert data["p_expected_revision"] == record["revision"]
                    value = record["revision"] + 1
                    record.update(revision=value, snapshot=data["p_snapshot"])
                if hold_save:
                    held_saves.append((route, status, value))
                    return
        route.fulfill(status=status, headers=headers, content_type="application/json", body=json.dumps(value))

    def dialog(modal):
        dialogs.append(modal.message)
        if accept_dialog:
            modal.accept()
        else:
            modal.dismiss()

    context = browser.new_context(service_workers="block")
    context.route("**/*", intercept)
    page = context.new_page()
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("dialog", dialog)
    # An untouched question-version-1 lesson exercises the legacy unscoped slot.
    slug, guest_slug, unscoped_slug, private_slug = "low-story", "middle-science", "middle-life", "rice-terrace-water"
    url = base + f"/reading/{slug}/"
    controls = page.locator("#reading-progress-controls")
    resume = controls.locator("[data-resume]")
    save = controls.locator("[data-save]")
    clear = controls.locator("[data-clear]")
    status = controls.get_by_role("status")

    def wait(condition):
        page.wait_for_function(f"() => {{const s = window.EduFamilySync?.getState(); return s && ({condition});}}")

    def ready():
        wait("s.enabled && s.phase === 'ready' && !s.pending && !s.queued")

    def settings():
        summary = page.locator("#family-status .family-settings summary")
        if not summary.evaluate("element => element.parentElement.open"):
            summary.click()

    def open_controls():
        controls.locator("summary").click()

    def seed(items):
        return page.evaluate("""items => Object.fromEntries(items.map(([slug, scope, complete]) => {
          const lesson = ReadingProgress.lessonFor(slug);
          const key = 'edu-reading-local-v1:' + (scope ? scope + ':' : '') + slug;
          const raw = JSON.stringify({version:1, contentId:ReadingProgress.identity(lesson), stage:'questions', page:0, active:0,
            answers:lesson.questions.map(q => complete ? q.correct : null), completed:complete ? lesson.questions.map((_, i) => i) : []});
          localStorage.setItem(key, raw);
          return [key, raw];
        }))""", items)

    def values_match(entries):
        return page.evaluate("entries => Object.entries(entries).every(([key, value]) => localStorage.getItem(key) === value)", entries)

    def cloud(child=CHILD_A):
        return (records[child]["snapshot"] or {}).get("reading", {})

    page.goto(url)
    wait("s.phase === 'guest'")
    guest = seed([(slug, "guest", False), (guest_slug, "guest", True), (unscoped_slug, None, True)])
    page.reload()
    expect(resume).to_be_visible()
    expect(page.locator("#reading-app .privacy")).to_contain_text("這個瀏覽器")

    page.goto(base + "/account/")
    page.get_by_role("button", name="使用 Google 帳號登入").click()
    wait("s.authenticated && !s.enabled && s.phase === 'ready'")
    page.goto(url)
    wait("s.authenticated && !s.enabled && s.phase === 'ready'")
    expect(resume).to_be_hidden()
    open_controls()
    expect(save).to_be_disabled()
    assert not saves and values_match(guest)

    page.goto(base + "/workbench/")
    wait("s.authenticated && s.phase === 'ready'")
    page.locator("#family-status select").select_option(CHILD_A)
    settings()
    page.get_by_role("button", name="啟用同步").click()
    ready()
    scope_a, scope_b = page.evaluate("""child => {
      const s = EduFamilyLearning.selection();
      return [s.child, child].map(id => encodeURIComponent(JSON.stringify([s.owner, s.session, s.family, id])));
    }""", CHILD_B)
    legacy_a = seed([(slug, scope_a, True)])
    legacy_b = seed([(slug, scope_b, False), (private_slug, scope_b, True)])
    page.goto(url)
    ready()
    expect(resume).to_be_visible()
    resume.click()
    expect(page.locator("#reading-progress")).to_contain_text("四題都完成了")
    open_controls()
    expect(controls.locator("details p")).to_contain_text("會同步到選定孩子")
    assert not saves and not cloud() and values_match(legacy_a)

    # Confirmation is also required when the only prior value is the old local entry.
    accept_dialog = False
    save.click()
    assert "取代這篇已保留的進度" in dialogs[-1] and not saves
    accept_dialog = True
    reject_saves = True
    save.click()
    expect(status).to_contain_text("等待同步")
    assert saves[-1]["p_child_id"] == CHILD_A and not cloud()
    assert values_match(legacy_a) and values_match(legacy_b)
    assert page.evaluate("completed.size === questions.length && selectedAnswers.size === questions.length")
    # The retry can occur after reloading. Retirement is tied to acknowledgement of the draft.
    if retry_from_tool:
        block_catalog = True
        catalog_count = len(catalog_attempts)
        count = len(saves)
        page.goto(base + "/tools/chinese-worksheet/")
        wait("s.phase === 'offline' && s.queued")
        assert len(catalog_attempts) > catalog_count and catalog_attempts[-1] is True
        assert len(saves) == count and not cloud()
        assert values_match(legacy_a) and values_match(legacy_b)
        block_catalog = False
        reject_saves = False
        page.evaluate("EduFamilySync.sync()")
    else:
        reject_saves = False
        page.reload()
    ready()
    assert len(cloud()[slug]["completed"]) == 4
    assert values_match(dict.fromkeys(legacy_a)) and values_match(legacy_b)
    if retry_from_tool:
        assert catalog_attempts[-1] is False and len(saves) == count + 1
        page.goto(url)
        ready()
        resume.click()
        expect(page.locator("#reading-progress")).to_contain_text("四題都完成了")
        assert not errors, errors
        context.close()
        return

    # Even with a conflicting stale local value, the cloud supplies the displayed progress.
    legacy_a = seed([(slug, scope_a, False)])
    resume.click()
    expect(page.locator("#reading-progress")).to_contain_text("四題都完成了")
    page.goto(base + "/reading/library/")
    expect(page.locator(f'[data-slug="{slug}"]')).to_contain_text("已完成")
    page.goto(base + "/workbench/")
    ready()
    expect(page.locator(f'[data-reading] a[href^="/reading/{slug}/"]')).to_be_visible()
    expect(page.locator('[data-subject="reading"]')).to_have_text("已保留 1 篇進度")

    # Copy must be previewed, skip the occupied cloud slug, and ignore all private keys.
    assert page.evaluate("""async () => {
      try { await EduFamilySync.copyGuest(); return false; } catch { return true; }
    }""")
    settings()
    copy = page.get_by_role("button", name="檢查並帶入訪客資料")
    accept_dialog = False
    copy.click()
    assert "閱讀 2；略過 1" in dialogs[-1] and set(cloud()) == {slug}
    accept_dialog = True
    copy.click()
    wait("s.counts.reading === 3")
    ready()
    assert set(cloud()) == {slug, guest_slug, unscoped_slug} and len(cloud()[slug]["completed"]) == 4
    assert values_match(guest) and values_match(legacy_a) and values_match(legacy_b)
    expect(page.locator('[data-subject="reading"]')).to_have_text("已保留 3 篇進度")

    page.goto(url)
    ready()
    open_controls()
    reject_saves = True
    clear.click()
    expect(status).to_contain_text("等待同步")
    assert slug in cloud() and values_match(legacy_a)
    reject_saves = False
    page.evaluate("EduFamilySync.sync()")
    ready()
    assert slug not in cloud() and values_match(dict.fromkeys(legacy_a)) and values_match(legacy_b)
    page.reload()
    ready()
    expect(resume).to_be_hidden()
    expect(page.locator("#reading-app .privacy")).not_to_contain_text("本篇進度僅保存於此裝置")

    # Switch the actual Family module's selection while the A write awaits its IndexedDB lock.
    legacy_a = seed([(slug, scope_a, True)])
    page.evaluate("window.dispatchEvent(new Event('edu-reading-changed'))")
    resume.click()
    expect(page.locator("#reading-progress")).to_contain_text("四題都完成了")
    open_controls()
    lock = "edu-family-owner:" + PROJECT + "/" + OWNER_A + "/"
    page.evaluate("""lock => new Promise(held => {
      navigator.locks.request(lock, () => new Promise(release => {window.releaseReadingLock = release; held();}));
    })""", lock)
    save_count = len(saves)
    save.click()
    page.wait_for_function("async lock => (await navigator.locks.query()).pending.some(entry => entry.name === lock)", arg=lock)
    page.evaluate("""child => {
      history.replaceState(null, '', '/workbench/');
      window.readingSwitch = EduFamilySync.selectChild(child);
    }""", CHILD_B)
    wait(f"s.activeChild === '{CHILD_B}'")
    assert page.evaluate("completed.size === 0 && selectedAnswers.size === 0 && !document.querySelector('input:checked') && app.dataset.stage === 'reading'")
    page.evaluate("() => { releaseReadingLock(); return readingSwitch; }")
    ready()
    assert len(saves) == save_count and not cloud(CHILD_B) and slug not in cloud()
    assert values_match(legacy_a) and values_match(legacy_b)
    expect(resume).to_be_visible()
    resume.click()
    assert page.evaluate("completed.size === 0 && selectedAnswers.size === 0")

    # An acknowledgement for the previous session must not retire another session's key.
    hold_save = True
    new_session = page.evaluate("crypto.randomUUID()")
    other_scope = page.evaluate("""session => {
      const {owner, family, child} = EduFamilyLearning.selection();
      return encodeURIComponent(JSON.stringify([owner, session, family, child]));
    }""", new_session)
    other_legacy = seed([(slug, other_scope, True)])
    with page.expect_request(lambda req: req.method == "POST" and req.url.endswith("/hub_save_child_v1")):
        save.click()
    page.evaluate("""([project, sessionId]) => {
      const key = 'write-practice-auth:' + project;
      const auth = JSON.parse(localStorage.getItem(key));
      const token = auth.access_token.split('.');
      token[1] = btoa(JSON.stringify({...JSON.parse(atob(token[1])), session_id:sessionId}));
      localStorage.setItem(key, JSON.stringify({...auth, access_token:token.join('.')}));
      window.dispatchEvent(new Event('edu-family-sync-changed'));
    }""", [PROJECT, new_session])
    expect(save).to_be_disabled()
    assert page.evaluate("selectedAnswers.size === 0 && app.dataset.stage === 'reading'")
    route, code, body = held_saves.pop()
    with page.expect_response(lambda res: res.url.endswith("/hub_save_child_v1")):
        route.fulfill(status=code, headers=headers, content_type="application/json", body=json.dumps(body))
    wait("s.phase === 'unavailable' && !s.authenticated")
    assert saves[-1]["p_child_id"] == CHILD_B and values_match(legacy_a | legacy_b | other_legacy)
    assert not errors, errors
    context.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--directory", type=Path, required=True)
    parser.add_argument("--channel", default="chrome")
    args = parser.parse_args()
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=args.directory.resolve())) as server:
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            with sync_playwright() as playwright:
                browser = playwright.chromium.launch(channel=args.channel)
                exercise(browser, f"http://127.0.0.1:{server.server_port}")
                browser.close()
        finally:
            server.shutdown()
            thread.join()
    print("SYNC-06 reading cloud, retry, isolation and guest transfer checks passed")
