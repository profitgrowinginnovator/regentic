# Regentic

Regentic is a standalone agentic platform under development for verifying
software compliance. Forgegentic is building Regentic with the goal of
offering it as an optional verifier. Other projects, including Fastgentic,
could also use it to check a release against the requirements they select.
Regentic runs independently of Forgegentic.

## What will Regentic verify?

The goal is to help teams trace each finding back to a requirement and the
evidence for a specific release. A team might select obligations from the
EU AI Act, criteria for a SOC 2 examination, controls from ISO/IEC 27001,
or its own retention and release policies. For security reviews, the plan
includes importing control catalogues in OSCAL format and using MITRE
ATT&CK techniques to describe relevant threats.

Agents could gather evidence and flag gaps for human review. For example,
if a policy requires a named person to approve a release before deployment,
the reviewer needs the release ID, approver and timestamp. A missing
timestamp leaves the check unresolved.

## Available today

REG-01 provides the control catalogue and review workflow. The Rust CLI
imports structured JSON and records human approvals against exact revisions.
It evaluates scoped local evidence. It does not run agents or certify compliance with the
frameworks above. The example below shows why revision history matters.
An approved 30-day deletion rule remains available for earlier reviews
while a new 20-day rule awaits approval.

## Try the local CLI

Use a trusted Unix workstation. Build with Rust 1.96 and
`cargo build --locked`. Run this synthetic walkthrough in a new directory
under the repository root by choosing an unused project name.

```sh
regentic_demo() { target/debug/regentic demo "$@"; }
owner=$(regentic_demo init owner)
reviewer=$(REG_TOKEN="$owner" regentic_demo designate sam auditor "records and releases")
REG_TOKEN="$owner" regentic_demo import fixtures/policy.json "synthetic records and releases" team
regentic_demo export
# After human review of both rules and the original source
REG_TOKEN="$reviewer" regentic_demo catalogue SYNTHETIC-POLICY 1 SYN-RET@1,SYN-APP@1 sam "checked both clauses" "manual evidence review covers both requirements"
REG_TOKEN="$owner" regentic_demo import fixtures/policy-v2.json "synthetic records and releases" team
regentic_demo use SYNTHETIC-POLICY 1 SYN-RET@1
regentic_demo export
```

## Stories and interface

As owner I can import an authorised UTF-8 JSON policy using
`regentic PROJECT import FILE SCOPE CONTROL_OWNER`. The fixtures define
the strict schema. Days are optional. IDs exclude comma and @ for selection.
Import declares permission by owner action and requires a rights statement.
Check actual permission before import. Source revision strings must be
unique within each policy, including for byte changes. Scope and owner are
explicit project inputs. No AI, legal interpretation or inferred mappings.

As owner I can run `revise POLICY SOURCE_REV ID@N SCOPE OWNER METHOD INTERPRETATION REQUIRED_EVIDENCE`
to append a draft while retaining the literal rule and earlier versions.
Control numbers start at 1 per source revision and ID. Use export to compare
each rule and clause with the embedded original. Resolve ambiguities through
human review and record the reasoning or leave the control in draft.

As a designated reviewer I can use
`approve POLICY SOURCE_REV ID@N REVIEWER COMMENTS RATIONALE`
or catalogue with one explicit version per ID as above. Each catalogue
event freezes its membership. As an assessor I can request only approved
versions with use. REVIEW_REQUIRED never establishes a pass.

Init and designate print one-time bearer credentials. Store securely and
deliver the designated token only to the named human. The owner may designate
themselves. The owner checks qualifications. Token possession authenticates
the local role only. Anyone with project filesystem access can read exports
and potentially alter state with write access. Keep the private directory
and exports protected. This is neither enterprise identity nor tamper proof.

## Storage and verification

Schema 1 in project.json uses directory locking and atomic replacement.
Export emits the same JSON without credential hashes. The original string
re-encoded as UTF-8 reproduces the SHA-256 input. Unknown versions fail.
For migration back up the directory, transform a copy, validate original
digests and approval references before switching. A future PostgreSQL store
can key controls by policy, source revision, ID and control revision and
store catalogue membership transactionally.

