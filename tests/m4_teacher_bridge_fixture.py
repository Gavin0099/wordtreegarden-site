"""Real family bridge with synthetic browser SDK and locally intercepted RPCs."""
import argparse, functools, http.server, json, threading
from pathlib import Path
from pypdf import PdfReader
from pypdfium2 import PdfDocument
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect
from r11ux_family_browser import SDK_FIXTURE, SDK, PROJECT, OWNER_A, FAMILY_A, CHILD_A, CHILD_B

parser = argparse.ArgumentParser()
parser.add_argument('site', type=Path)
parser.add_argument('--evidence', type=Path)
parser.add_argument('--channel', default='chrome', choices=['chrome', 'chromium'])
args = parser.parse_args()
if args.evidence:
    args.evidence.mkdir(parents=True, exist_ok=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map,
                      '.js':'text/javascript', '.mjs':'text/javascript', '.wasm':'application/wasm'}
    def log_message(self, *args): pass
server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(args.site)))
threading.Thread(target=server.serve_forever, daemon=True).start()
base = f'http://127.0.0.1:{server.server_port}'
backup = {'format':'chinese-writing-practice-backup','version':1,'exportedAt':'2026-01-01T00:00:00Z',
          'vocabulary':{'books':[],'words':[],'exams':[]},
          'teachingProgress':{'activeKey':None,'records':[],'fixture_marker':'preserved'},
          'writingRecords':{}}
