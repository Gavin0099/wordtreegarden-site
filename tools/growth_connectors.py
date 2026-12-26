"""Read-only, aggregate-only growth connectors. No API text or identifiers escape."""
import json, os, re
from datetime import date, datetime, time, timedelta, timezone
from pathlib import Path
from urllib.parse import quote, quote_plus, urlencode
from urllib.request import build_opener, HTTPRedirectHandler, Request
from urllib.error import HTTPError

TOPICS = ('國小國字', '國小英文', '親子閱讀')
ROUTES = ('/tools/chinese-worksheet/', '/tools/chinese-exam/', '/tools/english-dictation/', '/tools/english-spelling/', '/tools/english-flashcards/', '/tools/english-story-exam/', '/tools/math-exam/')
SOURCES = ('facebook', 'line', 'line_openchat', 'site_share', 'teacher', 'print', 'ios_app')
MEDIUMS = ('social', 'group', 'community', 'share_button', 'referral', 'qr', 'app')
CAMPAIGNS = ('202701_lesson_worksheet','202701_zhuyin_exam','202701_dictation_review','202612_reel_candidate','202612_english_candidate','202701_fb004_candidate','202701_geg_paper','share','teacher_share','worksheet_footer','app_link')
CONTENTS = ('home','resources','app','reading','reading_library','chinese_worksheet','chinese_exam','english_dictation','english_spelling','english_flashcards','english_story_exam','math_exam','fb004_body','fb004_comment','reel02','english_fb','geg01','zh_worksheet','zh_exam','en_dictation','en_spelling','en_cards','settings')

def redact_secrets(text, secrets):
    text = str(text)
    for secret in sorted((str(s) for s in secrets if s), key=len, reverse=True):
        for value in {secret, quote(secret, safe=''), quote_plus(secret, safe='')}:
            text = text.replace(value, '[REDACTED]')
    return re.sub(r'(?i)((?:access_)?token(?:=|%3d))[^&\s]+', r'\1[REDACTED]', text)

def _count(v):
    return v if type(v) is int and 0 <= v <= 10**12 else None

class _NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None

USER_AGENT = 'WordtreeGarden-Growth-ReadOnly/1.0'

def _clean_env(env, key):
    return re.sub(r'[\x00-\x1f\x7f\ufeff]', '', env.get(key) or '').strip()

def _request(url, http_get):
    headers = {'Accept': 'application/json', 'User-Agent': USER_AGENT}
    if http_get:
        result = http_get(url, headers, 20)
        if isinstance(result, dict): return result
        return json.loads(result.read().decode('utf-8'))
    with build_opener(_NoRedirect()).open(Request(url, headers=headers, method='GET'), timeout=20) as response:
        return json.load(response)

META_AUTH_CODES = (190, 102, 10, 200)

def _meta_error_code(data):
    error = data.get('error') if isinstance(data, dict) else None
    code = error.get('code') if isinstance(error, dict) else None
    return code if type(code) is int and 0 <= code <= 10**6 else None

def _is_meta_auth_error(data):
    return _meta_error_code(data) in META_AUTH_CODES

def _error(exc):
    raw_http = getattr(exc, 'code', None)
    http_status = raw_http if type(raw_http) is int and 100 <= raw_http <= 599 else None
    meta_code = getattr(exc, 'meta_error_code', None)
    code = http_status
    if isinstance(exc, HTTPError) and exc.fp is not None:
        try:
            body = json.load(exc)
            parsed = _meta_error_code(body)
            if parsed is not None:
                meta_code = parsed
            if code not in (401, 403) and _is_meta_auth_error(body):
                code = 403
        except (OSError, ValueError, TypeError):
            pass
    out = {'status': 'AUTH_ERROR' if code in (401, 403) else 'API_ERROR'}
    if http_status is not None:
        out['http_status'] = http_status
    if type(meta_code) is int and 0 <= meta_code <= 10**6:
        out['meta_error_code'] = meta_code
    return out

