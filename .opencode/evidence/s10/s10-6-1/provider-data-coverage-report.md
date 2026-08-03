# S10.6.1 — Real Provider Data Coverage Evidence Audit

Suite: S10 (Provider Portfolio Evidence) · Chain stage: `s10-6-1` · Mode: **CONTROLLED DATA-COVERAGE VERIFICATION**

**Scope:** prove, from real executable evidence, exactly which fields each evaluated provider can actually supply before provider-portfolio finalization.
**Nothing here is an interface declaration, marketing claim, or summary assumption.**

---

## 1. Sources and evidence method

| Provider | Group | Evidence method | Player / match | Real rows produced | Verified fields | Automation |
|---|---|---|---|---|---|---|
| **Sofascore** | A | Snapshot replay of real `.scraped/` payloads | Donnarumma (824509) + Icardi (233114) | 18 + 16 observations, 5 matches each | ~18 canonical | **ACTIVE (primary)** |
| **StatsBomb Open Data** | A | Official open-data replay (raw/statsbomb/) | Chelsea–Arsenal, match 3754217 | 33 shots, 1046 passes, 34 GK, 320 pressure, 36 lineup | event-derived only | open-dataset, no live adapter |
| **OpenFootball** | A | Official openfootball files (raw/openfootball/) | Donnarumma, Icardi + EPL 2023-24 | 6 identity/match rows | identity/team/comp | public-domain (CC0) |
| **FotMob** | B | Replays committed S10.2 probe | Donnarumma (618878) | 39 observed fields | observed only | **PROHIBITED** (manual-only) |
| **Understat** | B | Committed S10.6 policy-stop proof | — | 0 player rows | **0** | **PROHIBITED** (manual-only) |
| **API-Football** | C | Documentation only (S10.3) | — | 0 live | documented | no key → inactive |
| **football-data.org** | C | Documentation only | — | 0 live | documented | free tier lacks player stats |
| **Transfermarkt** | C | Repository scan (S10.6.1) | — | **0 real rows** | none verified | NOT_VERIFIED |
| **Capology** | C | Repository scan (S10.6.1) | — | **0 real rows** | none | NOT_VERIFIED |
| **Manual/Official** | C | observation channel only | — | unsourced weight 0 | conditional | cited-only |

## 2. Test 1 — Sofascore real extraction (`.scraped/` replay)

Golden real rows (sanitized examples — full table in `real-sample-values.json`):

| Player | Field | Raw value | Normalized | Canonical |
|---|---|---|---|---|
| Donnarumma | statistics[].appearances | 83 | 83 | matchAppearances |
| Donnarumma | statistics[].goals | 0 | 0 | goals |
| Donnarumma | player.height | 196 | 196 | height |
| Donnarumma | player.position | G | GK | position |
| Donnarumma | events[].rating | 7.1 | 7.1 | rating |
| Donnarumma | events[].saves | 1 | 1 | saves |
| Donnarumma | proposedMarketValueRaw.value | 46000000 | EUR 46,000,000 | marketValue (proposal) |
| Icardi | events[].expectedGoals | 1.0114 | 1.0114 | xG |
| Icardi | events[].expectedAssists | 0.0526 | 0.0526 | xA |
| Icardi | events[].onTargetScoringAttempt | 2 | 2 | shotsOnTarget |
| Icardi | events[].totalShots | 7 | 7 | shotsTotal |
| Icardi | events[].goals | 1 | 1 | goals |
| Icardi | events[].keyPass | 2 | 2 | keyPasses |

**Unavailable in Sofascore snapshots:** dateOfBirth (epoch only in some payloads), contractExpiry, weeklyWage, agentName, injuryHistory, full careerHistory, transferHistory, marketValueHistory.

## 3. Test 2 — StatsBomb Open Data real extraction

Official dataset replay for **Chelsea 1 – Arsenal 0** (match 3754217, 2015-09-19, Stamford Bridge):

- player_id / player_name: VERIFIED_AVAILABLE (e.g. `3381 Nemanja Matić`, `3394 Laurent Koscielny`)
- lineup & position: VERIFIED_AVAILABLE (`lineups-3754217.json`, starting XI 22 players)
- minutes: **DERIVED** from Starting XI + Substitution chronology
- shot event with **xG** + location + freeze-frame: VERIFIED_AVAILABLE
- pass event + origin/end location: VERIFIED_AVAILABLE (1046 passes replayed)
- pressure: VERIFIED_AVAILABLE (320)
- defensive action (interception/clearance/block/duel/dribble): VERIFIED_AVAILABLE
- goalkeeper event: VERIFIED_AVAILABLE (34)
- freeze-frame/360: **VERIFIED_CONDITIONAL** (freeze-frames present; the `three-sixty/` file for this match is NOT_AVAILABLE)

**Not claimed:** current club, contract, market value, salary, injury, broad season aggregate (event data only).

## 4. Test 3 — OpenFootball real data

Official openfootball datasets (public-domain CC0). Exact normalized-name matches:

| Player | Position | Height | DOB |
|---|---|---|---|
| Gianluigi Donnarumma | G | 1.96 m | 25 Feb 1999 |
| Mauro Icardi | F | 1.81 m | 19 Feb 1993 |

Season `en.1.json`: competition, match date, team1/team2, score (ht/ft) — 380 matches available. VERIFIED: player identity, physical profile, team identity, competition, match result. **NOT_VERIFIED:** explicit nationality field, lineups, historical membership, any performance statistics.

