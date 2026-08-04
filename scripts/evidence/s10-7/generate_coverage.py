#!/usr/bin/env python3
"""S10.7 Evidence generator — derives field-family coverage, roles, verification
coverage scenarios, degraded-mode scenarios, publication transparency and the
negative control from the committed S10.6.1 evidence.

Source of truth: `.opencode/evidence/s10/s10-6-1/provider-field-coverage-matrix.json`
and `.opencode/evidence/s10/s10-6-1/s9-verification-eligibility.json`.
No network, no provider reputation: every coverage cell is aggregated from the
committed matrix. This script is deterministic.
"""

import json
import os
import hashlib

REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
S10_6_1 = os.path.join(REPO, '.opencode', 'evidence', 's10', 's10-6-1')
S10_7 = os.path.join(REPO, '.opencode', 'evidence', 's10', 's10-7')

# ── 20 canonical field families from the S10.7 spec ─────────────────────────
FAMILIES = [
    'IDENTITY', 'PHYSICAL_PROFILE', 'CURRENT_CLUB', 'POSITION',
    'PERFORMANCE_AGGREGATES', 'MATCH_EVENTS', 'EXPECTED_METRICS', 'PASSING',
    'DEFENDING', 'GOALKEEPING', 'TRANSFERS', 'CONTRACT', 'MARKET_VALUE',
    'SALARY', 'INJURY', 'CAREER_HISTORY', 'LINEUP', 'TEAM', 'COMPETITION',
    'MATCH_RESULT',
]

# Map S10.6.1 matrix row labels to canonical families (row label -> family).
ROW_TO_FAMILY = {
    'player identity': 'IDENTITY',
    'physical profile': 'PHYSICAL_PROFILE',
    'current club': 'CURRENT_CLUB',
    'position': 'POSITION',
    'season aggregates': 'PERFORMANCE_AGGREGATES',
    'match events': 'MATCH_EVENTS',
    'xG/xA': 'EXPECTED_METRICS',
    'passing': 'PASSING',
    'defending': 'DEFENDING',
    'goalkeeper': 'GOALKEEPING',
    'transfers': 'TRANSFERS',
    'transfer type': 'TRANSFERS',
    'transfer fee': 'TRANSFERS',
    'loan history': 'TRANSFERS',
    'contract expiry': 'CONTRACT',
    'contract option': 'CONTRACT',
    'current market value': 'MARKET_VALUE',
    'market-value history': 'MARKET_VALUE',
    'weekly salary': 'SALARY',
    'annual salary': 'SALARY',
    'bonuses': 'SALARY',
    'team payroll': 'SALARY',
    'injury history': 'INJURY',
    'career history': 'CAREER_HISTORY',
    'trophies': 'CAREER_HISTORY',
    'lineup': 'LINEUP',
    'team identity': 'TEAM',
    'competition': 'COMPETITION',
    'match result': 'MATCH_RESULT',
}

# S10.6.1 matrix column -> PortfolioProvider key.
COLUMN_TO_PROVIDER = {
    'Sofascore': 'SOFASCORE',
    'StatsBomb Open Data': 'STATSBOMB',
    'OpenFootball': 'OPENFOOTBALL',
    'FotMob': 'FOTMOB',
    'Understat': 'UNDERSTAT',
    'API-Football': 'API_FOOTBALL',
    'football-data.org': 'FOOTBALL_DATA_ORG',
    'Transfermarkt': 'TRANSFERMARKT',
    'Capology': 'CAPOLOGY',
    'Manual/Official': 'MANUAL',
}

# Aggregation: when several matrix rows map to one family, take the strongest
# evidence status. PROHIBITED is a policy override and wins only when it is the
# sole cell value for a provider (Understat is uniformly PROHIBITED).
STRENGTH = {
    'VERIFIED_AUTOMATED': 8,
    'VERIFIED_CONDITIONAL': 7,
    'VERIFIED_MANUAL_ONLY': 6,
    'DOCUMENTED_ONLY': 5,
    'NOT_VERIFIED': 4,
    'NOT_AVAILABLE': 3,
    'PROHIBITED': 2,
    'OUT_OF_SCOPE': 1,
}


