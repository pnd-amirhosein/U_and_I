# EUI quality pipeline (11.09)

Run from `@ilecy/ensemble-ui` in a complete checkout with the four sibling showcase source trees. Never run two builds or two quality runs against the same checkout simultaneously. Keep evidence outside the repository. New evidence directories must not exist; reports and approved baselines are never overwritten. The parent directory must exist. Stop running development watchers before the clean build.

## Core scope (18 stages)

```powershell
$qualityRoot = Join-Path $env:LOCALAPPDATA 'EUI-quality'
New-Item -ItemType Directory -Force $qualityRoot | Out-Null
$out = Join-Path $qualityRoot '107-core'
npm run test:qa:quality -- --scope core --output "$out"
```

This invokes the same core/React/Vue/Angular build commands as `npm run build`, but separates the strict Node suite so its full structured report is retained. It generates assets, removes old output and verifies removal, builds all distributions, typechecks, verifies API/metadata/example/package contracts, validates the entire registered Node inventory (zero skips/todos/cancellations/failures), audits framework declarations, verifies the browser build guard, and checks package performance budgets. The source fingerprint is taken after asset generation, before cleanup; generated Stencil declarations and wrapper sources are excluded from canonical inputs. Generated distributions are covered by the published package fingerprint. Both fingerprints are checked throughout the post-build run, including a new pack inventory at the end. Fonts are hashed locally, not copied into evidence.

Core uses installed dependencies unless `--install` is supplied. `--install` runs `npm ci` in the producer (and the three required showcases in full scope) with strict peers and verifies package/lock bytes did not change. By default installation/packed consumer requests are offline; `--online` permits registry requests. Do not disable TLS, ignore peer conflicts or use `--force`. npm lifecycle scripts are not disabled for `npm ci`. Browser provisioning is external. For a core-only CI job, Puppeteer downloads can be explicitly disabled with `PUPPETEER_SKIP_DOWNLOAD=true`; no browser test is claimed in this scope.

`passed: true` for core is NOT full QA acceptance. `freshnessVerified: true` means this runner observed cleanup and successful build commands and checked the selected source/package bytes; it is not signed provenance or a reproducible-build certification. The pipeline does not hash every toolchain dependency, OS input or environment setting. The existing narrower browser build reports still correctly say `freshnessVerified: false`.

## Full scope (33 stages; 37 with clean installs)

Use the existing pinned Playwright setup, the browser used by the earlier Puppeteer diagnostics, and installed showcase dependencies. Run a current manual accessibility review using the existing template/reviewer before the full run. Use the actual accepted v0.0.103 Chromium visual baseline and **post-clock-fix** v0.0.106 performance reference from the same environment. Do not regenerate these merely to make a regression pass. A changed environment or fixture requires explicit new review, not a bypass.

```powershell
$qaTools = Join-Path $env:TEMP 'eui-qa-playwright-1.58.2'
$env:EUI_QA_PLAYWRIGHT_ROOT = $qaTools
$env:PLAYWRIGHT_BROWSERS_PATH = Join-Path $qaTools 'browsers'
$env:EUI_BROWSER_EXECUTABLE = Join-Path $env:PLAYWRIGHT_BROWSERS_PATH 'chromium-1208\chrome-win64\chrome.exe'
$env:CHROME_BIN = $env:EUI_BROWSER_EXECUTABLE
$env:PUPPETEER_EXECUTABLE_PATH = $env:EUI_BROWSER_EXECUTABLE
$env:PUPPETEER_SKIP_DOWNLOAD = 'true'
# Confirm the executable exists before continuing.
if (!(Test-Path $env:EUI_BROWSER_EXECUTABLE)) { throw 'Provision Chromium first' }
npm run --silent test:browser:a11y:matrix -- --manual-template > a11y-manual-107.json
# Fill in the actual human observations before continuing.
$baseline = Join-Path $env:LOCALAPPDATA 'EUI-visual\103-chromium-baseline'
$perf = (Resolve-Path .\performance-browser-106.json).Path
$manual = (Resolve-Path .\a11y-manual-107.json).Path
$out = Join-Path $qualityRoot '107-full'
npm run test:qa:quality -- --scope full --output "$out" --visual-baseline "$baseline" --performance-reference "$perf" --manual-review "$manual" --online
```

Add `--install` only when intentionally exercising clean installation (npm ci replaces node_modules; use a clean checkout and approved registry). A failed installation can leave incomplete dependencies. Do not use this flag on a working checkout in a restricted network. Full environment preflight and resumability are separate release-pipeline work; the current runner is fail-fast. Full scope includes all three browser engines, native upgrade, showcase sync and Forms tests, two packed framework profiles, rendered and manual accessibility, approved visual comparison and same-environment performance comparison. It rejects different package bytes between the actual tarball consumers and the producer. Full scope requires all mandatory gates; no selective skip flags. Optional manual assistive technology or OS contrast gaps are reported, not counted as passes. `cleanFullGate` is true only for a successful full run with explicit clean installation. This is a QA gate, not a production release authorization. No publishing is performed.

## Review and failures

```powershell
npm run test:qa:quality -- --review "$out"
```

Review is read-only with respect to the checkout/evidence. It rechecks exact ordered stage inventory, exit statuses, command arguments, output hashes, Node/npm/platform identity, current source and all published bytes, and revalidates structured child reports using the same validators. Full review also requires the original approved visual baseline path to remain available. It cannot independently establish whether a human review was honestly performed or a local report was intentionally forged. No reuse of an old successful build is allowed in a new run.

Each stage has `*.stdout.log` and `*.stderr.log`, and `quality.json` records completed/failed stages, first error, scope and provenance. The process returns nonzero on any failure. A new run uses a new directory. No automatic retries of failed checks or baseline replacement. Logs may contain environment paths and registry information; inspect before sharing. Only send the failing stage's logs and `quality.json` when debugging. Keep evidence private.

`docs/ci/quality-core.example.yml` is an opt-in GitHub Actions example for a private checkout. Copy it to the repository's `.github/workflows/` only if that is your CI platform, and configure the permitted registry and Node version. It is not activated automatically. Full acceptance remains a maintainer/CI workflow on a provisioned, comparable browser environment; the core CI example does not substitute for it.

## Final Phase 11 compatibility evidence (11.10)

After a successful **current full** quality run, use `npm run --silent test:qa:compatibility -- <evidence directory>` to perform read-only revalidation and emit the exact tested-version compatibility matrix. Core runs are intentionally rejected. See [Final compatibility matrix](COMPATIBILITY-MATRIX.md) for the full execution command and distinction between validated full scope and strict clean-install closure.
