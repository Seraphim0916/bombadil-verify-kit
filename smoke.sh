#!/bin/sh
set -eu
cd "$(dirname "$0")"
node web/mutations.mjs
node --input-type=module <<'JS'
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
function run(op, input, expected = 0) {
  const args = ["trace-to-tla/trace.mjs", op];
  if (input !== undefined) args.push("-");
  const { status, stdout, stderr } = spawnSync(process.execPath, args, { input, encoding: "utf8" });
  assert.equal(status, expected, stderr);
  return stdout + stderr;
}
const good = run("sample");
assert.equal(readFileSync("trace-to-tla/sample.jsonl", "utf8"), good);
assert.match(run("check", good), /Conforms: 6 states/);
assert.equal(run("tla", good), readFileSync("trace-to-tla/Observed.tla", "utf8"));
const bad = run("mutate", good);
assert.match(run("check", bad, 2), /Conforms violated at row 2/);
assert.notEqual(run("tla", bad), run("tla", good));
const rows = good.trim().split("\n");
run("check", rows.slice(0,-1).join("\n"), 2);
run("check", good.replace('"seq":3', '"seq":7'), 2);
run("check", good.replace('"count":3', '"count":4'), 2);
run("tla", good.replace('"open"', '"unknown"'), 1);
run("tla", "", 1);
console.log("PASS: sample, TLA+ translation, illegal transition, truncation, bounds, sequence and schema checks");
JS
