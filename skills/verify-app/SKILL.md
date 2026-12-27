---
name: verify-app
description: Verify an isolated app fixture with browser properties and trace conformance, including a deliberate failure and reproducible evidence.
---

# Verify an app

Copy this directory to `verify-<app>`, change the name and description, and
set the project root and commands below to match the project. Work from the
project root. Keep generated evidence outside the checkout.

## Preflight

1. Name one behavior and its expected visible result. Record the revision,
   fixture, runtime versions and the state that must be restored.
2. Use disposable local data. Never use a signed-in profile or production URL.
   If the test would send a message or modify real data, stop before that step.
3. Run `./smoke.sh`. If a required tool is missing, report exactly which checks
   remain unverified.

## Exercise and inspect

1. Bind selectors in `web/spec.ts` to the app. Translate its expected next
   state and valid range into properties. Specify a complete round trip.
2. Run `./run-headless.sh`. Inspect the decoded trace for the expected URL,
   distinct states and actions. Zero violations without coverage is inconclusive.
3. Change one behavior in a separate fixture. Require the named property, the
   offending observation and a successful trace decode. A process error fails
   the check.
4. Encode the app's actual observations as JSONL. Run the trace checker and TLC
   against the same sequence. Check the first divergent row in a mutated copy.

## Report

Return the revision, commands, counts, trace paths, counterexample and remaining
gaps. Distinguish the fixture from the real app. Record restoration of any
temporary settings and keep only intentionally retained evidence.
