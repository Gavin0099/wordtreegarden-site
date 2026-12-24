"""Generate a private, review-only daily growth brief."""
import argparse, json, os, subprocess, sys, tempfile
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
import growth_connectors as c
import utm_registry

ROOT = Path(__file__).resolve().parents[1]
PILLARS = ('免費資源', '家長學習方法', '功能展示')
TOPICS = ('國字練習紙：免費資源', '英文聽寫：免費資源', '親子共讀：家長學習方法', '複習安排：家長學習方法', '出卷示範：功能展示')

def safe_dest(path, mode, allow):
    p = Path(path).resolve()
    if any(part.lower() == '.git' for part in p.parts):
        raise ValueError('git administration destination forbidden')
    repos = [q for q in (p, *p.parents) if (q / '.git').exists()]
    if not repos: return p
    if not allow: raise ValueError('repository output requires --allow-in-repo')
    if mode != 'offline': raise ValueError('live output in a repository is forbidden')
    repo = repos[0]
    rel = p.relative_to(repo)
    if not rel.parts or any(x.lower() == '.git' for x in rel.parts): raise ValueError('unsafe repository destination')
    if repo != ROOT:
        if not any(part.lower() in ('tmp', 'temp', '.tmp', '.temp') for part in rel.parts): raise ValueError('repository output must be temporary')
        result = subprocess.run(['git','-C',str(repo),'check-ignore','-q','--',str(rel)], capture_output=True)
        if result.returncode != 0: raise ValueError('repository destination must be git-ignored')
    if repo == ROOT and rel.parts[0].lower() in {'edu-hub','deployment','dist','build','site','public','.git'}: raise ValueError('product or build destination forbidden')
    return p

def synthetic(path):
    if not path: return {'facebook': {'status':'WAIT_OWNER_CREDENTIALS'}, 'threads': {'status':'WAIT_OWNER_AUTH'}, 'ga4': {'status':'WAIT_OWNER_CREDENTIALS'}}
    data = json.loads(Path(path).read_text(encoding='utf-8'))
    if not isinstance(data, dict) or set(data) - {'facebook','threads','ga4'}: raise ValueError('invalid fixture')
    result = {}
    for provider in ('facebook','threads'):
        item = data.get(provider, {})
        keys = {'followers','posts_7d','engagement_7d','clicks_7d','views_7d'} if provider == 'facebook' else {'posts_7d','topic_counts'}
        if not isinstance(item, dict) or set(item) - keys: raise ValueError('invalid fixture')
        clean = {}
        for k,v in item.items():
            if k == 'topic_counts':
                if not isinstance(v,dict) or any(t not in c.TOPICS or c._count(n) is None for t,n in v.items()): raise ValueError('invalid fixture')
                clean[k] = v
            elif v is None or c._count(v) is not None: clean[k] = v
            else: raise ValueError('invalid fixture')
        result[provider] = {'status':'OK', **clean} if item else {'status':'WAIT_OWNER_CREDENTIALS' if provider == 'facebook' else 'WAIT_OWNER_AUTH'}
    result['ga4'] = {'status':'OK','data':c.sanitize_ga4(data['ga4'])} if 'ga4' in data else {'status':'WAIT_OWNER_CREDENTIALS'}
    return result

