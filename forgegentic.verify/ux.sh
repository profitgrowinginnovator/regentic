#!/bin/sh
. forgegentic.verify/common.sh
export REGENTIC_HOME="${REGENTIC_HOME:-${WORK:-/work}/regentic-studio}"
exec "$bin" serve
