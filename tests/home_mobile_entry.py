"""Check home entry points at mobile and desktop viewport sizes."""
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright
from r11ux_curriculum_private_helper import loopback

with loopback(Path(sys.argv[1]).resolve()) as base, sync_playwright() as pw:
    browser = pw.chromium.launch(channel=sys.argv[2] if len(sys.argv) > 2 else 'chrome')
    for width, height in ((390, 664), (360, 640), (1280, 720)):
        page = browser.new_page(viewport={'width': width, 'height': height})
        page.add_init_script("""window.homeCLS = 0; new PerformanceObserver(list => {
          for (const e of list.getEntries()) if (!e.hadRecentInput) window.homeCLS += e.value;
        }).observe({type:'layout-shift', buffered:true});""")
        page.goto(base + '/', wait_until='networkidle')
        for selector in ('.garden-actions a:nth-child(1)', '.garden-actions a:nth-child(2)', '.garden-actions a:nth-child(3)', '.garden-actions a:nth-child(4)', '.garden-actions a:nth-child(5)', '.garden-actions a:nth-child(6)'):
            box = page.locator(selector).bounding_box()
            assert box and box['y'] >= 0 and box['y'] + box['height'] <= height - (57 if width < 768 else 0), (width, selector, box)
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        assert page.evaluate('window.homeCLS') < 0.02
        for link in page.locator('.garden-actions > a').all():
            link.focus()
            assert link.evaluate("e => e.matches(':focus-visible')")
            assert link.evaluate("e => { const s = getComputedStyle(e); return s.outlineStyle !== 'none' || s.boxShadow !== 'none'; }")
            assert link.evaluate("""e => {
              const rgb = s => s.match(/\\d+/g).slice(0, 3).map(Number).map(v => {
                v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
              });
              const lum = c => .2126*c[0] + .7152*c[1] + .0722*c[2];
              const s = getComputedStyle(e), a = lum(rgb(s.color)), b = lum(rgb(s.backgroundColor));
              return (Math.max(a,b)+.05)/(Math.min(a,b)+.05) >= 4.5;
            }""")
        boxes = [page.locator(f'.garden-actions a:nth-child({n})').bounding_box() for n in (1, 2, 3, 4, 5, 6)]
        assert boxes[0]['y'] == boxes[1]['y'] < boxes[2]['y'] == boxes[3]['y'] < boxes[4]['y'] == boxes[5]['y'], boxes
        assert max(b['width'] for b in boxes) - min(b['width'] for b in boxes) < 2, boxes
        if width < 768:
            assert all(a.bounding_box()['height'] >= 44 for a in page.locator('.garden-actions a, .home-task li a').all())
        for index, route in enumerate(('/tools/chinese-exam/', '/tools/chinese-worksheet/', '/tools/chinese-idioms/', '/tools/math-exam/', '/resources/#english', '/reading/library/'), 1):
            page.goto(base + '/')
            page.locator(f'.garden-actions a:nth-child({index})').click()
            assert page.url.startswith(base + route), page.url
            if index == 5:
                # wait_for_function re-evaluates its string in the page, which the site CSP
                # blocks unless the first check already passes. Poll from here instead.
                for _ in range(100):
                    if page.evaluate("document.querySelector('#english h2')?.getBoundingClientRect().top < innerHeight / 2"):
                        break
                    page.wait_for_timeout(50)
                else:
                    raise AssertionError('English section did not scroll into view')
                assert page.locator('#english h2').evaluate('''e => {
                  const r = e.getBoundingClientRect();
                  const top = document.elementFromPoint(r.left + r.width / 2, r.top + 2);
                  return r.top >= 0 && e.contains(top);
                }'''), 'English heading is covered'
            if index == 6:
                assert page.locator('[data-grade]').count() == 60
        page.close()
    browser.close()
print('PASS home entry and layout')
