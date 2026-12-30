# Source review in Studio

## Stories and acceptance checks

| User need | Observable outcome | Check |
|---|---|---|
| As a policy author I want to check rights before disclosing text. | Missing and expired permission block import. A permitted import stores exact originals, UTF-8 byte ranges and hashes. | source_permissions, selective_amendment, sources.mjs |
| As a reviewer I want to decide one proposal at a time. | A partial decision survives restart. A rejected draft or UNKNOWN stays open. Reviewed NO excludes that proposal. This pilot requires both safeguards. Empty rationale cannot advance. | selective_amendment, sources.mjs, launch.mjs |
| As a plan owner I need a test for each missing safeguard. | Two failed feature checks lead to separate tests. Confirmation is required for a new plan. The two checks then pass and cost advice remains open. | sources.mjs |
| As an auditor I need to know what changed. | Preview can be cancelled. Applying it preserves both reports, leaves search eligible and requires fresh approval for the changed control. Corrupt report bytes are rejected. | selective_amendment, source_permissions, sources.mjs |

Use the dependency image and run `sh forgegentic.verify/suite.sh` from the read-only checkout with writable work storage and a 1 GiB temporary filesystem. The code phase runs the Rust tests. Functional runs the keyboard journeys at 390 and 1440 pixels, compares CLI and web state and exercises restart. Security checks scope, integrity and stale requests. Performance retains the 30 second limits for 50 document imports and export, repository history and the seven-case assessment. Run `sh forgegentic.verify/ux.sh` in a fresh verifier for the interactive service.

## Data and access

The starter package consists of an access text document and two revisions of a Markdown policy. Configuration in `fixtures/pilot.json` binds the plan features, criteria, synthetic reviewer scope and dates. Text extraction shares the regulation locator. Only an exact, unique passage is accepted. The policy window ends at the start of 1 March 2027 UTC. Reopening after expiry requires renewed rights. Review validity is checked on access. A renewal becomes due 14 days before the 90 day limit.

The browser holds a separate workspace key for this pilot. Keep it private. With a provisioned workspace and the acting role’s key in REG_WORKSPACE and REG_TOKEN, `regentic sources` reads current state and `regentic sources FILE` submits a JSON action through the same loopback API. Mutations must include the current numeric version. Use action import with rights ok and a distinct random 64-hex reviewerKey, review with selected id and choice pairs and a reason, correct with confirmed true, or amend. The API uses POST /api with op sources, workspace, key and those fields. Back up the private Studio directory while stopped and retain browser credentials separately.

## Boundaries

This is a local synthetic profile. Studio keeps separate owner and reviewer credentials in the same browser profile. The reviewer key can submit decisions and cannot confirm plans. The owner key cannot approve controls. It cannot establish independent human review. The planning evaluator compares required features with declared features. It does not execute a customer portal or verify deployment. Report hashes support consistency checks without authenticating a publisher.

The existing Linux runtime qualification and synthetic signature tests do not establish signed host dispatch. Real Fastgentic identity, retrieval, Rig inference, durable timers, remote policy enforcement, signed P3 composition and cross-product results remain unverified. Official document acceptance, PDF extraction, full OSCAL support, qualified specialist decisions, independent evidence review and native signed release checks remain open. No promotion is authorised.

## Additional checks and limits

- `cargo test --frozen --bin regentic plan_denies_action_drift` removes each planned action in turn and requires the associated mandatory check to fail. The configured 30 day retention period applies only to this exercise.
- `cargo test --frozen --bin regentic nested_statement` resolves a statement through nested groups and an enhancement, checks the JSON pointer and rejects duplicate IDs and ambiguous Markdown. This covers the CLI ingest subset. The catalogue upload interface keeps its existing format constraints.
- For CLI ingestion, an explicit revocation or elapsed Unix expiry blocks the read. HTTPS fetch requires an exact operator-provided REGENTIC_ALLOWED_SOURCE URL. Redirects are disabled. The test uses an absent local file and an unlisted URL to check denial before either operation.
- The performance phase also requires one complete source review and amendment test to pass within 10 seconds, including the warm Cargo invocation.
- Browser captures for the source plan are written to the verifier screenshot directory. These are synthetic developer checks. Independent review and owner decisions must be recorded separately.

## Acceptance status

| Case | Local coverage | Still required |
|---|---|---|
| R2-A00 | Linux build and regression scripts | Independent pinned baseline comparison, C01–C08 in full and native installation |
| R2-A01 | Pilot text and Markdown, nested CLI statement lookup | Reviewed PDF, full catalogue and profile matrix, official rights and review |
| R2-A02 | Two source-backed proposals and exact byte checks | Live scoped retrieval, Rig proposals and independent unseen-clause oracle |
| R2-A03 | Local role separation, applicability, expiry and renewal logic | Independently granted qualifications and host timer delivery |
| R2-A04 | Scoped search mapping, amendment and historical report comparison | Cross-environment inheritance, revocation graph and host tasks |
| R2-A05 | Local v1 and v2 feature checks | Signed before-build dispatch and matching host receipts |
| R2-A06 | Configured action comparison and drift denial | Real host enforcement, resource and network denial evidence |
| R2-A07 | Browser, API, CLI, restart and restore | Signed installed walkthrough, independent evidence and owner review |
