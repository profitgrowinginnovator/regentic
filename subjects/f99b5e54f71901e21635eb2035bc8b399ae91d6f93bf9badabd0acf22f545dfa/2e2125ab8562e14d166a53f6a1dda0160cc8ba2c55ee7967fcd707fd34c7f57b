# R1 A01 independent restore retest

Commit 0c82c1b503beb46176900a732e9d5598d6f783f1 passed the tested restore, isolation and duplicate checks. Run `BOUND=13074 bash run.sh > repeat.ndjson 2>repeat.log` with the pinned local image and acceptance specification. The first run exited zero with zero harness errors. The offline container used generated test identities and a fresh debug build.

The synthetic duplicate ID required explicit separation. Two migrations preserved the originals. With real CLI and Studio records, three product API restores and two forced restarts retained exactly two recovered projects alongside the existing destination. Both recovered policy histories and the reviewed assessment matched the originals. No manual replacement of destination files was needed.

In Chromium after restart the owner opened Restored projects, selected the Studio workspace and expanded Historical run 1. The complete parsed run including findings matched the source object. Its SHA-256 was 68ecfa6fc07c8adf82ddd4b78f76cca0b738d2c1dc6acbe329af4f6106d0910c. The reviewer saw no restored history in a separate browser profile and could neither retrieve the archive nor restore it. Source credentials and an unrelated identity were rejected. An owner edit against a recovered index failed.

Recovery exposes read-only history. This test does not establish editable conversion or browser initiation of restore. See scratch/src/studio.rs lines 537–545, scratch/src/studio/invoice.rs lines 364–389 and scratch/ui/review.js lines 465–481.
