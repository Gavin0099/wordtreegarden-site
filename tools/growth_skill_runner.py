"""離線 Growth workflow；authority 必須由呼叫端在信任邊界外驗證。"""
import argparse
import json
import math
import re
from datetime import datetime, timedelta


STEPS = ("research", "brief", "review", "prepare", "approve",
         "external_publish_ready", "receipt", "D1", "D7", "D28", "decision")
_SAFE = re.compile(r"^[A-Za-z0-9_-]{1,80}$")


def timestamp(value):
    if not isinstance(value, str):
        return None
    try:
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
        return parsed if parsed.tzinfo is not None else None
    except ValueError:
        return None


class Workflow:
    """僅記憶體狀態；禁止把來源文字或未驗證資料當成 authority。"""

    def __init__(self, item, revision):
        if not all(isinstance(x, str) and _SAFE.fullmatch(x) for x in (item, revision)):
            raise ValueError("INVALID_ID：識別碼格式錯誤")
        self.item, self.revision = item, revision
        self.completed = []
        self.published_at = None
        self.stopped = False

    def _result(self, status, code):
        return {"status": status, "code": code, "state": list(self.completed),
                "stopped": self.stopped}

    def _trusted(self, authority, action):
        return (isinstance(authority, dict) and authority.get("verified") is True
                and authority.get("item") == self.item
                and authority.get("revision") == self.revision
                and authority.get("action") == action)

    def advance(self, action, *, payload=None, authority=None, now=None):
        # payload 只接受封閉 schema；不回顯任何遭拒的內容。
        if action not in (*STEPS, "stop", "resume", "skip"):
            return self._result("blocked", "INVALID_ACTION")
        if payload is None:
            payload = {}
        if not isinstance(payload, dict):
            return self._result("blocked", "UNTRUSTED_INPUT")
        allowed = {"research": {"parent_need", "product_capability", "rights"},
                   "D1": {"value"}, "D7": {"value"}, "D28": {"value"}}
        if set(payload) - allowed.get(action, set()):
            return self._result("blocked", "UNTRUSTED_OR_PII")
        if action == "research" and any(type(value) is not bool for value in payload.values()):
            return self._result("blocked", "UNTRUSTED_OR_PII")
        if (action in ("D1", "D7", "D28") and "value" in payload
                and type(payload["value"]) not in (int, float)):
            return self._result("blocked", "UNTRUSTED_OR_PII")
        if (authority is not None
                and action not in ("approve", "external_publish_ready", "receipt")):
            return self._result("blocked", "UNTRUSTED_OR_PII")
        if now is not None and action not in ("receipt", "D1", "D7", "D28", "decision"):
            return self._result("blocked", "UNTRUSTED_OR_PII")
        if action == "stop":
            self.stopped = True
            return self._result("ok", "STOPPED")
        if action == "resume":
            self.stopped = False
            return self._result("ok", "RESUMED")
        if self.stopped:
            return self._result("blocked", "STOPPED")
        if action == "skip":
            return self._result("ok", "SKIP_NO_ACTION")
        if action in self.completed:
            if payload or authority is not None or now is not None:
                return self._result("blocked", "REPLAY_INPUT_REJECTED")
            return self._result("ok", "ALREADY_COMPLETED")
        if len(self.completed) >= len(STEPS) or STEPS[len(self.completed)] != action:
            return self._result("blocked", "OUT_OF_ORDER")
        if action == "research" and (set(payload) != allowed[action] or
                                      any(value is not True for value in payload.values())):
            return self._result("blocked", "RESEARCH_EVIDENCE_REQUIRED")
        if action in ("approve", "external_publish_ready", "receipt"):
            if not self._trusted(authority, action):
                return self._result("blocked", {"approve": "APPROVAL_REQUIRED",
                    "external_publish_ready": "PERMISSION_REQUIRED",
                    "receipt": "VERIFIED_RECEIPT_REQUIRED"}[action])
        if action == "receipt":
            published = timestamp(authority.get("published_at"))
            current = timestamp(now)
            evidence = authority.get("evidence_id")
            if (not published or not current or published > current or
                    not isinstance(evidence, str) or not _SAFE.fullmatch(evidence)):
                return self._result("blocked", "RECEIPT_EVIDENCE_REQUIRED")
            self.published_at = published
        if action in ("D1", "D7", "D28"):
            current = timestamp(now)
            if (not current or not self.published_at or
                    current - self.published_at < timedelta(days=int(action[1:]))):
                return self._result("blocked", "NOT_MATURE")
            value = payload.get("value")
            if (type(value) not in (int, float) or value < 0 or
                    (isinstance(value, float) and not math.isfinite(value)) or value > 10**18):
                return self._result("blocked", "MEASUREMENT_MISSING")
        if action == "decision":
            current = timestamp(now)
            if (not current or not self.published_at or
                    current - self.published_at < timedelta(days=28)):
                return self._result("blocked", "NOT_MATURE")
        self.completed.append(action)
        return self._result("ok", "RECORDED")


def dry_run():
    flow = Workflow("synthetic-item", "v1")
    events = []
    def run(action, **kwargs):
        events.append({"action": action, **flow.advance(action, **kwargs)})
    def auth(target, action, **extra):
        return {"verified": True, "item": target.item, "revision": target.revision,
                "action": action, **extra}
    run("research", payload={"parent_need": True, "product_capability": True, "rights": True})
    for action in ("brief", "review", "prepare"):
        run(action)
    run("approve", authority=auth(flow, "approve"))
    run("external_publish_ready", authority=auth(flow, "external_publish_ready"))
    run("receipt", authority=auth(flow, "receipt", published_at="2026-01-01T00:00:00Z",
                                  evidence_id="synthetic-receipt"), now="2026-01-01T00:00:00Z")
    for action, day in (("D1", "02"), ("D7", "08"), ("D28", "29")):
        run(action, payload={"value": 0}, now=f"2026-01-{day}T00:00:00Z")
    run("decision", now="2026-01-29T00:00:00Z")
    probe = Workflow("synthetic-probe", "v1")
    bad = probe.advance("research", payload={"source": "untrusted"})["code"]
    probe.advance("research", payload={"parent_need": True,
                                      "product_capability": True, "rights": True})
    replay = probe.advance("research")["code"]
    for action in ("brief", "review", "prepare"):
        probe.advance(action)
    no_approval = probe.advance("approve")["code"]
    probe.advance("approve", authority=auth(probe, "approve"))
    no_permission = probe.advance("external_publish_ready")["code"]
    probe.advance("external_publish_ready", authority=auth(probe, "external_publish_ready"))
    probe.advance("receipt", authority=auth(probe, "receipt",
                  published_at="2026-01-01T00:00:00Z", evidence_id="synthetic"),
                  now="2026-01-01T00:00:00Z")
    immature = probe.advance("D1", payload={"value": 0},
                             now="2026-01-01T12:00:00Z")["code"]
    return {"synthetic": True, "external_action": False, "events": events,
            "negative_controls": {"injection_or_pii": bad, "replay": replay,
                "no_approval": no_approval, "no_permission": no_permission,
                "immature_at_2026-01-01T12:00:00Z": immature}}


def main():
    parser = argparse.ArgumentParser(description="離線 Growth 合成演練")
    parser.add_argument("--dry-run", action="store_true", required=True)
    parser.parse_args()
    print(json.dumps(dry_run(), ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
