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
