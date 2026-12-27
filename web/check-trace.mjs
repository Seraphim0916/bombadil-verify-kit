import assert from "node:assert/strict";
import { createInterface } from "node:readline";

const [, , kind, origin, rc] = process.argv;
const violations = new Set();
const counts = new Set();
let clicks = 0;
let overflow = false;
for await (const line of createInterface({ input: process.stdin })) {
  const m = JSON.parse(line).metadata;
  for (const v of m?.violations ?? []) violations.add(v.name);
  if (!m?.state) continue;
  assert.equal(m.state.url, origin);
  const state = m.snapshots?.find(s => typeof s.value?.count === "string")?.value;
  if (!state) continue;
  counts.add(state.count);
  if (state.action === "advance") clicks++;
  if (state.count === "4") overflow = true;
}
console.log(kind, { rc, clicks, counts: [...counts], violations: [...violations] });
assert.ok(clicks >= 4, "no complete cycle");
if (kind === "good") {
  assert.equal(rc, "0");
  assert.equal(violations.size, 0);
  assert.deepEqual(counts, new Set(["0", "1", "2", "3"]));
} else {
  assert.equal(rc, "2");
  assert.ok(overflow && violations.has("bounded"), "missing overflow counterexample");
  for (const v of violations) assert.ok(["advances", "bounded"].includes(v));
}
