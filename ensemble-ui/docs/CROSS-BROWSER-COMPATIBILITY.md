# Overdrive EUI-11.04 | Cross-browser compatibility | v0.0.102

## Baseline and intent

v0.0.101 accepted by the maintainer after rebuilding the corrected shared host-style helper. The supplied before/after diagnostic changed from four old generated signature families to four corrected families without changing the source helper hash. The native browser report then passed all 12 groups without browser errors; the maintainer confirmed the final compiled and E2E reports passed. The earlier strict Node report was 834/834. The full final compiled and E2E JSON reports were not supplied again. This mission keeps those corrections intact and introduces no component runtime or CSS changes. It implements testing across three browser engines, not production certification.

## Implementation

- `scripts/qa/browser-adapter.mjs` preserves default Puppeteer launch with the existing optional executable override. An explicit `--qa-engine=...` switches only the requested diagnostic to the pinned Playwright installation. It launches the named engine, verifies actual browser type, normalizes browser identity, creates a fresh page/context per existing fixture, translates the viewport, reduced-motion and predicate API differences, and preserves real keyboard, pointer, focus and hover actions. Fixture predicates are serialized from checked-in functions and JSON fixture arguments. No synthetic interaction fallback, forced click or browser substitution.
- `scripts/qa/browser-build.mjs` and `verify:browser-build` check metadata version, nonempty expected loader/CSS/individual component entrypoints, and the known corrected exclusion signature in the source helper and four generated families (`dist/esm`, `dist/components`, `dist/ensemble-ui`, `dist/packages`). Missing, unrecognized or mixed old signatures block execution. Hash all files under `dist/` and `loader/` in path order, and report the helper SHA-256. This guards the precise v0.0.101 incident and compares artifact bytes. It is not complete provenance or proof of loaded module identity; `freshnessVerified` remains false.
- `test:browser:matrix` invokes existing native, compiled and E2E scripts in separate bounded child processes using the exact selected engine. Native runs first, followed by compiled and E2E. Each stage must exit zero, provide the correct actual engine/version, and pass the existing strict evidence validator. A failed stage stops that engine and subsequent engines. Missing launch dependencies and child errors are reported, not silently skipped. Before and after execution, verify the artifact/helper digests. A single-engine report is not a full matrix. Review mode combines exactly three single-engine reports, independently validates their nested evidence and compares the build/helper hashes and host OS/release/architecture with the current installation. UTF-8 and BOM UTF-16LE PowerShell reports are supported. Review does not launch browsers.
- Nine tooling tests cover old/unknown/mixed signatures, missing files, digest changes, metadata version, adapter arguments/actions, strict all-engine reconciliation, missing/duplicate/failed evidence, build/tool/platform mismatch, and report encodings. Synthetic reports test the verifier, not actual browser behavior.

## Coverage target

| Contract | Each engine | All three |
|---|---:|---:|
| Registration modes (engine-mode pairs) | 2 | 6 |
| Native contract groups | 12 | 36 |
| Compiled rows (39 tags x 2 modes) | 78 | 234 |
| Styled-host initial/update probes | 78 | 234 |
| E2E workflow executions | 16 | 48 |
| Ordered E2E checkpoints | 80 | 240 |

All original property/method/slot/event/mount/cleanup and Side Nav style evidence is still required. Native forms, focus, selection, layout, popup cleanup, Calendar and navigation assertions are reused without relaxing requirements. No claims of all events, all properties, all browsers, visual baselines, touch, pen, IME, autofill, real Safari, mobile, screen readers or every operating system/version. WebKit is Playwright's test engine and is not the Apple Safari application. Record actual browser versions from the reports; 1.58.2 is a reproducible pin, not a claim of latest or minimum browser support. The existing Chromium Puppeteer and aggregate framework commands remain independently available; this matrix is opt-in and not part of mandatory `npm run build` or the existing 14-stage `test:frameworks` aggregate. Browser engine installation is separate from the core package; no Playwright dependency is added to the library package or lockfile.

## Windows acceptance procedure

Apply cumulative source overlay at repository root; back up local changes. Run `node verify-eui-102-release.mjs` before any build. Stop development servers and do not edit sources or generated files between engine runs. From `@ilecy/ensemble-ui`:

```powershell
npm run typecheck
npm run build
npm run --silent verify:browser-build > browser-build-102.json
```

Check `$LASTEXITCODE` immediately after each command. Stop on nonzero. `browser-build-102.json` must pass, have four passing families, an artifact digest and no old signatures. Do not hand-edit compiled JavaScript. No rebuild between reports. If a rebuild becomes necessary, discard earlier engine reports and start from the new guard.

```powershell
npm run --silent audit:qa > qa-audit-102.json
npm run --silent test:qa:node > qa-node-102.json
```

