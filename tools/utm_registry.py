"""Offline UTM registry validator, candidate URL builder and public-surface lint."""
import argparse
import json
import re
import sys
from html.parser import HTMLParser
import importlib.util
from pathlib import Path
from urllib.parse import parse_qsl, unquote, urlencode, urlsplit
from xml.etree import ElementTree

ROOT = Path(__file__).resolve().parents[1]
REGISTRY = ROOT / 'edu-hub/utm-links.json'
ORIGIN = 'https://wordtreegarden.com'
CHINESE = {'/tools/chinese-worksheet/', '/tools/chinese-exam/'}
PAIRS = {('site_share', 'share_button'), ('line', 'social'), ('line_openchat', 'community'),
         ('facebook', 'group'), ('facebook', 'social'), ('teacher', 'referral'),
         ('print', 'qr'), ('ios_app', 'app')}
LEGACY = {'teacher', 'referral', 'teacher_share', '202701_lesson_worksheet'}
BAD = re.compile(r'(?:school|teacher|child|family|lesson|email)', re.I)
TOKEN = re.compile(r'[a-z0-9_]+\Z')
CAMPAIGN = re.compile(r'20[0-9]{4}_[a-z0-9_]{1,30}\Z')
CONTENT = re.compile(r'[a-z][a-z0-9_]{0,39}\Z')
PUBLIC_ROUTES = {
    '/': 'home', '/resources/': 'resources', '/app/': 'app', '/privacy/': 'privacy',
    '/reading/': 'reading', '/reading/library/': 'reading_library',
    '/tools/chinese-worksheet/': 'chinese_worksheet', '/tools/chinese-exam/': 'chinese_exam',
    '/tools/english-dictation/': 'english_dictation', '/tools/english-spelling/': 'english_spelling',
    '/tools/english-flashcards/': 'english_flashcards', '/tools/english-story-exam/': 'english_story_exam', '/tools/math-exam/': 'math_exam', '/tools/chinese-idioms/': 'chinese_idioms',
}
def hub_routes():
    # Load the same catalog used by build_site only when validating article paths.
    try:
        spec = importlib.util.spec_from_file_location('wordtreegarden_public_pages', ROOT / 'edu-hub/site/pages.py')
        module = importlib.util.module_from_spec(spec)
        sys.modules[spec.name] = module
        spec.loader.exec_module(module)
        return frozenset(module.PUBLIC_ROUTES)
    except (OSError, ValueError, TypeError, KeyError, AttributeError, ImportError):
        raise Invalid('public route catalog unavailable') from None


FIXED = {'share': ('site_share', 'share_button'), 'teacher_share': ('teacher', 'referral'),
         'worksheet_footer': ('print', 'qr'), 'app_link': ('ios_app', 'app')}


class Invalid(ValueError):
    pass


def require(ok, reason):
    if not ok:
        raise Invalid(reason)


def token(value, pattern=TOKEN):
    require(isinstance(value, str) and bool(pattern.fullmatch(value)), 'invalid identifier')
    require(value in LEGACY or not BAD.search(value), 'suspicious identifier')


def candidate(registry, path, source, medium, campaign, content):
    for value in (source, medium, campaign, content):
        token(value)
    token(content, CONTENT)
    require((source, medium) in PAIRS, 'unregistered source/medium pair')
    pair = (source, medium)
    if campaign in FIXED:
        require(pair == FIXED[campaign], 'campaign channel mismatch')
    else:
        require(campaign in {c['utm_campaign'] for c in registry['campaigns'] if not c.get('historical_only')}, 'unregistered campaign')
        require(any((c['utm_source'], c['utm_medium']) == pair and c['utm_campaign'] == 'YYYYMM_topic'
                    for c in registry['channels']), 'campaign channel mismatch')
    routes = registry['route_keys']
    require(isinstance(path, str), 'invalid landing')
    exact = PUBLIC_ROUTES.get(path)
    article = exact is None and bool(re.fullmatch(r'/reading/[a-z0-9]+(?:-[a-z0-9]+)*/', path)) and path.strip('/') in hub_routes()
    route_key = exact if exact is not None else ('reading_article' if article else None)
    registry_key = routes.get(path) if exact is not None else routes.get('/reading/<slug>/') if article else None
    require(route_key is not None and registry_key == route_key, 'unregistered public landing')
    campaign_posts = [p for p in registry.get('posts', []) if p['utm_campaign'] == campaign]
    if campaign_posts:
        require(any(p['variant'] == content and p['utm_source'] == source and
                    p['utm_medium'] == medium and p['landing'] == path for p in campaign_posts),
                'unregistered campaign post')
    if campaign == 'worksheet_footer':
        require(any(row['target'] == path and row['utm_content'] == content
                    for row in registry['print_qr'].values()), 'unregistered print content')
    elif campaign == 'app_link':
        require(path == '/' and content == 'settings', 'unregistered app content')
    elif not campaign_posts:
        require(route_key == content, 'unregistered content or landing')
    params = ([('openExternalBrowser', '1')] if path in CHINESE else []) + [
        ('utm_source', source), ('utm_medium', medium), ('utm_campaign', campaign), ('utm_content', content)]
    return ORIGIN + path + '?' + urlencode(params)


