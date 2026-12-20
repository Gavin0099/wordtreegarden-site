"""Exercise the preview UI with controlled OAuth and two separate Chrome profiles."""
import argparse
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
from r11p_google import QuietHandler
from r11p_curriculum import import_files, materials

ROOT = Path(__file__).resolve().parents[1]
SDK = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.0/+esm"
PROJECT = "https://ejsjuyrpoqybpombxwsx.supabase.co"
OWNER_A = "10000000-0000-0000-0000-000000000001"
OWNER_B = "10000000-0000-0000-0000-000000000002"
FAMILY_A = "20000000-0000-0000-0000-000000000001"
FAMILY_B = "20000000-0000-0000-0000-000000000002"
CHILD_A = "30000000-0000-0000-0000-000000000001"
CHILD_B = "30000000-0000-0000-0000-000000000002"
OWNER_C = "10000000-0000-0000-0000-000000000003"
FAMILY_C = "20000000-0000-0000-0000-000000000003"
CHILD_C = "30000000-0000-0000-0000-000000000003"

SDK_FIXTURE = """
export function createClient(url, key, {auth:{storageKey,flowType,detectSessionInUrl}}) {
  if (storageKey !== "write-practice-auth:" + url || flowType !== "pkce" || detectSessionInUrl) throw Error("invalid SDK setup");
  const read = () => JSON.parse(localStorage.getItem(storageKey));
  const result = data => ({data,error:null});
  const exchange = (code, flowId) => {
    if (flowId !== "synthetic" || !code.match(/^[0-9a-f-]{36}$/)) throw Error("invalid PKCE flow");
    const user = {id:code, identities:[{provider:"google"}]};
    const fixtureClaim = {sub:code,session_id:crypto.randomUUID(),exp:Math.floor(Date.now()/1000)+7200};
    const session = {user,access_token:"fixture."+btoa(JSON.stringify(fixtureClaim)).replace(/=+$/,"")+".fixture"};
    localStorage.setItem(storageKey, JSON.stringify(session));
    return result({session});
  };
  return {
    auth:{
      getSession:async () => result({session:read()}),
      getUser:async () => result({user:read()?.user}),
      signInWithOAuth:async ({provider,options}) => {
        if (provider !== "google" || !options.skipBrowserRedirect) throw Error("invalid provider");
        const target = new URL("/auth/v1/authorize",url);
        target.searchParams.set("next",options.redirectTo);
        return result({url:target.href,flowId:"synthetic"});
      },
      exchangeCodeForSession:async (code,{flowId}) => exchange(code,flowId),
      signOut:async () => { localStorage.removeItem(storageKey); return result(null); },
      onAuthStateChange:() => {},
    },
    rpc:async (name,args) => {
      try {
        const response=await fetch(url+"/rest/v1/rpc/"+name,{
          method:"POST", body:JSON.stringify(args), headers:{"x-fixture-owner":read()?.user.id??""},
        });
        const info=await response.json();
        return response.ok ? result(info) : {error:info,status:response.status};
      } catch {
        return {error:{code:"fixture_network"},status:0};
      }
    }
  };
}
"""