def _get(base, path, params, get):
    data = _request(base + path + '?' + urlencode(params), get)
    if not isinstance(data, dict): raise ValueError()
    if 'error' in data:
        if _is_meta_auth_error(data):
            err = HTTPError('', 403, '', {}, None)
            err.meta_error_code = _meta_error_code(data)
            raise err
        raise ValueError()
    return data

def _window(day):
    end = datetime.combine(day, time.min, tzinfo=timezone(timedelta(hours=8)))
    return int((end - timedelta(days=7)).timestamp()), int(end.timestamp())

def fetch_facebook_daily(date_str, http_get=None, env=None):
    env = os.environ if env is None else env
    token = _clean_env(env, 'FB_ACCESS_TOKEN') or _clean_env(env, 'META_ACCESS_TOKEN')
    page = _clean_env(env, 'FB_PAGE_ID')
    if not token or not page: return {'status': 'WAIT_OWNER_CREDENTIALS'}
    try:
        end = date.fromisoformat(date_str)
        base = 'https://graph.facebook.com/v21.0/'
        params = {'access_token': token}
        p = _get(base, quote(page, safe=''), dict(params, fields='followers_count'), http_get)
        since, until = _window(end)
        posts = _get(base, quote(page, safe='') + '/posts', dict(params, fields='id,created_time', since=since, until=until, limit=100), http_get)
        if posts.get('paging', {}).get('next'): return {'status': 'API_ERROR'}
        rows = posts.get('data')
        if not isinstance(rows, list): raise ValueError()
        for row in rows:
            if not isinstance(row, dict): raise ValueError()
        post_metrics = []
        totals = {'post_clicks': 0, 'post_media_view': 0}
        engagement = 0
        insight_status = 'OK'
        insight_diag = {}
        for row in rows:
            post_id = row.get('id')
            if not isinstance(post_id, str) or not re.fullmatch(r'[0-9]+_[0-9]+', post_id):
                totals = dict.fromkeys(totals); engagement = None; insight_status = 'API_ERROR'; break
            try:
                insights = _get(base, post_id + '/insights', dict(params, metric='post_clicks,post_media_view,post_reactions_by_type_total', period='lifetime'), http_get)
                values = {x.get('name'): x.get('values', [{}])[-1].get('value') for x in insights.get('data', []) if isinstance(x, dict) and isinstance(x.get('values'), list) and x['values']}
                raw_reactions = values.get('post_reactions_by_type_total')
                reactions = sum(raw_reactions.values()) if isinstance(raw_reactions, dict) and all(_count(v) is not None for v in raw_reactions.values()) else None
                post_metrics.append({'clicks_lifetime': _count(values.get('post_clicks')), 'views_lifetime': _count(values.get('post_media_view')), 'reactions_lifetime': reactions})
                engagement = engagement + reactions if engagement is not None and reactions is not None else None
                for metric in totals:
                    n = _count(values.get(metric))
                    totals[metric] = totals[metric] + n if totals[metric] is not None and n is not None else None
            except Exception as exc:
                err = _error(exc)
                insight_status = err['status']
                insight_diag = {k: err[k] for k in ('http_status', 'meta_error_code') if k in err}
                totals = dict.fromkeys(totals); engagement = None; break
        if not rows: totals = dict.fromkeys(totals)
        status = 'AUTH_ERROR' if insight_status == 'AUTH_ERROR' else 'OK'
        return {'status': status, **insight_diag, 'followers': _count(p.get('followers_count')), 'posts_7d': len(rows), 'engagement_7d': engagement, 'clicks_7d': totals['post_clicks'], 'views_7d': totals['post_media_view'], 'posts': post_metrics, 'insights_status': insight_status, 'insights_window': 'lifetime_for_posts_published_7d'}
    except Exception as exc: return _error(exc)

