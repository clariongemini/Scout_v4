import argparse
from common import STATE, load_json, save_json, now_iso

allowed = {
 "DISCOVERY_PENDING":["DISCOVERY_COMPLETE","BLOCKED"],
 "DISCOVERY_COMPLETE":["PLAN_PENDING","BLOCKED"],
 "PLAN_PENDING":["PLAN_READY","BLOCKED"],
 "PLAN_READY":["PLAN_APPROVED","BLOCKED"],
 "PLAN_APPROVED":["IMPLEMENTATION_IN_PROGRESS","BLOCKED"],
 "IMPLEMENTATION_IN_PROGRESS":["IMPLEMENTATION_COMPLETE","BLOCKED"],
 "IMPLEMENTATION_COMPLETE":["VERIFICATION_IN_PROGRESS","BLOCKED"],
 "VERIFICATION_IN_PROGRESS":["VERIFICATION_FAILED","AUDIT_PENDING","BLOCKED"],
 "VERIFICATION_FAILED":["REPAIR_IN_PROGRESS","BLOCKED"],
 "REPAIR_IN_PROGRESS":["IMPLEMENTATION_COMPLETE","PLAN_PENDING","BLOCKED"],
 "AUDIT_PENDING":["AUDIT_FAILED","RELEASE_READY","BLOCKED"],
 "AUDIT_FAILED":["REPAIR_IN_PROGRESS","BLOCKED"],
 "RELEASE_READY":["DONE","BLOCKED"],
 "DONE":[],
 "BLOCKED":["DISCOVERY_PENDING","PLAN_PENDING"]
}

parser=argparse.ArgumentParser()
parser.add_argument("state")
parser.add_argument("--reason", default="")
args=parser.parse_args()

wf=load_json(STATE/"workflow-state.json")
current=wf["current"]
if args.state not in allowed.get(current,[]):
    raise SystemExit(f"Invalid transition: {current} -> {args.state}")
ts=now_iso()
wf["current"]=args.state
wf["updated_at"]=ts
wf.setdefault("history",[]).append({"state":args.state,"at":ts,"reason":args.reason})
save_json(STATE/"workflow-state.json",wf)
print(f"PASS: {current} -> {args.state}")