Run each script with `sh forgegentic.verify/NAME.sh` in the prepared image.
For native Unix runs set `export WORK="$PWD"` with locked crates cached,
jq and sha256sum installed. Each command exits nonzero on failure.

| Test | Acceptance evidence |
|---|---|
| code | Frozen build and unit rejection of duplicate IDs and missing rights |
| functional | R1-A/B compare bytes, digest, rules, scope and draft gates. R1-C/E restart across commands, check 30 and 20 days, exact approvals, independent edits and manual assessment |
| security | R1-D reject named missing rights and broken JSON with empty export, exclude credentials and deny unauthorised or incomplete approvals |
| performance | 50 sequential imports plus export of 100 controls within 30 seconds after build, a local batch latency budget |
| R1-F | Official NIST SP 800-53 Rev 5 OSCAL sample unavailable. Processing rights separately unavailable. Record exact version, digest and rights before adding an adapter. Synthetic JSON only today. |

## REG-02 scoped evidence evaluation

As a designated reviewer I can approve an explicit association between an
approved catalogue control, a local evidence group and an evaluator. As an
assessor I can replay the resulting pin and share the JSON with REG-03.
The accepted REG-01 snapshot was de500c0c0c08accb5fdc077ff619c1c441a115e0
(all four Forgegentic checks passed). The implementation base
1bf2b09531834caf6a3ba31a798b05d304c78269 preserves its application and tests.

Use the existing project and reviewer commands with import scope
`synthetic-only` and catalogue approval for both controls. With Sam's
reviewer token in REG_TOKEN, the following reviews one group of an
authorised local records.json and evaluates it.

```sh
pin=$(regentic project review-target SYNTHETIC-POLICY 1 SYN-RET@1 retention retention-days records.json v1 sam "Reviewed synthetic deletion dates")
regentic project assess "$pin" records.json
```

The arguments after the control are group, evaluator, local file, evidence
version, reviewer and rationale. For SYN-APP@1 use group `approvals` and
evaluator `prior-human`. Review revision 2 separately. Review covers the
entire selected group and attests to provenance, human identities and
permission to process and export all its fields. Use only trusted local
project storage. Keep the exact input bytes for replay. Changes anywhere
in the file invalidate its pin. No live probes or external requests occur.

The JSON object needs `fixture_scope` matching the control scope,
`evaluation_at` in UTC YYYY-MM-DDTHH:MM:SSZ and a nonempty group array
with unique string `case` values. Optional `evidence_valid_until` is
exclusive. See assessment_setup in forgegentic.verify/common.sh for examples.
Retention compares calendar days from created to deleted. Prior approval
requires a matching release_id, named reviewer and approved_at before
released_at. A reviewer must confirm that the name denotes a human.
Use `exclude` with a reviewed reason for NOT_APPLICABLE. Unregistered
methods require manual review. Add deterministic predicates to CHECKS
in src/assessment.rs and register new semantics under distinct names.

The regentic.assessment.v1 exchange includes a pin and either a top-level
BLOCKED verdict with reason or results with observed records, verdicts,
basis and proposed requests for unresolved evidence. Each binding identifies
the source, clause, expected rule, control revision, review, scope, clock
and versioned snapshot. Source and snapshot SHA-256 cover raw bytes.
Control and individual evidence SHA-256 cover compact serde_json values.
Consumers must inspect verdicts even when the command succeeds.

| Command from source root | Evidence |
|---|---|
| sh forgegentic.verify/code.sh | Frozen build, REG-01 unit tests and calendar boundaries |
| sh forgegentic.verify/functional.sh | R2-A/B/D day 25 passes only revision 1, late fails both, absent and expired proof insufficient. R2-C prior approval passes, equal and later fail, mismatched, missing and ambiguous proof insufficient. R2-F byte-identical replay and digest fields. Manual and exclusion decisions |
| sh forgegentic.verify/security.sh | R2-E unauthorised review rejected, draft, missing control, unapproved target and substituted bytes blocked |
| sh forgegentic.verify/performance.sh | 50 CLI assessments of five cases including JSON validation within 30 seconds, alongside REG-01 import limit |

