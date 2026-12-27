import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import vm from "node:vm";
import * as property from "./properties.mjs";

const html = readFileSync(new URL("./counter.html", import.meta.url), "utf8");
const mutant = html.replace("(Number(output.value) + 1) % 4", "Number(output.value) + 1");
assert.notEqual(mutant, html, "the counter expression changed");

function exercise(page) {
  const elements = { count: { value: "0" }, advance: {} };
  const script = page.match(/<script>([\s\S]+?)<\/script>/)[1];
  vm.runInNewContext(script, { document: { getElementById: id => elements[id] } });
  let before = { count: elements.count.value };
  for (let click = 1; click <= 8; click++) {
    elements.advance.onclick();
    const after = { count: elements.count.value, action: "advance" };
    if (!property.bounded(after)) return "bounded@" + click;
    if (!property.advances(before, after)) return "advances@" + click;
    before = after;
  }
  return "ok";
}

assert.equal(exercise(html), "ok");
assert.equal(exercise(mutant), "bounded@4");
assert.equal(exercise(html.replace("(Number(output.value) + 1) % 4", "0")), "advances@1");
assert.equal(property.noUncaughtError({ exceptions: 0 }), true);
assert.equal(property.noUncaughtError({ exceptions: 1 }), false);
assert.equal(property.noHttp5xx({ statuses: [200, 404, 499, 600] }), true);
for (const code of [500, 503, 599]) assert.equal(property.noHttp5xx({ statuses: [200, code] }), false);
for (const count of ["", "-1", "NaN", "1.5", "4"]) assert.equal(property.bounded({ count }), false);

if (process.argv[2]) writeFileSync(process.argv[2], mutant, { flag: "wx" });
console.log("PASS: eight clicks, overflow at click 4, stuck at click 1, exceptions and HTTP status boundaries");
