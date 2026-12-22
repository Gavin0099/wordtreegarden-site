"""Verify pinned family/review SQL and the Hub add-on on disposable loopback PostgreSQL."""
import argparse
from copy import deepcopy
import hashlib
import json
import os
from pathlib import Path
import socket
import subprocess
import tempfile
import time
from uuid import uuid4

ROOT = Path(__file__).resolve().parents[1]
COMMIT = "8cfa9aec450e2a9290386214dda2f406b792a052"
BASE_MIGRATION = "deployment/family-sync/20261212000000_hub_learning_v1.sql"
CONTRACT_MIGRATION = "deployment/family-sync/20261222000000_hub_learning_v1_contract_sync.sql"
CONTRACT_SHA256 = "6e01e504ee78695ae7443abd338f0ab22287977bf811875812cf7147955ced11"
INVALID = ("22023", "invalid_hub_learning")
OWNER_A = "10000000-0000-0000-0000-000000000001"
OWNER_B = "10000000-0000-0000-0000-000000000002"
# Ignore inherited libpq routing and session settings. All clients use the explicit loopback address.
PG_ENV = {key: value for key, value in os.environ.items() if not key.upper().startswith("PG")}
PG_ENV["PGCLIENTENCODING"] = "UTF8"
BOOTSTRAP = """
create role anon nologin;
create role authenticated nologin;
create role service_role nologin;
create schema auth;
create table auth.users (id uuid primary key, email text);
create function auth.uid() returns uuid language sql stable as $$
select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
create function auth.jwt() returns jsonb language sql stable as $$
select nullif(current_setting('request.jwt.claims', true), '')::jsonb $$;
grant usage on schema auth to anon, authenticated, service_role;
"""


def run(args, sql=None, *, expected_error=None):
    result = subprocess.run(args, input=sql, encoding="utf-8", errors="replace",
                            capture_output=True, timeout=65, env=PG_ENV)
    if expected_error is not None:
        code, message = expected_error
        assert result.returncode and f"ERROR:  {code}: {message}" in result.stderr.splitlines(), (
            expected_error, result.returncode, result.stdout, result.stderr)
    elif result.returncode:
        print(result.stdout, result.stderr, flush=True)
        result.check_returncode()
    return result.stdout


def migration_blob(path):
    blob = subprocess.check_output(["git", "show", f"HEAD:{path}"], cwd=ROOT, timeout=10)
    assert (ROOT / path).read_bytes().replace(b"\r\n", b"\n") == blob, path
    return blob.decode("utf-8"), hashlib.sha256(blob).hexdigest()


def rpc(sql, owner, expression, *, role="authenticated", expected_error=None):
    settings = f"set role {role};"
    if owner:
        settings += (
            f"set request.jwt.claim.sub = '{owner}';"
            "set request.jwt.claims = '{\"is_anonymous\":false}';"
        )
    result = run(
        [*sql, "-qAt", "-v", "VERBOSITY=verbose"],
        f"{settings}\nselect to_jsonb({expression});\n",
        expected_error=expected_error,
    )
    return None if expected_error else json.loads(result)


def read_snapshot(sql, owner, target):
    family, child = target
    return rpc(sql, owner, f"public.hub_read_child_v1('{family}', '{child}')")


def save_snapshot(sql, owner, target, base, mutation_id, snapshot, *, expected_error=None):
    family, child = target
    data = json.dumps(snapshot, ensure_ascii=False).replace("'", "''")
    revision = rpc(
        sql, owner,
        f"public.hub_save_child_v1('{family}', '{child}', {base}, '{mutation_id}', '{data}'::jsonb)",
        expected_error=expected_error,
    )
    if expected_error is None:
        assert revision == base + 1, revision
        assert read_snapshot(sql, owner, target) == {
            "familyId": family, "childId": child, "revision": revision, "snapshot": snapshot,
        }


