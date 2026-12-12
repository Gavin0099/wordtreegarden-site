"""Synthetic DOM-driven dashboard acceptance; never connects to a provider."""

import argparse
import json
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import expect, sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--directory", type=Path, required=True)
    parser.add_argument("--evidence", type=Path, required=True)
    parser.add_argument("--channel", default="chrome")
    args = parser.parse_args()
    args.evidence.mkdir(parents=True, exist_ok=True)
    server = ThreadingHTTPServer(
        ("127.0.0.1", 0), partial(Quiet, directory=str(args.directory.resolve()))
    )
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{server.server_port}"
    stub = """
(() => {
  const state = {
    configured: true,
    authenticated: true,
    googleLinked: true,
    phase: "ready",
    enabled: true,
    pending: false,
    children: [{ handle: "one", label: "主要孩子" }],
    activeChild: "one",
    counts: { chinese: 2, english: 1, reading: 1, review: 1 },
    canAddChild: true,
    canEnable: false,
    canCopyGuest: false,
    canExport: true,
    canRestore: true,
    message: "",
  };
  window.synthetic = { calls: [], pending: true, state };
  const change = () =>
    window.dispatchEvent(new Event("edu-family-sync-changed"));
  window.EduFamilySync = {
    getState: () => state,
    signIn: async () => {
      window.synthetic.calls.push("login");
    },
    addChild: async () => {
      state.children.push({ handle: "two", label: "孩子二" });
      window.synthetic.calls.push("add");
      change();
    },
    selectChild: async (id) => {
      state.activeChild = id;
      window.synthetic.calls.push("select:" + id);
      change();
    },
    exportChildBackup: async () => {
      window.synthetic.calls.push("export:" + state.activeChild);
      return new Blob(
        ['{"format":"wordtreegarden-web-child-backup","version":1}'],
        { type: "application/json" },
      );
    },
    previewChildRestore: async (file, v) => {
      window.synthetic.calls.push("preview:" + (v || "default"));
      return {
        versions: ["confirmed", "pending"],
        selectedVersion: v || "confirmed",
        counts: { chinese: 1, english: 0, reading: 1, preference: 0 },
        conflicts: { chinese: 0, english: 1, reading: 0, preference: 0 },
        hasChanges: true,
      };
    },
    restoreChildBackup: async () => {
      window.synthetic.calls.push("restore");
    },
    previewSignOut: async () => {
      window.synthetic.calls.push("signout-preview");
      return {
        pending: window.synthetic.pending
          ? [{ handle: "one", label: "主要孩子", canSelect: true }]
          : [],
      };
    },
    signOut: async (opts) => {
      window.synthetic.calls.push("signout:" + Boolean(opts?.discardPending));
      state.authenticated = false;
      change();
    },
    enable: async (id) => {
      window.synthetic.calls.push("enable:" + (id || "default"));
      state.enabled = true;
      state.children = [{ handle: "one", label: "主要孩子" }];
      state.activeChild = "one";
      change();
    },
    sync: async () => {},
    disable: async () => {},
    resolve: async () => {},
  };
})();
    """
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(channel=args.channel)
            guest = browser.new_page(viewport={"width": 375, "height": 667})
            guest.goto(base + "/workbench/")
            expect(guest.get_by_role("heading", name="我的練習桌")).to_be_visible()
            assert guest.get_by_role("button", name="使用 Google 帳號登入").count() == 0
            guest.screenshot(
                path=str(args.evidence / "guest-mobile.png"), full_page=True
            )
            guest.set_viewport_size({"width": 1280, "height": 900})
            guest.screenshot(
                path=str(args.evidence / "guest-desktop.png"), full_page=True
            )
            guest.close()
            ctx = browser.new_context(
                viewport={"width": 375, "height": 667}, accept_downloads=True
            )
            ctx.add_init_script(stub)
            page = ctx.new_page()
            page.goto(base + "/workbench/")
            expect(
                page.get_by_text(
                    "已保留：國語 2 字、英文 1 個單字、閱讀 1 篇；待重練標記 1 項。"
                )
            ).to_be_visible()
            assert (
                page.get_by_text("訪客資料保留在這個瀏覽器。").count() == 0
                or not page.get_by_text("訪客資料保留在這個瀏覽器。").is_visible()
            )
            page.get_by_role("button", name="新增孩子").click()
            expect(page.locator("#family-status select option")).to_have_count(3)
            page.locator("#family-status select").select_option("two")
            page.locator(".family-settings summary").click()
            with page.expect_download() as down:
                page.get_by_role("button", name="下載此孩子備份").click()
            download = down.value
            assert (
                json.loads(download.path().read_text(encoding="utf-8"))["version"] == 1
            )
            page.locator(".family-settings input[type=file]").set_input_files(
                {
                    "name": "family.json",
                    "mimeType": "application/json",
                    "buffer": b'{"version":1}',
                }
            )
            expect(page.get_by_text("可補入：國語 1", exact=False)).to_be_visible()
            page.locator(".family-restore select").select_option("pending")
            expect(page.get_by_text("已有內容略過", exact=False)).to_be_visible()
            page.get_by_role("button", name="確認只補入空缺").click()
            assert "restore" in page.evaluate("synthetic.calls")
            assert "preview:pending" in page.evaluate("synthetic.calls")
            page.locator(".family-settings summary").click()
            page.screenshot(
                path=str(args.evidence / "signed-in-mobile.png"), full_page=True
            )
            page.locator(".family-settings summary").click()
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
            page.get_by_role("button", name="登出", exact=True).click()
            expect(page.get_by_text("以下孩子有尚未同步", exact=False)).to_be_visible()
            page.get_by_role("button", name="取消登出").click()
            assert not any(
                x.startswith("signout:") for x in page.evaluate("synthetic.calls")
            )
            page.get_by_role("button", name="登出", exact=True).click()
            with page.expect_download():
                page.locator(".family-review").get_by_role(
                    "button", name="下載此孩子備份"
                ).click()
            assert (
                page.evaluate(
                    'synthetic.calls.filter(x => x === "signout-preview").length'
                )
                == 3
            )
            page.get_by_role("button", name="確認捨棄待同步資料並登出").click()
            assert "signout:true" in page.evaluate("synthetic.calls")
            ctx.close()
            for route in ["/account/", "/workbench/"]:
                c = browser.new_context(viewport={"width": 375, "height": 667})
                c.add_init_script(stub)
                q = c.new_page()
                q.goto(base + route)
                q.locator(".family-settings summary").click()
                q.get_by_role("button", name="登出", exact=True).click()
                expect(q.get_by_text("以下孩子有尚未同步", exact=False)).to_be_visible()
                q.get_by_role("button", name="取消登出").click()
                q.evaluate("synthetic.pending=false")
                q.get_by_role("button", name="登出", exact=True).click()
                assert "signout:false" in q.evaluate("synthetic.calls")
                q.get_by_role("button", name="使用 Google 帳號登入").click()
                assert "login" in q.evaluate("synthetic.calls")
                c.close()
            first = browser.new_context(viewport={"width": 375, "height": 667})
            first.add_init_script(stub)
            first.add_init_script(
                "Object.assign(synthetic.state, {enabled:false, children:[], activeChild:null, canEnable:true})"
            )
            start = first.new_page()
            start.on("dialog", lambda dialog: dialog.accept())
            start.goto(base + "/workbench/")
            start.locator(".family-settings summary").click()
            expect(start.get_by_role("button", name="啟用同步")).to_be_enabled()
            start.get_by_role("button", name="啟用同步").click()
            assert "enable:default" in start.evaluate("synthetic.calls")
            expect(start.locator("#family-status select")).to_have_value("one")
            first.close()
            existing = browser.new_context(viewport={"width": 375, "height": 667})
            existing.add_init_script(stub)
            existing.add_init_script(
                "Object.assign(synthetic.state, {enabled:false, activeChild:null, canEnable:true})"
            )
            select_first = existing.new_page()
            select_first.goto(base + "/workbench/")
            select_first.locator(".family-settings summary").click()
            expect(select_first.get_by_role("button", name="啟用同步")).to_be_disabled()
            existing.close()
            conflict = browser.new_context(viewport={"width": 375, "height": 667})
            conflict.add_init_script(stub)
            conflict.add_init_script("synthetic.state.phase = 'conflict'")
            conflict_page = conflict.new_page()
            conflict_page.goto(base + "/workbench/")
            expect(
                conflict_page.get_by_role("button", name="使用雲端資料")
            ).to_be_visible()
            conflict_page.screenshot(
                path=str(args.evidence / "synthetic-conflict-mobile.png"),
                full_page=True,
            )
            conflict.close()
            browser.close()
        receipt = {
            "status": "passed",
            "mode": "synthetic UI only",
            "checks": [
                "guest desktop and mobile",
                "first-time enable and required existing-child selection",
                "conflict controls",
                "child add/select",
                "download",
                "file and version preview",
                "explicit fill-empty confirmation",
                "pending signout cancel and discard",
                "ordinary signout on both pages",
                "mobile overflow",
            ],
        }
        (args.evidence / "receipt.json").write_text(
            json.dumps(receipt, ensure_ascii=False, indent=2), encoding="utf-8"
        )
        print(json.dumps(receipt, ensure_ascii=False))
    finally:
        server.shutdown()
        server.server_close()


if __name__ == "__main__":
    main()
