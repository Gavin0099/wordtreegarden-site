"""Add the unpublished Chinese practice pages (idioms, characters) to a copy of a built hub, for local review only.

Usage: python tools/build_idiom_candidate.py --hub <built hub> --out <new directory>
The pages are not in pages.py, so no release build contains them. They carry noindex, and the home page, sitemap,
navigation and service worker of the copy stay exactly as built.
"""
import argparse, shutil, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "edu-hub" / "site"))
import pages  # noqa: E402

# route, source folder, page name, title, files copied to the site root
PAGES = (
    ("tools/chinese-idioms", ROOT / "edu-hub/site", "idiom-exam", "成語練習單（候選）",
     ("idiom-bank.js", "idiom-engine.js", "idiom-layout.js", "idiom-exam.js", "idiom-exam.css")),
    ("tools/chinese-characters", ROOT / "edu-hub/candidates/characters", "character-exam", "認字練習單（候選）",
     ("character-bank.js", "character-paper.js", "character-exam.js")),
)


def build(hub, out):
    if out.exists():
        raise SystemExit(f"{out} already exists")
    if not (hub / "tools/math-exam/index.html").is_file():
        raise SystemExit(f"{hub} is not a built hub")
    shutil.copytree(hub, out)
    for route, source, name, title, files in PAGES:
        for file in files:
            shutil.copyfile(source / file, out / file)
        page = pages.Page(name, title, "未公開的國語練習單，供審閱。")
        html = (source / f"{name}.html").read_text(encoding="utf-8")
        html = html.replace("<!-- page metadata -->", pages.page_metadata(page, route, None, True), 1)
        html = html.replace("</head>", '<link rel="stylesheet" href="/unified.css">\n</head>', 1)
        html = html.replace("<!-- shared header -->", pages.shell_header(route), 1).replace("<!-- shared footer -->", pages.SHELL_FOOTER, 1)
        target = out / route / "index.html"
        target.parent.mkdir(parents=True)
        target.write_text(html, encoding="utf-8", newline="\n")
    return [route for route, *_ in PAGES]


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--hub", type=Path, required=True); parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    print(build(args.hub.resolve(), args.out.resolve()))