def fetch_threads_daily(date_str, http_get=None, env=None):
    env = os.environ if env is None else env
    token = _clean_env(env, 'THREADS_ACCESS_TOKEN')
    uid = _clean_env(env, 'THREADS_USER_ID')
    if not token or not uid: return {'status': 'WAIT_OWNER_AUTH'}
    try:
        end = date.fromisoformat(date_str)
        base = 'https://graph.threads.net/v1.0/'
        common = {'access_token': token}
        since, until = _window(end)
        posts = _get(base, quote(uid, safe='') + '/threads', dict(common, fields='timestamp', since=since, until=until, limit=100), http_get)
        if posts.get('paging', {}).get('next') or not isinstance(posts.get('data'), list): raise ValueError()
        if (env.get('THREADS_KEYWORD_SEARCH_ENABLED') or 'true').strip().lower() == 'false':
            return {'status': 'OK', 'posts_7d': len(posts['data']), 'topic_counts': {}, 'keyword_search_status': 'DISABLED_BY_CONFIG'}
        configured = env.get('THREADS_TOPIC_QUERIES')
        requested = [x.strip() for x in configured.split(',')] if configured else list(TOPICS)
        if not requested or any(x not in TOPICS for x in requested): raise ValueError()
        signals = {}
        for topic in dict.fromkeys(requested):
            try:
                data = _get(base, 'keyword_search', dict(common, q=topic, search_type='TOP', fields='id', limit=100), http_get)
                signals[topic] = len(data['data']) if isinstance(data.get('data'), list) and not data.get('paging', {}).get('next') else None
            except HTTPError as exc:
                err = _error(exc)
                if err['status'] == 'AUTH_ERROR':
                    return {**err, 'posts_7d': len(posts['data']), 'topic_counts': signals}
                signals[topic] = None
            except Exception: signals[topic] = None
        return {'status': 'OK', 'posts_7d': len(posts['data']), 'topic_counts': signals}
    except Exception as exc: return _error(exc)

def sanitize_ga4(data):
    if not isinstance(data, dict) or set(data) - {'views_yesterday', 'views_7d', 'tool_generate_yesterday', 'tool_generate_7d', 'attribution', 'attribution_yesterday', 'attribution_7d'}: raise ValueError()
    result = {}
    for k in ('views_yesterday', 'views_7d'):
        value = data.get(k, {})
        if not isinstance(value, dict) or any(k not in ROUTES or _count(v) is None for k,v in value.items()): raise ValueError()
        result[k] = value
    for k in ('tool_generate_yesterday', 'tool_generate_7d'):
        value = data.get(k)
        if value is not None and _count(value) is None: raise ValueError()
        result[k] = value
    for key in ('attribution', 'attribution_yesterday', 'attribution_7d'):
        rows = data.get(key, [])
        if not isinstance(rows, list): raise ValueError()
        clean = []
        for row in rows:
            if not isinstance(row, dict) or not {'source', 'medium', 'sessions'} <= set(row) or set(row) - {'source','medium','sessions','campaign','content'}: raise ValueError()
            if row['source'] not in SOURCES or row['medium'] not in MEDIUMS or _count(row['sessions']) is None: raise ValueError()
            if 'campaign' in row and row['campaign'] not in CAMPAIGNS: raise ValueError()
            if 'content' in row and row['content'] not in CONTENTS: raise ValueError()
            clean.append(row)
        result[key] = clean
    return result

GA4_AUTH_REASONS = (
    'credentials_stat_error',
    'credentials_load_error',
    'permission_denied',
    'unauthenticated',
    'default_credentials_error',
    'refresh_error',
)

def _ga4_auth_reason(exc, api_permission_denied, api_unauthenticated, auth_default_creds, auth_refresh):
    if isinstance(exc, api_permission_denied):
        return 'permission_denied'
    if isinstance(exc, api_unauthenticated):
        return 'unauthenticated'
    if isinstance(exc, auth_default_creds):
        return 'default_credentials_error'
    if isinstance(exc, auth_refresh):
        return 'refresh_error'
    return 'credentials_load_error'

