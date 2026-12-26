"""Local checks for the built-in lesson passages.

coverage <lesson-catalog.js>   every writing and recognition character must appear in its passage.
The character lists belong to the lesson data, not to this repository: pass a local copy.
"""
import json
import re
import subprocess
import sys
from pathlib import Path

STORIES = Path(__file__).resolve().parents[1] / 'edu-hub/site/context-exam-lesson-stories.js'


def stories():
    code = ("import {readFileSync} from 'node:fs';"
            "const s = readFileSync(process.argv[1], 'utf8');"
            "const m = await import('data:text/javascript;base64,' + Buffer.from(s).toString('base64'));"
            "process.stdout.write(JSON.stringify(m.contextExamLessonStories));")
    done = subprocess.run(['node', '--input-type=module', '-e', code, str(STORIES)], capture_output=True, check=True)
    return json.loads(done.stdout.decode('utf-8'))


def coverage(catalog):
    found = re.search(r'^const INCLUDED = (\{.*\});?\s*$', Path(catalog).read_text(encoding='utf-8'), re.M)
    if not found:
        raise SystemExit('This lesson-catalog.js has no lesson lists; use the copy from a family-beta build')
    lessons = {(e['publisher'], e['grade'], row['number']): row for e in json.loads(found[1])['editions']
               if e.get('semester', 1) == 1 and e.get('year', 115) == 115 for row in e['lessons']}
    rows, bad, characters = stories(), [], 0
    for story in rows:
        row = lessons.pop((story['publisher'], story['grade'], story['lessonNumber']), None)
        if row is None:
            bad.append(f"{story['id']}: no lesson list")
            continue
        needed = dict.fromkeys(row['writing'] + row['recognition'])
        characters += len(needed)
        missing = [c for c in needed if c not in ''.join(story['paragraphs'])]
        if missing:
            bad.append(f"{story['id']}: missing {len(missing)} characters: {''.join(missing)}")
    bad += [f'{"/".join(map(str, key))}: lesson without a passage' for key in lessons]
    print('\n'.join(bad) or f'COVERAGE PASS {len(rows)} passages, {characters} characters')
    return 1 if bad else 0


if __name__ == '__main__':
    if len(sys.argv) != 3 or sys.argv[1] != 'coverage':
        raise SystemExit(__doc__)
    sys.exit(coverage(sys.argv[2]))
