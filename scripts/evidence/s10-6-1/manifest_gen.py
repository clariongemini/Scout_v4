#!/usr/bin/env python3
"""S10.6.1 Manifest generator + validation.

Hashes all JSON evidence files and the Markdown report, records sha256,
sizeBytes, evidence origin, generation method, and runtime/replay classification,
then runs JSON parse validation and secret scan. No network.
"""

import json
import os
import hashlib
import glob
import re

REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
EVIDENCE_DIR = os.path.join(REPO, '.opencode', 'evidence', 's10', 's10-6-1')

JSON_FILES = [
    'provider-field-coverage-matrix.json',
    'real-sample-values.json',
    'sofascore-extraction-evidence.json',
    'statsbomb-open-data-evidence.json',
    'openfootball-evidence.json',
    'fotmob-existing-probe-replay.json',
    'understat-policy-stop-evidence.json',
    'documented-only-sources.json',
    's9-verification-eligibility.json',
    'unavailable-field-gaps.json',
    'transfermarkt-evidence.json',
    'capology-evidence.json',
]
REPORT_FILE = 'provider-data-coverage-report.md'

ORIGINS = {
    'provider-field-coverage-matrix.json': ('derived', 'composite_extract.py reading real extraction evidence + S10.1/S10.3/S10.6 committed evidence'),
    'real-sample-values.json': ('derived', 'composite_extract.py reading sofascore/statsbomb/openfootball/fotmob evidence'),
    'sofascore-extraction-evidence.json': ('replay', 'sofascore_extract.py replaying .scraped/ real snapshots'),
    'statsbomb-open-data-evidence.json': ('replay', 'statsbomb_extract.py replaying official StatsBomb open-data files in raw/statsbomb/'),
    'openfootball-evidence.json': ('replay', 'openfootball_extract.py replaying official openfootball files in raw/openfootball/'),
    'fotmob-existing-probe-replay.json': ('replay', 'replay_extract.py reading committed S10.2 fotmob evidence'),
    'understat-policy-stop-evidence.json': ('replay', 'replay_extract.py reading committed S10.6 understat evidence'),
    'documented-only-sources.json': ('replay', 'replay_extract.py reading committed S10.3 evidence'),
    's9-verification-eligibility.json': ('derived', 'composite_extract.py reading S10.1 registry + S10.3'),
    'unavailable-field-gaps.json': ('derived', 'composite_extract.py reading real extraction + registry'),
    'transfermarkt-evidence.json': ('replay', 'replay_extract.py scanning repository for Transfermarkt data'),
    'capology-evidence.json': ('replay', 'replay_extract.py scanning repository for Capology data'),
    'provider-data-coverage-report.md': ('derived', 'report generation from all evidence files'),
}


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, 'rb') as fh:
        for chunk in iter(lambda: fh.read(65536), b''):
            h.update(chunk)
    return h.hexdigest()


def validate_json(name):
    p = os.path.join(EVIDENCE_DIR, name)
    with open(p, 'r', encoding='utf-8') as fh:
        json.load(fh)
    return True


def secret_scan():
    """Scan generated evidence for obvious secret material."""
    patterns = [
        (r'(api[_-]?key|secret|token|password|authorization)\s*[:=]\s*["\']?[A-Za-z0-9_\-]{12,}', 'credential-looking'),
        (r'\beyJ[A-Za-z0-9_\-]+\.[A-Za-z0-9_\-]+\.[A-Za-z0-9_\-]+\b', 'jwt'),
    ]
    hits = []
    for name in JSON_FILES + [REPORT_FILE]:
        p = os.path.join(EVIDENCE_DIR, name)
        if not os.path.exists(p):
            continue
        text = open(p, 'r', encoding='utf-8').read()
        for pat, kind in patterns:
            for m in re.findall(pat, text, re.IGNORECASE):
                hits.append({'file': name, 'kind': kind, 'match': str(m)[:40]})
    return hits


def main():
    files = []
    for name in JSON_FILES + [REPORT_FILE]:
        p = os.path.join(EVIDENCE_DIR, name)
        if not os.path.exists(p):
            print(f'MISSING: {name}')
            continue
        origin, method = ORIGINS.get(name, ('unknown', 'unknown'))
        files.append({
            'path': name,
            'sha256': sha256_file(p),
            'sizeBytes': os.path.getsize(p),
            'evidenceOrigin': origin,
            'generationMethod': method,
            'runtimeOrReplay': origin,
        })

    # validation
    json_parse = {n: validate_json(n) for n in JSON_FILES}
    secrets = secret_scan()

    manifest = {
        'suite': 'S10',
        'chainStage': 's10-6-1-manifest',
        'generatedAt': '2026-08-03T00:00:00.000Z',
        'files': files,
        'validation': {
            'jsonParseValid': all(json_parse.values()),
            'jsonParseDetails': json_parse,
            'secretsDetected': len(secrets) > 0,
            'secretHits': secrets,
        },
    }
    with open(os.path.join(EVIDENCE_DIR, 'manifest.json'), 'w', encoding='utf-8') as fh:
        json.dump(manifest, fh, indent=2, ensure_ascii=False)
    print('wrote manifest.json')
    print(f'  files hashed: {len(files)}')
    print(f'  json parse valid: {all(json_parse.values())}')
    print(f'  secrets detected: {len(secrets)}')
    if secrets:
        for s in secrets:
            print('   !', s)


if __name__ == '__main__':
    main()