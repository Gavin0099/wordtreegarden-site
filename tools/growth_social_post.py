"""P1/P2 concepts: Hao0321/claude-skill-social-post v2.6.1 (MIT); original implementation."""
import hashlib
import json
import re
import unicodedata
from difflib import SequenceMatcher

from tools import utm_registry
from tools.growth_topic_radar import _unsafe, _valid_evidence

VOICE_VERSION = 'wtg-voice-v1.0'
BAIT = re.compile(r'留言\s*\+\s*1|抽獎|私訊領取|保證滿分', re.I)
LINK = re.compile(r'https?\s*://|www\.|\b[a-z0-9-]+\.[a-z]{2,}\b', re.I)


def _digest(draft):
    payload = {key: draft.get(key) for key in ('voice_version', 'source_topic_key', 'channel', 'body', 'verified_url', 'author_id')}
    return hashlib.sha256(json.dumps(payload, ensure_ascii=False, sort_keys=True, separators=(',', ':')).encode()).hexdigest()


def _failure(reason):
    return {'status': 'NOT_READY', 'reason': reason, 'publish_performed': False}


def _registered_url(campaign, content, route_key):
    registry = json.loads(utm_registry.REGISTRY.read_text(encoding='utf-8'))
    paths = [path for path, key in registry['route_keys'].items() if key == route_key and '<' not in path]
    if len(paths) != 1:
        raise ValueError('invalid route')
    path = paths[0]
    campaign_meta = next((c for c in registry.get('campaigns', []) if c.get('utm_campaign') == campaign), None)
    if campaign_meta is None or campaign_meta.get('historical_only') or campaign_meta.get('exclude_from_reports'):
        raise ValueError('unregistered or non-reusable campaign')
    campaign_posts = [post for post in registry['posts'] if post['utm_campaign'] == campaign]
    if campaign_posts:
        matches = [
            post for post in campaign_posts
            if post['variant'] == content
            and post['landing'] == path
            and post['utm_source'] == 'facebook'
            and post['utm_medium'] == 'social'
            and post.get('status') == 'draft'
        ]
        if len(matches) != 1:
            raise ValueError('unregistered post')
        medium = matches[0]['utm_medium']
    else:
        medium = 'social'
    return utm_registry.candidate(registry, path, 'facebook', medium, campaign, content)


def build_channel_drafts(topic, *, fb_body, threads_body, utm_campaign=None, utm_content=None, route_key=None, threads_utm_allowed=False, author_id='growth-agent', used_campaigns=None):
    """Build drafts; the flag cannot enable a currently unregistered Threads channel."""
    if not isinstance(author_id, str) or not author_id.strip():
        return _failure('INVALID_AUTHOR')
    clean_author = author_id.strip()
    if not _valid_evidence(topic):
        return _failure('INVALID_EVIDENCE')
    if any(not isinstance(body, str) or not body.strip() or _unsafe(body) or BAIT.search(unicodedata.normalize('NFKC', body)) for body in (fb_body, threads_body)):
        return _failure('UNSAFE_CONTENT')
    normalized = [re.sub(r'\W+', '', unicodedata.normalize('NFKC', body), flags=re.UNICODE).casefold() for body in (fb_body, threads_body)]
    a, b = normalized
    if len(threads_body) > 500 or not a or not b or a == b or SequenceMatcher(None, a, b).ratio() >= 0.8 or (min(len(a), len(b)) >= 20 and (a in b or b in a)):
        return _failure('DUPLICATE_CROSS_PLATFORM_COPY')
    if any(LINK.search(unicodedata.normalize('NFKC', body)) for body in (fb_body, threads_body)):
        return _failure('THREADS_BODY_LINK' if LINK.search(unicodedata.normalize('NFKC', threads_body)) else 'FACEBOOK_BODY_LINK')
    url = None
    args = (utm_campaign, utm_content, route_key)
    if any(value is not None for value in args):
        if not all(isinstance(value, str) and value for value in args):
            return _failure('UNREGISTERED_POST')
        if used_campaigns is not None and utm_campaign in used_campaigns:
            return _failure('DUPLICATE_CAMPAIGN')
        try:
            url = _registered_url(*args)
        except (OSError, ValueError, KeyError, TypeError, AttributeError):
            return _failure('UNREGISTERED_POST')
        if used_campaigns is not None:
            used_campaigns.add(utm_campaign)
    drafts = []
    for channel, body, link in (('facebook', fb_body, url), ('threads', threads_body, None)):
        draft = {'voice_version': VOICE_VERSION, 'source_topic_key': topic['topic_key'], 'channel': channel,
                 'body': body, 'verified_url': link, 'author_id': clean_author, 'review_status': 'PENDING_REVIEW',
                 'publish_performed': False, 'link_mode': 'registered_candidate' if link else 'no_link'}
        draft['draft_sha256'] = _digest(draft)
        drafts.append(draft)
    return {'status': 'PENDING_REVIEW', 'drafts': drafts, 'publish_performed': False}


def verify_review_validity(draft, review_record):
    try:
        if not isinstance(draft, dict) or not isinstance(review_record, dict) or _digest(draft) != draft['draft_sha256'] or review_record.get('reviewed_sha256') != draft['draft_sha256']:
            return {'valid': False, 'reason': 'INVALIDATED_BY_EDIT'}
        draft_author = draft.get('author_id')
        claimed_author = review_record.get('author_id')
        reviewer = review_record.get('reviewer_id')
        bad = {'unknown', 'untrusted', 'none', 'anonymous'}
        if not isinstance(draft_author, str) or not draft_author.strip() or draft_author.strip().casefold() in bad:
            return {'valid': False, 'reason': 'NON_INDEPENDENT_REVIEWER'}
        if claimed_author is not None and (not isinstance(claimed_author, str) or claimed_author.strip().casefold() != draft_author.strip().casefold()):
            return {'valid': False, 'reason': 'AUTHOR_MISMATCH'}
        if not isinstance(reviewer, str) or not reviewer.strip() or reviewer.strip().casefold() in bad or draft_author.strip().casefold() == reviewer.strip().casefold():
            return {'valid': False, 'reason': 'NON_INDEPENDENT_REVIEWER'}
        return {'valid': True, 'reason': None}
    except (KeyError, TypeError, ValueError):
        return {'valid': False, 'reason': 'INVALIDATED_BY_EDIT'}
