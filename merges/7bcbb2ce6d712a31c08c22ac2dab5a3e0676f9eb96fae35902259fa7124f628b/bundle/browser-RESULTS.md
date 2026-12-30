# R1-A05 independent repair check

**Local technical PASS** for e227da0d375292d4f89a79b67a59f295bc5bb3a7 on Apple Silicon with Google Chrome 159.0.8154.113. I archived the clean detached accepted tree to a new scratch directory. Frozen Cargo build used zero debug info and incremental compilation disabled. See [binary and report hashes](receipt.json). This review provides no human UX, acceptance or publication decision.

1. Two separate owner and reviewer profiles ran each project using browser creation, policy and evidence approvals, CLI upload, assessment and a manual decision. [Reference](run-rarKUD/owner.webm) used HBR-736 at £2,075. [Regression](run-P05OOX/owner.webm) used HBR-735 at £2,175, with a failed manual decision and valid consent for both revisions. The ceiling rose from £2,140 to £2,200.
2. Repeating the former control ID rotation produced [HTTP 400](run-P05OOX/reassignment-denied.png). The CLI state before and after rejection was identical. Restoring the IDs and resubmitting marked earlier approval stale. The [actual UI comparison](run-P05OOX/06-compare.png) then identified only the amount changing from FAIL to PASS. Consent remained PASS and the note remained FAIL.
3. In the same live browser, the shipping compareCases function took both real project histories with the second revisions presented in each of six finding orders and both case orders. [All 12 checks](run-P05OOX/permutations.json) agreed with a separate identity join for all six findings per check. Each had one intended change. These are presentation permutations of authenticated data in memory. The product shows one invoice per project. There is no user-facing batch reorder claim.
4. Both JSON previews matched CLI reports. JSON and text omitted the synthetic private strings. Replay matched original report bytes after revision. Both runs survived restart. Four separate edits to disposable copies of evidence and findings were denied. See [API and CLI trace](run-P05OOX/timeline.ndjson) and [three invoice tests](unit.log).

## Reproduction

On fresh scratch under the same qualification root, archive the exact source to source/ and copy check.sh, run.sh, swap.sh, suites.sh, walk.cjs, reorder.cjs and verify.cjs. Use the sibling Playwright Core installation and Chrome on the local Mac. With port 4173 free run

    mkdir -p tmp install/bin
    export TMPDIR=$PWD/tmp CARGO_PROFILE_DEV_DEBUG=0 CARGO_INCREMENTAL=0 CARGO_TARGET_DIR=$PWD/target
    (cd source && cargo build --frozen && cargo test --frozen --bin regentic invoice)
    cp target/debug/regentic install/bin/
    bash check.sh
    node verify.cjs

The trace checker uses generated scratch paths. Keep synthetic workspace stores and local credentials private.

## Browser regression

The unmodified [functional suite](functional.log) exited 0. Both 390 and 1440 pixel tests reproduced the seven-case baseline, checked approval and invoice revision, rejected reassignment and exercised separate profiles with CLI upload. HTTP replay, regulation, repository, demo, serve and restore checks passed. Both custom runs also exited 0.
