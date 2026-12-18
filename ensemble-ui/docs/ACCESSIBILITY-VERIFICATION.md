# EUI-11.06 · Rendered accessibility verification · 0.0.104

Status: implemented, maintainer browser and manual validation pending. v0.0.103 visual regression was approved by the maintainer; the actual manifests were not supplied for independent review. This mission stays within Phase 11 and changes no runtime component, CSS, public contract, package export or dependency. It preserves the existing Puppeteer accessibility smoke command and every file in the approved visual fixture fingerprint. Chromium is the initial required accessibility engine; the three-engine behavioral matrix remains separate. Playwright 1.58.2 stays isolated outside the project, using the full Chromium headless channel. No additional download or dependency is required.

## Scope

`npm run test:browser:a11y:matrix` checks a fresh Chromium context for each combination of two registration modes, four environment profiles and five representative scenes. It requires 39 registered tags, 40 cases, 290 ordered checkpoints, 18 sampled contrast pairs, ten forced-colors cases and ten 320px reflow cases. A role/name locator must resolve to a unique visible control. The runner drives real keyboard input, counts trusted keydown events, uses DOM APIs only for setup and observations, and records the first failure with bounded fixture-owned diagnostic evidence. The named controls use consumer-supplied accessible names/slot labels, not an assertion that an arbitrary unlabelled consumer application is accessible.

| Scene | Representative contracts |
|---|---|
| Text controls | Named Input/Textarea, readonly/disabled, forward/reverse tab order, disabled omission, border focus change without geometry shift, trusted Enter activation, sampled computed text contrast |
| Checkbox | Shadow rendered named mixed checkbox, Space transition, disabled omission |
| Slider | Named range with min/max/current state, directional arrows, Home/End, tab exit |
| Tabs | Named tablist, single roving stop, directional focus in RTL/LTR, deferred activation until Enter, tab exit |
| Dropdown | Named combobox, ArrowDown opening and active descendant, valid listbox ID reference, Escape removal, retained focus/value, tab exit |

Profiles: desktop light LTR (1000x840), desktop dark RTL (1000x840, English labels for direction testing), light LTR 320x840 (reflow proxy), forced colors active light LTR (1000x840). Forced-colors cases require actual media-query activation and specified focus outline or border changes; numerical text contrast samples are deliberately omitted in the system-color emulation profile, with manual review required for real OS contrast. The 320 CSS-pixel test checks document, main and fixture child geometry/scroll widths; it is not actual browser zoom or complete reflow coverage. The native legacy smoke and other existing tests exercise additional controls. Full accessibility-tree/AT, live announcements, all label permutations, error states, text resize, non-text contrast and all variants require further human/consumer review.

Text contrast uses WCAG 2.2 SC 1.4.3 thresholds (4.5:1 normal text; 3:1 large text) and sRGB relative luminance, without rounding into a pass. Only the three named rendered text samples in the normal text scenes are measured. It composites simple sRGB solid backgrounds and foreground alpha; unknown computed colors or complex layers are errors requiring inspection, not silently passing samples. This is not a pixel-level contrast audit or an exhaustive axe scan. See https://www.w3.org/TR/WCAG22/ and https://www.w3.org/WAI/WCAG22/Understanding/reflow for the criteria informing this limited verification.

## Evidence and guards

The runner checks the existing styled-host build guard, metadata consistency, source tag inventory, and digests of browser distribution and fixture files before/after the run. `freshnessVerified:false` is retained because the signature check does not establish comprehensive build provenance. The exact expected case order, check order, browser errors, registered count, key counters, contrast recomputation, forced media state and reflow metrics are verified by `inspectA11yReport`. No test is weakened on failure; failed/missing cases do not count as passes. Local reports include build/fixture hashes and platform, engine and launch mode. No approved baseline is written or modified by this diagnostic.

## Maintainer validation

1. Back up local changes and preserve the approved 0.0.103 visual baseline and reports. Overlay cumulative ZIP at root, then `node verify-eui-104-release.mjs` before building. From `@ilecy/ensemble-ui`, run `npm run typecheck`, `npm run build`, then `npm run --silent verify:browser-build > browser-build-104.json`. Check exit codes immediately and stop if nonzero. Do not rebuild between the subsequent browser diagnostics.
2. `npm run --silent audit:qa > qa-audit-104.json`, then `npm run --silent test:qa:node > qa-node-104.json` (270 tooling + 597 unit = 867, zero skips/failures).
3. Reuse the existing isolated Playwright paths in PowerShell:
   ```powershell
   $qaTools = Join-Path $env:TEMP 'eui-qa-playwright-1.58.2'
   $env:EUI_QA_PLAYWRIGHT_ROOT = $qaTools
   $env:PLAYWRIGHT_BROWSERS_PATH = Join-Path $qaTools 'browsers'
   ```
   Use your existing actual paths if different. No browser reinstall.
4. `npm run --silent test:browser:a11y:matrix > a11y-104.json`. Require `passed:true`, `sameArtifacts:true`, `sameFixtures:true`, exact counts above and no browser errors. Send first failed row/report if any; do not alter assertions.
5. Generate `npm run --silent test:browser:a11y:matrix -- --manual-template > a11y-manual-104.json`. Open the JSON, identify reviewer (alias is fine) and actual environment, follow each procedure in a real showcase/consumer, set `status` to `pass`, `fail`, or `not-run`, and enter observed evidence or the reason not run. Keyboard, real zoom and broader contrast must be reviewed and pass; real OS high contrast and screen-reader review are required for complete manual coverage, but may be explicitly deferred if unavailable. Any known failure blocks acceptance. Run `npm run --silent test:browser:a11y:matrix -- --review-manual a11y-manual-104.json > a11y-manual-review-104.json`. Require `passed:true`; `complete:false` records explicit gaps and is not full manual accessibility acceptance. No automatic attestation is created.
6. Compare against the existing approved visual baseline, not a newly captured reference. Use the same OS, Playwright and browser version and a new output directory. `npm run test:browser:visual -- compare chromium "$baseline" "$result"`. Require 80/80 compared and `passed:true`; `sameArtifacts:false` is expected for a new version (artifact metadata changes). Do not reapprove a baseline to conceal a regression.
7. `npm run --silent test:browser:matrix > browser-matrix-104.json`, `npm run test:browser:upgrade`, `npm run pack:check`. Existing three-engine targets: 36 native groups, 234 compiled rows and styled-host probes, 48 E2E workflows, 240 checkpoints. If any command fails, preserve evidence and stop.

Report: send build guard, Node, rendered accessibility, completed manual JSON and review, visual comparison manifest, behavioral matrix report. No screenshot upload needed unless a specific visual defect is found.

## Local implementation verification

12 focused infrastructure tests pass; strict tooling 270/270, unit fallback 594/597 (three existing Sass-dependent skips), 864 executed passes out of 867 registered tests. QA inventory 86 files, 813 lexical declarations, 42 diagnostic commands, 39 tags. API, tokens, CSS, source accessibility, metadata, example typing, package verification and pack dry run passed against archived output. No full typecheck/fresh build here: missing Node typings and complete Stencil dependencies. No browser launch: the guard correctly rejects the stale archived generated helper, so no new automated rendered or manual accessibility results are claimed. Manual checks are not performed by the model. No claim of WCAG conformance or certification.

Next: EUI-11.07 · Framework consumer matrix (0.0.105), following maintainer acceptance. Extend actual framework consumer and hydration coverage without replacing existing visual or accessibility gates.