def check_url(registry, url, campaign=None, post=None):
    require(isinstance(url, str) and url != '', 'missing actual URL')
    if url == 'UNKNOWN':
        return
    try:
        parts = urlsplit(url)
        require(parts.scheme == 'https' and parts.netloc == 'wordtreegarden.com' and not parts.fragment,
                'invalid actual URL host')
        pairs = parse_qsl(parts.query, keep_blank_values=True, strict_parsing=True)
        keys = [k for k, _ in pairs]
        expected_keys = {'utm_source', 'utm_medium', 'utm_campaign', 'utm_content'}
        if parts.path in CHINESE:
            require(bool(keys) and keys[0] == 'openExternalBrowser', 'invalid external browser ordering')
            expected_keys.add('openExternalBrowser')
        require(len(keys) == len(expected_keys) and set(keys) == expected_keys, 'invalid URL query keys')
        values = dict(pairs)
        if parts.path in CHINESE:
            require(values.pop('openExternalBrowser') == '1', 'invalid external browser flag')
        require(not campaign or campaign == values['utm_campaign'], 'campaign mismatch')
        if post:
            require(parts.path == post['landing'] and all(values[k] == post[k] for k in
                    ('utm_source', 'utm_medium', 'utm_campaign')) and values['utm_content'] == post['variant'],
                    'post metadata mismatch')
        candidate(registry, parts.path, values['utm_source'], values['utm_medium'],
                  values['utm_campaign'], values['utm_content'])
    except (ValueError, KeyError):
        raise Invalid('invalid registered URL') from None


def validate(registry):
    try:
        require(type(registry['version']) is int and registry['version'] == 1 and
                isinstance(registry['rules'], list) and bool(registry['rules']) and
                all(isinstance(rule, str) and rule.strip() for rule in registry['rules']), 'invalid registry')
        routes = registry['route_keys']
        require(isinstance(routes, dict) and bool(routes), 'invalid routes')
        require(routes == {**PUBLIC_ROUTES, '/reading/<slug>/': 'reading_article'},
                'invalid public route mappings')
        for path, value in routes.items():
            require(path.startswith('/') and path.endswith('/') and '?' not in path, 'invalid route')
            token(value, CONTENT)
        channels = registry['channels']
        require(isinstance(channels, list) and all(isinstance(c, dict) and
                all(isinstance(c.get(k), str) and c[k].strip() for k in
                    ('channel', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'applied_by', 'example'))
                for c in channels), 'invalid channel structure')
        require({(c['utm_source'], c['utm_medium']) for c in channels} == PAIRS, 'invalid channel pairs')
        campaigns = registry['campaigns']
        require(isinstance(campaigns, list), 'invalid campaigns')
        names = set()
        for c in campaigns:
            name = c['utm_campaign']
            token(name, CAMPAIGN)
            require(name not in names and isinstance(c['links'], list) and
                    isinstance(c['topic'], str) and bool(c['topic'].strip()) and
                    (c['doc'] is None or isinstance(c['doc'], str)), 'duplicate or invalid campaign')
            if 'exclude_from_reports' in c:
                require(type(c['exclude_from_reports']) is bool, 'invalid exclusion flag')
            names.add(name)
            if name == '202612_ga4_verify':
                require(c.get('exclude_from_reports') is True, 'test exclusion required')
        require('202612_ga4_verify' in names, 'test campaign missing')
        for c in campaigns:
            if 'historical_only' in c:
                require(type(c['historical_only']) is bool, 'invalid historical flag')
                if c['historical_only']:
                    require(c['links'] == [] and c.get('actual_url') == 'UNKNOWN', 'invalid historical campaign')
        observed = registry.get('historical_observed', [])
        require(isinstance(observed, list), 'invalid historical observations')
        for record in observed:
            require(isinstance(record, dict) and record.get('compliant') is False and
                    record.get('generatable') is False and isinstance(record.get('actual_url'), str) and
                    isinstance(record.get('post_id'), str) and isinstance(record.get('landing'), str) and
                    isinstance(record.get('actual_utm'), dict) and
                    all(isinstance(k, str) and isinstance(v, str) for k, v in record['actual_utm'].items()) and
                    isinstance(record.get('evidence'), str) and bool(record['evidence']),
                    'invalid historical observation')
            if 'historical_candidate_utm_content' in record:
                require(isinstance(record['historical_candidate_utm_content'], str), 'invalid historical candidate')
        historical_ids = set()
        for record in registry.get('historical_posts', []):
            require(set(record) == {'post_id', 'actual_url'} and record['actual_url'] == 'UNKNOWN', 'invalid historical post')
            token(record['post_id'], CONTENT)
            require(record['post_id'] not in historical_ids, 'duplicate historical post')
            historical_ids.add(record['post_id'])
        ids, variants = set(), set()
        for p in registry['posts']:
            token(p['post_id'], CONTENT)
            token(p['variant'], CONTENT)
            require(p['post_id'] not in ids and p['post_id'] not in historical_ids and (p['utm_campaign'], p['variant']) not in variants, 'duplicate post or variant')
            ids.add(p['post_id'])
            variants.add((p['utm_campaign'], p['variant']))
            require(p['status'] in {'published', 'draft', 'unknown'} and p['parameters'] in {'candidate', 'confirmed'}, 'invalid post status')
            require(p['parameters'] == 'confirmed' and p['status'] == 'published' or p['actual_url'] == 'UNKNOWN',
                    'unconfirmed post must have UNKNOWN actual URL')
            candidate(registry, p['landing'], p['utm_source'], p['utm_medium'], p['utm_campaign'], p['variant'])
            check_url(registry, p['actual_url'], post=p)
        for c in campaigns:
            for url in c['links']:
                require(url != 'UNKNOWN', 'invalid campaign URL')
                check_url(registry, url, campaign=c['utm_campaign'])
        qr = registry['print_qr']
        require(isinstance(qr, dict) and bool(qr), 'invalid QR registry')
        for code, row in qr.items():
            token(code, re.compile(r'[a-z]\Z'))
            require(row['path'] == '/q/' + code + '/' and row['target'] in routes,
                    'invalid QR entry or source')
            token(row['utm_content'], CONTENT)
            require(row['qr_asset'] is None or isinstance(row['qr_asset'], str) and
                    '?' not in row['qr_asset'] and not BAD.search(row['qr_asset']), 'invalid QR asset')
    except (KeyError, TypeError, AttributeError):
        raise Invalid('invalid registry structure') from None


