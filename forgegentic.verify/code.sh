#!/bin/sh
. forgegentic.verify/common.sh
cargo test --frozen
node --check studio.mjs
node --check dashboard.js
node --check forgegentic.verify/signed.mjs
