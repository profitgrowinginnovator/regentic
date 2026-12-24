# Regentic Studio

Review a policy, check evidence on your computer and export a report explaining each gap. Start with synthetic records. A pass covers only the reviewed control and evidence in scope. Studio provides no certification, legal advice, automatic legal interpretation or production integration.

![Studio overview with a synthetic project and review queue](docs/screenshots/overview.png)

*The demo opens with a reviewed policy and a proposed change.*

## Install and launch

**Candidate 0.1.1 is unpublished.** The registry already lists 0.1.0. Wait for matching [official release assets](https://github.com/profitgrowinginnovator/regentic/releases) and [registry metadata](https://crates.io/crates/regentic) before using these binary instructions. For local evaluation see the [source build](DEVELOPER.md).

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

[Development and contributions](DEVELOPER.md) · [Test cases](STUDIO-TESTS.md) · [Release status](docs/release.md) · [Licensing inventory](NOTICE.md). MIT is proposed pending owner confirmation. Redistribution remains on hold.
