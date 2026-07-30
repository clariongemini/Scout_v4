from __future__ import annotations
from pathlib import Path
from datetime import datetime, timezone
import json, hashlib, subprocess, fnmatch

ROOT = Path(__file__).resolve().parents[2]
OC = ROOT / ".opencode"
STATE = OC / "state"
EVIDENCE = OC / "evidence"

def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()

def load_json(path: Path):
    return json.loads(path.read_text(encoding="utf-8"))

def save_json(path: Path, value) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    tmp.replace(path)

def sha256_file(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()

def append_evidence(entry: dict) -> None:
    EVIDENCE.mkdir(parents=True, exist_ok=True)
    entry = {"timestamp": now_iso(), **entry}
    with (EVIDENCE / "evidence-ledger.jsonl").open("a", encoding="utf-8") as f:
        f.write(json.dumps(entry, ensure_ascii=False) + "\n")

def git_changed_files():
    cp = subprocess.run(
        ["git", "status", "--porcelain=v1"],
        cwd=ROOT, capture_output=True, text=True, check=False
    )
    if cp.returncode != 0:
        raise RuntimeError(cp.stderr.strip() or "git status failed")
    files = []
    for line in cp.stdout.splitlines():
        if not line.strip():
            continue
        path = line[3:]
        if " -> " in path:
            path = path.split(" -> ", 1)[1]
        files.append(path)
    return files

def matches_any(path: str, patterns: list[str]) -> bool:
    normalized = path.replace("\\", "/")
    return any(fnmatch.fnmatch(normalized, p) for p in patterns)