def legacy_snapshot(word):
    def recipe(text):
        return {
            "version": 1, "materials": [{"word": text, "hint": "practice"}],
            "order": [0], "seed": 10, "shuffled": False, "count": 1,
        }

    return {
        "format": "wordtreegarden-web-family", "version": 1,
        "subjects": {"zh": None, "en": {
            "source": "personal-input", "recipe": recipe(word), "previous": recipe("tree"),
            "auto": False, "review": [0],
        }},
        "reading": {"bookshelf": {
            "source": "original-reading", "version": 1, "contentId": "a1b2c3d4",
            "stage": "questions", "page": 0, "active": 0, "answers": [1, None], "completed": [0],
        }},
        "curriculumPreference": {"publisher": "kang-xuan", "year": 115, "grade": 2, "semester": 1, "lesson": 1},
    }


def rehearse_contract(sql, migration):
    def passed(label):
        checks.append(label)
        print("PASS SYNC-05", label, flush=True)

    def all_records():
        return [read_snapshot(sql, owner, target) for owner, target in bindings]

    checks = []
    # 1. Commit distinct old-format rows before changing either validator.
    run(sql, f"insert into auth.users (id) values ('{OWNER_A}'), ('{OWNER_B}');")
    first = rpc(sql, OWNER_A, "public.hub_family_children_v1(true)")
    second = rpc(sql, OWNER_B, "public.hub_family_children_v1(true)")
    primary_a = (first["familyId"], first["children"][0]["id"])
    child_id = uuid4()
    added_child = rpc(sql, OWNER_A, f"public.hub_add_child_v1('{primary_a[0]}', '{child_id}')")
    assert added_child == str(child_id)
    child_a = (primary_a[0], added_child)
    primary_b = (second["familyId"], second["children"][0]["id"])
    bindings = [(OWNER_A, primary_a), (OWNER_A, child_a), (OWNER_B, primary_b)]
    for (owner, target), word in zip(bindings, ("oak", "fern", "pine"), strict=True):
        save_snapshot(sql, owner, target, 0, uuid4(), legacy_snapshot(word))
    legacy_rows = all_records()
    passed("1: legacy snapshots persisted and read back")

    # 2. Keep the original request tuples, including the rejected mutation IDs.
    long_english = legacy_snapshot("a" * 49)
    long_english["subjects"]["en"]["previous"]["materials"][0]["word"] = "b" * 100
    new_reading = legacy_snapshot("pine")
    new_reading["reading"]["new-reading-article"] = new_reading["reading"]["bookshelf"]
    pending = [
        (OWNER_A, child_a, legacy_rows[1]["revision"], uuid4(), long_english),
        (OWNER_B, primary_b, legacy_rows[2]["revision"], uuid4(), new_reading),
    ]
    for request in pending:
        save_snapshot(sql, *request, expected_error=INVALID)
    assert all_records() == legacy_rows
    passed("2: old validators rejected long English and new slug without changing any row")

    # 3. Replay the exact rejected arguments, then repeat for a lost acknowledgement.
    run(sql, migration)
    for request in pending:
        save_snapshot(sql, *request)
        save_snapshot(sql, *request)
    passed("3: same mutation IDs and base revisions succeeded with exact JSON readback")

    # 4. Change one boundary at a time so rejection cannot come from a different field.
    english_at_limit = deepcopy(long_english)
    english_at_limit["subjects"]["en"]["recipe"]["materials"][0]["word"] = "a" * 100
    save_snapshot(sql, OWNER_A, child_a, 2, uuid4(), english_at_limit)
    for field in ("recipe", "previous"):
        too_long = deepcopy(english_at_limit)
        too_long["subjects"]["en"][field]["materials"][0]["word"] = "c" * 101
        save_snapshot(sql, OWNER_A, child_a, 3, uuid4(), too_long, expected_error=INVALID)

    reading_at_limit = deepcopy(new_reading)
    slug_80 = "a" * 80
    progress = new_reading["reading"]["bookshelf"]
    reading_at_limit["reading"] = {
        slug_80: progress, **{f"fixture-{n}": progress for n in range(299)},
    }
    save_snapshot(sql, OWNER_B, primary_b, 2, uuid4(), reading_at_limit)
    accepted_rows = all_records()
    for invalid_slug in ("a" * 81, "Uppercase", "two--hyphens", "trailing-", "two_words"):
        rejected = deepcopy(reading_at_limit)
        rejected["reading"][invalid_slug] = rejected["reading"].pop(slug_80)
        save_snapshot(sql, OWNER_B, primary_b, 3, uuid4(), rejected, expected_error=INVALID)
    too_many = deepcopy(reading_at_limit)
    too_many["reading"]["article-301"] = progress
    save_snapshot(sql, OWNER_B, primary_b, 3, uuid4(), too_many, expected_error=INVALID)
    assert all_records() == accepted_rows
    passed("4: English 100/101 (current and previous), slug 80/81, reading 300/301, invalid slugs")

    # 5. Carry forward the untouched row and check both sides of the ownership boundary.
    assert accepted_rows[0] == legacy_rows[0]
    for owner, own, foreign in (
        (OWNER_A, (primary_a, child_a), primary_b),
        (OWNER_B, (primary_b,), child_a),
    ):
        visible = rpc(sql, owner, "(select jsonb_agg(child_id) from public.hub_family_learning_v1)")
        assert set(visible) == {target[1] for target in own}, visible
        for family, child in (foreign, (own[0][0], foreign[1])):
            denied = ("42501", "child_access_required")
            rpc(sql, owner, f"public.hub_read_child_v1('{family}', '{child}')", expected_error=denied)
            save_snapshot(sql, owner, (family, child), 3, uuid4(), legacy_snapshot("oak"),
                          expected_error=denied)
    for role, owner in (("anon", None), ("authenticated", OWNER_A)):
        for name, args in (("hub_valid_recipe_v1", "'en', '{}'::jsonb"),
                           ("hub_valid_snapshot_v1", "'{}'::jsonb")):
            rpc(sql, owner, f"public.{name}({args})", role=role,
                expected_error=("42501", f"permission denied for function {name}"))
    assert all_records() == accepted_rows
    passed("5: untouched legacy row, owner/child isolation, and direct validator calls denied")

    # 6. Execute the shipped rollback verbatim and retry saves against its restored validators.
    _, footer = migration.split("\nRollback SQL (run separately only after owner approval):\n")
    _, rollback = footer.split("\nbegin;\n", 1)
    rollback_sql, comment_end = rollback.split("\n*/")
    assert rollback_sql.rstrip().endswith("commit;") and not comment_end.strip()
    run(sql, "begin;\n" + rollback_sql)
    assert all_records() == accepted_rows
    after_rollback = [
        (OWNER_A, child_a, accepted_rows[1]["revision"], uuid4(), english_at_limit),
        (OWNER_B, primary_b, accepted_rows[2]["revision"], uuid4(), reading_at_limit),
    ]
    for request in after_rollback:
        save_snapshot(sql, *request, expected_error=INVALID)
    # A single new slug also fails independently of reading count after rollback.
    save_snapshot(sql, OWNER_B, primary_b, 3, uuid4(), new_reading, expected_error=INVALID)
    assert all_records() == accepted_rows
    save_snapshot(sql, OWNER_A, primary_a, 1, uuid4(), legacy_rows[0]["snapshot"])
    passed("6: rollback kept saved rows, rejected long English and non-legacy slugs, accepted old format")

    # 7. Apply twice in succession and prove the data and write contract still work.
    before_reapply = all_records()
    for _ in range(2):
        run(sql, migration)
        assert all_records() == before_reapply
    for request in after_rollback:
        save_snapshot(sql, *request)
    passed("7: migration reapplied twice without rewriting data, and saves worked again")
    return checks