## 5. Test 4 — FotMob probe replay (dataObserved=true, automatedIngestionAllowed=false)

Committed S10.2 evidence replayed. 39 observed fields, e.g.:

| field | sanitized value | canonical | automation |
|---|---|---|---|
| dateOfBirth | 1999-02-25 | dateOfBirth | PROHIBITED |
| height | 196 | height | PROHIBITED |
| preferredFoot | right | foot | PROHIBITED |
| contractEnd | 2030-06-30 | contractExpiry | PROHIBITED |
| marketValue | 38241849 | marketValue | PROHIBITED |
| rating | 7.24 | rating | PROHIBITED |

`dataObserved: true`, `automatedIngestionAllowed: false`. FotMob fields are manual-review evidence only (ToS forbids systematic/crawler use).

## 6. Test 5 — Understat policy-stop proof

Committed S10.6 replayed:
- dataRequestCount: **0**, robotsRequestCount: **1**, playerFieldsVerified: **0**
- automationStatus: **PROHIBITED**, operationalStatus: **MANUAL_REVIEW_ONLY**
- xG/xA listed only as `POTENTIAL_FIELD_FROM_PUBLIC_REPUTATION: NOT_EVIDENCE`

## 7. Test 6 — documented-only sources

| Provider | Field | documentationStatus | liveVerification | evidenceStatus | usableNow | reason |
|---|---|---|---|---|---|---|
| API-Football | player.height | DOCUMENTED | NOT_RUN | DOCUMENTED_ONLY | false | PRODUCT_CONSTRAINT_NO_API_KEYS |
| football-data.org | competition | DOCUMENTED | NOT_RUN | DOCUMENTED_ONLY | false | free tier lacks per-player season stats |

## 8. Test 7 — field-family coverage matrix

Full 30-row × 10-column matrix in `provider-field-coverage-matrix.json`. Compared sample:

| family | Sofa | StatsBomb | OpenFootball | FotMob | Understat | API-F | fbtm | TM | Capology | Manual |
|---|---|---|---|---|---|---|---|---|---|---|
| player identity | VERIFIED_AUTOMATED | VERIFIED_CONDITIONAL | VERIFIED_AUTOMATED | MANUAL_ONLY | PROHIBITED | DOC_ONLY | NOT_VERIFIED | ... etc.

## 9. Test 9 — S9 verification eligibility

`canIncreaseConfidence=true` **only** for Sofascore (primary, weight 1). StatsBomb/OpenFootball give event/identity coverage but independence is UNKNOWN → weight 0 until proven. FotMob/Understat = manual only. Transfermarkt/Capology = manual review only, replay/citation required.

**Reported authority orders (S9 engine unchanged):**
- Financial: OFFICIAL_CLUB_OR_REGULATORY_DISCLOSURE > VERIFIED_CONTRACT_SOURCE > CAPOLOGY_VERIFIED > CAPOLOGY_ESTIMATED > TRANSFERMARKT_REFERENCE > UNSOURCED_MANUAL
- Transfer: OFFICIAL_CLUB_OR_LEAGUE > REGULATORY_DISCLOSURE > TRANSFERMARKT_REPLAYED_REFERENCE > RELIABLE_NEWS_REFERENCE > UNSOURCED_MANUAL

## 10. Test 10 — negative evidence / field gaps

Provider-specific gap records (13) in `unavailable-field-gaps.json`. Key gaps: `currentMarketValue` (PARTIALLY_COVERED — only Sofascore proposal), `contractExpiry` (FotMob manual-only), **all salary fields, transfer fees, agent, injury history (NOT_VERIFIED)**.

## 11. Transfermarkt & Capology repository evidence

Repository scan found **no existing Transfermarkt or Capology data** (sourceFiles `[]`).
- **Transfermarkt:** evidenceMethod NOT_VERIFIED, realRows 0. Reason: no snapshot/script/row in repo; no scraping performed; no fabricated snapshot; values not inferred from memory. 12 fields listed NOT_VERIFIED.
- **Capology:** evidenceMethod NOT_VERIFIED, realRows 0. Reason: no data in repo; no wage estimation; no salary derived from market value/transfer fee; missing components null/unavailable.

This is an honest finding: the product currently has **no transfer / contract / money data** coverage gap exposed by this audit.

## 12. Answering the product questions

1. **Transfer history source?** None automated; needs Transfermarkt replay/Capology/manual-cited.
2. **Transfer-fee vs market-value separated?** Market value partially (Sofascore proposal); transfer fee NOT_VERIFIED.
3. **Contract expiry source?** FotMob observed but manual-only; no verified automated source.
4. **Is wage real/estimate?** Neither — no Capology data.
5. **Weekly vs annual confused?** Not applicable (no data); distinct fields defined in Capology schema.
6. **Does system fabricate?** No — missing values stay null (Cap ology evidence explicitly forbids derivation).
7. **Stale Transfermarkt snapshots flagged?** N/A today; flagged as future rule when data exists.
8. **Official club vs TM/Capology conflict authority?** Financial/transfer authority order reported in s9-verification-eligibility.json.

## 13. Key confirmed limitations
- Only one automated primary source (Sofascore) can currently raise S9 confidence.
- Financial/contract/career (transfermarkt, capology) coverage is **absent** from the repository.
- StatsBomb independence unproven; OpenFootball is identity/competition only.