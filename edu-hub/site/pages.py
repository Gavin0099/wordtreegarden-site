"""Static public tool descriptions and shared private preview rendering."""
from dataclasses import dataclass
from html import escape
import json
import re
from pathlib import Path

ROBOTS_PRIVATE = "noindex, nofollow, noarchive"
CSP = ("default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; "
       "img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' blob:; frame-src 'self' blob:; "
       "object-src 'none'; form-action 'none'; base-uri 'none'")
# Public, indexable pages only: CSP plus the GA4 hosts used by ga4.js (LAUNCH-L02).
# Private and Family pages keep CSP above and never load the adapter.
GA4_SRC = "https://*.googletagmanager.com"
GA4_HITS = "https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com"
PUBLIC_CSP = (CSP.replace("script-src 'self' 'unsafe-inline';", f"script-src 'self' 'unsafe-inline' {GA4_SRC};")
              .replace("img-src 'self' data: blob:;", f"img-src 'self' data: blob: {GA4_HITS};")
              .replace("connect-src 'self' blob:;", f"connect-src 'self' blob: {GA4_HITS};"))
assert PUBLIC_CSP.count("googletagmanager") == 3


@dataclass(frozen=True)
class Page:
    subject: str
    heading: str
    description: str
    directions: str = ""
    seo_title: str = ""

    @property
    def title(self):
        if self.seo_title:
            return self.seo_title
        titles = {"zh": "免費國字練習紙產生器｜國小生字簿・筆順注音", "exam": "國小國語考卷產生器｜國字注音練習", "en": "免費英文聽寫卷產生器｜單字聽寫練習", "spelling": "英文拼字練習單產生器｜免費列印", "cards": "英文單字卡列印｜免費單字卡產生器"}
        return titles.get(self.subject, self.heading + "｜字樹花園" if self.subject else "字樹花園｜國語、英文與閱讀練習")


PAGES = {
    "": Page("", "每天一小步，陪孩子慢慢學習。", "字樹花園提供免費國小學習資源：國字練習紙、國語考卷、數學考卷、英文聽寫卷與單字卡產生器，以及分年段閱讀理解短文。輸入孩子的生字或單字，預覽後即可列印或存成 PDF，免登入。",
             "選擇要練習的項目，帶入自己的教材，預覽後再列印或下載 PDF。"),
    "tools/chinese-worksheet": Page("zh", "國字練習紙", "免費國字練習紙產生器：選康軒、南一、翰林一到六年級課次，或輸入自己的生字，製作有筆順和注音的國小生字簿，可列印或存 PDF。",
                                    "可貼上本週生字。需要時逐字調整讀音，確認預覽後再下載 PDF。"),
    "tools/english-dictation": Page("en", "英文單字聽寫卷", "免費英文聽寫卷產生器：輸入單字，製作孩子的聽寫卷和題號一致的家長朗讀表。",
                                    "每行輸入一個單字，中文提示選填。先選題數與順序，再分別預覽孩子卷和朗讀表。"),
    "tools/english-spelling": Page("spelling", "英文拼字練習單", "免費製作英文拼字練習單，用自己的單字先照著範例抄寫，再遮住範例默寫。",
                                   "可貼上單字，也可手動選用這個瀏覽器已保留的英文教材。"),
    "tools/english-flashcards": Page("cards", "英文單字卡", "免費英文單字卡列印：將單字和提示排在同一面，製作可剪下攜帶的 A4 複習卡。",
                                     "每行輸入一個單字與選填的中文提示，確認卡片順序後再列印。"),
    "tools/english-story-exam": Page("english-story-exam", "英文情境短文考卷", "依年段與主題選一篇國小英文短文，預覽單字、句型與閱讀理解考卷，並可加印家長答案與解析。"),
    "tools/chinese-exam": Page("exam", "國語考卷", "免費國小國語考卷產生器：選康軒、南一、翰林一到六年級課次，或輸入自己的詞語，製作國字、注音或混合填空題，另印家長答案。"),
    "tools/math-exam": Page("math-exam", "數學素養考卷", "免費國小數學考卷產生器：選康軒、南一或翰林的單元順序，出一到六年級的單元、期中與期末考卷，含計算、應用、看圖與推理題，附答案與評分，可列印或存 PDF。",
                            seo_title="國小數學考卷產生器｜一到六年級免費出題列印"),
    "tools/chinese-idioms": Page("chinese-idioms", "成語練習單", "免費國小成語練習單產生器：選低、中、高年級，出看注音寫國字、選意思和選成語，附答案與解析，低年級全文注音，可列印或存 PDF。",
                                 seo_title="國小成語練習單產生器｜低中高年級免費列印"),
}
SUBJECTS = {page.subject: route for route, page in PAGES.items() if page.subject != "exam"}
GUIDE_TOPICS = {"zh": "國小生字筆順與注音練習紙", "exam": "國小國語考卷", "en": "英文單字聽寫卷", "spelling": "英文拼字練習單", "cards": "英文單字卡", "math-exam": "國小數學考卷", "chinese-idioms": "國小成語練習單"}
GUIDE_FAQ = [("需要付費或登入嗎？", "這項工具免費使用，製作時不需要登入。"), ("可以存成 PDF 嗎？", "可以在瀏覽器的列印視窗選擇儲存為 PDF，實際選項依裝置而異。"), ("列印前要注意什麼？", "請先檢查內容與預覽，並在列印設定選擇 A4 紙張；需要時調整縮放。")]
# Tool-specific questions describe only behavior that exists in each tool.
TOOL_FAQ = {
    "zh": [("可以做小一到小六的生字簿嗎？", "可以。按「課本教材」選康軒、南一或翰林、年級與學期，再勾選課次，就能做出該課的國字練習紙；送印前請和孩子的課本核對。"),
           ("練習紙有注音和筆順嗎？", "有。每個字會顯示注音和逐筆筆順；多音字可以逐字改選讀音。少數字沒有筆順資料時，預覽會列出這些字並提醒。"),
           ("可以用學校本週的生字嗎？", "可以。直接貼上或輸入本週生字即可製作，也可以拍照辨識課本或聯絡簿上的生字後再確認。"),
           ("小一國字寫不好，可以怎麼練習？", "一次選少一點字會比較好完成。可以只勾選這週的一課，或貼上孩子最常寫錯的幾個字；練習紙有逐筆筆順，讓孩子先看筆順再照著寫。這是練習建議，孩子如果長期書寫困難，請和老師討論。")],
    "exam": [("可以照課本的課次出題嗎？", "可以。按「課本教材」選康軒、南一或翰林、年級與學期，再勾選課次帶入生字；送印前請和孩子的課本核對。"),
             ("可以出國字和注音的題目嗎？", "可以。輸入詞語和注音後，可以選擇寫國字、寫注音或混合填空，答案另外列印一頁，方便家長批改。"),
             ("題目可以用自己的詞語嗎？", "可以。每行輸入一個詞語和注音即可產生考卷。"),
             ("如何自己製作國語期中、期末考卷？", "按「課本教材」選版本、年級與學期，再按期中或期末範圍，就會一次勾選多課；各校範圍不同，請依學校通知增減課次。接著選題型和題數，產生後分別列印孩子考卷和家長答案。"),
             ("詞語很多，可以每次隨機出一部分嗎？", "可以。一份最多可以放 300 個詞語，「這次出幾題」可以選全部，或隨機 10、20、30、40、50 題。"),
             ("輸入的詞語下次還能用嗎？", "可以。按「儲存這些詞語」就能存成詞單或存到課次，資料留在這台裝置的瀏覽器；清除瀏覽器資料或換裝置就看不到。"),
             ("孩子分不清二聲和三聲，可以用考卷練習嗎？", "可以把容易弄錯的詞語輸入進來，題型選「注音填空」，讓孩子看國字寫注音和聲調，再用答案核對。考卷不會播放聲音，建議先由大人念一次給孩子聽。")],
    "math-exam": [("可以照學校教到的單元出題嗎？", "可以。選康軒、南一或翰林的單元順序，再勾選孩子學過的單元。單元順序參考各校公開的課程計畫，各校進度可能不同，請以孩子的課本為準。"),
                  ("題目是課本或習作的題目嗎？", "不是。題目由字樹花園原創，沒有使用課本、習作或考古題；題目仍待教師審閱，發現問題歡迎來信告訴我們。"),
                  ("有答案嗎？", "有。答案卷會列出答案、想法、給分方式和常見錯誤，可以和孩子的考卷分開列印。"),
                  ("難度可以調整嗎？", "可以選基礎、進階、挑戰或混合。難度改變的是計算、應用、看圖和推理題的比例，數字範圍不會超過該年級。"),
                  ("康軒三年級數學要怎麼複習？", "選康軒、三年級和學期，再選期中或期末複習，或自己勾選學過的單元。建議先出 10 題看看哪些單元不熟，再針對那些單元出一份。南一和翰林的做法相同。單元順序參考公開的課程計畫，請以孩子的課本為準。"),
                  ("可以出期中考和期末考的範圍嗎？", "可以。出卷範圍有單元練習、期中複習、期末複習和自訂範圍。期中只先選前半的單元，各校範圍不同，請依學校通知調整。")],
    "chinese-idioms": [("題目有老師審過嗎？", "沒有請學校老師正式審查。題目由字樹花園原創，經過多次 AI 檢查，並由網站負責人看過；送印前建議先看一次，發現問題歡迎來信告訴我們。"),
                       ("年段是照課本分的嗎？", "不是。課綱沒有指定成語清單，年段是字樹花園依用字難度和意思給的建議，和出版社無關。"),
                       ("低年級看得懂題目嗎？", "低年級練習單的題目和選項每個字都有注音，寫國字的格子只給注音。"),
                       ("可以再印同一份嗎？", "可以。練習單左下角有編號，輸入編號就能找回同一份；題庫更新後，舊編號不能再用。"),
                       ("小學生有哪些常用成語可以練習？", "這一頁列出低、中、高年級各 40 則，共 120 則，每則都能出題。這是字樹花園整理的練習清單，不是課綱規定的必背成語。")],
    "en": [("家長要怎麼唸題目？", "工具會另外產生題號一致的家長朗讀表，照表唸給孩子聽，孩子寫在聽寫卷上。"),
           ("可以打亂題目順序嗎？", "可以。製作前可以選擇題數與題目順序。")],
    "spelling": [("拼字練習單怎麼練習？", "先照範例抄寫單字，再遮住範例默寫，適合複習學校的英文單字。")],
    "cards": [("單字卡怎麼使用？", "單字與中文提示印在同一面，用 A4 列印後沿線剪下，可以帶著隨時複習。")],
}

