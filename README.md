# Regentic Studio

Use Studio to review policies and check evidence on your computer. The bundled project uses synthetic records. An assessment describes the evidence in scope and cannot certify compliance.

## Install and start

From this source folder with Rust and Cargo installed, run these two commands.

```sh
cargo install --locked --path . --bin regentic
regentic serve
```

Open [Regentic Studio](http://127.0.0.1:4173/) in your browser. Keep the launch window open. Stop with Ctrl+C. Studio includes its own web interface. No separate Node installation or database setup is needed. The first install needs access to Rust dependencies.

Use `regentic demo` to launch the same local Studio and choose **Try demo**. For version, command help and a port availability check, use `regentic --version`, `regentic help` or `regentic doctor` before starting. If the address is in use, check for an existing launch window. Stop that instance before restarting.

This is a source build. Prebuilt packages and cargo-binstall availability have not been established. Testing on this development machine does not establish clean installation support for macOS Intel or Apple Silicon, Ubuntu x64 or ARM64, or Windows x64.

## Check your first release

1. Choose **Try demo**. The first screen summarises your workspace. On a phone open the menu at the top left. Escape closes it.
2. Choose **New assessment** and **Continue to evidence**. Expand the evidence records, confirm the read-only scope and choose **Run assessment**. Cancel before starting if the scope is wrong. Local checks finish in one operation.
3. Filter for **Fail** and open the finding for the 31-day record. Compare its dates with the 30-day limit. For an incomplete record, choose **Request evidence**. The request stays in your workspace. Contact the record owner yourself.
4. Open **Reports & comparison**. Select a run and download a text report or JSON for replay. Choose the synthetic JSON file under **Offline replay** to repeat all seven checks. The first and latest columns show how results changed. Downloads require the author account.
5. For a confirmed failure, open **Prepare remediation** and submit it. A separate reviewer must approve before the author can download the idea ZIP from **View remediation**. Review its acceptance criteria before using it. Studio never submits an idea or changes your project.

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

[Developer and legacy CLI guide](DEVELOPER.md) · [Stories, acceptance and verification](STUDIO-TESTS.md)
