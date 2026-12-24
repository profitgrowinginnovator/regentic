FROM node:22-bookworm AS node
FROM rust:1.96-bookworm
RUN apt-get update && apt-get install -y git curl jq coreutils tar chromium openssl zip unzip && rm -rf /var/lib/apt/lists/*
COPY --from=node /usr/local/ /usr/local/
RUN npm install --prefix /opt/ux playwright-core@1.55.0 && chmod -R a+rX /opt/ux && head --version && timeout --version
WORKDIR /opt/deps
COPY Cargo.toml Cargo.lock ./
RUN mkdir src && touch src/main.rs && cargo vendor --locked /opt/vendor > /opt/config.toml && chmod -R a+rX /opt/vendor /opt/config.toml
