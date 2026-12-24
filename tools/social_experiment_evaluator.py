"""離線檢查四組社群草稿；PASS 只代表輸入驗證成功。"""
import argparse
import copy
import json
import math
import re
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

try:
    from tools import utm_registry as utm
except ModuleNotFoundError:
    import utm_registry as utm

ROOT = Path(__file__).resolve().parents[1]
FIXTURE = ROOT / 'tests/fixtures/social_experiment_fixtures.json'
BAIT = re.compile(r'(?:回覆|留言).{0,8}(?:\+\s*1|拿連結|抽獎|領取)|(?:標記|tag).{0,8}(?:好友|朋友)|私訊.{0,8}(?:領取|拿連結)|(留言.{0,8}(抽獎|領取|送|\+1)|按讚.{0,8}(抽獎|送|分享)|分享.{0,8}(抽獎|送)|tag.{0,8}(好友|朋友)|假留言|假讚)', re.I)
LINK = re.compile(r'(?i)(?:[a-z][a-z0-9+.-]*://|www\.|\[[^]\n]+\]\([^)\n]+\)|(?<![\w@-])(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,63}(?![\w-]))')
METRICS = {'unique_reach', 'views', 'non_follower_reach', 'shares', 'saves', 'watch_time', 'sessions', 'valid_uses', 'cost'}
MIN_REACH = 100
MIN_SESSIONS = 20


def check(ok, message, field='input'):
    if not ok:
        raise InputError(field)


class InputError(ValueError):
    def __init__(self, field):
        self.field = field


def moment(value, field):
    try:
        d = datetime.fromisoformat(value.replace('Z', '+00:00'))
        if d.tzinfo is None or d.utcoffset() is None:
            raise ValueError()
        return d
    except (ValueError, TypeError, AttributeError, OverflowError):
        raise InputError(field) from None


def evaluate_window(arms, days, as_of, comparable_time):
    reasons = []
    values = []
    evidence = []
    for arm in arms:
        pub = arm['published_at']
        row = arm['windows'].get('D' + str(days))
        if pub is None or row is None:
            reasons.append('發布時間或來源資料 UNKNOWN')
            continue
        start = moment(pub, 'published_at')
        try:
            end = start + timedelta(days=days)
        except OverflowError:
            raise InputError('published_at') from None
        check(moment(row['start'], 'start') == start and moment(row['end'], 'end') == end, '觀察窗起訖不符', 'windows')
        metrics = row['metrics']
        check(set(metrics) <= METRICS, '非 canonical 指標', 'metrics')
        check(row.get('reach_metric') in (None, 'unique_reach'), 'views 不可代替 unique_reach', 'reach_metric')
        event = 'reading_complete' if arm['landing'] == '/reading/library/' else 'tool_generate'
        check(row.get('event') == event, '有效事件不符', 'event')
        for key, value in metrics.items():
            check(value is None or (type(value) in (int, float) and math.isfinite(value) and value >= 0 and
                  (key in {'watch_time', 'cost'} or type(value) is int)), '指標數值無效', 'metrics')
        reach = metrics.get('unique_reach')
        non_followers = metrics.get('non_follower_reach')
        if reach is not None and non_followers is not None:
            check(non_followers <= reach, '非粉絲觸及不得大於總觸及', 'non_follower_reach')
        if as_of < end:
            reasons.append('觀察窗尚未成熟')
            continue
        if arm['contamination'] is not False:
            reasons.append('比較污染或狀態 UNKNOWN')
        if arm['actual_url'] == 'UNKNOWN':
            reasons.append('實際 URL UNKNOWN')
        if not comparable_time:
            reasons.append('發布時段不可比')
        if row.get('source_complete') is not True:
            reasons.append('來源未齊 UNKNOWN')
        if row.get('deduplication') != 'one_success_per_session':
            reasons.append('有效使用去重 UNKNOWN')
        if row.get('reach_metric') != 'unique_reach':
            reasons.append('觸及來源 UNKNOWN')
        sessions = metrics.get('sessions')
        uses = metrics.get('valid_uses')
        if reach is None or sessions is None or uses is None:
            reasons.append('必要指標 UNKNOWN')
            continue
        check(uses <= sessions, '有效使用不得大於 sessions', 'valid_uses')
        if reach == 0 or sessions == 0:
            reasons.append('零分母')
            continue
        if reach < MIN_REACH or sessions < MIN_SESSIONS:
            reasons.append('樣本不足')
            continue
        values.append(uses * 1000 / reach)
        evidence.append({'placement': arm['placement'], 'start': row['start'], 'end': row['end'],
                         'event': row['event'], 'metrics': metrics, 'valid_use_rate': round(uses / sessions, 4)})
    if reasons or len(values) != 2:
        return {'status': 'INCONCLUSIVE', 'reasons': sorted(set(reasons))}
    result = {'status': 'COMPARABLE', 'evidence': evidence}
    if days != 1:
        result['direction'] = 'body' if values[0] > values[1] else 'comment' if values[1] > values[0] else 'tie'
        result['body_per_1000'] = round(values[0], 4)
        result['comment_per_1000'] = round(values[1], 4)
    return result