LIBRARY_FAQ = [
    ("適合哪些年級？", "文章分低、中、高年級，有故事、科普和生活資訊。低年級文章適合一、二年級，中年級適合三、四年級，高年級適合五、六年級；可以依孩子程度往上或往下選。"),
    ("每篇都有題目和解答嗎？", "有。每篇有 4 題，可以在網頁上作答，也可以列印孩子練習單和家長解答。"),
    ("需要付費或登入嗎？", "不用。閱讀和列印都免費，也不需要登入。"),
]


def faq_markup(entries):
    return ''.join(f'<details><summary>{escape(q)}</summary><p>{escape(a)}</p></details>' for q, a in entries)


def tool_faq(subject):
    return GUIDE_FAQ + TOOL_FAQ.get(subject, [])

def tool_guide(subject):
    topic = GUIDE_TOPICS[subject]
    steps = {"zh": "選擇教材或輸入生字，並檢查注音", "exam": "輸入詞語和注音，選擇題型", "en": "輸入單字與選填的中文提示", "spelling": "輸入或選用要練習的英文單字", "cards": "輸入英文單字與選填的中文提示", "math-exam": "選擇教材版本、年級、學期和學過的單元", "chinese-idioms": "選擇年段、題型、主題和題數"}
    faq = faq_markup(tool_faq(subject))
    return (f'<section class="tool-seo-guide" aria-label="使用說明與常見問題"><h2>使用說明與常見問題</h2>'
            f'<p>想在家陪孩子複習時，可以用這個免費工具製作{topic}。免登入即可開始，完成後可用 A4 列印，或透過瀏覽器儲存為 PDF。家長可以依孩子目前的學習內容準備材料，先檢查預覽，再決定列印份數。</p>'
            f'<h3>快速使用</h3><ol><li>{steps[subject]}。</li><li>調整需要的設定並檢查預覽內容。</li><li>選擇列印或在列印視窗存成 PDF。</li></ol><h3>家長常見問題</h3>{faq}</section>')
