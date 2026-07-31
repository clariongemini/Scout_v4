from __future__ import annotations
import re, subprocess, time, sys
from common import ROOT, EVIDENCE, save_json, append_evidence

policy_path = ROOT / ".opencode/policies/quality-gates.yaml"
text = policy_path.read_text(encoding="utf-8")

gates_pattern = re.compile(
    r"^\s{2}([a-zA-Z0-9_]+):\n"
    r"\s{4}command:\s*\"(.*?)\"\s*$\n"
    r"\s{4}blocking:\s*(true|false)",
    re.MULTILINE
)

results = []
gate_summary = {"total": 0, "configured": 0, "passed": 0, "failed": 0, "not_run": 0, "blocked": 0}
overall = "PASS"

for name, command, blocking in gates_pattern.findall(text):
    gate_summary["total"] += 1
    is_blocking = blocking == "true"

    if not command:
        gate_summary["not_run"] += 1
        status = "NOT_RUN"
        exit_code = None
        duration = 0.0
        summary = "Not configured."
        if is_blocking:
            overall = "BLOCKED"
            gate_summary["blocked"] += 1
    else:
        gate_summary["configured"] += 1
        started = time.monotonic()
        cp = subprocess.run(command, cwd=ROOT, shell=True, capture_output=True, text=True)
        duration = round(time.monotonic() - started, 3)
        exit_code = cp.returncode
        if cp.returncode == 0:
            status = "PASS"
            gate_summary["passed"] += 1
        else:
            status = "FAIL"
            gate_summary["failed"] += 1
            if is_blocking:
                overall = "FAIL"
        summary = ((cp.stdout or "") + "\n" + (cp.stderr or "")).strip()[-2000:]

    entry = {
        "name": name, "command": command, "status": status,
        "exit_code": exit_code, "duration_seconds": duration, "summary": summary
    }
    results.append(entry)
    append_evidence({"type": "quality_gate", **entry})

if gate_summary["blocked"] > 0 and overall != "FAIL":
    overall = "BLOCKED"

verification = {
    "status": overall,
    "gates": results,
    "gate_summary": gate_summary,
    "acceptance_criteria": [],
    "failures": [] if overall == "PASS" else [{
        "class": "BUILD_FAILURE" if overall == "FAIL"
                 else "CONTEXT_INSUFFICIENT" if overall == "BLOCKED"
                 else "GATE_ERROR",
        "summary": f"Quality gates: {gate_summary}"
    }]
}
save_json(EVIDENCE / "verification-result.json", verification)

# Detailed output
print(f"OVERALL: {overall}")
print(f"  Gates: {gate_summary['total']} total, {gate_summary['configured']} configured, "
      f"{gate_summary['passed']} passed, {gate_summary['failed']} failed, "
      f"{gate_summary['not_run']} not_run, {gate_summary['blocked']} blocked")
for r in results:
    print(f"  {r['name']}: {r['status']} ({r['command'] or 'not configured'})")

sys.exit(0 if overall == "PASS" else 2)
