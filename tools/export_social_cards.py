#!/usr/bin/env python3
"""Render the LIVE-04 Chinese review cards as offline, reproducible assets."""
from __future__ import annotations

import argparse
import base64
import hashlib
import json
import os
import struct
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
NAMES = ("01-pick-a-small-group", "02-stroke-order", "03-review-tomorrow")
LOGO = ROOT / "edu-hub/site/assets/brand-mark.svg"
HERO = ROOT / "edu-hub/site/assets/garden-hero.webp"


def uri(path: Path, mime: str) -> str:
    return f"data:{mime};base64," + base64.b64encode(path.read_bytes()).decode("ascii")


STYLE = """
*{box-sizing:border-box} html,body{margin:0;padding:0} body{background:#f8f5eb;color:#173c34;font-family:'Noto Sans TC','Microsoft JhengHei',sans-serif}
.card{position:relative;width:1080px;height:1350px;overflow:hidden;background:#f8f5eb}
.header{position:absolute;top:42px;left:62px;right:64px;height:92px;display:flex;align-items:flex-start;border-bottom:2px solid #dce3d4}
.logo{width:74px;height:74px}.brand{font-size:38px;font-weight:700;margin:10px 0 0 15px}.subject{margin:16px 0 0 auto;font-size:29px;color:#52675a}
h1{position:absolute;left:64px;top:171px;margin:0;font:700 76px/1.35 'Noto Serif TC','PMingLiU',serif;letter-spacing:1px}
.sub{position:absolute;left:66px;top:278px;margin:0;font-size:32px;color:#52675a}
.footer{position:absolute;top:1259px;height:91px;width:100%;background:#245348;color:white;display:flex;align-items:center;justify-content:space-between;padding:0 64px;font-size:32px;font-weight:700}.url{font-size:26px;font-weight:400}
.hero{position:absolute;left:64px;top:350px;width:952px;height:570px;object-fit:contain;background:#f8f3e7;border-radius:18px}
.a-grid{position:absolute;left:64px;top:960px;width:952px;display:flex;gap:20px}
.a-box{background:#fffdf7;border:2px solid #dce3d4;border-radius:18px;width:466px;height:238px;padding:28px 32px}
.eyebrow{font-size:27px;color:#607f4d;font-weight:700;letter-spacing:2px}.a-box strong{display:block;font-size:40px;margin:7px 0}.a-box p{margin:0;font-size:29px;line-height:1.5;color:#52675a}
.method{position:absolute;left:64px;width:952px;height:378px;background:#fffdf7;border:2px solid #dce3d4;border-left:10px solid #607f4d;border-radius:18px;display:flex;align-items:center;padding:30px 38px;gap:32px}
.method.one{top:354px}.method.two{top:758px}.label{width:280px;flex:none}.label strong{display:block;font-size:40px;margin:10px 0}.label p{font-size:28px;line-height:1.6;color:#52675a;margin:0}.example{flex:1;border-left:2px solid #dce3d4;padding-left:38px}.example .word{font-size:65px;font-weight:700;letter-spacing:8px}.example .sound{font-size:50px;font-weight:700;margin-top:18px}.example p{font-size:29px;line-height:1.5;color:#52675a;margin:14px 0 0}
.paper{position:absolute;left:100px;top:358px;width:880px;height:850px;background:#fffdf7;border:2px solid #dce3d4;border-radius:18px;padding:45px 65px}.paper-tag{font-size:26px;color:#607f4d;font-weight:700;letter-spacing:2px}.paper h2{font:700 49px/1.4 'Noto Serif TC','PMingLiU',serif;margin:22px 0 30px}
.question{border-top:2px solid #dce3d4;padding:31px 0 34px;font-size:31px}.question-title{font-weight:700;color:#52675a}.cells{display:flex;gap:70px;margin:25px 0 0 85px}.cell{text-align:center;font-size:58px;font-weight:700}.blank{border-bottom:3px solid #52675a;width:115px;height:35px;margin-bottom:8px}
"""


