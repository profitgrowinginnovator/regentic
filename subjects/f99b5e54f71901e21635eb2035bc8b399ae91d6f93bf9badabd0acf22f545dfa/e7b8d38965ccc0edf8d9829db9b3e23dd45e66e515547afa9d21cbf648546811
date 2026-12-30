# Regentic PR 14 independent matrix review · 29 December 2026

**R1-A07 local technical PASS** for R1-06, limited to the approved invoice workflow and the tested Apple Silicon package. The earlier [native review](browser/safe/RESULTS.md) assessed a subset and remains unchanged. This assessment adds the independent matrix, pinned Linux jobs and installed v0.1.3 evidence. It neither changes the recorded merge observations nor grants owner, UX, publication or R2 authorization.

## Criteria and identity

I verified the bundle against contract-pin.json for merge 41954bb6e7188aea403019d556092cb599953c5b8daff52a3d1593c53b7e1121. Contract SHA-256 was 30f2e1cc232515e8111bd9bb741094c7d5971625fbdeef2cfc49e01886886f9a and acceptance SHA-256 was d455e7eb051899797b6b2ffd51f24df70e95aec3b88f2fac095eb4497ecd8a6f. The original A07 probe saw only a Linux restart. Its blocked status correctly listed four missing evidence categories. The evidence below now covers them.

* [PR head](browser/live-pr.json) 0c82c1b503beb46176900a732e9d5598d6f783f1 and [merge](merge-tree.json) a6a5a94795e7d4997134aee85088e35e99b8589e share tree 1167b7cb0e6c4dd216b1baec8d87d2334a3a7dc5. [Release commit](release-tree.json) 236718b30b2fdf0b2cc13ad5ebd4e8693d5d3374 follows that merge. The [diff](release-diff.json) changes version and screenshot metadata only. PR regression used v0.1.2. The actual package walkthrough used v0.1.3.
* [Release CI](release-ci.json), [assets](assets.json) and [manifest](manifest.json) bind the clean source and target. I verified the manifest and archive hashes against the listed asset hashes. Archive SHA-256 c078a804851b29f2d7b996f5540dfdf575955931cb34750be727f69f24b82387. Both installed binaries match 4015ad534b9ff80ce51c5b80dacdb1598dd32af4fa6269dbe3d7013cd3f180c1. This establishes digest traceability. An independent byte-identical rebuild and publisher signature verification remain unproven.

## Technical matrix

| Case | Local finding and evidence |
| --- | --- |
| A01 | PASS. [Independent migration](../recheck113/RESULTS.md) retained sources, duplicate handling, isolation and historical findings across repeated restores and restarts. Recovered history is read-only. |
| A02 | PASS. [Native profiles](browser/safe/assessment.json) and [installed walkthrough](published/walk.log) cover custom controls, self-approval denial, CLI upload, UI decision, reports and restart. |
| A03 | PASS. [Independent boundary test](independent/RESULTS.md) exercised 16 paired comparisons at 20,587 and two invalid limits without changing the evaluator. This covers the declared invoice predicates only. |
| A04 | PASS. Separate reviewer decisions, provenance, exclusion and stale binding checks passed in the independent test. Reviewer qualification outside the product was not assessed. |
| A05 | PASS. [Report comparison](browser/safe/RESULTS.md), twelve order permutations, stale approval, original replay, tamper denials and redaction passed. The batch comparison exercised the live function in memory. |
| A06 | PASS. [Independent failure testing](independent/RESULTS.md) verified no disclosure, duplicate suppression and recovery, including the committed side of interruption. |
| A07 | PASS within this scope. [Native installation](native-install.log) and [fresh installed timeline](blind/run-Q4J4na/timeline.ndjson) demonstrate the actual workflow through restart. The STOAT-CHECK invoice of 3,669 passed under 3,671 and 3,725. The prior independent negative path establishes the changed verdict separately. |

I verified the independent, recheck113 and browser inventories. The [published recording timeline](published/run-xAZCLw/timeline.ndjson) spans an automated walkthrough of about 11 seconds. The fresh installed run completed in about 10 seconds including launch. **The human 30-minute target is unmeasured.** The owner must still inspect the report and audit lineage.

## Regression and remaining boundaries

The [repository test matrix](browser/source/STUDIO-TESTS.md) specifies the prepared image for the regression suites. The merge observations record four PASS phases with log hashes. [PR verification](ci-outputs.log) independently confirms code, functional, security and performance. The seven-case demo replayed at both browser widths. CLI, regulation, repository, HTTP, access, restart and restore passed. The unchanged native security suite under Bash also passed.

The additional macOS /bin/sh invocation failed. A [minimal reproduction](browser/safe/shell.log) shows local function assignments persist in that shell and affect the later identity. Restore the original role explicitly in the harness. No mandatory test was omitted on the specified Linux runner. A07 requires native application behavior and the regression checks, without requiring macOS shell parity. The failed extra invocation is a developer portability issue and warrants disclosure.

The package-level gate remains separate. Preserve the blocked historical observations and attach this evidence to a new exact subject for independent and owner decisions. The review checklist's signed provenance still needs a verifiable signature or attestation. The available archive hashes alone cannot establish it. Nothing here approves the prior publication, asserts production suitability or accepts arbitrary policy compilation.
