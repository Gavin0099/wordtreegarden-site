import io, json, os, sys, tempfile, unittest
from types import ModuleType
from datetime import date
from pathlib import Path
from unittest import mock
from urllib.error import HTTPError
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tools'))
import growth_connectors as c
import growth_daily_brief as b
import setup_daily_schedule as sched

class Connectors(unittest.TestCase):
    def ga_credentials(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        credentials = Path(directory.name) / 'credentials.json'
        credentials.write_text('{}', encoding='utf-8')
        return {'GOOGLE_APPLICATION_CREDENTIALS': str(credentials), 'GA4_PROPERTY_ID': '1'}

    def ga_sdk(self, client, request):
        modules = {name: ModuleType(name) for name in (
            'google.analytics.data_v1beta', 'google.analytics.data_v1beta.types',
            'google.api_core.exceptions', 'google.auth.exceptions',
        )}
        modules['google.analytics.data_v1beta'].BetaAnalyticsDataClient = client
        for name in ('DateRange', 'Dimension', 'Metric', 'RunReportRequest'):
            setattr(modules['google.analytics.data_v1beta.types'], name, request)
        for module, names in (
            ('google.api_core.exceptions', ('PermissionDenied', 'Unauthenticated')),
            ('google.auth.exceptions', ('DefaultCredentialsError', 'RefreshError')),
        ):
            for name in names:
                setattr(modules[module], name, type(name, (Exception,), {}))
        return modules

    def test_redact_literal(self): self.assertNotIn('secret', c.redact_secrets('a secret', ['secret']))
    def test_redact_encoded(self): self.assertNotIn('a%2Fb', c.redact_secrets('a%2Fb', ['a/b']))
    def test_redact_query(self): self.assertNotIn('private', c.redact_secrets('x?access_token=private&x=2', []))
    def test_fb_missing(self): self.assertEqual(c.fetch_facebook_daily('2026-12-25',env={})['status'],'WAIT_OWNER_CREDENTIALS')
    def test_threads_missing(self): self.assertEqual(c.fetch_threads_daily('2026-12-25',env={})['status'],'WAIT_OWNER_AUTH')
    def test_ga_missing(self): self.assertEqual(c.fetch_ga4_daily('2026-12-25',env={})['status'],'WAIT_OWNER_CREDENTIALS')
    def test_fb_success(self):
        urls = []
        rows=iter([{'followers_count':5},{'data':[{'id':'1_2'}]}, {'data':[{'name':'post_clicks','values':[{'value':4}]},{'name':'post_media_view','values':[{'value':8}]},{'name':'post_reactions_by_type_total','values':[{'value':{'like':2,'love':4}}]}]}])
        def get(u, headers, timeout):
            urls.append(u); return next(rows)
        r=c.fetch_facebook_daily('2026-12-25',get,{'FB_ACCESS_TOKEN':'a','FB_PAGE_ID':'1'})
        self.assertEqual(r['status'],'OK'); self.assertEqual(r['engagement_7d'],6); self.assertEqual(r['clicks_7d'],4); self.assertEqual(r['views_7d'],8)
        self.assertNotIn('reactions.summary', urls[1]); self.assertNotIn('comments.summary', urls[1])
    def test_fb_reactions_empty_and_invalid(self):
        rows=iter([{'followers_count':5},{'data':[{'id':'1_2'}]}, {'data':[{'name':'post_clicks','values':[{'value':1}]},{'name':'post_media_view','values':[{'value':2}]},{'name':'post_reactions_by_type_total','values':[{'value':{}}]}]}])
        r=c.fetch_facebook_daily('2026-12-25',lambda u, headers, timeout:next(rows),{'FB_ACCESS_TOKEN':'a','FB_PAGE_ID':'1'})
        self.assertEqual(r['engagement_7d'],0)
        rows=iter([{'followers_count':5},{'data':[{'id':'1_2'}]}, {'data':[{'name':'post_clicks','values':[{'value':1}]},{'name':'post_media_view','values':[{'value':2}]},{'name':'post_reactions_by_type_total','values':[{'value':{'like':'bad'}}]}]}])
        r=c.fetch_facebook_daily('2026-12-25',lambda u, headers, timeout:next(rows),{'FB_ACCESS_TOKEN':'a','FB_PAGE_ID':'1'})
        self.assertIsNone(r['engagement_7d'])
    def test_fb_auth(self):
        def get(url, headers, timeout): raise HTTPError(url,403,'secret',{},None)
        self.assertEqual(c.fetch_facebook_daily('2026-12-25',get,{'FB_ACCESS_TOKEN':'a','FB_PAGE_ID':'1'})['status'],'AUTH_ERROR')
    def test_fb_400_auth(self):
        def get(url, headers, timeout): raise HTTPError(url,400,'secret',{},io.BytesIO(b'{"error":{"code":190,"message":"secret"}}'))
        r = c.fetch_facebook_daily('2026-12-25',get,{'FB_ACCESS_TOKEN':'a','FB_PAGE_ID':'1'})
        self.assertEqual(r, {'status': 'AUTH_ERROR', 'http_status': 400, 'meta_error_code': 190})
    def test_bom_and_user_agent_sent(self):
        seen_headers = []
        rows = iter([{'followers_count': 94}, {'data': []}])
        def get(url, headers, timeout):
            seen_headers.append(headers); return next(rows)
        r = c.fetch_facebook_daily('2026-12-25', get, {'FB_ACCESS_TOKEN': '\ufefftok\x00\r\n', 'FB_PAGE_ID': '\ufeff1331407710053174\r\n'})
        self.assertEqual(r['status'], 'OK')
        self.assertEqual(seen_headers[0]['User-Agent'], c.USER_AGENT)
    def test_fb_no_error_leak(self):
        def get(url, headers, timeout): raise ValueError('secret')
        self.assertNotIn('secret',str(c.fetch_facebook_daily('2026-12-25',get,{'FB_ACCESS_TOKEN':'secret','FB_PAGE_ID':'1'})))
    def test_threads_success(self):
        def get(url, headers, timeout): return {'data':[{},{}]}
        r=c.fetch_threads_daily('2026-12-25',get,{'THREADS_ACCESS_TOKEN':'a','THREADS_USER_ID':'1'})
        self.assertEqual(r['topic_counts']['國小國字'],2)
    def test_threads_keyword_search_disabled_by_config(self):
        calls = []
        def get(url, headers, timeout):
            calls.append(url); return {'data': [{}]}
        r = c.fetch_threads_daily('2026-12-25', get, {'THREADS_ACCESS_TOKEN': 'a', 'THREADS_USER_ID': '1', 'THREADS_KEYWORD_SEARCH_ENABLED': 'false'})
        self.assertEqual(r['status'], 'OK'); self.assertEqual(r['posts_7d'], 1); self.assertEqual(r['keyword_search_status'], 'DISABLED_BY_CONFIG')
        self.assertFalse(any('/keyword_search?' in u for u in calls))
    def test_env_credentials_strip_crlf(self):
        fb_urls = []
        fb_rows = iter([{'followers_count': 94}, {'data': []}])
        def fb_get(u, headers, timeout):
            fb_urls.append(u); return next(fb_rows)
        fb = c.fetch_facebook_daily('2026-12-25', fb_get, {'FB_ACCESS_TOKEN': 'tok\r\n', 'FB_PAGE_ID': '1331407710053174\r\n'})
        self.assertEqual(fb['status'], 'OK'); self.assertEqual(fb['followers'], 94)
        self.assertTrue(all('%0D' not in u and '%0A' not in u for u in fb_urls))
        th_urls = []
        def th_get(u, headers, timeout):
            th_urls.append(u); return {'data': []}
        th = c.fetch_threads_daily('2026-12-25', th_get, {'THREADS_ACCESS_TOKEN': 'th\r\n', 'THREADS_USER_ID': '29710563498562507\r\n', 'THREADS_KEYWORD_SEARCH_ENABLED': 'false\r\n'})
        self.assertEqual(th['status'], 'OK')
        self.assertTrue(all('%0D' not in u and '%0A' not in u for u in th_urls))
    def test_threads_403_auth(self):
        def get(url, headers, timeout):
            raise HTTPError(url, 403, 'private', {}, None)
        result = c.fetch_threads_daily('2026-12-25', get, {'THREADS_ACCESS_TOKEN':'a','THREADS_USER_ID':'1'})
        self.assertEqual(result['status'], 'AUTH_ERROR')
    def test_threads_keyword_search_auth(self):
        for status, code in ((401, None), (403, None), (400, 190), (400, 10), (429, 200), (200, 200)):
            with self.subTest(status=status, code=code):
                def get(url, headers, timeout):
                    if '/keyword_search?' not in url:
                        return {'data': [{}]}
                    body = {'error': {'code': code}}
                    if status == 200:
                        return body
                    raise HTTPError(url, status, 'private', {}, io.BytesIO(json.dumps(body).encode()))

                result = c.fetch_threads_daily('2026-12-25', get, {'THREADS_ACCESS_TOKEN': 'a', 'THREADS_USER_ID': '1'})
                self.assertEqual(result['status'], 'AUTH_ERROR')
                self.assertEqual(result['posts_7d'], 1)
                self.assertEqual(result.get('http_status'), 403 if status == 200 else status)
                self.assertEqual(result.get('meta_error_code'), code)
    def test_taipei_window(self):
        from urllib.parse import urlsplit, parse_qs
        calls = []
        def get(url, headers, timeout):
            calls.append(url)
            return {'data': []}
        c.fetch_threads_daily('2026-12-25', get, {'THREADS_ACCESS_TOKEN':'a','THREADS_USER_ID':'1'})
        query = parse_qs(urlsplit(calls[0]).query)
        self.assertEqual((int(query['since'][0]), int(query['until'][0])), c._window(date(2026,12,25)))
    def test_threads_unsafe_topic(self):
        r=c.fetch_threads_daily('2026-12-25',lambda u, headers, timeout:{'data':[]},{'THREADS_ACCESS_TOKEN':'a','THREADS_USER_ID':'1','THREADS_TOPIC_QUERIES':'private'})
        self.assertEqual(r['status'],'API_ERROR')
    def test_ga_fixture(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/'a.json'; p.write_text('{"views_7d":{"/tools/chinese-exam/":3}}',encoding='utf-8')
            self.assertEqual(c.fetch_ga4_daily('2026-12-25',env={},fallback_json_path=p)['data']['views_7d']['/tools/chinese-exam/'],3)
    def test_ga_reject_private_route(self):
        with self.assertRaises(ValueError): c.sanitize_ga4({'views_7d':{'/private/':3}})
    def test_ga_reject_strings(self):
        with self.assertRaises(ValueError): c.sanitize_ga4({'tool_generate_7d':'private'})
    def test_ga_reject_unknown_source(self):
        with self.assertRaises(ValueError): c.sanitize_ga4({'attribution':[{'source':'private','medium':'social','sessions':1}]})
    def test_ga_sdk_missing(self):
        with mock.patch.dict(sys.modules, {'google.analytics.data_v1beta':None}):
            self.assertEqual(c.fetch_ga4_daily('2026-12-25', self.ga_credentials())['status'], 'MISSING_DEPENDENCY')
    def test_ga_missing_credentials_file(self):
        env = self.ga_credentials()
        Path(env['GOOGLE_APPLICATION_CREDENTIALS']).unlink()
        with mock.patch.dict(sys.modules, {'google.analytics.data_v1beta': None}):
            self.assertEqual(c.fetch_ga4_daily('2026-12-25', env), {'status': 'WAIT_OWNER_CREDENTIALS'})

    def test_ga_auth_failures(self):
        env = self.ga_credentials()
        client = mock.Mock()
        modules = self.ga_sdk(client, mock.Mock())
        api = modules['google.api_core.exceptions']
        auth = modules['google.auth.exceptions']
        for stage, error, expected_reason in (
            ('load', auth.DefaultCredentialsError, 'default_credentials_error'),
            ('load', ValueError, 'credentials_load_error'),
            ('load', PermissionError, 'credentials_load_error'),
            ('report', api.PermissionDenied, 'permission_denied'),
            ('report', api.Unauthenticated, 'unauthenticated'),
            ('report', auth.RefreshError, 'refresh_error'),
            ('report', ValueError, None),
        ):
            with self.subTest(stage=stage, error=error.__name__), mock.patch.dict(sys.modules, modules):
                client.from_service_account_file.side_effect = error('private') if stage == 'load' else None
                client.from_service_account_file.return_value = client
                client.run_report.side_effect = error('private') if stage == 'report' else None
                expected = {'status': 'API_ERROR'} if stage == 'report' and error is ValueError else {'status': 'AUTH_ERROR', 'auth_reason': expected_reason}
                result = c.fetch_ga4_daily('2026-12-25', env)
                self.assertEqual(result, expected)
                self.assertNotIn('private', json.dumps(result))

    def test_ga_bom_credentials_uses_service_account_info(self):
        import types
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / 'bom-sa.json'
            p.write_bytes(b'\xef\xbb\xbf' + json.dumps({'type': 'service_account', 'client_email': 'a@b.iam.gserviceaccount.com'}).encode('utf-8'))
            seen = {}
            class Value:
                def __init__(self, value): self.value = value
            class Row:
                def __init__(self, dimensions, metric): self.dimension_values = [Value(x) for x in dimensions]; self.metric_values = [Value(str(metric))]
            class Request:
                def __init__(self, **kw): self.__dict__.update(kw)
            class Client:
                @classmethod
                def from_service_account_info(cls, info):
                    seen['info'] = info
                    return cls()
                def run_report(self, request):
                    dim = request.dimensions[0].name
                    entries = {'pagePath': Row(['/tools/chinese-exam/'], 3), 'eventName': Row(['tool_generate'], 2), 'sessionSource': Row(['facebook', 'social', '202701_fb004_candidate', 'fb004_body'], 4)}
                    return types.SimpleNamespace(rows=[entries[dim]], row_count=1, metadata=None)
            with mock.patch.dict(sys.modules, self.ga_sdk(Client, Request)):
                result = c.fetch_ga4_daily('2026-12-25', {'GOOGLE_APPLICATION_CREDENTIALS': str(p), 'GA4_PROPERTY_ID': '123'})
            self.assertEqual(result['status'], 'OK')
            self.assertEqual(seen['info']['type'], 'service_account')
    def test_insights_missing_is_unknown(self):
        rows=iter([{'followers_count':1},{'data':[{'id':'1_2'}]}, {'data':[]}])
        result=c.fetch_facebook_daily('2026-12-25',lambda u, headers, timeout:next(rows),{'FB_ACCESS_TOKEN':'a','FB_PAGE_ID':'1'})
        self.assertIsNone(result['clicks_7d']); self.assertIsNone(result['views_7d'])
    def test_insights_auth_reaches_top_level(self):
        for status, code in ((401, None), (403, None), (400, 190), (200, 10)):
            with self.subTest(status=status, code=code):
                rows = iter([{'followers_count': 1}, {'data': [{'id': '1_2'}]}])

                def get(url, headers, timeout):
                    if '/insights?' not in url:
                        return next(rows)
                    body = {'error': {'code': code}}
                    if status == 200:
                        return body
                    raise HTTPError(url, status, 'private', {}, io.BytesIO(json.dumps(body).encode()))

                result = c.fetch_facebook_daily('2026-12-25', get, {'FB_ACCESS_TOKEN': 'a', 'FB_PAGE_ID': '1'})
                self.assertEqual(result['status'], 'AUTH_ERROR')
                self.assertEqual(result['insights_status'], 'AUTH_ERROR')
                self.assertEqual(result.get('http_status'), 403 if status == 200 else status)
                self.assertEqual(result.get('meta_error_code'), code)
                self.assertEqual(result['followers'], 1)
                self.assertIsNone(result['views_7d'])
    def test_ga_live_mock(self):
        import types
        class Value:
            def __init__(self,value): self.value=value
        class Row:
            def __init__(self,dimensions,metric): self.dimension_values=[Value(x) for x in dimensions]; self.metric_values=[Value(str(metric))]
        class Request:
            def __init__(self, **kw): self.__dict__.update(kw)
        class Client:
            @classmethod
            def from_service_account_file(cls,path): return cls()
            def run_report(self,request):
                dim=request.dimensions[0].name
                entries={'pagePath':Row(['/tools/chinese-exam/'],3),'eventName':Row(['tool_generate'],2),'sessionSource':Row(['facebook','social','202701_fb004_candidate','fb004_body'],4)}
                return types.SimpleNamespace(rows=[entries[dim]],row_count=1,metadata=None)
        with mock.patch.dict(sys.modules, self.ga_sdk(Client, Request)):
            result = c.fetch_ga4_daily('2026-12-25', self.ga_credentials())
        self.assertEqual(result['status'],'OK'); self.assertEqual(result['data']['tool_generate_7d'],2); self.assertEqual(result['data']['attribution_yesterday'][0]['sessions'],4)
    def test_pagination_fails_closed(self):
        r=c.fetch_facebook_daily('2026-12-25',lambda u, headers, timeout: {'data':[], 'paging':{'next':'private'}} if '/posts?' in u else {},{'FB_ACCESS_TOKEN':'a','FB_PAGE_ID':'1'})
        self.assertEqual(r['status'],'API_ERROR')

class Brief(unittest.TestCase):
    def test_markdown_metrics_and_no_corruption(self):
        providers = b.synthetic(None)
        providers['facebook'] = {'status':'OK', 'followers':9, 'posts_7d':2, 'engagement_7d':7, 'insights_status':'AUTH_ERROR'}
        providers['threads'] = {'status':'OK', 'posts_7d':3}
        providers['ga4'] = {'status':'OK', 'data':{'views_yesterday':{'/tools/chinese-exam/':5},'tool_generate_yesterday':4,'tool_generate_7d':6}}
        text = b.markdown(b.build(date(2026,12,25), providers, 'live'))
        self.assertIn('追蹤者快照：9', text)
        self.assertIn('/tools/chinese-exam/: 5', text)
        self.assertIn('Insights 狀態：AUTH_ERROR', text)
        self.assertIn('有效可延續：WAIT_DATA', text)
        self.assertNotIn('?????', text)
    def test_numeric_identifier_does_not_corrupt_json(self):
        with tempfile.TemporaryDirectory() as d, mock.patch.dict(os.environ, {'FB_PAGE_ID':'1','GA4_PROPERTY_ID':'2'}, clear=True):
            self.assertEqual(b.main(['--date','2026-12-25','--mode','offline','--out-dir',d]),0)
            parsed = json.loads((Path(d)/'daily-brief-2026-12-25.json').read_text(encoding='utf-8'))
            self.assertEqual(parsed['brief_date'], '2026-12-25')
    def test_git_admin_denied(self):
        with self.assertRaises(ValueError): b.safe_dest(Path(tempfile.gettempdir())/'.git'/'worktrees'/'x','live',False)
    def test_scheduler_status_hides_raw_output(self):
        result = mock.Mock(returncode=0, stdout=b'secret', stderr=b'secret')
        with mock.patch.object(sched.subprocess, 'run', return_value=result), mock.patch('sys.stdout',new_callable=io.StringIO) as output:
            self.assertEqual(sched.main(['--status']),0)
            self.assertNotIn('secret', output.getvalue())
    def test_offline_e2e(self):
        with tempfile.TemporaryDirectory() as d:
            fixture=Path(d)/'f.json'; fixture.write_text('{"facebook":{"followers":4}}',encoding='utf-8')
            self.assertEqual(b.main(['--date','2026-12-25','--mode','offline','--fixture',str(fixture),'--out-dir',d]),0)
            data=json.loads((Path(d)/'daily-brief-2026-12-25.json').read_text(encoding='utf-8')); self.assertEqual(data['data_class'],'SYNTHETIC'); self.assertEqual(len(data['topics']),5)
            self.assertIn('WAIT_OWNER_APPROVAL',(Path(d)/'daily-brief-2026-12-25.md').read_text(encoding='utf-8'))
    def test_live_missing_e2e(self):
        with tempfile.TemporaryDirectory() as d, mock.patch.dict(os.environ,{},clear=True):
            self.assertEqual(b.main(['--date','2026-12-25','--out-dir',d]),0)
            data=json.loads((Path(d)/'daily-brief-2026-12-25.json').read_text(encoding='utf-8')); self.assertEqual(data['provider_statuses']['ga4']['status'],'WAIT_OWNER_CREDENTIALS')
    def test_hold_start(self): self.assertEqual(b.build(date(2026,12,25),b.synthetic(None),'offline')['channel']['large_groups'],'HOLD')
    def test_hold_end(self): self.assertEqual(b.build(date(2026,12,31),b.synthetic(None),'offline')['channel']['large_groups'],'HOLD')
    def test_hold_release(self): self.assertEqual(b.build(date(2027,1,2),b.synthetic(None),'offline')['channel']['large_groups'],'WAIT_OWNER_APPROVAL')
    def test_live_repo_denied(self):
        with self.assertRaises(ValueError): b.safe_dest(b.ROOT/'tmp','live',True)
    def test_offline_repo_requires_explicit_opt_in(self):
        for relative in ('__pycache__/temp', 'tmp', '.git', 'tmp/../briefs'):
            with self.subTest(relative=relative):
                with self.assertRaises(ValueError):
                    b.safe_dest(b.ROOT / relative, 'offline', False)
        self.assertEqual(b.safe_dest(b.ROOT / 'tmp', 'offline', True), b.ROOT / 'tmp')

    def test_scheduler_uses_system_executable_for_all_operations(self):
        for env, root in (({'SystemRoot': r'D:\Windows'}, r'D:\Windows'), ({'SystemRoot': ''}, r'C:\Windows'), ({}, r'C:\Windows')):
            for flag, operation in (('--apply', '/Create'), ('--remove', '/Delete'), ('--status', '/Query')):
                with self.subTest(env=env, flag=flag), mock.patch.dict(os.environ, env, clear=True), \
                        mock.patch.object(sched.Path, 'home', return_value=Path(r'C:\Users\test')), \
                        mock.patch.object(sched.subprocess, 'run', return_value=mock.Mock(returncode=0)) as run, \
                        mock.patch('sys.stdout', new_callable=io.StringIO):
                    self.assertEqual(sched.main([flag]), 0)
                    self.assertEqual(run.call_args.args[0][:2], [str(Path(root) / 'System32' / 'schtasks.exe'), operation])
    def test_product_denied(self):
        with self.assertRaises(ValueError): b.safe_dest(b.ROOT/'edu-hub'/'x','offline',True)
    def test_fixture_unknown_denied(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/'f'; p.write_text('{"private":"x"}',encoding='utf-8')
            with self.assertRaises(ValueError): b.synthetic(p)
    def test_dry_run_no_process(self):
        with mock.patch.object(sched.subprocess,'run') as run, mock.patch('sys.stdout',new_callable=io.StringIO):
            self.assertEqual(sched.main([]),0); run.assert_not_called()
    def test_auth_mapping(self):
        p=b.synthetic(None); p['facebook']={'status':'AUTH_ERROR'}
        v=b.build(date(2026,12,25),p,'offline')['provider_statuses']['facebook']; self.assertEqual((v['status'],v['raw_status']),('WAIT_OWNER_AUTH','AUTH_ERROR'))
if __name__ == '__main__': unittest.main()
