# EUI-8.09: Phase 8 performance review and budgets

Release v0.0.79 closes the implementation portion of Phase 8, pending consumer acceptance. It starts at the approved v0.0.78 runtime; no component, stylesheet, generated asset, public API, dependency, compiler configuration or existing mandatory browser smoke test is changed. Versions v0.0.73–v0.0.75 remain retired. The optional resource diagnostic is corrected independently of runtime code.

## Resource diagnostic correction

The v0.0.78 diagnostic completed Dropdown on the user's Windows build, then timed out waiting for Autocomplete visibility. The actual component creates `suggestion-list eui-autocomplete-suggestions`; the diagnostic incorrectly looked for `.eui-auto-complete-suggestions` (the component tag is `eui-auto-complete`, but its popup class is not). This mismatch also affected connected-popup cleanup detection. Correct the selector, not the component. All six fixture selectors are checked against the exact component class producers; repeated source-level Dropdown/Autocomplete/Chips tests also verify the actual constructed class. The Chips selected-items test checks its separate menu class. No test is disabled or relaxed. The diagnostic now reports the scenario, warmup/recorded cycle, lifecycle stage, expected selector, connected host state, body children and browser errors if it fails. Browser errors are checked during warmups as well as recorded cycles.

This explains the observed selector timeout; it does not prove that the entire six-path compiled diagnostic will pass. The previous report terminated before a complete JSON report could be emitted; there is no verified heap baseline. Retest the corrected diagnostic against a fresh local build. Its DOM cleanup assertions remain deterministic; heap/node/listener counters remain advisory. See `RESOURCE-LIFETIMES.md` for methodology.

## Measured package budgets

Policy: `scripts/performance/budgets.json`. Baseline: the user's full v0.0.77 Windows package audit, summarized in `scripts/performance/baselines/local-v0.0.77-summary.json`. The report declares 102 valid exports, 674 published files, no missing exports, 1,288 icons and two canonical fonts. Artifact freshness is self-reported, not independently verified. These limits are reviewed starting points with deliberate growth headroom, not estimates of application bundle/network sizes.

| Metric | Baseline bytes | Limit bytes |
| --- | ---: | ---: |
| npm tarball | 3,051,490 | 3,350,000 |
| Unpacked package | 14,023,646 | 15,000,000 |
| Independent gzip total (level 9) | 3,365,830 | 3,700,000 |
| Independent Brotli total (quality 5) | 3,154,211 | 3,500,000 |
| Published font bytes | 294,808 | 320,000 |
| Eager icon source | 53,407 | 64,000 |
| Largest essential JS chunk raw | 91,850 | 110,000 |
| Largest essential JS chunk gzip | 18,952 | 24,000 |
| Largest deferred JS chunk raw | 357,836 | 420,000 |

As of 0.0.117 require only the canonical Hubot Sans path and no additional font files (200,000-byte font ceiling; the table above is historical), at least 102 verified export targets with no missing exports, at least 1,260 source SVGs (28 brand SVGs deliberately held for documented distribution permission) with matching registry entry count, and the separated essential/micro/mini/outline/solid marker groups in each of CJS, ESM, custom elements, lazy distribution and generated icon package paths. Every group must occur once per output family; a chunk must contain only one detected group. The marker method is heuristic, not a complete module graph analysis. Policy may need explicit review if supported formats, font assets, icon names or marker choices change. Do not silently relax it to accept a regression.

The checker requires the **complete** schema-1 package report, including inventory rows, not a summary. It reconciles byte/file totals, checks report version against the current package, validates file kinds and unique paths, and cross-checks icon evidence against the inventory. It accepts UTF-8 and BOM-prefixed UTF-16LE reports (Windows PowerShell). It exits nonzero on any failed check or malformed report; stdout is JSON on a completed check. It does not rebuild, recalculate bytes from disk or authenticate the report. Always generate the report from the current fresh build; do not edit the report's version to make it pass.

