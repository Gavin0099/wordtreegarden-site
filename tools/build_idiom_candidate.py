"""Add the unpublished idiom page to a copy of a built hub, for local review only.

Usage: python tools/build_idiom_candidate.py --hub <built hub> --out <new directory>
The page is not in pages.py, so no release build contains it. It carries noindex, and the home page, sitemap,
navigation and service worker of the copy stay exactly as built.
"""
import argparse, shutil, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "edu-hub" / "site"))
import pages  # noqa: E402

ROUTE = "tools/chinese-idioms"
FILES = ("idiom-bank.js", "idiom-engine.js", "idiom-layout.js", "idiom-exam.js", "idiom-exam.css")


def build(hub, out):
    site = ROOT / "edu-hub" / "site"
    if out.exists():
        raise SystemExit(f"{out} already exists")
    if not (hub / "tools/math-exam/index.html").is_file():
        raise SystemExit(f"{hub} is not a built hub")
    shutil.copytree(hub, out)
    for name in FILES:
        shutil.copyfile(site / name, out / name)
    page = pages.Page("idiom-exam", "成語練習單（候選）", "未公開的成語練習單，供審閱。")
    html = (site / "idiom-exam.html").read_text(encoding="utf-8")
    html = html.replace("<!-- page metadata -->", pages.page_metadata(page, ROUTE, None, True), 1)
    html = html.replace("</head>", '<link rel="stylesheet" href="/unified.css">\n</head>', 1)
    html = html.replace("<!-- shared header -->", pages.shell_header(ROUTE), 1).replace("<!-- shared footer -->", pages.SHELL_FOOTER, 1)
    target = out / ROUTE / "index.html"
    target.parent.mkdir(parents=True)
    target.write_text(html, encoding="utf-8", newline="\n")
    return target


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--hub", type=Path, required=True); parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    print(build(args.hub.resolve(), args.out.resolve()))
