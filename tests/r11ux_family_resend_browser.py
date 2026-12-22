"""Rehearse a rejected Family draft across reload against controlled RPC responses."""
import argparse
from copy import deepcopy
from functools import partial
from http.server import ThreadingHTTPServer
import json
from pathlib import Path
import threading
from uuid import UUID

from playwright.sync_api import TimeoutError as BrowserTimeout, sync_playwright

from r11ux_family_browser import CHILD_A, FAMILY_A, OWNER_A, PROJECT, ROOT, SDK, SDK_FIXTURE
from r11ux_family_postgres import legacy_snapshot
from r11p_google import QuietHandler

RPC = PROJECT + "/rest/v1/rpc/"
SAVE = "hub_save_child_v1"
LONG_SENTENCE = "The little birds are singing in the garden after the morning rain."

READ_QUEUE = """() => new Promise((resolve, reject) => {
    const open = indexedDB.open("edu-family-learning-v1", 1);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
        const db = open.result;
        const tx = db.transaction("queue", "readonly");
        const read = tx.objectStore("queue").getAll();
        tx.oncomplete = () => { db.close(); resolve(read.result); };
        tx.onabort = () => { db.close(); reject(tx.error); };
    };
})"""


def exercise(browser, base, *, competing_write):
    cloud = {"revision": 1, "snapshot": legacy_snapshot("oak")}
    attempts, errors = [], []
    accept_saves = False
    # Delay delivery of a successful result to the real sync module until the test
    # has independently inspected IndexedDB while that acknowledgement is pending.
    sdk = SDK_FIXTURE.replace(
        "return response.ok ? result(info)",
        """if (name === "hub_save_child_v1" && response.ok)
            await new Promise(resolve => { window.fixtureDeliverSaveAck = resolve; });
        return response.ok ? result(info)""",
    )
    cors = {
        "Access-Control-Allow-Origin": base,
        "Access-Control-Allow-Headers": "x-fixture-owner",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
    }

    def intercept(route):
        request = route.request
        if request.url.startswith(base + "/"):
            route.continue_()
            return
        if request.url == SDK:
            route.fulfill(content_type="text/javascript", headers=cors, body=sdk)
            return
        if not request.url.startswith(RPC):
            route.abort()
            return
        if request.method == "OPTIONS":
            route.fulfill(status=204, headers=cors)
            return

        assert request.method == "POST" and request.headers.get("x-fixture-owner") == OWNER_A
        name = request.url.removeprefix(RPC)
        args = request.post_data_json
        status = 200
        if name == "hub_family_children_v1":
            body = {"familyId": FAMILY_A, "children": [{"id": CHILD_A, "primary": True}]}
        else:
            assert (args["p_family_id"], args["p_child_id"]) == (FAMILY_A, CHILD_A)
            if name == "hub_read_child_v1":
                body = {"familyId": FAMILY_A, "childId": CHILD_A, **cloud}
            else:
                assert name == SAVE, name
                if not accept_saves:
                    status, body = 400, {"code": "22023", "message": "invalid_hub_learning"}
                elif args["p_expected_revision"] != cloud["revision"]:
                    status, body = 409, {"code": "PT409", "message": "hub_revision_conflict"}
                else:
                    body = cloud["revision"] + 1
                    cloud.update(revision=body, snapshot=deepcopy(args["p_snapshot"]))
                attempts.append((status, args))
        route.fulfill(status=status, headers=cors, json=body)

    def wait_state(condition):
        try:
            page.wait_for_function(
                f"() => {{ const s = window.EduFamilySync?.getState(); return Boolean(s && ({condition})); }}",
                timeout=12000,
            )
        except BrowserTimeout as error:
            state = page.evaluate("() => window.EduFamilySync?.getState()")
            raise AssertionError((condition, state, attempts, errors)) from error

    def queue_record():
        records = page.evaluate(READ_QUEUE)
        assert len(records) == 1, records
        return records[0]

    with browser.new_context(service_workers="block") as context:
        context.route("**/*", intercept)
        # Seed a synthetic Google session. Every SDK and RPC response stays inside Playwright.
        context.add_init_script(f"""(() => {{
            if (location.origin !== {json.dumps(base)}) return;
            const key = {json.dumps("write-practice-auth:" + PROJECT)};
            if (localStorage.getItem(key)) return;
            const user = {{id:{json.dumps(OWNER_A)}, identities:[{{provider:"google"}}]}};
            const claims = {{sub:user.id, session_id:crypto.randomUUID(), exp:Math.floor(Date.now()/1000)+7200}};
            localStorage.setItem(key, JSON.stringify({{
                user, access_token:"fixture."+btoa(JSON.stringify(claims))+".fixture",
            }}));
        }})();""")
        page = context.new_page()
        page.set_default_timeout(12000)
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.clock.install()
        page.goto(base + "/workbench/")
        wait_state("s.authenticated && s.canEnable")
        page.evaluate("child => EduFamilySync.enable(child)", CHILD_A)
        page.goto(base + "/tools/english-dictation/")
        wait_state("s.enabled && s.phase === 'ready' && s.revision === 1")

        # 1. A genuine UI save receives HTTP 400, leaving its IndexedDB draft intact
        # even after advancing Chrome's clock past the longest scheduled retry.
        page.locator("#dictation-input").fill(LONG_SENTENCE)
        page.locator("#dictation-generate").click()
        page.once("dialog", lambda dialog: dialog.accept())
        page.get_by_role("button", name="保留本週教材").click()
        wait_state("s.phase === 'unavailable' && s.queued && !s.pending")
        assert len(attempts) == 1 and attempts[0][0] == 400, attempts
        rejected = attempts[0][1]
        draft = queue_record()["draft"]
        assert draft == {
            "id": rejected["p_mutation_id"],
            "base": rejected["p_expected_revision"],
            "snapshot": rejected["p_snapshot"],
        }
        assert str(UUID(draft["id"])) == draft["id"] and draft["base"] == 1
        words = draft["snapshot"]["subjects"]["en"]["recipe"]["materials"]
        assert 48 < len(LONG_SENTENCE) <= 100 and words[0]["word"] == LONG_SENTENCE, words
        page.clock.fast_forward(61000)
        wait_state("s.phase === 'unavailable' && s.queued && !s.pending")
        assert queue_record()["draft"] == draft
        assert attempts == [(400, rejected)], attempts

        accept_saves = True
        if competing_write:
            cloud.update(revision=2, snapshot=legacy_snapshot("remote device"))
        page.reload(wait_until="domcontentloaded")

        if competing_write:
            # 3. A competing device won revision 2 while this draft was waiting.
            wait_state("s.phase === 'conflict' && s.queued && !s.pending")
            assert attempts == [(400, rejected), (409, rejected)], attempts
            record = queue_record()
            assert record["draft"] == draft
            assert record["conflict"] == cloud
            backup = page.evaluate("async () => JSON.parse(await (await EduFamilySync.exportChildBackup()).text())")
            assert backup["pending"] == {"baseRevision": draft["base"], "snapshot": draft["snapshot"]}
            assert backup["conflict"] == cloud
            assert backup["confirmed"] == {"revision": 1, "snapshot": legacy_snapshot("oak")}
            assert cloud["snapshot"] == legacy_snapshot("remote device")
        else:
            # 2. A connected reload sends the exact rejected request again. While the
            # response is pending, the draft still exists. Acknowledgement clears it.
            page.wait_for_function("() => typeof window.fixtureDeliverSaveAck === 'function'")
            assert attempts == [(400, rejected), (200, rejected)], attempts
            assert queue_record()["draft"] == draft
            page.evaluate("() => window.fixtureDeliverSaveAck()")
            wait_state("s.phase === 'ready' && s.revision === 2 && !s.queued && !s.pending")
            assert queue_record() == {"version": 1, "cloud": cloud, "draft": None, "conflict": None}
            assert cloud == {"revision": 2, "snapshot": draft["snapshot"]}

        # 4. Both reload paths are exercised through the built Family module.
        assert not errors, errors
    statuses = [status for status, _ in attempts]
    print(f"PASS Family reload RPC statuses: {statuses}")
    return statuses


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--directory", required=True, type=Path, help="built Family site")
    parser.add_argument("--receipt", required=True, type=Path)
    parser.add_argument("--channel", default="chrome")
    args = parser.parse_args()
    assert ROOT not in args.receipt.resolve().parents
    assert (args.directory / "account" / "family-sync.js").is_file(), "Family artifact required"
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=args.directory)) as server:
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            with sync_playwright() as playwright:
                channel = None if args.channel == "chromium" else args.channel
                browser = playwright.chromium.launch(channel=channel)
                try:
                    base = f"http://127.0.0.1:{server.server_port}"
                    success = exercise(browser, base, competing_write=False)
                    conflict = exercise(browser, base, competing_write=True)
                finally:
                    browser.close()
        finally:
            server.shutdown()
            thread.join()
    args.receipt.parent.mkdir(parents=True, exist_ok=True)
    args.receipt.write_text(json.dumps({
        "status": "passed", "browser": args.channel,
        "rpc_statuses": {"success_after_reload": success, "conflict_after_reload": conflict},
        "checks": ["HTTP 400 preserved draft with no timer retry",
                   "reload reused snapshot, mutation ID and base revision",
                   "draft cleared after acknowledgement",
                   "stale revision preserved both snapshots in conflict"],
    }, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
