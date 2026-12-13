"""Build a loopback-only title index from reviewed comparison records, outside Git."""

import argparse
from hashlib import sha256
import json
from pathlib import Path
import re

from include_115_catalog import WORKBOOK, compact

# Canonical digest includes workbook groups, official lesson URLs, titles and words.
CHECKED = 'bd8615c67af61975ba7de8e45b6bcd59aba70a74558cc4ed6714a43961d7ea26'


def annotate(site, report):
    site = site.resolve()
    target = site / 'lesson-catalog.js'
    if target.is_symlink() or any((p / '.git').exists() for p in [site, *site.parents]):
        raise ValueError('Only annotate an isolated local build outside a checkout')
    rows = json.loads(report.read_text('utf8'))
    raw = json.dumps(rows, sort_keys=True, ensure_ascii=False, separators=(',', ':')).encode()
    if sha256(raw).hexdigest() != CHECKED:
        raise ValueError('Comparison changed. Review mismatches, titles and sources before using.')
    index = {}
    for row in rows:
        if row['match'] is not True:
            continue
        key = '/'.join(str(row[field]) for field in ('year', 'semester', 'publisher', 'grade', 'number'))
        prefix, title = re.split('[：:]', row['title'], maxsplit=1)
        if not title.strip() or key in index:
            raise ValueError('Ambiguous title')
        index[key] = dict(
            title=title.strip(),
            url=row['url'],
            writing=''.join(sorted(row['writing'])),
            recognition=''.join(sorted(row['recognition'])),
            words=[w for w in row['pediaWords'] if re.fullmatch(r'[\u3400-\u9fff]{2,6}', w)],
        )
    marker = 'const CHECKED_LESSONS = null;'
    s = target.read_text('utf8')
    if len(index) != 389 or s.count(marker) != 1:
        raise ValueError('Expected a fresh site and 389 verified lessons')
    data = compact(dict(version=WORKBOOK, rows=index))
    target.write_text(
        s.replace(marker, 'const CHECKED_LESSONS = ' + data + ';'), encoding='utf8', newline='\n'
    )
    print('Local-only titles:', len(index))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('site', type=Path)
    parser.add_argument('report', type=Path)
    args = parser.parse_args()
    annotate(args.site, args.report)
