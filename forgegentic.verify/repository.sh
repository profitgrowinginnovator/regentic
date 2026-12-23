set -eu
repo(){ run repo "$@"; }
sha(){ sha256sum "$1" | cut -d' ' -f1; }
make_workspace(){
 project="$tmp/project-$1"
 setup
 specialist=$(run designate lee compliance repository)
 for rev in 1 2; do
   suffix=
   if test "$rev" = 2; then suffix=-v2; fi
   run import "fixtures/policy$suffix.json" synthetic-only team
   REG_TOKEN="$reviewer" run catalogue SYNTHETIC-POLICY "$rev" SYN-RET@1,SYN-APP@1 sam reviewed sufficient
 done
 export REG_TOKEN="$owner"
 repo snapshot "$1" synthetic-only "$tmp/$1.tar" >"$tmp/id"
 profile records json 1
}
profile(){ repo profile "$1" SYNTHETIC-POLICY "$3" SYN-RET@1 "$2" 3600 retention; }
collect(){ repo import "$1" "$tmp/proof6" "$(sha "$tmp/proof6")" "$now" "$((now+600))"; }
review(){
 ref=$(REG_TOKEN="$specialist" repo inspect lee | jq -er --arg slot "$1" '.results[]|select(.slot==$slot).reference')
 REG_TOKEN="$specialist" repo review lee "$1" "$ref" "$2" "$3" private-note
}
now=$(date +%s)
git init -q "$tmp/git"
for id in A B; do
 echo "$id" >"$tmp/git/name"
 git -C "$tmp/git" add name
 git -C "$tmp/git" -c user.name=test -c user.email=test@example.invalid commit -qm "$id"
 git -C "$tmp/git" archive HEAD >"$tmp/$id.tar"
 chmod 444 "$tmp/$id.tar"
done
make_workspace B
bid=$(jq -er .id "$tmp/id")
bowner=$owner
breviewer=$specialist
make_workspace A
a=$project
rev=$(sha "$tmp/A.tar")
echo '{"days":25,"secret":"private-value"}' >"$tmp/proof6"
collect records
review records PASS timely
repo show | jq -e --arg r "$rev" '.results[0]|.revision==$r and .project=="A" and .scope=="synthetic-only" and .status=="PASS"'
reject repo grant records "$bid" "$(sha "$tmp/B.tar")" artifact
grant=$(repo grant records "$bid" "$(sha "$tmp/B.tar")" shared|jq -er .)
project="$tmp/project-B"
export REG_TOKEN="$bowner"
specialist=$breviewer
reject repo reuse records "$a" bogus
repo reuse records "$a" "$grant"
repo show | jq -e '.results[0].status=="REVIEW_REQUIRED"'
review records PASS equivalent
rev=$(sha "$tmp/B.tar")
repo show | jq -e --arg r "$rev" '.results[0]|.project=="B" and .revision==$r and .scope=="synthetic-only" and .status=="PASS"'
for kind in cyclonedx slsa sarif junit yaml toml regentic; do
 profile "$kind" "$kind" 1
 case "$kind" in
 cyclonedx) echo '{"bomFormat":"CycloneDX","specVersion":"1.6","components":[{"type":"library","name":"demo"}]}' ;;
 slsa) echo '{"_type":"https://in-toto.io/Statement/v1","predicateType":"https://slsa.dev/provenance/v1","subject":[{"name":"B","digest":{"sha256":"'$rev'"}}],"predicate":{"buildDefinition":{"buildType":"https://example.org/build"},"runDetails":{"builder":{"id":"local"}}}}' ;;
 sarif) echo '{"version":"2.1.0","runs":[{"tool":{"driver":{"name":"review"}},"results":[]}]}' ;;
 junit) echo '<testsuite><testcase name="late"><failure/></testcase></testsuite>' ;;
 yaml) echo 'days: 25';;
 toml) echo 'days = 25';;
 regentic) cat "$snapshot";;
 esac >"$tmp/proof6"
 collect "$kind"
done
review cyclonedx UNSUPPORTED inventory-only
review slsa UNSUPPORTED build-only
review junit FAIL late
profile missing json 1
profile stale json 1
repo import stale "$tmp/proof6" "$(sha "$tmp/proof6")" "$((now-60))" "$now"
repo show | jq -e '.results|map({key:.slot,value:.})|from_entries|
 .missing.status=="UNAVAILABLE" and .stale.status=="STALE" and .sarif.status=="REVIEW_REQUIRED" and .junit.status=="FAIL" and .cyclonedx.status=="UNSUPPORTED" and .cyclonedx.details.rationale=="inventory-only" and .slsa.details.rationale=="build-only" and ([.[]|select(.status=="PASS")]|length)==1'
openssl genpkey -algorithm ED25519 >"$tmp/key6"
REG_TOKEN="$specialist" reject repo export <"$tmp/key6"
grep -q unauthorised "$tmp/error"
REG_TOKEN="$reviewer" reject repo review sam records bad PASS wrong wrong
export REG_TOKEN="$bowner"
reject repo import records "$tmp/proof6" bogus "$now" "$((now+60))"
run export | jq -e 'has("repository")|not'
repo export <"$tmp/key6" >"$tmp/report6"
node --input-type=module - "$tmp/report6" "$tmp/key6" <<'JS'
import {readFileSync as read} from 'node:fs'
import {verify,createPublicKey} from 'node:crypto'
import assert from 'node:assert/strict'
const raw=read(process.argv[2],'utf8'),{report,signature}=JSON.parse(raw)
assert(!/private-|details|lee/.test(raw))
const [h,p,s]=signature.split('.')
assert(verify(null,Buffer.from(h+'.'+p),createPublicKey(read(process.argv[3])),Buffer.from(s,'base64url')))
assert.deepEqual(JSON.parse(Buffer.from(p,'base64url')),report)
JS
profile junit junit 2
repo show | jq -e '.results|any(.slot=="junit" and .status=="UNAVAILABLE") and any(.slot=="records" and .status=="PASS")'
echo '{"days":31}' >"$tmp/proof6"
collect records
repo show | jq -e '.results|any(.slot=="records" and .status=="REVIEW_REQUIRED")'
repo snapshot B synthetic-only "$tmp/A.tar"
repo show | jq -e 'all(.results[];.status=="UNAVAILABLE" and .proposal=="review reassessment")'
repo timeline | jq -e 'any(.[].results[];.status=="PASS")'
test "$rev" = "$(sha "$tmp/B.tar")"
repo retain 2
repo timeline | jq -e 'length==2'
echo 'R6-A through E synthetic repository checks passed'
