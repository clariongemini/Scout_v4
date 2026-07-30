import subprocess
from common import ROOT, STATE, EVIDENCE, load_json

checks = []

def run(name, cmd):
    cp = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True)
    checks.append((name, cp.returncode == 0, (cp.stdout + cp.stderr).strip()))
    return cp.returncode == 0

run("approval", ["python3", ".opencode/scripts/validate_approval.py"])
run("diff_policy", ["python3", ".opencode/scripts/enforce_diff_policy.py"])

verification = load_json(EVIDENCE / "verification-result.json")
checks.append(("verification", verification.get("status") == "PASS", verification.get("status","missing")))

audit = load_json(EVIDENCE / "audit-result.json")
checks.append(("audit", audit.get("status") == "PASS", audit.get("status","missing")))

failed = [c for c in checks if not c[1]]
for name, ok, detail in checks:
    print(("PASS" if ok else "FAIL"), name, "-", detail[:500])

if failed:
    print("BLOCKED: release gate failed.")
    raise SystemExit(2)

print("PASS: RELEASE_READY")
