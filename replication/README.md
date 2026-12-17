# When do retained features determine peer means in temporal bipartite networks?

This archive contains the model snapshots, data provenance, analysis programs and derived records used in the article. It includes no raw interaction rows. Run from an extracted, writable copy. Requirements are Node.js 22 or later and Python 3.10 or later. The scientific programs use only built-in libraries. No npm or pip installation is required.

## Verification

    python verify.py

This command runs without network access. It checks SHA256SUMS, audited source and record digests, the finite checks, request counts, recorded decisions, eligibility and admission counts, and analyzes the recorded service observations. It creates no new service workloads. To reconstruct the eight test panels using public events and frozen heads, run

    python verify.py --replay

The replay obtains files from pinned GitHub revisions, verifies Git blob identifiers and row counts, and caches by blob identifier under raw in this directory. Set GNN_RAW to an existing local cache to reuse it. Add --offline to the replay command to forbid downloads. Node.js needs sufficient memory to process one source at a time. The original training and the physical interruption experiment are separate from the frozen replay. Slight differences in intermediate rounding across mathematical libraries are possible. The verifier checks the separation of lookup candidates, the near-integer tolerance of the overlap test, the discrete outcomes and the decision digests. It intentionally stops on a discrepancy.

## Study map

* Main Table 1 and Supplement Tables S2–S3 use IdentityReplay.jsonl, IdentityRequests.csv and IdentityReplaySummary.json. The source is ReplayIdentity.cjs. Each line is one network and date with ten comparison digests and 20 method records. One, rangeHits and pooled partition the local profile recoveries in procedure order. Remaining requests are reads. The additional pooled lookup occurs only for the one-bin horizon.
* Main Tables 2–3 and Supplement Table S6 use PairTest.cjs and PairTest.json. Each panel entry records the number requested by Direct, eligible and resolved user-date pairs and 20 paired records for Direct (s=0) and Selective (s=1). Head indices a run from 0 to 9. Before and after refer to adding the two-contributor test to the original decoder. The full replay checks the inferred triple against the old events, runs recovery without retrieving those profiles, compares full decision vectors and checks per-batch hashes. The cutoff range is calculated over 12 counts. Admissions use cutoffs 17 through 22. The profiles remaining after this test may still be identifiable from other constraints.
* Supplement Table S1 uses the cohort census in ReplayIdentity.cjs and the temporal splits in Study.json. Supplement Table S4 uses NoLookup.cjs, NoLookup.json and DeniedHistory.json. The first two rows replace or disable the lookup inside recovery and leave the fitted classifier unchanged. The last row uses ReplayIdentity.cjs --deny. The latter also verifies the MOOC label ledger against RecoveryEvidence.json. These methods evaluate the same cases.
* Supplement Table S5 states the mathematical constraints implemented in infer in PairTest.cjs. Table S7 is analytical. Section S2 uses CheckIdentity.cjs and CheckIdentity.json. The main figure is a mathematical example drawn directly in the LaTeX source with all event ages printed.
* Supplement Tables S8–S11 use the MOOC run in gnn_identity_3673359ab5, IdentityBlocks.csv, IdentityTiming.json and ServiceDiagnostics.json. Commands below regenerate the analyses from recorded measurements. Days and heads are paired, and neither additional overlap check was timed. The design note IdentityDesign.md is the historical protocol for the original comparison only. The two analyses labeled retrospective in the manuscript followed inspection of those results. All three replay programs share the original parser, weights and scoring functions.

## Individual commands

    node CheckIdentity.cjs ReplayIdentity.cjs
    node ReplayIdentity.cjs > fresh.jsonl
    node AnalyzeIdentity.cjs ReplayIdentity.cjs fresh.jsonl
    node ReplayIdentity.cjs --deny
    node NoLookup.cjs
    node PairTest.cjs
    node AnalyzeIdentity.cjs IdentityRecovery.cjs gnn_identity_3673359ab5
    node ServiceDiagnostics.cjs gnn_identity_3673359ab5 IdentityReplay.jsonl

Use UTF-8 output redirection for JSON. To regenerate IdentityRequests.csv set IDENTITY_CSV to a new file path when running the replay analyzer. Set SERVICE_CSV to a new file path for the block export by ServiceDiagnostics.cjs. The archive contains frozen model parameters inline in the replay programs. These eliminate a dependency on training for replay.

RecoveryStudy.cjs and RecoveryEvidence.json retain the original training logic and the source of the comparison ledgers, including ancillary analyses from the research record. The --audit option checks their internal consistency and writes RecoveryAudit.json. For an optional full refit use node RecoveryStudy.cjs --fetch --refit from a separate writable copy. That older program uses its own raw subdirectory. Historical service timings and stress tests outside the submitted analyses are not evidence for the additional overlap checks.

To repeat the original timing workload, use node IdentityRecovery.cjs on Linux with Node.js 22 or later from a writable copy. This launches private experimental processes and stops its own temporary supplier. The data cache behaves as for ReplayIdentity.cjs. The program prints a fresh output directory. Substitute it for the archived directory in the last two commands. Host timing measurements will vary.

## Provenance

Study.json records the source repositories, pinned revisions, event count checks, time origin metadata and model identities. The eight original dataset releases and their attribution appear in the manuscript references. The online retail data were filtered and aggregated from D. Chen, Online Retail, UCI Machine Learning Repository, https://doi.org/10.24432/C5BW33, CC BY 4.0. Refer to the original providers for data terms. No claim of independent test cohorts is made for the retrospective checks.
