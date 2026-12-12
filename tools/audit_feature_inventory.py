"""Independent source-anchor audit; does not claim feature acceptance.

Requires local, read-only source clones and emits no source content or private data.
"""
import argparse
import json
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PINS = {'zh': '8cfa9aec450e2a9290386214dda2f406b792a052',
        'en': 'f33e92e5b093db65f28e71561a53e7f738c7eabb'}
# Components are independently enumerated from the pinned App, not inferred
# from the parity manifest. Two are partial overlaps; four are separate rows.
ANCHORS = [
 ('AccountPanel', 'EN-013', 'subset'),
 ('LearningPlanWizard', 'EN-010', 'subset'),
 ('GardenExplorer', 'EN-017', 'separate'),
 ('ChildCollectionHub', 'EN-018', 'separate'),
 ('ParentProUpgradeModal', 'EN-019', 'separate'),
 ('AudioVoiceRecorder', 'EN-020', 'separate'),
]
ZH_PAGES = {'index.html': 'ZH-001', 'learning.html': 'ZH-008',
            'vocabulary.html': 'ZH-013', 'exam.html': 'ZH-015',
            'review.html': 'ZH-026', 'backup.html': 'ZH-023', 'sync.html': 'ZH-021'}


def show(repo, commit, path):
    return subprocess.check_output(['git', '-C', str(repo), 'show', f'{commit}:{path}']).decode('utf-8')


def audit(zh, en):
    manifest = json.loads((ROOT / 'edu-hub/feature-parity.json').read_text(encoding='utf-8'))
    for source, pin in PINS.items():
        if manifest['sources'][source]['commit'] != pin:
            raise ValueError(f'{source} source pin drift: independently re-audit before changing pin')
    features = manifest['features']
    ids = {f['id'] for f in features}
    if len(ids) != len(features):
        raise ValueError('duplicate feature IDs')
    entries = []
    for path, feature in ZH_PAGES.items():
        contents = show(zh, PINS['zh'], path)
        if '<title>' not in contents or feature not in ids:
            raise ValueError(f'Chinese entrypoint changed or mapping removed: {path}')
        entries.append({'source': f'{path}:<title>', 'feature': feature, 'classification': 'subset'})
    app = show(en, PINS['en'], 'src/App.tsx')
    for component, feature, kind in ANCHORS:
        lines = [i for i, line in enumerate(app.splitlines(), 1) if '<' + component in line]
        if not lines or (feature and feature not in ids):
            raise ValueError(f'English UI anchor or mapping changed: {component}')
        entries.append({'source': f'src/App.tsx:{lines[0]}', 'anchor': component,
                        'feature': feature, 'classification': kind,
                        'availability': 'UNKNOWN: static source only; link is not functional evidence'})
    missing = sum(e['classification'] == 'unrecorded' for e in entries)
    matrix = []
    for f in features:
        external = f['hub'] == 'external'
        matrix.append({'id': f['id'], 'title': f['title'], 'source': f['source'],
                       'candidate_manifest_state': f['state'], 'routes': f['routes'],
                       'scope': f['hub'], 'condition': f.get('condition'),
                       'evidence_limit': ('外連存在不證明 Web 或 iOS 功能；個別行為 UNKNOWN' if external
                                          else '僅清單宣告，需固定版本收據逐項驗證；裝置證據另列'),
                       'device': f['device']})
    return {'scope': '63 manifest records including four independently observed English UI anchors; bounded sample, not all possible capabilities',
            'coverage': {'recorded': len(features), 'denominator': len(features) + missing,
                         'unrecorded': missing, 'overall_f00': 'UNKNOWN', 'f04': 'UNKNOWN'},
            'pins': PINS, 'source_entrypoints_and_overlap': entries, 'matrix': matrix,
            'limits': ['Retained external links are not proof of external feature availability.',
                       'Promised-feature acceptance, production and device verification require separate receipts.',
                       'AccountPanel and LearningPlanWizard overlap existing feature entries.']}


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--zh', type=Path, required=True)
    p.add_argument('--en', type=Path, required=True)
    p.add_argument('--output', type=Path, required=True)
    a = p.parse_args()
    result = audit(a.zh, a.en)
    a.output.parent.mkdir(parents=True, exist_ok=True)
    a.output.write_text(json.dumps(result, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(json.dumps(result['coverage'], ensure_ascii=False))


if __name__ == '__main__':
    main()
