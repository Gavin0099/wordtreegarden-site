"""Build the 115-1 family-site lesson picker. Never stage the input workbook."""
from collections import Counter
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
import sys
import time
from urllib.parse import quote
from urllib.request import urlopen

from openpyxl import load_workbook

SOURCE = 'https://ball.ling.sinica.edu.tw/brain/download/radical/' + quote(
    '115上114下學期生字表_大腦與語言實驗室_20260723.xlsx')
WORKBOOK = '7fbcca0bf5ea8893948215dc6cfc0742833d305c63c1a0e769f859af3844c343'
# Hash of the independently compared 194 sets, including lesson identity and category.
MATCHED = 'd4899ff6a7e7fae56d8393f8714b0aad80749633a697158f019777b651b8d19f'
EXPECTED = {'南一': 67, '康軒': 64, '翰林': 63}
EXCLUDED = {('南一', 1, None), ('康軒', 1, None), ('康軒', 3, 2), ('康軒', 6, 2),
            ('翰林', 2, 2), ('翰林', 5, 11), ('翰林', 6, 3), ('翰林', 6, 11)}


def download():
    for attempt in range(3):
        try:
            with urlopen(SOURCE, timeout=15) as response:
                return response.read(2_000_001)
        except OSError:
            if attempt == 2:
                raise
            time.sleep(2 ** attempt)


def compact(data):
    return json.dumps(data, ensure_ascii=False, separators=(',', ':'))


def make_catalog(raw):
    if sha256(raw).hexdigest() != WORKBOOK:
        raise ValueError('Term source changed; review before updating the catalog')
    workbook = load_workbook(BytesIO(raw), read_only=True, data_only=True)
    groups, omitted = {}, set()
    try:
        for publisher in EXPECTED:
            rows = workbook[publisher].iter_rows(min_row=2, max_col=7, values_only=True)
            for _, year, grade, semester, number, kind, char in rows:
                if (year, semester) != (115, 1):
                    continue
                key = publisher, grade, number
                if key in EXCLUDED:
                    omitted.add(key)
                    continue
                if grade not in range(1, 7) or not isinstance(number, int) or number < 1:
                    raise ValueError('Invalid grade or lesson')
                field = {'習寫字': 'writing', '認讀字': 'recognition'}[kind]
                row = groups.setdefault(key, {'number': number, 'writing': '', 'recognition': ''})
                row[field] += char
    finally:
        workbook.close()
    facts = sorted([pub, grade, n, ''.join(sorted(row['writing'])), ''.join(sorted(row['recognition']))]
                   for (pub, grade, n), row in groups.items())
    if (omitted != EXCLUDED or Counter(key[0] for key in groups) != EXPECTED
            or sha256(compact(facts).encode()).hexdigest() != MATCHED):
        raise ValueError('Verified lesson membership or category changed')
    # Keep only the two character sets. No original workbook order, titles or word lists.
    editions = []
    for publisher in EXPECTED:
        for grade in range(1, 7):
            lessons = [dict(number=n, writing=w, recognition=r)
                       for pub, g, n, w, r in facts if (pub, g) == (publisher, grade)]
            if not lessons:
                raise ValueError('Missing edition')
            editions.append(dict(publisher=publisher, grade=grade, lessons=lessons))
    return dict(version=WORKBOOK, attribution='115 上・中央研究院大腦與語言實驗室 2026-07-23',
                editions=editions)



# Digest of the complete normalized 115-1 catalog previously released at ea094de.
PUBLISHED_115 = '82fe2f748e14cf55bf1fa2bfe91675c7928286200cfbf3615dd716343e1d7683'


def recover_115(script):
    # Parse data only, never execute any part of the downloaded JS or copy its other fields.
    marker = 'const INCLUDED = '
    line, = [line for line in script.splitlines() if line.startswith(marker)]
    data = json.loads(line[len(marker):].removesuffix(';'))
    editions = []
    for course in data['editions']:
        if (course.get('year', 115), course.get('semester', 1)) != (115, 1):
            continue
        lessons = [{k: r[k] for k in ('number', 'writing', 'recognition')} for r in course['lessons']]
        editions.append(dict(publisher=course['publisher'], grade=course['grade'], lessons=lessons))
    normalized = dict(version=data['version'], attribution=data['attribution'], editions=editions)
    if sha256(compact(normalized).encode()).hexdigest() != PUBLISHED_115:
        raise ValueError('Published 115 fallback differs from the independently verified release')
    return normalized


def release_catalog():
    try:
        raw = download()
    except OSError:
        from requests import get
        print('Workbook unavailable. Checking the pinned 115-1 release for exact equality.')
        url = 'https://wordtreegarden.com/lesson-catalog.js'
        response = get(url, timeout=25, allow_redirects=False)
        if response.status_code != 200 or len(response.content) > 500_000:
            raise ValueError('Unavailable 115 fallback')
        return recover_115(response.content.decode('utf8'))
    # A changed source is not a temporary transport failure.
    return make_catalog(raw)


def include(site, raw, *, practice=False):
    target = site / 'lesson-catalog.js'
    marker = 'const INCLUDED = null;'
    source = target.read_text('utf8')
    if source.count(marker) != 1:
        raise ValueError('Expected exactly one unpopulated lesson catalog')
    catalog = make_catalog(raw) if raw is not None else release_catalog()
    if practice:
        from lesson_references import extend_catalog
        catalog = extend_catalog(catalog)
    payload = compact(catalog)
    target.write_text(source.replace(marker, 'const INCLUDED = ' + payload + ';'),
                      encoding='utf8', newline='\n')
    print('115-1: 18 editions, 194 verified lessons, 8 exclusions. Asset SHA-256:',
          sha256(target.read_bytes()).hexdigest())


if __name__ == '__main__':
    include(Path(sys.argv[1]), None, practice='--practice' in sys.argv[2:])
