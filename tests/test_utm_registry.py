import copy
import json
import subprocess
from pathlib import Path
import sys
import unittest
from unittest import mock

from tools import utm_registry as u

ROOT = Path(__file__).resolve().parents[1]


class RegistryTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.registry = json.loads(u.REGISTRY.read_text(encoding='utf-8'))

    def setUp(self):
        self.r = copy.deepcopy(self.registry)

    def url(self, **kwargs):
        args = dict(path='/tools/chinese-worksheet/', source='facebook', medium='group',
                    campaign='202701_lesson_worksheet', content='chinese_worksheet')
        args.update(kwargs)
        return u.candidate(self.r, **args)

    def test_real_registry(self):
        u.validate(self.r)

    def test_worksheet_group_query_order(self):
        self.assertEqual(self.url(), 'https://wordtreegarden.com/tools/chinese-worksheet/?openExternalBrowser=1&utm_source=facebook&utm_medium=group&utm_campaign=202701_lesson_worksheet&utm_content=chinese_worksheet')

    def test_fb_variants_are_distinct(self):
        for content in ('fb004_body', 'fb004_comment'):
            self.assertTrue(self.url(medium='social', campaign='202701_fb004_candidate', content=content).endswith('utm_content=' + content))

    def test_reel02_measure_js_contract(self):
        script = (ROOT / 'edu-hub/site/measure.js').read_text(encoding='utf-8')
        self.assertIn("utm_source: ['site_share', 'line', 'line_openchat', 'facebook'", script)
        self.assertIn("utm_medium: ['share_button', 'social'", script)
        import re
        pattern = re.search(r'utm_content: /(.+?)/,', script).group(1)
        self.assertIsNotNone(re.fullmatch(pattern, 'reel02'))
        self.assertEqual(self.url(medium='social', campaign='202612_reel_candidate', content='reel02'),
                         'https://wordtreegarden.com/tools/chinese-worksheet/?openExternalBrowser=1&utm_source=facebook&utm_medium=social&utm_campaign=202612_reel_candidate&utm_content=reel02')

    def test_illegal_strings(self):
        for content in ('Hello', 'hello world', '國字', 'hello-1', 'a@b'):
            with self.subTest(content=content), self.assertRaises(u.Invalid): self.url(content=content)

    def test_sensitive_identifiers_not_echoed(self):
        for content in ('school_x', 'teacher_smith', 'child_name', 'family_id', 'lesson_12', 'email_x'):
            with self.subTest(content=content):
                with self.assertRaises(u.Invalid) as error: self.url(content=content)
                self.assertNotIn(content, str(error.exception))

    def test_duplicate_id(self):
        self.r['posts'][1]['post_id'] = self.r['posts'][0]['post_id']
        with self.assertRaises(u.Invalid): u.validate(self.r)

    def test_duplicate_campaign_variant(self):
        self.r['posts'][3]['variant'] = self.r['posts'][2]['variant']
        with self.assertRaises(u.Invalid): u.validate(self.r)

    def test_unlisted_source(self):
        with self.assertRaises(u.Invalid): self.url(source='instagram')

    def test_unlisted_medium(self):
        with self.assertRaises(u.Invalid): self.url(medium='socialx')

    def test_unregistered_campaign_and_content(self):
        with self.assertRaises(u.Invalid): self.url(campaign='202701_unknown')
        with self.assertRaises(u.Invalid): self.url(content='unknown')

    def test_article_template_accepts_only_concrete_public_slug(self):
        self.assertIn('/reading/lost-glove/?', self.url(path='/reading/lost-glove/', content='reading_article'))
        self.assertIn('/reading/?', self.url(path='/reading/', content='reading'))
        for path in ('/reading/nonexistent-ge07-fixture/', '/reading/bookshelf/', '/reading/<slug>/', '/reading/private?x=1/', '/reading/../', '/reading/blue#bird/'):
            with self.subTest(path=path), self.assertRaises(u.Invalid):
                self.url(path=path, content='reading_article')

    def test_campaign_posts_require_exact_tuple_in_candidates_and_links(self):
        bypass = ('https://wordtreegarden.com/tools/chinese-worksheet/?openExternalBrowser=1'
                  '&utm_source=facebook&utm_medium=group&utm_campaign=202701_fb004_candidate'
                  '&utm_content=chinese_worksheet')
        with self.assertRaises(u.Invalid):
            self.url(campaign='202701_fb004_candidate')
        with self.assertRaises(u.Invalid):
            u.check_url(self.r, bypass)
        next(c for c in self.r['campaigns'] if c['utm_campaign'] == '202701_fb004_candidate')['links'].append(bypass)
        with self.assertRaises(u.Invalid):
            u.validate(self.r)

    def test_cli_build_rejects_missing_article_and_campaign_bypass(self):
        base = [sys.executable, str(ROOT / 'tools/utm_registry.py'), 'build', '--dry-run']
        cases = [('/reading/nonexistent-ge07-fixture/', 'group', '202701_lesson_worksheet', 'reading_article'),
                 ('/tools/chinese-worksheet/', 'group', '202701_fb004_candidate', 'chinese_worksheet')]
        for path, medium, campaign, content in cases:
            result = subprocess.run(base + ['--path', path, '--source', 'facebook', '--medium', medium,
                                           '--campaign', campaign, '--content', content], capture_output=True)
            self.assertNotEqual(result.returncode, 0)

    def test_historical_records_cannot_authorize_candidates(self):
        self.assertEqual(self.r['historical_posts'], [{'post_id': 'reel01', 'actual_url': 'UNKNOWN'}])
        historical = next(c for c in self.r['campaigns'] if c['utm_campaign'] == '202701_xiaoyi_brand')
        self.assertTrue(historical['historical_only'])
        self.assertEqual(historical['topic'], '家長社團')
        self.assertEqual(historical['actual_url'], 'UNKNOWN')
        historical['actual_url'] = 'https://example.com/'
        with self.assertRaises(u.Invalid): u.validate(self.r)
        historical['actual_url'] = 'UNKNOWN'
        with self.assertRaises(u.Invalid):
            self.url(campaign='202701_xiaoyi_brand')
        self.r['historical_posts'].append({'post_id': 'reel01', 'actual_url': 'UNKNOWN'})
        with self.assertRaises(u.Invalid):
            u.validate(self.r)

    def test_post_cannot_authorize_private_or_query_landing(self):
        for path in ('/account/', '/tools/chinese-worksheet/?family_id=fixture', '/private/'):
            with self.subTest(path=path):
                registry = copy.deepcopy(self.registry)
                registry['posts'][0]['landing'] = path
                registry['route_keys'][path] = 'reel02'
                with self.assertRaises(u.Invalid):
                    u.validate(registry)
                with self.assertRaises(u.Invalid):
                    u.candidate(registry, path, 'facebook', 'social', '202612_reel_candidate', 'reel02')

    def test_exact_reading_library_route_precedes_article_template(self):
        with self.assertRaises(u.Invalid):
            self.url(path='/reading/library/', content='reading_article')
        self.assertIn('utm_content=reading_library', self.url(path='/reading/library/', content='reading_library'))

    def test_fixed_channel_campaigns_and_content(self):
        cases = [
            ('site_share', 'share_button', 'share', '/tools/chinese-exam/', 'chinese_exam'),
            ('teacher', 'referral', 'teacher_share', '/tools/chinese-exam/', 'chinese_exam'),
            ('print', 'qr', 'worksheet_footer', '/tools/chinese-exam/', 'zh_exam'),
            ('ios_app', 'app', 'app_link', '/', 'settings'),
        ]
        for source, medium, campaign, path, content in cases:
            with self.subTest(campaign=campaign):
                url = self.url(source=source, medium=medium, campaign=campaign, path=path, content=content)
                u.check_url(self.r, url)
        with self.assertRaises(u.Invalid):
            self.url(source='facebook', medium='social', campaign='share')
        with self.assertRaises(u.Invalid):
            self.url(source='print', medium='qr', campaign='worksheet_footer', content='chinese_worksheet')
        with self.assertRaises(u.Invalid):
            self.url(source='print', medium='qr', campaign='202701_lesson_worksheet')

    def test_post_does_not_bypass_fixed_campaign_rules(self):
        self.r['posts'].append(dict(post_id='fakeprint', variant='fakeprint', status='draft',
            actual_url='UNKNOWN', parameters='candidate', utm_source='print', utm_medium='qr',
            utm_campaign='worksheet_footer', landing='/tools/chinese-worksheet/'))
        with self.assertRaises(u.Invalid):
            u.candidate(self.r, '/tools/chinese-worksheet/', 'print', 'qr', 'worksheet_footer', 'fakeprint')

    def test_missing_required_structure_and_non_boolean_exclusion(self):
        for mutation in ('rules', 'topic', 'content', 'exclusion'):
            registry = copy.deepcopy(self.registry)
            if mutation == 'rules':
                registry['rules'] = [None]
            elif mutation == 'topic':
                del registry['campaigns'][0]['topic']
            elif mutation == 'content':
                del registry['channels'][0]['utm_content']
            else:
                registry['campaigns'][0]['exclude_from_reports'] = 1
            with self.subTest(mutation=mutation), self.assertRaises(u.Invalid):
                u.validate(registry)

    def test_route_mappings_reject_injected_and_mismatched_entries(self):
        for mutation in ('injected', 'mismatched', 'template'):
            registry = copy.deepcopy(self.registry)
            if mutation == 'injected':
                registry['route_keys']['/account/'] = 'home'
            elif mutation == 'mismatched':
                registry['route_keys']['/reading/library/'] = 'reading_article'
            else:
                registry['route_keys']['/reading/<slug>/'] = 'home'
            with self.subTest(mutation=mutation), self.assertRaises(u.Invalid):
                u.validate(registry)

    def test_external_browser_required_first_both_routes(self):
        for path, content in [('/tools/chinese-worksheet/', 'chinese_worksheet'), ('/tools/chinese-exam/', 'chinese_exam')]:
            url = self.url(path=path, content=content)
            with self.assertRaises(u.Invalid): u.check_url(self.r, url.replace('openExternalBrowser=1&', ''))
            with self.assertRaises(u.Invalid): u.check_url(self.r, url.replace('openExternalBrowser=1&', '') + '&openExternalBrowser=1')

    def test_actual_url_blank_fake_and_unknown(self):
        for value in ('', 'https://example.com/', 'https://fake.invalid/'):
            self.r['posts'][0]['actual_url'] = value
            with self.assertRaises(u.Invalid): u.validate(self.r)
        self.r['posts'][0]['actual_url'] = 'UNKNOWN'; u.validate(self.r)

    def test_test_campaign_exclusion_required(self):
        campaign = next(c for c in self.r['campaigns'] if c['utm_campaign'] == '202612_ga4_verify')
        self.assertIs(campaign['exclude_from_reports'], True)
        campaign['exclude_from_reports'] = False
        with self.assertRaises(u.Invalid): u.validate(self.r)

    @classmethod
    def surfaces(cls):
        sys.path.insert(0, str(ROOT / 'tools'))
        import build_site
        files = {'index.html': b'<link rel="canonical" href="https://wordtreegarden.com/">',
                 'sitemap.xml': b'<urlset/>', 'llms.txt': b'clean', 'resources.json': b'[]'}
        files.update(build_site.print_redirects())
        for row in cls.registry['print_qr'].values():
            if row['qr_asset']:
                files[row['qr_asset']] = b'synthetic asset'
        return files

    def test_clean_qr(self):
        u.lint_files(self.r, self.surfaces())

    def test_qr_source_contamination(self):
        self.r['print_qr']['e']['path'] += '?utm_source=print'
        with self.assertRaises(u.Invalid): u.lint_files(self.r, self.surfaces())

    def test_qr_redirect_and_fallback(self):
        files = self.surfaces(); files['q/e/index.html'] = files['q/e/index.html'].replace(b'utm_source=print', b'utm_source=wrong', 1)
        with self.assertRaises(u.Invalid): u.lint_files(self.r, files)

    def test_missing_qr_asset_rejected(self):
        self.r['print_qr']['e']['qr_asset'] = 'assets/qr-print-z.svg'
        with self.assertRaises(u.Invalid):
            u.lint_files(self.r, self.surfaces())

    def test_metadata_contamination(self):
        files = self.surfaces(); files['index.html'] = b'<meta property="og:url" content="https://wordtreegarden.com/?%55TM_source=x">'
        with self.assertRaises(u.Invalid): u.lint_files(self.r, files)

    def test_canonical_contamination(self):
        files = self.surfaces(); files['index.html'] = b'<link rel="canonical" href="https://wordtreegarden.com/?utm_source=x">'
        with self.assertRaises(u.Invalid): u.lint_files(self.r, files)

    def test_actual_url_allows_utm_reordering(self):
        self.r['posts'][0]['parameters'] = 'confirmed'
        self.r['posts'][0]['actual_url'] = ('https://wordtreegarden.com/tools/chinese-worksheet/?openExternalBrowser=1'
            '&utm_content=reel02&utm_campaign=202612_reel_candidate&utm_medium=social&utm_source=facebook')
        u.validate(self.r)

    def test_sitemap_contamination(self):
        files = self.surfaces(); files['sitemap.xml'] = b'<loc>/?UTM_source=x</loc>'
        with self.assertRaises(u.Invalid): u.lint_files(self.r, files)

    def test_sitemap_entity_encoded_utm_rejected(self):
        files = self.surfaces()
        files['sitemap.xml'] = b'<urlset><url><loc>https://wordtreegarden.com/?&#117;tm_source=x</loc></url></urlset>'
        with self.assertRaises(u.Invalid):
            u.lint_files(self.r, files)

    def test_resources_contamination(self):
        files = self.surfaces(); files['resources.json'] = b'[{"url":"/?utm%5fsource=x"}]'
        with self.assertRaises(u.Invalid): u.lint_files(self.r, files)

    def test_dry_run_no_network_and_deterministic(self):
        with mock.patch('socket.socket', side_effect=AssertionError('network')):
            with mock.patch('builtins.print') as out:
                self.assertEqual(u.main(['validate', '--dry-run']), 0)
                first = out.call_args
                self.assertEqual(u.main(['validate', '--dry-run']), 0)
                self.assertEqual(first, out.call_args)


    def cli(self, *args):
        return subprocess.run([sys.executable, '-B', str(ROOT / 'tools/utm_registry.py'), *args],
                              text=True, capture_output=True)

    def test_cli_parser_errors_do_not_echo_sensitive_arguments(self):
        secret = 'https://private.invalid/?email=secret@example.com'
        for args in ((secret,), ('audit-url', '--url', secret, '--unexpected', secret),
                     ('audit-url', '--url')):
            result = self.cli(*args)
            self.assertEqual(result.returncode, 2)
            self.assertEqual(result.stdout, '')
            self.assertEqual(json.loads(result.stderr), {'status': 'ERROR', 'error': 'INVALID_INPUT', 'field': 'arguments'})
            self.assertNotIn(secret, result.stderr)

    def vm(self, url):
        script = r"""
const fs = require('fs'), vm = require('vm');
const location = new URL(process.argv[1]);
const window = {dispatchEvent() {}};
const document = {addEventListener() {}};
vm.runInNewContext(fs.readFileSync(process.argv[2], 'utf8'),
  {location, window, document, navigator: {}, URL, URLSearchParams, CustomEvent: class {}});
console.log(JSON.stringify(window.wtgTrack.buffer[0].props));
"""
        result = subprocess.run(['node', '-e', script, url, str(ROOT / 'edu-hub/site/measure.js')],
                                text=True, capture_output=True, check=True)
        return {k: v for k, v in json.loads(result.stdout).items() if k.startswith('utm_')}

    def test_observed_history_valid_and_separate(self):
        u.validate(self.r)
        self.assertEqual(self.r['historical_observed'][0]['actual_utm']['utm_medium'], 'organic_social')
        self.assertEqual(self.r['historical_observed'][1]['actual_utm'], {})
        self.assertEqual(self.r['historical_observed'][1]['historical_candidate_utm_content'], 'b-en-20261223')

    def test_geg01_coexists_with_historical_observed_and_measure_js(self):
        self.assertEqual(self.cli('validate', '--dry-run').returncode, 0)
        geg = next(p for p in self.r['posts'] if p['post_id'] == 'geg01')
        self.assertEqual((geg['variant'], geg['status'], geg['actual_url']), ('home', 'draft', 'UNKNOWN'))
        observed = {p['post_id']: p for p in self.r['historical_observed']}
        self.assertIn('reel02', observed)
        self.assertIn('english_fb_unknown', observed)
        self.assertEqual(observed['english_fb_unknown']['actual_utm'], {})
        self.assertEqual(observed['reel02']['actual_utm']['utm_medium'], 'organic_social')
        flags = ['--path', '/', '--source', 'facebook', '--medium', 'group',
                 '--campaign', '202701_geg_paper', '--content', 'home']
        built = self.cli('build', '--dry-run', *flags)
        self.assertEqual(built.returncode, 0, built.stderr)
        url = json.loads(built.stdout)['url']
        audited = self.cli('audit-url', '--url', url)
        self.assertEqual(audited.returncode, 0, audited.stderr)
        audit = json.loads(audited.stdout)
        expected = {'utm_source': 'facebook', 'utm_medium': 'group',
                    'utm_campaign': '202701_geg_paper', 'utm_content': 'home'}
        self.assertEqual(audit['kept'], expected)
        self.assertEqual(audit['missing'], [])
        self.assertEqual(audit['dropped'], [])
        self.assertEqual(self.vm(url), expected)
        old = flags.copy(); old[old.index('202701_geg_paper')] = '202701_geg_teacher'
        rejected = self.cli('build', '--dry-run', *old)
        self.assertNotEqual(rejected.returncode, 0)
        self.assertEqual(json.loads(rejected.stderr)['error'], 'suspicious identifier')
        old_url = url.replace('202701_geg_paper', '202701_geg_teacher')
        old_result = self.cli('audit-url', '--url', old_url)
        self.assertEqual(old_result.returncode, 0, old_result.stderr)
        old_audit = json.loads(old_result.stdout)
        self.assertEqual(old_audit['kept']['utm_campaign'], '202701_geg_teacher')
        self.assertEqual(old_audit['kept'], self.vm(old_url))

    def test_observed_flags_strict_and_types(self):
        for field in ('compliant', 'generatable'):
            for value in (True, 0, None, 'missing'):
                r = copy.deepcopy(self.r)
                if value == 'missing': del r['historical_observed'][0][field]
                else: r['historical_observed'][0][field] = value
                with self.subTest(field=field, value=value), self.assertRaises(u.Invalid): u.validate(r)
        for value in (None, {}, ['wrong']):
            r = copy.deepcopy(self.r); r['historical_observed'] = value
            with self.assertRaises(u.Invalid): u.validate(r)

    def test_observation_actual_url_allows_future_evidence(self):
        self.r['historical_observed'][0]['actual_url'] = 'https://example.com/public-post'
        u.validate(self.r)
        self.r['historical_observed'][0]['actual_url'] = None
        with self.assertRaises(u.Invalid): u.validate(self.r)

    def test_compliant_looking_observation_cannot_authorize_build(self):
        self.r['historical_observed'].append(dict(post_id='fixture', landing='/', actual_url='UNKNOWN',
            actual_utm={'utm_source':'facebook', 'utm_medium':'social', 'utm_campaign':'202701_fixture',
                        'utm_content':'home'}, compliant=False, generatable=False, evidence='fixture'))
        u.validate(self.r)
        with self.assertRaises(u.Invalid):
            u.candidate(self.r, '/', 'facebook', 'social', '202701_fixture', 'home')

    def test_old_values_each_rejected_by_build_and_dropped_by_vm(self):
        for field, value in [('medium', 'organic_social'), ('campaign', 'wtg_parent_pilot01'),
                             ('content', 'b-en-20261223')]:
            args = dict(path='/tools/chinese-worksheet/', source='facebook', medium='social',
                        campaign='202701_fb004_candidate', content='fb004_body')
            args[field] = value
            flags = [item for k, v in args.items() for item in ('--' + k, v)]
            self.assertNotEqual(self.cli('build', '--dry-run', *flags).returncode, 0)
            url = 'https://wordtreegarden.com/?utm_' + field + '=' + value
            audit = json.loads(self.cli('audit-url', '--url', url).stdout)
            self.assertEqual(audit['dropped'], ['utm_' + field])
            self.assertEqual(audit['kept'], self.vm(url))

    def test_historical_reel_and_english_audit_vm(self):
        reel = ('https://wordtreegarden.com/tools/chinese-worksheet/?utm_source=facebook'
                '&utm_medium=organic_social&utm_campaign=wtg_parent_pilot01&utm_content=reel02')
        data = json.loads(self.cli('audit-url', '--url', reel).stdout)
        self.assertEqual(data['kept'], {'utm_source':'facebook', 'utm_content':'reel02'})
        self.assertEqual(data['dropped'], ['utm_medium', 'utm_campaign'])
        self.assertEqual(data['kept'], self.vm(reel))
        data = json.loads(self.cli('audit-url', '--url', 'https://wordtreegarden.com/').stdout)
        self.assertEqual(data['kept'], {})
        self.assertEqual(data['missing'], list(u.UTM_KEYS))
        self.assertEqual(data['kept'], self.vm('https://wordtreegarden.com/'))

    def assert_fb_audit(self, variant):
        flags = ['--path', '/tools/chinese-worksheet/', '--source', 'facebook', '--medium', 'social',
                 '--campaign', '202701_fb004_candidate', '--content', variant]
        result = self.cli('build', '--dry-run', *flags)
        self.assertEqual(result.returncode, 0, result.stderr)
        url = json.loads(result.stdout)['url']
        self.assertTrue(url.split('?', 1)[1].startswith('openExternalBrowser=1&'))
        audit = self.cli('audit-url', '--url', url)
        self.assertEqual(audit.returncode, 0, audit.stderr)
        data = json.loads(audit.stdout)
        self.assertEqual(data['dropped'], [])
        self.assertEqual(data['missing'], [])
        self.assertEqual(data['kept'], {'utm_source':'facebook', 'utm_medium':'social',
                                       'utm_campaign':'202701_fb004_candidate', 'utm_content':variant})
        self.assertEqual(data['kept'], self.vm(url))

    def test_fb004_body_audit_and_vm(self): self.assert_fb_audit('fb004_body')
    def test_fb004_comment_audit_and_vm(self): self.assert_fb_audit('fb004_comment')

    def test_audit_parity_first_case_decoding_empty_and_missing(self):
        for query in ('', 'utm_source=FACEBOOK&utm_source=line&utm_medium=&utm_content=Hello%5FWorld',
                      'UTM_source=facebook&utm_campaign=202701_x%0A',
                      'utm_source=&utm_source=facebook&utm_content=b-en-20261223'):
            url = 'https://wordtreegarden.com/?' + query
            data = json.loads(self.cli('audit-url', '--url', url).stdout)
            self.assertEqual(data['kept'], self.vm(url))
        self.assertNotEqual(self.cli('audit-url', '--url', 'https://example.com/').returncode, 0)


if __name__ == '__main__': unittest.main()
