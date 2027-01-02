# Regentic Studio

## Repository evidence

Run `regentic serve` and choose **Start assessment** in [Studio](http://127.0.0.1:4173/). Inspect the pinned files, resume a collection, review a release permission and download a locally signed report. See the [pilot guide and verification limits](docs/repository-assessment.md).

## Private source review

Start `cargo run --frozen --bin regentic -- serve` and open [Source library](http://127.0.0.1:4173/sources). Check processing rights, then choose **Import sources**. Compare the quotations and explain which safeguards apply. You can review one at a time. Open **Plan** after both approvals, review the proposed correction and confirm its scope. Preview a policy change before applying it. **Audit** keeps earlier findings and identifies pending work. Use the same browser profile to resume.

This local exercise uses synthetic documents and roles. A resolved planning gap gives no deployment clearance. See [scope and checks](docs/source-review.md).

## Local invoice review in this development tree

Run `cargo run --frozen --bin regentic -- serve` and open [Invoice review](http://127.0.0.1:4173/invoice). Keep the process running. **Open Studio catalogue** leads to the existing policy and seven-record exercise.

1. Create a project. Open **Control IDs and invoice evidence** to change the example values. Use non-sensitive test records.
2. **Invite reviewer** uses a second local test credential on this device. To involve another person, choose **Invite on another device profile** and share the single-use invitation privately. In a separate browser profile on this computer, open **Project access**, enter the invitation and choose **Join review**. Use **Current task** to refresh after each handoff.
3. Review the policy and evidence. Run checks, review the narrative and explain the decision. Choose **Revise limit**, repeat both approvals and record a fresh decision. For the sample invoice, raising the ceiling from £1,250 to £1,300 changes only the amount from Fail to Pass. Choose **Compare runs**, then **Replay originals** and preview either export. The report preview includes a download link.
4. Use **Project access** to open another saved project. Keep browser storage and the private Studio directory safe. Losing the key can prevent access.

For CLI access while Studio runs, set `REG_WORKSPACE` and `REG_TOKEN` privately from **Project access** in the relevant profile. Use `regentic invoice status`, `regentic invoice upload FILE` during evidence review, and `regentic invoice report` or `regentic invoice replay` after assessment. Upload a UTF-8 JSON object with invoice, subject, amount, consentSubject, consent and note. Use an integer amount and a boolean consent marker. Optional `consentValidUntil` is a Unix timestamp in seconds. Expired consent leaves that finding unresolved. The invoice and subject must match the submission. Redacted exports omit the note and rationale. Replay requires the authorized local originals.

The [test matrix and limitations](STUDIO-TESTS.md) describe the development scope. This checkout has no signed development release.

Review a policy, check evidence on your computer and export a report explaining each gap. Start with synthetic records. A pass covers only the reviewed control and evidence in scope. Studio provides no certification, legal advice, automatic legal interpretation or production integration.

![Studio overview with a synthetic project and review queue](docs/screenshots/overview.png)

*The demo opens with a reviewed policy and a proposed change.*

## Install and launch

For binary installation, check for matching [official release assets](https://github.com/profitgrowinginnovator/regentic/releases) and [registry metadata](https://crates.io/crates/regentic) before using these binary instructions. For local evaluation see the [source build](DEVELOPER.md).

With Cargo and cargo-binstall on PATH (check with `cargo --version` and `cargo binstall -V`), the intended release commands are

```sh
cargo binstall regentic
regentic serve
```

Check that the installer offers the approved version from profitgrowinginnovator/regentic. Cancel any other offer. Alternatively download the matching official archive, verify its SHA-256 against the reviewed manifest, extract it and place the executables in a private directory on PATH. The binary includes Studio and sample data. You need a browser, with no separate server, database, Node or build tools for the app.

| Platform | Archive | Public installation |
|---|---|---|
| macOS Apple Silicon and Intel | tar.gz | Both unverified |
| Ubuntu x64 and ARM64 GNU | tar.gz | Both unverified |
| Windows x64 and ARM64 MSVC | ZIP | Both unverified |

Open [local Studio](http://127.0.0.1:4173/) at the printed address. Keep the terminal open. Ctrl+C stops Studio.

## Five-minute demo

1. Choose **Try demo**, then **New assessment**. On mobile open the top-left menu. Escape closes it.
2. Choose **Continue to evidence**, inspect the records and confirm the read-only scope. Choose **Run assessment**.
3. Expect seven results, two passes, one failure and four with insufficient evidence. Filter by **Fail**, open **View finding** for **late-31** and compare 31 days with the 30-day rule.
4. Clear the filter. Find **missing-31** under **Insufficient evidence** and inspect what is missing.
5. As author open **Reports & comparison**, select the run and download the text report or JSON.

![Search results for late-31 with verdict counts](docs/screenshots/filtered.png)

*Search narrows the findings while totals describe the whole run.*

## Check your own policy

Choose **Create project**, then **Regulations & policies**. Author a requirement or preview an authorised source. Arrange independent review of the controls and evidence before assessing. Your records require manual review.

![Policy library showing active and pending revisions](docs/screenshots/library.png)

*The existing revision stays active during review.*

Follow the [review, assessment and recovery guide](docs/tasks.md) or browse the [illustrated walkthrough](docs/views.md). Before updating, stop Studio and back up the workspace. Compare Settings & help with `regentic --version` and the approved release.

[Development and contributions](DEVELOPER.md) · [Test cases](STUDIO-TESTS.md) · [Release status](docs/release.md) · [Licensing inventory](NOTICE.md). Regentic is licensed under [MIT](LICENSE). See [third-party notices](THIRD-PARTY.txt).

### Revising controls and reading legacy projects

Keep each control ID with its original rule. If Studio flags a reassignment, expand **Control IDs and invoice evidence**, restore the previous IDs and invite the reviewer again. A new ID represents a new control. Comparison pairs findings only within the same project, policy, invoice and subject.

For legacy project commands, set `REG_TOKEN` privately to the project owner's or a designated reviewer's token. Keep the project directory private. CLI checks cannot protect files that another user can open directly. Once a replacement control revision is approved, review its evidence again before assessing. To verify an earlier report with its approved snapshot, run `node replay.mjs PROJECT REPORT SNAPSHOT` after building. Historical replay gives no current approval.

### Reopen an earlier workspace

Choose **Review migration**, select the original project or workspace files and choose **Preview files**. If identifiers overlap, choose **Keep projects separate**. After **Migrate copies**, choose **Restore backup**. Expand a project under **Restored projects** to inspect policy revisions and historical runs. The same list appears on Overview after restarting Studio with the same owner profile. History is read-only. Existing projects and access keys stay in place. Keep the original files for use with the legacy tools.