# Shown on the resources and math pages; site.js draws the same plan on the home page.
WEEK_PLAN = (("1", "週一", "/tools/chinese-worksheet/", "國字練習紙"), ("3", "週三", "/tools/math-exam/", "數學單元考卷"),
             ("5", "週五", "/tools/english-dictation/", "英文單字聽寫"), ("0", "週日", "/reading/library/", "閱讀與綜合複習"))


def week_plan():
    items = "".join(f'<li data-day="{day}"><a href="{href}"><small>{name}</small><strong>{label}</strong></a></li>' for day, name, href, label in WEEK_PLAN)
    return (f'<section class="week-plan" aria-labelledby="week-plan-title"><h2 id="week-plan-title">一週練習安排</h2><p>每次一張就好，照孩子的時間調整。</p><ol>{items}</ol></section>'
            '<script defer src="/week-plan.js"></script>')


def math_topic_names():
    source = (Path(__file__).parent / "math-topics.js").read_text(encoding="utf-8")
    upper = (Path(__file__).parent / "math-upper.js").read_text(encoding="utf-8")
    books = (Path(__file__).parent / "math-textbooks.js").read_text(encoding="utf-8") + upper.partition("export const UPPER_BOOKS = [")[2]
    offered = set(re.findall(r"'([a-f]-[a-z0-9-]+)'", books))
    entries = re.findall(r"^  topic\('([^']+)', (\d), '([^']+)'", source, re.M)
    entries += re.findall(r"^  '([^']+)': \[(\d), '([^']+)'", upper, re.M)
    grades = {str(grade): [] for grade in range(1, 7)}
    for topic_id, grade, name in entries:
        if topic_id in offered:
            grades[grade].append(name)
    if any(not topics for topics in grades.values()):
        raise ValueError("Missing math topics for a grade")
    return grades


def math_topics():
    names = dict(zip("123456", "一二三四五六"))
    return "".join(f'<h3>{names[grade]}年級數學考卷可以出的單元</h3><p>{escape("、".join(topics))}。</p>' for grade, topics in math_topic_names().items())


def idiom_list():
    """Idioms by grade band from idiom-bank.js, so the page text always matches what the tool can make."""
    source = (Path(__file__).parent / "idiom-bank.js").read_text(encoding="utf-8")
    bands = {}
    for term, band in re.findall(r'^  \{"idiomId".*?"term": "([^"]+)".*?"gradeBand": "([^"]+)"', source, re.M):
        bands.setdefault(band, []).append(term)
    names = {"low": "低", "middle": "中", "high": "高"}
    return "".join(f'<h3>{names[band]}年級成語</h3><p>{escape("、".join(terms))}。</p>' for band, terms in bands.items())


PRIVATE_PAGES = {
    "workbench": Page("workbench", "我的練習桌", "接續國語、英文與閱讀進度，選擇今天想複習的內容。"),
    "tools/chinese-curriculum": Page("curriculum", "國字課次查詢", "匯入手邊的教材，依課次準備練習。"),
    "account": Page("account", "帳號與資料", "了解訪客使用與本機資料。"),
}
# reading-lessons.js is the source of truth for titles, descriptions and passages.
def _reading_lessons():
    source = (Path(__file__).parent / "reading-lessons.js").read_text(encoding="utf-8")
    _, marker, data = source.partition("const readingLessons = ")
    if not marker or not data.rstrip().endswith(";"):
        raise ValueError("Expected a JSON array assigned to readingLessons")
    result = {}
    for lesson in json.loads(data.rstrip()[:-1]):
        slug = lesson["slug"]
        if slug in result or not re.fullmatch(r"[a-z0-9-]+", slug) or not lesson["passages"]:
            raise ValueError("Invalid reading lesson: " + slug)
        result[slug] = lesson
    if not result:
        raise ValueError("No reading lessons found")
    return result


READING_LESSONS = _reading_lessons()
LEGACY_READING_TOPICS = {
    "bookshelf": "校園生活",
    "lost-glove": "品格與人際",
    "seed-cup": "動物與自然",
    "rainy-game": "校園生活",
    "shadow": "科學與太空",
    "magnet": "科學與太空",
    "water-drops": "科學與太空",
    "seeds-travel": "動物與自然",
    "library-sign": "校園生活",
    "rain-preparation": "生活知識",
    "plant-care": "校園生活",
    "crosswalk": "生活知識",
    "low-story": "品格與人際",
    "low-science": "科學與太空",
    "low-life": "生活知識",
    "middle-story": "冒險與推理",
    "middle-science": "科學與太空",
    "middle-life": "校園生活",
    "high-story": "冒險與推理",
    "high-science": "科學與太空",
    "high-life": "生活知識",
}
READING_BANDS = {"low": "低年級", "middle": "中年級", "high": "高年級"}
READING_GENRES = {"科學": "科普"}


def reading_labels(lesson):
    return READING_BANDS[lesson.get("gradeBand", "low")], READING_GENRES.get(lesson["genre"], lesson["genre"])


def _webp_size(path):
    data = path.read_bytes()[:30]
    if data[:4] != b"RIFF" or data[8:12] != b"WEBP":
        raise ValueError("Expected a WebP image: " + path.name)
    chunk = data[12:16]
    if chunk == b"VP8X":
        return 1 + int.from_bytes(data[24:27], "little"), 1 + int.from_bytes(data[27:30], "little")
    if chunk == b"VP8 ":
        return int.from_bytes(data[26:28], "little") & 0x3FFF, int.from_bytes(data[28:30], "little") & 0x3FFF
    if chunk == b"VP8L":
        bits = int.from_bytes(data[21:25], "little")
        return (bits & 0x3FFF) + 1, ((bits >> 14) & 0x3FFF) + 1
    raise ValueError("Unknown WebP encoding: " + path.name)


# reading-art.js is the source of truth for reading illustrations and their alt text.
def _reading_art():
    site = Path(__file__).parent
    source = (site / "reading-art.js").read_text(encoding="utf-8")
    art = {}
    for key, src, alt in re.findall(r"^\s*'?([a-z0-9-]+)'?: \{src: '(/assets/[^']+)', alt: '([^']+)'\}", source, re.M):
        art[key] = {"src": src, "alt": alt, "size": _webp_size(site / src.lstrip("/"))}
    if "bookshelf" not in art:
        raise ValueError("Reading art manifest is missing the bookshelf story")
    return art


