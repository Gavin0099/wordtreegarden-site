"""Local reading ownership and legacy ReadingProgress browser regression."""
import sys, threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args): pass

server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(Path(sys.argv[1]).resolve())))
threading.Thread(target=server.serve_forever, daemon=True).start()
base = f'http://127.0.0.1:{server.server_port}'
try:
    with sync_playwright() as p:
        browser = p.chromium.launch(channel=sys.argv[2], headless=True)
        page = browser.new_page()
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('dialog', lambda dialog: dialog.accept())
        page.goto(base + '/reading/low-story/')
        page.evaluate('''() => {
          const l = lesson;
          localStorage.setItem('edu-reading-local-v1:low-story', JSON.stringify({version:1,
            contentId:ReadingProgress.identity(l), stage:'questions', page:0, active:0,
            answers:l.questions.map(q => q.correct), completed:l.questions.map((_,i) => i)}));
        }''')
        page.reload()
        expect(page.locator('[data-resume]')).to_be_visible()
        assert page.evaluate('''() => {
          const key = 'edu-reading-local-v1:low-story';
          const legacy = localStorage.getItem(key);
          localStorage.setItem('sb-demo-auth-token', 'synthetic');
          let rejected = false;
          try { ReadingLocalProgress.write('low-story', 'replacement'); } catch (_) { rejected = true; }
          const blocked = ReadingLocalProgress.scope() === null &&
            ReadingLocalProgress.read('low-story') === null && rejected && localStorage.getItem(key) === legacy;
          localStorage.removeItem('sb-demo-auth-token');
          sessionStorage.setItem('edu-family-scope-v1', 'invalid');
          const selectionBlocked = ReadingLocalProgress.scope() === null && ReadingLocalProgress.read('low-story') === null;
          sessionStorage.removeItem('edu-family-scope-v1');
          return blocked && selectionBlocked && localStorage.getItem(key) === legacy;
        }''')
        page.goto(base + '/reading/library/')
        expect(page.locator('[data-slug="low-story"]')).to_contain_text('已完成')
        page.evaluate('''() => {
          window.identity = {owner:'owner',session:'session',family:'family',child:'A',expires:Date.now()/1000+3600};
          window.EduFamilySync = {getState: () => ({authenticated:true, enabled:true, activeChild:window.identity.child})};
          window.EduFamilyLearning = {active:()=>true, selection:()=>window.identity,
            store:{curriculumPreference:()=>null, readings:()=>({}), saveReading:()=>{}}};
          sessionStorage.setItem('edu-family-scope-v1', JSON.stringify(window.identity));
          window.dispatchEvent(new Event('edu-family-scope-change'));
        }''')
        expect(page.locator('[data-slug="low-story"]')).not_to_contain_text('已完成')
        # Install the synthetic family bridge before each subsequent page load.
        page.add_init_script('''(() => {
          const selected = sessionStorage.getItem('edu-family-scope-v1');
          if (!selected) return;
          window.identity = JSON.parse(selected);
          window.EduFamilySync = {getState: () => ({authenticated:true,enabled:true,activeChild:window.identity.child})};
          window.familyWrites = [];
          const readings = () => JSON.parse(sessionStorage.getItem('fixture-readings:' + window.identity.child) || '{}');
          window.EduFamilyLearning = {active:()=>true,selection:()=>window.identity,
            store:{curriculumPreference:()=>null,readings,saveReading:(slug, value, prior)=>{
              window.familyWrites.push([slug, value, prior]);
              sessionStorage.setItem('fixture-readings:' + window.identity.child,
                JSON.stringify({...readings(), [slug]:JSON.parse(value)}));
            }}};
        })()''')
        page.goto(base + '/reading/low-story/')
        expect(page.locator('[data-resume]')).to_be_hidden()
        questions = page.evaluate('questions')
        while page.locator('#story-next').is_visible(): page.locator('#story-next').click()
        page.locator('#story-questions').click()
        for i, q in enumerate(questions):
            card = page.locator(f'#question-{i+1}')
            card.locator('input').nth(q['correct']).check()
            card.locator('[data-check]').click()
            if i + 1 < len(questions): card.locator('[data-next]').click()
        expect(page.locator('#reading-recommendation')).to_be_visible()
        page.locator('#reading-progress-controls summary').click()
        page.locator('[data-save]').click()
        assert page.evaluate('window.familyWrites.length === 1 && window.familyWrites[0][2] === null')
        page.reload()
        page.locator('[data-resume]').click()
        expect(page.locator('#reading-progress')).to_contain_text('四題都完成了')
        # Switch child and sign out on the article itself, with unsaved answers.
        last = page.locator(f'#question-{len(questions)}')
        last.locator('input').nth((questions[-1]['correct'] + 1) % len(questions[-1]['options'])).check()
        last.locator('[data-check]').click()
        assert page.evaluate('completed.size === questions.length - 1 && selectedAnswers.size === questions.length')
        page.evaluate('''() => { window.identity.child='B'; sessionStorage.setItem('edu-family-scope-v1',JSON.stringify(window.identity)); window.dispatchEvent(new Event('edu-family-scope-change')); }''')
        assert page.evaluate("completed.size === 0 && selectedAnswers.size === 0 && !document.querySelector('input:checked') && !document.querySelector('#reading-recommendation') && app.dataset.stage === 'reading'")
        while page.locator('#story-next').is_visible(): page.locator('#story-next').click()
        page.locator('#story-questions').click()
        page.locator('#question-1 input').nth(questions[0]['correct']).check()
        page.locator('#question-1 [data-check]').click()
        assert page.evaluate('completed.size === 1 && selectedAnswers.size === 1')
        page.evaluate('''() => { sessionStorage.removeItem('edu-family-scope-v1'); window.EduFamilySync.getState=()=>({authenticated:false,enabled:false}); window.EduFamilyLearning.active=()=>false; window.dispatchEvent(new Event('edu-family-scope-change')); }''')
        assert page.evaluate("completed.size === 0 && selectedAnswers.size === 0 && !document.querySelector('input:checked') && app.dataset.stage === 'reading'")
        page.evaluate('''() => { window.identity.child='A'; sessionStorage.setItem('edu-family-scope-v1',JSON.stringify(window.identity)); }''')
        page.goto(base + '/reading/low-story/?print=invalid')
        while page.locator('#story-next').is_visible(): page.locator('#story-next').click()
        page.locator('#story-questions').click()
        page.locator('#question-1 input').nth(questions[0]['correct']).check()
        page.locator('#question-1 [data-check]').click()
        assert page.evaluate('completed.size === 1 && selectedAnswers.size === 1')
        page.evaluate('''() => { window.identity.child='B'; sessionStorage.setItem('edu-family-scope-v1',JSON.stringify(window.identity)); window.dispatchEvent(new Event('edu-family-scope-change')); }''')
        assert page.evaluate("completed.size === 0 && selectedAnswers.size === 0 && !document.querySelector('input:checked') && app.dataset.stage === 'reading'")
        page.evaluate('''() => { window.identity.child='A'; sessionStorage.setItem('edu-family-scope-v1',JSON.stringify(window.identity)); }''')
        page.goto(base + '/reading/library/')
        expect(page.locator('[data-slug="low-story"]')).to_contain_text('已完成')
        page.evaluate('''() => { window.identity.child='B'; sessionStorage.setItem('edu-family-scope-v1',JSON.stringify(window.identity)); window.dispatchEvent(new Event('edu-family-scope-change')); }''')
        expect(page.locator('[data-slug="low-story"]')).not_to_contain_text('已完成')
        page.goto(base + '/reading/low-story/')
        expect(page.locator('[data-resume]')).to_be_hidden()
        page.locator('#reading-progress-controls summary').click()
        page.locator('[data-save]').click()
        assert page.evaluate("ReadingProgress.readSaved('low-story') !== null && ReadingLocalProgress.read('low-story') === null")
        page.evaluate('''() => { window.EduFamilySync.getState=()=>({authenticated:true,enabled:true,activeChild:'A'}); window.dispatchEvent(new Event('edu-family-sync-changed')); }''')
        assert page.evaluate("ReadingLocalProgress.scope() === null && ReadingLocalProgress.read('low-story') === null && ReadingProgress.readSaved('low-story') === null")
        page.evaluate('sessionStorage.removeItem("edu-family-scope-v1")')
        page.goto(base + '/reading/library/')
        # Guest sees only its own historical value, never either child's value.
        expect(page.locator('[data-slug="low-story"]')).to_contain_text('已完成')
        page.goto(base + '/reading/low-story/')
        page.locator('#reading-progress-controls summary').click()
        page.locator('[data-clear]').click()
        assert page.evaluate("localStorage.getItem('edu-reading-local-v1:low-story') === null")
        page.goto(base + '/reading/library/')
        expect(page.locator('[data-slug="low-story"]')).not_to_contain_text('已完成')
        # All twelve legacy lessons still use the existing parser and shared legacy storage.
        for href in page.locator('.lesson-card a').evaluate_all('(es)=>es.slice(0,12).map(e=>e.href)'):
            page.goto(href)
            assert page.evaluate('''() => { const l=lesson || bookshelfLesson;
              if (l.contentVersion) return false;
              const value={version:1,contentId:ReadingProgress.identity(l),stage:'questions',page:0,active:0,
                answers:l.questions.map(q=>q.correct),completed:l.questions.map((_,i)=>i)};
              localStorage.setItem(ReadingProgress.prefix+l.slug,JSON.stringify(value));
              return ReadingProgress.readSaved(l.slug)!==null && ReadingProgress.parse(l.slug,ReadingProgress.readSaved(l.slug)).value.completed.length===l.questions.length;
            }''')
        assert not errors, errors
        browser.close()
    print('FUNNEL-07 reading isolation checks passed')
finally:
    server.shutdown()

