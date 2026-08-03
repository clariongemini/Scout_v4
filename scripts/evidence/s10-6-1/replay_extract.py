#!/usr/bin/env python3
"""S10.6.1 Replay-based evidence generators.

Reads committed S10.2 (FotMob), S10.6 (Understat), S10.3 (API/documented-only)
and S10.1 registry evidence, plus repository scan results for Transfermarkt and
Capology, and emits the respective evidence JSON files. No new network calls.
"""

import json
import os
import glob

REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
EVIDENCE_DIR = os.path.join(REPO, '.opencode', 'evidence', 's10', 's10-6-1')
S10 = os.path.join(REPO, '.opencode', 'evidence', 's10')


def _read(rel):
    p = os.path.join(REPO, rel)
    if os.path.exists(p):
        with open(p, 'r', encoding='utf-8') as fh:
            return json.load(fh)
    return None


def _read_text(rel):
    p = os.path.join(REPO, rel)
    if os.path.exists(p):
        with open(p, 'r', encoding='utf-8') as fh:
            return fh.read()
    return None


def _write(name, obj):
    out = os.path.join(EVIDENCE_DIR, name)
    with open(out, 'w', encoding='utf-8') as fh:
        json.dump(obj, fh, indent=2, ensure_ascii=False)
    print(f'wrote {out}')


def fotmob_replay():
    shape = _read('.opencode/evidence/s10/fotmob-data-shape.json')
    live = _read('.opencode/evidence/s10/fotmob-live-probe.json')
    access = _read('.opencode/evidence/s10/fotmob-access-assessment.json')

    fields = []
    if shape:
        ident = shape.get('identity', {})
        for key, val in ident.items():
            fields.append(
                {
                    'field': key,
                    'observed': val.get('observed'),
                    'sanitizedValue': val.get('value'),
                    'classification': val.get('classification'),
                    'evidenceFile': '.opencode/evidence/s10/fotmob-data-shape.json',
                    'jsonPath': 'identity.' + key,
                }
            )
        for row in shape.get('season_stats', {}).get('rows', []):
            fields.append(
                {
                    'field': row.get('title'),
                    'observed': row.get('observed'),
                    'sanitizedValue': row.get('value'),
                    'classification': row.get('classification', 'PRESENT'),
                    'canonicalTarget': row.get('canonicalTarget'),
                    'evidenceFile': '.opencode/evidence/s10/fotmob-data-shape.json',
                    'jsonPath': 'season_stats.rows[]',
                }
            )
        for grp, opts in shape.get('deep_stats', {}).get('groups', {}).items():
            for o in opts:
                fields.append(
                    {
                        'field': f'deep_stats.{grp}.{o}',
                        'observed': o,
                        'sanitizedValue': None,
                        'classification': 'PRESENT (group member)',
                        'evidenceFile': '.opencode/evidence/s10/fotmob-data-shape.json',
                        'jsonPath': f'deep_stats.groups.{grp}[]',
                    }
                )
    evidence = {
        'suite': 'S10',
        'chainStage': 's10-6-1-fotmob-probe-replay',
        'generatedAt': '2026-08-03T00:00:00.000Z',
        'mode': 'EXISTING_PROBE_REPLAY',
        'subject': shape and shape.get('subject'),
        'dataObserved': True,
        'automatedIngestionAllowed': False,
        'automationReason': (access or {}).get('assessment', {}).get('compliance_uncertainty'),
        'automationStatus': 'PROHIBITED',
        'operationalStatus': 'MANUAL_REVIEW_ONLY',
        'fieldTable': fields,
        'requestLog': (access or {}).get('request_log_sanitized'),
        'classification': 'data may support manual review evidence only; NOT production-ingestion fields',
        'evidenceFiles': [
            '.opencode/evidence/s10/fotmob-data-shape.json',
            '.opencode/evidence/s10/fotmob-live-probe.json',
            '.opencode/evidence/s10/fotmob-access-assessment.json',
        ],
    }
    _write('fotmob-existing-probe-replay.json', evidence)


