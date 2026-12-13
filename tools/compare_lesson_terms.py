"""Compare cached Sinica workbook lessons against Education Encyclopedia pages.

Inputs stay read-only. Newly fetched pages and reports go to --output-dir.
Disagreements have match=false. Quarantined and unnumbered groups go to excluded.json.
"""

import argparse
import hashlib
import importlib.util
import json
from collections import Counter
from pathlib import Path

import requests
from bs4 import BeautifulSoup

from include_115_catalog import WORKBOOK


def load_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source-root", type=Path, required=True)
    parser.add_argument("--output-dir", type=Path, required=True)
    args = parser.parse_args()
    root = args.source_root
    runtime = root / "artifacts/runtime/curriculum-115"
    out = args.output_dir.resolve()
    if any((p / '.git').exists() for p in (out, *out.parents)):
        raise ValueError('Keep source evidence outside Git')
    if hashlib.sha256((runtime / 'sinica-20260723.xlsx').read_bytes()).hexdigest() != WORKBOOK:
        raise ValueError('Workbook version differs from the reviewed source')
    out.mkdir(parents=True, exist_ok=True)
    spec = importlib.util.spec_from_file_location(
        "curriculum_pedia", root / "data_engineering/curriculum_pedia.py"
    )
    pedia = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(pedia)
    cache = out / "pedia"
    cache.mkdir(exist_ok=True)
    comparison = load_json(runtime / "comparison-115-1.json")
    resolution = load_json(runtime / "resolution-115-1.json")
    comparison_hash = hashlib.sha256((runtime / 'comparison-115-1.json').read_bytes()).hexdigest()
    if comparison_hash != resolution['comparison_sha256']:
        raise ValueError('115 comparison does not match quarantine evidence')
    quarantined = {
        (r['academic_year'], r['semester'], r['publisher'], r['grade'], r['lesson'])
        for r in resolution['results']
    }
    if len(quarantined) != 8:
        raise ValueError('Unexpected quarantine list')
    prior = {
        (r['academic_year'], r['semester'], r['publisher'], r['grade'], r['lesson']): r
        for r in comparison['results']
    }
    terms, excluded, vocabulary, differences = [], [], [], []
    with requests.Session() as session:
        session.headers['User-Agent'] = 'ChineseWritingPractice-CurriculumCheck/1.0'
        for filename in ('offline-114-2/candidate-114-2.json', 'candidate-115-1.json'):
            candidate = load_json(runtime / filename)
            if candidate['source']['sha256'] != WORKBOOK:
                raise ValueError('Edition source does not match workbook')
            for edition in candidate['editions']:
                year, semester, publisher, grade = (
                    edition[k] for k in ('academic_year', 'semester', 'publisher', 'grade')
                )
                print(f'{year}/{semester} {publisher} {grade}', flush=True)
                if year == 114:
                    try:
                        catalog, _ = pedia.read_catalog(session, cache, year, publisher, grade, semester)
                    except (requests.RequestException, ValueError) as exc:
                        excluded.append(
                            {
                                'year': year,
                                'semester': semester,
                                'publisher': publisher,
                                'grade': grade,
                                'reason': 'catalog unavailable',
                                'detail': str(exc),
                            }
                        )
                        continue
                    numbers = {lesson['number'] for lesson in edition['lessons']}
                    for number in catalog.keys() - numbers:
                        excluded.append(
                            {
                                'key': (year, semester, publisher, grade, number),
                                'reason': 'missing from workbook',
                                'title': catalog[number]['title'],
                            }
                        )
                for lesson in edition['lessons']:
                    number = lesson['number']
                    key = (year, semester, publisher, grade, number)
                    if key in quarantined or number is None:
                        excluded.append({'key': key, 'reason': 'quarantined or unnumbered'})
                        continue
                    workbook = Counter((r['kind'], r['character']) for r in lesson['characters'])
                    if year == 115:
                        result = prior.get(key)
                        if not result or result['status'] != 'match':
                            excluded.append({'key': key, 'reason': 'prior comparison not matched'})
                            continue
                        title, url, match = result['title'], result['detail_url'], True
                    else:
                        entry = catalog.get(number)
                        if not entry:
                            excluded.append({'key': key, 'reason': 'missing from catalog'})
                            continue
                        try:
                            official, url = pedia.read_lesson(session, cache, entry)
                        except (requests.RequestException, ValueError) as exc:
                            excluded.append(
                                {'key': key, 'reason': 'detail unavailable', 'detail': str(exc)}
                            )
                            continue
                        title = entry['title']
                        match = workbook == official
                        if not match:
                            differences.append(
                                {
                                    'key': key,
                                    'title': title,
                                    'url': url,
                                    'workbook_only': pedia.summarize_rows(workbook - official),
                                    'pedia_only': pedia.summarize_rows(official - workbook),
                                }
                            )
                    terms.append(
                        {
                            'year': year,
                            'semester': semester,
                            'publisher': publisher,
                            'grade': grade,
                            'number': number,
                            'title': title,
                            'writing': ''.join(
                                r['character'] for r in lesson['characters'] if r['kind'] == 'writing'
                            ),
                            'recognition': ''.join(
                                r['character'] for r in lesson['characters'] if r['kind'] == 'recognition'
                            ),
                            'match': match,
                            'url': url,
                        }
                    )
                    detail_id = url.rsplit('=', 1)[-1]
                    detail_path = (cache if year == 114 else runtime / 'pedia') / f'lesson-{detail_id}.html'
                    if not detail_path.is_file():
                        raise ValueError(f'Missing evidence for {key}')
                    page = BeautifulSoup(detail_path.read_text(encoding='utf-8'), 'html.parser')
                    words = [
                        row.select_one('td.word_class').get_text(strip=True)
                        for row in page.select('tbody tr:has(td.word_class)')
                        if row.select_one('td.type')
                        and row.select_one('td.type').get_text(strip=True) == '語詞'
                    ]
                    terms[-1]['pediaWords'] = words
                    vocabulary.append(
                        {
                            'year': year,
                            'semester': semester,
                            'publisher': publisher,
                            'grade': grade,
                            'number': number,
                            'title': title,
                            'words': words,
                            'url': url,
                        }
                    )
    (out / 'terms.json').write_text(json.dumps(terms, ensure_ascii=False, indent=2), encoding='utf-8')
    (out / 'excluded.json').write_text(json.dumps(excluded, ensure_ascii=False, indent=2), encoding='utf-8')
    (out / 'vocabulary.json').write_text(
        json.dumps(vocabulary, ensure_ascii=False, indent=2), encoding='utf-8'
    )
    (out / 'differences.json').write_text(
        json.dumps(differences, ensure_ascii=False, indent=2), encoding='utf-8'
    )
    print(f'terms={len(terms)} matches={sum(r["match"] for r in terms)} excluded={len(excluded)}')


if __name__ == '__main__':
    main()
