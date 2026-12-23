#!/bin/sh
. forgegentic.verify/common.sh
setup
id=SYNTHETIC-POLICY
run import fixtures/policy.json records team
run export >"$tmp/state"
jq -e --rawfile raw fixtures/policy.json --arg digest "$(sha256sum fixtures/policy.json | cut -d' ' -f1)" '
.sources[0] | .original==$raw and .sha256==$digest and .policy_id=="SYNTHETIC-POLICY" and .revision=="1" and
([.controls[].rule]==($raw|fromjson|.controls)) and
([.controls[].rule.id]==["SYN-RET","SYN-APP"]) and all(.controls[];.state=="DRAFT" and .scope=="records")' "$tmp/state"
reject use "$id" 1 SYN-RET@1
reject use "$id" 1 SYN-APP@1
REG_TOKEN="$reviewer" run catalogue "$id" 1 SYN-RET@1,SYN-APP@1 sam reviewed sufficient
export REG_TOKEN="$owner"
run import fixtures/policy-v2.json records team
run export >"$tmp/state"
jq -e --rawfile v2 fixtures/policy-v2.json '
.sources | length==2 and .[0].controls[0].rule.days==30 and .[1].controls[0].rule.days==20 and .[1].original==$v2 and
all(.[0].controls[];.state=="APPROVED") and all(.[1].controls[];.state=="DRAFT") and .[1].approvals==[] and .[0].approvals[0].controls==["SYN-RET@1","SYN-APP@1"]' "$tmp/state"
reject use "$id" 2 SYN-RET@1
run revise "$id" 1 SYN-RET@1 records team manual "check dates" timestamps
reject use "$id" 1 SYN-RET@2
run use "$id" 1 SYN-APP@1 >"$tmp/use"
jq -e '.assessment=="REVIEW_REQUIRED"' "$tmp/use"
REG_TOKEN="$reviewer" run approve "$id" 1 SYN-RET@2 sam reviewed sufficient
run use "$id" 1 SYN-RET@2
echo "R1-A/B/C/E passed. R1-F blocked separately by missing official sample and processing rights."
