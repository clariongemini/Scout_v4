from __future__ import annotations
import re, subprocess, time
from common import ROOT, EVIDENCE, save_json, append_evidence

policy_path = ROOT / ".opencode/policies/quality-gates.yaml"
text = policy_path.read_text(encoding="utf-8")

# Minimal parser for this template's stable YAML shape; avoids third-party dependencies.
blocks = re.findall(
    r"^\s{2}([a-zA-Z0-9_]+):\n\s{4}command:\s*[\"']?(.*?)[\"']?\s*$\n\s{4}blocking:\s*(true|false)",
    text, re.MULTILINE
)

results = []
overall = "PASS"
for name, command, blocking in blocks:
    command = command.strip().strip('"').strip("'")
    is_blocking = blocking == "true"
    if not command:
        status = "NOT_RUN"
        exit_code = None
        duration = 0.0
        summary = "Command is not configured."
        if is_blocking:
            overall = "BLOCKED"
    else:
        started = time.monotonic()
        cp = subprocess.run(command, cwd=ROOT, shell=True, capture_output=True, text=True)
        duration = round(time.monotonic() - started, 3)
        exit_code = cp.returncode
        status = "PASS" if cp.returncode == 0 else "FAIL"
        summary = ((cp.stdout or "") + "\n" + (cp.stderr or "")).strip()[-2000:]
        if is_blocking and status == "FAIL":
            overall = "FAIL"
    entry = {
        "name": name, "command": command, "status": status,
        "exit_code": exit_code, "duration_seconds": duration, "summary": summary
    }
    results.append(entry)
    append_evidence({"type":"quality_gate", **entry})

verification = {
    "status": overall,
    "gates": results,
    "acceptance_criteria": [],
    "failures": [] if overall == "PASS" else [{
        "class":"BUILD_FAILURE" if overall == "FAIL" else "CONTEXT_INSUFFICIENT",
        "summary":"One or more blocking quality gates failed or are not configured."
    }]
}
save_json(EVIDENCE / "verification-result.json", verification)
print(overall)
for r in results:
    print(f"{r['name']}: {r['status']} ({r['command'] or 'not configured'})")
raise SystemExit(0 if overall == "PASS" else 2)