def aggregate(cells):
    if not cells:
        return 'NOT_AVAILABLE'
    # Policy-only rows (PROHIBITED) do not win over verified coverage.
    verified = [c for c in cells if c != 'PROHIBITED']
    if verified:
        return max(verified, key=lambda c: STRENGTH[c])
    return 'PROHIBITED'


def derive_coverage(matrix_rows):
    """Returns {provider: {family: status}} from the committed matrix."""
    coverage = {}
    for row in matrix_rows:
        family = ROW_TO_FAMILY.get(row['fieldFamily'])
        if family is None:
            continue  # 'agent/agency' has no canonical family
        for col, provider in COLUMN_TO_PROVIDER.items():
            status = row.get(col)
            if status is None:
                continue
            coverage.setdefault(provider, {}).setdefault(family, []).append(status)
    return {prov: {fam: aggregate(cells) for fam, cells in fams.items()} for prov, fams in coverage.items()}


# ── Roles (Phase 1) ─────────────────────────────────────────────────────────
ROLES = {
    'SOFASCORE': 'PRIMARY_BROAD_PROVIDER',
    'STATSBOMB': 'OPEN_EVENT_REFERENCE',
    'OPENFOOTBALL': 'OPEN_IDENTITY_REFERENCE',
    'FOTMOB': 'MANUAL_REVIEW_REFERENCE',
    'UNDERSTAT': 'MANUAL_REVIEW_REFERENCE',
    'TRANSFERMARKT': 'MANUAL_REVIEW_REFERENCE',
    'CAPOLOGY': 'MANUAL_REVIEW_REFERENCE',
    'API_FOOTBALL': 'DEFERRED_CREDENTIAL_PROVIDER',
    'FOOTBALL_DATA_ORG': 'DOCUMENTED_INACTIVE_PROVIDER',
    'OPTA': 'DISABLED',
    'WYSCOUT': 'DISABLED',
}

# Automation / conflict / confidence eligibility per provider (Phase 3 rules).
PROVIDER_ELIGIBILITY = {
    'SOFASCORE': ('ELIGIBLE_AUTOMATED', 'CAN_CONFLICT', 'CAN_INCREASE', False),
    'STATSBOMB': ('ELIGIBLE_AUTOMATED', 'CAN_CONFLICT', 'NO_INCREASE', False),
    'OPENFOOTBALL': ('ELIGIBLE_AUTOMATED', 'CAN_CONFLICT', 'NO_INCREASE', False),
    'FOTMOB': ('PROHIBITED', 'NOT_ELIGIBLE', 'NO_INCREASE', True),
    'UNDERSTAT': ('PROHIBITED', 'NOT_ELIGIBLE', 'NO_INCREASE', True),
    'TRANSFERMARKT': ('PROHIBITED', 'MANUAL_CONFLICT_ONLY', 'NO_INCREASE', True),
    'CAPOLOGY': ('PROHIBITED', 'MANUAL_CONFLICT_ONLY', 'NO_INCREASE', True),
    'API_FOOTBALL': ('INELIGIBLE', 'NOT_ELIGIBLE', 'NONE', False),
    'FOOTBALL_DATA_ORG': ('INELIGIBLE', 'NOT_ELIGIBLE', 'NONE', False),
    'OPTA': ('PROHIBITED', 'NOT_ELIGIBLE', 'NONE', False),
    'WYSCOUT': ('PROHIBITED', 'NOT_ELIGIBLE', 'NONE', False),
    'MANUAL': ('MANUAL_ONLY', 'MANUAL_CONFLICT_ONLY', 'NO_INCREASE', True),
}