state = {'revision':0,'backup':backup,'snapshots':{},'attempts':[], 'saves':[]}
headers = {'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'x-fixture-owner', 'Access-Control-Allow-Methods':'POST, OPTIONS'}
sdk = SDK_FIXTURE.replace('    rpc:async (name,args) => {', '''
    from(name) {
      const filters = {};
      const query = {select() { return query; }, eq(k,v) { filters[k]=v; return query; },
        order() { return query; }, limit() { return query; }, gt(k,v) { filters.after=v; return query; },
        async then(resolve,reject) { try { const response=await fetch(url+'/fixture-attempts', {method:'POST',
          headers:{'x-fixture-owner':read()?.user.id??''},body:JSON.stringify(filters)});
          resolve(result(await response.json())); } catch(error) { reject(error); } }};
      return query;
    },
    rpc:async (name,args) => {''')
with sync_playwright() as p:
    browser = p.chromium.launch(channel=args.channel)
    video = {'record_video_dir': str(args.evidence / 'video')} if args.evidence else {}
    profiles = [browser.new_context(viewport={'width':375,'height':667}, **video),
                browser.new_context(viewport={'width':1280,'height':860}, **video)]
    outside = []
    def intercept(route):
        request = route.request
        if request.url.endswith('/account/cloudConfig.js'):
            return route.fulfill(content_type='text/javascript', body=f'export const deploymentCloud = {{url:"{PROJECT}",key:"sb_publishable_synthetic",allowGoogleLink:false}};')
        if not args.evidence and request.url.endswith('/photo-capability.js'):
            return route.fulfill(content_type='text/javascript', body='export const photoAvailable = true;')
        if not args.evidence and request.url.endswith('/photo/index.html'):
            return route.fulfill(content_type='text/html', body='<!doctype html><title>synthetic photo frame</title>')
        if request.url == SDK: return route.fulfill(content_type='text/javascript', headers=headers, body=sdk)
        if request.url.startswith(PROJECT):
            if request.method == 'OPTIONS': return route.fulfill(status=204,headers=headers)
            assert request.headers.get('x-fixture-owner') == OWNER_A
            name = urlsplit(request.url).path.rsplit('/',1)[-1]
            data = request.post_data_json or {}
            status = 200
            if name == 'hub_family_children_v1':
                reply = {'familyId':FAMILY_A,'children':[{'id':CHILD_A,'primary':True},{'id':CHILD_B,'primary':False}]}
            elif name == 'hub_read_child_v1':
                child = data['p_child_id']; saved = state['snapshots'].get(child, {'revision':0,'snapshot':None})
                reply = {'familyId':FAMILY_A,'childId':child,**saved}
            elif name == 'read_family_backup': reply = {'revision':state['revision'],'backup':state['backup']}
            elif name == 'save_family_backup':
                if data['p_expected_revision'] != state['revision']: status, reply = 409, {'code':'PT409'}
                else:
                    assert data['p_backup']['teachingProgress'] == backup['teachingProgress']
                    assert data['p_backup']['writingRecords'] == backup['writingRecords']
                    state['revision'] += 1; state['backup'] = data['p_backup']; state['saves'].append(data); reply = state['revision']
                    if state.pop('lose_ack', False): return route.abort()
            elif name == 'append_review_attempts': state['attempts'].extend(data['p_attempts']); reply = len(data['p_attempts'])
            elif name == 'fixture-attempts': reply = [{'attempt_id':a['id'],'attempt':a} for a in state['attempts'] if a.get('childId') == data.get('attempt->>childId')]
            else: raise AssertionError(name)
            return route.fulfill(status=status, headers=headers, content_type='application/json', body=json.dumps(reply,ensure_ascii=False))
        if request.url.startswith(base+'/') and request.method == 'GET':
            route.continue_()
        else:
            outside.append((urlsplit(request.url).hostname, request.method))
            route.abort()
    for context in profiles:
        context.route('**/*', intercept)
        context.add_init_script(f'''(() => {{
          const key='write-practice-auth:{PROJECT}';
          if (!localStorage.getItem(key)) {{ const user={{id:'{OWNER_A}',identities:[{{provider:'google'}}]}};
            const token={{sub:user.id,session_id:'40000000-0000-0000-0000-000000000001',exp:Math.floor(Date.now()/1000)+7200}};
            localStorage.setItem(key,JSON.stringify({{user,access_token:'fixture.'+btoa(JSON.stringify(token)).replace(/=+$/,'')+'.fixture'}})); }}
          if (!sessionStorage.getItem('edu-family-scope-v1')) sessionStorage.setItem('edu-family-scope-v1',JSON.stringify({{
            owner:'{OWNER_A}',session:'40000000-0000-0000-0000-000000000001',family:'{FAMILY_A}',child:'{CHILD_A}',
            expires:Math.floor(Date.now()/1000)+7200,allowed:true}}));
        }})()''')
    mobile, desktop = [context.new_page() for context in profiles]
    mobile.on('pageerror', lambda error: print('fixture page error:', error))
    mobile.on('console', lambda msg: print('fixture console:', msg.text) if msg.type == 'error' else None)
    mobile.goto(base+'/teacher/vocabulary.html')
    expect(mobile.locator('#bookForm')).to_be_visible(timeout=15000)
    mobile.locator('#bookForm [name=name]').fill('合成家庭班')
    mobile.locator('#bookForm [name=publisher]').fill('合成出版社')
    mobile.locator('#bookForm button[type=submit]').click()
    expect(mobile.locator('#bookNotice')).to_contain_text('已建立')
    assert state['revision'] == 1 and len(state['saves']) == 1
    mobile.locator('#goToBatch').click()
    mobile.locator('#batchForm [name=lesson]').fill('1')
    mobile.locator('#batchForm textarea[name=words]').fill('學校\tㄒㄩㄝˊ ㄒㄧㄠˋ\t2')
    mobile.locator('#batchForm button[type=submit]').click()
    mobile.locator('#batchConfirm').check()
    mobile.locator('#commitBatch').click()
    expect(mobile.locator('#batchNotice')).to_contain_text('已同步 1 個詞語')
    mobile.locator('#goToExam').click()
    mobile.locator('#examForm [name=count]').fill('1')
    mobile.locator('#examForm button[type=submit]').click()
    expect(mobile.locator('#examNotice')).to_contain_text('已同步 1 題')
    exam = state['backup']['vocabulary']['exams'][0]
    mobile.goto(base+'/tools/chinese-exam/')
    mobile.locator('button[data-source=photo]').click()
    frame = mobile.frame_locator('iframe[title="照片匯入詞語"]')
    if args.evidence:
        expect(frame.locator('#photoInitStatus')).to_have_text('照片辨識已準備好。')
        frame.locator('#photoFile').set_input_files(Path(__file__).parent / 'fixtures/r11p-synthetic-circles.png')
        expect(frame.locator('#scanPhoto')).to_be_enabled()
        frame.locator('#photoFirstNumber').fill('1')
        frame.locator('#photoLastNumber').fill('3')
        frame.locator('#scanPhoto').click()
        expect(frame.locator('#scanPhoto')).to_be_enabled(timeout=75000)
        candidates = frame.locator('#photoCandidates .photo-candidate:not(.photo-candidate-gap)')
        expect(candidates).to_have_count(2)
        assert [x.locator('input[aria-label$=" 詞語"]').input_value() for x in candidates.all()] == ['森林','花朵']
        assert [x.locator('input.photo-teacher-number').input_value() for x in candidates.all()] == ['1','3']
        expect(frame.locator('#photoMissingNotice')).to_contain_text('1 筆待補')
        for choice in frame.locator('#photoCandidates input[aria-label^="勾選"]').all():
            if choice.is_checked():
                choice.uncheck()
        selected = candidates.first
        selected.locator('input[aria-label$=" 逐字注音"]').fill('ㄙㄣ ㄌㄧㄣˊ')
        selected.locator('input[aria-label^="勾選"]').check()
        mobile.screenshot(path=str(args.evidence/'01-photo-review.png'),full_page=True)
        frame.locator('#savePhotoWords').click()
    else:
        frame.locator('body').evaluate('''() => parent.postMessage({type:'photo-apply',id:'synthetic',entries:[
          {word:'天空',pronunciation:['ㄊㄧㄢ','ㄎㄨㄥ'],blanks:[1]}]}, location.origin)''')
    expect(mobile.locator('#photo-to-class')).to_be_visible()
    revision_before = state['revision']
    mobile.locator('#photo-to-class').click()
    expect(mobile.get_by_role('button',name='帶入批次預覽')).to_be_visible()
    assert state['revision'] == revision_before
    assert mobile.evaluate("sessionStorage.getItem('edu-teacher-photo-transfer')") is None
    mobile.get_by_role('button',name='帶入批次預覽').click()
    mobile.locator('#batchForm [name=lesson]').fill('2' if args.evidence else '1')
    mobile.locator('#batchForm button[type=submit]').click()
    mobile.locator('#batchConfirm').check()
    mobile.locator('#commitBatch').click()
    expect(mobile.locator('#batchNotice')).to_contain_text('已同步 1 個詞語')
    assert len(state['backup']['vocabulary']['words']) == 2
    if args.evidence:
        mobile.locator('#goToExam').click()
        mobile.locator('#examForm [name=to]').fill('2')
        mobile.locator('#examForm [name=count]').fill('2')
        mobile.locator('#examForm button[type=submit]').click()
        expect(mobile.locator('#examNotice')).to_contain_text('已同步 2 題')
        loop_exam = next(x for x in state['backup']['vocabulary']['exams'] if x['count']==2)
        assert {q['word'] for q in loop_exam['questions']} == {'學校','森林'}
        assert {s['lesson'] for q in loop_exam['questions'] for s in q['sources']} == {1,2}
    for scope, created in [('forged-scope', 'Date.now()'), (None, 'Date.now()-600001')]:
        if scope is None:
            scope = mobile.evaluate('window.teacherFamily.scopeKey')
        mobile.evaluate('''({scope, expired}) => sessionStorage.setItem('edu-teacher-photo-transfer',JSON.stringify({scope,
          createdAt:Date.now()-(expired ? 600001 : 0),entries:[{word:'天空',pronunciation:['ㄊㄧㄢ','ㄎㄨㄥ'],blanks:[1]}]}))''',
          {'scope':scope,'expired':created != 'Date.now()'})
        current_revision = state['revision']
        mobile.goto(base+'/teacher/vocabulary.html?photo=1')
        expect(mobile.locator('#bookNotice')).to_contain_text('家庭或孩子已變更' if created == 'Date.now()' else '照片詞語已過期')
        assert mobile.evaluate("sessionStorage.getItem('edu-teacher-photo-transfer')") is None
        assert state['revision'] == current_revision
    book = state['backup']['vocabulary']['books'][0]
    original_word = next(item for item in state['backup']['vocabulary']['words'] if item['word'] == '學校')
    share = {'format':'chinese-writing-practice-vocabulary','version':1,'source':book,'words':[
        {'lesson':1,'word':'學校','pronunciation':['ㄒㄩㄝˊ','ㄒㄧㄠˋ'],'blanks':[1]},
        {'lesson':1,'word':'山水','pronunciation':['ㄕㄢ','ㄕㄨㄟˇ'],'blanks':[1]}]}
    mobile.locator('#shareDetails').evaluate('(el) => el.open = true')
    mobile.locator('#shareFile').set_input_files({'name':'synthetic-share.json','mimeType':'application/json',
        'buffer':json.dumps(share,ensure_ascii=False).encode()})
    mobile.locator('#shareTarget').select_option(book['id'])
    expect(mobile.locator('#shareImportNotice')).to_contain_text('1 筆衝突')
    before_import = state['revision']
    assert len(state['backup']['vocabulary']['words']) == 2
    mobile.locator('#shareConfirmReadings').check()
    mobile.locator('#shareImportForm').locator('button[type=submit]').click()
    expect(mobile.locator('#shareImportNotice')).to_contain_text('已將 1 個詞語匯入')
    assert state['revision'] == before_import + 1
    assert next(item for item in state['backup']['vocabulary']['words'] if item['word'] == '學校') == original_word
    desktop.goto(base+'/teacher/vocabulary.html')
    expect(desktop.locator('#bookSelect')).to_contain_text('合成家庭班', timeout=15000)
    mobile.locator('#bookForm').evaluate("el => { const d=el.closest('details'); if (d) d.open=true; }")
    mobile.locator('#bookForm [name=name]').fill('新版本班')
    mobile.locator('#bookForm [name=publisher]').fill('合成出版社')
    mobile.locator('#bookForm button[type=submit]').click()
    expect(mobile.locator('#bookNotice')).to_contain_text('已建立')
    latest = state['revision']
    desktop.locator('#bookForm').evaluate("el => { const d=el.closest('details'); if (d) d.open=true; }")
    desktop.locator('#bookForm [name=name]').fill('過期版本班')
    desktop.locator('#bookForm [name=publisher]').fill('合成出版社')
    desktop.locator('#bookForm button[type=submit]').click()
    expect(desktop.locator('#bookNotice')).to_contain_text('儲存未確認或家庭資料已有變更')
    assert state['revision'] == latest
    assert '過期版本班' not in [book['name'] for book in state['backup']['vocabulary']['books']]
    assert desktop.locator('#bookForm [name=name]').input_value() == '過期版本班'
    desktop.get_by_role('button',name='查看這次儲存結果').click()
    expect(desktop.locator('aside').filter(has_text='家庭資料已有其他變更')).to_be_visible()
    mobile.reload()
    expect(mobile.locator('#bookForm')).to_be_attached()
    mobile.locator('#bookForm').evaluate("el => { const d=el.closest('details'); if (d) d.open=true; }")
    mobile.locator('#bookForm [name=name]').fill('回應遺失班')
    mobile.locator('#bookForm [name=publisher]').fill('合成出版社')
    state['lose_ack'] = True
    mobile.locator('#bookForm button[type=submit]').click()
    expect(mobile.locator('#bookNotice')).to_contain_text('儲存未確認或家庭資料已有變更')
    assert mobile.locator('#bookForm [name=name]').input_value() == '回應遺失班'
    assert '回應遺失班' in [book['name'] for book in state['backup']['vocabulary']['books']]
    mobile.get_by_role('button',name='查看這次儲存結果').click()
    expect(mobile.locator('aside').filter(has_text='家庭資料目前包含相同內容')).to_be_visible()
    desktop.goto(base+'/teacher/exam.html?id='+exam['id'])
    expect(desktop.locator('.exam-question')).to_have_count(2)
    assert state['backup']['teachingProgress']['fixture_marker'] == 'preserved'
    if args.evidence:
        desktop.goto(base+'/teacher/exam.html?id='+loop_exam['id'])
        expect(desktop.locator('.exam-question')).to_have_count(4)
        expect(desktop.locator('aside').filter(has_text='有尚未確認的詞庫修改')).to_be_visible()
        desktop.screenshot(path=str(args.evidence/'02-desktop-exam.png'),full_page=True)
        for selector,pdf_name in [('#questions','student.pdf'),('#answers','parent.pdf')]:
            desktop.locator(selector).click()
            expect(desktop.locator(selector)).to_have_attribute('aria-current','page')
            expect(desktop.locator('#examPages .exam-question')).to_have_count(2)
            pdf_path=args.evidence / pdf_name
            desktop.pdf(path=str(pdf_path),format='A4',prefer_css_page_size=True)
            cards=PdfReader(pdf_path).pages
            assert len(cards)==1 and abs(float(cards[0].mediabox.width)-595.28)<3 and abs(float(cards[0].mediabox.height)-841.89)<3
            assert '待同步' not in cards[0].extract_text()
            with PdfDocument(pdf_path) as pdf:
                image=pdf[0].render(scale=1,grayscale=True).to_pil().convert('L')
                dark_pixels=sum(image.histogram()[:160])
                assert dark_pixels > 1500, (pdf_name,dark_pixels)
                image.save(args.evidence/f'{pdf_path.stem}-print.png')
        desktop.locator('#recordReview').click()
        expect(desktop.locator('#reviewQuestions input')).to_have_count(2)
        wrong_index=next(i for i,q in enumerate(loop_exam['questions']) if q['word']=='森林')
        desktop.locator('#reviewQuestions input').nth(wrong_index).check()
        desktop.locator('#saveReviewGrade').click()
        expect(desktop.locator('#reviewSyncStatus')).to_have_text('錯題與批改紀錄已同步。')
        attempts=state['attempts']
        assert len({row['id'] for row in attempts})==1 and all(row['childId']==CHILD_A for row in attempts), attempts
        desktop.screenshot(path=str(args.evidence/'03-child-feedback.png'),full_page=True)
        mobile.goto(base+'/teacher/review.html?exam='+loop_exam['id'])
        expect(mobile.locator('#pendingReview')).to_contain_text('森林')
        mobile.locator('#retakeSubmit').click()
        expect(mobile.locator('#examControls')).to_be_visible()
        retake=next(x for x in state['backup']['vocabulary']['exams'] if x['id']==urlsplit(mobile.url).query.split('=')[-1])
        assert [q['word'] for q in retake['questions']]==['森林']
        mobile.screenshot(path=str(args.evidence/'04-repeat-exam.png'),full_page=True)
        outcome={'status':'passed','ocr':'real local engine, synthetic drawing','provider':'intercepted test RPC',
                 'contexts':2,'lesson_count':2,'wrong_words_in_repeat':1,'child_isolated':False}
    state['attempts'] = [{'id':'a', 'childId':CHILD_A}, {'id':'b', 'childId':CHILD_B}]
    assert [a['id'] for a in desktop.evaluate('window.teacherFamily.readReviewAttempts()')] == ['a']
    desktop.evaluate("child => { const s=JSON.parse(sessionStorage.getItem('edu-family-scope-v1')); s.child=child; sessionStorage.setItem('edu-family-scope-v1',JSON.stringify(s)); }", CHILD_B)
    expect(desktop.locator('html')).to_have_attribute('data-guest-locked','true',timeout=3000)
    desktop.goto(base+'/teacher/vocabulary.html')
    expect(desktop.locator('#bookSelect')).to_contain_text('合成家庭班', timeout=15000)
    assert [a['id'] for a in desktop.evaluate('window.teacherFamily.readReviewAttempts()')] == ['b']
    if args.evidence:
        # Supply child A's real attempt to the fixture, then confirm child B does not see it.
        state['attempts'] = attempts
        desktop.goto(base+'/teacher/review.html?exam='+loop_exam['id'])
        expect(desktop.locator('#reviewSyncStatus')).to_have_text('錯題與批改紀錄已同步。')
        expect(desktop.locator('#pendingReview')).to_contain_text('目前沒有')
        expect(desktop.locator('#retakeSubmit')).to_be_disabled()
        outcome['child_isolated']=True
        (args.evidence/'family-loop.json').write_text(json.dumps(outcome,ensure_ascii=False,indent=2),encoding='utf-8')
    desktop.evaluate('''({owner,family,childA,childB}) => {
      const s=JSON.parse(sessionStorage.getItem('edu-family-scope-v1'));
      const key=child=>`wordtree.teacher.private.v1:${owner}:${s.session}:${family}:${child}:`;
      localStorage.setItem(key(childA)+'__pending_review__:attempt-a','1');
      localStorage.setItem(key(childB)+'__pending_review__:attempt-b','1');
      localStorage.setItem(key(childA)+'cached','synthetic');
      localStorage.setItem('wordtree.teacher.guest.v1:fixture','guest');
    }''', {'owner':OWNER_A,'family':FAMILY_A,'childA':CHILD_A,'childB':CHILD_B})
    preview = desktop.evaluate('window.EduFamilySync.previewSignOut()')
    assert len(preview['pending']) == 3
    blocked = desktop.evaluate('''async () => { try { await window.EduFamilySync.signOut(); return false; } catch { return true; } }''')
    assert blocked
    if args.evidence:
        desktop.goto(base+'/workbench/')
        expect(desktop.locator("#family-status .family-settings summary")).to_be_visible()
        desktop.locator("#family-status .family-settings summary").click()
        desktop.get_by_role("button", name="登出", exact=True).click()
        rows=desktop.locator(".family-pending")
        expect(rows).to_have_count(len(preview['pending']))
        assert all(row['teacher'] for row in preview['pending'])
        assert rows.get_by_role("button", name="下載此孩子備份").count()==0
    with desktop.expect_navigation(wait_until='domcontentloaded'):
        desktop.evaluate('window.EduFamilySync.signOut({discardPending:true})')
    assert desktop.evaluate("localStorage.getItem('wordtree.teacher.guest.v1:fixture')") == 'guest'
    assert desktop.evaluate("Object.keys(localStorage).filter(k => k.startsWith('wordtree.teacher.private.v1:')).length") == 0
    assert not outside, outside
    for context in profiles:
        context.close()
    browser.close()
server.shutdown()
print('real family bridge with synthetic RPC: two profiles and preserved raw sections PASS')
