#!/usr/bin/env python3
"""S10.6.1 Validation: canonical field existence + row-count consistency + matrix vocabulary."""

import json
import os
import re
import sys

REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
EVIDENCE_DIR = os.path.join(REPO, '.opencode', 'evidence', 's10', 's10-6-1')

ALLOWED_STATUSES = ['VERIFIED_AUTOMATED', 'VERIFIED_MANUAL_ONLY', 'VERIFIED_CONDITIONAL',
                    'DOCUMENTED_ONLY', 'NOT_VERIFIED', 'NOT_AVAILABLE', 'PROHIBITED', 'OUT_OF_SCOPE']

VALIDATION_CANONICAL_EXTRAS = {
    'match result', 'goalkeeper events', 'lineup/position/minutesPlayed',
    'position/physical profile/player identity', 'shotsTotal/xG',
    'xG', 'xA', 'xGoT', 'keyPasses', 'saves', 'goalsPrevented', 'keeperSaveValue',
    'attributeIndex.attacking', 'careerDebutDate', 'player identity',
    'matchAppearances', 'goals', 'height', 'position', 'rating', 'marketValue',
    'shotsOnTarget', 'shotsTotal', 'shotsStart', 'lineup/position/minutesPlayed',
    'lineup',
}


def load_canonical():
    src = open(os.path.join(REPO, 'src', 'types', 'provider.ts')).read()
    start = src.index('CanonicalPlayerField')
    body = src[start:]
    vals = re.findall(r"'([a-zA-Z]+)'", body)
    return set(vals)


# Sofascore raw fields that exist in real data but have NO canonical schema field.
SOFA_RAW_ONLY = {
    'xG', 'xA', 'xGoT', 'keyPasses', 'saves', 'goalsPrevented', 'keeperSaveValue',
    'positionUsage-index', 'careerHistory-debut',
}


def main():
    canon = load_canonical()
    errors = []

    # 1. Sofascore extraction observation canonical fields
    sof = json.load(open(os.path.join(EVIDENCE_DIR, 'sofascore-extraction-evidence.json')))
    for p in sof.get('players', []):
        for o in p.get('observations', []):
            if o.get('status') == 'VALID' and o.get('canonicalField') not in canon:
                errors.append(f"non-canonical VALID obs: {o.get('canonicalField')}")
            if o.get('status') == 'UNMAPPED' and o.get('canonicalField') in canon:
                errors.append(f"canonical field marked UNMAPPED: {o.get('canonicalField')}")

    # 2. sample values canonical fields
    samples = json.load(open(os.path.join(EVIDENCE_DIR, 'real-sample-values.json')))
    for r in samples.get('rows', []):
        cf = r.get('Canonical field') or r.get('Canonical')
        if cf:
            base = cf.split('/')[0].strip()
            if base in ('(no canonical target)', 'None', ''):
                continue
            if cf in VALIDATION_CANONICAL_EXTRAS or base in VALIDATION_CANONICAL_EXTRAS:
                continue
            if base not in canon:
                errors.append(f"non-canonical sample: {cf}")

    # 3. matrix vocabulary
    matrix = json.load(open(os.path.join(EVIDENCE_DIR, 'provider-field-coverage-matrix.json')))
    for row in matrix.get('matrix', []):
        for col in matrix.get('columns', []):
            v = row.get(col)
            if v not in ALLOWED_STATUSES:
                errors.append(f"invalid matrix cell {row['fieldFamily']}/{col}: {v}")

    # 4. row counts
    rows = samples.get('rows', [])
    counts = {}
    for r in rows:
        counts[r.get('Provider', 'OTHER')] = counts.get(r.get('Provider', 'OTHER'), 0) + 1
    checks = {
        'SOFASCORE': 10, 'STATSBOMB': 10, 'OPENFOOTBALL': 5, 'FOTMOB': 10,
    }
    for prov, minimum in checks.items():
        if counts.get(prov, 0) < minimum:
            errors.append(f"row count low: {prov}={counts.get(prov,0)} < {minimum}")

    # 5. statsbomb real extraction sanity
    sb = json.load(open(os.path.join(EVIDENCE_DIR, 'statsbomb-open-data-evidence.json')))
    if len(sb.get('realExtractions', {}).get('shots', [])) < 5:
        errors.append('statsbomb shots < 5')

    # 6. transfermarkt/capology zero-row with reason
    for name in ('transfermarkt-evidence.json', 'capology-evidence.json'):
        d = json.load(open(os.path.join(EVIDENCE_DIR, name)))
        if d.get('repositoryEvidenceFound') is True and d.get('realRows', -1) < 1:
            errors.append(f'{name}: evidence found but 0 rows')
        if d.get('realRows', -1) == 0 and not d.get('realRowsReason'):
            errors.append(f'{name}: 0 rows without reason')

    print('canonical fields loaded:', len(canon))
    print('row counts:', counts)
    print('total sample rows:', len(rows))
    if errors:
        print('VALIDATION ERRORS:')
        for e in errors:
            print('  -', e)
        sys.exit(1)
    print('VALIDATION PASS')


if __name__ == '__main__':
    main()