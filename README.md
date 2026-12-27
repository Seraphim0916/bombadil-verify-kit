# Bombadil Verify Kit

Start with a four-state counter. A click increments 0 → 1 → 2 → 3, then resets
to 0. A broken implementation allows 4. The kit checks both what the browser
shows and whether a recorded sequence follows the transition rules.

| Command | Prerequisites | Evidence of success |
| --- | --- | --- |
| `./smoke.sh` | Node.js 20+ | Exercises the actual fixture script in a small DOM stub, rejects two UI mutants and checks JSONL translation and negative traces. |
| `./run-headless.sh` | Node.js, Bash, Bombadil 0.9.0 and local Chrome | A full cycle without violations and a decoded overflow counterexample at 4. |
| `./trace-to-tla/run-tlc.sh` | Node.js and a local `tlc` command | TLC accepts the original and reports a violation of `Conforms` for the mutation. |

There is no install step for the offline smoke test. It runs the predicates
directly. The other two commands exercise the real browser and model checker.
They print separate evidence directories under `TMPDIR`. Set it to an existing
absolute path to choose where traces and model-checking output go.

## Browser properties

[The spec](web/spec.ts) drives a local HTML file through a named action.
Linear temporal logic (LTL) properties check for uncaught exceptions, HTTP
5xx responses, counts outside 0–3 and clicks that fail to advance the state.
The HTTP check covers statuses exposed by the browser's navigation and resource
timing entries. The file fixture makes no HTTP requests. The smoke test injects
synthetic statuses to check both sides of the interval. Unobservable or opaque
responses need separate instrumentation in a real app.

[The mutation runner](web/mutations.mjs) removes the modulo operation in a
copy of the page. The headless runner requires the expected exit status,
violation name, actual value and action coverage. A crash or missing trace fails.

## Trace conformance

Each JSONL line contains exactly `seq` (starting at 1), `event` and `count`.
Start at zero with `open`. An `add` increments the count, a `reset` is legal
only at three and a final `finish` preserves the last count. Try the sample
from the repository root.

```sh
node trace-to-tla/trace.mjs sample | node trace-to-tla/trace.mjs check -
node trace-to-tla/trace.mjs mutate trace-to-tla/sample.jsonl | node trace-to-tla/trace.mjs check -
```

The second command must return 2 at row 2. Jumping from 0 to 3 stays in range
but violates the transition rule. The [TLA+ model](trace-to-tla/TraceCheck.tla)
walks the observed sequence one row at a time. A finite terminal state is
intentional. The invariant requires a final finish event. This establishes
conformance for the supplied trace only.

To check a real recording, copy `TraceCheck.tla` and `TraceCheck.cfg` into an
empty directory, generate `Observed.tla` there with
`node trace-to-tla/trace.mjs tla recording.jsonl > /path/to/check/Observed.tla`,
then run `tlc -workers 1 -config TraceCheck.cfg TraceCheck.tla` in that directory.
Adapt both the executable checker and the model when changing the event schema.
The bundled sample is generated independently of browser exploration.

Use the [verification skill template](skills/verify-app/SKILL.md) to record a
repeatable workflow for your app. Licensed under [MIT](LICENSE).
