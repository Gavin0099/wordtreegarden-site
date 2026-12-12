"""Synthetic two-profile teacher UI test; simulated bridge, never a live account."""
import argparse, functools, http.server, json, threading
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

parser = argparse.ArgumentParser()
parser.add_argument('site', type=Path)
args = parser.parse_args()
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args): pass
server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(args.site)))
threading.Thread(target=server.serve_forever, daemon=True).start()
base = f'http://127.0.0.1:{server.server_port}'
state = {'vocabulary': {'books': [], 'words': [], 'exams': []}, 'attempts': []}
bootstrap = r'''
sessionStorage.setItem('edu-family-scope-v1', 'fixture-a');
const initial = {ownerId:'owner-a',familyId:'family-a',childId:'child-a'};
window.EduFamilyLearning = {active:() => true, ready:Promise.resolve(), openTeacher:async () => {
  const data = await (await fetch('/fixture')).json();
  let vocabulary = data.vocabulary;
  const assert = () => { if (sessionStorage.getItem('edu-family-scope-v1') !== 'fixture-a') throw Error('scope changed'); };
  return {...initial,assert,hasPending:false,pendingVocabulary:() => null,
    getItem(key) { assert(); return key === 'write_practice_vocabulary_v1' ? JSON.stringify(vocabulary) : null; },
    async setItem(key,value) { assert(); vocabulary=JSON.parse(value); await fetch('/fixture', {method:'POST',body:JSON.stringify({vocabulary})}); assert(); return {status:'synced'}; },
    async readReviewAttempts() { assert(); return (await (await fetch('/fixture')).json()).attempts; },
    async appendReviewAttempts(attempts) { assert(); await fetch('/fixture',{method:'POST',body:JSON.stringify({attempts})}); assert(); },
    async readCurriculumCatalog() { assert(); return {}; },
  };
}};
'''
with sync_playwright() as p:
    browser = p.chromium.launch(channel='chrome')
    profiles = [browser.new_context(viewport={'width': 390, 'height': 844}), browser.new_context()]
    def intercept(route):
        request = route.request
        if request.url.endswith('/account/family-bootstrap.js'):
            return route.fulfill(content_type='text/javascript', body=bootstrap)
        if request.url.endswith('/fixture'):
            if request.method == 'POST':
                data = json.loads(request.post_data)
                if 'vocabulary' in data: state['vocabulary'] = data['vocabulary']
                if 'attempts' in data:
                    state['attempts'].extend(a for a in data['attempts'] if a['id'] not in {x['id'] for x in state['attempts']})
            return route.fulfill(content_type='application/json', body=json.dumps(state, ensure_ascii=False))
        route.continue_()
    for context in profiles: context.route('**/*', intercept)
    mobile, desktop = [context.new_page() for context in profiles]
    mobile.goto(base + '/teacher/vocabulary.html')
    expect(mobile.locator('#bookForm')).to_be_visible()
    mobile.locator('[name="name"]').first.fill('測試班')
    mobile.locator('[name="publisher"]').first.fill('測試出版社')
    mobile.locator('#bookForm button[type=submit]').click()
    expect(mobile.locator('#bookNotice')).to_contain_text('已建立')
    mobile.locator('#goToBatch').click()
    mobile.locator('#batchForm [name="lesson"]').fill('1')
    mobile.locator('#batchForm textarea[name="words"]').fill('學校\tㄒㄩㄝˊ ㄒㄧㄠˋ\t2')
    mobile.locator('#batchForm button[type="submit"]').click()
    mobile.locator('#batchConfirm').check()
    mobile.locator('#commitBatch').click()
    expect(mobile.locator('#batchNotice')).to_contain_text('已同步 1 個詞語')
    mobile.locator('#goToExam').click()
    mobile.locator('#examForm [name="from"]').fill('1')
    mobile.locator('#examForm [name="to"]').fill('1')
    mobile.locator('#examForm [name="count"]').fill('1')
    mobile.locator('#examForm button[type="submit"]').click()
    expect(mobile.locator('#examNotice')).to_contain_text('已同步 1 題')
    exam = state['vocabulary']['exams'][0]
    desktop.goto(base + '/teacher/exam.html?id=' + exam['id'])
    expect(desktop.locator('.exam-question')).to_have_count(2)
    desktop.evaluate("sessionStorage.setItem('edu-family-scope-v1','other-child')")
    expect(desktop.locator('html')).to_have_attribute('data-guest-locked', 'true', timeout=3000)
    browser.close()
server.shutdown()
print('synthetic two-profile teacher UI with simulated bridge: PASS')