class Head(HTMLParser):
    def __init__(self):
        super().__init__()
        self.urls = []
        self.refresh = []
        self.links = []
        self.robots = []
        self.scripts = 0

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == 'link' and 'canonical' in (a.get('rel') or '').lower().split():
            self.urls.append(a.get('href', ''))
        if tag == 'meta' and (a.get('property') or '').lower() == 'og:url':
            self.urls.append(a.get('content', ''))
        if tag == 'meta' and (a.get('name') or '').lower() == 'robots':
            self.robots.append(a.get('content', '').lower())
        if tag == 'meta' and (a.get('http-equiv') or '').lower() == 'refresh':
            self.refresh.append(a.get('content', ''))
        if tag == 'a':
            self.links.append(a.get('href', ''))
        if tag == 'script':
            self.scripts += 1


def decoded(text):
    for _ in range(3):
        text = unquote(text)
    return text.lower()


def lint_files(registry, files):
    sys.path.insert(0, str(ROOT / 'tools'))
    import build_site
    for name, data in sorted(files.items()):
        if not name.endswith('.html') or name.startswith('q/'):
            continue
        h = Head()
        h.feed(data.decode('utf-8'))
        require(all('?' not in decoded(u) and 'utm_' not in decoded(u) for u in h.urls), 'contaminated canonical or og:url')
    for name in ('sitemap.xml', 'llms.txt', 'resources.json'):
        require(name in files, 'missing public surface')
        value = files[name].decode('utf-8')
        if name == 'resources.json':
            value = json.dumps(json.loads(value), ensure_ascii=False)
        elif name == 'sitemap.xml':
            xml = ElementTree.fromstring(value)
            value = value + ' ' + ' '.join(xml.itertext())
        value = decoded(value)
        require('utm_' not in value and '/q/' not in value, 'contaminated ' + name)
    expected = build_site.PRINT_REDIRECTS
    require(set(expected) == set(registry['print_qr']), 'QR codes mismatch')
    for code, (target, content, external) in expected.items():
        row = registry['print_qr'][code]
        require(row['path'] == '/q/' + code + '/' and row['target'] == target and row['utm_content'] == content,
                'invalid QR registry entry')
        asset = row['qr_asset']
        require(asset is None or bool(re.fullmatch(r'assets/qr-print-[a-z]\.svg', asset)) and asset in files,
                'missing or invalid QR asset')
        require(external == (target in CHINESE), 'invalid QR external browser flag')
        dest = build_site.print_redirect_url(code)
        query = ('openExternalBrowser=1&' if external else '') + 'utm_source=print&utm_medium=qr&utm_campaign=worksheet_footer&utm_content=' + content
        require(dest == target + '?' + query, 'invalid QR destination')
        name = 'q/' + code + '/index.html'
        require(name in files, 'missing QR redirect')
        h = Head()
        h.feed(files[name].decode('utf-8'))
        require(h.refresh == ['0; url=' + dest] and h.links == [dest] and any('noindex' in r for r in h.robots)
                and not h.urls and not h.scripts, 'invalid QR redirect')


