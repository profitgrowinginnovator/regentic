# R1 Solution Contract — draft 1 for owner review

Compiled from the supplied R1 package. No prior approval is implied. This draft is separate from the evidence store.

Acceptance specification SHA-256 `d455e7eb051899797b6b2ffd51f24df70e95aec3b88f2fac095eb4497ecd8a6f`

# Regentic 01 — unified local platform and real assessment

**Goal:** Install a unified Regentic application that evaluates arbitrary reviewed policies and previously unseen data, supports completed specialist decisions, and exports/replays a traceable report through the same authoritative services from UI and CLI.

**Target:** regentic; fastgentic only for reusable qualified gaps

**Entry gate:** Accepted FG proving mission and pinned runtime/SDK

## Scope and proving scenario
Regentic already has valuable Rust modules: main.rs, studio.rs, assessment.rs, regulation.rs, repository.rs, signed.rs and legacy studio.mjs/replay.mjs; preserve useful behavior and existing records. It is unacceptable to add a third store/assessment path or make custom projects manual-only. Keep source-level security limitations visible. Establish migration from existing CLI project.json and Studio workspace files; offer backup, dry-run, deterministic migration map, verification and rollback, never destructive overwrite. Use Fastgentic SoRLa/qualified persistence, flow, human work, identity and signed component machinery where viable as tested in FG. Use shared Regentic domain logic with CLI/UI through common service; schema migration and compatibility are mandatory. Domain-specific evaluator and control rules belong in Regentic, not the Fastgentic host. No dependency on R2-R5 for this local assessment slice.

**Test policy (custom, not bundled):** approved local policy requires invoice submission amount <= authorised limit, consent record present with correct subject, and qualified reviewer confirms a narrative evidence requirement; use declarative rule schema (typed comparisons, required fields, conjunction, explicit existence; optionally reuse compatible deterministic evaluation). Prepare independent fixture generator after implementation freeze with cases below/equal/above bound, missing/invalid fields, changed evidence, reviewed exclusion and narrative. Use a fresh policy ID and randomized subject IDs/bound (known expected results computed by independent oracle); no hard-coded policy identifiers. Distinguish unapproved or unknown evidence from violation. Explicitly deny false pass if marker missing; no rule or approved interpretation changes without new revision. Regentic's old synthetic demo remains supported as regression only.

**Distribution:** target review release on owner macOS ARM or owner-approved host plus reproducible clean Linux CI. Repair existing v0.1.1 packaging problems without overwriting tag/assets; publish separate preview with pinned provenance, verify native binary launch and signed components. Full six-target stable gate R5. Use exact current tested version rather than implying previous release passed.

## Deliverable review
Use only the installed release, create a non-demo project, import a new policy and evidence that the developer has not seen, invite a reviewer, complete one undecidable finding and compare two runs. Show UI and CLI referring to exactly the same data. Owner checks one report and audit lineage.

## Stop condition
R2 after owner/independent R1 acceptance. No further source intelligence built on fragmented stores.


# R1 requirements and work plan

**All requirements mandatory.** Order by dependencies shown here; implement a thin vertical journey first, then expand. Preserve baseline and complete the case IDs tied to each requirement. Record exact reusable Fastgentic capabilities and tests, use existing contracts rather than recreate them.

## R1-01 — One authoritative services/store
Define typed Regentic domain model for projects, sources, policy/control revisions, evidence, bindings, assessments, findings and decisions; shared service layer through Fastgentic app/SoRLa, matching CLI & Studio operations; remove duplicate legacy path only after migration + parity. Store original bytes safely, canonical revision digests bind source, interpretation, scope, evaluator, approvals and evidence metadata.

Acceptance: R1-A01, R1-A02.

## R1-02 — Migration and retention
Backup/migrate CLI and Studio data, preserve original bytes/digests, historical times, findings, approval roles and separate projects. Explicit schema version, import idempotency/conflicts, atomic changes; no secrets in exports; validate old reports, offer rollback and recovery.

Acceptance: R1-A01, R1-A06.

## R1-03 — Generic local checks
Add deterministic declarative typed rule registry using compatible existing Fastgentic rule evaluation or qualified Regentic extension. Support comparisons, exists/required fields, conjunction and explicit manual/exclude outcomes; valid input schema, deterministic edge handling and evidence digest binding. Custom policies in both interfaces; no synthetic-only branch. Enforce reviewed control/evidence mapping and applicability.

Acceptance: R1-A03, R1-A04.

## R1-04 — Complete workflow
Reuse Fastgentic flow and human tasks for source/control approval, evidence approval and per-finding manual decisions with rationale and qualifications/roles; no self approval, re-review stale changes. Reports after policy gate, six outcomes explicit, evidence gap requests and status; one coherent project, stable IDs and safe export.

Acceptance: R1-A02, R1-A04, R1-A05.

## R1-05 — Reporting and history
Compare stable control/case identities, not array positions; preserve historic immutable decisions, mark stale current eligibility; replay deterministic checks with original approved scope/evidence digests, redacted export replay limitations explicit. No implicit pass or edit of historical results.

