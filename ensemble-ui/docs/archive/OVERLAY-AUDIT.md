# EUI-8.06 | Overlay positioning: audit and retain

Release: **v0.0.76**. Baseline: user-approved v0.0.72. Versions v0.0.73–v0.0.75 were rolled back after the styled-host compiled browser test repeatedly failed on Windows. The user confirmed the rollback was clean and approved the audit-and-retain approach. Those version numbers are not reused.

## Decision

Retain the v0.0.72 runtime, generated-asset inputs, CSS, public contracts, build commands and existing browser smoke tests without modification. This mission is a completed investigation, not a delivered runtime optimization. The remaining improvement candidates are deferred pending measured browser evidence and a reliable compiled reproduction environment.

## Source audit

Five components use six popup paths through `packages/core/utils/helpers/floatingOverlay.ts`:

| Owner | Path | Geometry / theme source | Placement |
| --- | --- | --- | --- |
| Dropdown | Suggestions | Input border wrapper / native input | bottom-start, matched width |
| Autocomplete | Suggestions | Input border wrapper / native input | bottom-start, matched width |
| Chips | Suggestions | Input border wrapper / native input | bottom-start, matched width |
| Chips | Menu | Input border wrapper / native input | bottom-start, matched width |
| Datepicker | Calendar | Input border wrapper / native input | bottom-start, matched width |
| Color Picker | Color editor | Trigger / trigger | top, 8px gap, natural width |

`positionInputOverlay` falls back to the input when the expected field wrapper is absent. Default gap is 6px and viewport padding 8px. The adapter uses Floating UI `autoUpdate` and `computePosition` with offset, flip and shift, using absolute positioning. Each notification reads the current anchor width where applicable and starts a measurement. `overlayPosition.ts` owns an increasing revision and checks its scope signal and connectivity before accepting coordinates; obsolete resolutions cannot overwrite the newest accepted position. The first accepted result invokes the optional first-position callback once. Detachment detected during an update hides an orphan; there is no claim of continuous detachment detection.

Each open popup also binds its theme via `bindOverlayTheme`: the document-level theme event, a direction-only MutationObserver on the two ancestor chains, and OS dark-scheme media changes. On refresh it removes its own previous mirrored values before inspecting source, parent and destination computed styles, preserving popup-local overrides. It visits the registered token list (292 generated names in this revision) plus font-family and direction. There is an additional computed-style read for native direction when no explicit `dir` exists. These calls are potential costs, not measured forced layouts. `ThemeStyle` tracks ownership including declaration priority. Closing disposes observer and theme resources via `CleanupScope`; each component has its own positioning scope (Chips has two). Existing scope tests establish logical cleanup, not a measured heap-retention guarantee.

## Reproducible operation audit

Optional standalone command, run from the library directory after normal dependency installation:

```sh
node scripts/performance/audit-overlay-operations.mjs
```

This invokes the actual unchanged source positioner and CleanupScope through the established TypeScript source harness, with an instrumented mock observer, geometry provider and style proxy. No application, compiler output or browser is modified. It asserts final geometry, disposal exactly once and ignored stale callbacks after closing. Output includes source hashes; the saved run is `scripts/performance/baselines/overlay-audit-v0.0.76.json`.

| Notifications after initial positioning | Mock measurements | Mock width reads | Style assignments |
| --- | ---: | ---: | ---: |
| One | 1 | 1 | 4 |
| 1,000 in one synchronous burst | 1,000 | 1,000 | 1,003 |
| 1,000 changing, batches of ten | 1,000 | 1,000 | 1,300 |
| 1,000 stable, separate microtask checkpoints | 1,000 | 1,000 | 4,000 |

All four scenarios finished with the expected geometry and a single observer disposal. The initial setup has one measurement, one width read and seven assignments in this mock. Assignments are not browser mutations, computed-style recalculations, or forced layouts; the mock does not run Floating UI, theme mirroring or paint. These stress workloads are not observations of actual notification frequency. No latency claims are made. The previous reverted batching experiment reduced operation counts but had mixed mocked elapsed times, with no verified real-browser latency benefit. It is not reinstated.

## Local compiled evidence

The user's v0.0.72 Windows browser report ran eight scenarios, ten recorded repetitions and two warmups per scenario. The report's build label is self-reported (`freshnessVerified: false`). The Dropdown benchmark opens the popup, validates all option rows and visibility, waits for child icon hydration, then settles two animation frames. It does not isolate positioning.

| Dropdown size | Median open/update | p95 | Document elements |
| ---: | ---: | ---: | ---: |
| 100 | 49.95 ms | 50.40 ms | 525 |
| 1,000 | 83.50 ms | 133.30 ms | 5,025 |

The 1,000-item v0.0.71 median was 83.40 ms; no material change in this sample. The main cost could lie in constructing and hydrating thousands of nodes, frame settling, positioning, or other work. No attribution is possible from the aggregate. The local computation report also confirms the approved Calendar improvement (5,000-event median 61.20355 ms in v0.0.68 versus 1.4192 ms in v0.0.72). The extracted local aggregates are preserved in `scripts/performance/baselines/local-v0.0.72-summary.json` with environment and methodology, not represented as a new run.

## Unresolved defect and future work

The rejected v0.0.73–v0.0.75 releases exposed a styled-host Dropdown hydration failure. The reported compiled stack ends in Stencil `setAccessor` attempting an indexed CSSStyleDeclaration write. The host is marked hydrated but has no editor. Two attempted corrections did not resolve it on the user's fresh local build. The precise forwarding path on that build remains unverified. Do not treat the rollback, mock tests or this audit as a fix. Do not assume the Stencil cache was the cause. The approved smoke suite is unchanged; the failed added scenario is not reintroduced as a mandatory gate.

Revisit in Phase 11 (or separately sooner if a production consumer reports the defect): reproduce the styled-host case on an unmodified fresh build; capture the actual vnode style value and originating component/props at the setter; identify the source path and fix it in isolation. Keep ordinary host styles and existing internal styling contracts distinct. Add a compiled regression only when the root cause is established. This defect is not evidence that the positioning scheduler caused the render failure.

Future optimization entry criteria:

1. Establish real-browser traces of notification count, `computePosition` calls, synchronous layout/style reads, CPU time and frame latency in ordinary open, scroll, resize, theme switch and close/reopen sequences, not only synthetic bursts. Separate construction/hydration from positioning.
2. Exercise all six popup paths, both directions, both themes, explicit popup-local overrides and natural-width Color Picker; include multiple open overlays, detached anchors and out-of-order results.
3. Evaluate one change at a time (e.g. skip unchanged writes, then coalescing if warranted); measure median and tail latency using equivalent fixtures on the same machine. Retain the initial positioning and stale-result semantics. Do not persistently cache computed cascade values or geometry without invalidation evidence.
4. Adopt changes only after fresh compiled correctness checks and measurable representative benefit. Preserve existing baseline if evidence is inconclusive.

EUI-8.08 should audit resource retention; EUI-8.09 should not invent overlay timing budgets from these mock counts. Phase 11 owns stronger compiled reproduction and browser coverage. No extra benchmark report is required from the user to accept this audit release. Normal clean build and unchanged browser smoke checks remain appropriate.
