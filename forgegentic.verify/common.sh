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

assessment_setup() {
  project="$tmp/assessment"
  setup
  policy=SYNTHETIC-POLICY
  snapshot="$tmp/snapshot"
  jq -n '
    def deletion($case;$start;$finish;$expiry):
      {case:$case,created:$start,deleted:$finish,evidence_valid_until:($expiry+"T12:00:00Z")};
    def release($case;$id;$match;$time):
      {case:$case,release_id:$id,released_at:"2026-11-26T10:00:00Z",
       approval:(if $match then {release_id:$match, reviewer:"synthetic-reviewer",approved_at:$time} else null end)};
    {fixture_scope:"synthetic-only", evaluation_at:"2026-12-01T12:00:00Z",
    retention:[
    deletion("timely-25";"2026-11-01";"2026-11-26";"2026-12-05"),
    deletion("late-31";"2026-10-01";"2026-11-01";"2026-12-05"),
    deletion("missing-31";"2026-10-31";null;"2026-12-05"),
    deletion("stale-25";"2026-10-01";"2026-10-26";"2026-11-30"),
    deletion("expiry";"2026-11-01";"2026-11-02";"2026-12-01")],
    approvals:[
    release("matching-prior";"REL-1";"REL-1";"2026-11-25T10:00:00Z"),
    release("missing";"REL-2";null;null),
    release("different-release";"REL-3";"REL-X";"2026-11-25T10:00:00Z"),
    release("equal";"A";"A";"2026-11-26T10:00:00Z"),
    release("after";"B";"B";"2026-11-26T10:00:01Z"),
    release("ambiguous";"C";"C";"unknown")]}
  ' >"$snapshot"
  run import fixtures/policy.json synthetic-only team
  run import fixtures/policy-v2.json synthetic-only team
  for revision in 1 2; do
    REG_TOKEN="$reviewer" run catalogue "$policy" "$revision" SYN-RET@1,SYN-APP@1 sam reviewed sufficient
  done
  export REG_TOKEN="$owner"
}
bind_target() {
  REG_TOKEN="$reviewer" run review-target "$policy" "$@" "$snapshot" v1 sam "synthetic benchmark only"
}
if [ "$(uname -s)" = Linux ]; then
  mkdir -p -m 700 /tmp/fastgentic-home
  if [ -d /tmp/fastgentic-home/.cache/fastgentic ]; then
    sha256sum --quiet -c /opt/cache.sha256
  fi
  HOME=/tmp/fastgentic-home fastgentic doctor --json > "$tmp/doctor.json"
  sha256sum --quiet -c /opt/cache.sha256
  jq -e --slurpfile pins /opt/runtime.json '.tools as $tools |
    ["fastgentic-host","fastgentic-compiler","sqlite.wasm","local.wasm"] |
    all(.[]; ($tools[.] | type) == "string" and $tools[.] == $pins[0][.])' "$tmp/doctor.json"
fi
