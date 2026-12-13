"""Inspect the pinned source locally. Prints counts only, never workbook contents."""

import argparse
from collections import Counter, defaultdict
from hashlib import sha256
import json
from pathlib import Path
import re
from openpyxl import load_workbook

from include_115_catalog import EXPECTED, WORKBOOK

COLUMNS = (
    '冊',
    '年度',
    '年級',
    '學期',
    '課次',
    '類型',
    '生字',
    '生字常見程度',
    '音旁',
    '同音旁課內字(常見程度)',
    '同音旁課外字(常見程度)',
    '字首雙字詞in_EDU(常見程度)',
    '字首雙字詞not_EDU(常見程度)',
    '字尾雙字詞in_EDU(常見程度)',
    '字尾雙字詞not_EDU(常見程度)',
    '三字或以上詞彙in_EDU(常見程度)',
    '三字或以上詞彙not_EDU(常見程度)',
)


def inspect(path):
    if sha256(path.read_bytes()).hexdigest() != WORKBOOK:
        raise ValueError('Unreviewed source')
    workbook = load_workbook(path, read_only=True, data_only=True)
    present = Counter()
    terms = defaultdict(Counter)
    by_edition = defaultdict(Counter)
    try:
        for publisher in EXPECTED:
            rows = workbook[publisher].iter_rows(values_only=True)
            if next(rows) != COLUMNS:
                raise ValueError('Unexpected workbook header')
            for row in rows:
                _, year, grade, semester, number, kind, char = row[:7]
                if (year, semester) not in {(114, 2), (115, 1)} or grade not in range(1, 7):
                    raise ValueError('Unexpected edition')
                by_edition[f'{year}-{semester}/{publisher}/{grade}'][number] += 1
                for index, (name, value) in enumerate(zip(COLUMNS, row)):
                    if value is None or value == '':
                        continue
                    present[name] += 1
                    if index < 11:
                        continue
                    for pair in value.split(','):
                        tokens = terms[name]
                        tokens['entries'] += 1
                        match = re.fullmatch(r'([\u3400-\u9fff]+)\(([1-6])\)', pair.strip())
                        if not match:
                            tokens['invalid_token'] += 1
                            continue
                        word = match[1]
                        if (
                            (index in (11, 12) and (len(word) != 2 or word[0] != char))
                            or (index in (13, 14) and (len(word) != 2 or word[-1] != char))
                            or (index >= 15 and (len(word) < 3 or char not in word))
                        ):
                            tokens['unexpected_position'] += 1
    finally:
        workbook.close()
    return dict(
        source=WORKBOOK,
        sheets=list(EXPECTED),
        present=present,
        terms=terms,
        editions={
            key: dict(
                numbered=len(set(items) - {None}), unnumbered_rows=items[None], rows=sum(items.values())
            )
            for key, items in sorted(by_edition.items())
        },
    )


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('workbook', type=Path)
    print(json.dumps(inspect(parser.parse_args().workbook), indent=2, ensure_ascii=False))
