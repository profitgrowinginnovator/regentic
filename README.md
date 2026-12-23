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
It does not yet run agents, assess releases or certify compliance with the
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
