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
node --check ui/review.js
node --check forgegentic.verify/review.mjs
node --check ui/sources.js
node --check forgegentic.verify/sources.mjs

node --check ui/evidence.js
node --check forgegentic.verify/evidence.mjs
