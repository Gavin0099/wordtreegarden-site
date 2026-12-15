"""Check the public build and record the disposition of inventoried features."""
import argparse
from collections import Counter
import hashlib
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import subprocess
from urllib.parse import unquote, urljoin, urlsplit

from build_site import CHINESE, ORIGIN, ROOT, checked
from audit_feature_inventory import audit as audit_source_inventory

MANIFEST = Path("edu-hub/feature-parity.json")
AVAILABLE = {"integrated", "retained"}
WAITING = {"blocked", "deferred"}


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


def git(root, *args):
    return subprocess.check_output(["git", "-C", str(root), *args])


def features_by_id(manifest):
    features = {}
    for feature in manifest["features"]:
        feature_id = feature["id"]
        assert re.fullmatch(r"(ZH|EN|HUB)-\d{3}", feature_id), feature_id
        assert feature_id not in features, f"Duplicate feature: {feature_id}"
        features[feature_id] = feature
    assert features, "Empty feature inventory"
    return features


def check_continuity(features, base_ref):
    base = git(ROOT, "rev-parse", "--verify", base_ref + "^{commit}").decode().strip()
    if not git(ROOT, "ls-tree", base, "--", str(MANIFEST.as_posix())):
        print(f"Initial feature manifest at base {base[:12]}")
        return
    baseline = features_by_id(json.loads(git(ROOT, "show", f"{base}:{MANIFEST.as_posix()}")))
    assert baseline.keys() <= features.keys(), f"Feature IDs removed: {sorted(baseline.keys() - features.keys())}"
    for feature_id, previous in baseline.items():
        current = features[feature_id]
        if previous["state"] not in AVAILABLE:
            continue
        if current["state"] in WAITING:
            assert current.get("decision") != previous.get("decision"), f"{feature_id}: a new disposition needs a decision"
            continue
        replacements = current.get("link_replacements", [])
        for replacement in replacements:
            assert replacement.get("reason", "").strip(), f"{feature_id}: link replacement needs a reason"
            assert replacement["to"] in current.get("links", []), f"{feature_id}: replacement link missing"
        for field in ("routes", "links", "checks"):
            removed = [value for value in previous.get(field, []) if value not in current.get(field, [])]
            if field == "links":
                removed = [value for value in removed if not any(
                    replacement["from"] == value and replacement["to"][0] == value[0]
                    for replacement in replacements
                )]
            assert not removed, f"{feature_id}: {field} removed without a recorded disposition: {removed}"


class PageReferences(HTMLParser):
    def __init__(self, contents):
        super().__init__()
        self.links = set()
        self.assets = set()
        self.feed(contents)

    def handle_starttag(self, tag, attributes):
        attrs = dict(attributes)
        if tag == "a" and attrs.get("href"):
            self.links.add(attrs["href"])
        if tag == "link" and attrs.get("href"):
            self.assets.add(attrs["href"])
        if tag in {"script", "img", "iframe", "source"} and attrs.get("src"):
            self.assets.add(attrs["src"])


def built_path(hub, url):
    path = unquote(urlsplit(url).path)
    target = hub / path.lstrip("/")
    if path.endswith("/") or target.is_dir():
        target /= "index.html"
    assert target.resolve().is_relative_to(hub), f"Route escapes the build: {url}"
    assert target.is_file(), f"Missing artifact route: {url}"
    return target


def check_public_references(hub):
    pages = {}
    for document in sorted(hub.rglob("*.html")):
        url = "/" + document.relative_to(hub).as_posix()
        base = urljoin(ORIGIN, url)
        parsed = PageReferences(document.read_text(encoding="utf-8"))
        pages[document] = {urljoin(base, ref) for ref in parsed.links}
        for ref in parsed.links | parsed.assets:
            destination = urljoin(base, ref)
            if urlsplit(destination).netloc == urlsplit(ORIGIN).netloc:
                try:
                    built_path(hub, destination)
                except AssertionError as error:
                    raise AssertionError(f"{url} links to {destination}: {error}") from error
    return pages


def check_runtime(manifest, upstream_root=None):
    runtime = manifest["chinese_runtime"]
    pins = read_json(ROOT / runtime["hashes"])
    assert pins["product_sha"] == runtime["r10_product_commit"], "R10 runtime snapshot changed"
    assert (ROOT / runtime["license"]).is_file(), "Missing stroke-data attribution"
    prefix = CHINESE.name + "/"
    files = {name.removeprefix(prefix): digest for name, digest in pins["files"].items() if name.startswith(prefix)}
    actual = {path.relative_to(CHINESE).as_posix() for path in CHINESE.rglob("*") if path.is_file()}
    assert files.keys() == actual, f"Untracked or missing runtime files: {sorted(files.keys() ^ actual)}"
    for name, digest in files.items():
        checked(CHINESE / name, digest)

    if upstream_root:
        upstream = manifest["sources"][runtime["source"]]["commit"]
        differing = []
        for name, digest in files.items():
            original = subprocess.run(["git", "-C", str(upstream_root), "show", f"{upstream}:{name}"],
                                      capture_output=True, check=False)
            hashes = {hashlib.sha256(data).hexdigest() for data in
                      (original.stdout, original.stdout.replace(b"\r\n", b"\n"))}
            if original.returncode or digest not in hashes:
                differing.append(name)
        assert set(differing) == set(runtime["different_from_upstream"]), f"Incorrect recorded runtime delta: {differing}"
    return len(files)


