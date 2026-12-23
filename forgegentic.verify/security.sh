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
