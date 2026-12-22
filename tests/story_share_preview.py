"""Check the local-only Red Hat preview and the deployable artifact boundary."""

import argparse
from contextlib import contextmanager
from functools import partial
from hashlib import sha256
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from io import BytesIO
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
from threading import Thread
from urllib.parse import urlsplit

from PIL import Image
from playwright.sync_api import expect, sync_playwright


ROOT = Path(__file__).resolve().parents[1]
BUILDER = Path("tools/build_story_preview.mjs")
STORIES = Path("edu-hub/site/shared-stories")
STORY_NAME = "the-red-hat.json"
EXERCISE_NAME = "the-red-hat.exercises.json"
PARAGRAPHS = [
    "Sam had a red hat. Sam put the hat on a bag.",
    "A cat had mud on it. The cat sat on the hat.",
    "The hat had mud on it. Ben got Sam a rag.",
    "Sam got the mud off the hat. Sam put the hat on.",
]
COLORS = ["#d13b46", "#41985e", "#496cc9", "#e8af43"]
SCENE_ALTS = [
    "Sam 的紅帽子放在袋子上。",
    "身上有泥巴的貓坐在紅帽子上。",
    "Ben 拿抹布給 Sam，紅帽子上沾著泥巴。",
    "Sam 戴上清理乾淨的紅帽子。",
]


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


@contextmanager
def local_site(directory):
    handler = partial(QuietHandler, directory=str(directory))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            yield f"http://127.0.0.1:{server.server_port}/"
        finally:
            server.shutdown()
            thread.join()


def build(out, *options, root=ROOT, package_test=False, error=None):
    env = {**os.environ, "NODE_ENV": "test" if package_test else "production"}
    result = subprocess.run(
        ["node", str(root / BUILDER), "--story", "the-red-hat", "--out", str(out), *options],
        cwd=root, env=env, capture_output=True, text=True, encoding="utf-8",
    )
    if error:
        assert result.returncode == 1 and error in result.stderr, result
    else:
        assert result.returncode == 0, result


def fixture_previews(temp):
    art_path = temp / "synthetic.png"
    art = Image.new("RGB", (112, 80))
    for index, color in enumerate(COLORS):
        x, y = index % 2 * 56, index // 2 * 40
        art.paste(color, (x, y, x + 56, y + 40))
    art.save(art_path)
    image = ("--storyboard", str(art_path))
    test_pin = ("--test-storyboard-sha256", sha256(art_path.read_bytes()).hexdigest())

    build(temp / "wrong-hash", *image, error="Storyboard SHA-256")
    build(temp / "production-override", *image, *test_pin, error="requires NODE_ENV=test")
    build(ROOT / "tools", error="outside the repository")
    if os.name != "nt":
        link = temp / "repo-link"
        link.symlink_to(ROOT, target_is_directory=True)
        build(link / "never-created", error="outside the repository")

    # Exercise the real CLI with altered inputs in a disposable source tree.
    source = temp / "source"
    (source / BUILDER.parent).mkdir(parents=True)
    shutil.copyfile(ROOT / BUILDER, source / BUILDER)
    shutil.copytree(ROOT / STORIES, source / STORIES)
    exercise_path = source / STORIES / EXERCISE_NAME
    story_path = source / STORIES / STORY_NAME
    baseline_exercises = exercise_path.read_text(encoding="utf-8")
    for key, wrong_value in (("storyId", "wrong"), ("contentVersion", 2), ("contentHash", "0" * 64)):
        exercises = json.loads(baseline_exercises)
        exercises[key] = wrong_value
        exercise_path.write_text(json.dumps(exercises), encoding="utf-8")
        build(temp / "bad-identity", root=source, error=f"disagree on {key}")
    for activity in ("visualVocabulary", "spelling"):
        exercises = json.loads(baseline_exercises)
        exercises[activity][0]["vocabularyId"] = "missing-word"
        exercise_path.write_text(json.dumps(exercises), encoding="utf-8")
        build(temp / "bad-vocabulary", root=source, error="Vocabulary does not appear in the story: missing-word")
    exercises = json.loads(baseline_exercises)
    exercises["storyOrder"]["cards"][0]["paragraphId"] = exercises["storyOrder"]["cards"][1]["paragraphId"]
    exercise_path.write_text(json.dumps(exercises), encoding="utf-8")
    build(temp / "bad-order", root=source, error="must reference each of the four paragraphs")
    exercises = json.loads(baseline_exercises)
    exercises["parentAnswers"]["comprehension"][0]["evidenceSentenceIds"] = ["missing-sentence"]
    exercise_path.write_text(json.dumps(exercises), encoding="utf-8")
    build(temp / "bad-evidence", root=source, error="Comprehension evidence is missing: where-hat")
    exercise_path.write_text(baseline_exercises, encoding="utf-8")
    story = json.loads(story_path.read_text(encoding="utf-8"))
    story["paragraphs"][0]["text"] += " Changed."
    story_path.write_text(json.dumps(story), encoding="utf-8")
    build(temp / "bad-body", root=source, error="body does not match contentHash")
    story = json.loads((ROOT / STORIES / STORY_NAME).read_text(encoding="utf-8"))
    story["vocabulary"][0]["spelling"] = "absent"
    exercises = json.loads(baseline_exercises)
    exercises["visualVocabulary"][0]["vocabularyId"] = story["vocabulary"][0]["id"]
    story_path.write_text(json.dumps(story), encoding="utf-8")
    exercise_path.write_text(json.dumps(exercises), encoding="utf-8")
    build(temp / "bad-vocabulary", root=source, error="Vocabulary does not appear in the story: cr-1.6/sam")
    for name in ("wrong-hash", "production-override", "bad-identity", "bad-body",
                 "bad-vocabulary", "bad-order", "bad-evidence"):
        assert not (temp / name).exists(), name

    illustrated, text_only = temp / "illustrated", temp / "text-only"
    build(illustrated, *image, *test_pin, package_test=True)
    build(text_only)
    return illustrated, text_only


