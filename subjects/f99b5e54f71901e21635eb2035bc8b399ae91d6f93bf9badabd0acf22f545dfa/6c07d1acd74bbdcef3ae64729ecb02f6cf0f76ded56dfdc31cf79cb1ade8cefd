#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
umask 077
s=$HOME/.local/state/forgegentic/installed/studio
spec="${SPEC:-$s/acceptance/merges/c26af18ece8b06880aafdf2c6be02fbcb1f8498f04a5e8a48f132ee9f73f07d8/bundle/acceptance.json}"
revision=0c82c1b503beb46176900a732e9d5598d6f783f1
image=sha256:da4e76c216e990f9f6bb03c8accf6530ada2608264a57afb2e703256394933d5
archive(){ cat candidate.tar; }
test "$(archive |shasum -a 256|cut -c1-64)" = 7dcd5a9d0da62ec7759a657a43b6be5a04e4cbcbc28276d657b55e3bf7df11ce
test "$(shasum -a 256 "$spec"|cut -c1-64)" = d455e7eb051899797b6b2ffd51f24df70e95aec3b88f2fac095eb4497ecd8a6f
echo "$revision $image" >&2
archive | docker run --pull=never -i --rm --network none --read-only --user 65534:65534 --cap-drop ALL --security-opt no-new-privileges --pids-limit 512 --cpus 3 --shm-size 24m --memory 4g --tmpfs /work:exec,size=356m,mode=1777 --tmpfs /tmp:exec,size=94m,mode=1777 --env HOME=/tmp --env WORK=/work --env REGENTIC_HOME=/tmp/service --workdir /work --entrypoint /bin/sh "$image" -ec '
mkdir project
cd project
tar -xf -
export CARGO_PROFILE_DEV_DEBUG=0 CARGO_INCREMENTAL=0 CARGO_TARGET_DIR=/work/target CARGO_HOME=/tmp/cargo
mkdir "$CARGO_HOME"
if [ -f /opt/config.toml ]; then cp /opt/config.toml "$CARGO_HOME/config.toml"; fi
cargo build --frozen --offline --quiet --bin regentic
sha256sum /work/target/debug/regentic >&2
printf %s "$1" | base64 -d >/tmp/native.mjs
timeout 160 node /tmp/native.mjs "$2"
' sh "$(base64 < native.mjs|tr -d '\n')" "${BOUND:-}"
