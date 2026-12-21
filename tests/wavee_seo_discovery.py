"""Wave E public discovery and local browser checks."""
import json, re, sys, threading
from functools import partial
from html.parser import HTMLParser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from xml.etree import ElementTree as ET
from playwright.sync_api import expect, sync_playwright

class Page(HTMLParser):
    def __init__(self):
        super().__init__(); self.meta = {}; self.canonical = []; self.data = []; self.inside = False
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == 'meta' and 'property' in a: self.meta[a['property']] = a.get('content')
        if tag == 'link' and a.get('rel') == 'canonical': self.canonical.append(a.get('href'))
        if tag == 'script' and a.get('type') == 'application/ld+json': self.inside = True
    def handle_data(self, data):
        if self.inside: self.data.append(json.loads(data))
    def handle_endtag(self, tag):
        if tag == 'script': self.inside = False

def main():
    root=Path(sys.argv[1]).resolve(); channel=sys.argv[2]
    tools = ('chinese-worksheet', 'chinese-exam', 'english-dictation', 'english-spelling', 'english-flashcards')
    for name in ('404.html', 'account/index.html', 'workbench/index.html', 'tools/chinese-curriculum/index.html', 'zh-worksheet/index.html', 'zh-worksheet/embedded.html'):
        assert re.search(r'<meta\s+name="robots"\s+content="[^"]*noindex', (root/name).read_text(encoding='utf8'), re.I), name
    raw={n:(root/n).read_text(encoding='utf8') for n in ('resources.json','llms.txt','sitemap.xml','robots.txt')}
    items=json.loads(raw['resources.json']); urls={x['url'] for x in items}
    sitemap={x.text for x in ET.fromstring(raw['sitemap.xml']).iter('{http://www.sitemaps.org/schemas/sitemap/0.9}loc')}
    links=set(re.findall(r'\]\((https://wordtreegarden\.com/[^)]*)\)',raw['llms.txt']))
    assert len(urls)==len(items) and urls==sitemap==links
    fields={'id','title','url','path','category','summary','audience','free','loginRequired'}
    for item in items:
        assert set(item)==fields and item['url']=='https://wordtreegarden.com'+item['path']
        p=Page(); p.feed((root/item['path'].strip('/')/'index.html').read_text(encoding='utf8'))
        assert p.canonical==[item['url']], item['path']
        assert all(p.meta.get('og:'+k) for k in ('title','description','url','image','type'))
        assert p.meta['og:url']==item['url'] and p.data and p.data[0]['url']==item['url']
        html = (root/item['path'].strip('/')/'index.html').read_text(encoding='utf8')
        assert not re.search(r'href=["\'][^"\']*[?&]new=1(?:[&#"\'])', html), item['path']
        if item['path'] in {f'/tools/{name}/' for name in tools}:
            faq = [x for x in p.data if x.get('@type') == 'FAQPage']
            assert len(faq) == 1 and len(faq[0]['mainEntity']) >= 4
            assert all(q['@type'] == 'Question' and q['name'] and q['acceptedAnswer']['@type'] == 'Answer' and q['acceptedAnswer']['text'] for q in faq[0]['mainEntity'])
    for text in (raw['resources.json'],raw['llms.txt'],raw['sitemap.xml']):
        for forbidden in ('/account/','/workbench/','/teacher/','/english-trial/','english-trial-paused.html','passages','textbook','curriculum_data'):
            assert forbidden not in text, forbidden
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(root)))
    threading.Thread(target=server.serve_forever,daemon=True).start(); base=f'http://127.0.0.1:{server.server_port}'
    try:
      with sync_playwright() as pw:
        browser=pw.chromium.launch(channel=channel); context=browser.new_context(); page=context.new_page(); errors=[]; external=[]
        page.on('pageerror',lambda e: errors.append(str(e)))
        page.on('request',lambda r: external.append(r.url) if not r.url.startswith(base) and not r.url.startswith(('data:','blob:')) else None)
        context.add_init_script("""Object.defineProperty(navigator, 'share', {configurable: true, value: undefined});
          Object.defineProperty(navigator, 'clipboard', {configurable: true, value: {writeText: async value => {window.copiedLink = value}}});""")
        for name in tools:
          static_title = re.search(r'<title>([^<]+)</title>', (root/'tools'/name/'index.html').read_text(encoding='utf8')).group(1)
          page.goto(base+f'/tools/{name}/'); guide=page.locator('.tool-seo-guide')
          assert page.title() == static_title, (name, page.title(), static_title)
          assert guide.count() == 1 and len(guide.text_content().strip()) >= 150
          page.emulate_media(media='print'); assert guide.evaluate("el => getComputedStyle(el).display") == 'none'; page.emulate_media(media='screen')
        line_share_routes = ('/tools/chinese-worksheet/', '/tools/chinese-exam/')
        share_utm = lambda route: ('utm_source=site_share&utm_medium=share_button&utm_campaign=share&utm_content='
                                   + ('reading' if route == '/reading/' else route.removeprefix('/tools/').strip('/').replace('-', '_')))
        for route in (*line_share_routes, '/tools/english-dictation/', '/reading/'):
          # GROW-E01 D2: shared copies carry fixed site_share UTM after openExternalBrowser.
          suffix = ('?openExternalBrowser=1&' if route in line_share_routes else '?') + share_utm(route)
          expected_url = 'https://wordtreegarden.com' + route + suffix
          for width in (360,375,1440):
            page.set_viewport_size({'width':width,'height':900}); page.goto(base+route+'?share-test=local-only#main')
            button=page.locator('.public-share button'); button.click()
            assert page.evaluate('window.copiedLink') == expected_url
            assert '已複製' in page.locator('.public-share [role=status]').inner_text()
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            page.emulate_media(media='print'); assert not button.is_visible(); page.emulate_media(media='screen')
        page.set_viewport_size({'width':390,'height':844})
        for route in line_share_routes:
          expected_url = 'https://wordtreegarden.com' + route + '?openExternalBrowser=1&' + share_utm(route)
          page.goto(base + route + '?share-test=local-only#main')
          page.evaluate("""Object.defineProperty(navigator, 'share', {value: async data => { window.shared = data; }});""")
          button = page.locator('.public-share button')
          button.click()
          assert page.evaluate('window.shared') == {'title': page.title(), 'url': expected_url}
          assert page.evaluate('window.copiedLink') is None

          page.evaluate("""Object.defineProperty(navigator, 'share', {value: undefined});
            Object.defineProperty(navigator, 'clipboard', {value: {writeText: async () => { throw new Error('Clipboard unavailable'); }}});""")
          button.click()
          manual = page.get_by_role('textbox', name='LINE 分享連結')
          expect(manual).to_be_visible()
          expect(manual).to_have_value(expected_url)
          expect(manual).to_be_focused()
        page.goto(base+'/tools/chinese-worksheet/'); page.locator('#zh-input').fill('山、木'); page.locator('[data-save]').first.click()
        expect(page.locator('.week-status')).to_contain_text('已保留教材')
        page.goto(base+'/workbench/'); assert '免登入' in page.locator('body').inner_text()
        page.get_by_role('link',name=re.compile('接續國語')).click(); expect(page.locator('#zh-input')).to_have_value(re.compile(r'山.*木'))
        assert page.evaluate("Promise.race([navigator.serviceWorker.ready, new Promise((_, reject) => setTimeout(() => reject(new Error('SW timeout')), 10000))]).then(r => new URL(r.active.scriptURL).pathname === '/sw.js')")
        assert not errors and not external, (errors,external)
        browser.close()
    finally: server.shutdown(); server.server_close()
    print('PASS discovery, privacy, metadata, browser sharing and guest resume')
if __name__=='__main__': main()