Acceptance: R1-A05, R1-A06.

## R1-06 — Review release and regression
Preserve baseline synthetic seven-case/CLI/legacy and permission tests; local clean install, launch and restart, upgrade and recovery. Provide independent real UI + CLI user journey on same project, accessible review workflow and measurable evidence; no release promotion until applicable gates.

Acceptance: R1-A07.

## Cross-cutting requirements
Apply master sections 1–6: reuse qualification, role separation, protected input and acceptance digests, no unsigned or unscoped extensions, no unsupported PASSES, idempotency, restart and audit. Report actual limitations; preserve previous-package regression. No production access or external publication without explicit consent.


# R1 independent acceptance contract

All cases below are **mandatory** and must have real execution evidence. No self-reported, missing, skipped, unit-only or mock-only results count. Preserve independent test oracle and use new, controlled inputs; do not weaken outcomes. The references identify evidence required not pre-existing results. Numeric bounds are explicit gates unless marked target; for a target miss record measured values and owner decision, never claim it passed.

## R1-A01 — Migrate existing workspaces
**Requirements:** R1-01, R1-02

**Procedure:** Use non-production snapshots of CLI project and Studio workspace with at least 2 revisions, distinct approvals and historic runs. Backup, dry-run, migrate twice, compare exported original byte digests and identities; attempt conflict then restore.

**Expected:** 100% original source/evidence SHA-256 and historical findings retained or documented incompatible item blocks migration; no duplicate migrated records, 0 changes to backup, restore reopens old workspace; same new schema version across paths.

**Evidence:** before/after manifest and migration report; conflict/restore logs.

## R1-A02 — Customer project through both interfaces
**Requirements:** R1-01, R1-04

**Procedure:** Create fresh non-demo project in UI, author policy using custom control IDs, approve separate role, upload evidence via CLI, assess via UI and retrieve report via CLI, restart and open same project.

**Expected:** Same project/control/evidence/run IDs and digests across UI/CLI; one authoritative record per entity; owner self-approval denied; history persists after restart; zero fixture-only policy names required.

**Evidence:** browser recording/screens; CLI output; store/API trace; restart receipts.

## R1-A03 — Unseen generic rules
**Requirements:** R1-03

**Procedure:** Independent generator chooses new bound B and 6+ cases incl B-1, B, B+1, missing authorised limit, wrong type and missing deletion/consent proof; run declared predicates via live Studio and CLI twice.

**Expected:** B-1/B pass, B+1 fails, missing/invalid evidence cannot PASS; outputs match independent oracle for 100% cases; 2 repeated deterministic runs yield identical canonical findings for same pinned inputs; no modifying evaluator Rust to add policy.

**Evidence:** policy, evidence, oracle and evaluator digest; result equivalence; actual invocation logs.

## R1-A04 — Review and applicability
**Requirements:** R1-03, R1-04

**Procedure:** Approve a text/narrative control and evidence; initial MANUAL_REVIEW, independent qualified reviewer submits PASS/FAIL with rationale; try unauthorised reviewer, draft control and reviewed exclusion; change scope/interpretation with identical source bytes.

**Expected:** Manual finding resolves to recorded human decision with provenance; draft/unknown/bad role blocked, explicit reviewed exclusion NOT_APPLICABLE; changed metadata invalidates old binding; no false PASS.

**Evidence:** UI task receipts; negative tests; control revision digests; decision log.

## R1-A05 — Compare and report
**Requirements:** R1-04, R1-05

**Procedure:** Run policy rev 1 then rev 2 with altered threshold and reordered controls/cases; compare first/latest in UI, export JSON/text and replay using authorised original inputs; tamper evidence and report.

**Expected:** Each result matches stable identity, only intended verdict changes; original report remains immutable, stale eligibility marked; replay yields exact canonical conclusions for original inputs, rejects changed digest; sensitive raw text absent from redacted report.

**Evidence:** before/after report hashes; replay logs; redaction test; comparison screenshot.

## R1-A06 — Failure recovery and security
**Requirements:** R1-02, R1-05

**Procedure:** Interrupt approved evidence save/assessment and restart; repeat same request; access other project/workspace without grant; run missing/stale policy input, attempt unauthorised exports and archival review; test rollback.

**Expected:** No partial committed run reported PASS, retry idempotent; zero cross-scope disclosed fields or changes; audit and complete historical reports retained; backup restore passes.

**Evidence:** fault injection logs; store snapshots; ACL tests; archive/restore checks.

## R1-A07 — Usable local candidate
**Requirements:** R1-06

**Procedure:** Clean install candidate, walkthrough customer project > actual assessment > manual decision > report; run legacy baseline seven-case demo, CLI/regulation/repository/security checks, regression and UI/API tests.

**Expected:** Primary-platform install and start, restart and demonstrated path pass; 100% R1 mandatory and baseline regressions pass or explicitly blocked without promotion; target <=30 min owner walkthrough; package digest reproducible to source revision.

**Evidence:** candidate and CI artifacts; independent recording timeline; acceptance matrix; known limitations.

