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
    old = b'    // Check libraries\n    if (typeof html2canvas'
    new = '''    // Desktop PDF needs these libraries; native mobile print does not.
    try { await loadEmbeddedPdfLibraries(); }
    catch (_) { alert("PDF 函式庫載入失敗，請再試一次。"); return; }
    // Check libraries
    if (typeof html2canvas'''.encode('utf-8')
    loader = b'''\nlet embeddedPdfLoading;
function loadEmbeddedPdfLibraries() {
    if (window.html2canvas && window.jspdf) return Promise.resolve();
    if (!embeddedPdfLoading) {
        const load = (src, ready) => ready() ? Promise.resolve() : new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = src;
            script.onload = () => ready() ? resolve() : reject(new Error('Missing PDF library'));
            script.onerror = () => { script.remove(); reject(new Error('PDF library load failed')); };
            document.head.append(script);
        });
        embeddedPdfLoading = Promise.all([
            load('/vendor/html2canvas.min.js', () => !!window.html2canvas),
            load('/vendor/jspdf.umd.min.js', () => !!window.jspdf)
        ]).catch(error => { embeddedPdfLoading = null; throw error; });
    }
    return embeddedPdfLoading;
}\n'''
    return replace_once(script, old, new) + loader
