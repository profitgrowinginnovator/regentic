# Independent R1 retest

Repaired snapshot `e227da0d375292d4f89a79b67a59f295bc5bb3a7`, Git tree `10ae1522bc965dda4d3f9e10f7cdd65e4333ddf6`. Both previous stale-binding and unauthorized CLI findings were resolved in the tested cases. Native backup restoration worked with operator file replacement. No owner, package, release or production decision is implied.

## Method

The accepted-tree HEAD and tree matched snapshot.json and the tracked working files matched HEAD. A Git archive was copied into this evidence directory before inspection and execution. Only that copy was built. Two sequential disposable Linux ARM64 containers used the same local image by digest, no network, no host mounts, unprivileged UID, read-only root, 760 MiB work storage and 128 MiB temporary storage. Both frozen offline Cargo builds produced identical executable hashes. The two tests use only throwaway data, ephemeral identities, loopback API calls and CLI invocations. No test credentials or synthetic project files are retained. The Git archive contains project source.

## Findings

- **A01.** Conflicting IDs were rejected before explicit separation. Two migrations were consistent, with unchanged original digests. The first run exercised logical CLI export. The native run supplied actual local project.json and Studio files, each with two revisions. The harness put the returned archive bytes back in the original file locations, restarted and reopened both. CLI sources and Studio projects matched, including the historical run. Restore alone leaves zero active projects in the destination. The implemented scope remains read-only archive plus operator-assisted rollback. There is no evidence here of conversion into a shared, editable destination schema.
- **A03.** At fresh bounds 44950 and 16564, 32 paired comparisons (64 assessments) matched for identical approved inputs across restart. CLI uploads and reports matched the amount and consent oracle, including invalid types, absent values, stale and mismatched consent. Missing and string policy limits were denied. The test uses the invoice predicates and Studio API. Browser usability and arbitrary predicate compilation were outside scope.
- **A04.** Narrative review recorded a separate actor, decision and rationale. Owner and unauthorized decisions were denied. The separate reviewed CLI exclusion yielded NOT_APPLICABLE. After either scope or interpretation change, current assessment of the previous pin was BLOCKED. Authorized replay was explicitly historical and stale, with the original PASS results intact. Changed bytes blocked replay. In the raw log, oldReportUnchanged compares the new current denial with the old live result. The historical replay row checks preservation.
- **A06.** In each run all six wrong or empty credential attempts across CLI export, assessment and historical replay were refused. Five Studio foreign/reviewer requests disclosed no data and left storage unchanged. Upload and assessment write failures retained identical store digests across restart. Exact committed requests were refused on repetition without duplicate changes. SIGKILL at temporary-file creation recovered version 3 and a retry reached 4 with one audit entry and no partial history. This tests state idempotence, not cached-response replay or hardware failure.

## Reproduction

The check script verifies retained observations. Supply SPEC pointing to the original R1 acceptance.json if the default installed location differs. Each runner verifies its hash before execution. Fresh IDs and timing vary.

```sh
shasum -a 256 -c SHA256SUMS
node check.mjs | cmp - findings.json
BOUND=44950 bash run.sh > repeat.ndjson 2> repeat.log
BOUND=16564 bash native.sh > repeat-native.ndjson 2> repeat-native.log
```