def html_cards() -> dict[str, str]:
    logo = uri(LOGO, "image/svg+xml")
    hero = uri(HERO, "image/webp")
    bodies = (
        f'''<h1>先挑一小組</h1><p class="sub">期末複習，先找出真正卡住的字</p><img class="hero" src="{hero}" alt="書本花園中的孩子"><div class="a-grid"><div class="a-box"><span class="eyebrow">先念一次</span><strong>讀音</strong><p>念不準的字<br>做個記號</p></div><div class="a-box"><span class="eyebrow">再寫一次</span><strong>字形</strong><p>寫不出的字<br>留下來練習</p></div></div>''',
        '''<h1>筆順只看卡住的字</h1><p class="sub">同一組字，把讀音和字形分開練</p><section class="method one"><div class="label"><span class="eyebrow">教學示意 01</span><strong>先練讀音</strong><p>先念出「火」<br>的注音，再對照。</p></div><div class="example"><div class="word">火山</div><div class="sound">火：ㄏㄨㄛˇ</div><p>看詞語，說出讀音</p></div></section><section class="method two"><div class="label"><span class="eyebrow">教學示意 02</span><strong>再練字形</strong><p>聽到「林」，<br>先寫再看筆順。</p></div><div class="example"><div class="word">山林</div><div class="sound">林：ㄌㄧㄣˊ</div><p>只訂正還不熟的字</p></div></section>''',
        '''<h1>隔天再自測</h1><p class="sub">把昨天卡住的字，再測一次</p><section class="paper"><div class="paper-tag">學生卷節選（重新排版）</div><h2>國語詞語測驗</h2><div class="question"><div class="question-title">1. 寫注音</div><div class="cells"><div class="cell"><div class="blank"></div>火</div><div class="cell"><div class="blank"></div>山</div></div></div><div class="question"><div class="question-title">2. 寫注音</div><div class="cells"><div class="cell"><div class="blank"></div>山</div><div class="cell"><div class="blank"></div>林</div></div></div><p style="font-size:28px;color:#52675a;margin:28px 0 0">先完成孩子卷，再拿家長答案核對。</p></section>''',
    )
    footers = ("國字練習紙・免費免登入", "國字練習紙・免費免登入", "國語考卷・免費免登入")
    result = {}
    for name, body, footer in zip(NAMES, bodies, footers):
        result[name] = f'''<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>{STYLE}</style></head><body><main class="card"><header class="header"><img class="logo" src="{logo}" alt=""><span class="brand">字樹花園</span><span class="subject">國小國語</span></header>{body}<footer class="footer"><span>{footer}</span><span class="url">wordtreegarden.com</span></footer></main></body></html>'''
    return result


