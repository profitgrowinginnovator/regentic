#!/bin/sh
set -eu
peak_file=$(mktemp)
(
  peak=0
  while :; do
    used=$(df -B1 --output=used /tmp | tail -1)
    if [ "$used" -gt "$peak" ]; then
      peak=$used
      echo "$peak" > "$peak_file"
    fi
    sleep 0.1
  done
) &
monitor=$!
trap 'kill "$monitor" || true; echo "Sampled peak /tmp bytes: $(cat "$peak_file")"' EXIT
for phase in code functional security performance; do
  echo "Starting $phase"
  sh "forgegentic.verify/$phase.sh"
  kill -0 "$monitor"
  test "$(cat "$peak_file")" -le 1073741824
done
