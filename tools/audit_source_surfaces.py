"""Enumerate a fixed, reproducible source surface; report mappings, never acceptance."""
import argparse
from collections import Counter
import hashlib
import json
from pathlib import Path
import re
import subprocess

ROOT=Path(__file__).resolve().parents[1]
PINS={'zh':'8cfa9aec450e2a9290386214dda2f406b792a052','en':'f33e92e5b093db65f28e71561a53e7f738c7eabb','reading':'609502ff5a3d665bbec73b61d7132e906c3dc42b'}
ZH={'index.html':'ZH-001','learning.html':'ZH-008','vocabulary.html':'ZH-013','exam.html':'ZH-015','review.html':'ZH-026','backup.html':'ZH-023','sync.html':'ZH-021'}
WEB={'AccountPanel':'EN-013','LearningPlanWizard':'EN-010','GardenExplorer':'EN-017','ChildCollectionHub':'EN-018','ParentProUpgradeModal':'EN-019','AudioVoiceRecorder':'EN-020','TodayGardenHero':'EN-011','DailySessionComplete':'EN-011','ParentHub':'EN-012','TapToSpellInput':'EN-006','ParentGateModal':'EN-013'}
SWIFT={'GardenRootView':'EN-005','TodayGardenView':'EN-011','ParentDashboardView':'EN-012','ParentWordListEditorView':'EN-007','NativeSettingsView':'EN-008','PhonicsLessonView':'EN-009','NativeLearningRoutePickerView':'EN-010','DailyLearningReviewView':'EN-011','SessionCompleteView':'EN-011','NativeParentGateView':'EN-013'}

