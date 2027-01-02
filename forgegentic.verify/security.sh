#!/bin/sh
. forgegentic.verify/common.sh
setup
jq 'del(.rights)' fixtures/policy.json >"$tmp/missing"
printf '{' >"$tmp/corrupt"
for name in missing corrupt; do
  reject import "$tmp/$name" scope team
  grep -F "$tmp/$name" "$tmp/error"
done
grep EOF "$tmp/error"
run export >"$tmp/state"
jq -e '.sources==[] and (has("keys") or has("owner_key") | not)' "$tmp/state"
run import fixtures/policy.json scope team
REG_TOKEN="$reviewer" reject designate other auditor records
export REG_TOKEN="$owner"
reject approve SYNTHETIC-POLICY 1 SYN-RET@1 sam yes yes
REG_TOKEN="$reviewer" reject catalogue SYNTHETIC-POLICY 1 SYN-RET@1 sam yes yes
reject use SYNTHETIC-POLICY 1 SYN-RET@1
echo "R1-D and authorisation checks passed"
assessment_setup
reject review-target "$policy" 1 SYN-RET@1 retention retention-days "$snapshot" v1 sam forged
pin=$(bind_target 1 SYN-RET@1 retention retention-days)
for op in export assess replay-target use; do
  case "$op" in
    export) set -- ;;
    use) set -- "$policy" 1 SYN-RET@1 ;;
    *) set -- "$pin" "$snapshot" ;;
  esac
  REG_TOKEN=unrelated reject "$op" "$@"
  test ! -s "$tmp/out"
  grep -qx unauthorised "$tmp/error"
done
REG_TOKEN="$reviewer" run assess "$pin" "$snapshot" | jq -e '.results[0].verdict=="PASS"'
export REG_TOKEN="$owner"
blocked() {
  run assess "$@" >"$tmp/result"
  jq -e '.verdict=="BLOCKED" and (has("results")|not)' "$tmp/result"
}
blocked unknown "$snapshot"
blocked "$pin" fixtures/policy.json
cp "$project/project.json" "$tmp/original"
for change in '.sources[0].controls[0].state="DRAFT"' 'del(.sources[0].controls[0])' 'del(.targets)'; do
  jq "$change" "$tmp/original" >"$project/project.json"
  blocked "$pin" "$snapshot"
done
echo "R2-E passed"
. forgegentic.verify/web.sh
. forgegentic.verify/regulation.sh
. forgegentic.verify/repository.sh
cargo test --frozen --bin regentic studio_permissions
node forgegentic.verify/distribution.mjs
cargo test --frozen --bin regentic invoice_permissions_and_replay
if [ "$(uname -s)" = Linux ]; then
  # Corrupt a private copy, never the shared runtime.
  component=$(awk '/\/libexec\/fastgentic\/sqlite.wasm$/ {print $2;exit}' /opt/cache.sha256)
  cp "$component" "$tmp/component"
  printf '%s  %s\n' "$(jq -er '.["sqlite.wasm"]' /opt/runtime.json)" "$tmp/component" >"$tmp/check"
  sha256sum -c "$tmp/check"
  printf x >>"$tmp/component"
  if sha256sum -c "$tmp/check"; then exit 1; fi
  echo "Modified runtime component rejected"
fi
cargo test --frozen --bin regentic studio::pilot::tests::source_permissions -- --exact
project="$tmp/rights"
setup
for deny in '.expires=0' '.revoked=true'; do
 jq "$deny" fixtures/source.json >"$tmp/invalid"
 reject ingest "$tmp/invalid" "$tmp/absent"
 grep -F 'processing rights' "$tmp/error"
done
jq '.origin="https://invalid.example/source"' fixtures/source.json >"$tmp/invalid"
REGENTIC_ALLOWED_SOURCE='' reject ingest "$tmp/invalid" --fetch
grep -F 'not allowlisted' "$tmp/error"
cargo test --frozen --bin regentic studio::evidence::tests::repository_boundaries -- --exact >"$tmp/repository-boundaries"
grep -F '1 passed' "$tmp/repository-boundaries"
