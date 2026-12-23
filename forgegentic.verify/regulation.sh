project="$tmp/regulation"
setup
manifest=fixtures/source.json
doc=fixtures/excerpt.txt
jq '.approved=false' "$manifest" >"$tmp/m"
reject ingest "$tmp/m" "$tmp/nonexistent"
grep 'not approved' "$tmp/error"
jq '.access="restricted"|.processing_rights=false' "$manifest" >"$tmp/m"
reject ingest "$tmp/m" "$tmp/nonexistent"
grep 'processing rights' "$tmp/error"
reject ingest "$manifest" fixtures/policy.json
REG_TOKEN="$reviewer" reject ingest "$manifest" "$doc"
export REG_TOKEN="$owner"
run export | jq -e '.sources==[]'
run ingest "$manifest" "$doc"
run export | jq -e --rawfile raw "$doc" --slurpfile m "$manifest" '.sources[0]|.original==$raw and .manifest==$m[0] and .sha256==$m[0].sha256 and (.controls[0]|.state=="DRAFT" and .applicability=="UNKNOWN" and .rule.obligation==$m[0].quote and .evidence_status=="UNAVAILABLE")'
export REG_TOKEN="$reviewer"
reject approve SCHEDULE 1 RET@1 sam yes yes
reject decide SCHEDULE 1 RET@1 sam APPROVED UNKNOWN pending
run decide SCHEDULE 1 RET@1 sam REJECTED UNKNOWN clarify
reject use SCHEDULE 1 RET@1
export REG_TOKEN="$owner"
run revise SCHEDULE 1 RET@1 synthetic-only owner manual "Review purpose annually" logs
export REG_TOKEN="$reviewer"
run decide SCHEDULE 1 RET@2 sam APPROVED YES scoped
reject review-target SCHEDULE 1 RET@2 retention retention-days "$snapshot" v1 sam automated
target=$(run review-target SCHEDULE 1 RET@2 retention manual "$snapshot" v1 sam scoped)
run assess "$target" "$snapshot" | jq -e '(.results|length)==5 and all(.results[];.verdict!="PASS") and .results[0].verdict=="MANUAL_REVIEW"'
export REG_TOKEN="$owner"
echo '{"catalog":{"metadata":{"version":"5.2.0"},"groups":[{"controls":[{"id":"sample","parts":[{"name":"statement","prose":"Review disposal"}]}]}]}}' >"$tmp/catalog"
jq --arg sha "$(sha256sum "$tmp/catalog"|cut -d' ' -f1)" '.format="oscal"|.policy_id="OTHER"|.revision="5.2.0"|.clause="sample"|.sha256=$sha|del(.quote)' "$manifest" >"$tmp/m"
run ingest "$tmp/m" "$tmp/catalog"
export REG_TOKEN="$reviewer"
run decide OTHER 5.2.0 RET@1 sam APPROVED YES scoped
reject review-target OTHER 5.2.0 RET@1 retention manual "$snapshot" v1 sam scoped
run map-evidence "$target" OTHER 5.2.0 RET@1 sam equivalent
dependent=$(run review-target OTHER 5.2.0 RET@1 retention manual "$snapshot" v1 sam scoped)
export REG_TOKEN="$owner"
echo 'Dispose promptly.' >"$tmp/new"
jq --arg sha "$(sha256sum "$tmp/new"|cut -d' ' -f1)" '.revision="2"|.sha256=$sha|.quote="Dispose promptly."' "$manifest" >"$tmp/m"
run ingest "$tmp/m" "$tmp/new"
run assess "$dependent" "$snapshot" | jq -e '.verdict=="BLOCKED" and (.basis|contains("STALE"))'
run assess "$target" "$snapshot" | jq -e '.verdict=="BLOCKED" and (.basis|contains("STALE"))'
run export | jq -e '.sources[0].controls[1].state=="APPROVED" and .sources[2].controls[0].state=="DRAFT" and .sources[1].controls[0].anchor.pointer=="/catalog/groups/0/controls/0/parts/0"'
echo "R5 synthetic import, review, mapping and amendment passed"