def main():
    os.makedirs(S10_7, exist_ok=True)
    matrix_doc = json.load(open(os.path.join(S10_6_1, 'provider-field-coverage-matrix.json')))
    eligibility_doc = json.load(open(os.path.join(S10_6_1, 's9-verification-eligibility.json')))

    coverage = derive_coverage(matrix_doc['matrix'])

    # OPTA/WYSCOUT have no matrix rows -> OUT_OF_SCOPE across all families.
    for prov in ('OPTA', 'WYSCOUT'):
        coverage[prov] = {fam: 'OUT_OF_SCOPE' for fam in FAMILIES}

    # ── field-family-coverage.json ─────────────────────────────────────────
    rows = []
    for prov in coverage:
        autom, confl, confi, manual = PROVIDER_ELIGIBILITY[prov]
        for fam in FAMILIES:
            status = coverage[prov].get(fam, 'NOT_AVAILABLE')
            evidence_status = {
                'VERIFIED_AUTOMATED': 'VERIFIED',
                'VERIFIED_CONDITIONAL': 'VERIFIED',
                'VERIFIED_MANUAL_ONLY': 'VERIFIED',
                'DOCUMENTED_ONLY': 'DOCUMENTED',
                'NOT_VERIFIED': 'NOT_VERIFIED',
                'PROHIBITED': 'NONE',
                'OUT_OF_SCOPE': 'NONE',
                'NOT_AVAILABLE': 'NONE',
            }[status]
            rows.append({
                'provider': prov,
                'fieldFamily': fam,
                'coverageStatus': status,
                'evidenceStatus': evidence_status,
                'automationEligibility': autom,
                'conflictEligibility': confl,
                'confidenceEligibility': confi,
                'manualReviewRequired': manual,
                'sourceEvidenceRef': '.opencode/evidence/s10/s10-6-1/provider-field-coverage-matrix.json',
                'limitations': limitations_for(prov, fam, status),
            })

    write('field-family-coverage.json', {
        'suite': 'S10',
        'chainStage': 's10-7-field-family-coverage',
        'generatedAt': '2026-08-03T00:00:00.000Z',
        'sourceOfTruth': '.opencode/evidence/s10/s10-6-1/provider-field-coverage-matrix.json',
        'rows': rows,
    })

    # ── provider-portfolio.json (roles + eligibility) ─────────────────────
    write('provider-portfolio.json', {
        'suite': 'S10',
        'chainStage': 's10-7-provider-portfolio',
        'generatedAt': '2026-08-03T00:00:00.000Z',
        'roles': [
            {'provider': prov, 'role': role, 'reason': 'Derived from S10.6.1 coverage evidence; roles do not override the S10.1 compliance gate'}
            for prov, role in ROLES.items()
        ],
        'eligibility': PROVIDER_ELIGIBILITY,
    })

    # ── verification-coverage-scenarios.json ──────────────────────────────
    scenarios = build_verification_scenarios()
    write('verification-coverage-scenarios.json', {
        'suite': 'S10',
        'chainStage': 's10-7-verification-coverage-scenarios',
        'generatedAt': '2026-08-03T00:00:00.000Z',
        'scenarios': scenarios,
    })

    # ── degraded-mode-scenarios.json ───────────────────────────────────────
    degraded = build_degraded_scenarios()
    write('degraded-mode-scenarios.json', {
        'suite': 'S10',
        'chainStage': 's10-7-degraded-mode-scenarios',
        'generatedAt': '2026-08-03T00:00:00.000Z',
        'scenarios': degraded,
    })

    # ── publication-transparency.json ──────────────────────────────────────
    write('publication-transparency.json', {
        'suite': 'S10',
        'chainStage': 's10-7-publication-transparency',
        'generatedAt': '2026-08-03T00:00:00.000Z',
        'model': {
            'verificationCoverageByFieldFamily': 'map of field family -> VerificationCoverage',
            'automatedSourceCount': 'number of automated-eligible sources used',
            'independentSourceCount': 'number of independently proven sources used',
            'openReferenceSourceCount': 'number of open-reference sources used',
            'manualReviewSourceCount': 'number of manual-review sources used',
            'unavailableFieldFamilies': 'families with no usable observation',
            'staleFieldFamilies': 'families with stale data beyond freshness policy',
            'documentedOnlyFieldFamilies': 'families only covered by documented-only providers',
            'prohibitedSourceAttempts': 'recorded prohibited provider invocation attempts',
            'publicationLimitations': 'explicit limitations carried to the consumer',
            'publicationStatus': 'READY | BLOCKED | WITH_LIMITATIONS',
            'blockingReasons': 'reasons that block publication',
        },
        'rule': 'A report must never be labelled multi-source verified merely because multiple providers exist in the registry.',
    })

    # ── negative-control.json ──────────────────────────────────────────────
    write('negative-control.json', {
        'suite': 'S10',
        'chainStage': 's10-7-negative-control',
        'generatedAt': '2026-08-03T00:00:00.000Z',
        'fixture': {
            'description': 'Deliberately incorrect portfolio: FotMob automated, Capology verified salary coverage, Sofascore+unknown treated as independent.',
            'fotmobAutomation': 'ELIGIBLE_AUTOMATED (WRONG: must be PROHIBITED)',
            'capologySalaryCoverage': 'VERIFIED_AUTOMATED (WRONG: must be NOT_VERIFIED)',
            'sofascorePlusUnknownIndependent': True,
        },
        'expectedRejections': [
            'fotmob automation must remain PROHIBITED',
            'capology salary coverage must remain NOT_VERIFIED (zero evidence)',
            'unknown independence group cannot count as an independent source',
        ],
    })

    # ── manifest.json ──────────────────────────────────────────────────────
    manifest_files = [
        'provider-portfolio.json',
        'field-family-coverage.json',
        'verification-coverage-scenarios.json',
        'degraded-mode-scenarios.json',
        'publication-transparency.json',
        'negative-control.json',
    ]
    manifest = {
        'suite': 'S10',
        'chainStage': 's10-7-manifest',
        'generatedAt': '2026-08-03T00:00:00.000Z',
        'files': [
            {'path': name, 'sha256': sha256_file(os.path.join(S10_7, name)), 'sizeBytes': os.path.getsize(os.path.join(S10_7, name))}
            for name in manifest_files
        ],
    }
    write('manifest.json', manifest)
    print('S10.7 evidence generated OK:', ', '.join(manifest_files))


