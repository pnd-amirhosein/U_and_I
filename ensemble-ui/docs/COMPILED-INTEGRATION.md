# Overdrive EUI-11.02 | Compiled Stencil integration | v0.0.100

## Scope and baseline

The maintainer accepted the consolidated v0.0.99 recovery and requested Phase 11 resume. That archive's 44 project files were independently verified before starting this mission. The initial mission delivery changed repository testing infrastructure only. The maintainer’s compiled report subsequently identified a Side Nav runtime failure; the corrective delivery below changes Side Nav render attribute handling only. No SCSS, declared API, package exports, dependencies, or accepted Angular/React/Vue showcase corrections change. Public metadata changes only `packageVersion`; the earlier UI hotfix's token usage remains intact. No LAB development.

## Compiled fixture architecture

Run `npm run --silent test:browser:compiled > compiled-components-100.json` in `@ilecy/ensemble-ui` after a full fresh build. The new runner uses the existing Puppeteer dependency, local loopback HTTP server, allowlisted browser build assets and checked-in fixtures. It generates the browser recipe module using the already reviewed recipe factory infrastructure (no playground UI or user-supplied code). It loads the actual Stencil loader in one fresh browser page and all generated individual entrypoints in another. No Stencil mocks are used by this diagnostic. The expected inventory is independently derived from source and catalog, not from whatever the browser happens to register. All 30 primary recipes and nine directly mounted supporting Calendar fixtures have a concrete rendered selector; no tag may be silently omitted. Real Dates, arrays, and callback properties are constructed for each independent mount. Card artwork uses the local fixture asset. Checkbox is inspected in open shadow DOM; other tags use rendered light DOM.

For each registration in each mode:

1. Set a valid initial fixture before mounting; check actual rendered DOM rather than a hydration class or constructor alone. Forward a distinct `nativeAttrs` marker to rendered descendants (which may be nested custom editors).
2. Require every source-declared property name to be present on the host and every public method to be callable. This is a surface check, not a proof of all property semantics.
3. Verify the 14 source-declared slot placements (seven default, seven named across 11 components), including Checkbox's assigned shadow slot and an actual Radio child in RadioGroup. The sentinels must reach the authored rendered region rather than merely remain somewhere on the host.
4. Replace the `nativeAttrs` object and require the old marker to disappear and the new one to appear in rendered descendants. Assert real icon SVG path replacement and Year child-year propagation in dedicated probes. Require Side Nav to have a measured host rail width before its nativeAttrs replacement; test its explicit panel style string, object and fallback transitions and verify host-only styles stay on the host. Require `styleProbe: true` for Side Nav in both modes.
5. Invoke all 24 declared methods across Input, Textarea, AutoComplete, Dropdown, Chips, Datepicker and ColorPicker. Focus methods must focus a native editor, validation methods return success for valid fixtures, clearing text must update accepted value and editor, clearing composite selection must emit exactly one expected domain payload and clear rendered selection; popup methods must show/close real DOM. The three Calendar navigation event probes require one valid Date detail and bubbling/composition. Seven decorated event entries have explicit probes in this new matrix; remaining event behavior is not inferred from declarations. Existing native/upgrade diagnostics remain separate.
6. Remove each root and require the mount container to empty. Five popup owners are removed while their popup is visibly open; require the detached popup to disappear. Freshly mount each registration again and require rendered DOM. These checks do not prove absence of all listeners, timers or heap leaks.

Each mode records per-tag evidence and stage-specific errors. Independent rows continue after an assertion failure, but abort if isolation is lost or five component failures occur, preserving the completed partial rows and marking the mode failed. Browser page errors, console errors, failed requests and HTTP failures invalidate a mode. Per-condition and overall deadlines prevent silent stalls. The strict report validator rejects stale versions, registration-only evidence, absent/duplicated rows, missing member/slot/probe lists, failed updates, incomplete removal/remount or missing popup cleanup. The aggregate `test:frameworks` now executes thirteen stages, including this gate, and reconciles the returned evidence against a source-derived plan rather than trusting its `passed` flag alone. The read-only `audit:qa` adds the complete planned matrix while keeping `compiledBehavior: not-measured-by-this-audit`.