Studio uses writable /work and vendored dependencies. For native Unix
checks export WORK to a writable directory and prepopulate Cargo's cache.

## REG-003 local synthetic review

As an owner, I can inspect a reviewed gap and draft a repair. As a separate
reviewer, I can replay historical findings and approve a specific proposal.
Use a trusted single-user machine, Node 18+, Info-ZIP and the Rust build above.
Start with an unused project and deliver the two tokens privately to their
respective holders.

```sh
cargo build --locked
owner=$(target/debug/regentic local-review init owner)
reviewer=$(REG_TOKEN="$owner" target/debug/regentic local-review designate sam auditor "synthetic clauses")
node studio.mjs local-review
```

Open the printed loopback URL. All local users able to reach the port can
read dashboard data. Use one server per project. Import revision 1 with
the owner token. Inspect both clauses and mappings, load the authorised
synthetic records JSON and approve with sam and the reviewer token.
Only use synthetic case labels, dates and reviewer identities safe to
disclose. Reports omit arbitrary record fields, release identifiers and
approval identities. The complete snapshot stays inside the private project.
Bindings identify OSCAL candidates for reviewed controls, observations and
findings. No OSCAL equivalence or certification is asserted.

Expand late-31, supply the intended repository and draft with the owner
token. Inspect the retained requirement before reviewer approval. Download
with the owner token and transfer manually. ZIP compatibility follows the
attached example and still needs an actual backlog import test.
Reassess edited copies by repeating approval. Import revision 2 separately
and review before assessing. Staleness compares imported revisions and
the latest assessed snapshot, without watching external files.

For offline replay on the trusted workstation run
`node replay.mjs local-review REPORT.json ORIGINAL-SNAPSHOT.json`.
Use the exact uploaded UTF-8 text. Replay requires the original project
and authorised evidence. Never distribute project credentials with reports.

### Acceptance evidence

Run `WORK="$PWD" sh forgegentic.verify/NAME.sh` for each suite.

* code builds offline, runs Rust unit tests and checks dashboard syntax.
* functional covers R3-A through E using seven generated regression cases.
  It checks 2/1/4 counts, replay and tamper rejection, clause 1 and 30 days,
  preserved evidence, corrected PASS and revision 2 FAIL.
* security repeats workflow boundary assertions including foreign origin,
  owner approval, preapproval export and PASS draft rejection.
* performance limits each batch of 50 imports and 250 case evaluations
  to 30 seconds. Linux runs HTTP over loopback. macOS invokes the same
  handler in process. R3-F still requires independent browser review with
  the original attachment and actual backlog import.

## REG-04 offline WASM admission

As a reviewer I can replay a REG-03 report and issue a separate signed
statement for exact module bytes. As a deployment operator I can check it
against my current trusted local policy without contacting Regentic. This
synthetic mock never runs the module or changes Fastgentic.

### Command contract v1

Build with `cargo build --locked`. Run the following from the repository
root with the reviewed inputs. The signer takes an Ed25519 PKCS#8 PEM on
standard input from a private key provider. Never put the key in arguments,
exports or the repository. The demonstration in forgegentic.verify/signed.mjs
generates a disposable OpenSSL key in memory and pipes it to the signer.

```sh
node replay.mjs PROJECT report.json SNAPSHOT
target/debug/admission issue module.wasm report.json approval.json EXPIRY < "$PRIVATE_KEY_FILE" > assessment.jwt
target/debug/admission verify module.wasm policy.json assessment.jwt
```

Only exit 0 with ADMIT authorizes the bytes read. DENY exits 1. Treat
every other error as denial. Use the same immutable bytes for deployment.
The issuer is responsible for authenticating reviewers, replaying evidence
and approving the artifact association before signing. The low-level signer
can sign negative or incomplete reports. A signature alone grants no access.
Approval JSON must equal
`{"decision":"APPROVE","scope":"synthetic-only","reviewer":"sam"}`
for the demo. The signed report contains synthetic findings and is readable.