def report_invalid_requests(context, url):
    external = []
    origin = urlsplit(url).netloc

    def check_route(route):
        target = urlsplit(route.request.url)
        if target.scheme != "http" or target.netloc != origin:
            external.append(route.request.url)
            route.abort()
        else:
            route.continue_()

    context.route("**/*", check_route)
    return external


def go_to_cover(page, url):
    page.goto(url, wait_until="load")
    expect(page.get_by_role("heading", name="The Red Hat")).to_be_visible()
    expect(page.get_by_text("內部預覽，未公開")).to_be_visible()
    expect(page.locator("meta[name=robots]")).to_have_attribute("content", "noindex, nofollow, noarchive")
    expect(page.get_by_role("button", name="上一頁")).to_be_disabled()


def verify_geometry(page):
    assert page.evaluate("document.documentElement.scrollWidth === window.innerWidth"), "horizontal overflow"
    controls = page.locator("button:visible, summary:visible")
    for control in controls.all():
        assert control.bounding_box()["height"] >= 44, control.text_content()


def verify_scene(page, index):
    frame = page.locator("#artwork")
    expect(frame).to_have_class(f"scene scene-{index}")
    expect(frame.get_by_role("img")).to_have_attribute("alt", SCENE_ALTS[index])
    with Image.open(BytesIO(frame.screenshot())) as rendered:
        assert abs(rendered.height - rendered.width * 80 / 112) <= 1
        color = rendered.convert("RGB").getpixel((rendered.width // 2, rendered.height // 2))
    assert "#%02x%02x%02x" % color == COLORS[index], (index, color)


def exercise(page):
    expect(page.get_by_role("heading", name="讀後練習")).to_be_focused()
    expect(page.locator("blockquote")).to_have_count(0)
    expect(page.locator("#parent-content")).to_be_empty()
    expect(page.locator(".answer-feedback[data-correct]")).to_have_count(0)
    expect(page.locator("#spelling input")).to_have_count(4)
    expect(page.locator("#comprehension fieldset")).to_have_count(4)
    assert all(input_value == "" for input_value in page.locator("#spelling input").evaluate_all("inputs => inputs.map(i => i.value)"))
    assert page.locator("#comprehension :checked").count() == 0

    expect(page.locator("#word-cards summary")).to_have_text(["red", "hat", "bag", "cat", "mud", "rag", "sat", "on"])
    vocabulary = page.locator(".word-card").filter(has=page.get_by_text("hat", exact=True))
    expect(vocabulary).not_to_contain_text("/hæt/")
    vocabulary.locator("summary").press("Enter")
    expect(vocabulary).to_contain_text("/hæt/")
    expect(vocabulary).to_contain_text("帽子")
    expect(vocabulary.locator("blockquote")).to_have_text("Sam had a red hat.")

    fields = page.locator("#spelling form")
    for index, missing in enumerate(("a", "b", "d", "a")):
        form = fields.nth(index)
        field = form.locator("input")
        result = form.get_by_role("status")
        expect(result).to_be_empty()
        if index == 0:
            form.get_by_role("button").click()
            expect(result).to_be_empty()
            field.fill("x")
            field.press("Enter")
            expect(result).to_contain_text("答錯了")
            expect(result.locator("blockquote")).to_have_text("Sam had a red hat.")
        field.fill(missing)
        expect(result).to_be_empty()
        field.press("Enter")
        expect(result).to_contain_text("答對了")
        expect(result.locator("blockquote")).to_have_count(1)

    order = page.locator("#order-cards")
    cards = [
        "帽子沾了泥巴，Ben 拿來抹布。", "Sam 把紅帽子放在袋子上。",
        "Sam 清掉泥巴，戴上帽子。", "身上有泥巴的貓坐在帽子上。",
    ]
    expect(order.locator("li > div > span")).to_have_text(cards)
    page.get_by_role("button", name="檢查排序").click()
    expect(page.locator("#order-feedback")).to_contain_text("答錯了")
    for card in [cards[1], cards[3], cards[3]]:
        order.get_by_role("button", name=f"往前移：{card}").press("Enter")
    expect(page.locator("#order-feedback")).to_be_empty()
    expect(order.locator("li > div > span")).to_have_text([cards[i] for i in (1, 3, 0, 2)])
    page.get_by_role("button", name="檢查排序").click()
    expect(page.locator("#order-feedback")).to_contain_text("答對了")
    expect(page.locator("#order-feedback blockquote")).to_have_count(8)

    for index, choice in enumerate(("袋子上", "身上有泥巴的貓坐在帽子上", "一塊抹布", "戴上帽子")):
        form = page.locator("#comprehension form").nth(index)
        result = form.get_by_role("status")
        expect(result).to_be_empty()
        if index == 0:
            form.get_by_role("radio", name="桌子下").check()
            expect(result).to_be_empty()
            form.get_by_role("button").click()
            expect(result).to_contain_text("答錯了")
            expect(result.locator("blockquote")).to_have_text("Sam put the hat on a bag.")
        form.get_by_role("radio", name=choice).check()
        expect(result).to_be_empty()
        form.get_by_role("button").click()
        expect(result).to_contain_text("答對了")
        assert result.locator("blockquote").count() >= 1

    expect(page.locator("#parent-content")).to_be_empty()
    page.locator("#parent-answers summary").press("Enter")
    expect(page.locator("#parent-content")).to_be_visible()
    expect(page.locator("#parent-content ol").first.locator("li")).to_have_text([cards[i] for i in (1, 3, 0, 2)])
    page.locator("#parent-answers summary").press("Enter")
    expect(page.locator("#parent-content")).to_be_hidden()


def check_preview(browser, directory, illustrated):
    with local_site(directory) as url, browser.new_context(viewport={"width": 390, "height": 844}, reduced_motion="reduce") as context:
        external = report_invalid_requests(context, url)
        page = context.new_page()
        page.add_init_script("window.policyViolations = []; document.addEventListener('securitypolicyviolation', e => window.policyViolations.push(e.blockedURI));")
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        go_to_cover(page, url)
        if illustrated:
            verify_scene(page, 0)
        else:
            expect(page.get_by_role("img")).to_have_count(0)
            assert not (directory / "storyboard.png").exists()
        expect(page.locator("html")).to_have_css("scroll-behavior", "auto")
        verify_geometry(page)

        for index, text in enumerate(PARAGRAPHS):
            name = "開始閱讀" if index == 0 else "下一頁"
            page.get_by_role("button", name=name).press("Enter")
            expect(page.locator("#page-number")).to_have_text(f"第 {index + 1} / 4 頁")
            expect(page.locator(".story-paragraph")).to_have_text(text)
            expect(page.get_by_role("heading", name="The Red Hat")).to_be_focused()
            if illustrated:
                verify_scene(page, index)
            verify_geometry(page)
            if index == 0:
                word = page.get_by_role("button", name="red", exact=True)
                word.press("Enter")
                expect(page.locator("#word-hint")).to_have_text("red /ɹɛd/ · 紅色")
                word.press("Enter")
                expect(page.locator("#word-hint")).to_be_empty()
        page.get_by_role("button", name="上一頁").click()
        expect(page.locator(".story-paragraph")).to_have_text(PARAGRAPHS[2])
        page.get_by_role("button", name="下一頁").click()
        page.get_by_role("button", name="開始練習").click()
        verify_geometry(page)
        if illustrated:
            exercise(page)
            verify_geometry(page)
            page.get_by_role("button", name="回到故事").click()
            expect(page.locator(".story-paragraph")).to_have_text(PARAGRAPHS[3])
        else:
            expect(page.get_by_role("heading", name="讀後練習")).to_be_visible()
        assert not external, external
        assert not errors, errors
        assert page.evaluate("window.policyViolations") == []
        assert context.cookies() == []
        assert page.evaluate("""async () => [
            localStorage.length, sessionStorage.length, (await indexedDB.databases()).length,
            (await caches.keys()).length, (await navigator.serviceWorker.getRegistrations()).length
        ]""") == [0, 0, 0, 0, 0]


def check_release_artifact(directory):
    assert (directory / "index.html").is_file(), directory
    markers = [
        b"the-red-hat", b"story-preview/", b'class="story-preview"', b"story-data.js", b"storyboard-red-hat",
        b"build_story_preview.mjs", b"shared-stories", "內部預覽，未公開".encode(),
        *(sentence.strip().lower().encode() for paragraph in PARAGRAPHS for sentence in paragraph.split(".") if sentence),
    ]
    text_extensions = {".html", ".json", ".js", ".mjs", ".xml", ".webmanifest", ".txt", ".css", ".map"}
    for path in directory.rglob("*"):
        name = path.relative_to(directory).as_posix().lower().encode()
        assert not any(marker in name for marker in markers), path
        if path.is_file() and path.suffix.lower() in text_extensions:
            data = path.read_bytes().lower()
            for marker in markers:
                assert marker not in data, (path, marker)
    print(f"Release artifact excludes the preview, routes, cache entries and story text: {directory}")


def capture(browser, directory, screenshots):
    screenshots.mkdir(parents=True, exist_ok=True)
    with local_site(directory) as url:
        for width, height in [(390, 844), (1280, 900)]:
            with browser.new_context(viewport={"width": width, "height": height}, reduced_motion="reduce") as context:
                external = report_invalid_requests(context, url)
                page = context.new_page()
                go_to_cover(page, url)
                image = page.locator("#artwork img")
                for index in range(5):
                    expect(image).to_be_visible()
                    assert image.evaluate("img => img.complete && img.naturalWidth > 0")
                    verify_geometry(page)
                    label = "cover" if index == 0 else f"page-{index}"
                    page.screenshot(path=screenshots / f"{width}-{label}.png", full_page=True)
                    page.locator("#next").click()
                expect(page.get_by_role("heading", name="讀後練習")).to_be_visible()
                verify_geometry(page)
                page.screenshot(path=screenshots / f"{width}-practice.png", full_page=True)
                assert not external, external
    print(f"Captured cover, four pages and practice at both widths: {screenshots}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--release", nargs="+", type=Path, help="Existing Hub, Legacy and Family artifacts")
    parser.add_argument("--preview", type=Path, help="Capture an existing real illustrated preview")
    parser.add_argument("--screenshots", type=Path)
    args = parser.parse_args()
    if bool(args.preview) != bool(args.screenshots) or (args.preview and args.release):
        parser.error("--preview and --screenshots must be used together and without --release")
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel="chrome")
        try:
            if args.preview:
                capture(browser, args.preview, args.screenshots)
                return
            with tempfile.TemporaryDirectory(prefix="story-share-preview-") as path:
                illustrated, text_only = fixture_previews(Path(path))
                check_preview(browser, illustrated, illustrated=True)
                check_preview(browser, text_only, illustrated=False)
        finally:
            browser.close()
    for directory in args.release or []:
        check_release_artifact(directory)
    print("Chrome preview checks passed with both synthetic artwork and text only")


if __name__ == "__main__":
    main()
