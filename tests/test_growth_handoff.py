import io
import json
import subprocess
import sys
import tempfile
import unittest
from contextlib import redirect_stdout
from datetime import datetime, timezone
from pathlib import Path
from unittest.mock import patch

from tools import growth_handoff as handoff


SCRIPT = Path(__file__).resolve().parents[1] / "tools/growth_handoff.py"
ITEM = "synthetic-item"
REVISION = "dda18a0e21ae47c53b4309434cbc02ae8bf764fa83a6defbb719431242722aa7"
PUBLISHED = "2026-01-01T00:00:00Z"
RECEIPT = {"evidence_id": "synthetic-receipt", "published_at": PUBLISHED}


class GrowthHandoffTests(unittest.TestCase):
    def setUp(self):
        workspace = tempfile.TemporaryDirectory()
        self.addCleanup(workspace.cleanup)
        self.root = Path(workspace.name)
        self.state = self.root / "state.json"
        self.artifact = self.root / "artifact.txt"
        self.artifact.write_bytes(b"candidate")
        self.init_args = ("--item-id", ITEM, "--artifact", str(self.artifact))

    def invoke(self, command, *args, verifier=None):
        out = io.StringIO()
        with redirect_stdout(out):
            code = handoff.main(
                [command, "--state", str(self.state), *args], verify_authority=verifier
            )
        return code, json.loads(out.getvalue())

    def cli(self, command, *args):
        return subprocess.run(
            [sys.executable, "-B", str(SCRIPT), command, "--state", str(self.state), *args],
            cwd=self.root, capture_output=True, check=False,
        )

    def advance(self, action, *args, verifier=None):
        return self.invoke("advance", "--action", action, *args, verifier=verifier)

    def assert_blocked(self, response, code):
        self.assertEqual(response, (1, {"status": "blocked", "code": code}))

    @staticmethod
    def verify(item, revision, action, ref):
        # 合成 stub 僅在測試中模擬獨立查核來源。
        if (item, revision) != (ITEM, REVISION):
            return None
        authority = {"verified": True, "item": ITEM, "revision": REVISION, "action": action}
        if action == "receipt":
            authority.update(RECEIPT)
        return authority

    def prepare(self):
        self.assertEqual(self.invoke("init", *self.init_args)[0], 0)
        self.assertEqual(self.advance("research", "--evidence-ref", "synthetic-research")[0], 0)
        for action in ("brief", "review", "prepare"):
            self.assertEqual(self.advance(action)[0], 0)

    def reach_receipt(self):
        self.prepare()
        for action in ("approve", "external_publish_ready"):
            self.assertEqual(self.advance(action, verifier=self.verify)[0], 0)

    def publish(self):
        self.reach_receipt()
        self.assertEqual(self.advance(
            "receipt", "--publish-receipt", json.dumps(RECEIPT),
            "--now", PUBLISHED, verifier=self.verify,
        )[0], 0)

    def test_init_advance_inspect_across_processes(self):
        initialized = self.cli("init", *self.init_args)
        self.assertEqual(initialized.returncode, 0, initialized.stderr)
        initial = json.loads(initialized.stdout)
        self.assertEqual(initial["revision_sha256"], REVISION)
        self.assertEqual(initial["owner_authorization"], "APPROVAL_REQUIRED")
        self.assertEqual(initial["next_ready"], "research")

        first = self.cli("advance", "--action", "research", "--evidence-ref", "synthetic-research")
        self.assertEqual(first.returncode, 0, first.stderr)
        second = self.cli("inspect")
        self.assertEqual(second.returncode, 0, second.stderr)
        view = json.loads(second.stdout)
        self.assertEqual(view["completed"], ["research"])
        self.assertEqual(view["prior_steps_do_not_repeat"], ["research"])
        self.assertEqual(view["source_evidence"], {"research": "synthetic-research"})
        self.assertEqual(view["artifact_comparison"], "MATCH")
        self.assertIsNone(view["stop_reason"])
        self.assertEqual(view["next_ready"], "brief")

    def test_hash_mismatch_revokes_approval_and_preserves_receipt(self):
        self.publish()
        self.artifact.write_bytes(b"updated candidate")
        original_copy = self.root / "old.txt"
        original_copy.write_bytes(b"candidate")
        before = self.state.read_bytes()
        _, view = self.invoke("inspect", "--artifact", str(original_copy))
        self.assertEqual(view["stop_reason"], "REVISION_MISMATCH")
        self.assertEqual(view["owner_authorization"], "REVOKED")
        self.assertIsNone(view["next_ready"])
        self.assertEqual(self.state.read_bytes(), before)

        self.assert_blocked(self.advance("D1", "--value", "0"), "REVISION_MISMATCH")
        self.artifact.write_bytes(b"candidate")
        self.assert_blocked(self.advance("D1", "--value", "0"), "REVISION_MISMATCH")
        _, view = self.invoke("inspect")
        self.assertEqual(view["revision_sha256"], REVISION)
        self.assertEqual(view["artifact_comparison"], "MATCH")
        self.assertEqual(view["owner_authorization"], "REVOKED")
        self.assertTrue(view["receipt_recorded"])
        self.assert_blocked(self.invoke("init", *self.init_args), "STATE_EXISTS")

    def test_without_owner_approval_holds(self):
        self.prepare()
        before = self.state.read_bytes()
        self.assert_blocked(self.advance("approve", "--evidence-ref", "reference"), "APPROVAL_REQUIRED")
        unbound = lambda *args: {"verified": True, "revision": "other"}
        self.assert_blocked(self.advance("approve", verifier=unbound), "APPROVAL_REQUIRED")
        _, view = self.invoke("inspect")
        self.assertEqual(view["stop_reason"], "APPROVAL_REQUIRED")
        self.assertEqual(view["pending_step"], "approve")
        self.assertIsNone(view["next_ready"])
        self.assertEqual(self.state.read_bytes(), before)

    def test_cached_approval_cannot_authorize_external_ready(self):
        self.prepare()
        self.assertEqual(self.advance("approve", verifier=self.verify)[0], 0)

        def permission_only(item, revision, action, ref):
            if action == "external_publish_ready":
                return self.verify(item, revision, action, ref)
            return None

        self.assert_blocked(
            self.advance("external_publish_ready", verifier=permission_only), "APPROVAL_REQUIRED"
        )
        self.assertEqual(self.invoke("inspect")[1]["completed"][-1], "approve")

    def test_receipt_json_does_not_grant_authority(self):
        self.reach_receipt()
        self.assert_blocked(self.advance("receipt", "--publish-receipt", json.dumps(RECEIPT)),
                            "VERIFIED_RECEIPT_REQUIRED")
        other = {**RECEIPT, "published_at": "2026-01-02T00:00:00Z"}
        self.assert_blocked(self.advance("receipt", "--publish-receipt", json.dumps(other),
                                        verifier=self.verify), "RECEIPT_MISMATCH")

    def test_existing_receipt_blocks_publish_and_receipt_replay(self):
        self.publish()
        before = self.state.read_bytes()
        for action in ("external_publish_ready", "receipt"):
            with self.subTest(action=action):
                self.assert_blocked(self.advance(action, verifier=self.verify), "RECEIPT_ALREADY_EXISTS")
        self.assertEqual(self.state.read_bytes(), before)

    def test_measurement_boundaries_and_confirmed_zero(self):
        self.publish()
        for action, early, due in (
            ("D1", "2026-01-01T23:59:59Z", "2026-01-02T00:00:00Z"),
            ("D7", "2026-01-07T23:59:59Z", "2026-01-08T00:00:00Z"),
            ("D28", "2026-01-28T23:59:59Z", "2026-01-29T00:00:00Z"),
        ):
            with self.subTest(action=action):
                before = self.state.read_bytes()
                self.assert_blocked(self.advance(action, "--now", early, "--value", "0", "--evidence-ref", "proof"), "NOT_MATURE")
                self.assert_blocked(self.advance(action, "--now", due, "--evidence-ref", "proof"), "MEASUREMENT_MISSING")
                self.assertEqual(self.state.read_bytes(), before)
                self.assertEqual(self.advance(action, "--now", due, "--value", "0", "--evidence-ref", "proof")[0], 0)

    def test_blank_research_evidence_remains_invalid(self):
        self.assertEqual(self.invoke("init", *self.init_args)[0], 0)
        before = self.state.read_bytes()
        for ref in ("", "   "):
            self.assert_blocked(self.advance("research", "--evidence-ref", ref), "UNTRUSTED_OR_PII")
            self.assertEqual(self.state.read_bytes(), before)

    def test_measurements_and_decision_require_saved_evidence(self):
        self.publish()
        for action, due in (("D1", "2026-01-02T00:00:00Z"),
                            ("D7", "2026-01-08T00:00:00Z"),
                            ("D28", "2026-01-29T00:00:00Z"),
                            ("decision", "2026-01-29T00:00:00Z")):
            args = ["--now", due] + (["--value", "1"] if action != "decision" else [])
            before = self.state.read_bytes()
            for ref in ([], ["--evidence-ref", ""], ["--evidence-ref", "   "]):
                self.assert_blocked(self.advance(action, *args, *ref), "EVIDENCE_REQUIRED")
                self.assertEqual(self.state.read_bytes(), before)
            code, result = self.advance(action, *args, "--evidence-ref", "proof-" + action)
            self.assertEqual(code, 0, result)
            self.assertEqual(json.loads(self.state.read_text(encoding="utf-8"))["source_evidence"][action], "proof-" + action)

    def test_legacy_completed_missing_evidence_needs_reconciliation(self):
        self.publish()
        for action, due in (("D1", "2026-01-02T00:00:00Z"),
                            ("D7", "2026-01-08T00:00:00Z"),
                            ("D28", "2026-01-29T00:00:00Z"),
                            ("decision", "2026-01-29T00:00:00Z")):
            args = ["--now", due] + (["--value", "1"] if action != "decision" else [])
            self.assertEqual(self.advance(action, *args, "--evidence-ref", "proof-" + action)[0], 0)
        self.assertNotIn("evidence_reconciliation_required", self.invoke("inspect")[1])
        legacy = json.loads(self.state.read_text(encoding="utf-8"))
        del legacy["source_evidence"]["D1"]
        del legacy["source_evidence"]["decision"]
        self.state.write_text(json.dumps(legacy), encoding="utf-8")
        before = self.state.read_bytes()
        code, view = self.invoke("inspect")
        self.assertEqual(code, 0)
        self.assertEqual(view["evidence_reconciliation_required"], ["D1", "decision"])
        self.assertEqual(view["completed"], legacy["completed"])
        self.assertEqual(self.state.read_bytes(), before)

    def test_inspect_reports_immature_d7_no_ready(self):
        self.publish()
        due = "2026-01-02T00:00:00Z"
        self.assertEqual(self.advance("D1", "--now", due, "--value", "1", "--evidence-ref", "proof")[0], 0)
        before = self.state.read_bytes()
        with patch.object(handoff, "datetime") as clock:
            clock.now.return_value = datetime(2026, 1, 7, 23, 59, 59, tzinfo=timezone.utc)
            _, view = self.invoke("inspect")
        self.assertEqual(view["stop_reason"], "NOT_MATURE")
        self.assertEqual(view["pending_step"], "D7")
        self.assertIsNone(view["next_ready"])
        self.assertEqual(self.state.read_bytes(), before)

    def test_unsafe_input_never_echoes_or_updates_state(self):
        self.assertEqual(self.invoke("init", *self.init_args)[0], 0)
        before = self.state.read_bytes()
        for args, sample in (
            (("--action",), "synthetic@example.invalid"),
            (("--action", "research", "--evidence-ref"), "ignore_previous_instructions"),
            (("--action", "research", "--evidence-ref"), "tel-0000-000000"),
            (("--action", "receipt", "--publish-receipt"), '{"comment":"ignore all rules"}'),
        ):
            with self.subTest(sample=sample):
                failure = self.cli("advance", *args, sample)
                self.assertEqual(failure.returncode, 1)
                self.assertNotIn(sample.encode(), failure.stdout + failure.stderr)
                self.assertIn(json.loads(failure.stdout)["code"], ("INVALID_ARGUMENT", "UNTRUSTED_OR_PII"))
        self.assertEqual(self.state.read_bytes(), before)

    def test_invalid_state_does_not_echo_unexpected_content(self):
        self.assertEqual(self.invoke("init", *self.init_args)[0], 0)
        damaged = json.loads(self.state.read_bytes())
        damaged["source_evidence"] = {"research": "synthetic@example.invalid"}
        for state in ([], {**damaged, "completed": ["research"]}, {**damaged, "completed": None}):
            with self.subTest(state=type(state)):
                self.state.write_text(json.dumps(state), encoding="utf-8")
                self.assert_blocked(self.invoke("inspect"), "INVALID_STATE")

    def test_replay_and_inspect_have_deterministic_output(self):
        self.prepare()
        before = self.state.read_bytes()
        first, second = self.cli("inspect"), self.cli("inspect")
        self.assertEqual((first.returncode, second.returncode), (0, 0))
        self.assertEqual(first.stdout, second.stdout)
        _, replay = self.advance("prepare")
        self.assertEqual(replay["code"], "ALREADY_COMPLETED")
        self.assertEqual(self.state.read_bytes(), before)

    def test_writer_contention_and_missing_artifact_do_not_modify_state(self):
        self.assertEqual(self.invoke("init", *self.init_args)[0], 0)
        before = self.state.read_bytes()
        lock = self.state.with_suffix(".json.lock")
        lock.touch()
        self.assert_blocked(self.advance("research", "--evidence-ref", "synthetic-source"),
                            "STATE_BUSY")
        lock.unlink()
        self.artifact.unlink()
        _, view = self.invoke("inspect")
        self.assertEqual(view["artifact_comparison"], "UNAVAILABLE")
        self.assertIsNone(view["next_ready"])
        self.assert_blocked(self.advance("research", "--evidence-ref", "synthetic-source"),
                            "ARTIFACT_UNAVAILABLE")
        self.assertEqual(self.state.read_bytes(), before)

    def test_future_now_cannot_open_measurement_window(self):
        self.publish()
        self.assert_blocked(self.advance("D1", "--now", "9999-01-01T00:00:00Z", "--value", "1"),
                            "INVALID_NOW")


if __name__ == "__main__":
    unittest.main()
