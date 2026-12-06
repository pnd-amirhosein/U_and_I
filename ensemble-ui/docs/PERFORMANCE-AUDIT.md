# EUI-8.01: Performance and bundle-size audit

Phase 7 is approved at v0.0.67. v0.0.68 establishes a reproducible performance measurement protocol without changing runtime components, CSS, public APIs or dependencies. Performance improvements and enforced budgets are later missions; do not treat this audit as proof of speed or a performance gate.

## Establish a comparable baseline

From `ensemble-ui`, with the existing development dependencies installed:

```powershell
npm run build
npm run pack:check
npm run --silent audit:performance -- --label "v0.0.68 fresh local build" > performance-package.json
npm run --silent benchmark:computation -- --runs 20 --warmups 5 --label "v0.0.68 local source" > performance-computation.json
npm run --silent benchmark:browser -- --runs 10 --warmups 2 --label "v0.0.68 fresh local build" > performance-browser.json
```

Run the browser command after the build, with the existing Puppeteer-compatible Chrome installed (`npx puppeteer browsers install chrome` if missing). An existing browser can be selected through `PUPPETEER_EXECUTABLE_PATH`. Use the same browser, machine, power mode, viewport, OS, timezone, Node version, repetition counts and datasets for before/after comparisons. Avoid running concurrent builds or other intensive workloads. `--label` is a user-provided provenance label, **not a freshness verification**. The script cannot prove the output matches the source. Preserve the baseline JSON files outside the generated `dist` directories and keep them with the project records. Use `npm run --silent` so stdout is JSON rather than npm's command banner. If using Windows PowerShell 5.1, redirected files may be UTF-16; use `Out-File -Encoding utf8` if a downstream JSON reader requires UTF-8.

### Distribution inventory

Uses npm's actual publish selection (`npm pack --dry-run --offline --ignore-scripts --json`), without rebuilding, installing, or contacting the registry. Measures raw byte counts, independent per-file gzip level 9 and Brotli quality 5 sizes, SHA-256 hashes, group totals, file-type totals, byte-identical duplicates, npm pack's tarball size, direct runtime dependency declarations/locked versions, and icon source inventory. Declared export completeness is checked using existing package tooling; missing targets are reported without hiding the measurements. The command is informational; run `pack:check` separately as the acceptance gate.

The sum of independently compressed files is not a compressed tarball or a browser's network cost. Alternative ESM/CJS/collection/custom-element formats are not necessarily all loaded by a consumer. Duplicate hashes are evidence of repeated bytes, not proof of redundant runtime downloads. The `micro/academic-cap` marker identifies candidate JavaScript files containing the icon registry, not a source-map-based attribution of every byte. No tree-shaking or framework application bundle cost is inferred from inventory alone.

### Computation benchmarks

Three deterministic source helper cases at 100, 1,000 and 5,000 entries: nested-label selection filtering, Calendar month event membership (all day cells), and overlap packing. Data creation is outside measured time. Each operation checks the result count before accepting a sample. Warmups are excluded; reports include raw samples, minimum, median, nearest-rank p95 and maximum. These are elapsed helper timings, not browser rendering timings. JIT, GC and host noise can cause non-monotonic results. The bundled baseline in `scripts/performance/baselines/source-v0.0.68.json` was run through the available alternative TypeScript runner, not the project's `tsx` binary. Prefer repeated measurements on one stable machine for optimization decisions.

### Browser benchmarks

Uses the existing Puppeteer dependency and real lazy Stencil loader; a loopback server provides the compiled JS, CSS, font files and fixtures. Eight scenarios: single Button, 100 icons, Tree/Dropdown/Calendar each at 100 and 1,000 entries. Scenarios measure mount/hydration and a deterministic update (disable Button, change icons, replace Tree dataset, open Dropdown with all options, replace Calendar events). Assertions verify rendered output before recording timings. Each case starts on a fresh page with HTTP cache disabled, records first sample separately, then warms up and records subsequent samples in the same document. Mount and update timings include two animation frames for settling and may include browser scheduling, style/layout and module loading. They are not pure CPU measurements, paint traces, or real network timings. DOM counts include the detached popup in document totals but exclude shadow roots; resource timings record decoded and encoded body sizes from the uncompressed local server. Reduced motion, light appearance, LTR and 1280x900@1 are fixed. Browser and server are closed on failure. No framework application bundle, physical device, memory retention or cross-browser claim is made.

## Recorded evidence and limitations

The reconstructed v0.0.68 source includes compiled outputs originating in the supplied v0.0.50 archive. Those compiled artifacts predate Phase 7 and lack the Angular Forms export files. The historical package inventory in `scripts/performance/baselines/archive-inventory.json` explicitly distinguishes that mixed artifact/source state. It is not a valid fresh v0.0.68 distribution baseline. Current-source computation measurements are separate. Browser measurements could not be completed because Chromium navigation to the local fixture was blocked by an administrative policy; fresh compilation and browser measurements remain local acceptance work. No runtime optimization, performance improvement or stable budget is claimed yet.

## Next missions

8.02 icon registry; 8.03 rendering/reactivity; 8.04 large lists and trees; 8.05 Calendar calculations; 8.06 overlay positioning; 8.07 CSS/fonts/assets; 8.08 memory/resource lifetimes; 8.09 compare equivalent baselines and establish reviewed budgets. Do not weaken approved behavior or visual design to improve a synthetic benchmark.
