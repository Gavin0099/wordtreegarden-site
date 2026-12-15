"""Run the opt-in account preview with a synthetic SDK and provider."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import threading
from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
SDK = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.0/+esm"
PROJECT = "https://r11p-auth-preview-fixture.supabase.co"
CONFIG = {"SUPABASE_URL": PROJECT, "SUPABASE_PUBLISHABLE_KEY": "sb_publishable_R11P_synthetic", "ALLOW_GOOGLE_LINK": "1"}
SDK_FIXTURE = """
export function createClient(url, key, options) {
  const { storageKey, detectSessionInUrl, flowType } = options.auth;
  if (storageKey !== "write-practice-auth:" + url || detectSessionInUrl !== false || flowType !== "pkce") {
    throw new Error("The application did not opt into the existing PKCE identity boundary.");
  }
  const storage = "test-r11p-auth-session";
  const read = () => JSON.parse(localStorage.getItem(storage));
  const response = user => ({ data: { session: user ? { user } : null, user }, error: null });
  const start = (request, type) => {
    if (request.provider !== "google" || !request.options.skipBrowserRedirect) throw new Error("Unexpected provider flow.");
    const endpoint = new URL("/auth/v1/authorize", url);
    endpoint.searchParams.set("next", request.options.redirectTo);
    endpoint.searchParams.set("mode", type);
    return { data: { url: endpoint.href, flowId: type + "-fixture" }, error: null };
  };
  return { auth: {
    getSession: async () => response(read()),
    getUser: async () => response(read()),
    signInWithOAuth: async request => start(request, "signin"),
    linkIdentity: async request => start(request, "link"),
    exchangeCodeForSession: async (code, { flowId }) => {
      const [type, id] = code.split(":");
      if (flowId !== type + "-fixture") throw new Error("Mismatched PKCE verifier.");
      const user = { id, identities: [{ provider: "google" }] };
      localStorage.setItem(storage, JSON.stringify(user));
      return response(user);
    },
    signOut: async ({ scope }) => {
      if (scope !== "local") throw new Error("Unexpected sign-out scope.");
      localStorage.removeItem(storage);
      return { error: null };
    }
  } };
}
"""


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def build_account(root, env):
    return subprocess.run(["node", "tools/build_chinese_account_preview.mjs", str(root)],
                          cwd=ROOT, env=env, check=False, capture_output=True, text=True)


def exercise(browser, base):
    login_path = "/account/sync.html"
    login = base + login_path
    observed = []
    outbound = []
    scenario = {"result": "ok"}

    def respond(route):
        url = route.request.url
        if url.startswith(base + "/"):
            route.continue_()
        elif url == SDK:
            route.fulfill(content_type="text/javascript", body=SDK_FIXTURE,
                          headers={"Access-Control-Allow-Origin": "*"})
        elif url.startswith(PROJECT + "/auth/v1/authorize?"):
            parts = parse_qs(urlsplit(url).query)
            assert parts["next"] == [login], parts
            mode = parts["mode"][0]
            observed.append(mode)
            if scenario["result"] == "cancel":
                destination = login + "?error=access_denied"
            else:
                identity = "existing-user" if mode == "link" and scenario["result"] == "ok" else "other-user"
                destination = f"{login}?code={mode}:{identity}"
            route.fulfill(status=302, headers={"Location": destination})
        else:
            outbound.append(url)
            route.abort()

    context = browser.new_context(service_workers='block', viewport={"width": 390, "height": 844}, locale="zh-TW")
    with context:
        context.route("**/*", respond)
        page = context.new_page()
        page.set_default_timeout(8000)
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        guest_path = base + "/guest/account/sync.html"
        page.goto(guest_path)
        status = page.locator("#account-status")
        expect(status).to_contain_text("尚未開放")
        expect(page.locator("#google-sign-in")).to_be_hidden()
        expect(page.get_by_role("link", name="訪客練習工具")).to_have_attribute("href", "/tools/chinese-worksheet/")

        page.goto(login + "?code=signin:unrequested")
        expect(status).to_contain_text("未從此分頁發起")
        assert page.url == login
        assert page.evaluate("localStorage.getItem('test-r11p-auth-session')") is None

        scenario["result"] = "cancel"
        page.locator("#google-sign-in").click()
        expect(status).to_have_text("已取消 Google 登入。")
        assert page.url == login
        scenario["result"] = "ok"
        page.locator("#google-sign-in").click()
        expect(status).to_have_text("已登入 Google 帳號。")
        page.reload()
        expect(status).to_have_text("已登入 Google 帳號。")
        page.locator("#account-sign-out").click()
        expect(status).to_have_text("已登出。")

        seed_account = """() => localStorage.setItem('test-r11p-auth-session',
            JSON.stringify({id: 'existing-user', identities: [{provider: 'email'}]}))"""
        page.evaluate(seed_account)
        page.reload()
        expect(status).to_have_text("目前已登入原國語帳號。")
        page.on("dialog", lambda dialog: dialog.accept())
        page.locator("#google-link").click()
        expect(status).to_have_text("已登入 Google 帳號。")
        assert page.evaluate("JSON.parse(localStorage.getItem('test-r11p-auth-session')).id") == "existing-user"

        page.evaluate(seed_account)
        page.reload()
        scenario["result"] = "wrong-id"
        page.locator("#google-link").click()
        expect(status).to_contain_text("與原先登入的帳號不一致")
        assert page.evaluate("localStorage.getItem('test-r11p-auth-session')") is None
        assert observed == ["signin", "signin", "link", "link"]
        assert not outbound and not errors, (outbound, errors)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--directory", type=Path, required=True)
    parser.add_argument("--receipt", type=Path, required=True)
    parser.add_argument("--channel", choices=("chrome", "msedge", "chromium"), default="chrome")
    args = parser.parse_args()
    public = args.directory.resolve()
    assert (public / "account" / "index.html").exists(), "Guest account landing is missing."
    for name in ("sync.html", "account.js", "googleAuth.js", "cloudConfig.js"):
        assert not (public / "account" / name).exists(), f"Restricted preview artifact leaked into the standard build: {name}"
    with tempfile.TemporaryDirectory(prefix="r11p-account-") as temporary:
        root = Path(temporary)
        shutil.copyfile(public / "exam.css", root / "exam.css")
        guest = root / "guest"
        guest.mkdir()
        managed = {name: os.environ[name] for name in ('PATH', 'SystemRoot') if name in os.environ}
        secret = build_account(guest, {**managed, **CONFIG, "SUPABASE_PUBLISHABLE_KEY": "sb_secret_synthetic"})
        assert secret.returncode and not (guest / "account").exists(), "Secret key accepted by the preview builder."
        for directory, settings in ((root, CONFIG), (guest, {})):
            # Keep environment essentials for the local Node executable. Provide fixture config only.
            result = build_account(directory, {**managed, **settings})
            assert not result.returncode, result.stderr
        handler = partial(QuietHandler, directory=root)
        with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
            thread = threading.Thread(target=server.serve_forever, daemon=True)
            thread.start()
            try:
                with sync_playwright() as playwright:
                    browser = playwright.chromium.launch(channel=None if args.channel == "chromium" else args.channel)
                    exercise(browser, f"http://127.0.0.1:{server.server_port}")
                    browser.close()
            finally:
                server.shutdown()
                thread.join()

    receipt = {"status": "passed", "channel": args.channel, "provider": "controlled browser fixture",
               "checks": ["guest default", "reject secret keys", "public build excludes preview",
                          "unrequested callback rejected", "callback URL cleanup", "cancel and retry",
                          "PKCE flow binding", "session restore and logout", "existing ID linked",
                          "reject mismatched account", "no unexpected network requests"]}
    args.receipt.parent.mkdir(parents=True, exist_ok=True)
    args.receipt.write_text(json.dumps(receipt, indent=2) + "\n", encoding="utf-8")
    print("Restricted Google account preview passed.")


if __name__ == "__main__":
    main()
