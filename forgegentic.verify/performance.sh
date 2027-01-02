#!/bin/sh
. forgegentic.verify/common.sh
setup
start=$(date +%s)
i=1
while [ "$i" -le 50 ]; do
  jq --arg r "$i" '.revision=$r' fixtures/policy.json >"$tmp/input"
  run import "$tmp/input" records team
  i=$((i+1))
done
run export >"$tmp/state"
jq -e '(.sources|length)==50 and ([.sources[].controls[]]|length)==100' "$tmp/state"
elapsed=$(($(date +%s)-start))
echo "50 imports and export in $elapsed seconds (limit 30)"
test "$elapsed" -le 30
assessment_setup
pin=$(bind_target 1 SYN-RET@1 retention retention-days)
start=$(date +%s)
i=0
while [ "$i" -lt 50 ]; do
  run assess "$pin" "$snapshot" >"$tmp/result"
  jq -e '(.results|length)==5 and .results[0].verdict=="PASS"' "$tmp/result" >/dev/null
  i=$((i+1))
done
elapsed=$(($(date +%s)-start))
echo "250 evaluations including CLI and validation in $elapsed seconds (limit 30)"
test "$elapsed" -le 30
. forgegentic.verify/web.sh
start=$(date +%s)
i=0
while [ "$i" -lt 50 ]; do
  "$CARGO_TARGET_DIR/debug/admission" verify "$tmp/module" "$tmp/current-policy" "$tmp/historical.jwt" >"$tmp/decision"
  grep -qx ADMIT "$tmp/decision"
  i=$((i+1))
done
elapsed=$(($(date +%s)-start))
echo "50 offline JWT admissions in $elapsed seconds (limit 30)"
test "$elapsed" -le 30
project="$tmp/schedule"
setup
start=$(date +%s)
i=0
while [ "$i" -lt 50 ]; do
  jq --arg rev "$i" '.revision=$rev' fixtures/source.json >"$tmp/m"
  run ingest "$tmp/m" fixtures/excerpt.txt
  i=$((i+1))
done
run export | jq -e '(.sources|length)==50 and all(.sources[];.controls[0].state=="DRAFT")'
elapsed=$(($(date +%s)-start))
echo "50 pinned document imports and export in $elapsed seconds (limit 30)"
test "$elapsed" -le 30
project="$tmp/load6"
setup
repo_start=$(date +%s)
run repo snapshot load records fixtures/policy.json
run import fixtures/policy.json records team
REG_TOKEN="$reviewer" run catalogue SYNTHETIC-POLICY 1 SYN-RET@1,SYN-APP@1 sam ok sufficient
export REG_TOKEN="$owner"
run repo profile retention SYNTHETIC-POLICY 1 SYN-RET@1 json 3600 retention
i=0
digest=$(sha256sum fixtures/policy.json | cut -d' ' -f1)
while test "$i" -lt 50; do
 run repo import retention fixtures/policy.json "$digest" "$repo_start" "$((repo_start+600))" >/dev/null
 i=$((i+1))
done
run repo timeline | jq -e '[.[]|select(.action=="import")]|length==50'
elapsed=$(($(date +%s)-repo_start))
echo "50 repository imports with history in $elapsed seconds (limit 30)"
test "$elapsed" -le 30
start=$(date +%s)
cargo test --frozen --bin regentic studio_oracle
elapsed=$(($(date +%s)-start))
echo "Both Studio revisions with all seven verdicts in $elapsed seconds (limit 30)"
test "$elapsed" -le 30
start=$(date +%s)
cargo test --frozen --bin regentic studio::pilot::tests::selective_amendment -- --exact >"$tmp/pilot"
grep -F '1 passed' "$tmp/pilot"
elapsed=$(($(date +%s)-start))
echo "Source import, partial approvals, two reports, amendment and reassessment in $elapsed seconds (limit 10)"
test "$elapsed" -le 10
cargo test --frozen --bin regentic studio::evidence::tests::repository_workload -- --exact --nocapture >"$tmp/repository-workload"
cat "$tmp/repository-workload"
grep -F '1 passed' "$tmp/repository-workload"