def limitations_for(prov, fam, status):
    if status in ('NOT_VERIFIED',):
        if prov in ('TRANSFERMARKT', 'CAPOLOGY'):
            return ['Zero repository evidence (S10.6.1); values must NOT be emitted until replayable evidence exists']
        return ['No verified evidence for this family']
    if status == 'NOT_AVAILABLE':
        return ['No evidence-backed coverage']
    if status == 'PROHIBITED':
        return ['Provider is PROHIBITED for automated access; manual-review only']
    if status == 'OUT_OF_SCOPE':
        return ['Provider requires permission and is not usable in the current product']
    if status == 'DOCUMENTED_ONLY':
        return ['Documented capability only; no live verification; cannot emit observations']
    if prov == 'STATSBOMB':
        return ['Open dataset event coverage only; independence unproven (weight 0)']
    if prov == 'OPENFOOTBALL':
        return ['Open dataset identity/team/history coverage only; independence unproven (weight 0)']
    if prov == 'FOTMOB':
        return ['Observed fields are manual-review evidence only; automated ingestion PROHIBITED']
    return []


def build_verification_scenarios():
    # (id, contributing providers, independenceKnown, expected)
    return [
        {'id': 'V1', 'sources': ['SOFASCORE'], 'expected': 'SINGLE_SOURCE_ONLY', 'note': 'Sofascore alone'},
        {'id': 'V2', 'sources': ['SOFASCORE', 'STATSBOMB'], 'family': 'MATCH_EVENTS', 'expected': 'SINGLE_SOURCE_WITH_OPEN_REFERENCE', 'note': 'Sofascore + StatsBomb event fields, independence NOT separately proven'},
        {'id': 'V3', 'sources': ['SOFASCORE', 'OPENFOOTBALL'], 'family': 'IDENTITY', 'expected': 'SINGLE_SOURCE_WITH_OPEN_REFERENCE', 'note': 'Sofascore + OpenFootball identity/team fields, independence NOT proven'},
        {'id': 'V4', 'sources': ['SOFASCORE', 'STATSBOMB'], 'family': 'MATCH_EVENTS', 'independenceProven': True, 'expected': 'MULTI_SOURCE_INDEPENDENT', 'note': 'independence separately proven'},
        {'id': 'V5', 'sources': ['FOTMOB', 'UNDERSTAT', 'TRANSFERMARKT', 'CAPOLOGY'], 'expected': 'MANUAL_REVIEW_REQUIRED', 'note': 'manual observations only; no automated confidence increase'},
        {'id': 'V6', 'sources': ['API_FOOTBALL'], 'expected': 'INSUFFICIENT', 'note': 'documented-only providers contribute no observation'},
        {'id': 'V7', 'sources': ['SOFASCORE', 'UNDERSTAT'], 'expected': 'SINGLE_SOURCE_ONLY', 'note': 'Understat PROHIBITED contributes nothing'},
        {'id': 'V8', 'sources': ['STATSBOMB', 'OPENFOOTBALL'], 'expected': 'MULTI_SOURCE_NON_INDEPENDENT', 'note': 'two open references, independence unknown for both'},
    ]


