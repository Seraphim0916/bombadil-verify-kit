#!/bin/sh
set -eu
cd "$(dirname "$0")"
command -v tlc >/dev/null || { echo 'TLC is required on PATH' >&2; exit 1; }
out=$(mktemp -d "${TMPDIR:-/tmp}/trace-check.XXXXXXXX")
echo "Evidence in $out"
node trace.mjs sample > "$out/good.jsonl"
node trace.mjs mutate "$out/good.jsonl" > "$out/bad.jsonl"
for sample in good bad; do
  dir="$out/$sample"
  mkdir "$dir"
  cp TraceCheck.cfg TraceCheck.tla "$dir/"
  node trace.mjs tla "$out/$sample.jsonl" > "$dir/Observed.tla"
  rc=0
  (cd "$dir" && tlc -workers 1 -config TraceCheck.cfg TraceCheck.tla) > "$dir/result.txt" 2>&1 || rc=$?
  if [ "$sample" = good ]; then
    [ "$rc" = 0 ] && grep -F 'Model checking completed. No error has been found.' "$dir/result.txt" || exit 1
  else
    [ "$rc" != 0 ] && grep -F 'Invariant Conforms is violated' "$dir/result.txt" || exit 1
  fi
  grep 'states generated' "$dir/result.txt"
done
