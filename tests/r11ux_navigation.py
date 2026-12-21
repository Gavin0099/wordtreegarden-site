"""Local R11UX navigation regression; receipt must be outside the served tree."""
import argparse
import io
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import re
from pathlib import Path
import threading

from playwright.sync_api import expect, sync_playwright
from pypdf import PdfReader
from r11p_curriculum import QuietHandler


def check(base, channel):
    checks = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel=None if channel == 'chromium' else channel)
        context = browser.new_context(viewport={'width': 375, 'height': 667})
        page = context.new_page()
        page.goto(base + '/')
        for name in ('國語練習', '英文練習', '閱讀故事', '字樹花園英文學習'):
            task = page.locator('.home-tasks').get_by_role('region', name=name)
            expect(task.get_by_role('link').first).to_be_visible()
        checks.append('four primary task entries visible at 375x667')
        destinations = ['/tools/chinese-worksheet/', '/tools/chinese-exam/', '/tools/english-dictation/', '/tools/english-spelling/', '/tools/english-flashcards/', '/reading/library/']
        for path in destinations:
            page.goto(base + '/')
            link=page.locator(f'main a[href^="{path}"]:visible')
            if link.count() == 0:
                page.locator('.unified-header a[href="/resources/"]').click()
                link=page.locator(f'main a[href^="{path}"]:visible')
            link.first.click()
            assert path in page.url, (path, page.url)
        checks.append('home to five tools and reading in at most two link activations')
        page.goto(base + '/tools/chinese-worksheet/')
        expect(page.locator('.unified-header a[aria-current="page"]')).to_have_attribute('href','/resources/')
        page.locator('.breadcrumb').get_by_role('link', name='首頁').click()
        assert page.url.rstrip('/') == base.rstrip('/') or '/?design=' in page.url
        checks.append('selected tool and home return')
        page.goto(base + '/tools/chinese-worksheet/?new=1')
        expect(page.locator('.week-status')).to_contain_text('尚未保留')
        page.locator('#zh-input').fill('山水日月')
        page.get_by_role('button', name='保留本週教材', exact=True).click()
        expect(page.locator('.week-status')).to_contain_text('已保留')
        page.reload()
        expect(page.locator('.week-status')).to_contain_text('已保留')
        checks.append('empty and saved browser material states differ after reload')
        page.goto(base + '/zh-worksheet/index.html?local=1')
        expect(page.locator('.unified-header')).to_be_visible()
        page.emulate_media(media='print')
        expect(page.locator('.unified-header')).to_be_hidden()
        expect(page.locator('.unified-footer')).to_be_hidden()
        pdf = PdfReader(io.BytesIO(page.pdf(format='A4', print_background=True)))
        box = pdf.pages[0].mediabox
        assert abs(float(box.width)-595.28)<2 and abs(float(box.height)-841.89)<2
        page.emulate_media(media='screen')
        page.goto(base + '/tools/chinese-worksheet/')
        frame=page.frame_locator('iframe.zh-engine')
        expect(frame.locator('.unified-header')).to_be_hidden()
        checks.append('standalone header visible, embedded and print headers hidden')
        page.goto(base + '/account/')
        expect(page.locator('#account-status')).to_contain_text('目前以訪客身分使用')
        expect(page.locator('#account-intro')).to_contain_text('訪客可直接練習')
        assert page.locator('a[href*="accounts.google.com"], a[href*="/auth/"]').count() == 0
        assert page.get_by_role('link',name=re.compile(r'登入|登錄|sign\s*in|log\s*in',re.I)).count() == 0
        assert page.get_by_role('button',name=re.compile(r'登入|登錄|sign\s*in|log\s*in',re.I)).count() == 0
        checks.append('public guest account has no sign-in link')
        version=browser.version
        context.close(); browser.close()
    return {'status':'passed','browser':channel,'version':version,'viewport':'375x667 desktop browser emulation','checks':checks}


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--directory',type=Path,required=True)
    parser.add_argument('--channel',choices=('chrome','msedge','chromium'),default='chrome')
    parser.add_argument('--receipt',type=Path,required=True)
    args=parser.parse_args(); directory=args.directory.resolve(); receipt=args.receipt.resolve()
    if receipt.is_relative_to(directory): parser.error('receipt must be outside public directory')
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(QuietHandler,directory=directory))
    thread=threading.Thread(target=server.serve_forever,daemon=True); thread.start()
    try:
        result=check(f'http://127.0.0.1:{server.server_port}',args.channel)
    except Exception as exc:
        result={'status':'failed','error':str(exc)}
        raise
    finally:
        server.shutdown(); server.server_close()
        receipt.parent.mkdir(parents=True,exist_ok=True)
        receipt.write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')

if __name__ == '__main__': main()