## Result gate
Independent runner reports all IDs, exact test command and observed results, verifies attached evidence against digests, runs previous regressions and install/recovery. Then presents review candidate. Owner and independent reviewer must accept same candidate and evidence subject. No subsequent package until recorded.


# Evidence, traceability and review contract

This contract is mandatory for every package. It is not a substitute for the product tests. Store actual results in an independent, immutable evidence bundle outside builder-controlled acceptance inputs.

- Freeze the input ZIP manifest, master, Solution Contract, acceptance.json, test harness, candidate and dependency/artifact digests at evaluation. No silent criteria changes, tests deleted, skips, relaxed thresholds, fake evidence or self-approval. Use one approved new version if owner explicitly changes scope.
- Build agents may supply unit evidence but cannot approve themselves. Independent verifier has pinned read-only candidate and its own tests/oracle/role; owner separately accepts exact candidate/evidence, not just “passed”. User acceptance, reviewer identity and production approval are distinct.
- For each acceptance case report case ID, mapped requirement IDs, expected/observed, assertion results, units and thresholds, actual reproduction commands and inputs, source/tree/commit/artifact and toolchain digests, outcome, runner identity/role, run start/end UTC, duration, environment, evidence URI/digest/byte count, limitations, error and attempt. A blocked case specifies exact failed command and permission/dependency decision. Capture actual behavior (API traces and independent assertions); screenshots alone do not establish integration. Redact tokens and restricted source content. Never invent data.
- Required gate evidence levels: code checks, component tests, integration tests, solution journeys, operational install/recovery. Include full previous package regressions using the pinned candidate. A PASS requires actual independent execution and all relevant assertions true. Mandatory missing/skipped/failed/blocked/flaky tests mean not ready. Test fixtures can use synthetic privacy-safe data, but must generate previously unseen inputs and invoke real components. Distinguish mocked unit tests from real integration. No fabricated user decisions or notarisation/certification.
- Provide a package-level evidence.json matching evidence.schema.json, traceability map, immutable manifest/checksums, artifact release/install receipt, original failure+repair lineage, candidate commit/PR/CI links, actual recorded walkthrough with screenshots if UI relevant, known limitations, security and rights review, logs and model/compute cost/human time (unknown values explicitly null with explanation). Scripted acceptance alone does not prove independent review.
- Verify local primary platform with clean install prefix, actual launch, exact version, persistence across restart. Production stable release requires all advertised native platform gates and release authorization. Never reuse version/tag with new bytes.
- Suggested layout: evidence.json, manifest.json (SHA-256,size per file), cases/<case-id>/{expected.json, observed.json, logs, artifacts}, review/{walkthrough.md, limitations.md, traceability.json, independent-decision.json, owner-decision.json}. Logs can reference retained CI assets by immutable IDs/digests; test evidence must remain accessible. Keep restricted artifacts privately and redact portable reports.
- Run structural validator if Python 3 is available (python3 validate_evidence.py evidence.json acceptance.json). This utility is deliberately not proof of correctness, independence, actual execution or signing; separately inspect evidence, verify referenced bytes and approvals.


# R1 checkpoint — stop before the next package

**Beginning:** Accepted FG proving mission and pinned runtime/SDK

## Owner walkthrough (10–30 min target)
Use only the installed release, create a non-demo project, import a new policy and evidence that the developer has not seen, invite a reviewer, complete one undecidable finding and compare two runs. Show UI and CLI referring to exactly the same data. Owner checks one report and audit lineage.

## Review bundle
- [ ] Exact clean source revisions across all affected repos and dependency lock; PR links; no unapproved changes.
- [ ] Master/contract/attachment/acceptance manifest digests and independent oracle digest; verify unchanged.
- [ ] 7 mandatory cases with evidence, all prior acceptance/regression checks and negative test cases.
- [ ] Clean review release/install instructions on primary platform; SHA-256, signed provenance, version; launch, restart/restore and actual workflow.
- [ ] Live/recorded actual UI/CLI/API walkthrough with step-by-step commands, expected observable outcomes and elapsed time, not screenshot-only.
- [ ] Reuse map and measured host/component version/digests; describe any adapter or missing Fastgentic capability and removal criteria.
- [ ] Evidence JSON, logs, failure→repair lineage and traceability; independently verified artifact references, data rights and scoped trust.
- [ ] Known issues and blockers; distinguish passed, untested, unavailable and unsupported; no production promotion for unresolved mandatory gates.
- [ ] Autonomous repair attempts, intervention count and minutes, wall time, resource/model usage and actual cost or unavailable reason.

## Acceptance decision
Create immutable review subject (hash of manifest binding all candidate revisions, artifact digests, approved contract and acceptance digests and pre-decision verification evidence). Do not include the decision files in their own subject hash. Independent verifier signs/records decision and rationale against that subject; owner separately records APPROVED/REJECTED/BLOCKED and rationale against the same subject. Keep identity/authority separate. If rejected/blocked, create repair task and reverify a new subject; never edit the old decision.

**Exit:** R2 after owner/independent R1 acceptance. No further source intelligence built on fragmented stores.
