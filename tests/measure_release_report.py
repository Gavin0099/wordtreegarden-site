"""Report discovery and measurement checks on a built public Hub, offline."""

import argparse
import json
import re
import threading
from functools import partial
from html.parser import HTMLParser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlencode, urlsplit
from xml.etree import ElementTree

ORIGIN = "https://wordtreegarden.com"
SITEMAP_NS = {"s": "http://www.sitemaps.org/schemas/sitemap/0.9"}
COVERAGE = {
    "tests/wavee_seo_discovery.py": [
        "canonical equals sitemap URL", "resources and llms.txt parity", "SEO metadata",
    ],
    "tests/grow_e01_measure.py": [
        "clean canonical/discovery URLs (no UTM)",
        "measure.js on public pages and absent on private, Family and teacher routes",
        "ordinary English tool generation, story and low reading events", "share and QR UTM",
    ],
    "tests/launch_l02_ga4.py": [
        "GA4 adapter configuration and private-route exclusion", "DNT/GPC and opt-out",
        "story and low reading event forwarding",
    ],
}
PROBES = {
    "name": "合成姓名甲",
    "word": "測試生字乙",
    "answer": "fixture-answer-47",
    "family": "fixture-family-58",
    "lesson": "fixture-lesson-69",
}
BANDS = ("low", "middle", "high")


class PageMeta(HTMLParser):
    def __init__(self, html):
        super().__init__()
        self.noindex = False
        self.feed(html)

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "meta" and (attrs.get("name") or "").lower() in {"robots", "googlebot"}:
            directives = re.split(r"[\s,]+", (attrs.get("content") or "").lower())
            self.noindex |= bool({"noindex", "none"} & set(directives))


def robots_groups(text):
    """Read user-agent groups and their path directives."""
    groups = []
    agents, rules = set(), []
    saw_rule = False
    for line in text.splitlines():
        field, _, value = line.split("#", 1)[0].partition(":")
        field, value = field.strip().lower(), value.strip()
        if field == "user-agent" and value:
            if saw_rule:
                groups.append((agents, rules))
                agents, rules, saw_rule = set(), [], False
            agents.add(value.lower())
        elif field in {"allow", "disallow"} and agents:
            saw_rule = True
            if value.startswith("/"):
                rules.append((value, field == "allow"))
    if agents:
        groups.append((agents, rules))
    return groups


def robots_allows(groups, agent, path):
    # Combine equally specific groups. A specific group replaces the wildcard.
    selected = agent if any(agent in agents for agents, _ in groups) else "*"
    matches = []
    for agents, rules in groups:
        if selected not in agents:
            continue
        for pattern, allowed in rules:
            prefix = pattern.removesuffix("$")
            regex = re.escape(prefix).replace(r"\*", ".*")
            if re.match(regex + (r"\Z" if pattern.endswith("$") else ""), path):
                matches.append((len(pattern), allowed))
    return max(matches, default=(0, True))[1]


def file_route(relative):
    route = "/" + relative
    return route.removesuffix("index.html") if route.endswith("/index.html") else route


# The English trial is packaged from another repository in release builds only. It is
# reached from the app page and intentionally has no canonical or sitemap entry.
UNLISTED = {ORIGIN + "/english-trial/try-one.html"}


def route_key(path):
    return unquote(path).removesuffix("/index.html").rstrip("/")


def result(checks, name, failures, **details):
    checks[name] = {"passed": not failures, "failures": failures, **details}


def discovery(build, report):
    checks = report["checks"]
    pages = {
        file_route(file.relative_to(build).as_posix()):
        PageMeta(file.read_text(encoding="utf-8")).noindex
        for file in sorted(build.rglob("*.html"))
    }
    public = {ORIGIN + path for path, noindex in pages.items() if not noindex}
    noindex = {route_key(path) for path, hidden in pages.items() if hidden}
    root = ElementTree.parse(build / "sitemap.xml").getroot()
    entries = [entry.text or "" for entry in root.findall("s:url/s:loc", SITEMAP_NS)]
    sitemap = set(entries)
    report.update(
        public_count=len(public), sitemap_count=len(entries),
        public_only=sorted(public - sitemap), sitemap_only=sorted(sitemap - public),
    )
    result(checks, "sitemap_inventory", [
        message for failed, message in (
            (not public, "no indexable HTML pages found"),
            (public - UNLISTED != sitemap, "indexable HTML and sitemap differ"),
            (len(entries) != len(sitemap), "sitemap contains duplicate URLs"),
        ) if failed
    ])
    result(checks, "noindex_excluded", sorted(
        url for url in sitemap if route_key(urlsplit(url).path) in noindex
    ), noindex_pages=len(noindex))
    groups = robots_groups((build / "robots.txt").read_text(encoding="utf-8-sig"))
    agents = ("*", "googlebot")
    blocked = [
        {"url": url, "agent": agent}
        for url in sorted(public)
        for agent in agents
        if not robots_allows(groups, agent, urlsplit(url).path)
    ]
    result(checks, "robots_allows_public", blocked, public_pages=len(public), agents=agents)


class LoopbackHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def input_probe(page):
    # The real tool parses user-entered words and hints before reporting generation.
    sample = "\n".join(f"fixture{key} | {value}" for key, value in PROBES.items())
    field = page.locator("#dictation-input")
    field.fill(sample + "||")
    page.locator("#dictation-generate").click()
    field.fill(sample)
    if field.input_value() != sample:
        raise ValueError("the form did not accept every synthetic marker")
    page.locator("#dictation-generate").click()
    page.locator(".word-card").first.wait_for()


def picture_tool(page, preview):
    page.locator("#english-picture-words").click()
    page.locator(preview).first.wait_for()


def story_exam(page):
    page.locator("#story-choice").press("ArrowDown")


def math_exam(page):
    page.locator("#math-units input").first.check()
    page.locator("#math-generate").click()
    page.locator(".math-page").first.wait_for()


def read_article(page):
    while page.locator("#story-next").is_visible():
        page.locator("#story-next").click()
    page.locator("#story-questions").click()
    # Select via the actual controls. The fixture's answer indices stay in the browser.
    answers = page.evaluate("questions.map(item => item.correct)")
    for i, answer in enumerate(answers, start=1):
        question = page.locator(f"#question-{i}")
        question.locator("input").nth(answer).check()
        question.locator("[data-check]").click()
        if i < len(answers):
            question.locator("[data-next]").click()


def marker_keys(text):
    """Find raw and escaped markers in URL, form or JSON payloads."""
    found = set()
    for _ in range(3):
        found.update(key for key, value in PROBES.items() if value.casefold() in text.casefold())
        decoded = re.sub(r"\\u([0-9a-fA-F]{4})", lambda m: chr(int(m[1], 16)), unquote(text))
        if decoded == text:
            break
        text = decoded
    return sorted(found)


def summarize(entries):
    summary = []
    for name, props in entries:
        parameters = props if isinstance(props, dict) else {}
        item = {"name": name, "parameter_keys": sorted(parameters)}
        if parameters.get("band") in BANDS:
            item["band"] = parameters["band"]
        summary.append(item)
    return summary


def browser_report(build, channel, checks):
    from playwright.sync_api import Error as PlaywrightError, sync_playwright

    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(LoopbackHandler, directory=build))
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    base = f"http://127.0.0.1:{server.server_port}"
    cases = [
        ("english_flashcards", "/tools/english-flashcards/", partial(picture_tool, preview=".word-card img"),
         [("tool_start", {"tool": "en_cards", "via": "example"}), ("tool_generate", {"tool": "en_cards"})]),
        ("picture_spelling", "/tools/english-spelling/", partial(picture_tool, preview=".picture-spelling-art img"),
         [("tool_start", {"tool": "en_spelling", "via": "example"}), ("tool_generate", {"tool": "en_spelling"})]),
        ("english_story_exam", "/tools/english-story-exam/", story_exam,
         [("tool_start", {"tool": "en_story_exam", "via": "example"}), ("tool_generate", {"tool": "en_story_exam"})]),
        ("math_exam", "/tools/math-exam/", math_exam,
         [("tool_start", {"tool": "math_exam", "via": "textbook"}), ("tool_generate", {"tool": "math_exam", "source": "textbook"})]),
        *((f"reading_{band}", f"/reading/{band}-story/", read_article,
           [("reading_start", {"band": band}), ("reading_complete", {"band": band})]) for band in BANDS),
        ("form_input", "/tools/english-flashcards/", input_probe,
         [("tool_start", {"tool": "en_cards", "via": "typed"}),
          ("generate_blocked", {"tool": "en_cards", "reason": "invalid_input"}),
          ("tool_generate", {"tool": "en_cards"})]),
    ]
    privacy_failures = []
    try:
        # Enable the adapter with a synthetic ID on loopback. Never load Google code.
        adapter = (build / "ga4.js").read_text(encoding="utf-8")
        adapter, hosts = re.subn(r"const HOST = '[^']*';", "const HOST = '127.0.0.1';", adapter)
        adapter, ids = re.subn(r"const MEASUREMENT_ID = '[^']*';", "const MEASUREMENT_ID = 'G-TEST12345';", adapter)
        if (hosts, ids) != (1, 1):
            raise ValueError("could not configure the loopback GA4 adapter")
        with sync_playwright() as pw:
            browser = pw.chromium.launch(channel=channel)
            for name, path, action, expected in cases:
                try:
                    run_case(browser, base, adapter, checks, privacy_failures, name, path, action, expected)
                except (PlaywrightError, ValueError) as exc:
                    # Keep any other cases running and retain the first line of the error.
                    failure = str(exc).splitlines()[0]
                    result(checks, name, [failure], route=path)
                    privacy_failures.append({"case": name, "surface": "incomplete browser capture"})
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
        thread.join()
    result(checks, "negative_control", privacy_failures, probe_fields=list(PROBES),
           surfaces=["event", "buffer", "dataLayer", "request.url", "request.body"],
           external_requests="intercepted locally")