READING_ART = _reading_art()
READING_DIAGRAMS = {
    "moon-phase-calendar": ("/assets/diagrams/diagram-moon-phases.svg", "月球位置與月相示意圖。"),
    "rice-terrace-water": ("/assets/diagrams/diagram-rice-terrace.svg", "雨落在山坡上，梯田的田面沿坡地逐層排列。"),
    "urban-heat-island-trees": ("/assets/diagrams/diagram-urban-heat-island.svg", "對照日照下的柏油與樓房，以及有行道樹和綠屋頂的街景。"),
}


def reading_description(lesson):
    band, genre = reading_labels(lesson)
    intro = lesson["intro"] if lesson["intro"].endswith(("。", "？", "！")) else lesson["intro"] + "。"
    return (f"{band}{genre}閱讀理解短文〈{lesson['title']}〉：{intro}"
            f"讀完有 {len(lesson['questions'])} 題找線索練習，可免費列印孩子練習單與家長解答。")


def reading_hero(slug, lesson=None):
    art = READING_ART.get(slug)
    if not art:
        genre = (lesson or {}).get("genre", "故事")
        label = {"故事": "✦ 故事花園", "科學": "✿ 發現與觀察", "生活資訊": "❋ 生活小指南"}.get(genre, "✦ 閱讀花園")
        return f'<div class="lesson-cover hero-art" aria-hidden="true" data-genre="{escape(genre, quote=True)}">{label}</div>'
    width, height = art["size"]
    return (f'<img class="hero-art" src="{escape(art["src"], quote=True)}" width="{width}" height="{height}" '
            f'fetchpriority="high" alt="{escape(art["alt"], quote=True)}">')


def reading_diagram(slug):
    if slug not in READING_DIAGRAMS:
        return ""
    src, alt = READING_DIAGRAMS[slug]
    return (f'<figure id="reading-diagram" class="reading-diagram" data-lesson="{escape(slug, quote=True)}" hidden>'
            '<figcaption>讀後圖解</figcaption>'
            f'<img src="{escape(src, quote=True)}" width="900" height="600" loading="lazy" alt="{escape(alt, quote=True)}">'
            '</figure>')


PAGES.update({
    "resources": Page("resources", "學習資源", "依科目選擇國語、英文與閱讀練習。"),
    "privacy": Page("privacy", "網站隱私權政策", "了解字樹花園網站的本機資料、選用同步與隱私選擇。"),
    "credits": Page("credits", "資料來源與授權", "字型、筆順字形、注音資料、課次生字、照片辨識與網頁元件的來源及授權標示。"),
    "reading": Page("reading", "小書架，站起來了", "低年級故事閱讀理解短文〈小書架，站起來了〉：書一本一本滑下來了，小安和小禾想了什麼辦法？讀完有 4 題找線索練習，可免費列印孩子練習單與家長解答。",
                    seo_title="小書架，站起來了｜低年級閱讀理解｜字樹花園"),
    "reading/library": Page("reading-library", "國小閱讀故事", "依低、中、高年級挑選原創故事、科普與生活資訊短文，每篇附閱讀理解練習與家長解答，可線上作答或 A4 列印，免登入。",
                            seo_title="國小閱讀理解短文與練習題｜免費列印｜字樹花園"),
})
PAGES["resources"] = Page("resources", "學習資源", "免費列印國小國語學習單、英文練習單與閱讀短文：國字筆順注音練習紙、國語考卷、英文聽寫卷、拼字練習單、單字卡與閱讀理解短文。",
                          seo_title="國小國語學習單、英文練習單免費列印｜字樹花園")
PAGES.update({f"reading/{slug}": Page("reading", lesson["title"], reading_description(lesson),
                                      seo_title=f"{lesson['title']}｜{reading_labels(lesson)[0]}閱讀理解｜字樹花園")
              for slug, lesson in READING_LESSONS.items()})
PUBLIC_ROUTES = tuple(PAGES)