def check(source, temporary):
    baseline_sql, baseline_hash = migration_blob(BASE_MIGRATION)
    contract_sql, contract_hash = migration_blob(CONTRACT_MIGRATION)
    assert contract_hash == CONTRACT_SHA256, contract_hash
    paths = run(["git", "-C", str(source), "ls-tree", "-r", "--name-only", COMMIT,
                 "supabase/migrations"]).splitlines()
    assert len(paths) == 5
    legacy_tests = ["scripts/test-family-sync.sql", "scripts/test-review-sync.sql"]
    with socket.socket() as listener:
        listener.bind(("127.0.0.1", 0))
        port = str(listener.getsockname()[1])
    cluster = temporary / "cluster"
    run(["initdb", "-D", str(cluster), "-U", "postgres", "--encoding=UTF8",
         "--locale=C", "-A", "trust"])
    conn = ["-h", "127.0.0.1", "-p", port]
    pid_file = cluster / "postmaster.pid"
    with (temporary / "postgres.log").open("wb") as log:
        server = subprocess.Popen(["postgres", "-D", str(cluster), "-h", "127.0.0.1", "-p", port,
                                   "-c", "unix_socket_directories="],
                                  stdin=subprocess.DEVNULL, stdout=log, stderr=subprocess.STDOUT,
                                  env=PG_ENV,
                                  creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
        try:
            for _ in range(40):
                if server.poll() is not None:
                    raise RuntimeError((temporary / "postgres.log").read_text(errors="replace"))
                if pid_file.exists():
                    pid_lines = pid_file.read_bytes().splitlines()
                    if len(pid_lines) >= 8 and pid_lines[0] == str(server.pid).encode() and pid_lines[7].strip() == b"ready":
                        status = subprocess.run(["pg_isready", *conn, "-t", "1"],
                                                capture_output=True, timeout=3, env=PG_ENV)
                        if not status.returncode:
                            break
                time.sleep(.25)
            else:
                raise RuntimeError("Local PostgreSQL failed to start.")
            sql = ["psql", "-X", *conn, "-U", "postgres", "-d", "postgres", "-v", "ON_ERROR_STOP=1"]
            run(sql, BOOTSTRAP)
            for name in paths + legacy_tests:
                run(sql, run(["git","-C",str(source),"show",f"{COMMIT}:{name}"]))
                print("PASS", name, flush=True)
            run(sql, baseline_sql)
            run(sql + ["-f", str(ROOT / "tests/r11ux-family-sync.sql")])
            for name in legacy_tests:
                run(sql, run(["git","-C",str(source),"show",f"{COMMIT}:{name}"]))
                print("PASS after additive migration", name, flush=True)
            rehearsal = rehearse_contract(sql, contract_sql)
        finally:
            if server.poll() is None and pid_file.exists() and pid_file.read_bytes().splitlines()[:1] == [
                str(server.pid).encode()
            ]:
                run(["pg_ctl","-D",str(cluster),"-w","stop","-m","fast"])
            server.wait(timeout=12)
    return {
        "status":"passed", "source_commit":COMMIT, "postgres":run(["postgres","--version"]).strip(),
        "pinned_migrations":paths, "replayed_legacy_tests":legacy_tests,
        "migration_blob_sha256":{BASE_MIGRATION:baseline_hash, CONTRACT_MIGRATION:contract_hash},
        "contract_rehearsal":rehearsal,
        "checks":["legacy IDs and backup unchanged","no provisioning on read","two owner isolation",
                  "second child creation with first ID preserved and foreign family denied",
                  "two child separation and mixed identifier rejected","anonymous roles rejected",
                  "no direct write privilege","CAS conflict","mutation retry idempotency",
                  "unsupported source and additional child fields rejected","exact JSON readback",
                  "curriculum preference metadata roundtrip and content rejection"],
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", required=True, type=Path)
    parser.add_argument("--receipt", required=True, type=Path)
    args = parser.parse_args()
    assert ROOT not in args.receipt.resolve().parents
    with tempfile.TemporaryDirectory(prefix="edu-pg-family-") as temporary:
        receipt = check(args.source, Path(temporary))
    args.receipt.parent.mkdir(parents=True, exist_ok=True)
    args.receipt.write_text(json.dumps(receipt, indent=2) + "\n", encoding="utf-8")
    print("PASS Hub RLS and revision contract on disposable PostgreSQL")


if __name__ == "__main__":
    main()
