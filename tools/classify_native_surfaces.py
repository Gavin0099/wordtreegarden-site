"""Classify enumerated native views by fixed source and lexical call sites.
Classification is static; no device/release reachability is asserted.
"""
import json,re,subprocess
from collections import Counter
from pathlib import Path
P=Path('E:/BackUp/EDU-HUB-Deliveries/2026-12-12-r11ux-f/inventory')
REPO='E:/BackUp/Git_EE/english-vocab-trainer'; SHA='f33e92e5b093db65f28e71561a53e7f738c7eabb'
d=json.loads((P/'source-surfaces.json').read_text(encoding='utf8'))
def show(path): return subprocess.check_output(['git','-C',REPO,'show',SHA+':'+path]).decode('utf-8-sig')
cache={}
def get(path):
 if path not in cache:cache[path]=show(path).splitlines()
 return cache[path]
subjects={'ComprehensionView.swift':('NATIVE-READING','英文閱讀理解'), 'ConnectedReadingView.swift':('NATIVE-READING','英文連續閱讀'), 'DailyLearningReviewView.swift':('EN-011','每日任務與複習'), 'GardenCompositionRoot.swift':('EN-005','iOS 應用啟動與狀態'), 'GardenRootView.swift':('EN-005','iOS 根畫面與彈出流程'), 'GardenTheme.swift':('NATIVE-THEME','主題外觀及視覺元件'), 'GardenTreeView.swift':('NATIVE-THEME','成長樹繪製'), 'NativeAchievementsView.swift':('NATIVE-REWARDS','成就與獎勵'), 'NativeLearningRoutePickerView.swift':('EN-010','課程路線選擇'), 'NativeOnboardingView.swift':('EN-010','初次使用引導'), 'NativeParentGateView.swift':('EN-013','家長區驗證'), 'NativeQACurriculumBrowserView.swift':('NATIVE-QA','QA 教材與測試活動'), 'NativeSettingsView.swift':('EN-008','設定與學習主題'), 'NativeWordIllustrationView.swift':('NATIVE-THEME','單字插圖'), 'OralPASegmentingView.swift':('NATIVE-ORAL','口語音素拆分'), 'OralPASoundIsolationView.swift':('NATIVE-ORAL','口語音素辨識'), 'ParentDashboardView.swift':('EN-012','家長學習資訊'), 'ParentWordListEditorView.swift':('EN-007','家長個人單字本'), 'PersonalWordPhotoImportView.swift':('NATIVE-PHOTO','單字照片匯入'), 'PhonicsLessonView.swift':('EN-009','自然拼讀課程'), 'PracticeCardView.swift':('EN-006','單字練習卡'), 'PracticeTaskRouter.swift':('EN-006','單字／拼寫任務'), 'SentenceBookmarkLibraryView.swift':('NATIVE-SENTENCE','句子收藏'), 'SentenceTileAcceptance.swift':('NATIVE-SENTENCE','句子拼組回饋'), 'SentenceTilePracticeView.swift':('NATIVE-SENTENCE','句子拼組練習'), 'SentenceTileRoundView.swift':('NATIVE-SENTENCE','句子練習回合'), 'SessionCompleteView.swift':('EN-011','完成回合'), 'SproutMascotView.swift':('NATIVE-THEME','吉祥物'), 'TodayGardenView.swift':('EN-011','每日學習首頁')}
root_screens={'GardenPersistentRoot','GardenRootView','NativeProfileChooserView','ConnectedReadingLibraryView','DailyLearningReviewView','NativeAchievementsView','NativeLearningRoutePickerView','NativeOnboardingView','NativeParentGateView','NativeQACurriculumBrowserView','NativeSettingsView','NativeLearningWorldView','OralPASegmentingView','OralPASoundIsolationView','ParentDashboardView','ParentWordListEditorView','PhonicsLessonRunnerView','PracticeTaskRouter','SentenceBookmarkLibraryView','SentenceTileRoundView','SessionCompleteView','ExtraChallengeCompleteView','TodayGardenView'}
standalone={'ComprehensionView','ConnectedReadingView','PersonalWordPhotoImportView','PhonicsLinkedSpellingView','PhonicsGPCIntroductionView','PhonicsWordLessonView','PhonicsEncodingLessonView','PhonicsLessonDoneView','IndependentSpellingTaskView','LearnTaskView','SpellingTaskView','ClozeTaskView','SentenceTilePracticeView'}
result=[]
for row in d['entries']:
 if row['kind']!='en_ios_view':continue
 name=row['name']; path=row['file']; filename=Path(path).name; refs=row['usage_references']; context=[]
 for ref in refs[:5]:
  lines=get(ref['file']);line=ref['line']; context.append({'file':ref['file'],'line':line,'text':lines[line-1].strip()[:180]})
 if filename=='GardenDesignPreviewFixtures.swift' or name in {'IndependentSpellingCorrectionPreview','GuidedSpellingCorrectionPreview','CatStorySupportDesignState'}:category='開發預覽／設計 fixture';feature='EXCLUDED-PREVIEW';subject='開發預覽與設計 fixture；非產品功能';status='excluded_from_product_denominator'
 elif name=='GardenTreeView':category='元件但未找到父使用處';feature='NATIVE-THEME';subject='五階段樹視覺';status='parent_UNKNOWN'
 else:
  feature,subject=subjects.get(filename,('UNKNOWN','未確認'))
  if name in root_screens:category='根入口或由 root 呈現的功能畫面';status='native_behavior_pending'
  elif name in standalone:category='功能子畫面／任務';status='native_behavior_pending'
  else:category='共用子元件或該功能內局部';status='native_behavior_pending'
  if not refs and name!='GardenRootView':category='未找到父使用處';status='parent_UNKNOWN'
  if filename=='NativeQACurriculumBrowserView.swift':subject+='（root 以 isQATester 保護）'
  if name=='GardenActivityRow':category='共用子元件或該功能內局部'
 result.append({'name':name,'definition':f'{path}:{row["line"]}','category':category,'normalized_feature':feature,'responsibility':subject+'：'+name,'references':context,'status':status,'native_runtime':'NOT_EVALUATED'})
