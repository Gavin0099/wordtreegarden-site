"""Check the reviewed English trial source or exact portable output."""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parents[1]
PIN = ROOT / 'edu-hub/english-trial-pin.json'
TRIAL_PATH = 'english-trial/try-one.html'
PAUSED_PAGE = ROOT / 'edu-hub/site/english-trial-paused.html'

def load_pin():
    return json.loads(PIN.read_text(encoding='utf-8'))

def verify_output(directory, pin):
    if not directory.is_dir() or directory.is_symlink():
        raise ValueError('English trial output directory missing or symlinked')
    paths = list(directory.rglob('*'))
    if any(path.is_symlink() for path in paths):
        raise ValueError('English trial output contains symlinks')
    actual = {path.relative_to(directory).as_posix(): hashlib.sha256(path.read_bytes()).hexdigest()
              for path in paths if path.is_file()}
    if actual != pin['files']:
        raise ValueError('English trial output paths or SHA-256 differ from pin')

def verify_beta_site(directory, *, paused):
    trial_path = TRIAL_PATH.encode('ascii')
    for name in ('index.html', 'site.js', 'resources/index.html', 'app/index.html', 'sitemap.xml'):
        if trial_path in (directory / name).read_bytes():
            raise ValueError(f'Beta trial must not be discoverable from {name}')
    trial = directory / 'english-trial'
    if paused:
        if set(trial.iterdir()) != {directory / TRIAL_PATH}:
            raise ValueError('Paused trial must contain only the notice')
        if (directory / TRIAL_PATH).read_bytes() != PAUSED_PAGE.read_bytes():
            raise ValueError('Paused trial notice differs from the approved page')
    else:
        verify_output(trial, load_pin())


def verify_source(directory, pin):
    def git(*args):
        return subprocess.check_output(['git', '-C', str(directory), *args], text=True).strip()
    if git('rev-parse', 'HEAD') != pin['commit']:
        raise ValueError('English source commit differs from pin')
    if git('remote', 'get-url', 'origin').removesuffix('.git') != pin['repository'].removesuffix('.git'):
        raise ValueError('English source origin differs from pin')
    if git('status', '--porcelain', '--untracked-files=no'):
        raise ValueError('English source tracked files differ from commit')
    if hashlib.sha256((directory / 'package-lock.json').read_bytes()).hexdigest() != pin['lockfile_sha256']:
        raise ValueError('English source lockfile differs from pin')

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('kind', choices=('source', 'output', 'beta-site', 'paused-site'))
    parser.add_argument('directory', type=Path)
    args = parser.parse_args()
    try:
        if args.kind in ('beta-site', 'paused-site'):
            verify_beta_site(args.directory, paused=args.kind == 'paused-site')
        else:
            verifier = verify_source if args.kind == 'source' else verify_output
            verifier(args.directory, load_pin())
    except (OSError, ValueError, subprocess.CalledProcessError) as error:
        parser.error(str(error))
    print(f'English trial {args.kind} matches pin')
