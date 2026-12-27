#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
out=$(mktemp -d "${TMPDIR:-/tmp}/counter-ui.XXXXXXXX")
echo "Evidence in $out"
node web/mutations.mjs "$out/bad.html"
mkdir "$out/home" "$out/tmp"
spec="$PWD/web/spec.ts"
for kind in good bad; do
  page="$PWD/web/counter.html"
  if [[ $kind == bad ]]; then page="$out/bad.html"; fi
  url=$(node -e 'console.log(require("node:url").pathToFileURL(process.argv[1]).href)' "$page")
  trace="$out/$kind.bin"
  rc=0
  (cd "$out" && env -i "PATH=$PATH" "HOME=$out/home" "CFFIXED_USER_HOME=$out/home" \
    "TMPDIR=$out/tmp" LANG=en_US.UTF-8 NO_COLOR=1 bombadil browser test --headless \
      --chrome-grant-permissions= --no-screenshots --time-limit 10s --exit-on-violation \
      --output-path "$trace" "$url" "$spec") > "$out/$kind.txt" 2>&1 || rc=$?
  [[ -s $trace ]] || { echo "No trace, inspect $out/$kind.txt" >&2; exit 1; }
  if [[ $kind == good ]]; then grep -q 'Test finished after time limit' "$out/$kind.txt"; fi
  bombadil trace --json "$trace" | node web/check-trace.mjs "$kind" "$url" "$rc"
done
