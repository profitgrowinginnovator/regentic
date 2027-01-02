#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
export WORK="${WORK:-/work}"
export REGENTIC_HOME="${REGENTIC_HOME:-$WORK/regentic-studio}"
. forgegentic.verify/common.sh
exec "$bin" serve
