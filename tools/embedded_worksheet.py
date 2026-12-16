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
    patch("""                sheet.style.width = 'var(--a4-width)';
                sheet.style.minWidth = 'var(--a4-width)';""",
          """                sheet.style.width = 'var(--worksheet-width)';
                sheet.style.minWidth = 'var(--worksheet-width)';""")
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
    loader = b'''\nfunction printEmbeddedWorksheet(signal) {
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