```powershell
npm run typecheck
npm run build
npm run pack:check
npm run test:browser:a11y
npm run --silent audit:performance -- --label "v0.0.79 fresh local build" > performance-package-079.json
npm run --silent verify:performance -- performance-package-079.json
npm run --silent audit:resources -- --runs 10 --warmups 2 --label "v0.0.79 fresh local build" > performance-resources-079.json
```

The new verifier is an explicit release check, not an automatic `build` or `prepack` dependency. `pack:check` continues to validate actual published paths and canonical font byte integrity. Nine new tooling test groups exercise passing/failing package, font, export, icon, version and report integrity cases and the resource selector contract. The full actual v0.0.77 report passed all 98 checks with its historical version supplied to the pure checker. Fresh v0.0.79 package acceptance is still required.

## Phase 8 measured review

| Mission | Result | Evidence |
| --- | --- | --- |
| 8.01 v0.0.68 | Reproducible inventory, source and compiled-browser workloads | `PERFORMANCE-AUDIT.md`, local .68 summary |
| 8.02 v0.0.69 | Separated icon registry; ESM Button entry 1,282,886 → 90,880 raw bytes | local .68/.69 package reports; 91,580 raw at .77 |
| 8.03 v0.0.70 | Bounded style, attribute and icon paint caches; skip redundant state/DOM writes | `RENDERING-PERFORMANCE.md`, source .69/.70 and local .70 |
| 8.04 v0.0.71 | Selection filtering, primitive membership, Tree projection and batched construction | `LIST-PERFORMANCE.md`, source .70/.71 and local .71 |
| 8.05 v0.0.72 | Render-scoped Calendar membership and geometry reuse | `CALENDAR-PERFORMANCE.md`, source .71/.72 and local .72 |
| 8.06 v0.0.76 | Audit and retain approved scheduler after rollback | `OVERLAY-AUDIT.md`, mock operation counts only |
| 8.07 v0.0.77 | Exclude duplicate WOFF2 publication copies | `ASSET-PERFORMANCE.md`, archive comparison and local .77 |
| 8.08 v0.0.78 | Logical release of obsolete IME snapshot; repeated cleanup tests | `RESOURCE-LIFETIMES.md`, 450 source lifecycle cycles |
| 8.09 v0.0.79 | Reviewed budgets, resource selector correction, repeated source measurements | This report and new raw samples |

### Equivalent Windows source and compiled-package comparisons

The user's reported Windows x64 i3-14100 / Node 22.23.2 evidence is retained in versioned local summaries. Do not compare it directly with Linux timing measurements.

| Workload | Original | Latest comparable local result |
| --- | ---: | ---: |
| Selection filter, 5,000, median | 4.92705 ms (.68) | 0.6028 ms (.72), 87.8% less |
| Month membership, 5,000, median | 61.20355 ms (.68) | 1.4192 ms (.72), 97.7% less |
| Month membership, 5,000, p95 | 64.8645 ms (.68) | 1.6486 ms (.72), 97.5% less |
| Overlap packing, 5,000, median | 1.5009 ms (.68) | 1.5176 ms (.72), 1.1% higher |
| ESM Button entry, raw | 1,282,886 B (.68) | 91,580 B (.77), 92.9% less |
| npm tarball | 3,296,889 B (.68) | 3,051,490 B (.77), 7.4% less |
| npm tarball after icon split | 3,327,474 B (.69) | 3,051,490 B (.77), 8.3% less |
| Unpacked package | 14,194,016 B (.68) | 14,023,646 B (.77), 1.2% less |

The tarball comparison is cumulative across releases. Controlled archived-artifact font exclusion comparison in .77 saved 295,059 compressed bytes (8.86%); the local .77 package has exactly two published fonts (294,808 bytes). Remaining duplicate JS output families are intentionally retained. Current package limits allow modest growth while detecting restoration of the large eager registry or duplicate font files. Icon registry sizes alone are not browser transfer sizes.