counts=Counter(r['status'] for r in result);groups=Counter(r['normalized_feature'] for r in result)
(P/'native-view-disposition.json').write_text(json.dumps({'pin':SHA,'views':result,'counts':dict(counts),'groups':dict(groups),'limits':['分類依型別定義、元件檔名及靜態引用，並非 iOS 操作證據；帶條件的 route 是否對發行使用者可見需另驗。','共用子元件正規化至父功能；NATIVE-* 是本盤點中新列出的原 App 能力，非宣稱官網已導入。']},ensure_ascii=False,indent=2)+'\n',encoding='utf8')
lines=['# iOS SwiftUI 畫面與子元件處置','','固定版 f33e92e5；呼叫位置為原始碼靜態錨點，產品可達性與真機執行仍須驗證。NATIVE-* 是本盤點發現的原 App 能力群組，並非官網功能，也不以 App 連結充當行為證據。','', '盤點分類：'+', '.join(f'{k} {v}' for k,v in counts.items())+'。各群組及完整引用見 native-view-disposition.json。','', '| View | 類別 | 正規化功能及責任 | 定義與使用位置 | 狀態 |','|---|---|---|---|---|']
for r in result:
 refs='；'.join(x['file']+':'+str(x['line'])+' `'+x['text'].replace('|','\\|').replace('`','')+'`' for x in r['references'][:2]) or '未找到 constructor 引用'
 lines.append(f"| {r['name']} | {r['category']} | {r['normalized_feature']} {r['responsibility']} | {r['definition']}；{refs} | {r['status']} |")
(P/'native-view-disposition.md').write_text('\n'.join(lines)+'\n',encoding='utf8');print(dict(counts));print(dict(groups))
