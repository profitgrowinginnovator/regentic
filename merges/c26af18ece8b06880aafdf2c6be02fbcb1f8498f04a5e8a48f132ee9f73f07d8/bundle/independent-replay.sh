#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
umask 077
s=$HOME/.local/state/forgegentic/installed/studio
sourceDir="${R1_SOURCE:-$s/candidates/2fbfd3cf1fe220422c6c3e0193ac3fca88959cad239dddfb5eb81e11d4109ba8/attempt-4/source}"
spec="${SPEC:-$s/acceptance/merges/c26af18ece8b06880aafdf2c6be02fbcb1f8498f04a5e8a48f132ee9f73f07d8/bundle/acceptance.json}"
revision=60f0ac66bf266d8db66905c67a68bb23a2709f5f
image=sha256:da4e76c216e990f9f6bb03c8accf6530ada2608264a57afb2e703256394933d5
archive(){ git --no-replace-objects -C "$sourceDir" archive --format=tar "$revision"; }
test "$(archive |shasum -a 256|cut -c1-64)" = 186c321beae99a86d1f9c2ba1c227e1d15f3ce55b38ffcbc9fdba6b2b7883f4d
test "$(shasum -a 256 "$spec"|cut -c1-64)" = d455e7eb051899797b6b2ffd51f24df70e95aec3b88f2fac095eb4497ecd8a6f
echo "$revision $image" >&2
archive | docker run --pull=never -i --rm --network none --read-only --user 65534:65534 --cap-drop ALL --security-opt no-new-privileges --pids-limit 512 --cpus 3 --memory 4g --tmpfs /work:exec,size=3g,mode=1777 --tmpfs /tmp:exec,size=1g,mode=1777 --env HOME=/tmp --env WORK=/work --env REGENTIC_HOME=/tmp/service --workdir /work --entrypoint /bin/sh "$image" -ec '
mkdir project
cd project
tar -xf -
export CARGO_TARGET_DIR=/work/target CARGO_HOME=/tmp/cargo
mkdir "$CARGO_HOME"
if [ -f /opt/config.toml ]; then cp /opt/config.toml "$CARGO_HOME/config.toml"; fi
cargo build --frozen --offline --quiet --bin regentic
sha256sum /work/target/debug/regentic >&2
printf %s "$1" | base64 -d >/tmp/fresh.mjs
timeout 160 node /tmp/fresh.mjs "$2"
' sh "$(base64 < fresh.mjs|tr -d '\n')" "${BOUND:-}"
