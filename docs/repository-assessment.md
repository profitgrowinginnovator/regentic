# Repository assessment

## First run

Run `regentic serve`, open [Studio](http://127.0.0.1:4173/) and choose **Start assessment**. Expand **View file manifest**. The pinned GitHub option reads a cached, reduced snapshot offline. To check original bytes, choose a local checkout or extract an archive first. Choose the five named files individually. The service checks every SHA-256 before parsing. A changed file blocks collection. Select the original file to recover. Never provide a secret or personal file.

**Collect evidence** saves the checkpoint. **Pause collection** and **Resume collection** preserve it across refreshes in the same browser profile. Run checks, then expand the findings. **Review exception** concerns the release job alone. The local exercise uses a synthetic reviewer. Enter only a non-sensitive reason. Other job permissions remain open. A live review needs a different authorised, qualified person from the policy owner.

For protection evidence, obtain an authenticated export of the applicable branch and tag rulesets with enforcement status, bypass list and review requirements, together with the exact pull request approval and release environment approval records. Record the repository, target, revision, reviewer identities and retrieval time. Refresh within 24 hours. An empty rules response or workflow declaration cannot establish approval.

**Export signed report** makes a local Ed25519 envelope. Use **Download signed report** or run `regentic repository-report WORKSPACE_ID` with the workspace identifier in **Reproduction record** under the same OS account. The JSON payload string is the exact signed UTF-8 message. The envelope contains SHA-256 and byte arrays for the signature and public key. Establish trust in that key separately. The export hashes the reason. The private checkpoint retains it. Back up the entire private workspace with Studio stopped and protect the signing key. Restore both together. A damaged checkpoint fails verification.

**Compare revisions** makes a disposable in-memory permission copy with two labelled synthetic changes. It cannot change the signed report or release anything.

## Baseline and limits

The source baseline is 4eea5f7f4b329f1758ec31cfc27d0eefc165f8aa, tree 91002d00b35d8a6ae17ef2d3dbcbb1f5e9f4f15f. The pre-existing local Regentic 0.1.1 executable had SHA-256 273f5f0d61cd3de9dfa4979ac2fa5acb3da9d859e914367260f0014d0c1d4889. The source builds 0.1.4. Installed Forgegentic reported 1.0.22 and Fastgentic reported 0.5.6. The Linux dependency image independently pins 0.5.4. Host version output alone establishes no signature or SDK qualification.

Studio uses the existing loopback service, origin checks, per-workspace key and serialized API actions. The legacy repository CLI, signed dispatch, policy, source, invoice and grant paths retain their own data formats. The new report CLI reads the same signed checkpoint as Studio. This feature currently covers a single sample run per browser workspace. Its source digest identifies the Rust checker implementation. It does not establish WASM admission.

The pinned manifest contains three workflow permission projections with original line positions and two engine Cargo descriptors represented by hashes and a lock count. The original files were checked against the GitHub tree using SHA-256 over the Git blob header and bytes. No original scripts are executed. Local file selection proves content equality only. It cannot attest a checkout's HEAD, archive provenance or link metadata. The cached snapshot cannot attest current protection, dependency inventory, scanner coverage or scoped tests.

## Acceptance and evidence

| Case | User outcome and executable check | Remaining independent evidence |
| --- | --- | --- |
| A00 | Existing users retain access to the source library, invoices and catalogue. Run all four suites. | Installed candidate and independent C01–C06 compatibility qualification |
| A01 | As an owner I can inspect the pin, recover from an unapproved revision and reject altered contents. Run the repository browser and boundary tests. | Full tracked pilot manifest, live Git and GitHub acquisition, archive provenance and independent resampling |
| A02 | As an analyst I can inspect YAML permissions and lock entries. The boundary test requires three writes and 82 entries. | Qualified isolated providers, test receipts, metadata, provenance, freshness, limits and timeout tests |
| A03 | As a reviewer I can compare two synthetic violations without changing the export. The browser test verifies the count and unchanged CLI envelope. | Independent seeded clone, known passing control and sealed expectations |
| A04 | Missing proof remains insufficient. The browser test verifies the protection gap and the local signature. | Independently reviewed signed profile and P3 checker admission, revocation, resume and rollback |
| A05 | Existing repository grant tests exercise denied access and reuse. | Scoped Rig mappings, human authority, renewal, retention and cross-project lifecycle for this profile |
| A06 | As a keyboard user I can pause, reopen, resume, correct an empty reason, export and compare at 320 and 1440 pixels. | Qualified human decision and installed end-to-end replay |
| A07 | Performance checks enforce under 60 seconds each for 20 and 100 cached file projections including report hashing. | Full snapshots, separate resource measurements, native signed install, restoration and independent walkthrough |

Run from the source root in the prepared Linux image.

- `sh forgegentic.verify/code.sh` runs frozen Rust tests, JavaScript syntax checks and distribution checks.
- `sh forgegentic.verify/functional.sh` runs the existing workflows and launches the actual Studio for Chromium. The repository test verifies focus, no horizontal overflow, recovery, Ed25519 signature, redaction and CLI equivalence.
- `sh forgegentic.verify/security.sh` includes `repository_boundaries` for changed bytes, wrong key, replay, invalid transitions and checkpoint alteration.
- `sh forgegentic.verify/performance.sh` runs `repository_workload` alongside existing benchmarks. Repeated cached projections measure parsing and report digest cost only.
- `sh forgegentic.verify/ux.sh` serves Studio in the foreground on loopback.

C01–C06 still require independent cross-surface identity and history, invoice boundary and consent, source rights and amendment, retrieval and dispatch, async lifecycle and trust, and migration and replay checks respectively. The existing regression fixtures cover only portions of those requirements. No release or owner acceptance follows from these developer checks.