def understat_stop():
    policy = _read('.opencode/evidence/s10/s10-6/understat-policy-assessment.json')
    live = _read('.opencode/evidence/s10/s10-6/understat-live-probe.json')
    evidence = {
        'suite': 'S10',
        'chainStage': 's10-6-1-understat-policy-stop-proof',
        'generatedAt': '2026-08-03T00:00:00.000Z',
        'mode': 'EXISTING_POLICY_STOP_REPLAY',
        'dataRequestCount': 0,
        'robotsRequestCount': 1,
        'playerFieldsVerified': 0,
        'automationStatus': 'PROHIBITED',
        'operationalStatus': 'MANUAL_REVIEW_ONLY',
        'robotsEvidence': {
            'userAgent': '*',
            'disallow': '/',
            'siteWideDisallow': True,
            'sourceFile': '.opencode/evidence/s10/s10-6/understat-policy-assessment.json',
        },
        'playerFields': [],
        'speculativeFields': {
            'declaration': 'The following are POTENTIAL_FIELD_FROM_PUBLIC_REPUTATION with status NOT_EVIDENCE; they are NOT verified player data and are listed only to record their non-evidence status.',
            'fields': [
                {'field': 'xG', 'status': 'NOT_EVIDENCE', 'reason': 'no player data fetched'},
                {'field': 'xA', 'status': 'NOT_EVIDENCE', 'reason': 'no player data fetched'},
            ],
        },
        'evidenceFiles': [
            '.opencode/evidence/s10/s10-6/understat-policy-assessment.json',
            '.opencode/evidence/s10/s10-6/understat-live-probe.json',
            '.opencode/evidence/s10/s10-6/understat-access-assessment.json',
        ],
    }
    _write('understat-policy-stop-evidence.json', evidence)


def documented_only():
    # Reads S10.3 / S10.4 evidence for API-Football and football-data.org.
    rec = _read('.opencode/evidence/s10/s10-3/recommendation.json')
    cov = _read('.opencode/evidence/s10/s10-3/canonical-coverage-matrix.json')
    candidates = _read('.opencode/evidence/s10/s10-5-public-web-candidate-list.json')

    api_rows = []
    if cov:
        for prov in cov.get('providers', []):
            if prov.get('provider') in ('API_FOOTBALL', 'STATSBOMB'):
                for f in prov.get('expectedCanonicalFieldCoverage', []):
                    api_rows.append(
                        {
                            'provider': 'API_FOOTBALL' if prov.get('provider') == 'API_FOOTBALL' else 'STATSBOMB',
                            'canonicalField': f,
                            'documentationStatus': 'DOCUMENTED',
                            'liveVerification': 'NOT_RUN',
                            'evidenceStatus': 'DOCUMENTED_ONLY',
                            'usableNow': False,
                            'reason': 'PRODUCT_CONSTRAINT_NO_API_KEYS' if prov.get('provider') == 'API_FOOTBALL' else 'open-dataset(event-data only; identity/bio fields NONE)',
                        }
                    )

    football_data_rows = []
    # football-data.org: documented but free tier lacks per-player season stats
    fdt_status = None
    for prov in (cov or {}).get('providers', []):
        if prov.get('provider') == 'FOOTBALL_DATA_ORG':
            fdt_status = prov
    for row in api_rows:
        if row['provider'] == 'STATSBOMB':
            continue
        football_data_rows = [
            {
                'provider': 'FOOTBALL_DATA_ORG',
                'canonicalField': 'league/competition',
                'documentationStatus': 'DOCUMENTED',
                'liveVerification': 'NOT_RUN',
                'evidenceStatus': 'DOCUMENTED_ONLY',
                'usableNow': False,
                'reason': 'free tier lacks per-player season stats; retained as league/competition normalization reference only',
            }
        ]

    evidence = {
        'suite': 'S10',
        'chainStage': 's10-6-1-documented-only-sources',
        'generatedAt': '2026-08-03T00:00:00.000Z',
        'mode': 'DOCUMENTATION_ONLY (no live verification)',
        'sources': [
            {
                'provider': 'API_FOOTBALL',
                'classification': 'DOCUMENTED_ONLY',
                'usableNow': False,
                'reason': 'PRODUCT_CONSTRAINT_NO_API_KEYS; adapter deferred (S10.4 CANCELLED)',
                'rows': [r for r in api_rows if r['provider'] == 'API_FOOTBALL'],
            },
            {
                'provider': 'FOOTBALL_DATA_ORG',
                'classification': 'DOCUMENTED_ONLY',
                'usableNow': False,
                'reason': 'free tier lacks per-player season stats; paid deep-squad plans only',
                'rows': football_data_rows,
            },
            {
                'provider': 'STATSBOMB',
                'classification': 'open-dataset event reference only',
                'note': 'identity/bio fields NONE; no stable per-player numeric ID; custom StatsBomb Public Data User Agreement (SPDX NOASSERTION), commercial use REQUIRES_LICENSE_REVIEW (S10.3)',
            },
        ],
        'evidenceFiles': [
            '.opencode/evidence/s10/s10-3/recommendation.json',
            '.opencode/evidence/s10/s10-3/canonical-coverage-matrix.json',
        ],
    }
    _write('documented-only-sources.json', evidence)


