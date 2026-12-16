"""Browser checks for tool reassurance, the empty workbench and home layout."""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from r11ux_curriculum_private_helper import loopback

with loopback(Path(sys.argv[1])) as base, sync_playwright() as pw:
    channel = sys.argv[2] if len(sys.argv) > 2 else "chrome"
    browser = pw.chromium.launch(channel=channel if channel != "chromium" else None, headless=True)
    page = browser.new_page(locale="zh-TW")
    for route in ("chinese-worksheet", "chinese-exam", "english-dictation", "english-spelling", "english-flashcards"):
        page.goto(f"{base}/tools/{route}/", wait_until="networkidle")
        intro = page.locator(".intro" if route == "chinese-exam" else ".tool-heading")
        expect(intro).to_contain_text("免費、免登入即可製作列印。")
    page.goto(base + "/workbench/", wait_until="networkidle")
    empty = page.locator(".dashboard-empty")
    expect(empty).to_be_visible()
    expect(empty).to_contain_text("還沒有練習進度也沒關係")
    for path in ("/tools/chinese-worksheet/", "/tools/chinese-exam/", "/reading/library/"):
        expect(empty.locator(f'a[href="{path}"]')).to_be_visible()
    # Syncing child switch or non-empty child counts must hide the empty prompt.
    page.evaluate("""() => {
      window.EduFamilySync = { getState: () => ({ configured: true, authenticated: true, enabled: true, activeChild: 'c2', phase: 'syncing', pending: false, counts: { chinese: 0, english: 0, reading: 0, review: 0 } }) };
      window.dispatchEvent(new Event('edu-family-sync-changed'));
    }""")
    expect(empty).to_be_hidden()
    page.evaluate("""() => {
      window.EduFamilySync = { getState: () => ({ configured: true, authenticated: true, enabled: true, activeChild: 'c2', phase: 'idle', pending: false, counts: { chinese: 2, english: 0, reading: 0, review: 0 } }) };
      window.dispatchEvent(new Event('edu-family-sync-changed'));
    }""")
    expect(empty).to_be_hidden()
    for width in (375, 1280):
        page.set_viewport_size({"width": width, "height": 900})
        page.add_init_script("""() => {
          window.__cls = 0;
          new PerformanceObserver(list => {
            for (const e of list.getEntries()) if (!e.hadRecentInput) window.__cls += e.value;
          }).observe({ type: 'layout-shift', buffered: true });
        }""")
        page.goto(base + "/", wait_until="networkidle")
        images = page.locator("img")
        for img in images.all():
            assert img.get_attribute("width") and img.get_attribute("height"), img.evaluate("e => e.outerHTML")
        metrics = page.evaluate("""() => {
          const lum = ([r, g, b]) => [r, g, b].map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
          const parse = c => (c.match(/\\d+/g) || [0,0,0]).slice(0,3).map(Number);
          const bgOf = el => { let cur = el; while (cur) { const bg = getComputedStyle(cur).backgroundColor; if (bg && bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent') return bg; cur = cur.parentElement; } return 'rgb(251, 250, 244)'; };
          const ratios = [...document.querySelectorAll('main p, main small, .home-sub, .home-lead')].filter(el => el.offsetParent && el.textContent.trim()).map(el => {
            const l1 = lum(parse(getComputedStyle(el).color)), l2 = lum(parse(bgOf(el)));
            return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
          });
          return { cls: window.__cls || 0, minContrast: Math.min(...ratios), overflow: document.documentElement.scrollWidth > innerWidth };
        }""")
        assert metrics["cls"] < 0.05 and metrics["minContrast"] >= 4.5 and not metrics["overflow"], (width, metrics)
    browser.close()
print("PASS Wave A polish")
