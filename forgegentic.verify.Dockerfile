FROM rust:1.96-bookworm
RUN apt-get update && apt-get install -y git curl jq coreutils tar nodejs openssl zip unzip && rm -rf /var/lib/apt/lists/*
WORKDIR /opt/deps
COPY Cargo.toml Cargo.lock ./
RUN mkdir src && touch src/main.rs && cargo vendor --locked /opt/vendor > /opt/config.toml && chmod -R a+rX /opt/vendor /opt/config.toml
