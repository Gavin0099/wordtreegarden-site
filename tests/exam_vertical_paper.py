"""The word exam prints as a vertical test paper: columns from right to left, characters stacked,
zhuyin upright on the right, and nothing cut off on A4 or on a narrow screen."""
import functools
import http.server
import io
import sys
import threading

from playwright.sync_api import sync_playwright
from pypdf import PdfReader

ROOT, CHANNEL = sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else 'chromium'
SHORT = ['灰心 ㄏㄨㄟ ㄒㄧㄣ', '冰涼 ㄅㄧㄥ ㄌㄧㄤˊ', '他們 ㄊㄚ ˙ㄇㄣ', '暖和 ㄋㄨㄢˇ ㄏㄨㄛˊ', '圓鼓鼓 ㄩㄢˊ ㄍㄨˇ ㄍㄨˇ', '熱絡 ㄖㄜˋ ㄌㄨㄛˋ']
Z = dict(zip('甲乙丙丁戊己庚辛壬癸', 'ㄐㄧㄚˇ ㄧˇ ㄅㄧㄥˇ ㄉㄧㄥ ㄨˋ ㄐㄧˇ ㄍㄥ ㄒㄧㄣ ㄖㄣˊ ㄍㄨㄟˇ'.split()))
CASES = {
    'one': SHORT[:1], 'six': SHORT, 'idiom': ['一心一意 ㄧˋ ㄒㄧㄣ ㄧˊ ㄧˋ'] + SHORT,
    'ten characters': ['甲乙丙丁戊己庚辛壬癸 ' + ' '.join(Z.values())] + SHORT,
    'sixty': [f'{a}{b} {Z[a]} {Z[b]}' for a in Z for b in Z][:60],
}
MEASURE = """() => {
  const box = e => e.getBoundingClientRect(), mm = 96 / 25.4, bad = [];
  let cells = Infinity;
  for (const list of document.querySelectorAll('.questions')) {
    const area = box(list), rows = [...list.querySelectorAll('.question')];
    rows.forEach((row, i) => {
      const r = box(row), before = i && box(rows[i - 1]), label = row.textContent;
      if (before && !(r.right <= before.left + 1 || r.top >= before.bottom - 1)) bad.push('order ' + label);
      if (r.bottom > area.bottom + 1 || r.left < area.left - 1) bad.push('outside the frame ' + label);
      const chars = [...row.querySelectorAll('.character')], readings = [...row.querySelectorAll('.reading')];
      chars.forEach((c, j) => {
        const a = box(c), b = box(readings[j]);
        cells = Math.min(cells, a.width / mm);
        if (j && a.top < box(chars[j - 1]).bottom - 2) bad.push('not stacked ' + label);
        if (b.left < a.right - 1 || Math.abs(b.top - a.top) > 1) bad.push('zhuyin not beside ' + label);
        for (const part of [c, readings[j], ...readings[j].querySelectorAll('span')]) {
          const p = box(part);
          if (p.bottom > r.bottom + 1 || p.right > r.right + 1 || p.left < r.left - 1) bad.push('cut off ' + label);
        }
        const marks = [...readings[j].querySelectorAll('.reading-stack > span:not(.reading-tone)')].map(box);
        if (marks.some((m, k) => k && m.top < marks[k - 1].bottom - 1)) bad.push('zhuyin not upright ' + label);
        const tone = readings[j].querySelector('.reading-tone');
        if (tone && box(tone).left < marks.at(-1).left + marks.at(-1).width / 2) bad.push('tone not on the right ' + label);
      });
    });
  }
  return {bad, cells};
}"""


class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 128  # the default of 5 refuses some of a page's parallel module requests


server = Server(('127.0.0.1', 0), functools.partial(Handler, directory=ROOT))
threading.Thread(target=server.serve_forever, daemon=True).start()
with sync_playwright() as p:
    browser = p.webkit.launch() if CHANNEL == 'webkit' else p.chromium.launch(channel=None if CHANNEL == 'chromium' else CHANNEL)
    for name, words in CASES.items():
        page = browser.new_context(service_workers='block', viewport={'width': 1280, 'height': 900}).new_page()
        page.goto(f'http://127.0.0.1:{server.server_port}/tools/chinese-exam/?source=custom')
        for kind in ('character', 'zhuyin', 'mixed'):
            page.locator('#words').fill('\n'.join(words))
            page.locator('#type').select_option(kind)
            page.locator('#generate').click()
            for side in ('#child', '#answers'):
                page.locator(side).click()
                assert page.locator('#pages .question').count() == len(words)
                numbers = page.locator('#pages .questions').evaluate_all("x => x.map(e => e.start)")
                assert numbers[0] == 1
                for width in (1280, 390, 360):
                    page.set_viewport_size({'width': width, 'height': 900})
                    seen = page.evaluate(MEASURE)
                    assert not seen['bad'], (name, kind, side, width, seen['bad'][:4])
                    assert page.evaluate('document.documentElement.scrollWidth <= document.documentElement.clientWidth'), (name, width)
                page.set_viewport_size({'width': 703, 'height': 1032})  # the printed width of A4 with its margins
                page.evaluate("document.documentElement.classList.add('print-allowed')")
                page.emulate_media(media='print')
                seen = page.evaluate(MEASURE)
                assert not seen['bad'], (name, kind, side, 'print', seen['bad'][:4])
                assert seen['cells'] >= 13.4, (name, seen['cells'])
                if CHANNEL != 'webkit' and kind == 'mixed':
                    pdf = PdfReader(io.BytesIO(page.pdf(prefer_css_page_size=True)))
                    assert len(pdf.pages) == page.locator('#pages .sheet').count(), (name, len(pdf.pages))
                page.emulate_media(media='screen')
                page.set_viewport_size({'width': 1280, 'height': 900})
        print('PASS', name, f"smallest cell {seen['cells']:.1f} mm")
        page.context.close()
    browser.close()
server.shutdown()
