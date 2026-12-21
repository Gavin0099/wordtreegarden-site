"""Produce a lightweight iframe projection without changing the full tool."""


def replace_once(data, old, new):
    if data.count(old) != 1:
        raise ValueError('Worksheet projection no longer matches its pinned source')
    return data.replace(old, new, 1)


def project_html(html):
    for name in (b'html2canvas.min.js', b'jspdf.umd.min.js'):
        html = replace_once(html, b'<script defer src="/vendor/' + name + b'"></script>', b'')
    return replace_once(html, b'src="script.js?mode=public-manual"', b'src="embedded-script.js?mode=public-manual"')


def project_script(script):
    # Give the host a real promise. Keep the full tool and its pinned rendering
    # algorithm untouched. Every seam below must match exactly once.
    def patch(old, new):
        nonlocal script
        script = replace_once(script, old.encode(), new.encode())

    patch("downloadBtn.addEventListener('click', async () => {", """
downloadBtn.addEventListener('click', () => {
    exportWorksheet().catch(() => alert('PDF 產生失敗，請再試一次。'));
});
window.exportWorksheet = exportWorksheet;
async function exportWorksheet(signal = new AbortController().signal, action = 'download') {
    function checkCurrent() {
        if (signal.aborted || !pages[0]?.isConnected) {
            throw new DOMException('Worksheet changed', 'AbortError');
        }
    }""")
    patch("        alert('請先產生練習簿');\n        return;", "        throw new Error('empty');")
    patch("""    const isMobile = isIOS() || /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);

    // v1.1 Mobile Strategy (v1.4 Updated to Native Print for all mobile)
    if (isMobile) {
        console.log('[Main] Mobile detected, triggering window.print()');""",
          """    if (action === 'print') {""")
    patch("""        if (pages[0].isConnected) {
            recordWorksheetOutput(outputLesson);
            window.print();
        }
        return;""", """        checkCurrent();
        return printEmbeddedWorksheet(signal);""")
    patch("    // Check libraries", """    await loadEmbeddedPdfLibraries();
    checkCurrent();""")
    patch('        alert("PDF 函式庫尚未載入，請稍候再試。");\n        return;',
          "        throw new Error('Missing PDF libraries');")
    patch("new jsPDF('p', 'mm', 'a4'); // Portrait, Millimeters, A4",
          "new jsPDF({orientation:'portrait', unit:'mm', format:pages[0].dataset.paper});")
    # WebKit's html2canvas pass leaves SVG glyph images blank, so the glyphs are
    # painted from the decoded originals after the capture instead.
    patch("""        return html2canvas(page, {""", """        // The clone is measured after rendering, then removed here.
        const glyphs = { sheet: null, items: [] };
        return html2canvas(page, {""")
    patch("""            logging: false,""", """            logging: false,
            removeContainer: false,""")
    patch("""                sheet.style.width = 'var(--a4-width)';
                sheet.style.minWidth = 'var(--a4-width)';
            }
        });""",
          """                sheet.style.width = 'var(--worksheet-width)';
                sheet.style.minWidth = 'var(--worksheet-width)';
                collectWorksheetGlyphs(page, sheet, glyphs);
            }
        }).then(canvas => drawWorksheetGlyphs(canvas, glyphs))
            .finally(() => glyphs.sheet?.ownerDocument.defaultView?.frameElement?.remove());""")
    patch("""        if (isMobile) {
            // Mobile Strategy: Handled by window.print() at start
            return;
        }

""", "")
    patch('        if (!pages[0].isConnected) return;\n        const totalPages',
          '        checkCurrent();\n        const totalPages')
    patch('            const canvas = await captureWorksheetPage(page, useSystemFont);',
          '            checkCurrent();\n            const canvas = await captureWorksheetPage(page, useSystemFont);\n            checkCurrent();')
    # Do not infer success from control state, or let an auxiliary cache write
    # turn an already dispatched download into a false failure.
    start = b'        if (!pages[0].isConnected) return;\n        doc.save(filename);'
    end = b'    } finally {\n        downloadBtn.innerText = originalText;'
    before, sep, tail = script.partition(start)
    if not sep or tail.count(end) != 1 or start in tail:
        raise ValueError('Expected pinned PDF save and cleanup')
    script = before + b"""        checkCurrent();
        if (action === 'pdf-blob') {
            return { kind: 'pdf-blob', blob: doc.output('blob'), filename, pageCount: totalPages };
        }
        await doc.save(filename, { returnPromise: true });
        return 'download';
""" + end + tail.split(end, 1)[1]
    patch('\n});\n\nfunction renderSheets(', '\n}\n\nfunction renderSheets(')
    patch("    renderedWorksheetLesson = metadata ? { ...metadata, text: cleanText } : null;", """    const paper = options.paper === 'b5' ? 'b5' : 'a4';
    document.documentElement.dataset.worksheetPaper = paper;
    for (const sheet of container.querySelectorAll('.sheet-page')) {
        sheet.dataset.paper = paper;
        sheet.dataset.grid = options.grid || 'tian';
        sheet.dataset.zhuyin = options.showZhuyin !== false ? 'on' : 'off';
    }
    renderedWorksheetLesson = metadata ? { ...metadata, text: cleanText } : null;""")
    loader = b'''
function collectWorksheetGlyphs(page, sheet, glyphs) {
    // No layout reads here: WebKit can settle a different clone layout if forced early.
    glyphs.sheet = sheet;
    const originals = [...page.querySelectorAll('img')];
    const clones = [...sheet.querySelectorAll('img')];
    if (originals.length !== clones.length) return;
    const view = sheet.ownerDocument.defaultView;
    clones.forEach((clone, index) => {
        const image = originals[index];
        if (!clone.getAttribute('src')?.startsWith('data:image/svg+xml') || !image.complete || !image.naturalWidth) return;
        const style = view.getComputedStyle(clone);
        if (style.visibility !== 'visible' || style.display === 'none') return;
        let opacity = 1;
        for (let node = clone; node && node !== sheet.parentElement; node = node.parentElement) {
            opacity *= Number(view.getComputedStyle(node).opacity);
        }
        glyphs.items.push({ image, clone, style, opacity });
        clone.style.visibility = 'hidden';
    });
}
function drawWorksheetGlyphs(canvas, glyphs) {
    if (!glyphs.items.length) return canvas;
    const base = glyphs.sheet.getBoundingClientRect();
    const scale = canvas.width / base.width;
    const context = canvas.getContext('2d');
    context.save();
    context.setTransform(1, 0, 0, 1, 0, 0);
    for (const { image, clone, style, opacity } of glyphs.items) {
        const box = clone.getBoundingClientRect();
        const px = name => parseFloat(style[name]) || 0;
        let x = box.left - base.left + px('borderLeftWidth') + px('paddingLeft');
        let y = box.top - base.top + px('borderTopWidth') + px('paddingTop');
        let width = box.width - px('borderLeftWidth') - px('paddingLeft') - px('paddingRight') - px('borderRightWidth');
        let height = box.height - px('borderTopWidth') - px('paddingTop') - px('paddingBottom') - px('borderBottomWidth');
        if (width <= 0 || height <= 0) continue;
        if (style.objectFit === 'contain') {
            const fit = Math.min(width / image.naturalWidth, height / image.naturalHeight);
            x += (width - image.naturalWidth * fit) / 2;
            y += (height - image.naturalHeight * fit) / 2;
            width = image.naturalWidth * fit;
            height = image.naturalHeight * fit;
        }
        context.globalAlpha = opacity;
        context.drawImage(image, x * scale, y * scale, width * scale, height * scale);
    }
    context.restore();
    return canvas;
}
function printEmbeddedWorksheet(signal) {
    return new Promise((resolve, reject) => {
        const cleanup = () => {
            window.removeEventListener('afterprint', closed);
            signal.removeEventListener('abort', cancelled);
        };
        const closed = () => { cleanup(); resolve('print-closed'); };
        const cancelled = () => { cleanup(); reject(new DOMException('Cancelled', 'AbortError')); };
        window.addEventListener('afterprint', closed);
        signal.addEventListener('abort', cancelled);
        try { window.print(); } catch (error) { cleanup(); reject(error); }
    });
}
let embeddedPdfLoading;
function loadEmbeddedPdfLibraries() {
    if (window.html2canvas && window.jspdf) return Promise.resolve();
    if (!embeddedPdfLoading) {
        const load = (src, ready) => ready() ? Promise.resolve() : new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = src;
            const fail = () => { clearTimeout(timer); script.remove(); reject(new Error('PDF library load failed')); };
            const timer = setTimeout(fail, 20000);
            script.onload = () => { clearTimeout(timer); ready() ? resolve() : fail(); };
            script.onerror = fail;
            document.head.append(script);
        });
        // Reuse in-flight requests, but allow a fresh request after a stalled script.
        embeddedPdfLoading = Promise.all([
            load('/vendor/html2canvas.min.js', () => !!window.html2canvas),
            load('/vendor/jspdf.umd.min.js', () => !!window.jspdf)
        ]).catch(error => { embeddedPdfLoading = null; throw error; });
    }
    return embeddedPdfLoading;
}\n'''
    return script + loader
