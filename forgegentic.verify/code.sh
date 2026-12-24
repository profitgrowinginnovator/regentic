#!/bin/sh
. forgegentic.verify/common.sh
cargo test --frozen
node --check studio.mjs
node --check dashboard.js
node --check forgegentic.verify/signed.mjs
node --check ui/studio.js
node --check forgegentic.verify/browser.mjs
node --check tools/stage.mjs
node forgegentic.verify/distribution.mjs