The EdDSA compact JWT uses schema regentic.admission.v1, issuer
regentic.local.test and audience regentic.mock.v1. Never provision this
issuer or its keys in production. The report ID doubles as jti so revocation
covers reissues. The embedded regentic.report.v1 carries profile, revision,
reviewer, scope, evidence and control bindings. The manifest digest covers
compact UTF-8 JSON with keys report (report ID) then snapshot (snapshot
digest). All hashes are lowercase SHA-256 hex. Times are Unix seconds,
inclusive at issuance and exclusive at expiry. V1 requires exactly one
reviewed PASS per mandatory control and an empty exceptions array. A future
version must explicitly define reviewer, control, scope and expiry for each
exception before allowing any.

Use the policy object in forgegentic.verify/signed.mjs as the executable
example. Provision it independently through a trusted administrator.
Pin the artifact, report ID, report_sha256 (compact recursively key-sorted
serde_json report), profile, revision, source digest, evidence_version
(snapshot digest), scope and reviewer. public_key and revoked_keys use
Ed25519 JWK x values. Both revocation arrays are required even when empty.
The administrator controls trusted_issuers, reviewed_by, positive version,
valid_from, valid_until and reassessment_after (earliest acceptable issuance).
Install newer reviewed versions atomically and prevent rollback externally.
Offline checks depend on a trusted clock and only reflect the latest installed
revocations. A new revision rejects old results without rewriting history.

### Reproduction and review record

REG-03 Studio attempt 5 accepted 7ad0744265c5ce3c52b97ab50cd340a3285e509d.
Baseline merge 47f03662b5e7db23c6387584635fadd92019ab08 has the same tree
6d6ff68792b9eee026a98f1a40eb819719cb5223. Candidate is uncommitted.
Implementation self-check on macOS arm64, Rust toolchain Cargo 1.96,
Node 24.18 and OpenSSL 3.6 used a populated offline Cargo cache.
Set WORK to a writable temporary directory outside Studio. Run each command
from the frozen root with the prepared dependency image for Linux review.

| Command | Expected and observed locally |
| --- | --- |
| sh forgegentic.verify/code.sh | Frozen build, three Rust tests and JS syntax checks passed |
| sh forgegentic.verify/functional.sh | Prior workflow passed. R4-A exact eight-byte empty module admitted. R4-B signed failure, incomplete results, absent token, signature corruption and absent or wrong approval denied |
| sh forgegentic.verify/security.sh | Prior defensive suite passed. R4-C changed bytes, malformed JWT, expiry, profile revision, evidence version, issuer, key and assessment revocations, missing lists and stale trust denied |
| sh forgegentic.verify/performance.sh | Prior thresholds passed. 50 fresh CLI admissions in 1 second against a 30 second regression ceiling including process startup |

Functional and security runs also assert R4-D denial under revision 2 and
a newer issuance cutoff, then compare historical JWT bytes and report data.
R4-E awaits an independent reviewer. Record the frozen candidate commit,
reviewer, environment, elapsed time and script outputs for all four runs
before acceptance. Total review time and cost unavailable. Native macOS
uses the in-process HTTP handler. Linux container execution remains unverified.
Earlier limitations including R1-F still apply.

## REG-05 · Source review in the CLI

As owner, I can supply a complete UTF-8 document and a separately reviewed source manifest. As a designated specialist, I can trace an interpretation to the source, reject it or decide applicability. As an assessor, I can inspect amendment impacts without changing the approved profile.

Use the existing project and REG_TOKEN roles. The owner prepares a trusted manifest using fixtures/source.json as the schema. Never accept approval flags from a document supplier. The owner attests to the origin, dates, SHA-256 of the full file, rights review, classification and reviewer qualifications. Restricted inputs including licensed standards need access set to restricted and licensed and processing_rights both true. Use a unique exact quote for text, or format oscal with the catalogue metadata version as revision and the control ID as clause. Each source series tracks one bounded provision. Keep policy_id and control stable across amendments. Use separate series for additional provisions.

