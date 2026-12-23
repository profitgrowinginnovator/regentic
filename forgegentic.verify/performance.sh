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