STORY_EXAM_ART_FILES = {
    "assets/story-breakfast.webp",
    "assets/story-pet-cat.webp",
    "assets/story-in-my-classroom.webp",
    "assets/story-a-rainy-day.webp",
    "assets/story-sunday-with-my-family.webp",
    "assets/story-after-school-sports.webp",
}
WORD_ART_FILES = {
    f"assets/word-{word}.webp"
    for word in "apple banana cat dog fish bird book pencil chair bus sun umbrella".split()
}
SITE_FILES = {"idiom-bank.js", "idiom-engine.js", "idiom-layout.js", "idiom-exam.js", "idiom-exam.css", "math-upper.js", "math-upper-questions.js", "math-upper-five.js", "math-upper-six.js", "math-upper-r5.js", "math-upper-r6.js", "math-upper-kit.js", "math-upper-figures.js", "math-topics.js", "week-plan.js", "math-textbooks.js", "math-kit.js", "math-draw.js", "math-questions-1.js", "math-questions-2.js", "math-questions-measure.js", "math-questions-shape.js", "math-figures-measure.js", "math-figures-shape.js", "math-figures-upper.js", "math-questions-3-number.js", "math-questions-3-part.js", "math-questions-3-measure.js", "math-questions-4-number.js", "math-questions-4-part.js", "math-questions-4-shape.js", "math-curriculum.js", "math-engine.js", "math-drill.js", "math-templates.js", "math-layout.js", "math-exam.js", "math-exam.css", "common-words.js", "homophone-phrases.js", "phonetic-fallback.js", "phonetic-fallback-data.json", "PHONETIC-NOTICE.md", "lesson-import.js", "lesson-transfer.js", "lesson-receiver.js", "lesson-session.js", "lesson-last-choice.js", "lesson-ui.js", "lesson-catalog.js", "lesson-workbook.js", "lesson-picker.css", "lesson-picker.js", "curriculum.css", "curriculum.js", "unified.css", "site.css", "site.js", "week.js", "chinese.js", "chinese.css", "dictation.js", "dictation.css", "english-word-packs.js", "english-sentence-packs.js", "resource-account.css",
              "english-story-packs.js", "english-story-exam.js", "english-story-exam.css",
              "exam.css", "exam.js", "exam-mix.js", "exam-paper.js", "lesson-handoff.js", "lesson-words.js", "lesson-words-ui.js", "lesson-words.css", "retest-store.js", "reading.css", "reading.js", "reading-library.js", "reading-local-progress.js", "reading-helpers.js", "reading-lessons.js", "reading-progress.js", "reading-art.js",
              "print-system.css", "worksheet-print.css", "assets/brand-mark.svg", "assets/qr-wordtreegarden.svg", "assets/qr-print-e.svg", "assets/qr-print-d.svg", "assets/qr-print-s.svg", "assets/qr-print-c.svg", "assets/qr-print-r.svg", "assets/brand-180.png", "assets/brand-192.png", "assets/brand-512.png", "assets/brand-share.png", "assets/brand.webmanifest", "assets/study-desk.webp",
              "assets/garden-hero.webp", "assets/garden-reading.webp", "assets/story-bookshelf.png", "assets/story-bookshelf.webp",
              "assets/reading-low-story.webp", "assets/reading-low-science.webp", "assets/reading-low-life.webp",
              "assets/reading-middle-story.webp", "assets/reading-middle-science.webp", "assets/reading-middle-life.webp",
              "assets/reading-high-story.webp", "assets/reading-high-science.webp", "assets/reading-high-life.webp",
              "assets/reading-seed-cup.webp",
              "assets/reading-lost-glove.webp", "assets/reading-rainy-game.webp", "assets/reading-shadow.webp",
              "assets/reading-magnet.webp", "assets/reading-water-drops.webp", "assets/reading-seeds-travel.webp",
              "assets/reading-library-sign.webp", "assets/reading-rain-preparation.webp", "assets/reading-plant-care.webp",
              "assets/reading-crosswalk.webp",
              "assets/reading-silkworm-cocoon-diary.webp", "assets/reading-fiddler-crab-wetland.webp",
              "assets/reading-taiwan-black-bear-habitat.webp", "assets/reading-moon-phase-calendar.webp",
              "assets/reading-magnifying-glass-leaf.webp", "assets/reading-rice-terrace-water.webp",
              "assets/reading-market-morning-note.webp",
              "assets/reading-hakka-oil-paper-umbrella.webp",
              "assets/reading-class-library-rules.webp",
              "assets/reading-lantern-night-walk.webp",
              "assets/reading-fair-stall-budget.webp",
              "assets/reading-raincoat-and-boots.webp",
              "assets/reading-ants-on-the-path.webp",
              "assets/reading-ocean-tide-schedule.webp",
              "assets/reading-teamwork-listening.webp",
              "assets/reading-backstage-rain-sound.webp",
              "assets/reading-taiwan-night-market-map.webp",
              "assets/reading-temple-roof-porcelain-bird.webp",
              "assets/reading-brush-teeth-timer.webp",
              "assets/reading-triceratops-paper-mask.webp",
              "assets/reading-blank-side-for-sketches.webp",
              "assets/reading-moon-changing-face.webp",
              "assets/reading-park-map-mystery.webp",
              "assets/reading-typhoon-family-plan.webp",
              "assets/reading-paper-cup-sorting.webp",
              "assets/reading-school-bus-seat-safety.webp",
              "assets/reading-taiwan-train-signal.webp",
              "assets/reading-fossil-footprint-spacing.webp",
              "assets/reading-school-lunch-containers.webp",
              "assets/reading-feather-fossil-clues.webp",
              "assets/reading-solar-panel-cloudy-day.webp",
              "assets/reading-taiwan-elephant-fossil.webp",
              "assets/reading-library-bookmark-code.webp",
              "assets/reading-check-online-news.webp",
              "assets/reading-class-debate-homework.webp",
              "assets/reading-urban-heat-island-trees.webp",
              "assets/reading-taiwan-earthquake-drill.webp",
              "assets/reading-plastic-free-picnic.webp",
              "assets/reading-recording-for-the-pair.webp",
              "assets/diagrams/diagram-rice-terrace.svg", "assets/diagrams/diagram-urban-heat-island.svg",
              "assets/diagrams/diagram-moon-phases.svg",
              "assets/share.png", "assets/app-share.png", "assets/r9-worksheet.webp", "assets/r9-dictation.webp",
              "assets/r9-exam.webp", "assets/r9-reading.webp", "assets/app-store-zh-tw.svg",
              "assets/app-iphone-garden.webp", "assets/app-iphone-spelling.webp"} | STORY_EXAM_ART_FILES | WORD_ART_FILES
CHINESE_FILES = set("""
index.html styles.css attribution.css task-layout.css tokens.css db_core.js script.js
storageManager.js recommendationEngine.js worksheetHome.mjs characterLookup.mjs cloudStorage.mjs
cloudConfig.mjs googleAuth.mjs learningData.mjs backupData.mjs offlineFamilySync.mjs
indexedDbQueueStorage.mjs offlineQueue.mjs vocabularyData.mjs examData.mjs
fonts/edukai-4.0.ttf fonts/README.md fonts/font-face.css stroke-data/verified-tw.js
stroke-data/README.md stroke-data/ARPHICPL.txt stroke-notice.css stroke-notice.js
""".split())
# The static worksheet uses the original local code with a local-only storage adapter.
STATIC_CHINESE_FILES = CHINESE_FILES - {
    "cloudConfig.mjs", "backupData.mjs", "offlineFamilySync.mjs", "indexedDbQueueStorage.mjs", "offlineQueue.mjs",
    "recommendationEngine.js"
}
def route_url(route):
    return f"/{route}/" if route else "/"


def tool_links(current_route):
    home = '<li><a href="/">首頁</a></li>' if current_route else ""
    links = home + "".join(
        f'<li><a href="{route_url(route)}">{escape(page.heading)}</a></li>'
        for route, page in PAGES.items() if route.startswith("tools/") and route != current_route
    )
    links += '<li><a href="/reading/library/">閱讀圖書館</a></li><li><a href="/workbench/">我的練習桌</a></li>'
    if current_route in ("tools/english-dictation", "tools/english-spelling"):
        links += ('<li><details><summary>其他輸出格式</summary>'
                  '<a href="/tools/english-flashcards/">英文單字卡</a></details></li>')
    return links