def run_case(browser, base, adapter, checks, privacy_failures, name, path, action, expected):
    # A reading page uses ?lesson= to select an article instead of its path.
    query = {("lesson_id" if path.startswith("/reading/") and key == "lesson" else key): value
             for key, value in PROBES.items()}
    seed_url = base + path + "?" + urlencode(query) + "#" + urlencode(PROBES)
    context = browser.new_context(service_workers="block")
    context.set_default_timeout(5000)
    requests = []
    seed_pending = True
    try:
        def record_request(request):
            nonlocal seed_pending
            # Exclude only the test's intentional first document navigation, and only its URL.
            seeded = seed_pending and request.is_navigation_request() and request.url == seed_url.split("#")[0]
            seed_pending &= not seeded
            requests.append(("" if seeded else request.url, request.post_data_buffer or b""))

        def intercept(route):
            url = route.request.url
            parts = urlsplit(url)
            if url == base + "/ga4.js":
                route.fulfill(content_type="application/javascript", body=adapter)
            elif url.startswith(base + "/"):
                route.continue_()
            elif (parts.scheme, parts.netloc, parts.path) == ("https", "www.googletagmanager.com", "/gtag/js"):
                route.fulfill(content_type="application/javascript", body="window.__releaseTagLoaded = true;")
            else:
                route.abort()

        def block_socket(socket):
            requests.append((socket.url, b""))
            socket.close()

        context.on("request", record_request)
        context.route("**/*", intercept)
        context.route_web_socket("**/*", block_socket)
        context.add_init_script("""
            window.__releaseEvents = [];
            addEventListener('wtg:track', e => window.__releaseEvents.push(structuredClone(e.detail)));
        """)
        page = context.new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        try:
            response = page.goto(seed_url, wait_until="load")
            if not response or not response.ok:
                raise ValueError("built page did not return a successful response")
            if seed_pending:
                raise ValueError("the capture missed the initial document request")
            page.wait_for_function("() => window.__releaseTagLoaded === true")
            action(page)
        finally:
            page.wait_for_load_state("networkidle")
            capture = page.evaluate("""() => ({
                event: window.__releaseEvents,
                buffer: window.wtgTrack?.buffer ?? [],
                dataLayer: Array.from(window.dataLayer ?? [], args => Array.from(args))
            })""")
            for surface, payload in capture.items():
                markers = marker_keys(json.dumps(payload, ensure_ascii=False, default=str))
                if markers:
                    privacy_failures.append({"case": name, "surface": surface, "fields": markers})
            for surface, payloads in (
                ("request.url", [url for url, _ in requests]),
                ("request.body", [body.decode("utf-8", errors="replace") for _, body in requests]),
            ):
                markers = sorted({key for payload in payloads for key in marker_keys(payload)})
                if markers:
                    privacy_failures.append({"case": name, "surface": surface, "fields": markers})
        dispatched = [(e["name"], e["props"]) for e in capture["event"] if e["name"] != "pageview"]
        forwarded = [(row[1], row[2]) for row in capture["dataLayer"]
                     if len(row) >= 3 and row[0] == "event" and row[1] != "page_view"]
        failures = list(errors)
        if not any(row[:2] == ["event", "page_view"] for row in capture["dataLayer"]):
            failures.append("no page_view reached the active adapter")
        for surface, actual in (("dispatcher", dispatched), ("dataLayer", forwarded)):
            if actual != expected:
                failures.append(f"{surface} event sequence or parameters differ")
        result(checks, name, failures, route=path, events=summarize(dispatched),
               data_layer_events=summarize(forwarded), requests_inspected=len(requests))
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("build", type=Path)
    parser.add_argument("channel", nargs="?", default="chrome")
    parser.add_argument("--out", type=Path)
    args = parser.parse_args()
    report = {"covered_by_existing_tests": COVERAGE, "checks": {}}
    checks = report["checks"]
    try:
        discovery(args.build.resolve(), report)
    except (OSError, ValueError, ElementTree.ParseError) as exc:
        result(checks, "discovery_setup", [str(exc)])
    try:
        browser_report(args.build.resolve(), args.channel, checks)
    except Exception as exc:
        result(checks, "browser_setup", [str(exc)])
    report["passed"] = all(check["passed"] for check in checks.values())
    rendered = json.dumps(report, ensure_ascii=False, indent=2) + "\n"
    if args.out:
        args.out.write_text(rendered, encoding="utf-8")
    print(rendered, end="")
    return 0 if report["passed"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
