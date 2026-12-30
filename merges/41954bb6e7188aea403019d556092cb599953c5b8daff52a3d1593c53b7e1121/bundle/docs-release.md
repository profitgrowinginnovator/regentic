# Regentic 0.1.1 release verification

Draft notes for v0.1.1. Studio now displays the compiled version and explains address conflicts. Binary discovery uses versioned archives. No workspace migration is intended. Stop and back up before updating. See [installation and platform status](../README.md), [restore instructions](tasks.md), [capture provenance](screenshots/manifest.json) and [dependency inventory](../NOTICE.md).

## Inventory and decisions

The pinned [PR 7 merge](https://github.com/profitgrowinginnovator/regentic/pull/7) is b2c97a7073ce5ff2d052084372c64d637b8c3b27. The supplied independent receipts cover PRs 1–6. PR 7 has no listed PR reviews. No independent REG-07 or REG-07A acceptance was established. Obtain both signed decisions from mission history and assign a separate Forgegentic verifier before promotion. Resolve any outstanding authorised official sample checks separately.

Canonical GitHub API inventory returned no tags, releases or self-hosted runners. The querying account had admin and push access. That grants no release decision. The crates.io sparse index listed non-yanked 0.1.0 and the owners endpoint listed profitgrowinginnovator. Treat this as partial distribution pending reconciliation. Do not overwrite or yank it. Verify ownership with cargo owner --list regentic under the operator account. Recheck the index and GitHub immediately before reserving proposed 0.1.1. The owner confirmed MIT and redistribution of embedded material. LICENSE and THIRD-PARTY.txt ship with the crate and archives.

Default branch pushes still produce verified source only. The Studio release profile now requests a protected main dispatch pinned by expected_sha. Require all six install jobs to succeed before declaring the installation fixed. Dispatch [Native binary release](../.github/workflows/release.yml) on the protected default branch. Configure GitHub's release environment first. Restrict deployments to that branch, require operator review, prevent self-review and disable bypass. In crates.io's regentic Trusted Publishing settings register GitHub owner profitgrowinginnovator, repository regentic, workflow release.yml and environment release. Registration and native runner availability remain unverified.

As a Binstall user I need both official native executables and a working bundled demo. Run sh forgegentic.verify/code.sh to check the production matrix, promotion order and offline public asset validation. Only approve the candidate after a separate verifier checks the run SHA, all candidate hashes and the decisions below. A missing licence declaration blocks promotion. On version conflict stop and prepare the next unused patch for fresh review. After promotion retain the public URLs, registry checksum and six install job logs alongside independent verification. Windows Server results do not establish Windows desktop compatibility.

## Native rehearsal

Use one clean checkout at the approved commit and a separate empty output directory on each host. Install Cargo Binstall 1.25.3, Node 22+, Rust 1.96 and tar (bsdtar with ZIP support on Windows). Fetch locked dependencies once. Run `node tools/stage.mjs stage OUTPUT` with OUTPUT outside the checkout. The script builds once, stages the local manifest through the release URL template with only the host replaced, and compares both installed hashes. Its temporary HTTP override is for loopback testing only. Use --rehearsal only on unfinished changes. Never promote dirty builds.

| Target | Representative host to provision | Status |
|---|---|---|
| aarch64-apple-darwin | native Apple Silicon | Local rehearsal only |
| x86_64-apple-darwin | Intel Mac | Pending |
| x86_64-unknown-linux-gnu | Ubuntu x64 | Pending |
| aarch64-unknown-linux-gnu | Ubuntu ARM64 | Pending |
| x86_64-pc-windows-msvc | Windows x64 | Pending |
| aarch64-pc-windows-msvc | Windows ARM64 (windows-11-arm) | Pending |

Proposed native coverage is Windows 11 24H2+, macOS 15+ and Ubuntu 22.04 LTS+ on both architectures. Build Linux on 22.04 and repeat installs on 24.04. Record the actual OS build and runtime dependencies. Use the native ARM64 Binstall ZIP on Windows ARM64. Server or emulated runs cannot establish desktop compatibility. The local ARM64 Mac rehearsal on macOS 26.1 used Binstall 1.25.3. Both hashes matched and withholding the archive left the second prefix empty. Public installation remains unverified on all six.

Check hosted runner access and quotas first, then owner-managed native machines. Inspect with file or dumpbin /headers and record actual machine, minimum OS and linked runtime. Never mark a target supported from compilation alone. Record queue, build, test, upload, elapsed time, retries, cache hits and cost per target. Retry failed stages only. Retain immutable successful outputs. Request owner approval for any deferral.

Collect archive sidecars. Have a second operator compute SHA256SUMS in table order (lowercase hex, two spaces, basename, LF). Run `node tools/stage.mjs inspect OUTPUT SHA256SUMS` from the pinned clean checkout and retain stdout as the draft manifest. Compare against the approved commit, tag, package, notes, binaries and independent checksums. A checksum detects changes and provides no publisher authentication. Attach available provenance separately.

## Promotion checklist

1. Run all [acceptance checks](../STUDIO-TESTS.md). Rehearse a failed build, corrupt checksum, missing target and denied permission separately in isolation. Stop on any error. Require independent proof of all preflight gates, recovery, regression closure, rights and human walkthroughs. Record reviewer, owner acceptance and a separate explicit operator decision binding commit, workflow revision, version and every artifact digest including the crate. Approval of the release environment starts publication.
2. Only after authorisation, create the immutable tag on the approved commit, attach those exact files, notes and platform table to the canonical draft and verify each download. Publish GitHub assets first. Confirm public reachability before registry publication. Reconcile the exact packaged crate with cargo publish --locked --dry-run and use the approved registry operator process only if the uploaded bytes can be matched. Stop on a mismatch.
3. Independently verify public release, tag, index checksum, metadata and both clean installs on each host. Run literal `cargo binstall regentic` then repeat in another clean prefix with `cargo binstall regentic@=0.1.1 --strategies crate-meta-data`. Compare both installed hashes from each prefix to the official archive and record the URL. Run `regentic --help`, `regentic doctor`, `regentic serve` and the browser demo. Reject fallback builds or other publishers.
4. On interruption record each successful write and mark public validation incomplete. Recheck remote bytes and resume only absent steps within the approved set. Freeze on any conflict. Require a new decision for retagging, yanking, replacement or version changes. Restore stopped data only from a verified compatible backup.

## Local evidence

Uncommitted Apple Silicon rehearsal on Darwin 25.1.0 with Rust 1.96 and Binstall 1.25.3 produced archive SHA-256 55b39790d43a6f4f99a128570a3b2fc3ec20383613f769beb1ff0df0d1f82614. This predates final documentation and is ineligible for release. The sandbox denied a loopback bind. Retrying installation from the same archive succeeded in 1.47 seconds including hash checks. Installed smoke tests covered conflict, Ctrl+C, restart and same-version stopped restore. Both browser sizes exercised the synthetic oracle, replay, ZIP and mock admission. Queue, full build time, cache, cost, previous-version compatibility and independent timing are unknown. No owner acceptance, promotion approval, public validation or release claim.
