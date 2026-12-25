"""Owner-operated Windows Task Scheduler helper; defaults to dry-run."""
import argparse
import os
import subprocess
import sys
from pathlib import Path, PureWindowsPath

from growth_connectors import redact_secrets


class Parser(argparse.ArgumentParser):
    def error(self, message):
        raise ValueError('invalid arguments')


def main(argv=None):
    parser = Parser()
    group = parser.add_mutually_exclusive_group()
    for flag in ('dry-run', 'apply', 'remove', 'status'):
        group.add_argument('--' + flag, action='store_true')
    try:
        args = parser.parse_args(argv)
    except ValueError:
        secrets = [os.environ.get(k) for k in ('FB_ACCESS_TOKEN', 'META_ACCESS_TOKEN', 'THREADS_ACCESS_TOKEN')]
        print(redact_secrets('Invalid scheduler arguments', secrets), file=sys.stderr)
        return 2
    name = 'WordtreeGarden-GrowthDailyBrief'
    output = str(Path(os.environ.get('LOCALAPPDATA', str(Path.home() / 'AppData/Local'))) / 'WordtreeGarden' / 'daily-briefs')
    script = str(Path(__file__).resolve().with_name('growth_daily_brief.py'))
    action = subprocess.list2cmdline([sys.executable, script, '--mode', 'live', '--out-dir', output])
    if args.status:
        command = ['schtasks', '/Query', '/TN', name, '/V']
    elif args.remove:
        command = ['schtasks', '/Delete', '/TN', name, '/F']
    else:
        command = ['schtasks', '/Create', '/TN', name, '/SC', 'DAILY', '/ST', '08:00', '/TR', action, '/F']
    secrets = [os.environ.get(k) for k in ('FB_ACCESS_TOKEN', 'META_ACCESS_TOKEN', 'THREADS_ACCESS_TOKEN', 'GOOGLE_APPLICATION_CREDENTIALS')]
    try:
        if args.apply or args.remove or args.status:
            raw_root = os.environ.get('SystemRoot') or ''
            root = Path(raw_root) if raw_root and PureWindowsPath(raw_root).is_absolute() else Path(r'C:\Windows')
            command[0] = str(root / 'System32' / 'schtasks.exe')
            result = subprocess.run(command, check=False, capture_output=True)
            message = 'Task operation succeeded' if result.returncode == 0 else 'Task operation failed or task unavailable'
            print(redact_secrets(message, secrets))
            return result.returncode
        message = 'Task: ' + name + '\nTime: 08:00\nOutput: ' + output + '\nCommand: ' + subprocess.list2cmdline(command)
        print(redact_secrets(message, secrets))
        return 0
    except OSError:
        print(redact_secrets('Task Scheduler unavailable', secrets), file=sys.stderr)
        return 1


if __name__ == '__main__':
    sys.exit(main())