def evaluate(data, registry):
    as_of = moment(data['as_of'], 'as_of')
    pairs = data['pairs']
    check(isinstance(pairs, list) and len(pairs) == 4, '必須恰有四組', 'pairs')
    overlay = copy.deepcopy(registry)
    campaigns = {c['utm_campaign']: c for c in registry['campaigns']}
    registered = {p['variant']: p for p in registry['posts']}
    ids, variants, pair_ids, pair_campaigns = set(), set(), set(), set()
    results = []
    for pair in sorted(pairs, key=lambda p: p['pair_id']):
        pid = pair['pair_id']
        utm.token(pid, utm.CONTENT)
        check(pid not in pair_ids, '重複組別', 'pair_id')
        pair_ids.add(pid)
        arms = pair['arms']
        check(isinstance(arms, list) and len(arms) == 2 and {a['placement'] for a in arms} == {'body', 'comment'}, '每組必須有兩個位置', 'arms')
        a, b = sorted(arms, key=lambda x: x['placement'])
        for k in ('topic', 'landing', 'format', 'audience', 'creative', 'cta', 'copy', 'campaign'):
            check(a[k] == b[k] and isinstance(a[k], str) and bool(a[k].strip()), '配對變因不一致', k)
        check(a['comment'] == '' and b['comment'] == '', '首則留言不得新增主文未有的文案', 'comment')
        check(a['campaign'] not in pair_campaigns, '跨組 campaign 重複', 'campaign')
        pair_campaigns.add(a['campaign'])
        for arm in (a, b):
            if arm['published_at'] is not None:
                moment(arm['published_at'], 'published_at')
            for window_name in ('D1', 'D7', 'D28'):
                window = arm['windows'].get(window_name)
                if window is None:
                    continue
                for date_field in ('start', 'end'):
                    if date_field in window:
                        moment(window[date_field], date_field)
            for field in ('post_id', 'variant'):
                utm.token(arm[field], utm.CONTENT)
            check(arm['post_id'] not in ids and arm['variant'] not in variants, '重複 ID 或 variant', 'post_id')
            ids.add(arm['post_id'])
            variants.add(arm['variant'])
            check(arm['variant'].endswith('_' + arm['placement']), 'variant 位置不符', 'variant')
            text = [arm['copy'], arm['cta'], arm['comment']] + arm['replies']
            check(all(isinstance(x, str) and not BAIT.search(x) for x in text), '疑似互動誘餌', 'text')
            check(all(not LINK.search(x) for x in text), '文案包含額外連結', 'text')
            check(arm['body_url'] == (arm['url'] if arm['placement'] == 'body' else None) and
                  arm['first_comment_url'] == (arm['url'] if arm['placement'] == 'comment' else None), '連結位置不符', 'url')
            check(arm['fake_engagement'] is False, '假留言／假讚來源未排除', 'fake_engagement')
            camp = arm['campaign']
            utm.token(camp, utm.CAMPAIGN)
            check(not campaigns.get(camp, {}).get('exclude_from_reports', False), '排除的 campaign', 'campaign')
            meta = dict(post_id=arm['post_id'], variant=arm['variant'], status='draft', actual_url='UNKNOWN', parameters='candidate', utm_source='facebook', utm_medium='social', utm_campaign=camp, landing=arm['landing'])
            old = registered.get(arm['variant'])
            if old:
                check(old == meta, '登記內容不符', 'variant')
            else:
                check(not any(p['post_id'] == arm['post_id'] for p in registry['posts']), 'post ID 已登記', 'post_id')
                check(camp not in campaigns, '新候選不得覆蓋既有 campaign', 'campaign')
                if not any(c['utm_campaign'] == camp for c in overlay['campaigns']):
                    overlay['campaigns'].append({'utm_campaign': camp, 'topic': arm['topic'], 'doc': None, 'links': []})
                overlay['posts'].append(meta)
            expected = utm.candidate(overlay, arm['landing'], 'facebook', 'social', camp, arm['variant'])
            check(arm['url'] == expected, '候選 URL 不符', 'url')
            utm.check_url(overlay, arm['url'], post=meta)
            check(arm['actual_url'] == 'UNKNOWN' or isinstance(arm['actual_url'], str), '實際 URL 無效', 'actual_url')
            if arm['actual_url'] != 'UNKNOWN':
                utm.check_url(overlay, arm['actual_url'], post=meta)
        window_results = {}
        if a['published_at'] is not None and b['published_at'] is not None:
            pa = moment(a['published_at'], 'published_at').astimezone(timezone(timedelta(hours=8)))
            pb = moment(b['published_at'], 'published_at').astimezone(timezone(timedelta(hours=8)))
            if (pa.weekday() not in (2, 6) or pb.weekday() != pa.weekday() or
                    pa.hour != 20 or pb.hour != 20 or pa.minute != 30 or pb.minute != 30 or
                    abs(pa - pb) != timedelta(days=7)):
                comparable_time = False
            else:
                comparable_time = True
        else:
            comparable_time = False
        for days in (1, 7, 28):
            window_results['D' + str(days)] = evaluate_window((a, b), days, as_of, comparable_time)
        results.append({'pair_id': pid, 'windows': window_results})
    final = [r['windows']['D28'] for r in results]
    directions = [x.get('direction') for x in final]
    winner = next((d for d in ('body', 'comment') if directions.count(d) >= 3 and ('comment' if d == 'body' else 'body') not in directions), None)
    decision = ('下一輪候選: ' + winner) if all(x['status'] == 'COMPARABLE' for x in final) and winner else 'INCONCLUSIVE'
    return {'status': 'PASS', 'meaning': '輸入驗證通過，非成效證明', 'as_of': data['as_of'], 'pairs': results, 'decision': decision}