def fetch_ga4_daily(date_str, env=None, fallback_json_path=None):
    env = os.environ if env is None else env
    auth_errors = ()
    PermissionDenied = Unauthenticated = DefaultCredentialsError = RefreshError = ()
    try:
        end = date.fromisoformat(date_str)
        if fallback_json_path:
            with open(fallback_json_path, encoding='utf-8') as f: data = json.load(f)
            return {'status': 'OK', 'data': sanitize_ga4(data), 'source': 'local_aggregate'}
        credentials_path = _clean_env(env, 'GOOGLE_APPLICATION_CREDENTIALS')
        property_id = _clean_env(env, 'GA4_PROPERTY_ID')
        if not credentials_path or not property_id:
            return {'status': 'WAIT_OWNER_CREDENTIALS'}
        try:
            Path(credentials_path).stat()
        except FileNotFoundError:
            return {'status': 'WAIT_OWNER_CREDENTIALS'}
        except OSError:
            return {'status': 'AUTH_ERROR', 'auth_reason': 'credentials_stat_error'}
        try:
            from google.analytics.data_v1beta import BetaAnalyticsDataClient
            from google.analytics.data_v1beta.types import DateRange, Dimension, Metric, RunReportRequest
            from google.api_core.exceptions import PermissionDenied, Unauthenticated
            from google.auth.exceptions import DefaultCredentialsError, RefreshError
        except ImportError: return {'status': 'MISSING_DEPENDENCY', 'hint': 'pip install google-analytics-data'}
        auth_errors = (PermissionDenied, Unauthenticated, DefaultCredentialsError, RefreshError)
        try:
            raw_bytes = Path(credentials_path).read_bytes()
            if raw_bytes.startswith(b'\xef\xbb\xbf') and hasattr(BetaAnalyticsDataClient, 'from_service_account_info'):
                client = BetaAnalyticsDataClient.from_service_account_info(json.loads(raw_bytes.decode('utf-8-sig')))
            else:
                client = BetaAnalyticsDataClient.from_service_account_file(credentials_path)
        except FileNotFoundError:
            return {'status': 'WAIT_OWNER_CREDENTIALS'}
        except (OSError, ValueError):
            return {'status': 'AUTH_ERROR', 'auth_reason': 'credentials_load_error'}
        prop = 'properties/' + property_id
        def report(start, dims, metric):
            req = RunReportRequest(property=prop, date_ranges=[DateRange(start_date=start.isoformat(), end_date=(end-timedelta(days=1)).isoformat())], dimensions=[Dimension(name=x) for x in dims], metrics=[Metric(name=metric)], limit=10000)
            res = client.run_report(req)
            metadata = getattr(res, 'metadata', None)
            if metadata and (getattr(metadata, 'subject_to_thresholding', False) or getattr(metadata, 'data_loss_from_other_row', False) or getattr(metadata, 'sampling_metadatas', ())): raise ValueError()
            if getattr(res, 'row_count', len(res.rows)) > len(res.rows): raise ValueError()
            return [(tuple(v.value for v in row.dimension_values), int(row.metric_values[0].value)) for row in res.rows]
        output = {'attribution': []}
        for key, days in [('yesterday',1), ('7d',7)]:
            start = end-timedelta(days=days)
            output['views_'+key] = {d[0]: n for d,n in report(start, ['pagePath'], 'screenPageViews') if d[0] in ROUTES and _count(n) is not None}
            events = report(start, ['eventName'], 'eventCount')
            matches = [n for d,n in events if d[0] == 'tool_generate' and _count(n) is not None]
            output['tool_generate_'+key] = sum(matches) if matches else None
        for key, days in [('yesterday',1), ('7d',7)]:
            output['attribution_'+key] = []
            for d,n in report(end-timedelta(days=days), ['sessionSource','sessionMedium','sessionManualCampaignName','sessionManualAdContent'], 'sessions'):
                if d[0] in SOURCES and d[1] in MEDIUMS and d[2] in CAMPAIGNS and d[3] in CONTENTS and _count(n) is not None:
                    output['attribution_'+key].append({'source':d[0], 'medium':d[1], 'campaign':d[2], 'content':d[3], 'sessions':n})
        return {'status':'OK', 'data':sanitize_ga4(output), 'source':'live'}
    except auth_errors as exc:
        return {
            'status': 'AUTH_ERROR',
            'auth_reason': _ga4_auth_reason(exc, PermissionDenied, Unauthenticated, DefaultCredentialsError, RefreshError),
        }
    except Exception as exc: return _error(exc)
