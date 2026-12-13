"""Exercise the release boundary. No workbook, account or browser needed."""
from cat300_fresh_browser import EXPECTED, ROUTES, production_probe


def main():
    origin = 'https://wordtreegarden.com'
    nominal = [{'fresh_context': True, 'setup': 'none', 'synthetic': False,
                'complete': True, 'counts': EXPECTED.copy(), 'previews': 194,
                'failure': None, 'tool': tool, 'width': width}
               for width in (375, 1366) for tool in ROUTES]
    assert production_probe(origin, nominal)  # predicate example, not acceptance evidence
    assert not production_probe('http://127.0.0.1', nominal)
    assert not production_probe(origin, nominal[1:])
    for patch in ({'setup': 'file_import'}, {'synthetic': True}, {'fresh_context': False},
                  {'counts': {'康軒': 64, '南一': 67, '翰林': 62}}, {'width': 1366},
                  {'previews': 193}, {'failure': 'catalog_unavailable'}, {'complete': False}):
        assert not production_probe(origin, [{**nominal[0], **patch}, *nominal[1:]]), patch
    print('CAT-300H receipt contract passed; no product outcome asserted')


if __name__ == '__main__':
    main()
