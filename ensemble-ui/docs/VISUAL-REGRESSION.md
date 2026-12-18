# EUI-11.05 · Visual regression testing (v0.0.103)

**Status:** implementation ready for maintainer validation. No real reference images were generated in the authoring environment. Previous 11.04 success is maintainer-reported; a complete combined matrix report was not supplied in this turn. Retain the final 0.0.102 evidence independently of this release.

## Scope

Use the already isolated Playwright 1.58.2 tool and existing browser cache. Chromium now uses the full pinned Chromium binary via `channel: 'chromium'` (new headless mode); no separate Chromium Headless Shell is required. Firefox and WebKit retain their previous headless mode. The original Puppeteer gates remain available. Record launch mode in new browser matrix reports and strictly reconcile it. Preserve all five QA-only corrections from the maintainer's 0.0.102 validation (adapter, outside-click geometry, three font HTTP aliases). These aliases serve packaged assets under the two exact expected root paths; they do not prove all consuming applications resolve embedded CSS font URLs.

The visual plan is representative, not the complete theme × direction × viewport Cartesian product. Both registration modes use four profiles: 1000×840 light LTR, 1000×840 dark RTL, 390×844 dark LTR and 390×844 light RTL. Each engine has 80 cases (10 scenes × 4 profiles × 2 modes), with 160 ordered geometry/state checks:

| Scene | Evidence |
| --- | --- |
| Text controls | Readonly/disabled controls, long textarea, native keyboard focus, horizontal fit and immediate resize geometry |
| Stepper | Three steps, selected state and no unintended horizontal scrolling |
| Chips menu | Preview and menu artwork, dimensions and visible popup bounds |
| Datepicker hover | Selected date, visible positioned popup, real pointer hover on February 9 |
| Calendar month/week/day | Fixed event data, expected event titles, matching arrow geometry; viewport screenshot, not full scroll extent |
| Side Nav collapsed | Measured rail, hidden text and no vertical overflow |
| Side Nav midpoint | Real CSS width transition paused at 50% of its duration, single-line label and bounded panel |
| Side Nav expanded | Expanded panel, visible text, no horizontal scrollbar or vertical overflow |

Every case uses a new browser context, 1× device scale, explicit light/dark color scheme, UTC/en-US and fixed Date (February 8, 2024 at 12:00 UTC). No random content, external network assets, screenshot masks or forced clicks. Both packaged font faces are explicitly loaded and hashed; no font files are copied into visual evidence. The actual screenshots are full viewport images, including overlays. Calendar scrollable content beyond the viewport is not certified. Use real Playwright keyboard/pointer actions for focus and hover. Reduced motion is used for stable states; the midpoint fixture enables real motion and pauses its CSS transitions, then captures without disabling animations. This is a deterministic intermediate snapshot, not an exhaustive animation timing benchmark.

## Workflow and safety

`npm run test:browser:visual -- capture <engine> <new-candidate-dir>` runs the targeted build guard and metadata verification, captures two PNG samples of each case and compares decoded RGBA pixels in the selected browser. It records the actual engine and version, launch mode, OS/architecture/release, locale/timezone/scale, font SHA-256, fixture SHA-256, distribution SHA-256, screenshots, exact state checks and browser/resource errors. A failed gate stops further cases and preserves the partial evidence and error; no approval is allowed. Where possible a failure screenshot is kept. The gallery (`index.html`) is a local HTML file, with links to full-size images. No server remains running after the diagnostic. Output directories must not already exist, must have an existing parent and must be outside `@ilecy/ensemble-ui`; avoid putting them inside previous evidence. No library runtime or build directories are written by this command.

`npm run test:browser:visual -- approve <candidate-dir> <new-baseline-dir>` requires an explicit maintainer action after inspecting the candidate gallery at full size. It verifies all 80 rows, state checks, image dimensions, byte hashes, fonts and stability, copies the screenshots to a new directory, rechecks them and writes the approval marker last. A failed or partial capture, changed image or existing destination is rejected. Capture and compare never approve or overwrite. Approval is not an automated judgment of aesthetic quality. Keep the approved baseline and its approval/manifest files together in a durable location. If fixtures, OS, browser or fonts change, review a separate new baseline; never rename mismatched browser binaries or overwrite a reference to make a regression pass.

