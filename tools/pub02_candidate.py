"""Package and verify the pinned public candidates without publishing them."""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

CATALOG_SHA256 = '43bc098c2b558aba89d0ded5321e0a9a51b13554a0d7f3659967910349b0a4fd'
FILE_COUNT = 244
CANDIDATES = {
    'linked': {
        'commit': '3b371b2701eaec635fdc5fa4ac71b17558b80f90',
        'archive': 'HUB-3b371b2.zip',
        'manifest_sha256': 'b72aa70696d05d766afd959d6a3fc6748f7dccf9fb51421242d8aac44d7f1e13',
        'archive_sha256': '52adc77a3c4b846f2482bfd42334dcda65bd961e299bfd61ad11d433594e21ab',
    },
    'direct': {
        'commit': '3b371b2701eaec635fdc5fa4ac71b17558b80f90',
        'archive': 'HUB-3b371b2-direct.zip',
        'manifest_sha256': '1958f41afc9c94e92dde947ecbab802bf1710989f950bd6c3dd7d2bab189fa60',
        'archive_sha256': '0bafafc5b249cd810b7614b49d7c9f86db7977db62a0d4759955eb36a7d73e4e',
    },
}


def digest_file(path):
    with path.open('rb') as data:
        return hashlib.file_digest(data, 'sha256').hexdigest()


def package(site, destination, receipts, presentation):
    candidate = CANDIDATES[presentation]
    for output in (destination, receipts):
        if output.is_relative_to(site):
            raise ValueError('Keep the archive and its receipts outside the site')
        output.mkdir(parents=True, exist_ok=True)
    paths = sorted(site.rglob('*'))
    if any(path.is_symlink() for path in paths):
        raise ValueError('The candidate tree contains a symlink')
    files = sorted(path.relative_to(site).as_posix() for path in paths if path.is_file())
    if len(files) != FILE_COUNT:
        raise ValueError(f'Expected {FILE_COUNT} site files, found {len(files)}')
    catalog = digest_file(site / 'lesson-catalog.js')
    if catalog != CATALOG_SHA256:
        raise ValueError(f'Lesson catalog does not match the reviewed candidate: {catalog}')

    archive = destination / candidate['archive']
    digests = {}
    with ZipFile(archive, 'w') as zipped:
        for name in files:
            contents = (site / name).read_bytes()
            digests[name] = hashlib.sha256(contents).hexdigest()
            entry = ZipInfo(name, (2026, 12, 19, 0, 0, 0))
            # Match the original Windows-generated archive metadata on every runner.
            entry.create_system = 0
            entry.external_attr = 0o100644 << 16
            zipped.writestr(entry, contents, compress_type=ZIP_DEFLATED, compresslevel=9)

    with ZipFile(archive) as zipped:
        if zipped.namelist() != files or any(
            hashlib.sha256(zipped.read(name)).hexdigest() != digests[name] for name in files
        ):
            raise ValueError('ZIP members differ from the staged site')
    manifest = ''.join(f'{digests[name]}  {name}\n' for name in files).encode('utf-8')
    actual_manifest = hashlib.sha256(manifest).hexdigest()
    actual_archive = digest_file(archive)
    if actual_manifest != candidate['manifest_sha256'] or actual_archive != candidate['archive_sha256']:
        raise ValueError(f'{presentation} digest mismatch: manifest {actual_manifest}, ZIP {actual_archive}')

    (receipts / 'HUB-files.sha256').write_bytes(manifest)
    (receipts / 'candidate.json').write_text(json.dumps({
        'status': 'reproduced',
        'site_commit': candidate['commit'],
        'english_presentation': presentation,
        'files': len(files),
        'archive_bytes': archive.stat().st_size,
        'archive_sha256': actual_archive,
        'manifest_sha256': actual_manifest,
        'lesson_catalog_sha256': catalog,
    }, indent=2) + '\n', encoding='utf-8')
    print(f'Hub candidate reproduced byte for byte: {archive.name} {actual_archive}')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source', type=Path, required=True)
    parser.add_argument('--site', type=Path, required=True)
    parser.add_argument('--archive-directory', type=Path, required=True)
    parser.add_argument('--receipts', type=Path, required=True)
    parser.add_argument('--english-presentation', choices=CANDIDATES, default='linked')
    args = parser.parse_args()
    commit = subprocess.check_output(
        ['git', '-C', str(args.source), 'rev-parse', 'HEAD'], text=True
    ).strip()
    expected_commit = CANDIDATES[args.english_presentation]['commit']
    if commit != expected_commit:
        parser.error(f'Expected {expected_commit}, found {commit}')
    package(args.site.resolve(), args.archive_directory.resolve(), args.receipts.resolve(), args.english_presentation)


if __name__ == '__main__':
    main()
