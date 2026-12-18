# Overdrive EUI-11.01 — QA infrastructure and coverage

Release: **v0.0.99**. Implementation complete; maintainer validation pending. Phase 10 was accepted at v0.0.98. This report is repository-only; no QA machinery is added to the published package. LAB is outside the active roadmap.

## Evidence model

`audit:qa` inspects the full repository. It reconciles the explicitly registered tooling and unit files against files on disk, verifies a reviewed classification for every file and diagnostic command, inventories consumer fixtures and source contracts, rejects focused test declarations and compares the representative native mount policy against literal fixture mounts. Its lexical declaration count is not an executed total: parameterized test loops can register several tests. Its command and contract catalog describes available checks and gaps, not completed executions. The build's inventory regression intentionally checks the core library independently of sibling consumers; the full audit and strict runner require all four consumers and report missing files.

| Inventory | Count |
| --- | ---: |
| Registered Node files | 81 (26 tooling, 55 unit) |
| Recognized lexical test declarations | 751 |
| Direct-unit files | 10 |
| Mocked-source primary layer files | 43 |
| Static-contract primary layer files | 8 |
| Mixed-tooling primary layer files | 20 |
| Diagnostic commands | 36 |
| External fixture/spec files | 8 |
| Source registrations | 39 |
| Public properties / decorated events / methods / slots | 336 / 49 / 24 / 14 |
| Literal representative mounts in native fixture | 13 |
| Tags outside that fixture's explicit mounts | 26 |

File layers are reviewed primary classifications; individual files can mix assertions, compile checks, source inspection and mocks. All 39 tags are registration targets, not 39 proven rendered behaviors. The eight external files comprise five Angular spec files (14 lexical cases, including scaffold specs) and three React/Vue fixture source files. The explicit `test:angular:*` diagnostics select three wrapper and seven forms cases, not the scaffold tests.

## Execution infrastructure

- `test:qa:node` invokes the existing registered test lists in separate Node child processes, four concurrent files per suite, 120-second Node test timeout and a 15-minute per-suite process deadline. Node's machine-readable reporter returns the final and per-file test summaries, failures and named skip reasons. The validator rejects duplicate or missing summaries, mismatched totals, nonzero exits, termination signals, empty files, failures, cancellations, skips and todos. Existing build scripts and their known source-only Sass skip behavior remain unchanged; strict QA is an explicit additional gate, not yet CI policy.
- Optional temporary fixture trace records each source path instantiated by `component()`; no runtime component changes. It does not instrument source lines or assert that all public members were exercised. `test:qa:coverage` runs the tooling suite with V8 coverage on loaded `.mjs` implementation modules in `scripts/`, excluding tests and the reporter. Unloaded files and transpiled `new Function` sources are not in the denominator. This is a tooling coverage baseline, not whole-library, TypeScript, or compiled browser coverage.
- Native and upgrade browser fixtures share labeled deadlines and concrete-condition polling; lazy host readiness is bounded separately. Browser callers still own page/browser/server disposal. The allowlists explicitly serve the shared helper. No browser dependency added. Browser execution of these changes remains pending on a full environment.
- Fix aggregate framework acceptance: it still required the pre-0.0.98 packed consumer check list. The current runner derives expected metadata counts from the version-matched manifest and requires the `metadata consumer contract` check with matching component/property/type/recipe counts. Historical test fixtures remain valid without the new context. The aggregate runner bounds each existing diagnostic to 15 minutes. This is not a new framework consumer execution or hydration certification.

## Measured implementation baseline

Node 22.16.0, available TypeScript 5.8.3, existing compiled artifacts. Eleven new regressions (ten QA infrastructure cases plus one framework review case).

| Suite | Registered | Passed | Failed | Skipped |
| --- | ---: | ---: | ---: | ---: |
| Tooling, strict coverage runner | 218 | 218 | 0 | 0 |
| Unit, local TypeScript transpilation fallback | 587 | 584 | 0 | 3 |
| Total | 805 | 802 | 0 | 3 |