def check_source_paths(manifest, source_checkouts):
    trees = {}
    for key, source in manifest["sources"].items():
        commit = source["commit"]
        assert re.fullmatch(r"[0-9a-f]{40}", commit), f"{key}: pin a full source commit"
        if key in source_checkouts:
            trees[key] = set(git(source_checkouts[key], "ls-tree", "-r", "--name-only", commit).decode().splitlines())
    for feature in manifest["features"]:
        source = feature["source"]
        key = source["repo"]
        assert key in manifest["sources"], key
        entry = source["entry"]
        paths = [*source["code"], *source["data"]]
        if not entry.startswith("/") and not urlsplit(entry).scheme:
            paths.append(entry)
        if key in trees:
            assert set(paths) <= trees[key], f"{feature['id']}: missing pinned source files {set(paths) - trees[key]}"
        if key == "hub":
            paths.extend(feature.get("adapter", []))
        else:
            paths = feature.get("adapter", [])
        assert all((ROOT / path).is_file() for path in paths), f"{feature['id']}: missing hub implementation"


def verify_features(features, hub, smoke):
    pages = check_public_references(hub)
    counts = Counter()
    for feature_id, feature in features.items():
        state = feature["state"]
        routes = feature["routes"]
        checks = feature.get("checks", [])
        assert state in AVAILABLE | WAITING, f"{feature_id}: unknown disposition"
        if state in AVAILABLE:
            assert routes and checks, f"{feature_id}: an available feature needs an entry and a browser check"
        else:
            assert feature.get("decision", "").startswith("https://") and feature.get("condition", "").strip(), (
                f"{feature_id}: a deferred or blocked feature needs a decision and condition"
            )
        for route in routes:
            assert route.startswith("/") and not urlsplit(route).netloc, (feature_id, route)
            built_path(hub, route)
        for page, link in feature.get("links", []):
            assert urljoin(ORIGIN + page, link) in pages[built_path(hub, page)], f"{feature_id}: missing {link} on {page}"
        for selector in checks:
            value = smoke
            for name in selector.split("."):
                value = value.get(name) if isinstance(value, dict) else None
            assert value, f"{feature_id}: missing browser evidence for {selector}"
        counts[state] += 1
    return counts, len(pages)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("hub", type=Path)
    parser.add_argument("browser_receipt", type=Path)
    parser.add_argument("--base-ref")
    parser.add_argument("--source-checkout", nargs=2, action="append", default=[], metavar=("SOURCE", "PATH"))
    parser.add_argument("--report", type=Path)
    args = parser.parse_args()

    manifest = read_json(ROOT / MANIFEST)
    assert manifest["version"] == 1
    features = features_by_id(manifest)
    if args.base_ref:
        check_continuity(features, args.base_ref)
    checkouts = {key: Path(path) for key, path in args.source_checkout}
    assert checkouts.keys() <= manifest["sources"].keys(), "Unknown source checkout key"
    check_source_paths(manifest, checkouts)
    source_inventory = None
    if {'zh', 'en'} <= checkouts.keys():
        source_inventory = audit_source_inventory(checkouts['zh'], checkouts['en'])['coverage']
    pins = check_runtime(manifest, checkouts.get(manifest["chinese_runtime"]["source"]))
    smoke = read_json(args.browser_receipt)
    assert smoke.get("status") == "passed", "The public browser smoke did not pass"
    counts, pages = verify_features(features, args.hub.resolve(), smoke)

    commit = git(ROOT, "rev-parse", "HEAD").decode().strip()
    report = {
        "checked_commit": commit,
        "production": manifest["production"],
        "inventory_sources": manifest["sources"],
        "pinned_chinese_files": pins,
        "html_pages": pages,
        "counts": dict(counts),
        "independent_source_sample": source_inventory or "NOT_EVALUATED: provide both source checkouts",
        "features": [{
            "id": feature_id,
            "disposition": feature["state"],
            "implementation": feature["implemented"],
            "hub": feature["hub"],
            "checked_routes": feature["routes"],
            "browser_checks": feature.get("checks", []),
            "evidence_scope": ("external link only; feature availability UNKNOWN"
                               if feature["hub"] == "external" else "see browser checks and device verification"),
            "device_verification": feature["device"],
            **({"condition": feature["condition"], "decision": feature["decision"]} if feature["state"] in WAITING else {}),
        } for feature_id, feature in features.items()],
    }
    if args.report:
        args.report.parent.mkdir(parents=True, exist_ok=True)
        args.report.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Feature inventory: {len(features)} entries, {pages} built HTML pages, {pins} pinned Chinese inputs")
    print(", ".join(f"{name}={count}" for name, count in sorted(counts.items())))


if __name__ == "__main__":
    main()