def page_metadata(page, route, origin, static):
    robots = "index, follow" if origin else ROBOTS_PRIVATE
    canonical = f'<link rel="canonical" href="{escape(origin.rstrip("/") + route_url(route), quote=True)}">\n' if origin else ""
    og = (f'<meta property="og:type" content="website">\n<meta property="og:title" content="{escape(page.title, quote=True)}">\n'
          f'<meta property="og:description" content="{escape(page.description, quote=True)}">\n'
          f'<meta property="og:url" content="{escape(origin.rstrip("/") + route_url(route), quote=True)}">\n'
          f'<meta property="og:image" content="{escape(origin.rstrip("/"), quote=True)}/assets/brand-share.png">\n'
          '<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n'
          '<meta property="og:image:alt" content="字樹花園的國語、英文與閱讀學習單">\n'
          '<meta property="og:site_name" content="字樹花園">\n<meta property="og:locale" content="zh_TW">\n'
          '<meta name="twitter:card" content="summary_large_image">\n') if origin else ""
    # Headers can enforce additional rules, but this policy also works on plain file hosting.
    verification = '<meta name="google-site-verification" content="Lh2o4K4UU-0QdsAYDrKFcJOTK_nnp_TlcvjgS2XaSfw">\n' if not route and origin else ""
    policy = f'<meta http-equiv="Content-Security-Policy" content="{escape(PUBLIC_CSP if origin else CSP, quote=True)}">\n' if static else ""
    referrer = '<meta name="referrer" content="no-referrer">\n' if static else ""
    hero_preload = '<link rel="preload" as="image" href="/assets/garden-hero.webp" fetchpriority="high">\n' if not route else ""
    # The worksheet editor waits for these modules, so fetch them alongside its deferred scripts.
    worksheet_modules = "".join(f'<link rel="modulepreload" href="/{name}.js">\n' for name in
                                ("lesson-transfer", "lesson-session", "private-surface")) if route == "tools/chinese-worksheet" else ""
    return (f'<title>{escape(page.title)}</title>\n'
            f'<meta name="description" content="{escape(page.description, quote=True)}">\n'
            f'<meta name="robots" content="{robots}">\n'
            f'{verification}{hero_preload}{worksheet_modules}'
            '<link rel="icon" href="/assets/brand-mark.svg" type="image/svg+xml">\n'
            '<link rel="apple-touch-icon" href="/assets/brand-180.png">\n'
            '<link rel="manifest" href="/assets/brand.webmanifest">\n'
            '<meta name="theme-color" content="#173c34">\n'
            f'{canonical}{og}{referrer}{policy}')


def shell_header(route):
    current = ("home" if not route else "desk" if route == "workbench" else
               "account" if route == "account" else "resources" if route.startswith(("tools/", "reading", "resources", "zh-worksheet")) else "")
    entries = (("home", "/", "首頁"), ("resources", "/resources/", "學習資源"),
               ("desk", "/workbench/", "我的練習桌"), ("account", "/account/", "帳號"))
    links = []
    for key, href, label in entries:
        current_attr = ' aria-current="page"' if key == current else ''
        links.append(f'<a href="{href}"{current_attr}>{label}</a>')
    links = "".join(links)
    mobile_current = ("home" if not route else "reading" if route.startswith("reading") else
                      "desk" if route == "workbench" else "tools" if route.startswith(("tools/", "resources", "zh-worksheet")) else "")
    mobile_entries = (("home", "/", "首頁"), ("tools", "/resources/", "工具"),
                      ("reading", "/reading/library/", "閱讀"), ("desk", "/workbench/", "練習桌"))
    mobile_links = "".join(f'<a href="{href}"' + (' aria-current="page"' if key == mobile_current else '') + f'>{label}</a>'
                           for key, href, label in mobile_entries)
    return ('<a class="unified-skip" href="#main">跳至主要內容</a><header class="unified-header">'
            '<a class="unified-brand" href="/" aria-label="字樹花園"><img src="/assets/brand-mark.svg" width="32" height="32" alt=""><span class="brand-parent">字樹花園</span></a>'
            f'<nav aria-label="主要導覽">{links}</nav></header><nav class="mobile-tabbar" aria-label="手機主要導覽">{mobile_links}</nav>')

SHELL_FOOTER = ('<footer id="contact" class="unified-footer"><a class="unified-brand" href="/">'
                '<img src="/assets/brand-mark.svg" width="32" height="32" alt="">字樹花園</a>'
                '<nav aria-label="其他連結"><a href="/app/">字樹花園 App</a>'
                '<a href="https://www.facebook.com/profile.php?id=61594719447092&amp;locale=zh_TW" target="_blank" rel="noopener noreferrer">Facebook 粉絲團 ↗</a>'
                '<a href="/account/#support">使用支援</a>'
                '<a href="/privacy/">隱私權政策</a>'
                '<a href="/credits/">資料來源與授權</a>'
                '<a href="mailto:hello@wordtreegarden.com">聯絡我們</a></nav></footer>')


