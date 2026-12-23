set -eu
export CARGO_TARGET_DIR="${WORK:-/work}/target"
if [ -f /opt/config.toml ]; then
  export CARGO_HOME=$(mktemp -d)
  cp /opt/config.toml "$CARGO_HOME/config.toml"
fi
cargo build --frozen
bin="$CARGO_TARGET_DIR/debug/regentic"
tmp=$(mktemp -d)
project="$tmp/local"
run() { "$bin" "$project" "$@"; }
reject() {
  if run "$@" >"$tmp/out" 2>"$tmp/error"; then echo "unexpected success $1"; exit 1; fi
  cat "$tmp/error"
}
setup() {
  owner=$(run init owner)
  export REG_TOKEN="$owner"
  reviewer=$(run designate sam auditor retention)
}
