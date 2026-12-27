import { readFileSync } from "node:fs";

const events = new Set(["open", "add", "reset", "finish"]);
function readTrace(file) {
  const lines = readFileSync(file === "-" ? 0 : file, "utf8").split(/\r?\n/);
  if (lines.at(-1) === "") lines.pop();
  if (!lines.length) throw Error("empty trace");
  return lines.map((line, index) => {
    const row = JSON.parse(line);
    if (!row || Object.keys(row).sort().join() !== "count,event,seq" ||
        !events.has(row.event) || !Number.isSafeInteger(row.seq) ||
        !Number.isSafeInteger(row.count)) throw Error("invalid row " + (index + 1));
    return row;
  });
}

function check(rows) {
  let expected = 0;
  for (const [index, row] of rows.entries()) {
    const last = index === rows.length - 1;
    const allowed = index === 0 ? "open" : last ? "finish" : expected === 3 ? "reset" : "add";
    if (row.event === "add") expected++;
    if (row.event === "reset") expected = 0;
    if (rows.length < 2 || row.seq !== index + 1 || row.event !== allowed ||
        row.count !== expected || expected < 0 || expected > 3) {
      console.error("Conforms violated at row " + (index + 1));
      return 2;
    }
  }
  console.log("Conforms: " + rows.length + " states");
  return 0;
}

function emit(rows) {
  for (const row of rows) console.log(JSON.stringify(row));
}

function moduleText(rows) {
  // Interpolate only validated integers and the four enumerated event names.
  const records = rows.map(({ seq, event, count }) =>
    '  [seq |-> ' + seq + ', event |-> "' + event + '", count |-> ' + count + ']');
  return ["---- MODULE Observed ----", "Trace == <<", records.join(",\n"), ">>", "===="].join("\n");
}

const [, , op, path] = process.argv;
switch (op) {
  case "sample":
    emit(["open", "add", "add", "add", "reset", "finish"].map((event, index) =>
      ({ seq: index + 1, event, count: index < 4 ? index : 0 })));
    break;
  case "mutate": {
    const rows = readTrace(path);
    const add = rows.find(row => row.event === "add");
    if (!add) throw Error("need an add event to mutate");
    add.count = 3; // A legal value but an illegal transition from zero.
    emit(rows);
    break;
  }
  case "check": process.exitCode = check(readTrace(path)); break;
  case "tla": console.log(moduleText(readTrace(path))); break;
  default: throw Error("usage: trace.mjs sample | mutate|check|tla <trace.jsonl>");
}
