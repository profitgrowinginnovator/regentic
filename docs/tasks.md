## Review a change

Open **Settings & help**. Save your recovery key privately. Choose **Invite reviewer** and give only the single-use invitation to an independent, qualified reviewer. In a separate browser profile on this computer, open Studio, go to **Join a workspace** on the welcome screen and sign in with the invitation. Joining replaces any previous reviewer. Local accounts separate credentials. The operator remains responsible for verifying the human reviewer’s identity, independence and qualifications.

The reviewer opens **Review** in the overview queue, reads the source and controls, checks **Revision comparison**, and records a rationale before approving or returning the proposal. Refresh the author's page to see changes. In the demo, run again after approval to see the 25-day record exceed the new 20-day limit. Earlier results remain available. The release approval rule is unchanged.

## Use your own policy

Choose **Create project**, name the project and open **Regulations & policies**. Each project uses one active policy profile. Use a separate project for another profile. Choose **Author policy** or **Add source**. Use an authorised UTF-8 text or Markdown file, a Regentic policy catalogue or the supported OSCAL JSON subset. Uploads are limited to 150,000 bytes. OSCAL requires grouped controls with unique identifiers and one plain statement per control, up to 100 controls. PDF, XML and nested catalogues need separate preparation. No official or GitHub fetch adapter is enabled.

Confirm processing rights before previewing. Only use restricted publications with applicable permission, including ISO and licensed SOC 2 materials. Have a qualified person review regulatory interpretations. Do not enter secrets or personal data. Check the original text, proposed requirement, scope and evidence objective. Save a draft and submit for independent review. For a returned text policy, edit it and submit a new revision. Drafts cannot be assessed.

After approval, choose **New assessment**, select the project, continue and supply an authorised redacted text record. Its original bytes and digest are retained locally. Request evidence approval and ask the reviewer to refresh and open **Review evidence**. After approval, refresh, reselect the project and confirm scope. Customer records produce **Manual review** findings. Only the bundled reviewed controls perform automated deletion and release checks. Customer exports omit source and evidence text.

## Local trust and recovery

**Attestations** accepts a WASM artifact, a reviewed local trust profile and a signed assessment from the existing admission utility. The browser hashes the artifact without executing it. A missing, expired, incomplete, failing or mismatched package cannot be admitted. This is local test trust only.

Studio binds to loopback. Use a trusted computer and profile. Each new browser profile starts a separate workspace. To recover access after clearing browser storage, enter your saved key under **Join a workspace**. A reviewer can request another invitation. Workspace files are stored under `.regentic-studio` in your home directory unless the operator sets `REGENTIC_HOME`. Back up this folder securely while stopped. Keep recovery keys separate. There is no remote mode or central key reset.

## Understand a run

Start with [installation and the demo](../README.md). In Projects check the selected read-only snapshot, active revision, evidence digest and scope before confirming. Cancel if the project, dates or evidence differ. A pending revision leaves the active one in force. Compare exact control IDs, original clause, expected rule and evidence objective before approval. Return incorrect drafts with reasons. Preserve prior decisions when resubmitting. Reapprove changed evidence and run again after revisions. Historical results stay tied to the original inputs even when marked stale.

| Outcome | What to do |
|---|---|
| Pass | Retain the scoped result and its provenance. |
| Fail | Check expected against observed values, dates and linked evidence. |
| Insufficient evidence | Identify missing or stale proof. Use Request evidence and contact its owner separately. |
| Manual review | Ask a qualified reviewer to evaluate the record. |
| Blocked | Resolve eligibility or approval problems before retrying. |
| Not applicable | Check the reason for exclusion against scope. |

In Reports & comparison compare first and latest runs. Download as author, inspect the redacted output for sensitive metadata before sharing and retain originals privately. Under Offline replay choose the synthetic JSON download and confirm seven reproduced results. Customer reports cannot reproduce private records this way.

For a confirmed engineering gap open the failed finding, choose Prepare remediation, review the expected outcome and submit for review. A separate reviewer checks the evidence and acceptance criteria and records a rationale before approving. Refresh as author and choose View remediation and Download idea ZIP. Inspect the archive, then manually import it as an idea attachment in Forgegentic and check its scope before starting work. Nothing is sent or patched automatically.

Mock admission binds the exact WASM bytes, assessment, evidence version, approved report, issuer, policy and scope. A signature alone cannot fix failed or incomplete results. Check expiry, revocation and matching digests in the local test trust profile. Never use demo trust for production.

## Stop, back up and update

Wait for saves to finish. Stop with Ctrl+C and copy the complete workspace directory to protected storage. Keep a second untouched copy and a separate access key. Test restoration into an empty private directory by setting REGENTIC_HOME to that copy before startup. Join with the saved key and compare project revisions, reports and decisions. Avoid pointing two processes at one folder.

If Cargo cannot find binstall, follow the [installer guide](https://github.com/cargo-bins/cargo-binstall#installation), check the Cargo bin directory on PATH and reopen the terminal. Use `command -v regentic` or Windows `where.exe regentic` to find older binaries. Check Settings & help for the running version, the CLI for the installed one and the canonical release for the latest reviewed one. Use a fresh prefix after interruption. Stop if an asset is missing, unsupported or mismatched.

Once published, pin with `cargo binstall regentic@=0.1.1 --strategies crate-meta-data`. Restart and verify the version and saved state. For rollback use only an independently verified compatible older binary and its matching stopped backup in a separate directory. No previous version is currently verified compatible. Keep newer data intact. Removing the executables or running `cargo uninstall regentic` for tracked installs leaves workspace data to manage separately.

Use `regentic doctor` while stopped. For a busy port check for an existing instance and stop it in its terminal. If no browser opens, enter the exact printed HTTP address manually on the same machine. For an empty project check the profile, active control and evidence approvals. For rejected inputs verify file type, size, encoding, required fields and processing rights. Obtain permission or use synthetic data.