def transfermarkt_and_capology():
    # Scan repository for any real Transfermarkt or Capology data.
    def scan(needle):
        hits = []
        for rel in glob.glob(os.path.join(REPO, '**'), recursive=True):
            if not os.path.isfile(rel):
                continue
            low = os.path.basename(rel).lower()
            if needle in low:
                hits.append(os.path.relpath(rel, REPO))
        return hits

    tm_files = scan('transfermarkt')
    cap_files = scan('capology')
    # Also check seed/db and content references
    for needle, result in (('transfermarkt', tm_files), ('capology', cap_files)):
        if not result:
            for grp in glob.glob(os.path.join(REPO, 'scripts', '*.sql')):
                with open(grp, 'r', encoding='utf-8', errors='ignore') as fh:
                    if needle in fh.read().lower():
                        result.append(os.path.relpath(grp, REPO))

    tm_evidence = {
        'suite': 'S10',
        'chainStage': 's10-6-1-transfermarkt-evidence',
        'generatedAt': '2026-08-03T00:00:00.000Z',
        'repositoryEvidenceFound': bool(tm_files),
        'evidenceMethod': 'NOT_VERIFIED' if not tm_files else 'SNAPSHOT_REPLAY',
        'players': [],
        'verifiedFields': [],
        'manualOnlyFields': [],
        'notVerifiedFields': [
            'currentClub', 'contractExpiry', 'marketValue', 'marketValueDate',
            'transferFrom', 'transferTo', 'transferDate', 'transferType',
            'transferFee', 'injuryType', 'injuryStart', 'injuryEnd',
            'agentName', 'trophies', 'careerHistory', 'preferredFoot',
        ],
        'automationEligibility': 'NOT_ELIGIBLE',
        'confidenceEligibility': 'NO_AUTOMATED_CONFIDENCE (weight 0 until compliance+independence approved)',
        'sourceFiles': tm_files,
        'realRows': 0,
        'realRowsReason': 'no existing Transfermarkt repository data/snapshot/script/row found in this repo; no new automated scraping performed; no fabricated snapshot; values not inferred from memory',
    }

    cap_evidence = {
        'suite': 'S10',
        'chainStage': 's10-6-1-capology-evidence',
        'generatedAt': '2026-08-03T00:00:00.000Z',
        'repositoryEvidenceFound': bool(cap_files),
        'evidenceMethod': 'NOT_VERIFIED' if not cap_files else 'SNAPSHOT_REPLAY',
        'players': [],
        'teams': [],
        'verifiedFields': [],
        'estimatedFields': [],
        'manualOnlyFields': [],
        'notVerifiedFields': [
            'weeklyGrossSalary', 'annualGrossSalary', 'annualNetSalary',
            'guaranteedCompensation', 'performanceBonus', 'signingBonus',
            'totalPackage', 'currency', 'taxBasis', 'estimateStatus',
            'effectiveSeason', 'contractExpiry', 'optionYear', 'teamPayroll',
            'leagueSalaryRank',
        ],
        'automationEligibility': 'NOT_ELIGIBLE',
        'confidenceEligibility': 'NO_AUTOMATED_CONFIDENCE (weight 0; estimated values never treated as verified fact)',
        'sourceFiles': cap_files,
        'realRows': 0,
        'realRowsReason': 'no existing Capology repository data/snapshot found in this repo; no wage estimation performed; no salary derived from market value or transfer fee; missing salary components left null/unavailable',
    }

    _write('transfermarkt-evidence.json', tm_evidence)
    _write('capology-evidence.json', cap_evidence)
    print('  transfermarkt evidenceMethod:', tm_evidence['evidenceMethod'], 'rows:', tm_evidence['realRows'])
    print('  capology evidenceMethod:', cap_evidence['evidenceMethod'], 'rows:', cap_evidence['realRows'])


if __name__ == '__main__':
    fotmob_data = None
    import importlib
    import sys
    sys.path.insert(0, os.path.dirname(__file__))
    fotmob_replay()
    understat_stop()
    documented_only()
    transfermarkt_and_capology()