Browser .68 vs .72 on the same reported Windows environment: large Dropdown median update 83.35 → 83.50 ms; large Calendar median mount 37.7 → 30.45 ms, update 44.0 → 49.95 ms. Large Dropdown still has 5,025 document elements, Tree 3,112, Calendar 3,189. Frame settling and normal variation matter; no overall rendering speedup is established. The .69 report confirms ordinary Button/Tree/Dropdown/Calendar workloads do not fetch deferred icon artwork and the 100-icon workload fetches the micro group. First-use icon delay remains a trade-off.

### Repeated source review, v0.0.79

The existing unmodified computation, rendering and list benchmark runners were rerun with 20 repetitions and five warmups each (22 configurations, 440 recorded samples, 110 warmups). Linux x64 AMD EPYC 9V74, Node 22.16.0, UTC for date computation. TypeScript runners use the available alternative transpilation loader; Tree remains a mocked source harness. Results are in `scripts/performance/baselines/{computation,rendering,lists}-source-v0.0.79.json`. This is a new run, not a paired timing experiment on the prior Windows machine. All operation result counts were checked.

| Workload | Original controlled Linux median | Optimized release median | .79 review median |
| --- | ---: | ---: | ---: |
| Repeated style, 10,000 calls | 42.4775 ms (.69) | 0.3904 ms (.70) | 0.4125 ms |
| Unique style, 10,000 calls | 44.0345 ms (.69) | 52.6165 ms (.70) | 52.0585 ms |
| Native attributes, 10,000 calls | 34.9929 ms (.69) | 6.9988 ms (.70) | 7.0861 ms |
| Repeated icon paint, 10,000 calls | 10.4630 ms (.69) | 0.3768 ms (.70) | 0.3740 ms |
| Selection filter, 5,000 | 1.4541 ms (.70) | 0.6497 ms (.71) | 0.7690 ms (list runner) |
| Chips primitive membership, 5,000/500 selected | 106.2296 ms (.70) | 0.0839 ms (.71) | 0.0717 ms |
| Tree projection, 5,000 | 0.9308 ms (.70) | 0.4433 ms (.71) | 0.4342 ms |
| Month membership, 5,000 | 90.8681 ms (.71) | 1.7771 ms (.72) | 1.6831 ms |
| Overlap pack, 5,000 | 2.2880 ms (.71) | 2.2785 ms (.72) | 2.2356 ms |

Unique-style churn remains slower; no claim that caching universally helps. Object-heavy Chips retains deep comparisons. Browser update latency, per-workload median/p95, heap slope and node/listener counters are **advisory**, not hard timing/GC gates. Re-run on equivalent machines and profile reproducible regressions; no arbitrary time limits or heap thresholds. Source and browser assertions of output counts, ownership and cleanup remain mandatory within their respective suites.

## Outstanding work and release acceptance

- Retain overlay scheduling: redundant operations were measured but no reliable browser positioning benefit established. The styled-host hydration defect remains open for isolated Phase 11 investigation; this release does not attempt another runtime hotfix.
- Large list virtualization, dense DOM rendering and format deduplication require dedicated consumer/accessibility/visual evidence. Do not change approved layout or delete separate distribution targets merely to pass a budget.
- Verify Hubot-only package exclusion and retain independently licensed app fonts outside EUI; verify path-dependent declaration layout and actual framework consumption during later phases.
- Fresh Stencil compilation and full typecheck need the installed local project dependencies; archived artifacts do not represent v0.0.79. Chromium navigation was previously blocked by the container policy. The resource diagnostic is corrected and tested at source/selector level, not verified in freshly compiled browser execution here.
- Phase 8 acceptance: successful usual checks, current complete package report passing reviewed budgets, and resource diagnostic evidence if available (optional, not a mandatory build gate). No fabricated retention baseline. Phase 9 begins with framework integration audit in v0.0.80 after approval.
