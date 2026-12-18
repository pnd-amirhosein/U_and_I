# Release candidate readiness

Version 0.0.117 is a private typography-independence source milestone, **not an accepted release candidate**. A candidate is the exact freshly compiled tarball with revalidated full clean-install evidence. Keep `private: true`, licensing/security gates and both reviewed compatibility and package-composition baselines. Archived distributions and ordinary builds are not production acceptance.

## 1. Inventory before an expensive run

From `@ilecy/ensemble-ui`:

```powershell
npm run --silent audit:candidate -- --cache-index --performance-reference .\performance-browser-106.json
```

This source-only audit inventories licensing blockers, selected static dependency findings, five lockfile registry origins, the producer default registry and optional cache URL keys, existing browser executables and provided references. `passed` means the source licensing/dependency inventories are structurally intact, not that any release is authorized. `candidateVerified`, `freshnessVerified`, `releaseReady` and `publicationAuthorized` remain false. Missing/invalid references and unavailable tools are explicit. The cache scan uses `npm cache ls --offline`, never installs or fetches packages, and may write normal npm diagnostic logs outside the source tree. Cache URL-key counts are hints only: content-addressed SRI, scoped registries, metadata, alternate keys, optional platform packages, and isolated consumer-profile packages are not resolved by this diagnostic. Even a completely indexed producer does not prove offline installation will succeed. No registry/lockfile mutation is performed.

The 0.0.114 offline installation failure requested the configured mirror's Angular tarball even though the reviewed lockfile uses npmjs URLs. npm's `replace-registry-host` configuration can substitute the registry host. The audit reports the default-registry prediction for `@angular/platform-browser` separately; it does not change the mirror, silently use another registry, fetch missing packages or fabricate SRI. Review the approved mirror and actual network/cache availability. A failure at installation has no reusable checkpoint; retain its logs and use a new external run directory.

## 2. Establish references and actual manual evidence

Preserve the explicitly approved Chromium visual baseline from Phase 11 and the successful post-clock-fix `performance-browser-106.json` as historical evidence. The 0.0.117 Hubot-only font profile changes the visual and performance fixtures; full preflight rejects the old references. Capture new evidence from a fresh build in the intended environment, review every affected visual case and performance metric against historical evidence (do not claim a like-for-like comparison), and explicitly approve a separate Hubot-only reference. Never overwrite the original approvals. The supplied source snapshot contains the performance report, not the approved screenshot directory. Do not create a replacement solely to pass a comparison. The reference validators check report contents and screenshot hashes; full preflight also rejects mismatching host OS, architecture, OS release, Node version or CPU where applicable, non-Chromium visual references, or disagreement between reference browser versions. Launch and fixture identity are verified during the actual matrix. If environment/fixture changes are legitimate, obtain a separately reviewed reference rather than modifying the existing one.

Prepare manual evidence outside the repository after actually exercising the intended candidate in the recorded environment. Generate a new version-specific unexecuted template:

```powershell
$manual = Join-Path $env:TEMP 'eui-manual-117.json'
npm run --silent test:browser:a11y:matrix -- --manual-template | Set-Content -Encoding utf8 $manual
```

Record the reviewer, browser/OS/assistive technology environment, and observed outcomes for keyboard, browser zoom/text enlargement, OS contrast, visual contrast and screen reader. Do not invent observations or transfer a prior version's approval. `not-run` must include a real reason; required checks must pass before the full run, and the final full artifact gate requires all five completed. A review of a development build is preliminary: confirm that the manually reviewed behavior is that of the exact candidate before final acceptance; the current manual schema records human observations and version, not an independent package hash attestation.

## 3. Plan the full run

Use the existing pinned Playwright 1.58.2 installation and previously approved browser environment. See [quality gates](QUALITY-GATES.md) and [release pipeline](RELEASE-PIPELINE.md). Example, with paths adjusted to actual local evidence:

```powershell
$qaTools = Join-Path $env:TEMP 'eui-qa-playwright-1.58.2'
$env:EUI_QA_PLAYWRIGHT_ROOT = $qaTools
$env:PLAYWRIGHT_BROWSERS_PATH = Join-Path $qaTools 'browsers'
$env:EUI_BROWSER_EXECUTABLE = Join-Path $env:PLAYWRIGHT_BROWSERS_PATH 'chromium-1208\chrome-win64\chrome.exe'
$env:CHROME_BIN = $env:EUI_BROWSER_EXECUTABLE
$env:PUPPETEER_EXECUTABLE_PATH = $env:EUI_BROWSER_EXECUTABLE
$baseline = Join-Path $env:LOCALAPPDATA 'EUI-visual\117-hubot-only-chromium-baseline'
$perf = (Resolve-Path (Join-Path $env:TEMP 'eui-performance-117-hubot-only.json')).Path
npm run --silent audit:candidate -- --cache-index --visual-baseline "$baseline" --performance-reference "$perf" --manual-review "$manual"
npm run release:pipeline -- plan --scope full --visual-baseline "$baseline" --performance-reference "$perf" --manual-review "$manual" --online
```

`plan --online` only describes an online run; the plan itself does not make a network request. Full preflight validates supplied references before npm installation. The existing quality runner revalidates references, actual environment, package bytes and reports during execution. Full plan success does not resolve any licensing/security blocker or prove cache completeness.

## 4. Execute only after prerequisites and authorization

First resolve the actual rights and dependency/security findings and obtain an approved registry/cache and permission to execute dependency lifecycle scripts. Record exact package identity, versions and integrity when reviewing any dependency change. Do not run `npm audit fix --force`, switch registries without approval or disable the gates. The current source has known open findings; the offline candidate inventory cannot certify a live audit. If a separate online audit is approved, run `npm run --silent audit:security` and retain its output; it does not install or fix dependencies. Review live results in addition to the static policy.

Use a new external directory; the previous failed directory remains evidence. For an explicitly authorized network-backed full run:

```powershell
$out = Join-Path $env:TEMP ('eui-release-117-full-' + (Get-Date -Format 'yyyyMMdd-HHmmss'))
npm run release:pipeline -- start --scope full --output "$out" --online --allow-install-scripts --visual-baseline "$baseline" --performance-reference "$perf" --manual-review "$manual"
```

The full run has 37 ordered quality stages (four isolated clean installations), including both framework profiles, three browser engines, automated and manual accessibility, visual and performance comparisons. Angular Web is included in source/security inventory, not separately installed by this plan. No production authorization is granted. If a post-compilation stage fails, resume is allowed only if the existing checkpoint, all inputs, environment and evidence remain valid. For pre-compilation failures use a new run directory. The final gate rereads licensing, security, distribution and contracts; unresolved rights/security/manual completeness block a full candidate tarball. Core scope is a private diagnostic only. Never distribute it.

Retain the complete external run directory, especially `run.json`, `quality/quality.json`, checkpoints, stdout/stderr logs and `runs/<n>/release.json`; if a verified local candidate is eventually produced retain its tarball and hashes. A full pass is still not publication authorization. Final production acceptance in 12.09 remains pending until evidence and outstanding decisions have been reconciled. No historical engineering report belongs in this maintained guide.
