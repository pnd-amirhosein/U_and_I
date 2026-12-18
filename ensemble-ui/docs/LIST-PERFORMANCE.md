# EUI-8.04: Large lists and trees (v0.0.71)

## Scope

The Windows v0.0.70 report contained 5,025 document elements for the 1,000-option Dropdown and 3,112 for the 1,000-node Tree. The observed Dropdown median open-and-settle duration was 83.35 ms (p95 100 ms). The eight previous browser workloads remain unchanged for longitudinal comparison. The user-supplied browser report and rounded rendering summary are preserved in `scripts/performance/baselines/local-v0.0.70-summary.json`; build freshness is self-reported.

## Changes

- `selectionOptions` creates the unique option snapshot in one pass; source order, nullish exclusion and SameValueZero deduplication are unchanged. Direct scalar `deepGet` bypasses recursive path traversal; array and nested paths preserve existing behavior. Single resolved labels avoid extra filter/slice/map allocations. `searchOptions` uses the successful field lookup for both the label and uncapped matching rather than repeating it. Failed reads retain the fallback label and retry path. Consumer data remains live on each search; a successful side-effectful getter now runs once per candidate lookup rather than twice on a miss. This intentionally assumes a stable value for one filtering operation, not across operations.
- `deepEqual` avoids cycle-map allocation for equal references and primitive mismatches. Chips builds a per-popup primitive membership Set and a list of object values. Primitive semantics (including NaN and signed zero) agree with deepEqual; objects continue using the original cycle-safe structural comparison, including Dates and non-plain identity. The index does not persist between renders or change accepted selection arrays. Object-heavy selections can still cost O(options × selected objects).
- Dropdown, Autocomplete and Chips construct rows in a DocumentFragment, then append the batch before attaching navigation and positioning. Row markup, artwork, callbacks, ordering, and ARIA selection are unchanged. This reduces individual appends to the connected popup; it does not reduce final DOM count or prove fewer layouts. The compiled smoke suite now checks 1,000 choices per component, keyboard access to the last option, and canonical selection payloads in its existing direction/theme matrix.
- Tree projects rows into arrays without per-node copies of the ancestor Set; back-edges are skipped and shared branches remain legal. Visible projection uses one accumulator. A keyboard action shares one fresh projection rather than rebuilding for row validation, navigation and focus; focus event handling still revalidates live data. Actual tab-index values are compared before writes. The depth cap, source paths, collapsed DOM and animation remain unchanged.

## Measurement protocol

Run `npm run benchmark:lists -- --runs 20 --warmups 5 --label "v0.0.71 current source"`. The runner uses deterministic fixtures at 100, 1,000 and 5,000 entries. It times handwritten source helpers and a Tree projection through the existing source fixture (mocked Stencil); data construction and transpilation are outside samples. Each result is checked against its expected count. Chips membership includes building the Set for 10% selected primitive values. The same script was copied to a separate v0.0.70 checkout, with its fallback performing the original per-option `some(deepEqual)` operation. No real browser DOM, layout or paint is measured by this command.

| Workload (5,000 entries) | v0.0.70 median | v0.0.71 median |
|---|---:|---:|
| Selection filtering | 1.4541 ms | 0.6497 ms |
| Chips primitive membership | 106.2296 ms | 0.0839 ms |
| Tree visible projection | 0.9308 ms | 0.4433 ms |

Raw samples, min/median/p95/max, environment and settings are in `scripts/performance/baselines/lists-source-v0.0.70.json` and `lists-source-v0.0.71.json`. Sequential runs on one Linux machine are subject to JIT and system load. Do not compare these with Windows timings as same-machine speedups.

## Compatibility and limits

No public API, stylesheet, token, dependency or icon artwork changes. Virtualization, lazy collapsed branch DOM, invisible checkmark elimination and partial row rendering were evaluated as possible future work but not implemented: existing geometry, transitions, consumer styling and keyboard/AT behavior require compiled visual validation before such changes. All rows remain in the DOM. Batch insertion alone is not a claim of lower end-to-end time or memory use. The current mission targets computation and connected append overhead. Calendar indexing is reserved for 8.05; overlay lifetimes for 8.06/8.08.

## Verification

Seven new source regression groups cover live field reads, nested and malformed values, source ordering, structural membership, large primitive membership, 5,000-node Tree traversal and one-projection keyboard behavior. Existing selection fixture tests now verify batch insertion. Architecture gates and the available full regression suite pass (602 passed, 3 Sass-dependent skips, 0 failures). Targeted TypeScript checking used the archived Stencil declarations and a temporary Floating UI declaration; full `npm run typecheck` is blocked by missing Node types. Fresh Stencil compilation and compiled browser smoke/benchmark execution require a fully installed local checkout.

After rebuilding, run `npm run test:browser:a11y`, `npm run --silent benchmark:lists -- --runs 20 --warmups 5 --label "v0.0.71 current source" > performance-lists-071.json`, and `npm run --silent benchmark:browser -- --runs 10 --warmups 2 --label "v0.0.71 fresh local build" > performance-browser-071.json`. The eight browser scenarios and previous report protocol are unchanged. Verify keyboard navigation, long/duplicate labels, controlled rejection, multi-select equality, tree expansion and RTL/light/dark appearance. No automatic performance thresholds are introduced in this release.
