<div align="center">

# bombadil-verify-kit

<img src="docs/hero.png" alt="bombadil-verify-kit checks a four-state counter three ways: browser properties, a mutant that must fail, and a TLA+ trace check" width="820"/>

[![license](https://img.shields.io/badge/license-MIT-blue)](LICENSE)
[![node](https://img.shields.io/badge/node-20%2B-4c9aff)](smoke.sh)
[![bombadil](https://img.shields.io/badge/bombadil-0.9.0-4c9aff)](run-headless.sh)

**English** · [繁體中文](README.zh-TW.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · [한국어](README.ko.md)

</div>

## What is Bombadil Verify Kit?

A small, complete example of verifying a web UI with evidence. Start with a four-state counter. A click increments 0 → 1 → 2 → 3, then resets to 0. A broken implementation allows 4. The kit checks both what the browser shows and whether a recorded sequence follows the transition rules.

Use it as a template: swap in your own page, properties and event schema, and keep the same discipline of a passing run, a deliberate failure and a trace you can replay.

## Quick start (3 commands)

Run them from the repository root. Each one is independent.

| Command | Prerequisites | Evidence of success |
| --- | --- | --- |
| `./smoke.sh` | Node.js 20+ | Exercises the actual fixture script in a small DOM stub, rejects two UI mutants and checks JSONL translation and negative traces. |
| `./run-headless.sh` | Node.js, Bash, Bombadil 0.9.0 and local Chrome | A full cycle without violations and a decoded overflow counterexample at 4. |
| `./trace-to-tla/run-tlc.sh` | Node.js and a local `tlc` command | TLC accepts the original and reports a violation of `Conforms` for the mutation. |

- There is no install step for the offline smoke test. It runs the predicates directly.
- The other two commands exercise the real browser and model checker. They print separate evidence directories under `TMPDIR` (`Evidence in <dir>`). Set `TMPDIR` to an existing absolute path to choose where traces and model-checking output go.
- A passing smoke test ends with two `PASS:` lines, one from the mutation runner and one from the trace checks.

## Browser properties

[The spec](web/spec.ts) drives a local HTML file ([`web/counter.html`](web/counter.html)) through a named action, `press("advance")`. Four linear temporal logic (LTL) properties, defined in [`web/properties.mjs`](web/properties.mjs), run on every state:

| Property | What it requires |
| --- | --- |
| `noUncaughtError` | No uncaught exceptions |
| `noHttp5xx` | No HTTP status from 500 through 599 |
| `bounded` | The displayed count is a single digit from 0 to 3 |
| `advances` | After an `advance` click, the count is `(previous + 1) % 4` |

The HTTP check covers statuses exposed by the browser's navigation and resource timing entries. The file fixture makes no HTTP requests. The smoke test injects synthetic statuses to check both sides of the interval. Unobservable or opaque responses need separate instrumentation in a real app.

[The mutation runner](web/mutations.mjs) removes the modulo operation in a copy of the page, so the counter reaches 4. `run-headless.sh` runs Bombadil against the good page and the mutant:

```sh
bombadil browser test --headless --chrome-grant-permissions= --no-screenshots \
  --time-limit 10s --exit-on-violation --output-path "$trace" "$url" "$spec"
bombadil trace --json "$trace" | node web/check-trace.mjs "$kind" "$url" "$rc"
```

The headless runner requires the expected exit status (0 for the good page, 2 for the mutant), the violation name `bounded`, the actual value 4 and action coverage of at least four clicks. A crash or missing trace fails.

## Trace conformance

Each JSONL line contains exactly `seq` (starting at 1), `event` and `count`. Start at zero with `open`. An `add` increments the count, a `reset` is legal only at three and a final `finish` preserves the last count. Try the sample from the repository root.

```sh
node trace-to-tla/trace.mjs sample | node trace-to-tla/trace.mjs check -
node trace-to-tla/trace.mjs mutate trace-to-tla/sample.jsonl | node trace-to-tla/trace.mjs check -
```

The first command prints `Conforms: 6 states`. The second command must return 2 at row 2 (`Conforms violated at row 2`). Jumping from 0 to 3 stays in range but violates the transition rule.

`trace.mjs` has four operations:

| Operation | Effect |
| --- | --- |
| `sample` | Print the bundled six-row conforming trace |
| `mutate <trace.jsonl>` | Rewrite the first `add` so its count is 3: a legal value, an illegal transition |
| `check <trace.jsonl>` | Check every row; exit 0 on conformance, 2 on the first violation |
| `tla <trace.jsonl>` | Emit an `Observed` TLA+ module for the trace |

Pass `-` instead of a file to read standard input. A malformed row (unknown event, extra field, non-integer value) or an empty trace is an error with exit status 1.

The [TLA+ model](trace-to-tla/TraceCheck.tla) walks the observed sequence one row at a time. A finite terminal state is intentional. The invariant requires a final finish event. This establishes conformance for the supplied trace only.

### Check a real recording

1. Copy `TraceCheck.tla` and `TraceCheck.cfg` into an empty directory.
2. Generate `Observed.tla` there:

   ```sh
   node trace-to-tla/trace.mjs tla recording.jsonl > /path/to/check/Observed.tla
   ```

3. Run TLC in that directory:

   ```sh
   tlc -workers 1 -config TraceCheck.cfg TraceCheck.tla
   ```

Adapt both the executable checker and the model when changing the event schema. The bundled sample is generated independently of browser exploration.

## Use it for your own app

Use the [verification skill template](skills/verify-app/SKILL.md) to record a repeatable workflow for your app. It walks through a preflight (one behavior, disposable local data, never a signed-in profile or production URL), an exercise-and-inspect pass, and a report that separates the fixture from the real app.

## Repository layout

| Path | Contents |
| --- | --- |
| `web/counter.html` | The four-state counter fixture |
| `web/spec.ts` | Bombadil spec: the `press` action and four LTL properties |
| `web/properties.mjs` | The predicates, shared by the spec and the smoke test |
| `web/mutations.mjs` | Mutation runner for the offline check and the headless run |
| `web/check-trace.mjs` | Decoder for `bombadil trace --json` output |
| `trace-to-tla/` | `trace.mjs`, `TraceCheck.tla`, `TraceCheck.cfg`, the sample trace and `run-tlc.sh` |
| `skills/verify-app/SKILL.md` | Skill template for verifying your own app |

## License

Licensed under [MIT](LICENSE).