def render_page(site, route, origin=None, *, static=False):
    if route in PRIVATE_PAGES:
        page = PRIVATE_PAGES[route]
        origin = None
    else:
        page = PAGES[route]
    template = site / {
        "resources": "resources.html",
        "curriculum": "curriculum.html",
        "account": "account.html",
        "privacy": "privacy.html",
        "credits": "credits.html",
        "english-story-exam": "english-story-exam.html",
        "math-exam": "math-exam.html",
        "chinese-idioms": "idiom-exam.html",
        "exam": "exam.html",
        "reading": "reading.html",
        "reading-library": "reading-library.html",
    }.get(page.subject, "index.html")
    html = template.read_text(encoding="utf-8")
    if page.subject in ("resources", "account", "curriculum", "exam", "privacy", "credits"):
        html = html.replace("<body>", '<body class="parent-surface">', 1)
    html = html.replace("<!-- page metadata -->", page_metadata(page, route, origin, static), 1)
    if page.subject in ("curriculum", "account", "resources", "privacy", "credits", "english-story-exam", "math-exam", "chinese-idioms"):
        html = html.replace("<main>", '<main id="main">', 1).replace('<main class="curriculum">', '<main id="main" class="curriculum">', 1)
        html = html.replace("</head>", '<link rel="stylesheet" href="/unified.css">\n</head>', 1)
        if page.subject == "math-exam":
            html = html.replace("<!-- math guide -->", week_plan() + tool_guide(page.subject).replace("<h3>快速使用</h3>", math_topics() + "<h3>快速使用</h3>", 1), 1)
        if page.subject == "chinese-idioms":
            html = html.replace("<!-- idiom guide -->", tool_guide(page.subject).replace("<h3>快速使用</h3>", idiom_list() + "<h3>快速使用</h3>", 1), 1)
        html = html.replace("<!-- week plan -->", week_plan(), 1)
        return html.replace("<!-- shared header -->", shell_header(route), 1).replace("<!-- shared footer -->", SHELL_FOOTER, 1)
    if page.subject in ("reading", "reading-library", "exam"):
        html = html.replace("</head>", '<link rel="stylesheet" href="/unified.css">\n</head>', 1)
        html = html.replace("<main>", '<main id="main">', 1)
        html = re.sub(r'<a class="skip" href="#main">.*?</a>', "", html, count=1, flags=re.S)
        html = re.sub(r'<header\b[^>]*>.*?</header>', lambda _: shell_header(route), html, count=1, flags=re.S)
        if re.search(r'<footer\b', html):
            html = re.sub(r'<footer\b[^>]*>.*?</footer>', lambda _: SHELL_FOOTER, html, count=1, flags=re.S)
        else:
            html = html.replace('</body>', SHELL_FOOTER + '</body>', 1)
    if page.subject == "reading":
        html = html.replace('<main id="main">', '<main id="main"><div class="reading-return"><a href="/reading/library/">← 返回閱讀圖書館</a></div>', 1)
        slug = route.removeprefix("reading/") if route.startswith("reading/") else None
        if slug in READING_LESSONS:
            lesson = READING_LESSONS[slug]
            html = html.replace("<h1>小書架，站起來了</h1>", f"<h1>{escape(lesson['title'])}</h1>")
            html = html.replace("書一本一本滑下來了。小安和小禾想了什麼辦法？", escape(lesson["intro"]))
            paragraphs = "\n".join(f'<p id="passage-{i}">{escape(text)}</p>' for i, text in enumerate(lesson["passages"], 1))
            html = re.sub(r'(<div id="story-passages">).*?(</div>)', lambda m: m.group(1) + paragraphs + m.group(2), html, count=1, flags=re.S)
            band, genre = reading_labels(lesson)
            html = html.replace('<p class="eyebrow">低年級閱讀</p>', f'<p class="eyebrow">{band}閱讀 · {escape(genre)}</p>', 1)
            html = re.sub(r'<img class="hero-art"[^>]*>', lambda _: reading_hero(slug, lesson), html, count=1)
            # Question stems are crawlable without JavaScript; answers stay in the interactive and parent views.
            stems = "".join(f"<li>{escape(item['q'])}</li>" for item in lesson["questions"])
            preview = (f'<section class="question-preview" aria-label="本篇練習題目"><h2>本篇 {len(lesson["questions"])} 題練習</h2>'
                       f'<ol>{stems}</ol><p>讀完文章後逐題作答；答案與文章線索會在作答回饋和家長解答中提供。</p></section>')
            html = html.replace('<div id="questions"></div>', f'<div id="questions">{preview}</div>{reading_diagram(slug)}', 1)
        return html
    if page.subject == "reading-library":
        html = html.replace('</head>', '<link rel="stylesheet" href="/print-system.css">\n</head>', 1)
        bands = {"low": "低年級", "middle": "中年級", "high": "高年級"}
        genre_labels = {"科學": "科普"}
        html = html.replace('data-slug="bookshelf"', f'data-topic="{escape(LEGACY_READING_TOPICS["bookshelf"], quote=True)}" data-slug="bookshelf"', 1)
        cards = "".join(f'<article class="lesson-card text-card" data-grade="{escape(item.get("gradeBand", "low"), quote=True)}" data-genre="{escape(item["genre"], quote=True)}" data-topic="{escape(item.get("topicGroup") or LEGACY_READING_TOPICS[slug], quote=True)}" data-slug="{slug}"><div><p class="eyebrow">{bands[item.get("gradeBand", "low")]} · {escape(genre_labels.get(item["genre"], item["genre"]))}</p><h2>{escape(item["title"])}</h2><p>{escape(item["intro"])}</p><a class="primary" href="/reading/{slug}/">開始閱讀 →</a></div></article>' for slug, item in READING_LESSONS.items())
        html = html.replace('      <div class="library-empty" hidden>', cards + '\n      <div class="library-empty" hidden>', 1)
        faq = f'<section class="tool-seo-guide" aria-label="家長常見問題"><h2>家長常見問題</h2>{faq_markup(LIBRARY_FAQ)}</section>'
        return html.replace('  </main>', faq + '\n  </main>', 1)
    if page.subject == "exam":
        html = html.replace('<div class="layout">', '<ol class="tool-steps" aria-label="製作流程"><li>1 教材</li><li>2 設定</li><li>3 預覽</li><li>4 列印 / PDF</li></ol><div class="layout">', 1)
        html = html.replace('<!-- page tools -->', tool_guide(page.subject) + '<!-- page tools -->', 1)
        return html.replace("<!-- page tools -->", "", 1).replace(
            '<ol class="tool-steps"', f'<details class="tool-navigation"><summary>其他學習工具</summary><nav aria-label="其他學習工具"><ul>{tool_links(route)}</ul></nav></details><ol class="tool-steps"', 1)
    html = html.replace('<html lang="zh-Hant">', f'<html lang="zh-Hant" data-tool="{page.subject}">', 1)
    tool_asset = "chinese" if page.subject == "zh" else "dictation" if page.subject in ("en", "spelling", "cards") else ""
    assets = (f'<link rel="stylesheet" href="/{tool_asset}.css">\n'
              f'<script defer src="/{tool_asset}.js"></script>\n') if tool_asset else ""
    if page.subject in ("en", "spelling", "cards"):
        assets = '<script defer src="/english-word-packs.js"></script>\n<script defer src="/english-sentence-packs.js"></script>\n' + assets
    html = html.replace("<!-- tool assets -->", assets, 1)
    directions = ("請啟用 JavaScript 以讀取本機保留的教材。" if page.subject == "workbench" else page.directions)
    initial = (f'<main id="main" class="static-intro wrap"><h1>{escape(page.heading)}</h1>'
               f'<p>{escape(page.description)}</p><p>{escape(directions)}</p>'
               f'<nav id="tools" aria-label="學習工具"><ul>{tool_links(route)}</ul></nav></main>')
    if route == "workbench":
        html = html.replace("</head>", '<link rel="stylesheet" href="/lesson-picker.css">\n'
                            '<script defer src="/reading-local-progress.js"></script>\n</head>', 1)
        initial = initial.replace('</main>', '<p><a href="/teacher/vocabulary.html">班級詞庫、歷史考卷與錯題複習 →</a></p></main>')
    if page.subject in ("zh", "workbench"):
        initial = initial.replace('</main>', '<p id="tool-startup-status" role="status" hidden>'
                                  '練習工具無法載入，請重新整理後再試。</p></main>')
        # The deferred site script replaces the static shell when it runs.
        html = html.replace('</head>', """<script>
document.addEventListener('DOMContentLoaded', () => {
  const status = document.getElementById('tool-startup-status');
  if (status) status.hidden = false;
});
</script>
</head>""", 1)
    if not route:
        actions = ('<div class="garden-actions" id="learning"><a class="wtg-action wtg-primary" href="/tools/chinese-exam/"><strong>國語考卷</strong><small>選課出題，含注音與生字</small></a>'
                   '<a class="wtg-action wtg-primary" href="/tools/chinese-worksheet/"><strong>國字練習紙</strong><small>筆順、注音、田字格</small></a>'
                   '<a class="wtg-action" href="/tools/chinese-idioms/"><strong>成語練習單</strong><small>120 則，低、中、高年級</small></a>'
                   '<a class="wtg-action" href="/tools/math-exam/"><strong>數學考卷</strong><small>一到六年級，選單元出題</small></a>'
                   '<a class="wtg-action" href="/resources/#english"><strong>英文練習</strong><small>單字、句型、聽寫、短文</small></a>'
                   '<a class="wtg-action" href="/reading/library/"><strong>閱讀故事</strong><small>60 篇短文與題目</small></a></div>')
        app = ('<section class="home-app" id="app-download"><h2>字樹花園 App</h2>'
               '<p>在 iPhone 或 iPad 練習英文單字、聽音與拼字。</p><a class="wtg-text" href="/app/">字樹花園 App 介紹</a> '
               '<a class="wtg-text" href="https://apps.apple.com/tw/app/id6797821317">在 App Store 下載</a></section>')
        initial = initial.replace('<nav id="tools"', actions + '<nav id="tools"', 1)
        initial = initial.replace('</main>', app + '</main>', 1)
    if page.subject in GUIDE_TOPICS:
        html = html.replace('<!-- shared footer -->', tool_guide(page.subject) + '<!-- shared footer -->', 1)
    return html.replace("<!-- shared header -->", shell_header(route), 1).replace("<!-- shared footer -->", SHELL_FOOTER, 1).replace("<!-- page content -->", initial, 1)


