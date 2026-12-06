# EUI-8.05: Calendar performance (v0.0.72)

## Scope

Baseline v0.0.71 is approved. The v0.0.71 Windows browser and list reports are retained as `scripts/performance/baselines/local-v0.0.71-summary.json` (browser raw samples, rounded list summary). Browser update medians at 1,000 entries were 50.10 ms Tree, 83.40 ms Dropdown and 43.00 ms Calendar; DOM counts are unchanged from v0.0.70. These frame-settled measurements do not establish pure CPU cost.

## Event projection

Month previously called `getEventsOfTheDay` 42 times, Week seven times. `getEventsByDay(events, dates)` now builds local midnight bounds once per requested day, sorts those bounds while retaining input indices, validates each event once, binary-searches the earliest possible intersection, and appends the original event reference to each matching day. With monotonic bounds the work is O(D log D + E log D + K), where D is displayed days, E supplied events, K event/day memberships (plus a possible constant number of boundary checks per event). A linear fallback handles nonmonotonic end bounds. Each output bucket is independent; duplicate requested dates and duplicate event references are preserved. Source event ordering is unchanged. No persistent event cache or consumer data mutation is introduced; in-place edits become visible on the next render, without promising that Stencil automatically detects in-place edits.

Positive intervals have exclusive midnight ends; zero-duration events are points. Calendar day boundaries are constructed in local civil time rather than adding 86,400,000 ms. Invalid dates and malformed intervals are rejected as before. Long-running events are clipped to requested days; no iteration over their full lifetime. Date subclasses with side-effectful accessors are not a supported stable data contract; validation now executes once per projection rather than once per day.

`eventGeometryForDay` prepares wall-clock clipping bounds and scale once per visible timed day, retaining `eventDayGeometry` as a compatibility helper. Week and Day reuse those bounds for each pack; point events, fractional hours, the fixed 24-hour grid and invalid-scale behavior are unchanged. Month, Week and Month Card hoist month bounds and today's key out of cell rendering, so a render uses a consistent current-day snapshot. Existing packing, Persian/international holidays, navigation, Datepicker and CSS remain unchanged. An exploratory pack allocation change was discarded because it did not demonstrate reliable benefit. No virtualization or DOM footprint reduction is claimed.

## Measurements

Same Linux x64 host, AMD EPYC 9V74, Node 22.16.0, UTC; deterministic fixtures at 100, 1,000 and 5,000 events, five warmups and twenty measured repetitions, dataset creation excluded. Before and after use the same workload and expected total memberships; only the implementation changes. Raw reports `calendar-source-v0.0.71.json` and `calendar-source-v0.0.72.json` retain all nine workloads and samples. Selection and packing remain unchanged controls, and variation is retained.

| Events | Previous median (ms) | Indexed median (ms) | Previous p95 (ms) | Indexed p95 (ms) |
|---:|---:|---:|---:|---:|
| 100 | 1.8564 | 0.1165 | 2.1272 | 0.1585 |
| 1000 | 18.2346 | 0.4220 | 18.7063 | 0.6775 |
| 5000 | 90.8681 | 1.7771 | 93.3032 | 2.0577 |

The 5,000-event median reduction is approximately 98%; these are source helper timings, not browser render measurements. Browser fixture workloads are unchanged to preserve comparability.

## Verification and local acceptance

Seven regression groups cover independent reference membership, 5,000 events, source order and identity, duplicate/invalid/unordered dates, extreme dates, live mutation, DST transitions, geometry and Month/Week rendering. All 33 focused tests passed; the 22 Calendar performance/hardening tests also passed in Asia/Tehran and America/New_York. Source suite: 576 of 579 unit tests passed (three Sass-dependent skips), 33/33 tooling tests, all four architecture gates. Focused strict TypeScript check used archived Stencil declarations and temporary Floating UI declarations. Full typecheck is blocked by missing Node type definitions in the authoring environment. Fresh compiled browser scenarios, including dense replacement across Month/Week/Day, are not executed here.

Run after patching:

```sh
npm run typecheck
npm run build
npm run pack:check
npm run test:browser:a11y
npm run --silent benchmark:computation -- --runs 20 --warmups 5 --label "v0.0.72 current source" > performance-computation-072.json
npm run --silent benchmark:browser -- --runs 10 --warmups 2 --label "v0.0.72 fresh local build" > performance-browser-072.json
```

Compare computation membership with the v0.0.68 Windows baseline (same deterministic event data and grid). Compare compiled browser reports on the same host; frame settling and noise may obscure CPU savings. No performance gate added until EUI-8.09.
