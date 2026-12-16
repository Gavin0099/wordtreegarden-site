"""Private 115-1 acceptance. Never emits source text, screenshots or PDFs."""

import argparse, hashlib, importlib.util, io, json, re, sys, tempfile, threading, zipfile
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from pypdf import PdfReader
from PIL import ImageChops
from r11ux_curriculum_private_helper import (
    SOURCE_NAMES,
    digest,
    import_browser_files,
    load_verified_source,
    run_safely,
    separated,
)
import pypdfium2 as pdfium


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def key(r):
    return (r["academic_year"], r["publisher"], r["grade"], r["semester"], r["lesson"])


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--source", type=Path, required=True)
    p.add_argument("--directory", type=Path, required=True)
    p.add_argument("--receipt", type=Path, required=True)
    p.add_argument("--parser", type=Path)
    p.add_argument("--archive", type=Path)
    p.add_argument("--boundary-only", action="store_true")
    a = p.parse_args()
    print("Stage: source and directory verification", flush=True)
    separated(a.source, a.directory, a.receipt)
    raw, c, matches, excluded = load_verified_source(a.source, a.parser)
    names = SOURCE_NAMES
    workbook = digest(raw[names[3]])
    print("Stage: public boundary verification", flush=True)
    # Long contiguous sequences from individual private records detect copied content,
    # while avoiding single-character/common-word false positives. Also check exact files.
    signatures = set()
    for edition in c["editions"]:
        for lesson in edition["lessons"]:
            chars = "".join(
                x["character"]
                for x in lesson.get("characters", [])
                if isinstance(x.get("character"), str)
            )
            for i in range(max(0, len(chars) - 11)):
                signatures.add(chars[i : i + 12])
    assert signatures
    scanned = 0
    array_pattern = re.compile(
        r'\[(?:\s*"(?:\\u[0-9a-fA-F]{4}|[^"\\])"\s*,){11,}\s*"(?:\\u[0-9a-fA-F]{4}|[^"\\])"\s*\]'
    )
    single_array_pattern = re.compile(
        r"\[(?:\s*'(?:\\u[0-9a-fA-F]{4}|[^'\\])'\s*,){11,}\s*'(?:\\u[0-9a-fA-F]{4}|[^'\\])'\s*\]"
    )

    def scan(data, depth=0):
        nonlocal scanned
        scanned += 1
        assert digest(data) not in {
            digest(x) for x in raw.values()
        }, "private source file found in public build"
        text = data.decode("utf-8", errors="replace")
        # Decode escaped Unicode before examining contiguous CJK runs.
        text = re.sub(
            r"(?:\\u[0-9a-fA-F]{4}){12,}",
            lambda m: m.group().encode("ascii").decode("unicode_escape"),
            text,
        )
        for run in re.findall(r"[\u3400-\u9fff]{12,}", text):
            assert not any(
                run[i : i + 12] in signatures for i in range(len(run) - 11)
            ), "private sequence found in public build"
        # JSON/JS arrays of individually quoted characters, including escaped form.
        for match in array_pattern.finditer(text):
            chars = "".join(json.loads(match.group()))
            assert not any(
                chars[i : i + 12] in signatures for i in range(len(chars) - 11)
            ), "private array sequence found in public build"
        for match in single_array_pattern.finditer(text):
            chars = "".join(
                json.loads('"' + token + '"')
                for token in re.findall(
                    r"'((?:\\u[0-9a-fA-F]{4}|[^'\\]))'", match.group()
                )
            )
            assert not any(
                chars[i : i + 12] in signatures for i in range(len(chars) - 11)
            ), "private JS array sequence found in public build"

        # Detect the source schema even when each character is stored in a
        # separate JSON object rather than as a contiguous string.
        def check_structure(value):
            if isinstance(value, list):
                chars = "".join(
                    x.get("character", "")
                    for x in value
                    if isinstance(x, dict)
                    and isinstance(x.get("character"), str)
                    and x.get("kind") in ("writing", "recognition")
                )
                assert not any(
                    chars[i : i + 12] in signatures
                    for i in range(max(0, len(chars) - 11))
                ), "private structured sequence found in public build"
                for item in value:
                    check_structure(item)
            elif isinstance(value, dict):
                for item in value.values():
                    check_structure(item)

        if text.lstrip().startswith(("{", "[")):
            try:
                parsed = json.loads(text)
            except (ValueError, RecursionError):
                pass
            else:
                check_structure(parsed)
        if data.startswith(b"PK\x03\x04"):
            assert depth < 4
            with zipfile.ZipFile(io.BytesIO(data)) as z:
                for name in z.namelist():
                    if not name.endswith("/"):
                        scan(z.read(name), depth + 1)

    # Negative controls use fabricated characters only and exercise plain,
    # array, escaped-array, and nested ZIP detection without saving samples.
    original = signatures
    synthetic = "天地玄黃宇宙洪荒日月盈昃"
    signatures = {synthetic}
    samples = [
        synthetic.encode(),
        json.dumps(list(synthetic), ensure_ascii=False).encode(),
        (
            "window.data=" + json.dumps(list(synthetic), ensure_ascii=True) + ";"
        ).encode(),
        (
            "window.data=[" + ",".join(chr(39) + x + chr(39) for x in synthetic) + "];"
        ).encode(),
        json.dumps(
            [{"character": x, "kind": "writing"} for x in synthetic], ensure_ascii=True
        ).encode(),
    ]
    zbuf = io.BytesIO()
    with zipfile.ZipFile(zbuf, "w") as archive:
        archive.writestr("fixture.js", samples[2])
    samples.append(zbuf.getvalue())
    for sample in samples:
        try:
            scan(sample)
        except AssertionError:
            pass
        else:
            raise AssertionError("Synthetic negative control was not detected")
    signatures = original
    scanned = 0
    # The serving tree must equal the deterministic closed build, including bytes.
    root = Path(__file__).resolve().parents[1]
    sys.path.insert(0, str(root / "tools"))
    spec_build = importlib.util.spec_from_file_location(
        "private_build", root / "tools/build_site.py"
    )
    build = importlib.util.module_from_spec(spec_build)
    spec_build.loader.exec_module(build)
    expected_build = build.build_hub()
    actual_paths = {
        f.relative_to(a.directory).as_posix()
        for f in a.directory.rglob("*")
        if f.is_file()
    }
    assert actual_paths == set(
        expected_build
    ), "public build does not match closed allowlist"
    assert all(
        (a.directory / name).read_bytes() == data
        for name, data in expected_build.items()
    ), "public build differs from deterministic output"
    assert not any(
        "api" in Path(name).parts for name in actual_paths
    ), "API file route found"
    assert not any(
        re.search(rb"""["']/api(?:/|["'?])""", data, re.IGNORECASE)
        for name, data in expected_build.items()
        if name.endswith((".js", ".html", ".json"))
    ), "API reference found"
    for file in a.directory.rglob("*"):
        if file.is_file():
            scan(file.read_bytes())
    if a.archive:
        scan(a.archive.read_bytes())
    if a.boundary_only:
        a.receipt.parent.mkdir(parents=True, exist_ok=True)
        a.receipt.write_text(
            json.dumps(
                {
                    "status": "passed",
                    "workbook_rebuilt_comparison": True,
                    "source_signatures": len(signatures),
                    "files_and_nested_members_scanned": scanned,
                    "synthetic_negative_controls": 6,
                    "closed_build_allowlist": True,
                    "api_file_routes": 0,
                },
                indent=2,
            )
            + "\n",
            encoding="utf-8",
        )
        print("Private source boundary checks passed.")
        return
    print("Stage: private browser verification", flush=True)
    handler = partial(Quiet, directory=str(a.directory.resolve()))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        base = f"http://127.0.0.1:{server.server_port}"
        try:
            with sync_playwright() as pw:
                browser = pw.chromium.launch(channel="chrome")
                with browser.new_context(service_workers='block', locale="zh-TW", accept_downloads=True) as ctx:
                    blocked = []

                    def route(r):
                        if r.request.url.startswith(base + "/"):
                            r.continue_()
                        else:
                            blocked.append(1)
                            r.abort()

                    ctx.route("**/*", route)
                    page = ctx.new_page()
                    errors = []
                    page.on("pageerror", lambda _: errors.append(1))
                    page.goto(base + "/tools/chinese-curriculum/")
                    import_browser_files(page, raw)
                    courses = page.evaluate(
                        'JSON.parse(localStorage.getItem("edu-r11p-curricula-v1"))'
                    )
                    assert len(courses) == 18
                    observed = set()
                    lookup_count = 0
                    selected = None
                    for course in courses:
                        page.locator("#curriculum-publisher").select_option(
                            course["publisher"]
                        )
                        page.locator("#curriculum-grade").select_option(
                            str(course["grade"])
                        )
                        opts = page.locator("#curriculum-lesson option").evaluate_all(
                            "(xs)=>xs.map(x=>x.value).filter(Boolean)"
                        )
                        expected = [str(x["number"]) for x in course["lessons"]]
                        assert opts == expected
                        for lesson in course["lessons"]:
                            page.locator("#curriculum-lesson").select_option(
                                str(lesson["number"])
                            )
                            observed.add(
                                (
                                    course["academicYear"],
                                    course["publisher"],
                                    course["grade"],
                                    course["semester"],
                                    lesson["number"],
                                )
                            )
                        if course["publisher"] not in {x[0] for x in (selected or [])}:
                            lesson = next(
                                x for x in course["lessons"] if x["characters"]
                            )
                            page.locator("#curriculum-lesson").select_option(
                                str(lesson["number"])
                            )
                            ch = lesson["characters"][0]["character"]
                            page.locator("#curriculum-characters").fill(ch)
                            page.locator(
                                "#curriculum-lookup button[type=submit]"
                            ).click()
                            assert (
                                page.locator("#lookup-results > li ol li").count() >= 1
                            )
                            selected = (selected or []) + [
                                (course["publisher"], course["grade"], lesson["number"])
                            ]
                            lookup_count += 1
                    assert (
                        observed == matches
                        and not observed & excluded
                        and lookup_count == 3
                    )
                    outputs = []
                    answer_rasters = set()
                    worksheet_rasters = set()
                    chosen_texts = set()
                    for publisher, grade, number in selected:
                        page.goto(base + "/tools/chinese-curriculum/")
                        options = [
                            (course, lesson)
                            for course in courses
                            if course["publisher"] == publisher
                            for lesson in course["lessons"]
                            if len(
                                [
                                    z
                                    for z in lesson["characters"]
                                    if z["kind"] == "writing"
                                ]
                            )
                            >= 2
                        ]
                        course, lesson = next(
                            (course, lesson)
                            for course, lesson in options
                            if "".join(
                                z["character"]
                                for z in lesson["characters"]
                                if z["kind"] == "writing"
                            )[:2]
                            not in chosen_texts
                        )
                        grade = course["grade"]
                        page.locator("#curriculum-publisher").select_option(publisher)
                        page.locator("#curriculum-grade").select_option(str(grade))
                        page.locator("#curriculum-lesson").select_option(
                            str(lesson["number"])
                        )
                        expected = "".join(
                            z["character"]
                            for z in lesson["characters"]
                            if z["kind"] == "writing"
                        )
                        page.evaluate('localStorage.removeItem("edu-week-v2")')
                        page.locator("#practice-lesson").click()
                        assert page.locator("#zh-input").input_value() == expected
                        edited = expected[:2]
                        chosen_texts.add(edited)
                        page.locator("#zh-input").fill(edited)
                        page.locator(".zh-readings summary").click()
                        reading = page.locator(".zh-reading-list input").first
                        reading.fill("ㄅㄚ")
                        page.locator("#zh-generate").click()
                        expect(page.locator("#zh-download")).to_be_enabled(
                            timeout=30000
                        )
                        engine = page.frame_locator(".zh-engine")
                        assert engine.locator(
                            "#sheets-container .zhuyin-box"
                        ).count() >= len(edited)
                        with page.expect_download(timeout=45000) as d:
                            page.locator("#zh-download").click()
                        worksheet = d.value.path().read_bytes()
                        assert worksheet.startswith(b"%PDF-") and len(worksheet) > 1000
                        worksheet_pages = len(PdfReader(io.BytesIO(worksheet)).pages)
                        assert worksheet_pages > 0
                        worksheet_image = (
                            pdfium.PdfDocument(worksheet)[0]
                            .render(scale=1)
                            .to_pil()
                            .convert("L")
                        )
                        worksheet_rasters.add(digest(worksheet_image.tobytes()))
                        page.locator("[data-save]").click()
                        expect(page.locator(".week-status")).to_contain_text("已保留")
                        recipe = page.evaluate("window.EduWeek.readChineseForExam()")
                        assert (
                            recipe["text"] == edited
                            and recipe["readings"][0]["zhuyin"] == "ㄅㄚ"
                        )
                        page.goto(base + "/tools/chinese-exam/")
                        page.locator(".import-week").click()
                        lines = page.locator("#words").input_value().splitlines()
                        assert [line.split()[0] for line in lines] == list(edited)
                        page.locator("#words").fill(
                            "\n".join(
                                (line if len(line.split()) > 1 else line + " ㄇㄚ")
                                for line in lines
                            )
                        )
                        page.locator("#generate").click()
                        expect(page.locator("#print")).to_be_enabled()
                        count = page.locator(".question").count()
                        assert count == len(edited)
                        child = page.locator(".question").all_text_contents()
                        page.evaluate(
                            "window.print = () => { window.__printCalled = true; }"
                        )
                        page.locator("#print").click()
                        assert page.evaluate("window.__printCalled === true")
                        page.emulate_media(media="print")
                        child_pdf = page.pdf(
                            format="A4",
                            prefer_css_page_size=True,
                            print_background=True,
                        )
                        reader = PdfReader(io.BytesIO(child_pdf))
                        assert (
                            child_pdf.startswith(b"%PDF-")
                            and len(child_pdf) > 1000
                            and len(reader.pages) > 0
                        )
                        # Render in memory only; assert the generated A4 page contains visible ink.
                        raster = (
                            pdfium.PdfDocument(child_pdf)[0]
                            .render(scale=1)
                            .to_pil()
                            .convert("L")
                        )
                        ink = sum(raster.histogram()[:240])
                        assert ink > 1000
                        assert all(
                            abs(float(p.mediabox.width) - 595.28) < 2
                            and abs(float(p.mediabox.height) - 841.89) < 2
                            for p in reader.pages
                        )
                        page.emulate_media(media="screen")
                        page.locator("#generate").click()
                        expect(page.locator("#print")).to_be_enabled()
                        assert page.locator(".question").all_text_contents() == child
                        page.locator("#answers").click()
                        assert page.locator(
                            ".question .character"
                        ).all_text_contents() == list(edited)
                        page.emulate_media(media="print")
                        answer_pdf = page.pdf(
                            format="A4",
                            prefer_css_page_size=True,
                            print_background=True,
                        )
                        answer_image = (
                            pdfium.PdfDocument(answer_pdf)[0]
                            .render(scale=1)
                            .to_pil()
                            .convert("L")
                        )
                        answer_rasters.add(digest(answer_image.tobytes()))
                        # Same PDF and layout with answer glyphs hidden isolates printed glyph ink.
                        page.add_style_tag(
                            content=".question .character { visibility: hidden !important; }"
                        )
                        hidden_pdf = page.pdf(
                            format="A4",
                            prefer_css_page_size=True,
                            print_background=True,
                        )
                        hidden_image = (
                            pdfium.PdfDocument(hidden_pdf)[0]
                            .render(scale=1)
                            .to_pil()
                            .convert("L")
                        )
                        difference = ImageChops.difference(answer_image, hidden_image)
                        changed_pixels = sum(difference.histogram()[1:])
                        assert changed_pixels > 10
                        page.emulate_media(media="screen")
                        outputs.append(
                            {
                                "worksheet_pdf_pages": worksheet_pages,
                                "child_exam_pdf_pages": len(reader.pages),
                                "answer_pdf_pages": len(
                                    PdfReader(io.BytesIO(answer_pdf)).pages
                                ),
                                "question_count": count,
                                "answer_glyph_ink_pixels": changed_pixels,
                            }
                        )
                    assert (
                        len(chosen_texts)
                        == len(answer_rasters)
                        == len(worksheet_rasters)
                        == 3
                    )
                    assert not blocked and not errors
                browser.close()
        finally:
            server.shutdown()
            thread.join()
    receipt = {
        "status": "passed",
        "workbook_sha256": workbook,
        "candidate_sha256": digest(raw[names[0]]),
        "comparison_sha256": digest(raw[names[1]]),
        "resolution_sha256": digest(raw[names[2]]),
        "verified_lessons": len(matches),
        "editions": len(courses),
        "isolated_excluded": len(excluded),
        "publisher_lookups": lookup_count,
        "boundary_signatures": len(signatures),
        "public_files_and_nested_members_scanned": scanned,
        "synthetic_negative_controls": 6,
        "closed_build_allowlist": True,
        "api_file_routes": 0,
        "workbook_rebuilt_comparison": True,
        "publisher_output_checks": outputs,
        "network": "loopback only",
        "note": "Three distinct worksheet and answer rasters; hiding answer glyphs changes each answer PDF. Identity checked in DOM; no glyph recognition or physical print.",
    }
    a.receipt.parent.mkdir(parents=True, exist_ok=True)
    a.receipt.write_text(json.dumps(receipt, indent=2) + "\n", encoding="utf-8")
    print("Private curriculum checks passed.")


if __name__ == "__main__":
    run_safely(main)
