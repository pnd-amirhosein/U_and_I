# Final Phase 11 compatibility matrix (EUI-11.10, v0.0.108)

This is the evidence-driven acceptance procedure, not a pre-populated support certification. Historical maintainer confirmations and individually successful v0.0.105 profiles are useful regression history but cannot substitute for a current full same-package run. v0.0.107 core review was reported successful by the maintainer; its `cleanFullGate: false` is intentional. The final matrix must use v0.0.108 evidence.

## Declared ranges versus tested coverage

| Area | Required observed coverage |
| --- | --- |
| Native browser | Chromium, Firefox, WebKit Playwright 1.58.2; exact runtime versions recorded; lazy and individual registration |
| Compiled contracts | 39 tags in each mode per engine; 234 rows and styled-host probes |
| E2E | 48 workflows and 240 ordered checkpoints across the three engines |
| Angular | 20.3.30 / 20.0.0 packed raw and wrapper JIT Forms; existing showcase CLI/Karma tests separately |
| React / React DOM | 19.2.8 / 18.3.1 with React Hook Form 7.54.2; representative SSR and client hydration |
| Vue | 3.5.42 / 3.4.38 with VeeValidate 4.14.7 and Vue Router 4.5.1; representative SSR and client hydration |
| Native upgrade | 8 groups across both registration modes, not framework hydration |
| Visual | Chromium, 80 cases compared to approved 0.0.103 screenshots in the matching environment |
| Accessibility | Chromium, 40 cases, 290 checks, 18 sampled contrasts; separate current manual review |
| Performance | Chromium, 28 cases, 80 warm samples, 240 cycles, 60 post-GC snapshots; compare to the post-clock-fix 0.0.106 reference |
| Node / npm / OS | Exact versions and host from the full quality run; no extrapolation to untested operating systems |

Declared package peer ranges are reported separately from the actually installed versions and consumer lock digests. They are not exhaustive tested support. The packed matrix validates representative Input hydration in React and Vue; importing their wrapper barrels no longer eagerly registers custom elements. Do not mix explicit raw-element registration or lazy loader registration with wrapper-managed hydration. For multi-root/selective hydration and externally pre-registered elements, establish a compatible registration boundary or use a client-only subtree. Angular SSR/hydration, real Safari, mobile devices, assistive-technology certification, all peer combinations and production release readiness remain outside this gate.

## Run the final gate

See [Quality gates](QUALITY-GATES.md) for all prerequisites and recovery instructions. Use an authorized clean checkout or backup, approved registry, unchanged approved baselines and the previously working Playwright/Chrome installation. Stop dev watchers. `--install` replaces node_modules in the producer and three showcases. Do not delete the browser installations or reset the npm cache. If clean installation is not feasible, omit `--install`; the report can validate the full behavioral scope, but strict closure remains pending. Do not disable TLS, override peers or silently replace baselines.

From `@ilecy/ensemble-ui` in PowerShell:

```powershell
$qaTools = Join-Path $env:TEMP 'eui-qa-playwright-1.58.2'
$env:EUI_QA_PLAYWRIGHT_ROOT = $qaTools
$env:PLAYWRIGHT_BROWSERS_PATH = Join-Path $qaTools 'browsers'
# Preserve your actual working executable if different.
$env:EUI_BROWSER_EXECUTABLE = Join-Path $env:PLAYWRIGHT_BROWSERS_PATH 'chromium-1208\chrome-win64\chrome.exe'
$env:CHROME_BIN = $env:EUI_BROWSER_EXECUTABLE
$qualityRoot = Join-Path $env:LOCALAPPDATA 'EUI-quality'
New-Item -ItemType Directory -Force $qualityRoot | Out-Null
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$manual = Join-Path $qualityRoot "108-manual-$stamp.json"
npm run --silent test:browser:a11y:matrix -- --manual-template > "$manual"
# Fill reviewer, environment, actual observations and statuses. Recheck the
# required keyboard, zoom and contrast items; record optional unavailable AT/OS checks.
notepad "$manual"
npm run --silent test:browser:a11y:matrix -- --review-manual "$manual"
# Stop on nonzero exit; do not mark unexecuted tests as passing.
$baseline = Join-Path $env:LOCALAPPDATA 'EUI-visual\103-chromium-baseline'
$perf = (Resolve-Path .\performance-browser-106.json).Path
$out = Join-Path $qualityRoot "108-full-$stamp"
npm run test:qa:quality -- --scope full --install --online --output "$out" --visual-baseline "$baseline" --performance-reference "$perf" --manual-review "$manual"
```

If references were archived elsewhere, supply the actual approved paths. For clean installation use the same authorized registry that worked during 11.07. A failure is not acceptance; preserve `quality.json` and the first failed stage logs. Do not run a separate build between successful quality execution and its read-only compatibility review.

```powershell
$compat = Join-Path $qualityRoot "108-compatibility-$stamp.json"
npm run --silent test:qa:compatibility -- "$out" > "$compat"
$LASTEXITCODE
$r = Get-Content "$compat" -Raw | ConvertFrom-Json
$r.passed
$r.phase11Ready
$r.cleanFullGate
$r.coverage
$r.outstanding
```

The reporter invokes the existing quality reviewer in a child process (no build/test execution), rechecks evidence hashes, requires the current full scope, and reconciles the three browser identities, consumer browser identities, host platform, core digest and installed package digest. It reports exact versions, measured coverage, baseline identities and manual gaps. It never writes to the approved baseline or quality evidence directory. `passed: true` means full compatibility evidence was reviewed successfully. `phase11Ready: true` additionally requires the successful clean full gate. `productionReady` is always false in this report. Optional screen-reader or OS contrast gaps are reported, not counted as passes; required manual checks or any known failure block the gate. Save the report outside the source checkout. Keep private evidence and screenshots locally and do not distribute font assets in reports.

## Phase 12 boundary

Phase 11 closure is the completion of the stated QA scope, not production release authorization. Phase 12 separately owns production audit, asset licensing and redistribution, dependency/security review, publishing/distribution, versioning, release automation, migration/integration guidance, release candidate, final acceptance and stable release/maintenance. No publication or automatic baseline replacement occurs here.