```sh
# Owner
regentic PROJECT ingest fixtures/source.json fixtures/excerpt.txt
regentic PROJECT export
# Switch to the token of a designated reviewer with retention expertise
regentic PROJECT decide SCHEDULE 1 RET@1 sam APPROVED YES "Scope and purpose checked"
regentic PROJECT use SCHEDULE 1 RET@1
```

Replace the input filename with --fetch for direct HTTPS retrieval from the owner-approved origin using curl. Use only trusted public URLs. Redirects are not followed. Export includes the full document and must be protected accordingly. Text anchors use zero-based byte ranges with an exclusive end. OSCAL anchors point to the complete statement including parameters and subparts. The importer builds a draft from deterministic extraction and owner-supplied proposal fields. No external model receives document data.

Use REJECTED with YES, NO or UNKNOWN and a reason to decline. Use revise with manual verification for a fresh interpretation. Approval requires YES or NO. Bind YES to manual and NO to exclude using review-target. Manual review stays unresolved. A software result provides no legal or certification decision. For reuse of the same snapshot digest and group across source IDs, a reviewer runs `regentic PROJECT map-evidence FROM_PIN POLICY REV CONTROL@REV REVIEWER REASON` before binding the destination. This records permission for that specific mapping. Repackaged evidence cannot be identified by digest. Export shows impacts and stale_targets. Assessing a stale pin returns BLOCKED. Imports perform no deployment.

### Verification

Run `WORK="$PWD" sh forgegentic.verify/functional.sh` and repeat with security.sh, code.sh and performance.sh on a native development host with cached dependencies. Linux verification uses /work and vendored Cargo sources. The macOS web suite runs in process.

* R5-A/B exercise complete synthetic text and grouped OSCAL import, exact anchors, rejection, revision, applicability and manual verdicts in regulation.sh. The Rust byte-boundary test covers Unicode and ambiguous quotes.
* R5-C checks denial before opening a missing file, credential failures and changed bytes. R5-D verifies mapping denial before review, stale original and dependent pins and preserved approval. Performance requires 50 document imports plus export within 30 seconds.
* R5-E remains conditional on confirmed processing rights and independent professional review. Pin the complete official EUR-Lex file and unique Article 5(1)(e) passage, and the NIST OSCAL content v1.4.0 SP 800-53 Rev 5 catalogue version 5.2.0 with clause si-12. Independently compare file hashes, dates, anchors, conditions and exceptions against each original before deciding. Reject any universal 30-day inference from the storage limitation provision. Confirm evidence_status is UNAVAILABLE at drafting. The synthetic suite supplies no official review.

## Offline repository review

An owner can assess a fixed local archive, compare revisions and prepare follow-up work. A designated compliance specialist can inspect the evidence references and record a decision on each control. The CLI uses the existing project store, control approvals and REG_TOKEN. Keep each private workspace outside the repository. The local operator and workspace filesystem are trusted. Never open a project database supplied by an evidence provider.

Start with an initialized workspace and approved controls. Run the following commands with the owner token. Save the designation token securely for the specialist. Use public identifiers for project, scope, policy, objective and slot because these appear in portable reports.

```sh
regentic "$project" designate lee compliance repository
regentic "$project" repo snapshot serviceA synthetic-only approved.tar
regentic "$project" repo profile records SYNTHETIC-POLICY 1 SYN-RET@1 json 3600 retention
regentic "$project" repo import records config.json "$approved_sha256" "$collected" "$expires"
regentic "$project" repo show
```

The immutable revision is SHA-256 of the supplied snapshot bytes. Use an approved Git archive or equivalent frozen file. No checkout, extraction, scanner, provider connection or repository script runs. GitHub access remains disabled. Any external archive provider needs separate owner approval for the exact read-only scope. Inputs must be regular files up to 64 MiB. Supply the expected evidence digest from an independent record and UTC Unix seconds. Validity ends at the earlier of explicit expiry and collection plus the profile lifetime.

