from pathlib import Path
import json, re
from common import ROOT

policy = ROOT / ".opencode/policies/quality-gates.yaml"
text = policy.read_text(encoding="utf-8")

candidates = {}
if (ROOT / "package.json").exists():
    pkg = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))
    scripts = pkg.get("scripts", {})
    for k in ["format", "lint", "typecheck", "test", "build"]:
        if k in scripts:
            candidates[k] = f"npm run {k}"
if (ROOT / "gradlew").exists():
    candidates.setdefault("lint", "./gradlew lint")
    candidates.setdefault("unit_test", "./gradlew test")
    candidates.setdefault("build", "./gradlew build")
if (ROOT / "pyproject.toml").exists():
    candidates.setdefault("unit_test", "pytest")
if (ROOT / "Cargo.toml").exists():
    candidates.setdefault("format", "cargo fmt --check")
    candidates.setdefault("lint", "cargo clippy -- -D warnings")
    candidates.setdefault("unit_test", "cargo test")
    candidates.setdefault("build", "cargo build")

print("Repository:", ROOT)
print("Detected candidate quality commands:")
for k, v in candidates.items():
    print(f"  {k}: {v}")
print("\nReview and manually set .opencode/policies/quality-gates.yaml.")
print("Bootstrap does not silently modify gate commands because CI conventions may differ.")
