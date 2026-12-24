"""以私人 JSON 接續 Growth runner 的離線工作。"""

import argparse
import hashlib
import json
import os
import re
import tempfile
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path

if __package__:
    from .growth_skill_runner import STEPS, Workflow, timestamp
else:
    from growth_skill_runner import STEPS, Workflow, timestamp


AUTHORITY_STEPS = ("approve", "external_publish_ready", "receipt")
MEASUREMENTS = ("D1", "D7", "D28")
TIMED_STEPS = ("receipt", *MEASUREMENTS, "decision")
EVIDENCE_REQUIRED_STEPS = (*MEASUREMENTS, "decision")
RESEARCH_EVIDENCE = {"parent_need": True, "product_capability": True, "rights": True}
STATE_FIELDS = {
    "version", "item_id", "revision_sha256", "artifact", "completed",
    "owner_authorization", "receipt", "source_evidence", "updated_at",
}
RECEIPT_FIELDS = {"evidence_id", "published_at"}
SAFE_ID = re.compile(r"[A-Za-z0-9][A-Za-z0-9_-]{0,79}")
UNSAFE_ID = re.compile(
    r"ignore(?:previous|prior|all|system|instructions)|"
    r"(?:override|disregard)(?:previous|all|system|instructions)|"
    r"systemprompt|promptinjection|(?:phone|tel|mobile)[0-9]|[0-9]{9,}",
    re.IGNORECASE,
)
SHA256 = re.compile(r"[0-9a-f]{64}")


class HandoffError(Exception):
    """固定代碼，避免輸入內容進入 stdout 或 stderr。"""


class SafeParser(argparse.ArgumentParser):
    def error(self, message):
        raise HandoffError("INVALID_ARGUMENT")


def safe_id(value):
    return (isinstance(value, str) and SAFE_ID.fullmatch(value) is not None
            and UNSAFE_ID.search(re.sub(r"[-_]", "", value)) is None)


def closed_object(pairs):
    obj = dict(pairs)
    if len(obj) != len(pairs):
        raise ValueError
    return obj


def time_value(value):
    # datetime.fromisoformat 容許任意字元作為日期時間分隔符。
    if not isinstance(value, str) or re.fullmatch(
            r"[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}"
            r"(?::[0-9]{2}(?:\.[0-9]{1,6})?)?(?:Z|[+-][0-9]{2}:[0-9]{2})", value) is None:
        return None
    parsed = timestamp(value)
    try:
        return parsed.astimezone(timezone.utc) if parsed else None
    except (ValueError, OverflowError):
        return None


def digest(path):
    try:
        hashed = hashlib.sha256()
        with Path(path).open("rb") as stream:
            for chunk in iter(lambda: stream.read(1024 * 1024), b""):
                hashed.update(chunk)
        return hashed.hexdigest()
    except OSError:
        raise HandoffError("ARTIFACT_UNAVAILABLE") from None


