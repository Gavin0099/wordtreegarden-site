"""Regenerate the per-tool print-footer QR SVGs (GROW-E01 D3).

Not run in CI: the SVGs are committed and their exact module matrices are
pinned in tests/funnel01_discovery_audit.py. Requires `segno` (pip install segno).
Usage: python tools/make_print_qr.py
"""
from pathlib import Path
import segno

ROOT = Path(__file__).resolve().parents[1]
ORIGIN = 'https://wordtreegarden.com'
# Short paths keep every symbol at version 2-L (25x25), the same size as the
# original site QR, so printed footers stay small and easy to scan.
CODES = {'e': 'zh_exam', 'd': 'en_dictation', 's': 'en_spelling', 'c': 'en_cards', 'r': 'reading'}


def svg(data):
    qr = segno.make(data, version=2, error='L', mode='byte', boost_error=False)
    rows = list(qr.matrix_iter(scale=1, border=4))
    size = len(rows)
    cells = ''.join(f'<rect x="{x}" y="{y}" width="1" height="1"/>'
                    for y, row in enumerate(rows) for x, dark in enumerate(row) if dark)
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {size} {size}" shape-rendering="crispEdges">'
            f'<rect width="{size}" height="{size}" fill="#ffffff"/><g fill="#000000">{cells}</g></svg>\n')


if __name__ == '__main__':
    for code in CODES:
        target = ROOT / f'edu-hub/site/assets/qr-print-{code}.svg'
        target.write_text(svg(f'{ORIGIN}/q/{code}/'), encoding='utf-8', newline='\n')
        print(target.relative_to(ROOT))