Use one slot per control and evidence objective. The final profile arguments select format, maximum age in seconds and objective. Adapters recognize json, yaml and toml objects, regentic evidence or assessment JSON, cyclonedx 1.6 components, slsa in-toto v1 provenance with a matching snapshot subject, junit XML test cases and sarif 2.1.0 runs. These are structural checks. The specialist must inspect the original records, verify origin, integrity, coverage and equivalence, and review security reports before relying on them. Only summaries and hashes enter the repository evidence store.

With the specialist token, take the slot reference from inspect and record PASS, FAIL or UNSUPPORTED with rationale and limitations. Leave ambiguous evidence pending.

```sh
regentic "$project" repo inspect lee
regentic "$project" repo review lee records "$reference" FAIL "Observed deletion after deadline" "Sampled records only"
```

For reuse the source owner runs `repo grant SLOT TARGET_WORKSPACE_ID TARGET_REVISION artifact` on a passing record. Use shared only for organizational JSON, YAML, TOML or Regentic evidence covering the recipient. The destination owner runs `repo reuse SLOT SOURCE_WORKSPACE GRANT_HASH` using the returned hash and a trusted local workspace. Type and objective must match. The destination specialist must check both profiles and scopes and approve the new mapping. Transfers are point-in-time copies with capped expiry. Later source changes require a new transfer. No background synchronization runs.

Repeat snapshot, profile or import on approved changes. Inspect proposals in show and prepare engineering work manually. No ticket, merge or deployment occurs. The owner can use `repo timeline` for historical decisions and `repo retain N` to trim history to 1–10000 successful actions including reads (default 100). Current records and grants are separate. Use `repo export < signing-key.pem` with a private Ed25519 PKCS#8 key. Verify the compact JWS with an independently trusted public key and compare its payload with report. Clause text is hashed. Review notes, evidence contents and identities are omitted. References describe the assessed scope at issue time and carry no deployment authority.

### Regression evidence

Run from the frozen root with WORK set to a writable build directory on native hosts.

| Suite | Acceptance checks |
| --- | --- |
| sh forgegentic.verify/code.sh | Frozen Rust tests including expiry equality and malformed inputs, plus JS syntax |
| sh forgegentic.verify/functional.sh | R6-A through D compare two temporary Git archives, owner grants, format summaries, pinned support decisions, missing, expired, pending and failed results, independent replacements and history |
| sh forgegentic.verify/security.sh | R6-E checks denied export with a valid signing key, wrong roles, mismatched digests, redaction, signature verification and unchanged archive hash |
| sh forgegentic.verify/performance.sh | 50 evidence imports and a timeline count within 30 seconds including CLI startup |
| Independent replay | R6-F requires a separate reviewer to rerun all four suites including prior milestones and record revision, environment, scope, expected and observed results, logs, identity, elapsed time, cost or unavailability, limitations and unresolved regressions. Local runs do not establish independent acceptance. |

The historical pins and check links are in .forgegentic/evidence.json. The synthetic repository workflow is in forgegentic.verify/repository.sh.

## Source build and contributions

Use a checkout with Rust 1.96 (tested toolchain, no minimum asserted). Run
`cargo fetch --locked`, `cargo build --frozen`, `cargo test --frozen` and
`cargo install --frozen --path . --bin regentic`. Run `regentic serve`.
Use a separate prefix for experiments. For changes run `cargo fmt --check`,
`cargo clippy --frozen --all-targets` and the [regression suites](STUDIO-TESTS.md).
Submit a small PR with synthetic reproduction steps, rights review and observed verdicts.
Refresh captures for visible changes. Keep legacy CLI examples separate from browser workflows.

The Rust dispatcher routes Studio to src/studio.rs, which embeds ui and fixtures,
serves loopback assets and handles same-origin JSON POST /api requests.
The browser supplies workspace, key, op and operation-specific fields. Treat this
as a private coupled interface. Keep secrets out of diagnostics. Preserve existing
workspace fields and immutable report bindings. Version incompatible formats explicitly,
reject unknown versions and test migrations against stopped copies before rollout.
Legacy CLI project JSON version 1 is separate from Studio storage. The admission
binary handles local signed assessments. Node scripts support testing and legacy flows.
