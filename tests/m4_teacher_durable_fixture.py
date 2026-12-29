"""Real family bridge with synthetic browser SDK and locally intercepted RPCs."""
import argparse, functools, http.server, json, threading
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect
from r11ux_family_browser import SDK_FIXTURE, SDK, PROJECT, OWNER_A, FAMILY_A, CHILD_A, CHILD_B

parser = argparse.ArgumentParser()
parser.add_argument('site', type=Path)
args = parser.parse_args()
class Quiet(http.server.SimpleHTTPRequestHandler):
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
    browser = p.chromium.launch(channel='chrome')
    profiles = [browser.new_context(viewport={'width':390,'height':844}), browser.new_context()]
    def intercept(route):
        request = route.request
        if request.url.endswith('/account/cloudConfig.js'):
            return route.fulfill(content_type='text/javascript', body=f'export const deploymentCloud = {{url:"{PROJECT}",key:"sb_publishable_synthetic",allowGoogleLink:false}};')
        if request.url.endswith('/photo-capability.js'):
            return route.fulfill(content_type='text/javascript', body='export const photoAvailable = true;')
        if request.url.endswith('/photo/index.html'):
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
            elif name == 'read_family_backup':
                if state.get('unavailable'): status, reply = 503, {'code':'unavailable'}
                else: reply = {'revision':state['revision'],'backup':state['backup']}
            elif name == 'save_family_backup':
                if state.pop('fail_before_save', False): return route.abort()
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
        route.continue_()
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
    mobile, other = [context.new_page() for context in profiles]
    mobile.goto(base+'/teacher/vocabulary.html')
    expect(mobile.locator('#bookForm')).to_be_visible(timeout=15000)
    state['fail_before_save'] = True
    mobile.locator('#bookForm [name=name]').fill('離線待送班')
    mobile.locator('#bookForm [name=publisher]').fill('合成出版社')
    mobile.locator('#bookForm button[type=submit]').click()
    expect(mobile.locator('#bookNotice')).to_contain_text('儲存未確認')
    assert state['revision'] == 0
    assert len(mobile.evaluate('window.EduFamilySync.previewSignOut()')['pending']) == 1
    profiles[0].add_init_script("if (localStorage.getItem('fixture-offline') === '1') Object.defineProperty(navigator,'onLine',{configurable:true,value:false});")
    mobile.evaluate("localStorage.setItem('fixture-offline','1')")
    mobile.reload()
    # The page must not display the draft until a provider revalidation succeeds.
    # This synthetic override only changes the browser signal, not actual networking.
    expect(mobile.locator('#guestGuard')).to_be_visible(timeout=15000)
    assert mobile.locator('html').get_attribute('data-guest-locked') == 'true'
    mobile.evaluate("localStorage.removeItem('fixture-offline')")
    mobile.reload()
    expect(mobile.locator('summary').filter(has_text='查看待同步詞庫')).to_be_visible(timeout=15000)
    mobile.locator('summary').filter(has_text='查看待同步詞庫').click()
    expect(mobile.locator('pre')).to_contain_text('離線待送班')
    mobile.get_by_role('button',name='查看這次儲存結果').click()
    expect(mobile.get_by_role('button',name='確認並重送待同步詞庫')).to_be_visible()
    assert state['revision'] == 0
    mobile.get_by_role('button',name='確認並重送待同步詞庫').click()
    expect(mobile.locator('aside').filter(has_text='已同步待送詞庫')).to_be_visible()
    assert state['revision'] == 1
    assert len(mobile.evaluate('window.EduFamilySync.previewSignOut()')['pending']) == 0
    mobile.reload()
    expect(mobile.locator('#bookSelect')).to_contain_text('離線待送班',timeout=15000)
    mobile.locator('#bookForm').evaluate("el => { const d=el.closest('details'); if (d) d.open=true; }")
    state['fail_before_save'] = True
    mobile.locator('#bookForm [name=name]').fill('衝突待送班')
    mobile.locator('#bookForm [name=publisher]').fill('合成出版社')
    mobile.locator('#bookForm button[type=submit]').click()
    expect(mobile.locator('#bookNotice')).to_contain_text('儲存未確認')
    # A different writer advances the shared family revision: no stale overwrite.
    state['revision'] += 1
    mobile.reload()
    expect(mobile.locator('summary').filter(has_text='查看待同步詞庫')).to_be_visible(timeout=15000)
    mobile.get_by_role('button',name='查看這次儲存結果').click()
    expect(mobile.locator('aside').filter(has_text='家庭資料已有其他變更')).to_be_visible()
    expect(mobile.get_by_role('button',name='確認並重送待同步詞庫')).to_be_hidden()
    assert state['revision'] == 2
    assert all(book['name'] != '衝突待送班' for book in state['backup']['vocabulary']['books'])
    # A different child must not receive or display the first child's draft.
    other.goto(base+'/teacher/vocabulary.html')
    expect(other.locator('#bookSelect')).to_be_visible(timeout=15000)
    other.evaluate("child => { const s=JSON.parse(sessionStorage.getItem('edu-family-scope-v1')); s.child=child; sessionStorage.setItem('edu-family-scope-v1',JSON.stringify(s)); }", CHILD_B)
    other.goto(base+'/teacher/vocabulary.html')
    expect(other.locator('#bookSelect')).to_be_visible(timeout=15000)
    expect(other.locator('summary').filter(has_text='查看待同步詞庫')).to_be_hidden()
    errors = []
    other.on('pageerror', lambda error: errors.append(str(error)))
    state['unavailable'] = True
    for path in ('vocabulary.html','exam.html?id=synthetic','review.html'):
        other.goto(base+'/teacher/'+path)
        expect(other.locator('#guestGuard')).to_contain_text('登入家庭帳號時，不能使用班級詞庫。',timeout=15000)
        assert other.locator('#guestGuard a').first.get_attribute('href') == '/account/'
        assert other.locator('html').get_attribute('data-guest-locked') == 'true'
    assert not errors, errors
    browser.close()
server.shutdown()
print('durable scoped vocabulary draft and explicit CAS retry fixture: PASS')
