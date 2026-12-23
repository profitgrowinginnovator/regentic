# Reuse regression snapshot
snapshot="$tmp/snapshot"
jq '.retention |= .[:4] | .approvals |= .[:3]' "$snapshot" >"$tmp/seven"
# Use a new project to exercise import and approval through HTTP.
project="$tmp/web"
setup
export REG_BIN="$bin"
if [ "$(uname)" = Darwin ]; then
  echo "Native macOS in-process HTTP test"
  echo http://127.0.0.1:8181 >"$tmp/url"
else
node studio.mjs "$project" >"$tmp/url" &
pid=$!
trap 'kill "$pid" || true' EXIT
fi
node forgegentic.verify/web.mjs "$tmp" "$owner" "$reviewer"