## Expected compiled report evidence (not measured in this environment)

| Contract | Per mode | Both modes |
|---|---:|---:|
| Direct component rows | 39 | 78 |
| Root mount cycles (initial and fresh remount) | 78 | 156 |
| Public property presence checks | 336 | 672 |
| Public method presence checks | 24 | 48 |
| Actual public method invocations by contract | 24 | 48 |
| Slot placements | 14 | 28 |
| Selected decorated event probes | 7 | 14 |
| Open-popup owner disposal checks | 5 | 10 |

`freshnessVerified: false` is intentional: the runner requires the caller to build fresh and verifies source/manifest parity and existing entrypoint availability, but does not cryptographically attest to the compiled runtime build. This is not exhaustive property/event testing, a cross-browser matrix, screenshots, assistive-technology certification or a memory benchmark.

## Initial implementation verification (before Side Nav correction)

- Strict Node tooling runner: 226/226 passed across 27 registered files, zero failures, cancellations, skips or todos. Includes eight new plan/report tests. These test static inventory and synthetic report rejection, not browser success.
- Unit fallback: 588/591 passed, three Sass-dependent skips; local TS transpilation fallback instead of `tsx`. No unit test or component runtime change in this mission. Total registered: 817; 814 passed, zero failed, three skipped here. Complete strict Node execution awaits the full developer installation.
- QA audit: 82 registered files, 37 diagnostics, 8 external fixtures, 763 lexical declarations, 39 planned compiled fixtures; no differences.
- API, CSS, token, accessibility source contracts, metadata parity and native example types passed. Full typecheck blocked by absent Node type definitions (TS2688). No fresh Stencil/wrapper compilation; actual compiled Chromium gate attempted and produced a failed prerequisite report because Puppeteer is not installed here. No fabricated browser results. Actual aggregate framework suite not rerun.
- Existing-artifact package dry run: 707 files, 106 export targets, 2 canonical fonts, 3,218,738 compressed bytes and 14,832,911 unpacked bytes. Both existing byte budgets pass (3,350,000 and 15,000,000). New QA tooling and this guide remain repository-only.

## Maintainer evidence and corrective delivery (same version)

- Six supplied reports: the v0.0.99 inventory passed; strict Node execution had 216/218 tooling and 591/591 unit tests passed. The coverage run had the same two tooling failures, from Chips token/style parity. Its measured loaded-tooling coverage was 82.42% lines, 88.02% branches and 90.27% functions, but the run itself failed. Do not treat it as accepted coverage evidence. The archived consolidated v0.0.99 and initial v0.0.100 have identical Chips source and component token metadata. The newer maintainer report passes both failing files, so the historical discrepancy is no longer observed; the exact earlier local mismatch is not established.
- v0.0.100 QA inventory passed (82 files, 37 diagnostics, 763 lexical declarations); strict Node passed 226 tooling + 591 unit = 817/817 without skips. The compiled report from Chrome/157.0.8103.79 executed all 39 rows in each registration mode; each had 38 passing rows and one Side Nav failure at `rendered property update`, with the same CSSStyleDeclaration indexed property setter exception. No additional failed rows. Both modes remain failed. This is actual maintainer evidence, not the local unexecuted browser report.
- Side Nav's measurement writes `--snv-rail-width` onto the host style. `getNativeAttributes` intentionally copies raw attribute strings. The old render spread the host style over the parsed Stencil `styleValue` object, allowing the string to enter Stencil's style accessor. Its loop enumerates character indices and attempts indexed CSSStyleDeclaration assignment. Fix: exclude raw host `style` locally; host styles remain on the host, `styleValue` remains the panel style, and explicitly supplied `nativeAttrs.style` strings are parsed into style objects. Existing explicit style-object overrides remain supported; removing the explicit style restores `styleValue`. This is not a broad native-attribute helper change or certification of the old styled Dropdown defect. The latter remains assigned to 11.08.
- Add two source regressions and one report-verification regression. The compiled fixture now tests actual measured-host and panel-style transitions in both modes; a missing `styleProbe` fails acceptance. No test skipped, weakened or removed to get the gate green.
- Corrected local verification: 227/227 strict tooling tests, 590/593 unit fallback tests with three Sass-dependent skips (820 registered, 817 passed, zero failed, three skipped). Focused tests 35/35. QA inventory passed with 82 files, 37 diagnostics and 766 lexical declarations. API, tokens, CSS, accessibility source contracts, metadata parity, native example typing and package verification passed. Package, lockfile and manifest stay v0.0.100; no metadata inventory change. Fresh compiled gate blocked by missing Puppeteer; full build/typecheck not established here. The corrected compiled runtime must still be verified by the maintainer.

