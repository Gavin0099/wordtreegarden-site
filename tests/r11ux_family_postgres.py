"""Verify pinned family/review SQL and the Hub add-on on disposable loopback PostgreSQL."""
import argparse
import json
import os
from pathlib import Path
import socket
import subprocess
import tempfile
import time

ROOT = Path(__file__).resolve().parents[1]
COMMIT = "8cfa9aec450e2a9290386214dda2f406b792a052"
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


def run(args, sql=None):
    result = subprocess.run(args, input=sql, encoding="utf-8", errors="replace",
                            capture_output=True, timeout=65, env={**os.environ, "PGCLIENTENCODING":"UTF8"})
    if result.returncode:
        print(result.stdout, result.stderr, flush=True)
        result.check_returncode()
    return result.stdout


def check(source, temporary):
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
    with (temporary / "postgres.log").open("wb") as log:
        server = subprocess.Popen(["postgres", "-D", str(cluster), "-h", "127.0.0.1", "-p", port],
                                  stdin=subprocess.DEVNULL, stdout=log, stderr=subprocess.STDOUT,
                                  creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
        try:
            for _ in range(40):
                status = subprocess.run(["pg_isready", *conn, "-t", "1"],
                                        capture_output=True, timeout=3)
                if not status.returncode:
                    break
                if server.poll() is not None:
                    raise RuntimeError((temporary / "postgres.log").read_text(errors="replace"))
                time.sleep(.25)
            else:
                raise RuntimeError("Local PostgreSQL failed to start.")
            sql = ["psql", "-X", *conn, "-U", "postgres", "-d", "postgres", "-v", "ON_ERROR_STOP=1"]
            run(sql, BOOTSTRAP)
            for name in paths + legacy_tests:
                run(sql, run(["git","-C",str(source),"show",f"{COMMIT}:{name}"]))
                print("PASS", name, flush=True)
            run(sql + ["-f", str(ROOT / "deployment/family-sync/20261212000000_hub_learning_v1.sql")])
            run(sql + ["-f", str(ROOT / "tests/r11ux-family-sync.sql")])
            for name in legacy_tests:
                run(sql, run(["git","-C",str(source),"show",f"{COMMIT}:{name}"]))
                print("PASS after additive migration", name, flush=True)
        finally:
            if (cluster / "postmaster.pid").exists():
                run(["pg_ctl","-D",str(cluster),"-w","stop","-m","fast"])
            server.wait(timeout=12)
    return {
        "status":"passed", "source_commit":COMMIT, "postgres":run(["postgres","--version"]).strip(),
        "pinned_migrations":paths, "replayed_legacy_tests":legacy_tests,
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
