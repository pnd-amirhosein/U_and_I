# EUI-5.07 · RTL and detached overlay consistency (v0.0.43)

## Scope and direction contract

Use HTML `dir="ltr"` / `dir="rtl"` on the document or any application subtree. Native inheritance determines direction, not a new global EUI setting. Logical CSS properties also follow CSS-only direction; the `:dir(rtl)` artwork selectors follow HTML directionality, not CSS-only `direction`. Prefer HTML `dir` for complete mirroring and accessibility. Side Nav retains its existing explicit `direction` prop (`ltr` default); its inner layout and expansion anchor now consistently follow that prop even when the document uses the opposite direction. No new public props, events, methods, dependency, token names or showcase changes.

## Direction-sensitive styles

| Area | Change |
| --- | --- |
| Stat / Tree | Inline-start dividers follow the item order. Tree's collapsed chevron mirrors; the expanded chevron points down in either direction. |
| Paginator | Previous/next dividers, outline offset and corner radii are logical. Only the navigation icons mirror; the page values and previous/next handlers are unchanged. |
| Breadcrumb / Calendar navigator / Datepicker | Mirror the existing directional navigation artwork, not all icons or the actual calendar arithmetic. |
| Calendar | Inline-end grid borders and event overlay anchoring. Preserve day/weekday order, vertical timing calculations and existing event packing. |
| Stepper | Horizontal connector starts after the status icon in both directions; vertical center alignment remains physical. |
| Side Nav | Logical inner panel anchor and inline-end full-mode border. Explicit `ltr` and `rtl` styles agree with the existing physical viewport cap calculation. Remove redundant physical border-color overrides in dark mode. |
| Table | Logical row-rule and cell-separator anchors in the existing opt-in table utilities. |
| Card / Color Picker / text controls | Logical belt corner, value padding and shared validation alert anchor. |
| Slider | Map physical pointer distance to the inline-start-relative value: in RTL, subtract the physical distance from the track width. Clamping, two-decimal event values, controlled ownership and disabled/readonly guards are unchanged. |

The source audit counts 46 physical horizontal declarations in v0.0.42 and 5 in v0.0.43. The remaining declarations are intentional: Color Picker's two physical selector positions, Toggle's pixel offset, Knob's full-width centered value overlay, and Stepper's vertical connector center. Do not mechanically convert color gradients, pointer coordinates, measured offsets or Floating UI's physical `left`/`top` output. The count is not a comprehensive bidi-correctness metric; physical shorthands, SVG paths, runtime styles and consumer CSS are outside its scope.

## Detached direction inheritance

All six body-mounted popup paths use `bindOverlayTheme` through the existing positioning lifetime. Geometry remains anchored to the complete visible field for native-input popups, while direction and theme inheritance come from the native input. Color Picker retains its own trigger and natural width. Before the first measurement, the bridge mirrors the computed direction using the existing reversible inline-style ownership mechanism, then supplies a semantic `dir` attribute if the popup does not already have one. This lets Floating UI resolve logical start/end alignment using the popup direction, and lets `:dir(rtl)` match the Datepicker arrows and its descendants. Explicit popup-local `dir`, inline CSS and detectable stylesheet values take precedence. As with token/font bridging, a stylesheet value equal to inherited value cannot be distinguished from pure inheritance.

An open popup observes only `dir` attributes on the source and destination parent ancestor chains (deduplicated, no subtree observer). A change resynchronizes inheritance and requests positioning. Theme and OS-preference notifications also refresh it. The existing `CleanupScope` disconnects the observer and restores owned direction declarations and attributes on close/reuse/disconnect; external edits differing from the last owned write are preserved. No polling, global observer, new theme controller or new positioning engine. CSS-only direction changes, `dir=auto` text changes without an attribute mutation and moving the trigger between ancestor chains while open require `theme.refresh()` or reopening (reopen to bind the new ancestor chain). An explicit consumer `dir` on the popup may intentionally produce direction different from the trigger. Direction does not select language, date locale or calendar system.

## Verification

- Six additional regression groups: four in `scripts/tests/unit/css-rtl.test.mjs` and two in `scripts/tests/unit/runtime-theme.test.mjs`. Updated the Tree isolation branch count for its new owned selector. No new Sass-dependent test.
- 328 registered regression tests, including seven tooling tests. Local execution: 325 passed, three existing Dart Sass tests skipped, zero failures. Strict token and API verification preserve all 264 customization names and 39 tags / 308 props / 49 events / 24 methods.
- Chromium: 24 representative navigation/layout configurations (192 assertions) and 96 popup configurations (720 assertions), combining LTR/RTL document and local scope, light/dark appearance, full/compact Side Nav, and central/viewport-edge popup positions. Popup fixtures use freshly transpiled positioning and direction-bridge sources with the existing bundled Floating UI implementation. Verify initial direction, logical start alignment in roomy layouts, viewport bounds, live `dir` changes, Datepicker arrows and cleanup. Layout fixtures use temporary expansion of actual SCSS, not a fresh Sass/Stencil build. These are computed-style/geometry assertions, not end-to-end component tests.
- Focused TypeScript check uses shipped Stencil declarations and a Floating UI declaration stub. Full build, full typecheck and the three existing real Sass regressions require installed project tooling. Package verification uses existing component artifacts and freshly compiled standalone theme output.

## Developer validation

Run `npm run audit:css -- --summary`, `npm run verify:tokens`, `npm run verify:api`, `npm run typecheck`, `npm run test:tooling`, `npm run test:unit`, `npm run build`, `npm run pack:check`. Expect 7 tooling + 321 unit tests with no skips in the installed environment. In a showcase or consumer app, use `document.documentElement.dir = 'rtl'` (restore to the previous value afterward), and place an EUI field inside a subtree with the opposite direction. Open each of the six popups near viewport edges and change the subtree's `dir` while it stays open. Verify arrows, separators, slider fill and values, Calendar geometry, Side Nav's explicit direction, and the preserved physical Color Picker and Toggle behavior. Accessibility/keyboard behavior, non-horizontal writing modes and comprehensive cross-browser testing remain later tasks.