## Local acceptance

The corrected cumulative v0.0.100 ZIP supersedes the initial v0.0.100 ZIP and includes the complete v0.0.99 recovery set as well as this mission's changed files. Back up local edits and overlay at the EUI root. Execute `node verify-eui-100-release.mjs` there before building. The verifier checks exact release-file bytes and version consistency, not runtime freshness. Do not mix earlier partial hotfix ZIPs into the release. The corrective Git patch is specifically relative to the initial complete v0.0.100 delivery. Use the corrected cumulative ZIP rather than stacking hotfixes.

From `@ilecy/ensemble-ui` on the complete developer install:

```sh
npm pkg get version
npm run typecheck
npm run build
npm run --silent audit:qa > qa-audit-100.json
npm run --silent test:qa:node > qa-node-100.json
npm run --silent test:browser:compiled > compiled-components-100.json
npm run test:browser:native
npm run test:browser:upgrade
npm run pack:check
```

Expected version 0.0.100; QA audit passed with zero differences; strict Node 227 tooling + 593 unit = 820 passed and zero skips; compiled report `passed: true` with 39 rows in each registration mode, no browser errors, `styleProbe: true` for Side Nav in both modes and exact summary counts above. Native and upgrade checks remain required regression gates. Re-run `npm run --silent test:qa:coverage > qa-coverage-100-corrected.json` for a clean loaded-tooling coverage baseline; no percentage threshold is imposed. Send the actual failed report if any row fails, including its stage and error; do not bypass the test to force acceptance. Fresh package measurements may differ from this environment's dry run.

After implementation: 88/106 missions (83.0%), 87 accepted and one awaiting validation. Phase 11 2/10 implemented. Next mission EUI-11.03 v0.0.101: realistic end-to-end workflows, historical interaction regressions, native form transitions and expanded event behavior. Browser engines, visual, accessibility, framework hydration, performance and release automation retain their agreed later mission assignments.


## v0.0.101 styled-host correction

The maintainer's corrected v0.0.101 compiled matrix passed all 78 original rows and the E2E suite passed all 80 checkpoints. The separate native gate failed at a styled Chips host before rendering its SVG, with the same CSSStyleDeclaration indexed setter exception previously observed in Side Nav and the historical styled Dropdown probe. The shared `getNativeAttributes` helper still forwarded raw `style` text. The shared exclusion now keeps host CSS on the custom element, including normal layout declarations and inherited custom properties, rather than copying it onto an internal Stencil VDOM element. Existing `styleValue` and explicit `nativeAttrs` processing remain separate; explicit raw `nativeAttrs.style` strings are not made universally supported by this correction. Use `styleValue` for CSS declaration text on the component's documented internal target.

The compiled matrix now applies an ordinary inline custom property before initial mount, changes it before `nativeAttrs` replacement, verifies it remains on the host and is not copied into descendants (including open shadow roots), and applies ordinary 360px width/display styling to Chips and Dropdown. Every row must report `hostStyleProbe: true`; the summary requires 78 `hostStyleProbes`. Side Nav's existing `styleProbe` is still separately required. The original native gate retains all UI artwork assertions, exercises styled Chips before mounting and after a property update, and verifies host/internal CSS separation. No timeouts were increased and no checks removed. These new browser assertions require fresh local execution. Historical documentation of the styled Dropdown experiment is not proof of the current compiled result; the new styled Dropdown row must pass.
