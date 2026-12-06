# EUI-8.06 — Overlay positioning performance (v0.0.73)

## Implementation

`createOverlayPositioner` still owns one popup lifetime through its existing CleanupScope. The first active update starts measurement synchronously. Later updates invalidate any outstanding result immediately and schedule at most one measurement in a queued microtask. The microtask reads current geometry and the latest revision. This coalesces notifications received before the queued microtask executes, not animation-frame throttling or a single-flight lock: a slow or never-settling measurement cannot block a subsequent batch. A detached element hides its connected popup on notification, cancels the queued request, and can recover on a later update. Aborted lifetimes cannot measure or write. First-position callbacks retain one-shot accepted-result semantics.

Width, left, top and visibility writes compare actual live inline values and priorities first. Width is still measured on every started request, and an external geometry edit is repaired rather than ignored. Natural-width overlays remain untouched. Existing Floating UI settings, observer configuration, placement, flip/shift middleware, trigger/anchor distinction and focus contracts are unchanged. Initial layout setup remains synchronous.

Theme synchronization still evaluates the current source, parent and destination cascade on every explicit or automatic refresh. The list of mirrored names is allocated once instead of once per refresh. Geometry notifications triggered by synchronous theme changes share the same microtask batch; theme mirroring itself remains synchronous. No computed-style cache, persistent geometry cache, new observers, animation-frame latency or observer removal. We deliberately retain cascade reset/reinspection because local CSS, inherited values, native direction and application edits can change independently.

## Evidence

`npm run --silent benchmark:overlays -- --runs 20 --warmups 5 --label "v0.0.73 current source"` runs the real handwritten positioner with a mocked observer, counted inline assignments and an asynchronous mock geometry provider. Initial placement is excluded. Batches are separated by microtask checkpoints, not actual browser event-loop turns. It validates final width/coordinates/visibility and records timing and deterministic counts. Run the same script in the v0.0.72 checkout to compare. Raw reports are in `scripts/performance/baselines/overlay-source-v0.0.72.json` and `overlay-source-v0.0.73.json`. The user-supplied Windows computation summary and full browser report are in `local-v0.0.72-summary.json`.

| Workload (1000 notifications) | Measures before/after | Width reads before/after | Inline assignments before/after | Median ms before/after |
| --- | ---: | ---: | ---: | ---: |
| Same-turn stable | 1000 / 1 | 1000 / 1 | 1003 / 0 | 0.268 / 0.052 |
| Ten per turn, changing | 1000 / 100 | 1000 / 100 | 1300 / 200 | 0.287 / 0.554 |
| Separate-turn stable | 1000 / 1000 | 1000 / 1000 | 4000 / 0 | 0.927 / 0.549 |

These are operation counts and mock scheduling times, not real Floating UI or browser-layout timings. The changing-geometry burst is slower in this mock run despite fewer measurements (0.287 to 0.554 ms); mock elapsed times are sensitive to microtask overhead, JIT and noise. The counts justify eliminating redundant geometry work; actual latency must be measured independently. Existing browser benchmark scenarios remain unchanged to preserve comparability. No claim of faster end-to-end rendering or fewer observer callbacks is made.

## Compatibility and acceptance

Seven added regression groups cover burst geometry, in-flight overlap, live style repair, detach/reattach, closed/reopened scopes, setup exceptions and immediate theme semantics. Existing overlay tests now await the queued geometry update while preserving original stale-result assertions. The compiled smoke test adds a real Dropdown width/theme burst, closure and reopen in the existing light/dark and LTR/RTL matrix. Run full typecheck, build, package verification and browser smoke locally; verify Dropdown, Autocomplete, Chips, Datepicker and Color Picker on scrolling, resize, theme switch and rapid closing/opening. No stylesheet, public API, token or dependency changes.

## v0.0.74 browser smoke hotfix

The v0.0.73 compiled smoke run reported a timeout waiting for the newly added styled Dropdown to become visible. The test sets native `style` on the host before hydration. The common attribute forwarding helper previously passed that string to Stencil JSX, which interprets `style` as an object. Its strict-mode CSSStyleDeclaration indexed assignment throws in Chromium. Host CSS now stays on the host; the existing `styleValue` customization path remains unchanged. This corrects the demonstrated rendering fault without changing the positioning scheduler or weakening the resize assertion. The precise Windows failure chain still needs a fresh compiled retest.

The smoke scenario now checks the native editor and focus before opening, captures browser errors and popup/anchor state on a failed wait, and preserves the host width changes, theme burst, closure and reopen checks. The hotfix consumes v0.0.74; EUI-8.07 moves to v0.0.75.

## v0.0.75 clean-build and render-boundary hotfix

The Windows v0.0.74 smoke test still reports the CSSStyleDeclaration indexed setter error and an empty hydrated Dropdown, before any popup exists. The v0.0.74 source already excludes native host style. An isolated real Chromium test using archived v0.0.50 lazy Stencil custom-element code reproduces the empty hydrated host with the old helper; applying the shared exclusion alone makes it render, and independently applying the explicit component exclusion while retaining the old helper also makes it render. This supports a stale or inconsistent compiled path as a leading hypothesis, not a proven diagnosis of the Windows build. The archived-runtime experiment is not a fresh v0.0.75 build.

The normal full-build cleanup now deletes the ignored `.stencil` cache/staging directory, in addition to prior generated outputs; this may increase full-build time, and does not change the watch command. Dropdown, Autocomplete, Chips, Datepicker and Input explicitly list `style` in their host-attribute exclusion lists. The shared exclusion remains in place. Explicit consumer `nativeAttrs` and `styleValue` are unchanged. A source regression simulates the old helper and checks each editor. The compiled smoke suite checks a styled Dropdown before the other scenarios, verifies host width and parsed internal style, and retains the original late resize/close/reopen assertions. It captures logged Error stacks and resource failure URLs; fixture responses use no-store and the unused favicon returns 204. No change to CSS or overlay scheduling.

Apply v0.0.75, run `npm run clean`, `npm run build`, and `npm run test:browser:a11y` from the package root. If the error persists, return the early probe diagnostic including `consoleDetails` and `failedResponses`. EUI-8.07 moves to v0.0.76; no new roadmap mission.
