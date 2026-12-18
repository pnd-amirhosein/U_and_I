# Overdrive EUI-11.03 | End-to-end testing | v0.0.101

## Accepted baseline

The corrected v0.0.100 delivery was reconstructed and its 52-file integrity verifier passed. The maintainer's three submitted reports confirm 227 tooling and 593 unit tests (820/820, zero failures/skips), all 78 compiled rows in Chrome/157.0.8103.79, both Side Nav style probes and zero browser errors. The actual compiled report was passed through `inspectCompiledReport` against the reconstructed source plan. The accepted coverage run passed 227 tooling tests: 2763/3380 lines (81.75%), 1960/2217 branches (88.41%), 562/618 functions (90.94%). This is loaded tooling coverage only; report freshness remains unverified.

## New gate

After a fresh complete build, run `npm run --silent test:browser:e2e > e2e-101.json`. The existing Puppeteer dependency drives clicks, typing, keyboard presses and hover in real Chromium, with a separate fresh page for each workflow and each registration mode. Setup, application value acceptance/rejection, external writes, fieldset changes, and observations use DOM APIs deliberately; user actions do not use synthetic DOM events. A document-level capture listener counts trusted clicks, keydowns, inputs and pointer moves. These counts establish a minimum amount of browser-driven interaction, not exhaustive per-event provenance. Conditions are bounded by timeouts, and each scenario has a separate deadline. Failed HTTP responses, requests, console errors, page errors, missing registration or incomplete checkpoints invalidate the report. The per-scenario page closes even after failure, so later scenarios are isolated. Reports preserve completed checkpoints, trusted counters and the error for failing workflows. The local HTTP server permits only built browser assets and two reviewed registration/deadline modules. The aggregate framework runner now has 14 stages and independently validates the E2E report. No new dependencies, runtime or stylesheet changes, public API changes or LAB work.

| Workflow | Required checkpoints per mode | Scope |
|---|---:|---|
| Profile form | 6 | Invalid submit blocked, real typing, submitted form data, disabled field omission, silent reset |
| Controlled input | 4 | Rejected/accepted typing, silent external update, readonly guard |
| Dropdown | 5 | Real open, Escape, object selection and serialization, outside click, silent reset |
| Chips | 4 | Initial values, selected-menu removal, Escape, input removal, repeated form entries |
| Datepicker | 5 | Initial inert popup, real opening, local date selection, Escape and silent reset |
| Calendar | 5 | Month/week/day event title inventories, next and previous day updates |
| Navigation | 6 | Tab pointer and keyboard activation, Paginator next/previous, Stepper click and fitting layout |
| Side Nav | 5 | Rail measurement, actual hover expansion, label wrapping and overflow, collapse, fresh remount |

The source-reconciled inventory covers 18 distinct registrations across 8 workflows. Both modes require 16 scenarios and 80 ordered checkpoints, with 39 registrations in each fresh page. This is representative E2E scope, not coverage of all 30 primary components, all 49 events, every native form control or all variants. Existing compiled/native/upgrade/accessibility gates remain intact. The accepted v0.0.100 compiled matrix covers all 39 registration fixtures, but does not replace this gate. Existing native UI regression checks cover the Textarea resize transition and dark-theme Chips artwork; real native resize drag, wider selection/form workflows, touch, pen, IME and autofill remain outstanding. Browser-specific behavior and broader visual states are assigned to subsequent compatibility/visual missions. Full AT, framework hydration, peer ranges, performance/resource and release provenance obligations are unchanged.

## Acceptance

- `node verify-eui-101-release.mjs` at repository root before generation/build; cumulative archive supersedes previous v0.0.99/.100 patches. The verifier covers shipped project files and package, lockfile and manifest versions, not arbitrary untracked local files or freshly compiled output.
- In `@ilecy/ensemble-ui`: `npm run typecheck`, `npm run build`, `npm run --silent audit:qa > qa-audit-101.json`, `npm run --silent test:qa:node > qa-node-101.json`, `npm run --silent test:browser:compiled > compiled-components-101.json`, `npm run --silent test:browser:e2e > e2e-101.json`, `npm run test:browser:native`, `npm run test:browser:upgrade`, `npm run pack:check`.
- Expect 234 tooling + 593 unit = 827 strict tests with zero failures/skips; E2E `passed:true`, modes 2, scenarios 16, checkpoints 80, coveredTags 18; zero browser errors. Compiled matrix must remain 78/78. QA inventory: 83 Node test files, 38 diagnostic commands, zero differences.
- Actual E2E execution is not certified in the authoring environment: Puppeteer and full build dependencies unavailable. Source tests and package checks use existing compiled output; three Dart Sass tests skip in the fallback unit run. Browser evidence must come from the maintainer's full install. `freshnessVerified:false` remains intentional pending CI provenance.

## v0.0.101 correction

Maintainer reports: QA inventory passed; 827/827 strict Node tests; 78/78 compiled rows; E2E 12/16 workflows (68/80 checkpoints), with identical Dropdown reset and Datepicker initial-inert failures in both modes. No browser exceptions.

The Datepicker first render lacked an inert attribute. The retained menu now explicitly renders inert until the first successful position, including close and reopen transitions. The native browser fixture checks inertness as well as hidden layout and focus. For Dropdown, the source reset callback already restores its captured initial accepted value. The new uncontrolled-object reset regression exercises selection, outside dismissal, blur, reset and rerender. The E2E fixture now lays out reset actions separately, verifies the initial accepted selection, requires a trusted click on the intended button, an uncancelled trusted native reset event, restored editor and submitted values, and silent domain events. A failed selection workflow records actual fixture form entries, editor, initial selection, event log, click/reset counts, button ownership/hit test, and popup state before page disposal. The Dropdown browser timeout cause is not established without those observations; no speculative runtime change or synthetic reset fallback. Datepicker reset receives the same stronger assertions. Browser acceptance still requires both registration modes, all 16 workflows and 80 checkpoints.

Updated strict target: 236 tooling + 594 unit = 830 tests, zero failures/skips. Use the corrected cumulative archive and its verifier before a fresh build. Run E2E and native browser gates as well as compiled integration and strict Node checks. If an E2E selection workflow still fails, send the complete new JSON including `diagnostics`.
