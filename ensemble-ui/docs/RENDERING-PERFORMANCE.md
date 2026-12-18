# Rendering and reactive updates (EUI-8.03, v0.0.70)

## Scope and contracts

No public props, events, methods, CSS, tokens, SVG assets or dependencies change. This mission targets repeatable render-helper work and redundant state/DOM writes. Large datasets, calendar event indexing, overlay positioning and memory profiling remain in their dedicated Phase 8 missions.

| Path | Change | Invalidation / ownership |
| --- | --- | --- |
| `parseStyleString` | 64-entry FIFO cache of parsed declarations, strings up to 2048 characters | Exact CSS text key; always return a new object, including cache hits. Larger values bypass cache. |
| `getNativeAttributes` | 64-entry FIFO cache of normalized exclusion sets, serialized keys up to 1024 characters; one collection pass | Exact exclusion list contents, including mutated arrays; never cache host attribute values or returned objects. |
| `inheritIconPaint` | 128-entry FIFO cache of normalized artwork, source SVG up to 8192 characters and name up to 128 | Type/name plus exact source string; brand and missing icons bypass cache; replacement source recomputes. No DOM or consumer references retained. |
| Input / Textarea | Assign validation state only when validity or invalid message changes | Still evaluate every existing validation path, including custom callbacks; native validity is synchronized even when state identity is unchanged. Empty message differs from an absent message. |
| SelectionNavigation | Set/remove native combobox ARIA attributes only when different | Compare actual field attributes; repair consumer/renderer changes and clear obsolete controls and active descendants. Publish behavior, scroll and keyboard ownership are unchanged. |
| Radio focus | Write explicit tabindex on first synchronization and thereafter only if changed | Re-evaluate current inputs, disabled state and checked selection; replacement inputs and nested group ownership still handled. |

Caches deliberately hold only bounded strings and derived objects, not mutable consumer datasets, DOM elements or user callbacks. Cache misses can cost more than before; this is a trade-off, not universal acceleration. No changes to the asynchronous icon lookup from EUI-8.02.

## Accepted v0.0.69 measurement

The user supplied fresh-build-labelled Windows reports (artifact freshness is not independently verified). All 102 export targets exist; all eight browser scenarios completed. ESM Button/Icon entry 1,282,886 -> 90,880 raw bytes (-92.92%), gzip 340,822 -> 18,688, Brotli 307,394 -> 17,274. The Micro scenario loads 298,238 additional bytes only; plain Button, Dropdown and Calendar load no deferred artwork. Total npm tarball 3,296,889 -> 3,327,474 bytes (+0.93%). Cold Icon and Calendar samples and large Dropdown update timing worsened in the supplied run; the small sample size and frame-dependent settling prevent a causal attribution. Preserve this evidence in `scripts/performance/baselines/local-v0.0.69-summary.json`.

## Reproducible helper measurement

Run from `@ilecy/ensemble-ui`:

```sh
npm run --silent benchmark:rendering -- --runs 20 --warmups 5 --label "v0.0.70 current source" > performance-rendering-070.json
```

Each sample performs 10,000 calls, validates results, and excludes fixture construction. The repeated style workload cycles eight strings; unique style intentionally exceeds the cache; the native attribute workload passes a fresh equal exclusions array; repeated icon paint uses trusted Micro check artwork. The runner records raw samples, median and nearest-rank p95. This is elapsed source-helper time, including loop and result checks, not measured Stencil render counts or browser latency.

Same Linux x64 AMD EPYC 9V74, Node 22.16.0, alternative TS transpilation runner, separate consecutive processes, 20 samples/5 warmups per workload. Baseline uses the unchanged v0.0.69 helper source and exactly the new benchmark script. No timing-based test gate.

| Workload | v0.0.69 median (ms) | v0.0.70 median (ms) | Change |
| --- | ---: | ---: | ---: |
| Repeated styles | 42.477 | 0.390 | -99.08% |
| Unique styles | 44.035 | 52.616 | +19.49% |
| Native attributes | 34.993 | 6.999 | -80.00% |
| Repeated icon paint | 10.463 | 0.377 | -96.40% |

Raw results in `scripts/performance/baselines/rendering-source-v0.0.69.json` and `rendering-source-v0.0.70.json`. Results are machine/JIT/load dependent. The unique-style overhead is explicit; keep this workload for review. Source regression tests count writes and preserve identity, but do not assert actual Stencil render counts. Full typecheck, fresh build, compiled browser smoke and comparable browser timing require a fully installed local environment.

## Local acceptance

Run `npm run typecheck`, `npm run build`, `npm run pack:check`, `npm run test:browser:a11y`. Repeat `benchmark:rendering` and `benchmark:browser` with existing settings. Check dynamic styles and native attributes, validation messages, keyboard-driven comboboxes and radio tab stops. Preserve the previous browser scenario protocol to compare measurements. Browser settling includes animation frames and cannot isolate CPU time.
