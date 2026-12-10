# EUI-11.08: compiled performance regression (0.0.106)

## Scope and continuity

Build on the Phase 8 benchmark fixtures and existing package budgets. Use the already-installed isolated Playwright 1.58.2 Chromium full-browser headless channel; no additional browser or library dependency. Preserve both framework hydration runtimes, the ref/key forwarding guard, strict alternate Vue peer resolution, Vue feature flags, diagnostic hydration trace, npm error logging and child-process cleanup. No new component runtime changes relative to the final maintainer-corrected 0.0.105. The cumulative source overlay includes those changes. The preceding locked and compatibility workflows passed in separate maintainer runs; the combined same-artifact report and post-fix showcase evidence have not been independently reviewed. Consolidate this evidence in 11.09/11.10; do not claim a fully certified 0.0.105 matrix.

## Browser workloads

`npm run --silent test:browser:performance > performance-browser-106.json`

- Both lazy loader and individual registration, 39 registered elements in each fresh context. Eight render workloads per mode: one Button, 100 Icons, Tree/Dropdown/Calendar with 100 and 1,000 items. Dropdown has a 360 CSS-pixel host width and custom property, and requires concrete rendered width and all options. Cold first mount and update, two warmups, five recorded warm samples. Dataset construction is excluded. Mount/update timings include settling frames. Setup measures registration and imports, not first-paint or WAN timing. Font loads precede mount measurement. Report original timing samples, median, nearest-rank p95, DOM counts, and cold resource bytes (local uncompressed delivery, not network throughput).
- Six resource paths per mode: Dropdown, AutoComplete, Chips suggestions, Chips selected menu, Datepicker, Color Picker. Two warmup cycles and twenty recorded cycles per path. Each cycle opens, explicitly closes, opens and removes the host, reconnects the same host, opens and removes again. Required: three opens, one explicit close, two open disconnects, no remaining connected portal or fixture. This is a repeated lifecycle check, not a long-duration production soak.
- Collect Chromium CDP `Memory.getDOMCounters` and `Runtime.getHeapUsage` after explicit `HeapProfiler.collectGarbage` at the post-warmup baseline and after cycles 5, 10, 15, 20. Snapshot values are isolate/process-level, not solely attributable to EUI, and do not prove leak freedom. No listener monkeypatching or global GC disabling.
- Fresh context per case, fixed Date (February 15, 2024), UTC, en-US, 1280×900, scale 1, light/LTR, reduced motion, explicit packaged fonts. Local server permits only compiled assets and named fixture modules, has exact font aliases, no-store responses, and a realpath containment check. External browser requests fail. Errors and first failing case remain in JSON. No automatic relaxation or baseline replacement.

## Initial budgets

These are deliberately broad engineering safety ceilings, not performance claims or validated production SLAs. They are initial policy choices subject to measured evidence and explicit review. Registration <=15 seconds; each cold mount/update <=20 seconds; each warm p95 <=10 seconds. Maximum observed positive post-GC growth relative to the post-warmup baseline: 16 MiB used heap, 1,500 nodes, 200 JS event listeners, 2 documents. Hard deterministic cleanup is separate and always required. The report includes raw snapshots; a passing ceiling does not rule out smaller or longer-lived leaks.

The existing package raw/gzip/brotli, tarball, font and icon budgets remain unchanged. After a fresh build:

```powershell
npm run --silent audit:performance -- --label "0.0.106 fresh local build" > performance-package-106.json
npm run --silent verify:performance -- performance-package-106.json > performance-budgets-106.json
```

Report totals for the browser gate: 28 cases, 16 rendering, 12 lifetimes, 80 warm samples, 240 recorded cycles, 60 post-GC snapshots. Require exit 0, passed true, sameArtifacts true, sameFixtures true. Build guard detects stale host-attribute signatures and hashes dist/loader; this is not comprehensive build provenance. Reference timing comparison accepts two complete successful reports only, with identical fixture digest and recorded environment. Keep the first reviewed report unchanged. Later compare via:

```powershell
npm run --silent test:browser:performance -- --compare performance-browser-106.json performance-browser-current.json > performance-comparison.json
```

A warm p95 increase greater than 50% plus 50 ms is rejected. This comparison is machine-relative, no automatic approval or reference updates; rerun under controlled load if noisy. The first run establishes the reference; the absolute ceilings and lifecycle checks remain mandatory independently. Five samples means nearest-rank p95 is the maximum of the five, not a statistical tail-latency estimate. Cold measurements and other raw metrics are retained for review; relative gate focuses on warm p95 only.

## Local verification and limitations

47 focused tests, including 12 new performance matrix tests; all 302 tooling tests passed; unit fallback 596/599 with three existing Sass-dependent skips, no failures. 901 registered tests. API, tokens, CSS, source accessibility, metadata, native example typing, package verification and pack dry-run pass against reconstructed artifacts. No real current browser measurement or package budget certification from a fresh build in this environment. Full dependencies, Node type definitions and the actual isolated browser installation are unavailable; the stale compiled core is correctly rejected before browser launch. Run fresh typecheck and build, strict Node suite, then package budgets and browser matrix locally. The approved visual baseline's nine fixture files remain unchanged; comparing real screenshots across corrected builds remains a separate acceptance task. No fonts or compiled runtime files are distributed in this patch.

## Next

11.09 CI and quality gates: clean install, source-to-build provenance, strict report reconciliation, no silent skips, acceptance commands and complete evidence. 11.10 consolidate browser/framework/OS/performance/manual limitations and version claims.
