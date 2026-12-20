"""Package and verify the pinned public candidates without publishing them."""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

# The Hub ships without the 115-1 publisher lesson catalog until its rights are cleared.
CATALOG_SHA256 = 'd53beedc4284c362005268b489ad9828c2eafde519df16f0f2234fa150b8fa61'
CATALOG_MARKER = 'const INCLUDED = null;'
FILE_COUNT = 244
CANDIDATES = {
    'linked': {
        'commit': '3b371b2701eaec635fdc5fa4ac71b17558b80f90',
        'archive': 'HUB-3b371b2.zip',
        'manifest_sha256': '89173e2480de329102521d49476b4db8e93709d7ac5b30781dca0dcbfa3a23df',
        'archive_sha256': '2ebfc645fbe6dd002bb3f4b820fa2846858716b5c8749060e474e02ebf1f5128',
    },
    'direct': {
        'commit': '3b371b2701eaec635fdc5fa4ac71b17558b80f90',
        'archive': 'HUB-3b371b2-direct.zip',
        'manifest_sha256': 'c27a1fd7523ac0f399558ab7d46005ee76b2f26871327f734e5c33c4a6b5880d',
        'archive_sha256': 'a8817992372be8200028ffee8c229d00a57ef3229882ce19967f0220c76b4849',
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
    if (site / 'lesson-catalog.js').read_text('utf8').count(CATALOG_MARKER) != 1:
        raise ValueError('The candidate must not include the lesson catalog')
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
        'lesson_catalog': 'excluded',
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
