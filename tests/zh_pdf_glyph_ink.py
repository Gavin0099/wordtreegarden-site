"""PDF capture must keep the SVG glyphs (生字, 筆順, 描紅).

The worksheet PDF and the iPhone print path both rasterize each page through
captureWorksheetPage. WebKit's html2canvas pass used to leave every SVG glyph
cell blank. Usage: zh_pdf_glyph_ink.py <site> [chromium|webkit]; CI runs
Chromium, WebKit is the engine that reproduces the iOS failure locally.
"""
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright, expect
from r11ux_curriculum_private_helper import loopback

# Ink attributable to glyph images = capture with glyphs - capture with them hidden,
# compared with the same glyphs drawn straight onto a canvas at the captured size.
MEASURE = """async () => {
    await loadEmbeddedPdfLibraries();
    const sheet = document.querySelector('.sheet-page');
    const images = [...sheet.querySelectorAll('img')];
    const dark = canvas => {
        const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
        let count = 0;
        for (let i = 0; i < data.length; i += 4) if (data[i + 3] && data[i] < 160) count++;
        return count;
    };
    const full = await captureWorksheetPage(sheet, false);
    for (const image of images) image.style.visibility = 'hidden';
    let bare;
    try { bare = await captureWorksheetPage(sheet, false); }
    finally { for (const image of images) image.style.visibility = ''; }
    const scale = full.width / sheet.getBoundingClientRect().width;
    let reference = 0;
    for (const image of images) {
        const box = image.getBoundingClientRect();
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(box.width * scale);
        canvas.height = Math.round(box.height * scale);
        const context = canvas.getContext('2d');
        context.fillStyle = '#fff';
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        reference += dark(canvas);
    }
    return { images: images.length, glyphInk: dark(full) - dark(bare), reference,
             leftovers: document.querySelectorAll('iframe.html2canvas-container').length };
}"""

engine = sys.argv[2] if len(sys.argv) > 2 else 'chromium'
with loopback(Path(sys.argv[1]).resolve()) as base, sync_playwright() as pw:
    browser = pw.webkit.launch() if engine == 'webkit' else pw.chromium.launch(channel=engine)
    page = browser.new_page(viewport={'width': 390, 'height': 844}, device_scale_factor=2)
    page.goto(base + '/tools/chinese-worksheet/')
    page.wait_for_function("() => typeof document.querySelector('.zh-engine')?.contentWindow?.renderSheets === 'function'", timeout=40000)
    page.locator('#zh-input').fill('天地玄黃宇宙')
    page.locator('#zh-generate').click()
    expect(page.locator('#zh-download')).to_be_enabled(timeout=60000)
    frame = next(f for f in page.frames if 'embedded.html' in f.url)
    for attempt in range(3):
        result = frame.evaluate(MEASURE)
        print(engine, attempt + 1, result)
        assert result['images'] >= 6 * 3, result
        # Glyphs overlap grid lines, so the captured ink is slightly below the reference.
        assert result['glyphInk'] >= 0.8 * result['reference'], result
        assert result['leftovers'] == 0, result
    browser.close()
print(f'PASS worksheet PDF capture keeps SVG glyph ink ({engine})')