def git(repo,*args): return subprocess.check_output(['git','-C',str(repo),*args]).decode('utf-8-sig')
def file(repo,sha,path): return git(repo,'show',sha+':'+path)
def main():
 p=argparse.ArgumentParser();p.add_argument('--zh',type=Path,required=True);p.add_argument('--en',type=Path,required=True);p.add_argument('--reading',type=Path,required=True);p.add_argument('--output',type=Path,required=True);a=p.parse_args()
 m=json.loads((ROOT/'edu-hub/feature-parity.json').read_text(encoding='utf8')); ids={f['id'] for f in m['features']}
 for k in ('zh','en'):
  if m['sources'][k]['commit']!=PINS[k]: raise ValueError('source pin changed; re-enumerate '+k)
 for k in PINS: git(getattr(a,k),'cat-file','-e',PINS[k]+'^{commit}')
 rows=[]
 def add(kind,repo,path,line,name,mapping=None,exclusion=None):
  if mapping and mapping not in ids: raise ValueError('missing mapping '+mapping)
  rows.append({'kind':kind,'source':repo,'file':path,'line':line,'name':name,'feature_id':mapping,'disposition':'excluded_non_entry' if exclusion else ('mapped_needs_behavior_test' if mapping else 'unmapped_needs_triage'),'reason':exclusion})
 # All root-level HTML: distinguish the seven operating pages from the two fragments/candidates.
 files=git(a.zh,'ls-tree','--name-only',PINS['zh']).splitlines()
 for path in sorted(x for x in files if x.endswith('.html')):
  add('zh_html','zh',path,1,path,ZH.get(path),None if path in ZH else 'index_new is an alternate candidate; footer_snippet is a fragment, not a primary entry')
 # All imported React components actually rendered in the pinned App, including first-party controls.
 app=file(a.en,PINS['en'],'src/App.tsx'); imports={}
 for match in re.finditer(r'import\s+(?:\{\s*(\w+)\s*\}|(\w+))\s+from\s+["\'](\./components/[^"\']+)["\']',app): imports[match.group(1) or match.group(2)]=match.group(3)
 for name,path in sorted(imports.items()):
  match=re.search(r'<'+re.escape(name)+r'(?:\s|/|>)',app)
  if match: add('en_web_component','en','src/App.tsx',app[:match.start()].count('\n')+1,name,WEB.get(name))
 # All SwiftUI View definitions, intentionally including reusable child views and previews;
 # retain them for review rather than assume an unreferenced or decorative view is a feature.
 paths=git(a.en,'ls-tree','-r','--name-only',PINS['en'],'ios/App/App/GardenNative').splitlines()
 for path in paths:
  if not path.endswith('.swift'): continue
  text=file(a.en,PINS['en'],path)
  for match in re.finditer(r'\bstruct\s+(\w+)\s*:\s*(?:SwiftUI\.)?View\b',text):
   name=match.group(1); add('en_ios_view','en',path,text[:match.start()].count('\n')+1,name,SWIFT.get(name))
 # The reading library and all lesson routes from the original fixed lesson data.
 lessons=file(a.reading,PINS['reading'],'site/reading-lessons.js')
 slugs=re.findall(r'^\s*slug:\s*["\']([^"\']+)',lessons,re.M)
 if len(slugs)!=len(set(slugs)) or not slugs: raise ValueError('reading slugs missing/duplicated')
 add('reading_route','reading','site/pages.py',1,'/reading/library/','HUB-005')
 add('reading_route','reading','site/pages.py',1,'/reading/','HUB-005')
 for slug in slugs:
  match=re.search(r'^\s*slug:\s*["\']'+re.escape(slug)+r'["\']',lessons,re.M)
  add('reading_lesson','reading','site/reading-lessons.js',lessons[:match.start()].count('\n')+1,'/reading/'+slug+'/','HUB-005')
 # Record constructor references from all iOS Swift files; these are lexical
 # references, not proof of runtime reachability or external App availability.
 ios_paths=git(a.en,'ls-tree','-r','--name-only',PINS['en'],'ios/App/App').splitlines()
 swift={path:file(a.en,PINS['en'],path) for path in ios_paths if path.endswith('.swift')}
 ios_categories=Counter()
 for row in rows:
  if row['kind']!='en_ios_view': continue
  name=row['name']; refs=[]
  for path,text in swift.items():
   for match in re.finditer(r'\b'+re.escape(name)+r'\s*\(',text):
    refs.append({'file':path,'line':text[:match.start()].count('\n')+1})
  root=[ref for ref in refs if ref['file'].endswith('/GardenRootView.swift')]
  if name=='GardenRootView' or root: category='potential_screen_root_reference'
  elif 'preview' in name.lower() or 'designstate' in name.lower(): category='preview_or_design_named'
  elif refs: category='referenced_child_or_screen_requires_review'
  else: category='no_constructor_reference_found'
  row['usage_classification']=category; row['usage_references']=refs
  row['scope_limit']='Static name references; reachability and visible behavior not proven.'
  if not row['feature_id']:
   row['feature_id']='EN-005'; row['disposition']='app_entry_retained_behavior_not_tested'
   row['mapping_reason']='App entry only; screen availability and reachability remain unverified.'
  ios_categories[category]+=1
 counts=Counter(r['disposition'] for r in rows); eligible=len(rows)-counts['excluded_non_entry']
 base=json.loads(git(ROOT,'show','182c033:edu-hub/feature-parity.json')); prior=json.loads(git(ROOT,'show','21b5421:edu-hub/feature-parity.json'))
 lookup=lambda j:{f['id']:f for f in j['features']}; old=lookup(base); before=lookup(prior)
 matrix=[]
 for f in m['features']:
  def version(x):
   v=x.get(f['id']);return {'state':v['state'],'hub':v['hub'],'routes':v['routes']} if v else {'state':'NOT_RECORDED'}
  matrix.append({'id':f['id'],'title':f['title'],'source':f['source'],'production_182c033':version(old),'candidate_21b5421':version(before),'current_worktree':version({f['id']:f}),'acceptance':'UNKNOWN unless separately established by exact feature receipt'})
 reading_comparison=[]
 for name in ('reading.html','reading.js','reading.css','reading-library.html','reading-library.js','reading-lessons.js'):
  upstream=file(a.reading,PINS['reading'],'site/'+name)
  variants={'upstream_609502f':upstream,
            'production_182c033':file(ROOT,'182c033','edu-hub/site/'+name),
            'candidate_21b5421':file(ROOT,'21b5421','edu-hub/site/'+name),
            'current_worktree':(ROOT/'edu-hub/site'/name).read_text(encoding='utf-8-sig')}
  hashes={k:hashlib.sha256(v.replace('\r\n','\n').encode('utf8')).hexdigest() for k,v in variants.items()}
  reading_comparison.append({'file':name,'normalized_sha256':hashes,
                             'same_as_upstream':{k:v==hashes['upstream_609502f'] for k,v in hashes.items()}})
 report={'pins':PINS,'definition':'All zh root HTML, all imported JSX component names rendered in App.tsx, all SwiftUI View struct definitions in GardenNative, all original reading lesson slugs plus library and main route; excludes non-operational zh candidate and footer fragment. This is a mechanically reproducible surface inventory, not proof of exhaustive behavior paths. Swift child views/preview definitions are intentionally included and not assumed user reachable.', 'counts':dict(counts),'mapping_coverage':{'direct_feature_mapping':counts['mapped_needs_behavior_test'],'app_entry_only':counts['app_entry_retained_behavior_not_tested'],'denominator':eligible},'enumeration_coverage':{'documented':eligible,'denominator':eligible},'ios_usage_classification':dict(ios_categories),'entries':rows,'version_matrix':matrix,'reading_file_comparison':reading_comparison,'production_evidence':'E:/BackUp/EDU-HUB-Deliveries/2026-12-12-r11ux/production-routes.json (23 fixed HTML byte matches; link and HTML evidence, not feature behavior)','promised_feature_acceptance':'UNKNOWN: issue acceptance targets are not identical to source symbol enumeration; each requires an exact receipt'}
 a.output.parent.mkdir(parents=True,exist_ok=True);a.output.write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf8');print(json.dumps({'counts':counts,'mapping':report['mapping_coverage'],'enumeration':report['enumeration_coverage']}))
if __name__=='__main__':main()
