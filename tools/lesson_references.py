"""Use short, linked lesson identifiers only. No article, vocabulary or dictionary scraping."""

from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
from html.parser import HTMLParser
from pathlib import Path
import json
import re
from time import sleep
from urllib.parse import urlencode

import requests

BASE = 'https://pedia.cloud.edu.tw/Bookmark/'
CODES = {'翰林': '01', '南一': '02', '康軒': '03'}
# Independent local review of the title / reference pairs for the included coordinates.
TITLE_SETS = {
    114: (195, 'f0c2f9e59046984e265c4ef5a4dc390741b5f1116b19ae04010189c5bebbc123'),
    115: (194, '70febe65a852100586356522dee453f21c43503d8b5bec0ff4f1f28b745c4df6'),
}


class References(HTMLParser):
    def __init__(self):
        super().__init__()
        self.filters, self.names = {}, {}
        self.cell, self.title = None, None

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == 'input' and 'id' in a:
            self.filters[a['id']] = a.get('value')
        if tag == 'td' and 'textname' in a.get('class', '').split():
            self.cell = a['id']
        if tag == 'strong' and self.cell:
            self.title = ''

    def handle_data(self, data):
        if self.title is not None:
            self.title += data

    def handle_endtag(self, tag):
        if tag == 'strong' and self.title is not None:
            if self.cell in self.names:
                raise ValueError('Ambiguous lesson reference')
            self.names[self.cell] = self.title.strip()
            self.title = None
        if tag == 'td':
            self.cell = self.title = None


def fetch_page(url):
    for attempt in range(3):
        try:
            response = requests.get(url, timeout=(8, 16))
            response.raise_for_status()
            if not response.url.startswith(BASE) or len(response.content) > 1_000_000:
                raise ValueError('Unexpected catalog response')
            return response.content.decode('utf-8')
        except requests.RequestException:
            if attempt == 2:
                raise
            sleep(2**attempt)


def add_references(editions, fetch=fetch_page):
    def check(edition):
        year, term = edition['year'], edition['semester']
        pub, grade = edition['publisher'], edition['grade']
        query = dict(category='國語', year=f'{year}_{term}', degree=str(grade), press=pub + '版')
        parser = References()
        parser.feed(fetch(BASE + 'Textword?' + urlencode(query)))
        parser.close()
        for key, value in zip(('categoryValue', 'semesterValue', 'degreeValue', 'pressValue'), query.values()):
            if parser.filters.get(key) != value:
                raise ValueError('Source returned a different catalog')
        for lesson in edition['lessons']:
            number = lesson['number']
            ref = f'01{CODES[pub]}{grade:02}{year}{term:02}{number:02}'
            name = re.split('[：:]', parser.names[ref], maxsplit=1)
            if len(name) != 2 or not name[1].strip():
                raise ValueError('Missing title')
            lesson.update(title=name[1].strip(), reference=ref)

    with ThreadPoolExecutor(max_workers=2) as pool:
        list(pool.map(check, editions))
    for year, (total, expected) in TITLE_SETS.items():
        pairs = sorted(
            [r['reference'], r['title']] for c in editions if c['year'] == year for r in c['lessons']
        )
        digest = sha256(json.dumps(pairs, ensure_ascii=False, separators=(',', ':')).encode()).hexdigest()
        if len(pairs) != total or digest != expected:
            raise ValueError(f'{year} title index changed. Review sources before release.')


def practice_editions():
    """The public 114-2 exercises are our own. Never read the 114-2 worksheet rows here."""
    courses = {}
    for line in Path(__file__).with_name('garden_practice_114.txt').read_text('utf8').splitlines():
        head, *items = line.split()
        if head in CODES:
            (grade,) = map(int, items)
            key = (head, grade)
            if key in courses or grade not in range(1, 7):
                raise ValueError('Duplicate or invalid practice edition')
            courses[key] = dict(year=114, semester=2, publisher=head, grade=grade, practice=True, lessons=[])
            continue
        if len(set(items)) != 5 or len(items) != 5 or any(not re.fullmatch('[一-鿿]{2}', w) for w in items):
            raise ValueError('Expected five distinct two-character practice words')
        number = int(head)
        if not 1 <= number <= 12:
            raise ValueError('Invalid lesson coordinate')
        chars = ''.join(dict.fromkeys(''.join(items)))
        courses[key]['lessons'].append(dict(number=number, writing=chars, recognition='', words=items))
    if len(courses) != 18:
        raise ValueError('Missing grade in 114-2 practice index')
    return list(courses.values())


def extend_catalog(catalog, fetch=fetch_page):
    from copy import deepcopy

    editions = deepcopy(catalog['editions'])
    for edition in editions:
        edition.update(year=115, semester=1)
    editions += practice_editions()
    add_references(editions, fetch)
    return {**catalog, 'editions': editions}