def build(day, providers, mode):
    registry = json.loads(utm_registry.REGISTRY.read_text(encoding='utf-8'))
    utm_registry.validate(registry)
    url = utm_registry.candidate(registry, '/tools/chinese-worksheet/', 'facebook', 'social', '202701_fb004_candidate', 'fb004_body')
    statuses = {k: {'status': 'WAIT_OWNER_AUTH' if v['status'] == 'AUTH_ERROR' else v['status'], 'raw_status': v['status'], **({'hint':v['hint']} if 'hint' in v else {})} for k,v in providers.items()}
    hold = date(2026,12,25) <= day <= date(2026,12,31)
    ga = providers['ga4'].get('data', {})
    thread_counts = providers['threads'].get('topic_counts', {})
    reasons = [f"國字相關搜尋訊號 {thread_counts.get('國小國字', 'WAIT_DATA')}；工具七日瀏覽 {ga.get('views_7d', {}).get('/tools/chinese-worksheet/', 'WAIT_DATA')}", f"英文相關搜尋訊號 {thread_counts.get('國小英文', 'WAIT_DATA')}", f"閱讀搜尋訊號 {thread_counts.get('親子閱讀', 'WAIT_DATA')}", '家長可從短時間複習開始；成效 WAIT_DATA', '以示範呈現步驟；成效 WAIT_DATA']
    fb_engagement = providers['facebook'].get('engagement_7d')
    ga_generate = ga.get('tool_generate_7d')
    direction = 'WAIT_DATA'
    if mode == 'live' and fb_engagement is not None and ga_generate is not None:
        direction = f'近七日貼文互動快照 {fb_engagement}，工具產生事件 {ga_generate}；兩者尚未建立歸因。'
    return {
        'brief_date': day.isoformat(),
        'metrics_through': (day - timedelta(days=1)).isoformat(),
        'data_class': 'SYNTHETIC' if mode == 'offline' else 'LIVE_AGGREGATE',
        'provider_statuses': statuses,
        'metrics': providers,
        'topics': [{'topic': t, 'reason': r} for t, r in zip(TOPICS, reasons)],
        'draft': {
            'post': '每天一點點，陪孩子輕鬆練習。免費練習紙可依需要使用。',
            'card': '選內容 → 產生 → 列印',
            'reel': '示範選擇內容與產生練習紙的步驟。',
            'candidate_utm': url,
            'status': 'WAIT_OWNER_APPROVAL',
        },
        'channel': {
            'large_groups': 'HOLD' if hold else 'WAIT_OWNER_APPROVAL',
            'page': '觀察與準備；發布須 owner 核准',
            'strategy': '週三、週日 20:30；確認社團規則與時區',
        },
        'history': {
            'observation': direction,
            'effective': 'WAIT_DATA',
            'not_worth_repeating': '待觀察',
            'reason': '缺少貼文至 UTM 的驗證連結與成熟可比較 D7 cohort；七日彙總不是 D7 cohort 或因果歸因。成熟 D7 請依既有週報流程檢視。',
        },
        'publish_performed': False,
        'write_api_called': False,
        'approval': 'WAIT_OWNER_APPROVAL',
    }

def markdown(b):
    def show(value):
        return 'WAIT_DATA' if value is None else str(value)

    sections = [f"# 每日成長簡報 {b['brief_date']}",
                f"資料截至 {b['metrics_through']}；{b['data_class']}。",
                '## 1. 資料來源與彙總']
    for name, status in b['provider_statuses'].items():
        hint = f"；{status['hint']}" if 'hint' in status else ''
        sections.append(f"- {name}: {status['status']} (raw: {status['raw_status']}){hint}")
    fb = b['metrics']['facebook']
    threads = b['metrics']['threads']
    ga = b['metrics']['ga4'].get('data', {})
    sections.append(f"- Facebook 追蹤者快照：{show(fb.get('followers'))}；七日內發布貼文：{show(fb.get('posts_7d'))}；互動快照：{show(fb.get('engagement_7d'))}。")
    sections.append(f"- 貼文 lifetime 點擊：{show(fb.get('clicks_7d'))}；觀看：{show(fb.get('views_7d'))}；Insights 狀態：{show(fb.get('insights_status'))}。")
    sections.append(f"- Threads 七日內發布：{show(threads.get('posts_7d'))}；關鍵字搜尋為執行時快照。")
    views = ga.get('views_yesterday', {})
    sections.append('- GA4 昨日工具瀏覽：' + (', '.join(f'{key}: {value}' for key, value in views.items()) if views else 'WAIT_DATA'))
    sections.append(f"- GA4 昨日 tool_generate：{show(ga.get('tool_generate_yesterday'))}；七日：{show(ga.get('tool_generate_7d'))}。")
    sections.append('## 2. 五個主題與理由')
    sections.extend(f"- {item['topic']}：{item['reason']}" for item in b['topics'])
    draft = b['draft']
    sections += ['## 3. 草稿與候選連結', f"- Post：{draft['post']}",
                 f"- 卡片：{draft['card']}", f"- Reel：{draft['reel']}",
                 f"- 候選 UTM：{draft['candidate_utm']}", '- WAIT_OWNER_APPROVAL',
                 '## 4. 通路與時間', f"- 大型社團：{b['channel']['large_groups']}",
                 f"- 粉絲專頁：{b['channel']['page']}", f"- {b['channel']['strategy']}",
                 '## 5. 歷史判斷', f"- 觀察：{b['history']['observation']}",
                 f"- 有效可延續：{b['history']['effective']}；不值得重做：{b['history']['not_worth_repeating']}",
                 f"- {b['history']['reason']}", '## 6. 人工核准',
                 '- WAIT_OWNER_APPROVAL；publish_performed=false；write_api_called=false。']
    return '\n'.join(sections) + '\n'

