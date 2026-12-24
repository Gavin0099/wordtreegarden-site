# Dry-run 收據

兩個命令皆在隔離副本根目錄執行，exit code 均為 `0`。副本使用工作區當下的 runner 與測試檔，四份 Skill 文件依最終安裝路徑 `.agents/skills/wordtreegarden-growth/` 放置。

- `tools/growth_skill_runner.py` SHA-256 `91a3dcba729fb73aae831b55bf44eb3b5070372f9addeab1d23385be664cd7f1`
- `tests/test_growth_skill.py` SHA-256 `983baf3981e5673cda5009841200f874559e3a80a073629aa10d9ee3a5b6dbe6`

## `python tools/growth_skill_runner.py --dry-run`

以下為實際 stdout 的 JSON，僅調整排版。

```json
{
  "synthetic": true,
  "external_action": false,
  "events": [
    {"action": "research", "status": "ok", "code": "RECORDED", "state": ["research"], "stopped": false},
    {"action": "brief", "status": "ok", "code": "RECORDED", "state": ["research", "brief"], "stopped": false},
    {"action": "review", "status": "ok", "code": "RECORDED", "state": ["research", "brief", "review"], "stopped": false},
    {"action": "prepare", "status": "ok", "code": "RECORDED", "state": ["research", "brief", "review", "prepare"], "stopped": false},
    {"action": "approve", "status": "ok", "code": "RECORDED", "state": ["research", "brief", "review", "prepare", "approve"], "stopped": false},
    {"action": "external_publish_ready", "status": "ok", "code": "RECORDED", "state": ["research", "brief", "review", "prepare", "approve", "external_publish_ready"], "stopped": false},
    {"action": "receipt", "status": "ok", "code": "RECORDED", "state": ["research", "brief", "review", "prepare", "approve", "external_publish_ready", "receipt"], "stopped": false},
    {"action": "D1", "status": "ok", "code": "RECORDED", "state": ["research", "brief", "review", "prepare", "approve", "external_publish_ready", "receipt", "D1"], "stopped": false},
    {"action": "D7", "status": "ok", "code": "RECORDED", "state": ["research", "brief", "review", "prepare", "approve", "external_publish_ready", "receipt", "D1", "D7"], "stopped": false},
    {"action": "D28", "status": "ok", "code": "RECORDED", "state": ["research", "brief", "review", "prepare", "approve", "external_publish_ready", "receipt", "D1", "D7", "D28"], "stopped": false},
    {"action": "decision", "status": "ok", "code": "RECORDED", "state": ["research", "brief", "review", "prepare", "approve", "external_publish_ready", "receipt", "D1", "D7", "D28", "decision"], "stopped": false}
  ],
  "negative_controls": {
    "injection_or_pii": "UNTRUSTED_OR_PII",
    "replay": "ALREADY_COMPLETED",
    "no_approval": "APPROVAL_REQUIRED",
    "no_permission": "PERMISSION_REQUIRED",
    "immature_at_2026-01-01T12:00:00Z": "NOT_MATURE"
  }
}
```

## `python -m unittest tests/test_growth_skill.py -v`

以下為實際測試輸出。

```text
test_approval_is_bound_and_required (tests.test_growth_skill.GrowthWorkflowTests.test_approval_is_bound_and_required) ... ok
test_complete_synthetic (tests.test_growth_skill.GrowthWorkflowTests.test_complete_synthetic) ... ok
test_discovery_front_matter_and_relative_links (tests.test_growth_skill.GrowthWorkflowTests.test_discovery_front_matter_and_relative_links) ... ok
test_external_permission_required (tests.test_growth_skill.GrowthWorkflowTests.test_external_permission_required) ... ok
test_extreme_numbers_and_dates_do_not_overflow (tests.test_growth_skill.GrowthWorkflowTests.test_extreme_numbers_and_dates_do_not_overflow) ... ok
test_maturity_missing_and_zero (tests.test_growth_skill.GrowthWorkflowTests.test_maturity_missing_and_zero) ... ok
test_receipt_requires_verified_real_timestamp_and_evidence (tests.test_growth_skill.GrowthWorkflowTests.test_receipt_requires_verified_real_timestamp_and_evidence) ... ok
test_replay_and_control_reject_untrusted_inputs_first (tests.test_growth_skill.GrowthWorkflowTests.test_replay_and_control_reject_untrusted_inputs_first) ... ok
test_replay_stop_resume_and_skip (tests.test_growth_skill.GrowthWorkflowTests.test_replay_stop_resume_and_skip) ... ok
test_untrusted_injection_and_pii_never_echo (tests.test_growth_skill.GrowthWorkflowTests.test_untrusted_injection_and_pii_never_echo) ... ok

----------------------------------------------------------------------
Ran 10 tests in 0.002s

OK
```

## 驗證聲明

| 項目 | 此次合成驗證的證據 |
| --- | --- |
| 0 假發布 | JSON 回報 `external_action: false`。流程中的 `receipt` 是合成資料。未提供實際發布時間欄位與證據的收據由測試驗證會被拒絕。 |
| 0 重複 state | 11 筆事件的 `state` 各自等於預期的有序前綴，沒有重複 action。重播回報 `ALREADY_COMPLETED`。 |
| 0 raw PII | 本次驗證只用合成輸入。測試驗證疑似個資與注入樣本會遭拒絕，且原始樣本不會回顯在結果。 |

驗證範圍限於 GE-02 的本機合成工作流、負向控制與 Skill 載入。平台發布、正式權限、資料入帳與跨程序持久化均未在這次測試中評估。
