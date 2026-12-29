# Studio acceptance and verification

The recorded design approval covers revision 3. The approved HTML SHA-256 is `e459de333ec1f2577169644aa53de7ffb9aa12b441233d9374560deba36c5fdb`. The source manifest SHA-256 is `d390d34166b22b44e1dfda3c99a8d8bf3ee44873388cadf42e897c6e82e99213`. The manifest pins the 22 screen references. No attached script runs in Studio.

The regression baseline is [PR 6](https://github.com/profitgrowinginnovator/regentic/pull/6) at `bcd23bbd4324fa69a08de62741953f1664fc4494`. The seven-record fixture is the first four retention rows and first three approvals from the existing regression setup. Its SHA-256 is `7ecfafe018c687a16f2d7bc3581c6ff455d563ccde8301916260a1c5c306da53`. The policy files have SHA-256 values `de474036395e5a95c04bd63f4d5ba76c100923be07515e29a32970a384656856` and `fb5a6c1dda2d7c8fd75e9c8066942c9064f5ec9cc2c8a470a74c6be0d56de811`.

## Cases at 2026-12-01 12:00 UTC

| Record | 30 days | 20 days |
| --- | --- | --- |
| timely-25 | Pass | Fail |
| late-31 | Fail | Fail |
| missing-31 | Insufficient | Insufficient |
| stale-25 | Insufficient | Insufficient |
| matching-prior | Pass | Pass |
| missing | Insufficient | Insufficient |
| different-release | Insufficient | Insufficient |

## Test matrix

Run the shell suites from the checkout root in the prepared image. They use frozen Cargo dependencies and writable build storage under `/work`. On a development machine set `WORK` to a writable directory, `CHROME` to the browser executable and `PW_CORE` to the Playwright Core module.

| User story | Acceptance and evidence |
| --- | --- |
| A first-time user can start and inspect a release | `sh forgegentic.verify/functional.sh` launches the real executable. Browser assertions at 390×844 and 1440×1000 check focus, overflow, unconfirmed scope recovery, all six counts, filters and findings. |
| An author can import requirements safely | The browser rejects unsupported file types and absent permission, previews a catalogue, submits a draft and checks rejection and approval in a separate profile. Approved customer evidence produces manual review. |
| An independent reviewer can approve exact changes | `sh forgegentic.verify/code.sh` runs Rust tests including the seven-case oracle. `sh forgegentic.verify/security.sh` checks self-approval, wrong digests, invitation reuse, unapproved downloads, unauthorised exports, altered reports and legacy trust boundaries. |
| A manager can compare and replay reports | Functional tests verify revision counts, offline JSON replay, ZIP integrity and retained criteria, plus admission and denial with a changed artifact. |
| The operator can repeat checks offline | `sh forgegentic.verify/performance.sh` enforces 30 seconds per measured workload including 250 CLI evaluations, 50 imports, 50 admissions and both Studio revisions. |
| A reviewer can inspect the installed interface | `sh forgegentic.verify/ux.sh` builds and serves the embedded product in the foreground. Functional screenshots go under the build directory in `studio-screens`. |

Independent pre-build confirmation, independent timed usability, exhaustive visual comparison, platform installation, isolated Forgegentic import and release approval remain external review items. Record the designated reviewer, versions, hardware, elapsed installation and walkthrough times, costs, interventions, failures and owner decisions separately. Do not treat automated local checks as independent acceptance.

## Implementation checks

The macOS ARM64 source installation into an isolated Cargo prefix took 29 seconds with dependencies cached. The installed executable passed automated Chrome journeys at both sizes and recovered seven findings after a process restart. The mobile test holds the workspace response until the shell is present, checks navigation is unavailable during loading, and verifies focus when opening and closing it. This guards against the initial heading taking focus from an already usable control.

The Debian ARM64 dependency image ran all four suites as uid 1000 without network access, with the source mounted read-only. Node 22.24.0 and Chromium 156.0.8078.159 ran the browser checks. Eight Rust tests passed. The observed counts matched the matrix, all measured workloads finished within 30 seconds, and the UX launcher passed a fresh 390-pixel run. These are implementation checks. A first-time independent human walkthrough has no recorded time or approval here.

## Approved screen pins

| Reference number | SHA-256 |
| --- | --- |
| 01 | `a5f410f04f8154eec065699b75a1ca0f7a6bb56a500d3481da08027984184751` |
| 02 | `798072b4021a97f418951c8b0d335cbe14421025006ab18556e8fbcb655c66b5` |
| 03 | `f76c09100d1cd1021cbc84e531827fcc9a545279a476b9b77f5fd3c298f1c065` |
| 04 | `d5de47982ed5b70d94f13dd814d57de8cbc925d870832f41e9759a556abe94ab` |
| 05 | `42c9d5a5c1bc4ea7acc8a808bac41859323bb6d1d2965296ce75667a3dd0c969` |
| 06 | `4c03cdbf05bdbdd40f40df80ff47b7fca3584528f45aff9cc51a4baac696948f` |
| 07 | `b35ec7f195beb3d463b7394745878cc2b51d5f9f9c5942ff19308ca5692104e8` |
| 08 | `1b697fee11ea2cc39e65f366887ff5de281ded5bef7619a6c31f39e9bbed2b86` |
| 09 | `a05c3f408358e4b4a32c466eecef20cbd8e67be42dc46301522ac6c5835e8d16` |
| 10 | `bc3d5f20932016c0d9e6a03c740e10769031fb9833a7b542c8f070644873a7ea` |
| 11 | `38e8631d293dad632bb023d9ea1c96631b0a30d658366bb4452f68701abfadad` |
| 12 | `bcbd4b72ea5c4b16e48ded075e1ab61a1c180fab3f793363260e7727782a13ce` |
| 13 | `6ee8427e995593ade220dc74b87da7a8cc605b44114c937a2e49e04bfef4e036` |
| 14 | `e5f363390f8cba28f4a7c645dbef64330024531147cdf6e2537434c2cc568124` |
| 15 | `d7f562a199bb652aac8c302dbba0da16a6ab406c360cd3219597d09bcdf1cd6e` |
| 16 | `8630b7d0d4d87586fa991907775a90e872a753c2bcbff7b661ff645a91658e5a` |
| 17 | `123f1d0d0a569296acc601f566f7d7d97e17d981e6333f899f698a2b45b53b26` |
| 18 | `f444a748c0d6fe43e54cc165150dcd7a32bc9ab72e14662f61c86526fdaefd1e` |
| 19 | `f6cdc3c787d05cdf4a2176c02adb7cc4366f45c650e920f7c6ee39eb746e9f52` |
| 20 | `410cfcc83f343e4fd56aecbbefc50c7b30430c1ea2b779d1a8ccd3e43d0c1f19` |
| 21 | `9cfcc77b166282377e0e29b807a2ef3fea669799cbd72acea9a946e49655debe` |
| 22 | `dee6e8b41f4404dc50702da32774c554f3e914bebaff703c73283c4f43ab357f` |

## Distribution stories

- As an analyst I can start and recover Studio. Run `sh forgegentic.verify/functional.sh` for both browser widths, exact revision counts, replay and ZIP, then installed-version parity, conflicting launch, foreign origin rejection, SIGINT and stopped-copy restart. Independently time a new reader following only README through report download. Record interventions and require at most 300 seconds.
- As a reviewer I can check the guides. Run `sh forgegentic.verify/code.sh` for frozen tests, syntax, links, screenshot sizes and SHA-256. Compare every capture with an installed build, including keyboard focus and Escape. Reject sensitive or stale views.
- As a maintainer I can check trust boundaries with `sh forgegentic.verify/security.sh` and workload limits with `sh forgegentic.verify/performance.sh`. Each timed group has a 30-second ceiling, including 250 evaluations and the seven-case oracle on both revisions.
- Follow the [release checklist](docs/release.md) for separate native, permission, interruption and public checks. Run `cargo package --frozen`, unpack the crate outside the checkout, run `cargo test --frozen` and `cargo build --frozen` there and invoke `node forgegentic.verify/launch.mjs PATH_TO_BINARY` from the original checkout. Verify the licence and embedded assets before distribution.
- As a first-time reviewer I can install both native tools without choosing a target. Run `sh forgegentic.verify/code.sh` to check six targets, Windows ZIP overrides, rejection of an ARM64 PE as x64, a missing Windows ARM64 package and a modified checksum. On each native host run `node tools/stage.mjs stage OUTPUT` to compare both hashes and require failed installation into an empty prefix when the archive is withheld. Follow the release checklist for independent archive inspection and both public installs.

## Invoice review development workflow

The invoice workspace opens at the root. The catalogue remains available through **Open Studio catalogue** at `/catalogue`. The catalogue screenshots above describe that existing workflow.

| User story | Observable acceptance check | Evidence command |
| --- | --- | --- |
| A policy owner needs to start locally and correct errors. | Use keyboard navigation at 390 and 1440 pixels. Blank names, invalid limits, owner approval and empty rationale must fail. Return a draft and request matching proof. | `sh forgegentic.verify/functional.sh` runs `review.mjs` and the catalogue tests. |
| A reviewer needs a separate browser profile. | Join with an invitation, approve a custom control, upload through the CLI and record a negative narrative decision. The generated boundary passes at equality and another subject's consent stays insufficient. | `node forgegentic.verify/review.mjs` against an isolated running Studio with WORK pointing at the parent of the Cargo target directory. |
| A specialist needs to compare and reproduce decisions. | Raise the limit and renew both approvals and the specialist decision. Check the changed finding, CLI digest, replay and both redacted previews. Reject altered evidence. | `sh forgegentic.verify/functional.sh` and `sh forgegentic.verify/security.sh` |
| A workspace owner wants to preserve legacy files. | Reject duplicate project identities, index revisions, migrate twice, restore original bytes and reject digest drift. | `cargo test --frozen --bin regentic archive_preserves_bytes_and_blocks_conflicts` |
| An operator needs bounded local checks. | Enforce the existing 30 second ceilings per workload including both seven-case revisions. | `sh forgegentic.verify/performance.sh` |

Run `sh forgegentic.verify/code.sh` for the frozen build, unit and integration tests and distribution checks. On Linux use the dependency image with writable /work and /tmp. Doctor checks the pinned Fastgentic tool digests offline. Native macOS installation, publisher signatures, independent acceptance and owner review require separate evidence.

### Limits of these checks

The new workflow uses the existing Studio access and file service. The local walkthrough keeps both test credentials in the same profile. Use distinct profiles to check handoff. Neither method establishes externally verified reviewer qualifications. Fastgentic runtime distribution verification does not establish signed application execution, durable flow recovery or SoRLa integration. Migration creates an indexed archive with downloadable originals. Restore reopens verified history read-only for the destination owner. It does not convert historical assessments into new runs. The invoice evaluator supports three mapped checks on one invoice per revision. Arbitrary policy compilation, protected replay against a hostile store, all seven independent acceptance cases and signed preview release qualification remain open.

### Offline storage and restart checks

Run `sh forgegentic.verify/suite.sh` once in a fresh offline Linux arm64 verifier as uid 1000. Mount source read-only, use writable build storage under `/work` and a separate executable 1 GiB tmpfs at `/tmp`. The script samples filesystem usage every 100 ms. The mount enforces the limit between samples. A nonzero phase exit fails the suite.

Only Fastgentic 0.5.4 receives the shared HOME. Check all cached files against the image manifest before reuse and after doctor. The security phase changes a private copy of sqlite.wasm and requires rejection. Each phase creates fresh project storage. Browser profiles and the server data directory are separate from the runtime cache. The launch test verifies the same invoice project ID after restart and restore and rejects an unrelated key.

The invoice browser test verifies both report exports, Escape on mobile, an altered replay input, matching proof requests and explicit separation of conflicting legacy IDs. The Rust boundary test checks consent expiry at the recorded assessment time. A stale consent record must leave the amount and specialist check unchanged. The independent browser entry point is `sh forgegentic.verify/ux.sh`.

### Review and access regressions

| User story | Required result | Test |
| --- | --- | --- |
| A reviewer changes scope or interpretation without replacing the source. | Approved revisions supersede the old target. Current assessment blocks, other controls remain usable and the original report still verifies against its snapshot. | `sh forgegentic.verify/functional.sh` runs `web.mjs`. |
| An owner compares revised invoices. | Swapping rule IDs is rejected before review. Restore the original IDs and raise the limit. Only the amount changes. The browser also exercises the comparison function with reversed findings and reordered cases. | `sh forgegentic.verify/functional.sh` runs `review.mjs` at both widths. |
| A project member reads a legacy project. | An unrelated token gets a nonzero exit and empty stdout for export, use, assessment and historical replay. A designated reviewer can assess. | `sh forgegentic.verify/security.sh` |

### R1-A01 recovery

As an owner I can reopen original projects after rollback without replacing files. Run `cargo test --frozen --bin regentic reopen_owner_history` to check that repeated restores preserve the backup and same-name destination project, reopen both original projects, reject writes and withhold history from the destination reviewer. Run `sh forgegentic.verify/functional.sh` to exercise keyboard recovery at 390 and 1440 pixels, reload and inspect the historical failure. The full offline command is `sh forgegentic.verify/suite.sh` with a dedicated 1 GiB temporary filesystem.
