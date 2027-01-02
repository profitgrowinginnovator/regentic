FROM node:22-trixie AS node
FROM rust:1.96-trixie
RUN apt-get update && apt-get install -y git curl jq coreutils tar chromium openssl zip unzip && rm -rf /var/lib/apt/lists/*
COPY --from=node /usr/local/ /usr/local/
RUN npm install --prefix /opt/ux playwright-core@1.55.0 && chmod -R a+rX /opt/ux && node -e "if (parseInt(process.versions.node) < 22) process.exit(1)" && test -x /usr/bin/chromium && tar --version && head --version && timeout --version
WORKDIR /opt/deps
COPY Cargo.toml Cargo.lock ./
RUN mkdir src && touch src/main.rs && cargo vendor --locked /opt/vendor > /opt/config.toml && chmod -R a+rX /opt/vendor /opt/config.toml
ARG TARGETARCH
COPY forgegentic.verify/fastgentic.lock.json /opt/fastgentic.lock.json
RUN set -eu; case "$TARGETARCH" in arm64) cpu=aarch64;; amd64) cpu=x86_64;; *) exit 1;; esac; \
    triple="$cpu-unknown-linux-gnu"; asset=fastgentic-$triple; \
    jq -e --arg t "$triple" '.[$t]' /opt/fastgentic.lock.json > /opt/runtime.json; \
    for item in "$asset" "$asset.sig"; do \
      curl --retry 3 -fLsS "https://github.com/profitgrowinginnovator/fastgentic/releases/download/v0.5.4/$item" -o "$item"; \
      echo "$(jq -er --arg n "$item" '.[$n]' /opt/runtime.json)  $item" | sha256sum -c -; \
    done; install -m755 "$asset" /usr/local/bin/fastgentic
# Build a read-only manifest of the complete cache from the pinned distribution.
RUN --network=none set -eu; mkdir /tmp/fastgentic-home; \
    HOME=/tmp/fastgentic-home fastgentic doctor --json > /opt/doctor.json; \
    jq -e --slurpfile pins /opt/runtime.json '.tools as $t | ["fastgentic-host","fastgentic-compiler","sqlite.wasm","local.wasm"] | all(.[]; $t[.] == $pins[0][.])' /opt/doctor.json; \
    find /tmp/fastgentic-home/.cache/fastgentic -type f -exec sha256sum {} + > /opt/cache.sha256; \
    test -s /opt/cache.sha256; rm -rf /tmp/fastgentic-home