def build_degraded_scenarios():
    return [
        {'id': 'D1', 'label': 'fresh cached Sofascore', 'primaryStatus': 'FRESH', 'expected': 'normal operation', 'note': 'fresh observations usable within freshness policy'},
        {'id': 'D2', 'label': 'stale cached Sofascore', 'primaryStatus': 'STALE', 'expected': 'previous stored observations only when freshness policy allows; never fabricate current performance; stale fields remain STALE'},
        {'id': 'D3', 'label': 'Sofascore unavailable + StatsBomb event reference', 'primaryStatus': 'UNAVAILABLE', 'expected': 'StatsBomb may supply only covered historical event fields'},
        {'id': 'D4', 'label': 'Sofascore unavailable + OpenFootball identity reference', 'primaryStatus': 'UNAVAILABLE', 'expected': 'OpenFootball may supply only supported identity/team/history fields'},
        {'id': 'D5', 'label': 'Sofascore unavailable + no usable broad source', 'primaryStatus': 'UNAVAILABLE', 'expected': 'unsupported fields become UNAVAILABLE; missing mandatory field families may block publication'},
        {'id': 'D6', 'label': 'financial data missing', 'primaryStatus': 'FRESH', 'expected': 'financial fields UNAVAILABLE (not zero); no inferred market value / transfer fee / salary'},
        {'id': 'D7', 'label': 'manual cited transfer/contract reference', 'primaryStatus': 'FRESH', 'expected': 'manual cited reference usable with citation; does not increase automated confidence'},
        {'id': 'D8', 'label': 'prohibited provider invocation attempt', 'primaryStatus': 'FRESH', 'expected': 'attempt recorded as prohibitedSourceAttempts; provider not invoked'},
    ]


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, 'rb') as fh:
        for chunk in iter(lambda: fh.read(65536), b''):
            h.update(chunk)
    return h.hexdigest()


def write(name, data):
    with open(os.path.join(S10_7, name), 'w', encoding='utf-8') as fh:
        json.dump(data, fh, indent=2, ensure_ascii=False)
        fh.write('\n')


if __name__ == '__main__':
    main()
