import subprocess
from common import ROOT, STATE, load_json, git_changed_files, matches_any

plan = load_json(STATE / "approved-plan.json")
scope = plan["scope"]
changed = git_changed_files()

always_forbidden = [
    "**/.env", "**/.env.*", "**/*.pem", "**/*.key",
    "**/secrets/**", "**/credentials/**", ".git/**"
]
forbidden = always_forbidden + scope.get("forbidden_files", [])
allowed = scope.get("allowed_files", [])

violations = []
for path in changed:
    if matches_any(path, forbidden):
        violations.append(f"forbidden: {path}")
    elif allowed and not matches_any(path, allowed) and not path.startswith(".opencode/"):
        violations.append(f"outside allowlist: {path}")

if len([p for p in changed if not p.startswith(".opencode/")]) > scope["max_files_changed"]:
    violations.append("max_files_changed exceeded")

cp = subprocess.run(["git","diff","--numstat"], cwd=ROOT, capture_output=True, text=True)
added = deleted = 0
for line in cp.stdout.splitlines():
    a, d, *_ = line.split("\t")
    if a.isdigit(): added += int(a)
    if d.isdigit(): deleted += int(d)
if added > scope["max_lines_added"]:
    violations.append(f"max_lines_added exceeded: {added}")
if deleted > scope["max_lines_deleted"]:
    violations.append(f"max_lines_deleted exceeded: {deleted}")

if violations:
    print("BLOCKED")
    for v in violations:
        print("-", v)
    raise SystemExit(2)

print(f"PASS: {len(changed)} changed files, +{added}/-{deleted}")
