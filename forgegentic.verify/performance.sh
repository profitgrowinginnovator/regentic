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
