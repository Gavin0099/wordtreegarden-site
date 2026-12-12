"""Check the reviewed English trial source or exact portable output."""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess

PIN = Path(__file__).resolve().parents[1] / 'edu-hub/english-trial-pin.json'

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
    parser.add_argument('kind', choices=('source', 'output'))
    parser.add_argument('directory', type=Path)
    args = parser.parse_args()
    try:
        pin = load_pin()
        (verify_source if args.kind == 'source' else verify_output)(args.directory, pin)
    except (OSError, ValueError, subprocess.CalledProcessError) as error:
        parser.error(str(error))
    print(f'English trial {args.kind} matches pin')
