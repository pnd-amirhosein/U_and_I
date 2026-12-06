# EUI-8.08 · Memory and resource lifetimes (v0.0.78)

## Scope and evidence

Base: approved v0.0.77 (v0.0.72 runtime plus audit/publication work). Audit handwritten source, exercise repeated lifetimes using the established source harness, and release one obsolete IME string reference. Do not modify the overlay scheduler, CSS, public contracts, build cleanup or existing compiled accessibility script. No measured heap savings or blanket leak-freedom claim.

## Resource ownership audit

| Resource | Current ownership and release | Decision / residual risk |
| --- | --- | --- |
| `CleanupScope` | AbortSignal listeners, LIFO external disposers, idempotent clear, late disposer handling; resets controller and disposer list | Retain. Repeated 100-lifetime test plus existing failure and async tests. |
| Dropdown, Autocomplete, Chips suggestion lists | Remove body-mounted list; clear selection navigation references and positioning scope on close/disconnect | Retain. Three 50-lifetime tests verify removed mock nodes, obsolete row action rejection and abort signals. Detached elements held externally can retain their handlers. Dropdown/Chips public suggestions arrays are not rewritten solely for memory reasons. |
| Chips selected menu | Own positioning scope, menu row references cleared, detached menu removed | Retain; existing selected-menu interaction test; compiled diagnostic includes this independent path. |
| Datepicker | Restores detached menu to original parent; clears theme/position/popup scopes and return references | Retain; existing behavior contracts. A closed Datepicker intentionally keeps its own menu DOM. |
| Color Picker | Separate document, popup, position, drag, copy scopes; closes and clears popup refs; copy timeout cleared on scope termination | Retain. Existing feedback tests cover drag, clipboard and popup lifetimes; compiled diagnostic covers the popup. |
| Floating UI and theme mirroring | Positioner disposer on scope; mirrored style ownership reset, document/media listener removal and direction observer disconnect | Retain approved scheduler. New 50-lifetime theme test checks one active observer, live notifications once, no notifications after clear. Mock provider cannot demonstrate native Floating UI heap retention. |
| Input, Textarea, Radio | FieldLabelBridge scoped listeners and references, NativeResetBridge root listener removal, disconnect hooks | Retain; new 50-lifetime reset-bridge test. Native browser/framework registration is not measured by the source harness. |
| Calendar Day/Week geometry | Scope reset on mount/reconnect; document theme listener and resize observer released on disconnect | Retain; 50 cycles each, stale callback and document event rejection. |
| Toggle | Cancels frame, disconnects resize observer and clears observed elements on disconnect | Retain; owner-realm/frame edge cases are future targeted investigation, not proven leak. |
| Side Nav | MutationObserver disconnect, observer identity check | Retain; existing reconnect test. |
| Slider / Knob | Scoped pointer drag; frame cancellation and revision guard | Retain; existing numeric regression tests. |
| Snackbar | Timeout cancellation and revision guard, focus reference reset | Retain; existing feedback tests. |
| Icon lazy imports | At most four deferred type registries; pending map entries cleared on completion/failure; stale icon writes guarded by revision and connection | Retain; module retention is intended. Dynamic imports themselves cannot be canceled. |
| Autocomplete provider promises | Request scope invalidates results on disconnect/replacement | Retain public provider signature. A pending promise owned by application code may retain its continuation until settled; logical invalidation is not transport cancellation. |
| IME text session | Accepted snapshot required only while composing | **Change**: clear accepted snapshot on finish and clear. Trailing event value deliberately retained until next input, beforeinput, start or clear. |

Stencil's decorated listeners and JSX references are framework-managed; source fixtures do not prove their compiled disposal. App-owned props, selected values and data remain owned by the component while the component is retained; they are not a leak by themselves. Setup exceptions during third-party observer registration and externally retained detached nodes require dedicated investigation if encountered. The styled-host hydration defect documented in `OVERLAY-AUDIT.md` remains open; no attempt to fix it is bundled here.

## Cache boundary review

| Cache | Limit | Retained content |
| --- | --- | --- |
| Parsed inline styles | 64 entries, source <= 2,048 characters | Strings and parsed declarations; returns fresh object |
| Native attribute exclusions | 64 entries, serialized key <= 1,024 characters | Strings and normalized string Sets, not host attrs |
| SVG paint | 128 entries, SVG <= 8,192 characters, name <= 128 characters | Original and normalized strings |
| Icon lookups | Four lazy type modules, 76 essential entries | Fixed registry artwork and at most one pending import per type |
| Accessible IDs, theme controllers, legacy form owners, Tree expanded nodes | Weak keys/sets | Identity metadata; weak collections are not enumerable for live heap accounting |

