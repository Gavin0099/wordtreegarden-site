"""Open a private, loopback-only preview using user-provided curriculum files."""

import argparse
from pathlib import Path
from playwright.sync_api import sync_playwright
from r11ux_curriculum_private_helper import (
    import_browser_files,
    load_verified_source,
    loopback,
    run_safely,
    separated,
)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path, required=True)
    parser.add_argument("--directory", type=Path, required=True)
    parser.add_argument("--parser", type=Path)
    args = parser.parse_args()
    print("Stage: source and directory verification", flush=True)
    separated(args.source, args.directory)
    raw, _, _, _ = load_verified_source(args.source, args.parser)
    print("Stage: private browser import", flush=True)
    with loopback(args.directory) as base, sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel="chrome", headless=False)
        context = browser.new_context(locale="zh-TW")
        context.route(
            "**/*",
            lambda route: (
                route.continue_()
                if route.request.url.startswith(base + "/")
                else route.abort()
            ),
        )
        page = context.new_page()
        page.goto(base + "/tools/chinese-curriculum/")
        import_browser_files(page, raw)
        print("Private preview ready. Close the browser window to end.", flush=True)
        while browser.is_connected() and not page.is_closed():
            try:
                page.wait_for_timeout(500)
            except Exception:
                if not browser.is_connected() or page.is_closed():
                    break
                raise
        if browser.is_connected():
            context.close()
            browser.close()


if __name__ == "__main__":
    run_safely(main)