def exercise(browser, base, evidence):
    families = {OWNER_A: (FAMILY_A, [CHILD_A]), OWNER_B: (FAMILY_B, [CHILD_B]), OWNER_C: (None, [])}
    payload, seen_errors, unexpected = {}, [], []
    sent_snapshots, findings = [], {}
    calls = []
    result = {"next_owner": OWNER_A, "lost_ack": False, "block_sdk":False, "sdk_count":0, "delay_picker_sdk":False}
    auth_login = base + "/account/sync.html"
    headers = {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "x-fixture-owner",
               "Access-Control-Allow-Methods": "POST, OPTIONS"}

    def intercepted(route):
        request = route.request
        url = request.url
        if url.startswith(base + "/"):
            route.continue_()
            return
        if url == SDK:
            result["sdk_count"] += 1
            if result["block_sdk"]:
                route.abort()
                return
            sdk = SDK_FIXTURE
            if result["delay_picker_sdk"] and request.frame.url.endswith("/tools/chinese-worksheet/?new=1&source=textbook"):
                result["delay_picker_sdk"] = False
                sdk = "await new Promise(resolve => { window.__resumePickerAccount = resolve; });\n" + sdk
            route.fulfill(content_type="text/javascript", headers=headers, body=sdk)
            return
        if url.startswith(PROJECT + "/auth/v1/authorize?"):
            details = parse_qs(urlsplit(url).query)
            assert details["next"] == [auth_login]
            route.fulfill(status=302, headers={"Location": auth_login + "?code=" + result["next_owner"]})
            return
        if url.startswith(PROJECT + "/rest/v1/rpc/"):
            if request.method == "OPTIONS":
                route.fulfill(status=204, headers=headers)
                return
            owner = request.headers.get("x-fixture-owner")
            name = url.rsplit("/", 1)[1]
            calls.append((owner,name))
            status, reply = 200, {}
            data = request.post_data_json or {}
            family, options = families.get(owner, (None,[]))
            child = data.get("p_child_id")
            if name == "hub_family_children_v1" and owner in families:
                if data.get("p_provision") and family is None:
                    family, options = FAMILY_C, [CHILD_C]
                    families[owner] = (family, options)
                reply = {"familyId": family, "children":[{"id": value,"primary": value == options[0]} for value in options]}
            elif name == "read_family_backup":
                # This fixture verifies existing cross-subject behavior when the original teacher RPC is unavailable.
                status, reply = 503, {"code":"PGRST202"}
            elif family is None:
                status, reply = 403, {"code":"42501"}
            elif name == "hub_add_child_v1" and owner == OWNER_A and data["p_family_id"] == family:
                reply = data["p_new_child_id"]
                if reply not in options:
                    options.append(reply)
            elif child not in options or data["p_family_id"] != family:
                status, reply = 403, {"code":"42501"}
            else:
                record = payload.get(child, {"revision":0,"snapshot":None})
                if name == "hub_read_child_v1":
                    reply = {"familyId":family,"childId":child,"revision":record["revision"],"snapshot":record["snapshot"]}
                elif name == "hub_save_child_v1":
                    sent_snapshots.append(data['p_snapshot'])
                    if record.get("mutation") == data["p_mutation_id"] and record["snapshot"] == data["p_snapshot"]:
                        reply = record["revision"]
                    elif data["p_expected_revision"] != record["revision"]:
                        status, reply = 409, {"code":"PT409"}
                    else:
                        reply = record["revision"] + 1
                        payload[child] = {"revision":reply,"snapshot":data["p_snapshot"],"mutation":data["p_mutation_id"]}
                        if result["lost_ack"]:
                            result["lost_ack"] = False
                            route.abort()
                            return
                else:
                    raise AssertionError(name)
            route.fulfill(status=status, headers=headers, content_type="application/json", body=json.dumps(reply))
            return
        unexpected.append(url)
        route.abort()

    def make_profile():
        context = browser.new_context(service_workers='block')
        context.route("**/*", intercepted)
        page = context.new_page()
        page.set_default_timeout(12000)
        page.on("dialog", lambda modal: modal.accept())
        page.on("pageerror", lambda error: seen_errors.append(str(error)) if '訪客詞庫已鎖定' not in str(error) else None)
        return context, page

    query = "window.EduFamilySync?.getState()"
    desk = "/workbench/"
    english = "/tools/english-dictation/"
    reading = "/reading/"
    worksheet = "/tools/chinese-worksheet/"
    def state(page):
        return page.evaluate(query)
    def wait(page, condition):
        try:
            page.wait_for_function(f"() => {{const s={query}; return Boolean(s && ({condition})); }}")
        except Exception as error:
            snapshot = state(page)
            if snapshot:
                snapshot.pop("children", None)
                snapshot.pop("activeChild", None)
            raise AssertionError((condition, snapshot, seen_errors, unexpected)) from error
    def api(page, call):
        return page.evaluate("() => window.EduFamilySync." + call)
    lesson_keys = ["edu-lesson-return-v1", "edu-lesson-draft-v1-worksheet", "edu-lesson-draft-v1-exam"]
    def seed_lesson_state(page):
        page.evaluate("""async keys => {
            const {writeLessonState} = await import('/lesson-session.js');
            for (const key of keys) writeLessonState(key, {fixture:true}, EduWeek.readScope().value);
        }""", lesson_keys)
        assert page.evaluate("keys => keys.every(k => sessionStorage.getItem(k))", lesson_keys)
    def expect_lesson_state_erased(page):
        assert page.evaluate("keys => keys.every(k => sessionStorage.getItem(k) === null)", lesson_keys)
    def login(page, owner):
        result["next_owner"] = owner
        page.goto(base + "/account/")
        wait(page, "s.phase === 'guest'")
        seed_lesson_state(page)
        page.get_by_role("button", name="使用 Google 帳號登入").click()
        wait(page, "s.phase === 'ready' && s.authenticated")
        assert page.url == auth_login
        expect_lesson_state_erased(page)
        page.goto(base + desk)
        wait(page, "s.phase === 'ready'")
        assert not state(page)["enabled"]
    def enable(page, child):
        page.locator("#family-status select").select_option(child)
        assert not state(page)["enabled"]
        page.locator("#family-status .family-settings summary").click()
        page.get_by_role("button", name="啟用同步").click()
        wait(page, "s.enabled && s.phase === 'ready'")
    def save_english(page, words):
        page.locator("#dictation-input").fill(words)
        page.locator("#dictation-generate").click()
        page.get_by_role("button", name="保留本週教材").click()
    def save_reading(page):
        page.locator("#reading-progress-controls summary").click()
        page.get_by_role("button", name="保留目前進度").click()
    def teacher_keys(page):
        return page.evaluate("""() => Object.fromEntries(Object.keys(localStorage)
          .filter(k => k.startsWith('wordtree.teacher.guest.v1:') || k.startsWith('write_practice_vocabulary_'))
          .sort().map(k => [k, localStorage.getItem(k)]))""")
    def locked_teacher_pages(page, exam_id):
        for suffix in ('vocabulary.html', 'exam.html?id=' + exam_id, 'review.html?exam=' + exam_id):
            page.goto(base + '/teacher/' + suffix)
            expect(page.locator('#guestGuard')).to_be_visible()
            assert page.locator('html').get_attribute('data-guest-locked') == 'true'
            visible = page.locator('body').inner_text()
            assert all(marker not in visible for marker in ('合成隔離班', '合成孩子', '學校')), (suffix, visible)

    ctx1, first = make_profile()
    ctx2, second = make_profile()
    try:
        # Create genuine guest records through the UI before authentication.
        first.goto(base + '/teacher/vocabulary.html')
        first.locator('[name="name"]').first.fill('合成隔離班')
        first.locator('[name="publisher"]').first.fill('合成出版社')
        first.locator('#bookForm button[type=submit]').click()
        expect(first.locator('#bookNotice')).to_contain_text('已建立')
        first.locator('#goToBatch').click()
        first.locator('#batchForm textarea[name="words"]').fill('學校\tㄒㄩㄝˊ ㄒㄧㄠˋ\t2')
        first.locator('#batchForm button[type=submit]').click()
        first.locator('#batchConfirm').check()
        first.locator('#commitBatch').click()
        expect(first.locator('#batchNotice')).to_contain_text('已儲存 1 個詞語')
        first.locator('#goToExam').click()
        first.locator('#examForm [name="count"]').fill('1')
        first.locator('#examForm button[type="submit"]').click()
        expect(first.locator('#examNotice')).to_contain_text('已儲存 1 題')
        first.locator('#examHistory a').first.click()
        first.locator('#recordReview').click()
        first.locator('#childDetails').evaluate('(el) => el.open = true')
        first.locator('#childForm [name=name]').fill('合成孩子')
        first.locator('#childForm button[type=submit]').click()
        first.locator('#reviewQuestions input').first.check()
        first.locator('#saveReviewGrade').click()
        expect(first.locator('#reviewNotice')).to_contain_text('已將這次紀錄')
        guest_teacher = teacher_keys(first)
        vocab = json.loads(guest_teacher['wordtree.teacher.guest.v1:write_practice_vocabulary_v2'])
        exam_id = vocab['exams'][0]['id']
        assert vocab['books'] and vocab['words'] and vocab['exams'] and '合成孩子' in json.dumps(guest_teacher, ensure_ascii=False)
        first.goto(base + reading)
        save_reading(first)
        expect(first.get_by_role("button", name="接續已保留進度")).to_be_visible()
        first.goto(base + english)
        save_english(first, "guest")
        expect(first.locator(".week-status")).to_contain_text("已保留")
        first.goto(base + worksheet + "?new=1&from=curriculum")
        first.locator("#zh-input").fill("海洋")
        first.locator("#zh-generate").click()
        first.get_by_role("button", name="保留本週教材").click()
        expect(first.locator(".week-status")).to_contain_text("已保留")
        login(first, OWNER_A)
        enable(first, CHILD_A)
        locked_teacher_pages(first, exam_id)
        assert teacher_keys(first) == guest_teacher
        first.goto(base + desk)
        wait(first, "s.phase === 'ready' && s.enabled")
        assert '合成隔離班' not in json.dumps(payload, ensure_ascii=False)
        assert state(first)["counts"] == {"chinese":0,"english":0,"reading":0,"review":0}
        preview = api(first, "previewGuestCopy()")
        assert preview == {"chinese":0,"english":1,"reading":1,"review":0,"skipped":1}
        api(first, "copyGuest()")
        wait(first, "s.phase === 'ready' && s.revision === 1")
        assert state(first)["counts"] == {"chinese":0,"english":1,"reading":1,"review":0}
        first.goto(base + english)
        wait(first, "s.phase === 'ready'")
        first.locator(".week-panel [data-auto]").check()
        save_english(first, "oak | 橡樹\nleaf | 葉")
        wait(first, "s.phase === 'ready' && s.revision === 2")
        first.goto(base + worksheet)
        wait(first, "s.phase === 'ready'")
        first.locator("#zh-input").fill("日月")
        first.locator("#zh-generate").click()
        first.get_by_role("button", name="保留本週教材").click()
        wait(first, "s.phase === 'ready' && s.revision === 3")

        second.goto(base + worksheet + "?new=1")
        second.locator("#zh-input").fill("禾")
        second.locator("#zh-generate").click()
        second.get_by_role("button", name="保留本週教材").click()
        expect(second.locator(".week-status")).to_contain_text("已保留")
        second.evaluate('(entries) => Object.entries(entries).forEach(([key,value]) => localStorage.setItem(key,value))', guest_teacher)
        login(second, OWNER_A)
        enable(second, CHILD_A)
        assert state(second)["revision"] == 3 and state(second)["counts"]["chinese"] == 2
        second.goto(base + english)
        wait(second, "s.phase === 'ready'")
        expect(second.locator("#dictation-input")).to_have_value("oak | 橡樹\nleaf | 葉")
        second.goto(base + reading)
        expect(second.get_by_role("button", name="接續已保留進度")).to_be_visible()
        second.goto(base + desk)
        wait(second, "s.phase === 'ready'")
        expect(second.locator(".dashboard-details")).to_have_attribute("open", "")
        expect(second.locator('[data-practice="en"] [data-practice-item]').first).to_be_visible()
        second.locator('[data-practice="en"] [data-practice-item]').first.check()
        wait(second, "s.phase === 'ready' && s.revision === 4")
        assert payload[CHILD_A]["snapshot"]["subjects"]["en"]["review"] == [0]

        first.goto(base + english)
        wait(first, "s.phase === 'ready' && s.revision === 4")
        # Simulate network loss while still allowing this loopback test harness
        # to serve the app shell during the local-only reload.
        first.evaluate("Object.defineProperty(navigator, 'onLine', {configurable:true,get:()=>false})")
        first.add_init_script("""
          Object.defineProperty(navigator, 'onLine', {configurable:true,
            get:()=>sessionStorage.getItem('fixture-network-off') !== '1'});
        """)
        first.evaluate("sessionStorage.setItem('fixture-network-off','1')")
        save_english(first, "acorn")
        wait(first, "s.phase === 'offline' && s.queued")
        assert payload[CHILD_A]["revision"] == 4
        result["block_sdk"] = True
        prior_sdk_count = result["sdk_count"]
        first.reload()
        wait(first, "s.phase === 'offline' && s.queued && s.counts.english === 1")
        locked_teacher_pages(first, exam_id)
        assert teacher_keys(first) == guest_teacher
        first.goto(base + english)
        wait(first, "s.phase === 'offline' && s.queued")
        assert result["sdk_count"] == prior_sdk_count, "Offline reload attempted the SDK"
        assert state(first)["activeChild"] == CHILD_A
        first.evaluate("sessionStorage.removeItem('fixture-network-off')")
        first.reload()
        wait(first, "s.phase === 'offline' && s.queued && s.counts.english === 1")
        assert result["sdk_count"] == prior_sdk_count + 1, "The CDN request did not reach the block"
        result["block_sdk"] = False

        second.goto(base + english)
        wait(second, "s.phase === 'ready'")
        save_english(second, "meadow")
        wait(second, "s.phase === 'ready' && s.revision === 5")
        first.goto(base + desk)
        wait(first, "s.phase === 'conflict' && s.queued && s.cloudCounts.english === 1")
        first.screenshot(path=evidence / "synthetic-conflict.png", full_page=True)
        assert payload[CHILD_A]["snapshot"]["subjects"]["en"]["recipe"]["materials"][0]["word"] == "meadow"
        backup = first.evaluate("async () => JSON.parse(await (await window.EduFamilySync.exportChildBackup()).text())")
        assert backup["pending"]["snapshot"]["subjects"]["en"]["recipe"]["materials"][0]["word"] == "acorn"
        assert backup["conflict"]["snapshot"]["subjects"]["en"]["recipe"]["materials"][0]["word"] == "meadow"
        assert OWNER_A not in json.dumps(backup) and CHILD_A not in json.dumps(backup)
        api(first, "resolve('keep-local')")
        wait(first, "s.phase === 'ready' && s.revision === 6 && !s.queued")
        assert payload[CHILD_A]["snapshot"]["subjects"]["en"]["recipe"]["materials"][0]["word"] == "acorn"

        second.goto(base + english)
        wait(second, "s.phase === 'ready' && s.revision === 6")
        result["lost_ack"] = True
        save_english(second, "pine")
        wait(second, "s.phase === 'offline' && s.queued")
        assert payload[CHILD_A]["revision"] == 7
        api(second, "sync()")
        wait(second, "s.phase === 'ready' && !s.queued && s.revision === 7")

        first.evaluate("sessionStorage.setItem('fixture-network-off','1')")
        first.goto(base + english)
        wait(first, "s.phase === 'offline'")
        save_english(first, "discarded-local")
        wait(first, "s.phase === 'offline' && s.queued")
        first.evaluate("Object.defineProperty(navigator, 'onLine', {configurable:true,get:()=>true})")
        api(first, "sync()")
        wait(first, "s.phase === 'conflict'")
        api(first, "resolve('use-cloud')")
        wait(first, "s.phase === 'ready' && !s.queued && s.revision === 7")
        assert payload[CHILD_A]["snapshot"]["subjects"]["en"]["recipe"]["materials"][0]["word"] == "pine"

        second.goto(base + "/tools/chinese-curriculum/")
        wait(second, "s.phase === 'ready'")
        import_files(second, materials("康軒", "a", "木"))
        second.locator("#curriculum-lesson").select_option("1")
        second.get_by_role("button", name="保留課次偏好").click()
        wait(second, "s.phase === 'ready' && s.revision === 8")
        assert payload[CHILD_A]["snapshot"]["curriculumPreference"] == {
            "publisher":"kang-xuan","year":115,"grade":2,"semester":1,"lesson":1,
        }
        first.evaluate("sessionStorage.removeItem('fixture-network-off')")
        first.goto(base + "/tools/chinese-curriculum/")
        expect(first.get_by_text("這台裝置尚缺對應教材", exact=False)).to_be_visible()
        assert first.locator("#curriculum-lesson").is_disabled()
        assert first.evaluate("localStorage.getItem('edu-r11p-curricula-v1')") is None

        # Exercise the new worksheet picker, not only the standalone lookup.
        result["delay_picker_sdk"] = True
        second.goto(base + worksheet + "?new=1&source=textbook", wait_until="domcontentloaded")
        second.wait_for_function("() => window.__resumePickerAccount && document.querySelector('.zh-picker[data-private-root]')")
        second.evaluate("window.__resumePickerAccount()")
        wait(second, "s.phase === 'ready' && s.activeChild === " + json.dumps(CHILD_A))
        picker = second.locator('.zh-picker')
        expect(picker.locator('[data-field="publisher"]')).to_have_value('康軒')
        expect(picker.locator('[data-field="grade"]')).to_have_value('2')
        lesson = picker.locator('[data-list] input[value="1"]')
        expect(lesson).to_be_visible()
        expect(lesson).to_be_checked()
        lesson.uncheck()
        expect(picker.locator('[data-preference]')).to_be_disabled()
        lesson.check()
        picker.locator('[data-preference]').click()
        expect(picker.locator('[data-result]')).to_contain_text('已保留')
        wait(second, "s.phase === 'ready' && s.revision === 8")
        expect(lesson).to_be_checked()
        # Freeze the same synthetic session during renewal without changing its owner or child.
        second.evaluate("""key => {
            window.pickerSession = localStorage.getItem(key);
            const session = JSON.parse(window.pickerSession);
            const claim = JSON.parse(atob(session.access_token.split('.')[1]));
            claim.exp = Math.floor(Date.now() / 1000) - 1;
            session.access_token = 'fixture.' + btoa(JSON.stringify(claim)) + '.fixture';
            session.refresh_token = 'fixture-refresh';
            localStorage.setItem(key, JSON.stringify(session));
            window.dispatchEvent(new StorageEvent('storage', {key}));
        }""", 'write-practice-auth:' + PROJECT)
        expect(picker).to_be_hidden()
        expect(lesson).to_be_checked()
        second.evaluate("""key => {
            localStorage.setItem(key, window.pickerSession);
            delete window.pickerSession;
            window.dispatchEvent(new StorageEvent('storage', {key}));
        }""", 'write-practice-auth:' + PROJECT)
        expect(lesson).to_be_visible()
        expect(lesson).to_be_checked()
        picker.locator('[data-apply]').click()
        expect(second.locator('#zh-input')).to_have_value('木')
        second.locator('#zh-input').fill('木林')
        second.locator('#zh-generate').click()
        expect(second.locator('#zh-download')).to_be_enabled(timeout=30000)
        before = json.dumps(payload[CHILD_A], sort_keys=True, ensure_ascii=False)
        second.locator('#week-panel [data-save]').click()
        expect(second.locator('.week-status')).to_contain_text('這份教材來源限於訪客本機')
        assert json.dumps(payload[CHILD_A], sort_keys=True, ensure_ascii=False) == before
        assert payload[CHILD_A]['snapshot']['curriculumPreference']['lesson'] == 1

        first.goto(base + worksheet + "?new=1&source=textbook")
        wait(first, "s.phase === 'ready' && s.activeChild === " + json.dumps(CHILD_A))
        other_picker = first.locator('.zh-picker')
        expect(other_picker.locator('[data-status]')).to_contain_text('已保留 康軒 115 學年度 2 年級上學期第 1 課，此裝置尚無對應教材')
        expect(other_picker.locator('[data-list] input')).to_have_count(0)
        expect(first.locator('#zh-input')).to_have_value('')
        assert first.evaluate("localStorage.getItem('edu-r11p-curricula-v1')") is None

        # The workbook stays in this browser; the saved child preference selects it.
        fixture = [{"publisher":"康軒", "academicYear":115, "grade":2, "semester":1,
                    "sourceVersion":"f" * 64, "versionLabel":"synthetic.xlsx", "expectedLessons":[1],
                    "lessons":[{"number":1, "status":"verified", "source":"synthetic",
                                "characters":[{"character":"木", "kind":"writing"}]}]}]
        first.route('**/lesson-workbook.js', lambda route: route.fulfill(
            content_type='text/javascript', body='export async function readLessonWorkbook() { return ' +
            json.dumps(fixture, ensure_ascii=False) + '; }'))
        before_workbook = json.dumps(payload[CHILD_A], sort_keys=True, ensure_ascii=False)
        first.goto(base + '/workbench/?materials=1#curriculum-management')
        wait(first, "s.phase === 'ready' && s.activeChild === " + json.dumps(CHILD_A))
        manager = first.locator('#curriculum-manager')
        manager.locator('[data-workbook-consent]').check()
        manager.locator('[data-workbook-file]').set_input_files(
            {"name":"synthetic.xlsx", "mimeType":"application/octet-stream", "buffer":b"fixture"})
        expect(manager.locator('[data-workbook-status]')).to_contain_text('已核對')
        assert json.loads(first.evaluate("localStorage.getItem('edu-r11p-workbook-1151-v1')")) == fixture
        first.goto(base + worksheet + '?new=1&source=textbook')
        wait(first, "s.phase === 'ready' && s.activeChild === " + json.dumps(CHILD_A))
        expect(first.locator('.zh-picker [data-list] input[value="1"]')).to_be_checked()
        assert json.dumps(payload[CHILD_A], sort_keys=True, ensure_ascii=False) == before_workbook
        assert second.evaluate("localStorage.getItem('edu-r11p-workbook-1151-v1')") is None
        first.reload()
        wait(first, "s.phase === 'ready' && s.activeChild === " + json.dumps(CHILD_A))
        expect(first.locator('.zh-picker [data-list] input[value="1"]')).to_be_checked()

        second.goto(base + desk)
        wait(second, "s.phase === 'ready'")
        second.locator("#family-status .family-settings summary").click()
        with second.expect_download() as downloaded:
            second.get_by_role("button", name="下載此孩子備份").click()
        backup_path = evidence / "synthetic-ui-child-backup.json"
        downloaded.value.save_as(backup_path)
        archive = backup_path.read_text(encoding="utf-8")
        second.goto(base + reading)
        wait(second, "s.phase === 'ready'")
        second.locator("#reading-progress-controls summary").click()
        second.get_by_role("button", name="清除已保留進度").click()
        wait(second, "s.phase === 'ready' && s.revision === 9")
        second.goto(base + desk)
        wait(second, "s.phase === 'ready'")
        preview_archive = "(archive) => window.EduFamilySync.previewChildRestore(new Blob([archive]))"
        second.locator("#family-status .family-settings summary").click()
        second.locator("#family-status input[type=file]").set_input_files(str(backup_path))
        expect(second.locator(".family-restore")).to_contain_text("閱讀 1")
        expect(second.locator(".family-restore")).to_contain_text("已有內容略過：國語 1、英文 1")
        second.get_by_role("button", name="確認只補入空缺").click()
        wait(second, "s.phase === 'ready' && s.revision === 10 && s.counts.reading === 1")
        assert payload[CHILD_A]["snapshot"]["subjects"]["en"]["recipe"]["materials"][0]["word"] == "pine"
        second.get_by_role("button", name="新增孩子").click()
        wait(second, "s.children.length === 2 && !s.pending")
        assert state(second)["activeChild"] == CHILD_A
        second_child = next(child["handle"] for child in state(second)["children"] if child["handle"] != CHILD_A)
        seed_lesson_state(second)
        second.goto(base + "/account/")
        wait(second, "s.enabled && s.phase === 'ready'")
        assert second.evaluate("keys => keys.every(k => sessionStorage.getItem(k))", lesson_keys)
        second.locator("#account-actions select").select_option(second_child)
        wait(second, "s.activeChild !== " + json.dumps(CHILD_A) + " && s.phase === 'ready'")
        expect_lesson_state_erased(second)
        second.locator("#account-actions select").select_option(CHILD_A)
        wait(second, "s.activeChild === " + json.dumps(CHILD_A) + " && s.phase === 'ready'")
        second.goto(base + desk)
        wait(second, "s.enabled && s.phase === 'ready'")
        expect_lesson_state_erased(second)
        second.locator("#family-status select").select_option(second_child)
        wait(second, "s.activeChild !== " + json.dumps(CHILD_A) + " && s.phase === 'ready'")
        locked_teacher_pages(second, exam_id)
        assert teacher_keys(second) == guest_teacher
        second.goto(base + desk)
        wait(second, "s.phase === 'ready' && s.activeChild === " + json.dumps(second_child))
        assert state(second)["counts"] == {"chinese":0,"english":0,"reading":0,"review":0}
        denied = second.evaluate("""
          async (archive) => {
            try { await window.EduFamilySync.previewChildRestore(new Blob([archive])); }
            catch (error) { return error.message.includes('不屬於'); }
            return false;
          }""", archive)
        assert denied
        second.screenshot(path=evidence / "synthetic-child-isolation.png", full_page=True)
        second.goto(base + worksheet + "?new=1&from=curriculum")
        wait(second, "s.phase === 'ready'")
        second.locator("#zh-input").fill("山水")
        second.locator("#zh-generate").click()
        second.get_by_role("button", name="保留本週教材").click()
        expect(second.locator(".week-status")).to_contain_text("僅能保留在訪客瀏覽器")
        assert second_child not in payload

        second.goto(base + desk)
        wait(second, "s.phase === 'ready'")
        assert api(second, "previewGuestCopy()")["chinese"] == 1
        api(second, "copyGuest({chinese:true})")
        wait(second, "s.phase === 'ready' && s.revision === 1 && s.counts.chinese === 1")
        assert payload[second_child]["snapshot"]["subjects"]["zh"]["recipe"]["text"] == "禾"
        second.goto(base + worksheet + "?new=1")
        wait(second, "s.phase === 'ready'")
        second.locator("#zh-input").fill("米")
        second.locator("#zh-generate").click()
        second.get_by_role("button", name="保留本週教材").click()
        wait(second, "s.phase === 'ready' && s.revision === 2")
        second.goto(base + desk)
        wait(second, "s.phase === 'ready'")
        child_archive = second.evaluate("async () => (await window.EduFamilySync.exportChildBackup()).text()")
        second.goto(base + worksheet)
        wait(second, "s.phase === 'ready'")
        second.get_by_role("button", name="清除已保留的教材").click()
        wait(second, "s.phase === 'ready' && s.revision === 3 && s.counts.chinese === 0")
        second.goto(base + desk)
        wait(second, "s.phase === 'ready'")
        assert second.evaluate(preview_archive, child_archive)["counts"]["chinese"] == 1
        api(second, "restoreChildBackup()")
        wait(second, "s.phase === 'ready' && s.revision === 4")
        entry = payload[second_child]["snapshot"]["subjects"]["zh"]
        assert entry["recipe"]["text"] == "米" and entry["previous"]["text"] == "禾"
        expect(second.locator(".dashboard-details")).to_have_attribute("open", "")
        expect(second.get_by_role("link", name="重印上一份教材")).to_be_visible()
        # Open another tab with the same selected work and prove sign-out clears it.
        sibling = ctx2.new_page()
        seed = second.evaluate("sessionStorage.getItem('edu-family-scope-v1')")
        sibling.add_init_script(f"sessionStorage.setItem('edu-family-scope-v1', {json.dumps(seed)})")
        sibling.goto(base + desk)
        wait(sibling, "s.phase === 'ready' && s.enabled")
        seed_lesson_state(sibling)
        second.goto(base + "/resources/")
        expect(second.get_by_role("navigation", name="主要導覽").get_by_role("link", name="帳號", exact=True)).to_be_visible()
        second.goto(base + "/zh-worksheet/index.html")
        expect(second.get_by_role("link", name="字樹學習園地帳號")).to_have_attribute("href", "/account/")
        assert second.evaluate("typeof window.EduFamilySync") == "undefined"
        second.goto(base + desk)
        wait(second, "s.phase === 'ready' && s.enabled")
        # Seed an unsent edit for the active child and for a child absent from
        # the current cloud list. The latter fixture is visible only to logout.
        idb_fixture = """
          async ({prefix, ownerB, family, child}) => new Promise((resolve,reject) => {
            const open = indexedDB.open("edu-family-learning-v1",1);
            open.onerror = () => reject(open.error);
            open.onsuccess = () => {
              const db = open.result;
              const tx = db.transaction("queue","readwrite");
              const store = tx.objectStore("queue");
              const active = prefix + family + "/" + child;
              const request = store.get(active);
              request.onsuccess = () => {
                const state = request.result;
                state.draft = {base:state.cloud.revision,id:crypto.randomUUID(),snapshot:state.cloud.snapshot};
                store.put(state,active);
                store.put(state,prefix + family + "/40000000-0000-0000-0000-000000000005");
                store.put({version:1,cloud:null,draft:null,conflict:null},ownerB + "unrelated");
              };
              tx.oncomplete = () => { db.close(); resolve(); };
              tx.onerror = () => { db.close(); reject(tx.error); };
            };
          })
        """
        prefix_a = f"{PROJECT}/{OWNER_A}/"
        prefix_b = f"{PROJECT}/{OWNER_B}/"
        second.evaluate(idb_fixture, {"prefix":prefix_a,"ownerB":prefix_b,"family":FAMILY_A,"child":second_child})
        second.locator("#family-status .family-settings summary").click()
        second.get_by_role("button", name="登出", exact=True).click()
        expect(second.locator(".family-review")).to_contain_text("尚未同步")
        assert second.locator(".family-pending").count() == 2
        second.get_by_role("button", name="取消登出").click()
        assert state(second)["authenticated"]
        seed_lesson_state(second)
        second.get_by_role("button", name="登出", exact=True).click()
        second.get_by_role("button", name="確認捨棄待同步資料並登出").click()
        second.wait_for_url(base + "/account/")
        sibling.wait_for_url(base + "/account/")
        expect_lesson_state_erased(second)
        expect_lesson_state_erased(sibling)
        leftovers = second.evaluate("""() => new Promise((resolve,reject) => {
          const open=indexedDB.open("edu-family-learning-v1",1);
          open.onerror=()=>reject(open.error);
          open.onsuccess=()=>{
            const db=open.result;
            const tx=db.transaction("queue");
            const keys=tx.objectStore("queue").getAllKeys();
            tx.oncomplete=()=>{db.close();resolve(keys.result)};
          };
        })""")
        assert not any(key.startswith(prefix_a) for key in leftovers)
        assert prefix_b + "unrelated" in leftovers
        assert sibling.evaluate("window.EduFamilySync?.getState()?.authenticated ?? false") is False
        login(second, OWNER_B)
        enable(second, CHILD_B)
        assert state(second)["counts"] == {"chinese":0,"english":0,"reading":0,"review":0}
        assert state(second)["revision"] == 0
        assert not any(owner == OWNER_B and name == "hub_save_child_v1" for owner, name in calls)
        ctx3, third = make_profile()
        try:
            login(third, OWNER_C)
            assert families[OWNER_C] == (None, [])
            assert not state(third)["children"]
            third.locator("#family-status .family-settings summary").click()
            third.get_by_role("button", name="啟用同步").click()
            wait(third, "s.enabled && s.phase === 'ready'")
            assert state(third)["activeChild"] == CHILD_C
            assert families[OWNER_C] == (FAMILY_C, [CHILD_C])
            third.goto(base + english)
            wait(third, "s.phase === 'ready'")
            save_english(third, 'fixture')
            wait(third, "s.phase === 'ready' && s.revision === 1")
            snapshot = payload[CHILD_C]['snapshot']
            findings['snapshot_fields'] = sorted(snapshot.keys())
            findings['subject_fields'] = sorted(snapshot['subjects'].keys())
            # The controlled RPC fixture cannot establish server policy.
            snapshot['syntheticProbe'] = {'sample':True}
            third.goto(base + desk)
            wait(third, "s.phase === 'ready' && s.revision === 1")
            probe = third.evaluate("async () => JSON.parse(await (await window.EduFamilySync.exportChildBackup()).text())")
            findings['unknown_field_preserved_on_fixture_read'] = probe['confirmed']['snapshot'].get('syntheticProbe') == {'sample':True}
            assert findings['unknown_field_preserved_on_fixture_read']
        finally:
            ctx3.close()
        assert all('合成隔離班' not in json.dumps(item, ensure_ascii=False) and '合成孩子' not in json.dumps(item, ensure_ascii=False)
                   and '學校' not in json.dumps(item, ensure_ascii=False)
                   and 'write_practice_vocabulary' not in json.dumps(item, ensure_ascii=False) for item in sent_snapshots)
        findings['teacher_snapshot_saves_checked'] = len(sent_snapshots)
        assert not unexpected and not seen_errors, (unexpected, seen_errors)
    finally:
        ctx1.close()
        ctx2.close()
    return findings


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--directory", required=True, type=Path)
    parser.add_argument("--receipt", required=True, type=Path)
    parser.add_argument("--channel", default="chrome")
    parser.add_argument("--built-family", action="store_true")
    args = parser.parse_args()
    assert ROOT not in args.receipt.resolve().parents
    if not args.built_family:
        for name in ["family-bootstrap.js","family-sync.js","sync.html","cloudConfig.js"]:
            assert not (args.directory / "account" / name).exists(), "Public build contains family preview"
    with tempfile.TemporaryDirectory(prefix="edu-family-preview-") as temp:
        root = Path(temp) / "hub"
        shutil.copytree(args.directory, root)
        env = {key:os.environ[key] for key in ("PATH","SystemRoot") if key in os.environ}
        command = ["node", "tools/build_chinese_account_preview.mjs", str(root), "--family-sync"]
        configured = {**env, "SUPABASE_URL":PROJECT, "SUPABASE_PUBLISHABLE_KEY":"sb_publishable_synthetic_family"}
        wrong = subprocess.run(command, cwd=ROOT, env={**configured,"SUPABASE_URL":"https://wrong.supabase.co"},
                               capture_output=True, text=True)
        assert wrong.returncode
        if not args.built_family:
            subprocess.run(command,cwd=ROOT,env=configured,check=True)
        assert (root / "account/sync.html").exists()
        handler = partial(QuietHandler,directory=root)
        with ThreadingHTTPServer(("127.0.0.1",0),handler) as server:
            thread = threading.Thread(target=server.serve_forever,daemon=True)
            thread.start()
            try:
                with sync_playwright() as playwright:
                    browser = playwright.chromium.launch(channel=None if args.channel == "chromium" else args.channel)
                    args.receipt.parent.mkdir(parents=True, exist_ok=True)
                    findings = exercise(browser, f"http://127.0.0.1:{server.server_port}", args.receipt.parent)
                    browser.close()
            finally:
                server.shutdown()
                thread.join()
    args.receipt.parent.mkdir(parents=True, exist_ok=True)
    args.receipt.write_text(json.dumps({
        "status":"passed","browser":args.channel,"profiles":3,"provider":"controlled OAuth and RPC fixture","snapshot_probe":findings,
        "checks":["public isolation and wrong project rejection","original OAuth callback route",
                  "guest provenance, manual Chinese and English and reading consent, restricted Chinese skipped, no automatic transfer","English and Chinese classroom saves",
                  "preferences and saved reading reopen in another Chrome profile","review marker sync",
                  "offline reload without SDK and actual CDN-blocked reload preserving the draft",
                  "both conflict resolution choices","idempotent lost ACK retry",
                  "child-scoped backup, missing-only restore preserving current and previous, foreign child rejected",
                  "anonymous child creation and existing selection preserved","cross-child/cross-owner isolation",
                  "lesson return and both drafts retained for the same child, erased on account-page child switch, guest login and two-tab logout",
                  "curriculum preference metadata and unavailable local materials message","new worksheet picker preference and restricted curriculum block",
                  "resource signed-in label and legacy fallback account link",
                  "UI first-time opt-in creates primary child; child selection and addition, backup download and missing-only restore",
                  "UI cancel then explicitly discard unsynced data and logout; IndexedDB cleanup including removed child", "same-browser cross-tab logout",
                  "teacher guest books, words, exams and child hidden on signed-in routes, offline and child switch; no teacher data in fixture snapshot saves"]
    },indent=2) + "\n",encoding="utf-8")
    print("PASS isolated family preview in three Chrome profiles")


if __name__ == "__main__":
    main()
