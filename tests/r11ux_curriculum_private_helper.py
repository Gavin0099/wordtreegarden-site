"""Shared, private-only helpers. Never log source content or exception details."""

import hashlib
import importlib.util
import json
import sys
import threading
from contextlib import contextmanager
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

SOURCE_NAMES = (
    "candidate-115-1.json",
    "comparison-115-1.json",
    "resolution-115-1.json",
    "sinica-20260723.xlsx",
)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def lesson_key(row):
    return tuple(
        row[name]
        for name in ("academic_year", "publisher", "grade", "semester", "lesson")
    )


def _edition_key(edition):
    return tuple(
        edition[name] for name in ("academic_year", "publisher", "grade", "semester")
    )


def _workbook_fields(edition):
    fields = {
        name: edition[name]
        for name in (
            "academic_year",
            "publisher",
            "grade",
            "semester",
            "workbook_sheet",
        )
    }
    fields["lessons"] = [
        {"number": lesson["number"], "characters": lesson["characters"]}
        for lesson in edition["lessons"]
    ]
    return fields


def load_verified_source(source, parser_path=None):
    source = source.resolve()
    # Standard source is <repo>/artifacts/runtime/curriculum-115.
    parser_path = (
        parser_path or source.parents[2] / "data_engineering" / "import_curriculum.py"
    )
    raw = {name: (source / name).read_bytes() for name in SOURCE_NAMES}
    candidate, comparison, resolution = [
        json.loads(raw[name]) for name in SOURCE_NAMES[:3]
    ]
    workbook_hash = digest(raw[SOURCE_NAMES[3]])
    assert candidate["source"]["sha256"] == comparison["workbook"]["sha256"]
    assert (
        comparison["workbook"]["sha256"]
        == resolution["workbook"]["sha256"]
        == workbook_hash
    )
    assert resolution["comparison_sha256"] == digest(raw[SOURCE_NAMES[1]])
    spec = importlib.util.spec_from_file_location("private_source_parser", parser_path)
    parser = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(parser)
    rebuilt = parser.load_editions(source / SOURCE_NAMES[3], 115, 1)
    actual = {_edition_key(e): _workbook_fields(e) for e in candidate["editions"]}
    expected = {_edition_key(e): _workbook_fields(e) for e in rebuilt}
    assert actual == expected and len(actual) == 18
    isolated = {lesson_key(row) for row in resolution["results"]}
    matched = {
        lesson_key(row) for row in comparison["results"] if row["status"] == "match"
    }
    unmatched = {
        lesson_key(row) for row in comparison["results"] if row["status"] != "match"
    }
    assert len(isolated) == resolution["isolated_count"] == 8
    assert len(matched) == 194 and unmatched == isolated and not matched & isolated
    assert all(
        row["disposition"] == "isolated_unresolved"
        and not row["lookup_eligible"]
        and not row["public_deploy_eligible"]
        for row in resolution["results"]
    )
    return raw, candidate, matched, isolated


def separated(source, directory, receipt=None):
    source, directory = source.resolve(), directory.resolve()
    assert (
        source != directory
        and source not in directory.parents
        and directory not in source.parents
    )
    if receipt is not None:
        receipt = receipt.resolve()
        assert receipt != source and source not in receipt.parents
        assert receipt != directory and directory not in receipt.parents


class QuietHandler(SimpleHTTPRequestHandler):
    # Reuse loopback connections across module requests to limit ephemeral port use.
    protocol_version = "HTTP/1.1"

    def log_message(self, *args):
        pass


@contextmanager
def loopback(directory):
    handler = partial(QuietHandler, directory=str(directory.resolve()))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            yield f"http://127.0.0.1:{server.server_port}"
        finally:
            server.shutdown()
            thread.join()


def import_browser_files(page, raw):
    page.locator("#curriculum-files").set_input_files(
        [
            {
                "name": "candidate.json",
                "mimeType": "application/json",
                "buffer": raw[SOURCE_NAMES[0]],
            },
            {
                "name": "comparison.json",
                "mimeType": "application/json",
                "buffer": raw[SOURCE_NAMES[1]],
            },
        ]
    )
    page.locator("#curriculum-import button").click()
    page.locator("#import-status").get_by_text("18", exact=False).wait_for()


def run_safely(operation):
    """Catch tool/parser/assertion errors without exposing browser values or traces."""
    try:
        operation()
    except Exception:
        print(
            "Private verification failed. Check the reported stage and configuration.",
            file=sys.stderr,
        )
        raise SystemExit(1) from None
