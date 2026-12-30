# Regentic PR 11 independent technical walkthrough

The candidate source at 60f0ac66bf266d8db66905c67a68bb23a2709f5f matched the clean checkout. A second git archive reproduced its SHA-256. Offline locked installation into an empty prefix built version 0.1.1 for darwin arm64. [Receipt](receipt.json) binds the source archive, installed executable and both reports. This is a source install. No signed release or bit-reproducible binary claim.

## R1-A02 · PASS on the local invoice path

[Owner recording](run-nTzQtv/owner.webm) and [reviewer recording](run-nTzQtv/reviewer.webm) show separate Chrome profiles on 127.0.0.1 port 4173. The harness hid the invitation status during credential transfer, sent no workspace tokens to logs and asserted the self-approval denial in the page. The synthetic Harbour Fleet Parts policy used three custom IDs, separate reviewer approval, CLI evidence upload, browser assessment, a manual decision and CLI report retrieval. The UI JSON export matched each CLI report. The sole stored invoice project matched CLI status after restart with two immutable history entries. [Timeline](run-nTzQtv/timeline.ndjson) lists API status, project version, history digests, stops and restarts. Isolated synthetic data and local credentials remain local.

## R1-A05 · scope of the comparison

[Compare runs](run-nTzQtv/06-compare.png) shows a £2,175 invoice against £2,140 then £2,200. Only the amount finding changed from FAIL to PASS. Previous approval became stale. The evidence digest stayed constant. UI text and JSON omitted the source note and rationale. Original CLI replay matched report one byte for byte. Separate disposable stores with modified evidence amount or sealed finding were both rejected. The original project remained untouched.

**BLOCKED on true reordering.** The UI supports one invoice per run with three fixed rule slots. [Second recording](run-AuHPA2/owner.webm) demonstrates a separate comparison defect. In run 2, rotate the existing IDs from LIMIT, CONSENT, NOTE to NOTE, LIMIT, CONSENT using their full HBR-prefixed names. Keep identical evidence and a FAIL specialist decision and raise the ceiling as before. [Comparison](run-AuHPA2/06-compare.png) incorrectly says consent changed from Fail to Pass and the delivery note changed from Pass to Fail. Consent passed twice and the note failed twice. The backend binds rule kinds to slot position. The comparison joins by ID but labels each row by its latest position (ui/review.js lines 744–758). Rotating IDs reassigns meanings. This test cannot substitute for true multi-case reordering. Preserve stable rule identity independently of order and flag reassigned IDs as changed definitions.

## R1-A07 · local checks passed, overall BLOCKED

The separate [functional suite](functional.log) passed the seven-case regression (2 PASS, 1 FAIL, 4 INSUFFICIENT_EVIDENCE), mobile and desktop Chrome at widths 390 and 1440, CLI, API, restart and restore. [Security checks](security.log) passed including the regulation and repository tests sourced under the supported harness. Initial standalone runs of those two shell fragments lacked their parent shell functions and are excluded. All 13 Rust tests passed. The installed browser walkthrough took about 11 seconds of automation. Human walkthrough duration remains unmeasured. The full mandatory matrix remains open. No human UX decision, integration, publication, owner acceptance or release authorization.

## Reproduction

Use a fresh directory under the same qualification prefix with source.tar, run.sh, suites.sh, swap.sh, walk.cjs, reorder.cjs. The browser scripts use Chrome and the sibling Linux runtime project's Playwright Core. Commands from that directory are

    w=$PWD
    mkdir source tmp
    tar xf source.tar -C source
    export TMPDIR="$w/tmp" WORK="$w" CARGO_TARGET_DIR="$w/target"
    (cd source && cargo install --offline --locked --path . --root "$w/install" --target-dir "$w/target")
    (cd source && cargo test --frozen && sh forgegentic.verify/security.sh)
    bash run.sh
    bash suites.sh
    bash swap.sh

Each run creates an isolated workspace. The first sandbox attempt was denied loopback binding. A subsequent test-only CSS mask was rejected by CSP. The completed browser runs used a hidden status field during invitation transfer and the shipping CSP. Run node receipts.cjs against the recorded primary trial to recheck identity and report digests.