The strict coverage run passed. The unit fallback used the same registered test list and reporter, but not the normal `tsx` loader (unavailable here); it cannot establish a full strict QA pass. The three explicit Dart Sass skips are reported as incomplete by the strict parser. No tests failed or were cancelled. All 37 loaded tooling files reported by Node were measured: 2,663/3,208 lines (83.01%), 1,881/2,131 branches (88.27%) and 531/587 functions (90.46%). No coverage threshold is imposed yet. The unit fallback trace observed 37 of the 39 source component classes through the mocked `component()` helper. `eui-icon` and `eui-year` were not observed; this does not prove they lack any helper, source or nested rendering tests.

API, metadata, native example typing, design tokens, CSS, accessibility source contracts and dry-run package verification passed. Package dry run against existing build: 707 files, 106 export targets, 2 canonical fonts, 3,218,705 compressed bytes, 14,832,703 unpacked bytes (from the measured dry run); budgets 3,350,000 and 15,000,000 bytes. QA scripts and this guide remain outside package files. Only packageVersion changes in public metadata JSON; API and dependency contracts unchanged. Full `typecheck` is blocked by TS2688 (Node typings absent). No fresh Stencil/wrapper build, independent packed install, browser or full performance execution in this environment. No claim of fresh compiled artifacts.

## Post-baseline UI regression hotfix (same v0.0.99)

The original inventory/measurements above are the pre-hotfix implementation baseline. The maintainer reported four UI regressions during showcase verification. The hotfix adds four registered source tests and strengthens the existing popup/selection fixtures. The native diagnostic now requires a sixth named check group in both registration modes: initial Datepicker hidden/non-focusable state, positioned open/close/reopen, Textarea immediate resize, equal Chip SVG paint/size in dark mode, and Calendar week/month arrow geometry. The explicit native mount inventory is now 14 (25 outside this fixture); lexical declarations are 755. Run a fresh build before executing the native diagnostic. The tests do not certify browser behavior until actually executed. This is a historical v0.0.99 checkpoint. The consolidated recovery was subsequently accepted by the maintainer; see `docs/COMPILED-INTEGRATION.md` for v0.0.100.

## Local acceptance

From `@ilecy/ensemble-ui` in the complete repository with all existing development dependencies installed:

```sh
npm pkg get version
npm run --silent audit:qa > qa-audit-099.json
npm run --silent test:qa:node > qa-node-099.json
npm run --silent test:qa:coverage > qa-coverage-099.json
npm run typecheck
npm run build
npm run verify:metadata
npm run pack:check
npm run test:browser:native
npm run test:browser:upgrade
```

Expected: version 0.0.99; audit passed with zero differences, 81 files and 36 commands; strict node report passed, tooling 218 and unit 591 (including the four UI hotfix tests) with zero failures, cancellations, skips or todos. Coverage report should include measured files and totals; percentages are informational, not thresholds. Native and upgrade diagnostics should each pass both registration modes with no browser errors. Build and pack should pass with the existing 106 export targets; no new dependencies. `freshnessVerified: false` is deliberately retained in diagnostics; fresh build is an explicit prerequisite. Do not edit the policy or bypass skips to force a green report. The aggregate `test:frameworks` remains separately runnable after full build and explicit framework synchronization, not required to rerun its entire performance/browser matrix for this infrastructure-only mission.

## Coverage gaps and forward assignments

See `scripts/qa/core/policy.json` and the machine-readable audit for the gap ledger. 11.02 establishes compiled rendering and lifecycle scenarios across all tags and both registration modes. 11.03 expands realistic user interactions and historical scrolling, calendar, Side Nav, native form and resource regressions. 11.04 covers Chromium/Firefox/WebKit and input modalities. 11.05 establishes reviewed screenshot baselines. 11.06 expands accessibility and AT evidence. 11.07 covers actual framework hydration (React initial values), minimum and alternate peer versions, React Hook Form and VeeValidate. 11.08 covers fresh full performance budgets, styled Dropdown diagnostic and extended memory. 11.09 makes complete, fresh, strict evidence enforceable in CI. 11.10 consolidates compatibility evidence. Phase 12 remains unchanged; legacy README cleanup and Yekan Bakh redistribution approval remain explicit obligations.

After implementation: 87/106 missions (82.1%), 86 accepted and one pending. Phase 11: 1/10 implemented. No production certification.