Expected 246 tooling + 597 unit = 843 strict passes, zero failures, cancellations, skips or todos. Setup the isolated test tools in this PowerShell session (not inside the library repository):

```powershell
$qaTools = Join-Path $env:TEMP 'eui-qa-playwright-1.58.2'
New-Item -ItemType Directory -Force -Path $qaTools | Out-Null
npm install --prefix "$qaTools" --no-save --no-package-lock playwright@1.58.2
$env:EUI_QA_PLAYWRIGHT_ROOT = $qaTools
$pw = Join-Path $qaTools 'node_modules\playwright\cli.js'
node $pw --version
```

Expected `Version 1.58.2`. Do not install Playwright into the core npm project or update its package lock. The installer requires registry/download access and an OS supported by this Playwright release; if prerequisites fail, preserve the error and do not switch to a different engine or version to force a pass. Browser binaries use the normal Playwright cache. Install and test one engine at a time:

```powershell
node $pw install chromium
npm run --silent test:browser:matrix -- --engine=chromium > browser-matrix-102-chromium.json
node $pw install firefox
npm run --silent test:browser:matrix -- --engine=firefox > browser-matrix-102-firefox.json
node $pw install webkit
npm run --silent test:browser:matrix -- --engine=webkit > browser-matrix-102-webkit.json
```

Stop after any failed installation, nonzero diagnostic exit or `passed:false` report. The next engine must not run while a known blocker is open. Each single-engine report must have `passed:true`, `fullMatrix:false`, and the per-engine counts in the table. `fullMatrix:false` is expected here and is not a failure. Review the same-build reports without rerunning the browser suites:

```powershell
npm run --silent test:browser:matrix -- --review browser-matrix-102-chromium.json browser-matrix-102-firefox.json browser-matrix-102-webkit.json > browser-matrix-102-final.json
npm run test:browser:upgrade
npm run pack:check
```

Final combined report must have `passed:true`, `fullMatrix:true` and exactly three actual engines, six engine-mode pairs, 36 native groups, 234 compiled rows, 234 styled-host probes, 48 E2E workflows and 240 checkpoints. If using a single run, `npm run --silent test:browser:matrix > browser-matrix-102-final.json` executes all three engines once after all binaries are installed. Do not run that again after successful review. Send the final matrix JSON (or the first failed report), build guard and strict Node report. Existing Chrome native/compiled/E2E commands can also be run unchanged if needed; no redundant runs are required for this mission's new matrix. The native upgrade and package gates remain separate.

## Local engineering verification

- Reconstructed accepted v0.0.101 source overlay: 62/62 matched before changes.
- Focused infrastructure execution: 43/43 passed. Strict tooling 246/246, unit fallback 594/597 (three Sass-dependent tests skipped); 840/843 local passes, zero failures. Unit fallback used globally available TypeScript transpilation rather than the standard installed tsx runner. The complete strict unit run must pass on the maintainer's full install.
- QA audit: 84 registered test files, 40 diagnostics, 8 external fixtures, 789 lexical declarations (not an executed count); zero inventory differences. API, tokens, CSS, accessibility source contracts, metadata and example typing passed. Existing-artifact package dry-run: 707 files, 106 export targets, 3,218,947 bytes compressed. No new runtime output shipped; metadata version updated only, then generated documentation refreshed.
- The build guard and matrix command actually rejected the archived stale helper output before launching any engine (exit 1). This is expected negative evidence, not a passing matrix. The guard recognizes the corrected and stale variants in synthetic tests. No fresh Stencil build or real three-engine execution was possible in the available environment; complete build dependencies, Playwright and Puppeteer are absent, and full typecheck reports missing Node typings (TS2688). Actual compatibility remains unmeasured until the maintainer runs the matrix.

No new roadmap mission. After implementation: 90/106 missions implemented (84.9%), 89 accepted and one pending. Phase 11: 4/10 implemented. Next: EUI-11.05 v0.0.103, visual regression, only after acceptance. Build provenance remains scheduled in 11.09; the specific style incident guard is introduced now. Suggested commit: `test(qa): add cross-browser compatibility matrix and build guard (v0.0.102)`.

## Maintainer QA corrections carried into 0.0.103

Full bundled Chromium headless mode (`channel: chromium`) avoids the standalone headless shell; new reports record launch mode. Dropdown outside-click fixture now fixes the button at the bottom right, away from the popup. Native, compiled and E2E HTTP handlers map the exact two root font requests to canonical compiled assets. Browser assertions and component runtime are unchanged. Maintainer reported successful WebKit retest; combined 0.0.102 summary was not supplied. Preserve earlier evidence; new reports have the new version and launch mode evidence.