class Parser(argparse.ArgumentParser):
    def error(self, message): raise ValueError('invalid arguments')

def atomic_write(path, value):
    fd, temp = tempfile.mkstemp(prefix='.brief-', dir=path.parent)
    try:
        with os.fdopen(fd, 'w', encoding='utf-8', newline='\n') as f: f.write(value)
        os.replace(temp, path)
    finally:
        if os.path.exists(temp): os.unlink(temp)

def scrub_value(value, secrets):
    if isinstance(value, str):
        return c.redact_secrets(value, secrets)
    if isinstance(value, list):
        return [scrub_value(item, secrets) for item in value]
    if isinstance(value, dict):
        return {key: scrub_value(item, secrets) for key, item in value.items()}
    return value

def main(argv=None):
    try:
        p = Parser()
        p.add_argument('--date', default=datetime.now(timezone(timedelta(hours=8))).date().isoformat())
        p.add_argument('--out-dir', required=True)
        p.add_argument('--mode', choices=('live', 'offline'), default='live')
        p.add_argument('--fixture')
        p.add_argument('--stdout', action='store_true')
        p.add_argument('--allow-in-repo', action='store_true')
        a = p.parse_args(argv)
        day = date.fromisoformat(a.date)
        if day.isoformat() != a.date: raise ValueError('invalid date')
        if a.fixture and a.mode != 'offline': raise ValueError('fixture requires offline mode')
        out=safe_dest(a.out_dir,a.mode,a.allow_in_repo)
        providers = synthetic(a.fixture) if a.mode == 'offline' else {'facebook':c.fetch_facebook_daily(a.date), 'threads':c.fetch_threads_daily(a.date), 'ga4':c.fetch_ga4_daily(a.date)}
        brief = build(day, providers, a.mode)
        out.mkdir(parents=True, exist_ok=True)
        if safe_dest(out, a.mode, a.allow_in_repo) != out:
            raise ValueError('destination changed')
        secrets = [os.environ.get(k) for k in ('FB_ACCESS_TOKEN', 'META_ACCESS_TOKEN', 'THREADS_ACCESS_TOKEN')]
        brief = scrub_value(brief, secrets)
        serialized = c.redact_secrets(json.dumps(brief, ensure_ascii=False, indent=2) + '\n', [])
        if json.loads(serialized) != brief:
            raise ValueError('unsafe serialized output')
        md = c.redact_secrets(markdown(brief), secrets)
        atomic_write(out / ('daily-brief-' + a.date + '.json'), serialized)
        atomic_write(out / ('daily-brief-' + a.date + '.md'), md)
        if a.stdout: print(md)
        return 0
    except Exception:
        print('ERROR: invalid input, unsafe destination, or local file failure',file=sys.stderr); return 1
if __name__ == '__main__': sys.exit(main())
