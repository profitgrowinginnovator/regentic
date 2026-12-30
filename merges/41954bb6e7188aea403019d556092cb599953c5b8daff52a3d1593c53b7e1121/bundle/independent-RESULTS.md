# PR 14 independent R1 technical retest

A01, A03, A04 and A06 passed the tested scenarios for 0c82c1b503beb46176900a732e9d5598d6f783f1. No approval or publishing action. The archived HEAD of the specified worker tree matched the A01 archive byte for byte. The fresh offline build matched the A01 binary digest.

* A01 reused the exact-revision test at ../../recheck113. All six checksums verified. Its manifest SHA-256 is 6fd00ee926a4c2e8d0e837559ec7b7219aaad5a80538a73e4fbcfaeb1efc0931. On Dec 28 the harness ran 3.618 seconds. It exercised conflict resolution, repeated API restore, forced restarts, isolation and owner reopening of read-only historical findings in Chromium. No editable conversion tested.
* A03 passed 16 paired comparisons across restarts at limit 20587, including amount boundaries, malformed or missing data and consent variants. Both invalid policy limits were denied.
* A04 restricted manual decisions to the reviewer and retained actor and rationale. Exclusion returned NOT_APPLICABLE. Changed scope or interpretation blocked current use of an old binding. Explicit historical replay retained the original PASS marked stale. Altered bytes blocked replay.
* A06 denied six bad or empty CLI credentials and five Studio access attempts without disclosure or storage change. Two failed writes preserved the store. Repeated operations did not duplicate changes. After SIGKILL during a temporary-file write, version 4 was already durable, retry was refused and the audit delta was one. This run observed the committed side of interruption only.

On Dec 29 2026 UTC the fresh build and tests took 32.533 seconds from 08:45:07 to 08:45:40. Native tests took 3.936 seconds including 3.427 for A03, 0.179 for A04 including CLI access checks, and 0.330 for remaining A06. The initial sandbox attempt lacked Docker socket access and ran no tests. The successful retry used the same script and an offline read-only container.

## Evidence inventory

Safe local test evidence includes replay.log (pins), replay.time (exit and wall clock), replay.ndjson (synthetic events), findings.json (checked observations), check.mjs, native.mjs, run.sh and this report. SHA256SUMS also pins the local-only candidate.tar source archive. Keep native.log, native.ndjson and timing.log as local diagnostics for the initial sandbox denial. No service credentials or stores were exported.

Verify retained results and rerun from this directory with the pinned image and matching installed acceptance specification. SPEC can override its location.

```sh
shasum -a256 -c SHA256SUMS
(cd ../../recheck113 && shasum -a256 -c SHA256SUMS)
node check.mjs | diff - findings.json
BOUND=20587 bash run.sh > repeat.ndjson 2> repeat.log
```

The original successful command was `bash run.sh > replay.ndjson 2> replay.log`. Fresh identities, timing and the interruption commit point may differ.