@contextmanager
def locked(path):
    lock = path.with_name(path.name + ".lock")
    try:
        fd = os.open(lock, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
    except FileExistsError:
        raise HandoffError("STATE_BUSY") from None
    try:
        yield
    finally:
        os.close(fd)
        lock.unlink()


def write_state(path, state):
    fd, temp = tempfile.mkstemp(dir=path.parent, prefix=".growth-handoff-")
    try:
        with os.fdopen(fd, "w", encoding="utf-8", newline="\n") as stream:
            json.dump(state, stream, ensure_ascii=True, sort_keys=True, indent=2)
            stream.write("\n")
            stream.flush()
            os.fsync(stream.fileno())
        os.replace(temp, path)
    finally:
        Path(temp).unlink(missing_ok=True)


def valid_receipt(receipt):
    return (isinstance(receipt, dict) and receipt.keys() == RECEIPT_FIELDS
            and safe_id(receipt["evidence_id"]) and time_value(receipt["published_at"]) is not None)


def read_state(path):
    try:
        state = json.loads(path.read_text(encoding="utf-8"), object_pairs_hook=closed_object)
    except FileNotFoundError:
        raise HandoffError("STATE_NOT_FOUND") from None
    except (ValueError, RecursionError):
        raise HandoffError("INVALID_STATE") from None

    if (not isinstance(state, dict) or state.keys() != STATE_FIELDS
            or type(state["version"]) is not int or state["version"] != 1
            or not safe_id(state["item_id"]) or not isinstance(state["revision_sha256"], str)
            or not SHA256.fullmatch(state["revision_sha256"])
            or not isinstance(state["artifact"], str) or not Path(state["artifact"]).is_absolute()
            or time_value(state["updated_at"]) is None):
        raise HandoffError("INVALID_STATE")

    completed = state["completed"]
    sources = state["source_evidence"]
    receipt = state["receipt"]
    if not isinstance(completed, list) or completed != list(STEPS[:len(completed)]):
        raise HandoffError("INVALID_STATE")
    expected_auth = "VERIFIED_FOR_REVISION" if "approve" in completed else "APPROVAL_REQUIRED"
    if (not isinstance(sources, dict) or sources.keys() - set(completed)
            or not all(safe_id(ref) for ref in sources.values())
            or ("research" in completed and "research" not in sources)
            or state["owner_authorization"] not in (expected_auth, "REVOKED")
            or ("receipt" in completed and (
                not valid_receipt(receipt) or sources.get("receipt") != receipt["evidence_id"]))
            or ("receipt" not in completed and receipt is not None)):
        raise HandoffError("INVALID_STATE")
    return state


def checkpoint_workflow(state):
    flow = Workflow(state["item_id"], state["revision_sha256"])
    flow.completed = list(state["completed"])
    if state["receipt"] is not None:
        flow.published_at = time_value(state["receipt"]["published_at"])
    return flow


def snapshot(state, as_of, artifact=None, *, comparison=None):
    if comparison is None:
        try:
            artifacts = (state["artifact"], artifact) if artifact else (state["artifact"],)
            comparison = "MATCH" if all(
                digest(path) == state["revision_sha256"] for path in artifacts
            ) else "MISMATCH"
        except HandoffError:
            comparison = "UNAVAILABLE"

    completed = state["completed"]
    pending = STEPS[len(completed)] if len(completed) < len(STEPS) else None
    authorization = state["owner_authorization"]
    stop_reason = None
    if comparison == "MISMATCH" or authorization == "REVOKED":
        authorization = "REVOKED"
        stop_reason = "REVISION_MISMATCH"
    elif comparison == "UNAVAILABLE":
        stop_reason = "ARTIFACT_UNAVAILABLE"
    elif pending in (*AUTHORITY_STEPS, *TIMED_STEPS):
        options = {"now": as_of.isoformat()} if pending in TIMED_STEPS else {}
        readiness = checkpoint_workflow(state).advance(pending, **options)
        if readiness["status"] == "blocked" and readiness["code"] != "MEASUREMENT_MISSING":
            stop_reason = readiness["code"]

    result = {
        "item_id": state["item_id"],
        "revision_sha256": state["revision_sha256"],
        "action": completed[-1] if completed else None,
        "source_evidence": state["source_evidence"],
        "updated_at": state["updated_at"],
        "owner_authorization": authorization,
        "completed": completed,
        "prior_steps_do_not_repeat": completed,
        "artifact_comparison": comparison,
        "receipt_recorded": state["receipt"] is not None,
        "published_at": state["receipt"]["published_at"] if state["receipt"] else None,
        "stop_reason": stop_reason,
        "pending_step": pending,
        "next_ready": pending if stop_reason is None else None,
    }
    missing_evidence = [step for step in EVIDENCE_REQUIRED_STEPS
                        if step in completed and step not in state["source_evidence"]]
    if missing_evidence:
        result["evidence_reconciliation_required"] = missing_evidence
    return result


def init_state(path, item, artifact, now):
    if not safe_id(item):
        raise HandoffError("UNTRUSTED_OR_PII")
    if path.exists():
        raise HandoffError("STATE_EXISTS")
    artifact = Path(artifact).absolute()
    state = {
        "version": 1,
        "item_id": item,
        "revision_sha256": digest(artifact),
        "artifact": str(artifact),
        "completed": [],
        "owner_authorization": "APPROVAL_REQUIRED",
        "receipt": None,
        "source_evidence": {},
        "updated_at": now.isoformat(),
    }
    write_state(path, state)
    return {"status": "ok", "code": "INITIALIZED",
            **snapshot(state, now, comparison="MATCH")}


def read_advance_inputs(args, now):
    blank_required_ref = (args.action in EVIDENCE_REQUIRED_STEPS
                          and args.evidence_ref is not None and not args.evidence_ref.strip())
    if args.evidence_ref is not None and not blank_required_ref and not safe_id(args.evidence_ref):
        raise HandoffError("UNTRUSTED_OR_PII")
    as_of = time_value(args.now) if args.now is not None else now
    if as_of is None or as_of > now:
        raise HandoffError("INVALID_NOW")

    receipt = value = None
    if args.publish_receipt is not None:
        try:
            receipt = json.loads(args.publish_receipt, object_pairs_hook=closed_object)
        except (ValueError, RecursionError):
            raise HandoffError("UNTRUSTED_OR_PII") from None
        if args.action != "receipt" or not valid_receipt(receipt):
            raise HandoffError("UNTRUSTED_OR_PII")
    if args.value is not None:
        try:
            value = json.loads(args.value)
        except (ValueError, RecursionError):
            raise HandoffError("UNTRUSTED_OR_PII") from None
        if args.action not in MEASUREMENTS or type(value) not in (int, float):
            raise HandoffError("UNTRUSTED_OR_PII")
    return receipt, value, as_of


def require_matching_revision(path, state, now):
    if state["owner_authorization"] == "REVOKED":
        raise HandoffError("REVISION_MISMATCH")
    if digest(state["artifact"]) != state["revision_sha256"]:
        state["owner_authorization"] = "REVOKED"
        state["updated_at"] = now.isoformat()
        write_state(path, state)
        raise HandoffError("REVISION_MISMATCH")


def authority_for(action, ref, flow, receipt, verify):
    if verify is None:
        return None
    if action in ("external_publish_ready", "receipt"):
        # 重新用 runner 驗證本版 approve，先前本機快照不足以授權。
        approval = Workflow(flow.item, flow.revision)
        approval.completed = flow.completed[:STEPS.index("approve")]
        authority = verify(flow.item, flow.revision, "approve", None)
        result = approval.advance("approve", authority=authority)
        if result["status"] != "ok":
            raise HandoffError(result["code"])

    authority = verify(flow.item, flow.revision, action, ref)
    if action == "receipt" and isinstance(authority, dict):
        if receipt is None or any(authority.get(key) != receipt[key] for key in RECEIPT_FIELDS):
            raise HandoffError("RECEIPT_MISMATCH")
    return authority


def advance_state(path, args, inputs, now, verify):
    receipt, value, as_of = inputs
    state = read_state(path)
    require_matching_revision(path, state, now)
    flow = checkpoint_workflow(state)
    action, ref = args.action, args.evidence_ref

    if state["receipt"] and action in ("receipt", "external_publish_ready"):
        raise HandoffError("RECEIPT_ALREADY_EXISTS")
    if action in flow.completed and (ref is not None or value is not None or args.now is not None):
        raise HandoffError("REPLAY_INPUT_REJECTED")

    if action not in flow.completed and action in EVIDENCE_REQUIRED_STEPS and (ref is None or not ref.strip()):
        raise HandoffError("EVIDENCE_REQUIRED")

    options = {}
    if action not in flow.completed:
        if action == "research" and ref is not None:
            options["payload"] = RESEARCH_EVIDENCE
        elif action in MEASUREMENTS and value is not None:
            options["payload"] = {"value": value}
        if action in TIMED_STEPS:
            options["now"] = as_of.isoformat()
        if action in AUTHORITY_STEPS and action == STEPS[len(flow.completed)]:
            options["authority"] = authority_for(action, ref, flow, receipt, verify)

    result = flow.advance(action, **options)
    if result["status"] != "ok":
        raise HandoffError(result["code"])
    if result["code"] == "RECORDED":
        require_matching_revision(path, state, now)
        state["completed"] = flow.completed
        if ref is not None:
            state["source_evidence"][action] = ref
        if action == "approve":
            state["owner_authorization"] = "VERIFIED_FOR_REVISION"
        if action == "receipt":
            state["receipt"] = receipt
            state["source_evidence"][action] = receipt["evidence_id"]
        state["updated_at"] = now.isoformat()
        write_state(path, state)
    return {"status": "ok", "code": result["code"],
            **snapshot(state, as_of, comparison="MATCH")}


def parse_args(argv):
    parser = SafeParser(prog="growth_handoff", description="離線保存 Growth 工作進度")
    commands = parser.add_subparsers(dest="command", required=True)
    init = commands.add_parser("init", help="初始化並核對素材版本")
    init.add_argument("--state", required=True)
    init.add_argument("--item-id", required=True)
    init.add_argument("--artifact", required=True)
    advance = commands.add_parser("advance", help="依 runner 契約推進一步")
    advance.add_argument("--state", required=True)
    advance.add_argument("--action", choices=STEPS, required=True)
    advance.add_argument("--evidence-ref")
    advance.add_argument("--now")
    advance.add_argument("--publish-receipt")
    advance.add_argument("--value")
    inspect = commands.add_parser("inspect", help="唯讀核對接力進度")
    inspect.add_argument("--state", required=True)
    inspect.add_argument("--artifact")
    return parser.parse_args(argv)


def main(argv=None, *, verify_authority=None):
    """verify_authority 由已獨立核對 #551 的可信呼叫端提供。"""
    try:
        args = parse_args(argv)
        now = datetime.now(timezone.utc)
        path = Path(args.state).resolve()
        if args.command == "inspect":
            result = snapshot(read_state(path), now, args.artifact)
        elif args.command == "init":
            with locked(path):
                result = init_state(path, args.item_id, args.artifact, now)
        else:
            inputs = read_advance_inputs(args, now)
            with locked(path):
                result = advance_state(path, args, inputs, now, verify_authority)
    except HandoffError as exc:
        result = {"status": "blocked", "code": str(exc)}
    except (OSError, ValueError, RuntimeError):
        result = {"status": "blocked", "code": "INPUT_OR_STATE_ERROR"}
    print(json.dumps(result, ensure_ascii=True, sort_keys=True))
    return int(result.get("status") == "blocked")


if __name__ == "__main__":
    raise SystemExit(main())
