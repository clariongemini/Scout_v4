from common import STATE, load_json, sha256_file

plan_path = STATE / "approved-plan.json"
approval_path = STATE / "approval.json"
if not approval_path.exists():
    raise SystemExit("BLOCKED: approval.json missing.")

plan = load_json(plan_path)
approval = load_json(approval_path)

checks = [
    approval.get("approved_by") == "human",
    approval.get("scope_locked") is True,
    approval.get("plan_id") == plan.get("plan_id"),
    approval.get("plan_sha256") == sha256_file(plan_path)
]
if not all(checks):
    raise SystemExit("BLOCKED: approval is invalid or plan changed.")
print("PASS: approval valid.")