All three rendering caches use bounded FIFO policies. No persistent selection/Calendar dataset index is introduced. Capacity limits are not heap-byte limits; the engine's string representation and module retention vary. No eviction policy change is justified by available evidence.

## Narrow correction

`TextComposition.accepted` is read by `supersede()` only while `active` is true. Before this release, `finish()` and `clear()` left the previous accepted string stored after the session ended. A long-lived editor could unnecessarily retain a large previous value even after it was replaced. Set it to the empty string at those two boundaries. Do not alter cancellation, revision, accepted-value comparison while composing or duplicate trailing-event suppression. The new test uses a 900,000-character accepted value and verifies the reference field is cleared after normal finish, canceled finish and explicit clear. This verifies logical release of a reference, not physical heap reclamation.

## Repeat-cycle source verification

Eight new regression groups: three selection popup groups (50 cycles each, alternating explicit close and disconnect), theme binding (50), CleanupScope (100), native reset bridge (50), Calendar Day and Week (50 each in one group), IME release (one). In total 450 repeated-lifetime cycles plus the IME test. The tests verify references, active resource counters, aborted signals, one expected callback per lifetime and stale-action rejection where applicable. Mock Stencil, DOM and observer paths are not compiled browser evidence.

## Optional compiled-browser diagnostic

After `npm run build`, run from the library directory:

```powershell
npm run --silent audit:resources -- --runs 10 --warmups 2 --label "v0.0.78 fresh local build" > performance-resources-078.json
```

This is independent of the existing accessibility suite, not a build gate. It uses Puppeteer and Chromium DevTools Protocol (CDP). Each of six popup paths gets a separate page (light/LTR, 1280x900, reduced motion). Each cycle creates a host, opens and closes its popup, opens and removes the host, reconnects the same host, then opens and removes it again. It checks visible popup presence and zero body-mounted popup/fixture elements after cleanup; Datepicker's explicit close also checks menu restoration. No inline host styles or component internals are used. Browser errors are reported as diagnostic failures, not suppressed.

After warmups, force GC through CDP and sample document/node/listener counters and JS heap size before the recorded cycles and after each cycle. Default run: six paths, 60 recorded cycles, 180 recorded popup openings, plus 12 warmup cycles. No arbitrary heap threshold. CDP counts include browser/isolate resources beyond EUI; heap may retain legitimate module caches, renderer state, pending callbacks and engine allocations. A zero connected-portal count does not prove that no detached JS references survive. Compare trends on the same machine/build, then inspect retaining paths in DevTools if sustained unexplained growth occurs. Use a fresh page per path; the reported freshness label is self-reported, as in previous benchmarks.

Local environment limitation: the driver and fixture were syntax-checked, but browser navigation was blocked by the container's Chromium administrative policy (`ERR_BLOCKED_BY_ADMINISTRATOR`). No current compiled browser or CDP memory results are available. The optional diagnostic must first be exercised against a fresh local build; it is not added to the mandatory smoke suite. Source verification uses installed global TypeScript/ts-node and PostCSS, with three existing Sass-dependent skips. Fresh full typecheck/build requires installed project dependencies.

## Approved package evidence

The user's v0.0.77 report is retained as `scripts/performance/baselines/local-v0.0.77-summary.json`. Tarball 3,051,490 bytes; unpacked 14,023,646 bytes; 674 files; 102/102 export targets; two canonical fonts totaling 294,808 bytes; all 1,288 icons and separated icon chunks retained. The report's build freshness is self-reported. Remaining 1,248,319 duplicate raw bytes include separately required output modes; do not remove them based on byte equality alone. A path-dependent generated declaration layout in the report is noted for Phase 9/11, not addressed in this mission.

## Acceptance and next mission

Normal typecheck/build/package/accessibility smoke remain the approval baseline. Optional resource report provides a first compiled retention trend, not a performance budget. EUI-8.09 should consolidate verified package and computation baselines, preserve advisory vs enforceable distinctions, and avoid using unverified heap limits or mocked timings as release thresholds.

### v0.0.79 diagnostic correction

The optional resource fixture now uses `.eui-autocomplete-suggestions`, the class actually produced by Autocomplete, rather than `.eui-auto-complete-suggestions`. The v0.0.78 report failed at that incorrect selector after completing Dropdown. Six selector contracts and improved stage diagnostics are included; rerun the same workload with the v0.0.79 label. See `PERFORMANCE-BUDGETS.md`. No complete compiled resource report is available yet.
