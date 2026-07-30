import argparse
from common import STATE, load_json, save_json, sha256_file, now_iso

parser = argparse.ArgumentParser()
parser.add_argument("--approved-by", required=True)
args = parser.parse_args()

if args.approved_by != "human":
    raise SystemExit("BLOCKED: approved-by must be 'human'.")

plan_path = STATE / "approved-plan.json"
plan = load_json(plan_path)
if plan.get("plan_id") in (None, "", "REPLACE_ME"):
    raise SystemExit("BLOCKED: template plan cannot be approved.")
if plan.get("status") not in ("PLAN_READY", "PLAN_APPROVED"):
    raise SystemExit("BLOCKED: plan status is not approvable.")

approval = {
    "plan_id": plan["plan_id"],
    "plan_sha256": sha256_file(plan_path),
    "approved_by": "human",
    "approved_at": now_iso(),
    "scope_locked": True
}
save_json(STATE / "approval.json", approval)

wf = load_json(STATE / "workflow-state.json")
wf["current"] = "PLAN_APPROVED"
wf["updated_at"] = now_iso()
wf.setdefault("history", []).append({"state":"PLAN_APPROVED","at":wf["updated_at"],"reason":"human approval"})
save_json(STATE / "workflow-state.json", wf)
print("PASS:", approval["plan_sha256"])