class SafeParser(argparse.ArgumentParser):
    def error(self, message):
        self.exit(2, json.dumps({'status': 'ERROR', 'error': 'INVALID_INPUT', 'field': 'arguments'}) + '\n')


def main():
    p = SafeParser(description=__doc__)
    source = p.add_mutually_exclusive_group(required=True)
    source.add_argument('--dry-run', action='store_true')
    source.add_argument('--input')
    p.add_argument('--format', choices=('json', 'markdown'), default='markdown')
    args = p.parse_args()
    try:
        if args.dry_run:
            raw = FIXTURE.read_text(encoding='utf-8')
        elif args.input == '-':
            raw = sys.stdin.read()
        else:
            raw = Path(args.input).read_text(encoding='utf-8')
        data = json.loads(raw)
        registry = json.loads(utm.REGISTRY.read_text(encoding='utf-8'))
        utm.validate(registry)
        report = evaluate(data, registry)
        if args.format == 'json':
            print(json.dumps(report, ensure_ascii=False, sort_keys=True, indent=2))
        else:
            print('# 社群實驗離線報告\n\nPASS：輸入驗證通過，非成效證明。\n\n截至：' + report['as_of'])
            for row in report['pairs']:
                print('\n## ' + row['pair_id'])
                for name, result in row['windows'].items():
                    if result['status'] == 'INCONCLUSIVE':
                        detail = '、'.join(result.get('reasons', []))
                    elif name == 'D1':
                        detail = '資料齊；詳細分子分母見 JSON'
                    else:
                        detail = '方向：' + result['direction'] + '；詳細分子分母見 JSON'
                    print('- ' + name + '：' + result['status'] + '；' + detail)
            print('\n最終決策：' + report['decision'])
        return 0
    except (ValueError, KeyError, TypeError, AttributeError, OSError, OverflowError, RecursionError) as e:
        field = e.field if isinstance(e, InputError) else 'input'
        print(json.dumps({'status': 'ERROR', 'error': 'INVALID_INPUT', 'field': field}, sort_keys=True), file=sys.stderr)
        return 1


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    sys.stderr.reconfigure(encoding='utf-8')
    sys.exit(main())