UTM_KEYS = ('utm_source', 'utm_medium', 'utm_campaign', 'utm_content')
# Runtime rules mirror measure.js and deliberately omit candidate-only constraints.
MEASURE_RULES = {
    'utm_source': frozenset({'site_share', 'line', 'line_openchat', 'facebook', 'teacher', 'print', 'ios_app'}),
    'utm_medium': frozenset({'share_button', 'social', 'community', 'group', 'referral', 'qr', 'app'}),
    'utm_campaign': re.compile(r'(?:share|teacher_share|worksheet_footer|app_link|20[0-9]{4}_[a-z0-9_]{1,30})\Z'),
    'utm_content': CONTENT,
}
MEASURE_ARTICLE = re.compile(r'/reading/[a-z0-9-]+/\Z')


def audit_url(url):
    parts = urlsplit(url)
    require(parts.scheme == 'https' and parts.netloc == 'wordtreegarden.com' and
            (parts.path in PUBLIC_ROUTES or bool(MEASURE_ARTICLE.fullmatch(parts.path))), 'URL outside public canonical scope')
    pairs = parse_qsl(parts.query, keep_blank_values=True)
    first = {}
    for key, value in pairs:
        if key not in first:
            first[key] = value
    kept, dropped, missing = {}, [], []
    for key in UTM_KEYS:
        if key not in first:
            missing.append(key)
            continue
        value = first[key].lower()
        rule = MEASURE_RULES[key]
        ok = value in rule if isinstance(rule, frozenset) else bool(rule.fullmatch(value))
        if value and ok:
            kept[key] = value
        else:
            dropped.append(key)
    return {'kept': kept, 'dropped': dropped, 'missing': missing}


class SafeParser(argparse.ArgumentParser):
    def error(self, message):
        self.exit(2, json.dumps({'status': 'ERROR', 'error': 'INVALID_INPUT', 'field': 'arguments'}) + '\n')


def main(argv=None):
    parser = SafeParser(description=__doc__)
    sub = parser.add_subparsers(dest='action', required=True)
    for name in ('validate', 'build', 'lint-surfaces'):
        p = sub.add_parser(name)
        p.add_argument('--dry-run', action='store_true')
        if name == 'build':
            for flag in ('path', 'source', 'medium', 'campaign', 'content'):
                p.add_argument('--' + flag, required=True)
        if name == 'lint-surfaces':
            p.add_argument('--site-dir', type=Path)
    audit = sub.add_parser('audit-url')
    audit.add_argument('--url', required=True)
    args = parser.parse_args(argv)
    try:
        if args.action == 'audit-url':
            print(json.dumps(audit_url(args.url), sort_keys=True))
            return 0
        registry = json.loads(REGISTRY.read_text(encoding='utf-8'))
        validate(registry)
        if args.action == 'build':
            result = {'url': candidate(registry, args.path, args.source, args.medium, args.campaign, args.content), 'status': 'candidate'}
        elif args.action == 'lint-surfaces':
            if args.site_dir:
                files = {p.relative_to(args.site_dir).as_posix(): p.read_bytes() for p in args.site_dir.rglob('*') if p.is_file()}
            else:
                sys.path.insert(0, str(ROOT / 'tools'))
                import build_site
                files = build_site.build_hub()
            lint_files(registry, files)
            result = {'status': 'ok', 'surface': 'local'}
        else:
            result = {'excluded_campaigns': sorted(c['utm_campaign'] for c in registry['campaigns']
                                                    if c.get('exclude_from_reports') is True), 'status': 'ok'}
        print(json.dumps(result, sort_keys=True))
        return 0
    except Invalid as error:
        print(json.dumps({'error': str(error), 'status': 'error'}, sort_keys=True), file=sys.stderr)
        return 1
    except (OSError, ValueError, UnicodeError, KeyError, TypeError, ElementTree.ParseError):
        print(json.dumps({'error': 'invalid input or local file', 'status': 'error'}, sort_keys=True), file=sys.stderr)
        return 1


if __name__ == '__main__':
    sys.exit(main())