def sha(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def png_size(data: bytes) -> tuple[int, int]:
    if data[:8] != b"\x89PNG\r\n\x1a\n" or data[12:16] != b"IHDR":
        raise ValueError("not a PNG")
    return struct.unpack(">II", data[16:24])


class CardValidator(HTMLParser):
    """Reject interactive markup and engagement bait in otherwise static cards."""

    def handle_starttag(self, tag, attrs):
        attributes = dict(attrs)
        if tag in {'a', 'button', 'input', 'select', 'textarea'}:
            raise ValueError('Interactive element in static card')
        if attributes.get('role', '').lower() in {'button', 'link'} or any(
            name.lower().startswith('on') for name in attributes
        ):
            raise ValueError('Interactive role or event handler in static card')

    def handle_data(self, data):
        if any(phrase in data for phrase in ('按讚', '留言', '分享給')):
            raise ValueError('Engagement bait in static card')


def validate_cards(cards: dict[str, str]) -> None:
    if tuple(cards) != NAMES:
        raise ValueError('Expected exactly three cards in canonical order')
    for html in cards.values():
        for required in (
            'width:1080px;height:1350px', 'left:64px', 'right:64px',
            '.logo{width:74px;height:74px}', '#f8f5eb', '#173c34', '#245348',
            'top:1259px', '國小國語', 'wordtreegarden.com', '免費免登入',
            uri(LOGO, 'image/svg+xml'),
        ):
            if required not in html:
                raise ValueError('Missing required card content: ' + required[:40])
        if any(item in html.lower() for item in ('<button', '<a ', 'https://', 'http://')):
            raise ValueError('Card must be offline and contain no simulated controls')
        CardValidator().feed(html)


def launch_browser(playwright):
    from playwright.sync_api import Error

    errors = []
    for channel in (None, "chrome", "msedge"):
        try:
            return playwright.chromium.launch(**({"channel": channel} if channel else {})), channel or "bundled"
        except Error as exc:
            errors.append(f"{channel or 'bundled'}: {exc}")
    raise RuntimeError("No usable Chromium browser: " + " | ".join(errors))


def export(out: Path) -> dict:
    out = out.resolve()
    out.parent.mkdir(parents=True, exist_ok=True)
    lock = out.parent / ('.' + out.name + '.export.lock')
    fd = os.open(lock, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
    try:
        return _export_locked(out)
    finally:
        os.close(fd)
        lock.unlink()


def _export_locked(out: Path) -> dict:
    cards = html_cards()
    validate_cards(cards)
    targets = [out / (n + ext) for n in NAMES for ext in (".html", ".png")] + [out / "manifest.json"]
    if any(p.exists() for p in targets):
        raise FileExistsError("Output exists; use an empty output directory")
    from playwright.sync_api import sync_playwright

    manifest = {"manual_visual_qa": "NOT REVIEWED", "cards": []}
    rendered = []
    with sync_playwright() as pw:
        browser, channel = launch_browser(pw)
        manifest["browser"] = {"channel": channel, "version": browser.version}
        page = browser.new_page(viewport={"width": 1080, "height": 1350}, device_scale_factor=1)
        try:
            for name, html in cards.items():
                page.set_content(html, wait_until="load")
                page.evaluate("document.fonts.ready")
                png = page.locator('.card').screenshot(type="png", animations="disabled")
                width, height = png_size(png)
                if (width, height) != (1080, 1350):
                    raise ValueError(f"Unexpected PNG dimensions: {width}x{height}")
                page.set_viewport_size({"width": 390, "height": 488})
                page.add_style_tag(content='.card{transform:scale(0.3611111111);transform-origin:top left}')
                measurements = page.evaluate('''() => {
                  const c=document.querySelector('.card'), cr=c.getBoundingClientRect();
                  const nodes=[...c.querySelectorAll('*')];
                  // Allow three unscaled pixels for font ink rounding; larger overflow is reported.
                  const over=nodes.filter(e=>e.scrollWidth>e.clientWidth+3 || e.scrollHeight>e.clientHeight+3).map(e=>e.className || e.tagName);
                  const outside=nodes.filter(e=>{const r=e.getBoundingClientRect();return r.left<cr.left-1||r.right>cr.right+1||r.top<cr.top-1||r.bottom>cr.bottom+1}).map(e=>e.className||e.tagName);
                  const h=document.querySelector('h1'), hr=h.getBoundingClientRect();
                  return {width:cr.width, height:cr.height, heading_height:hr.height, heading_font_size_equivalent:parseFloat(getComputedStyle(h).fontSize)*cr.width/1080, overflow:over, outside:outside, heading_font_stack:getComputedStyle(h).fontFamily, status:over.length||outside.length?'FAIL':'PASS'};
                }''')
                cdp = page.context.new_cdp_session(page)
                cdp.send('DOM.enable')
                cdp.send('CSS.enable')
                document = cdp.send('DOM.getDocument')
                heading = cdp.send('DOM.querySelector', {'nodeId': document['root']['nodeId'], 'selector': 'h1'})
                measurements['heading_platform_fonts'] = cdp.send('CSS.getPlatformFontsForNode', {'nodeId': heading['nodeId']})['fonts']
                cdp.detach()
                manifest['cards'].append({'filename': name+'.png', 'width': width, 'height': height, 'bytes': len(png), 'sha256': sha(png), 'html_filename': name+'.html', 'html_sha256': sha(html.encode('utf-8')), 'layout_390_equivalent': measurements})
                rendered.append((name, html, png))
                page.set_viewport_size({"width": 1080, "height": 1350})
        finally:
            browser.close()
    out.mkdir(parents=True, exist_ok=True)
    outputs = [(out / (name + ext), data) for name, html, png in rendered
               for ext, data in (('.html', html.encode('utf-8')), ('.png', png))]
    outputs.append((out / 'manifest.json', (json.dumps(manifest, ensure_ascii=False, indent=2)+'\n').encode('utf-8')))
    created = []
    try:
        for path, data in outputs:
            with path.open('xb') as stream:
                created.append(path)
                stream.write(data)
    except BaseException:
        for path in reversed(created):
            path.unlink(missing_ok=True)
        raise
    return manifest


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', type=Path)
    parser.add_argument('--dry-run', action='store_true', help='Print deterministic HTML hashes without writing or launching a browser')
    args = parser.parse_args()
    if args.dry_run:
        cards = html_cards()
        validate_cards(cards)
        print(json.dumps({n+'.html': sha(h.encode('utf-8')) for n, h in cards.items()}, ensure_ascii=False, indent=2))
    else:
        if args.out is None:
            parser.error('--out is required unless --dry-run is used')
        print(json.dumps(export(args.out), ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main()
