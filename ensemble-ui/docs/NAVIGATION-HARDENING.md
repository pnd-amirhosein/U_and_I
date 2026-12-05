# EUI-7.03 · Navigation and hierarchical component hardening

Release 0.0.61, based on approved 0.0.60. No changes to decorated public APIs, CSS, design tokens or dependencies.

## Contracts

- **Tab:** The value is still a zero-based source array index, not an item ID. Invalid rows are skipped without renumbering valid entries. An invalid or removed index has no selected tab; the first valid tab remains the roving entry point. The stored value is not rewritten or emitted when data changes. Canonical `value` wins over legacy `selectedTab`; legacy writes are now observed when no canonical value exists. Activation requires a valid integer and a current item at that source index. Replacing or reordering data resets the roving stop to the selected index (or first valid row). Consumer-owned panels remain consumer-owned.
- **Tree:** Render and keyboard traversal share a sanitized projection of the hierarchy. Non-array children and non-object rows are ignored, source paths stay intact, and ancestor back-edges are cut. Shared records in independent branches remain valid. Depth is limited to 128 rendered levels as a defensive bound against pathological recursion; there is no new CSS height limit. The current visible node is retained by object identity when possible, and removed/hidden targets cannot activate through old handlers. Malformed action values are ignored; consumer callback exceptions still propagate. Expansion remains object-identity based, not ID-based. Replacing objects may reset their expansion.
- **Stepper:** Finite fractional indices truncate toward zero; invalid numeric values display step zero. The completion sentinel `steps.length` remains valid. Non-array step lists render empty; non-string entries render blank at their original indices. Selection is guarded against obsolete rows and rapid repeated requests compare against live accepted state. Controlled values are never silently rewritten. The legacy `currentStep` normalization remains supported.
- **Paginator:** The documented minimum-one-page policy remains intact, including zero/invalid totals. Page windows are derived from current total/value even before watcher reconciliation. Old page buttons cannot select a page that is no longer visible; previous/next actions derive their target from current accepted state. Large finite totals are bounded to safe integers; no unbounded page arrays. Controlled values stay parent-owned even when rendered page is clamped.
- **Breadcrumb:** Invalid rows are ignored; the final rendered item is the current location. Empty paths render no navigation landmark. Invalid callbacks are ignored, obsolete removed items cannot activate. Existing callback and itemClick behavior for current records is preserved.
- **Side Nav:** Observe slotted child and text changes, refresh both rail and available widths at pointer/focus entry, and disconnect the observer on detach. Attribute-only mutations are not observed (avoids loops from measurement style writes); normal theme/viewport events and interaction still refresh dimensions. Reconnect starts a new observer and measures existing content. Non-finite viewport/width readings are rejected. CSS transitions, overflow and single-line labels are unchanged.
- **Focus recovery:** Tab, Tree and Paginator capture an owned active item before rendering. If that element was removed and focus has returned to the document body, restore the current valid stop when one exists. Never steal focus from an external control. This is not a focus trap and does not automatically focus a new item for every external value update. If an existing DOM item remains connected, leave actual focus where it is.

Data arrays should be replaced on update in Stencil consumers; in-place mutations do not guarantee a render. This release guards actions against live data but does not introduce deep prop observation.

## Verification

- `npm run verify:api`, `verify:css`, `verify:tokens`, `verify:accessibility` remain unchanged.
- `npm run test:tooling`: 18 tests. `npm run test:unit`: 496 tests, including 17 new navigation groups. Existing fixtures that invoked Tab selection against an empty dataset now supply real tabs; original legacy/canonical event assertions remain.
- New compiled scenarios in `npm run test:browser:a11y` exercise malformed/replaced Tab rows, circular Tree, fractional Stepper, shrinking Paginator and Breadcrumb current location in the existing four direction/theme configurations. Run after a fresh build and Puppeteer browser setup.
- Source fixture tests exercise handwritten methods and JSX using mocked Stencil decorators, not generated custom elements. Full compiler, Dart Sass and compiled browser verification require the installed development environment. The full source suite in the patch environment passed 511 of 514 registered tests (3 existing Sass-dependent skips).

## Next mission

EUI-7.04: Calendar and Datepicker hardening (target 0.0.62), including date boundaries, Gregorian/Persian handling, event membership and malformed date input.