`npm run test:browser:visual -- compare <engine> <baseline-dir> <new-result-dir>` requires a valid approved capture, matching fixture and environment and intact screenshot bytes. A new component build may differ from the original baseline: this is essential for actual regression detection across releases. For the initial 0.0.103 acceptance comparison, require `sameArtifacts: true` and matching `baselineArtifactDigest`/`artifactDigest`; do not rebuild between capture and compare. For later intentional code changes, `sameArtifacts: false` is allowed and recorded. Both capture and compare enforce the before/after build and fixture hashes; full source-to-build provenance still belongs to the existing CI mission. The guard checks the styled-host helper, not arbitrary source changes.

PNG encoder bytes may differ despite identical decoded images. The comparison uses decoded channels, not file-byte equality, for pixel acceptance. A pixel with any channel delta greater than 2 is changed. Both changed fraction ≤ 0.0001 (0.01%) and mean absolute channel delta ≤ 0.02 on the 0–255 scale must hold. Dimensions must match. These intentionally tight thresholds are fixed in the reviewed plan, not adjustable from CLI. Changed pixels appear red in a diff image against a faded reference, alongside the expected/current images when differences occur. No masks or special antialias allowances. Geometry/state assertions still run independently of the tolerance. A difference below the pixel threshold is possible; this is not exhaustive visual correctness certification. If capture is unstable, inspect the saved failure rather than increasing tolerance.

## Local acceptance sequence (PowerShell)

Before installing 0.0.103, preserve the successful 0.0.102 matrix reports, ideally re-run their combined review in the old checkout. Apply cumulative archive at repo root and run `node verify-eui-103-release.mjs`. From `@ilecy/ensemble-ui` run `npm run typecheck`, `npm run build`, `npm run --silent verify:browser-build > browser-build-103.json`, `npm run --silent audit:qa > qa-audit-103.json`, `npm run --silent test:qa:node > qa-node-103.json`. Stop on any nonzero exit; no rebuild between visual capture and compare.

Restore the already installed tools in the current PowerShell session (only if not already set; use your actual previously configured paths):

```powershell
$qaTools = Join-Path $env:TEMP 'eui-qa-playwright-1.58.2'
$env:EUI_QA_PLAYWRIGHT_ROOT = $qaTools
$env:PLAYWRIGHT_BROWSERS_PATH = Join-Path $qaTools 'browsers'
$visualRoot = Join-Path $env:LOCALAPPDATA 'EUI-visual'
New-Item -ItemType Directory -Force -Path $visualRoot | Out-Null
$engine = 'chromium'
$candidate = Join-Path $visualRoot "103-$engine-candidate"
$baseline = Join-Path $visualRoot "103-$engine-baseline"
$result = Join-Path $visualRoot "103-$engine-compare"
npm run test:browser:visual -- capture $engine "$candidate"
```

Stop if nonzero. Open `Invoke-Item (Join-Path $candidate 'index.html')`. Inspect all images, especially narrow profiles, popup bounds, textarea and Side Nav intermediate state. Do not approve a defect. If all look correct:

```powershell
npm run test:browser:visual -- approve "$candidate" "$baseline"
npm run test:browser:visual -- compare $engine "$baseline" "$result"
```

Expected capture `passed:true`, 80 stable, 160 checks, zero compared. Expected comparison `passed:true`, `sameArtifacts:true`, 80 stable and 80 compared, 160 checks, no browser errors. Inspect the result gallery and upload its `manifest.json` plus the capture/approval evidence, not all PNGs unless there is a visual problem. Repeat independently for `firefox` and `webkit` if available, using separate directories; never compare Chromium against another engine's reference. First required 11.05 acceptance is Chromium visual baseline+comparison, with optional per-engine baselines expressly recorded as untested until completed. Cross-browser behavioral compatibility is a separate 11.04 gate; not replaced by this visual check. If a directory exists from a previous failed run, choose a new suffix rather than deleting it or overwriting anything.

Finally run the existing three-engine behavioral matrix on the new verified artifacts (single-engine reports and combined review if desired), native upgrade and package verification. Preserve 0.0.102 evidence; new 0.0.103 matrix reports include `launchMode`, so earlier reports cannot substitute. Visual captures are an opt-in gate outside the default build and framework aggregate; human approval cannot be silently automated. Comprehensive CI wiring stays in 11.09.
