# EUI-8.02 · Icon registry optimization (v0.0.69)

## Accepted reference

The v0.0.68 local Windows reports (Intel Core i3-14100, Node 22.23.2, Chrome 157) reconcile to 645 publishable files, 14,194,016 raw bytes, 3,296,889 npm tarball bytes, 102 verified export targets and eight completed browser scenarios. Freshness is user-labelled rather than independently attested. The source computation run has 180 samples. `scripts/performance/baselines/local-v0.0.68-summary.json` retains the package summary, browser resources and statistics, and transcribed computation medians/p95; it does not duplicate raw sample arrays or the full package file listing.

The plain Button scenario loaded `dist/esm/eui-button_2.entry.js` (1,282,886 decoded bytes), even without a visible icon. Dropdown and Calendar loaded that entry as well. This is measured browser evidence. The 31–50 ms warm browser timings include frame settling and are not pure CPU times.

## Architecture

- 76 essential SVGs: 19 library-owned names in all four existing types. These include checkbox states, navigation chevrons, input actions and status indicators, calendar, copy and spinner artwork. They are immediately available synchronously.
- 1,212 remaining SVGs, 303 per type, in four explicit dynamic-import modules. The generated name manifest is shared when all types have the same names, and supports distinct lists otherwise.
- The generator preserves exact original SVG content after the pre-existing newline stripping. A synchronous internal aggregate (`packages/icons/index.ts`) still exposes all keys in original filename sort order, but the component imports `lookup.ts`, never the aggregate. There is no new public export.
- Known deferred names cause at most one concurrent import per type, with a module-lifetime cache after success. Missing names do not initiate an import. Failed loads clear our pending map; a later request can attempt the import again, although a browser/bundler may cache failures.
- Initial loading waits for the selected artwork; changed uncached props temporarily render the existing empty wrapper rather than a stale SVG or misleading missing message. Old resolutions cannot override current props or disconnected instances. Reconnection looks up the current props. The original missing fallback is used on missing names or load failure.
- All styles, paint inheritance, accessibility ownership, props, events, framework wrappers and original SVG files are unchanged. Arbitrary consumer-selected icons can have a first-use delay; all four types remain available offline when their built chunks are served alongside the library. No remote icon service is used.

## Measured source footprint

Fixed compression settings from EUI-8.01: gzip 9, Brotli 5. Decimal bytes. These are source measurements, not compiled artifact measurements.

| Source | Raw | Gzip | Brotli |
|---|---:|---:|---:|
| v0.0.68 monolithic registry | 1,243,697 | 334,983 | 302,239 |
| v0.0.69 eager essential + manifest + lookup (concatenated) | 53,407 | 13,329 | 12,579 |
| Micro deferred | 297,643 | 83,058 | 79,532 |
| Mini deferred | 322,041 | 92,544 | 88,260 |
| Outline deferred | 220,494 | 52,073 | 50,351 |
| Solid deferred | 357,221 | 99,423 | 95,502 |

The eager raw source is 95.7% smaller than the old monolithic registry. The complete registry payload is essentially unchanged; total package size may rise slightly due to extra chunks. The combined source comparison excludes component code and compiler output. It does not predict exact network bytes or latency. `icon-source-v0.0.69.json` records actual source hashes and sizes.

## Verification

Nine added tooling groups cover all SVGs and aggregate order, immediate controls, unknown names, same-type concurrency and cached access, rejected imports, initial readiness, stale results, disconnection/reconnection and audit detection. Source tests use transpiled TypeScript and mocked Stencil decorators. A separate actual CommonJS-transpiled lookup test verified that essential/missing requests load zero deferred modules, then only requested Micro and Outline modules. Strict lookup and focused Icon typechecking passed with temporary Stencil declarations. 33 tooling tests and 558 unit groups registered: 588 passed, 3 existing Sass-dependent skips, no failures. CSS/token/API/accessibility gates passed. Full typecheck blocked by absent local Node typings; fresh Stencil build and actual dynamic chunk boundaries still require local verification.

## Local acceptance and comparable measurements

Run `npm run typecheck`, `npm run build`, `npm run pack:check`, `npm run test:browser:a11y`. The smoke suite now exercises all four deferred types, cached changes and missing-to-essential recovery in its existing four configurations. No installation changes required.

Then use the same local machine and settings:

```powershell
npm run --silent audit:performance -- --label "v0.0.69 fresh local build" > performance-package-069.json
npm run --silent benchmark:browser -- --runs 10 --warmups 2 --label "v0.0.69 fresh local build" > performance-browser-069.json
```

Compare actual loaded JavaScript resources (not the entire npm package) for equivalent scenarios. `iconChunkEvidence` in the package audit identifies files containing two representative keys for each registry group; match those paths to browser resources. The old `iconRegistryEvidence` marker remains for backwards comparison and now may identify a Micro-only shard rather than a complete registry. A plain Button should load no deferred artwork groups; the 100 Micro icon scenario should require only Micro in addition to essentials. This remains a target until tested in compiled output. Confirm no 404s or runtime errors, all four SVG types work, and existing control icons appear immediately. Check all four consumer showcases, including lazy icons in React/Vue/Angular and direct custom elements. If all icon types are used, all four modules may eventually load. Preserve the same fixture version for like-for-like timings; no computation change in this release.
