#!/bin/sh
set -eu
export REGENTIC_HOME=$(mktemp -d)
export HOME="$REGENTIC_HOME"
export REG_SCREENSHOTS="${WORK:-/work}/target/studio-screens"
"${WORK:-/work}/target/debug/regentic" serve &
studio_pid=$!
trap 'kill "$studio_pid" || true' EXIT
curl -fsS --retry 10 --retry-connrefused --retry-delay 1 http://127.0.0.1:4173/ -o /dev/null
kill -0 "$studio_pid"
for width in 390 1440; do
 node forgegentic.verify/browser.mjs "$width"
done
node forgegentic.verify/review.mjs
node forgegentic.verify/sources.mjs "${WORK:-/work}/target/debug/regentic"
node forgegentic.verify/evidence.mjs "${WORK:-/work}/target/debug/regentic"