def render_worksheet(source, vendor, static=False):
    html = source.decode("utf-8-sig")
    html = "\n".join(line for line in html.splitlines() if not re.search(r"https://fonts\.(googleapis|gstatic)\.com", line))
    for item in vendor:
        html = html.replace(item["url"], "/vendor/" + item["file"])
    html = html.replace("</head>", '<link rel="stylesheet" href="/worksheet-print.css">\n<link rel="stylesheet" href="/unified.css">\n<script>if(window.self!==window.top)document.documentElement.classList.add("embedded-worksheet")</script>\n</head>', 1)
    html = re.sub(r'(<body\b[^>]*>)', lambda m: m.group(1) + shell_header("zh-worksheet") + '<nav class="worksheet-textbook-link" aria-label="課本練習"><a href="/tools/chinese-worksheet/?source=textbook">依課本選課</a></nav>', html, count=1)
    html = html.replace('<header class="minimal-header">', '<div class="minimal-header">', 1).replace('</header>\n\n    <!-- 2. Main Hero', '</div>\n\n    <!-- 2. Main Hero', 1)
    html = html.replace('<main class="hero-section">', '<main id="main" class="hero-section">', 1)
    html = html.replace('</body>', SHELL_FOOTER + '</body>', 1)
    head = f'<meta name="robots" content="{ROBOTS_PRIVATE}">\n' + '<style>.worksheet-textbook-link{padding:.75rem 1rem;text-align:center}.worksheet-textbook-link a{font-weight:700}.embedded-worksheet .worksheet-textbook-link{display:none}@media print{.worksheet-textbook-link{display:none}}</style>\n'
    if static:
        head += f'<meta http-equiv="Content-Security-Policy" content="{escape(CSP, quote=True)}">\n'
        # The public build has no course catalog. Go directly to the manual worksheet.
        head += """<style>
.home-task-grid, #smartCard, .secondary-actions, .task-nav-more,
.legacy-course-field, #legacyWorksheetEdition, #resetAppBtn {
    display: none !important;
}
</style>
"""
        html = html.replace('href="index.html" data-workspace-link aria-current="page">首頁',
                            'href="/">回字樹花園', 1)
        html = html.replace("今天想幫孩子練習什麼？", "自訂國字練習紙", 1)
        html = html.replace("依照學校進度，練生字、出考卷、複習錯題。",
                            "貼上要練習的國字，更新預覽後即可列印或存成 PDF。", 1)
        html = html.replace('id="legacyControls" class="container mt-4" style="display: none;"',
                            'id="legacyControls" class="container mt-4 show-controls"', 1)
        # The legacy generate handler saves the selection whenever this ID exists.
        # A manual worksheet must leave the existing course preference intact.
        html = html.replace('id="lessonSelect" ', "", 1)
        html = html.replace('<script src="recommendationEngine.js"></script>', "", 1)
        html = html.replace('<script src="script.js"></script>',
                            '<script src="script.js?mode=public-manual"></script>', 1)
        # Keep the original DOM IDs for the local worksheet, but omit navigation to private tools.
        html = re.sub(r'(<a\b[^>]*?)href="(?:vocabulary|learning|backup|review|sync)\.html"([^>]*>)',
                      r'\1style="display:none!important"\2', html)
        html = re.sub(r'<div class="footer-action">.*?class="feedback-hint">.*?</div>\s*</div>', "", html, flags=re.S)
    return html.replace("<head>", "<head>\n" + head, 1).encode("utf-8")
