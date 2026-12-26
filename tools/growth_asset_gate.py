"""Offline asset and proposed reel decisions."""
import re


def evaluate_card_asset(asset):
    valid = (isinstance(asset, dict) and asset.get('language') in ('zh-Hant', 'zh-TW', 'Traditional Chinese', '繁體中文')
             and type(asset.get('width')) is int and asset['width'] == 1080
             and type(asset.get('height')) is int and asset['height'] in (1080, 1350)
             and isinstance(asset.get('sha256'), str) and bool(re.fullmatch(r'[0-9a-fA-F]{64}', asset['sha256']))
             and type(asset.get('reused_existing')) is bool)
    if not valid:
        return {'status': 'INVALID_ASSET', 'encourage_reuse': True}
    rights = asset.get('rights_status')
    return {'status': 'READY' if rights == 'APPROVED' else 'WAIT_OWNER_RIGHTS', 'encourage_reuse': True}


def evaluate_reel_decision(proposal):
    proposal = proposal if isinstance(proposal, dict) else {}
    ready = proposal.get('has_mature_evidence') is True and proposal.get('credits_approved') is True
    return {'decision': 'READY' if ready else 'WAIT_EVIDENCE',
            'allow_video_generation': ready, 'estimated_credits_spent': 0,
            'storyboard': proposal.get('storyboard'), 'projected_cost': proposal.get('projected_cost')}
