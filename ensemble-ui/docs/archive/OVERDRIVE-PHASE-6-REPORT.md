# Ensemble UI: Overdrive — Phases 1–6 engineering retrospective

**Closing release candidate:** v0.0.58 · **Baseline:** approved v0.0.56; v0.0.57 review and v0.0.58 focus correction pending final acceptance.
**Roadmap:** 51 of 106 missions implemented (48.1%); 50 approved, 1 awaiting closure, 55 remaining. Six of twelve phases close on approval.
**Evidence:** repository changelog and source audit reconstructed from the supplied v0.0.50 archive and sequential v0.0.51–v0.0.57 patches; historical metrics through v0.0.44 are recorded in the supplied Phase 5 completion report. Only v0.0.58 verification is newly executed here. Version projections are not deadlines.

## 1. Executive summary

EUI now has a Stencil-based, framework-independent source implementation; generated Angular, React and Vue wrappers; four independent showcases; a stable public contract; runtime design tokens, theme and typography controls; scoped component styles and detached overlays; keyboard, semantics, focus and native-form foundations; an optional Angular Forms adapter; and permanent source verification. Phase 6 adds 127 registered regression tests to the recorded Phase 5 suite. It does not certify WCAG conformance or eliminate all accessibility debt. Phase 7 hardens edge cases; Phase 8 measures and optimizes performance; Phases 9–12 complete ecosystem integration, documentation, quality assurance and production readiness.

| Phase | Missions | Closing release | Registered source tests | State |
| --- | ---: | --- | ---: | --- |
| 1 Foundation and packaging | 8 | 0.0.7 | 7 | Approved |
| 2 Shared architecture | 8 | 0.0.16 | 91 | Approved |
| 3 Component API standardization | 8 | 0.0.25 | 211 | Approved |
| 4 Design tokens and theming | 9 | 0.0.35 | 280 | Approved |
| 5 CSS architecture | 8 | 0.0.44 | 337 | Approved |
| 6 Accessibility and forms | 10 | 0.0.58 | 464 | Implemented; final acceptance pending |

## 2. Completed architecture work (Phases 1–5)

### Phase 1 — Foundation and packaging (8 missions)

- Repair public package exports and declaration resolution; correct ESM/CommonJS entry points.
- Establish Angular Package Format (APF), and organize generated Angular, React and Vue wrappers around the same Stencil source.
- Remove obsolete dependencies, make icon generation independent of sibling projects, improve cleanup and build-output generation, and introduce package validation and tooling tests.
- Clearly separate handwritten source, generated artifacts and independent consumer showcases. Initial seven registered tests form the packaging safety net.

### Phase 2 — Shared architecture (8 missions, 0.0.8–0.0.16)

| Mission | Release | Outcome |
| --- | --- | --- |
| 2.01 | .8 | Common native attribute forwarding across 39 registrations. |
| 2.02 | .9 | Shared class-name composition and safe style parsing. |
| 2.03 | .10 | Shared event-path detection and inherited SVG colors. |
| 2.04 | .11 | Numeric normalization, text conversion and selection labels. |
| 2.05 | .12 | CleanupScope, listener disposal and stale asynchronous work protection. |
| 2.06 | .13 | Shared Floating UI positioning and Toggle indicator correction. |
| 2.07 | .14 | Common internal types and responsive Datepicker sizing. |
| 2.08 | .15–.16 | Shared validation/filtering, compact Input clear icon and compile hotfix. |

Core utilities (`getNativeAttributes`, `classNames`, `parseStyleString`, `isEventInside`, `CleanupScope`, `positionOverlay`, `normalizeRatio`, `validateText`, `readField`/`deepGet`) avoid repeated infrastructure without imposing a generic component base class or overlay manager. Components own their state and rendering. Registered tests: 91 (+84).

### Phase 3 — Component API standardization (8 missions, 0.0.17–0.0.25)

| Mission | Release | Outcome |
| --- | --- | --- |
| 3.01 | .17 | Public API inventory and conventions. |
| 3.02 | .18 | Shared property types and naming conventions. |
| 3.03 | .19 | Canonical valueChange events and payload contracts. |
| 3.04 | .20 | Controlled/uncontrolled accepted-value ownership. |
| 3.05 | .21–.22 | Disabled, readonly, loading and Angular boolean hotfix. |
| 3.06 | .23 | External/internal validation conventions. |
| 3.07 | .24 | Public asynchronous methods for supported controls. |
| 3.08 | .25 | Reviewed API baseline and permanent compatibility gate. |

The original inventory grew from 234 to 308 properties, 36 to 49 events, and 0 to 24 methods; 39 registrations retained. APIs such as setFocus, clearValue, validate, open and close are available where appropriate. No original decorated property or event removed in the Phase 3 comparison. Registered tests: 211 (+120).

### Phase 4 — Design tokens and theming (9 missions, 0.0.26–0.0.35)

| Mission | Release | Outcome |
| --- | --- | --- |
| 4.01 | .26 | Complete design token inventory. |
| 4.02 | .27 | Token references and Calendar typography corrections. |
| 4.03 | .28 | Semantic design token architecture. |
| 4.04 | .29 | Component-level customization hooks. |
| 4.05 | .30 | Runtime theme controller and four theme playgrounds. |
| 4.06 | .31–.32 | Light, Dark and System modes; Sass comparison hotfix. |
| 4.07 | .33 | Runtime brand palette generation. |
| 4.08 | .34 | Typography, font families and scaling. |
| 4.09 | .35 | Unified generation and strict token verification. |

Customization flows from component hooks to semantic roles to primitive fallback values. `ensemble-ui/theme` exports runtime theme, branding and typography APIs. Detached overlays inherit scoped theme values, fonts and direction. Current verified registry: 94 primitives, 52 semantic roles, 117 component hooks and one optional external reference (264 names). Registered tests: 280 (+69).

### Phase 5 — CSS architecture (8 missions, 0.0.36–0.0.44)

| Mission | Release | Outcome |
| --- | --- | --- |
| 5.01 | .36 | CSS ownership and architecture audit. |
| 5.02 | .37 | Selector isolation and popup namespaces. |
| 5.03 | .38 | Specificity and nesting cleanup. |
| 5.04 | .39–.40 | Shared declaration-only Sass foundations and comparison hotfix. |
| 5.05 | .41 | Semantic token adoption and Button typography. |
| 5.06 | .42 | Intrinsic sizing, responsive controls and bounded overlays. |
| 5.07 | .43 | RTL geometry and detached overlay direction synchronization. |
| 5.08 | .44 | CSS validation, Textarea resize grip and popup scrollbars. |

Phase 5 recorded generic root selector branches 101→44, unencapsulated native selectors 20→12, maximum nesting depth 7→5, physical horizontal declarations 53→5, and semantic/component token adoption 37.9%→96.6%. Responsive Side Nav and Tree, reserved Input/Textarea action space, Chips layout, popup sizing, logical borders, Slider RTL mapping, Stepper/Tab/Paginator/Breadcrumb geometry and theme playgrounds all benefited. All six detached popup paths share infrastructure while retaining selector ownership. Registered tests: 337 (+57).

## 3. Phase 6 — Accessibility and forms (10 missions, 0.0.45–0.0.58)

### 6.01 — Audit (.45)

Inventory all 39 registrations, native semantics, names, roles, keyboard interaction, focus, form participation, disabled/readonly and validation. Prioritize compound controls, detached popups and Shadow DOM Checkbox. Add an informational audit (`audit:accessibility`), documentation and regression coverage. Establish a WCAG 2.2 AA-oriented target without claiming conformance.

### 6.02 — Names and semantics (.46, .47 hotfix)

Forward appropriate accessible names and descriptions to actual native controls, correct label/ID ownership, expose interaction states and error associations, hide decorative icon noise. Follow-up fixes address Stepper and Textarea scrolling, Datepicker hover styling, Side Nav animation and Calendar issues. Preserve canonical values and interaction guards.

### 6.03 — Focus and keyboard (.48)

Improve basic controls: Button, Input, Textarea, Checkbox, Radio, Toggle and Slider. Arrow, Home/End and Page actions where appropriate; native/programmatic focus reaches the real target. Preserve readonly versus disabled distinctions. Side Nav keeps stable single-line labels while expanding. Calendar Month/Week/Day share full-date overlap filtering; timed views use a fixed 24-hour wall-clock grid and overlapping-event packing. Keep previous scroll fixes.

### 6.04 — Accessible selection (.49)

Dropdown, Autocomplete and Chips expose named combobox/listbox relationships, active options, keyboard selection, Escape dismissal, loading/empty state announcements and detached-popup ownership. Chips selected-items menu has named removal actions, predictable deletion focus and restoration. Controlled accepted values remain distinct from search drafts. Keep keyboard behavior usable in LTR and RTL.

### 6.05 — Navigation and Calendar (.50)

Tab uses roving focus and manual activation; consumer-owned panels remain external. Tree exposes semantic hierarchy, visible-only traversal, mirrored expansion and inert collapsed descendants. Stepper, Paginator, Breadcrumb and Side Nav provide named actions/current states without inventing interaction for arbitrary consumer slots. Calendar cards and views use full date names and directional navigation; Datepicker uses a named nonmodal dialog, focus restoration and guarded dismissal. Honor Calendar interactive flags and clamp short-month/leap-year selections; preserve event mapping. Recorded 393 tests.

### 6.06 — Overlay and feedback (.51)

Dialogue is an inline message panel, not automatically modal; applications use native dialog.showModal for true modal focus containment. Snackbar has persistent status/alert regions, inert hidden actions and an interaction-aware timer; preserve the controlled dismissal request and legacy default duration. Color Picker has a named nonmodal editor, keyboard hue and independent saturation/brightness channels, valid hex and shorthand normalization, accepted/draft state separation and guarded focus restoration. Recorded 401 tests.

### 6.07 — Native HTML forms (.52)

Nine form-associated custom elements use ElementInternals: Dropdown, Autocomplete, Chips, Datepicker, Checkbox, Radio Group, Slider, Toggle and Color Picker. Input/Textarea and standalone Radio retain native fields. Common nativeForms utilities handle accepted-value serialization, external form ownership, required validation, disabled fieldsets, canceled resets and silent controlled/uncontrolled reset. Prevent internal search editors or Radio Group children from contributing duplicate successful controls. Preserve domain contracts: object selections as JSON, repeated Chips entries, local YYYY-MM-DD dates, only fully checked Checkbox submits true, normalized Slider 0–1, selected Toggle index and confirmed hex. Add name/form/required on nine controls (27 properties). Recorded 417 tests.

### 6.08 — Angular Forms (.53–.55)

Optional `ensemble-ui/angular/forms` APF entrypoint provides a shared standalone EuiValueAccessor for 11 controls; Reactive Forms, Template-driven Forms, delayed blur/submit updates, touched boundaries across detached popups, disable/reset, canonical domain values and four-state Checkbox validation. Core Stencil remains Angular-independent; generated wrappers remain intact. Dedicated Angular `/forms` playground and consumer test fixture. Hotfix .54 corrects strict boolean bindings and prevents distinct Angular peer identity; validator accepts structural value-bearing input. Hotfix .55 replaces npm dependency re-resolution during showcase sync with offline publishable-file snapshot, rollback and physical shared-peer checks. Added Angular development dependencies and optional Forms peer in .53; .54/.55 add none. User approved Angular Forms after these fixes. Recorded 444 tests at .55.

### 6.09 — Accessible visual states and motion (.56)

Review default contrast pairs, status and Button foregrounds, selection/validation cues, reduced-motion and forced-colors behavior, and selected interaction targets. Keep animations in ordinary motion mode, honor reduced motion including active Knob interpolation. Fix Chips preview outer flex sizing and compact editor padding so whole pills fit based on available width. Preserve total count and full labels in selected menu. Alphabetize all four showcase navigation lists. User approved the patch. Recorded 454 tests.

### 6.10 — Validation, compatibility and final focus correction (.57–.58)

Review all 39 components in `scripts/validation/accessibility-review.json`; gate reviewed semantics, form association/lifecycle and Angular adapter consistency before build cleanup. Add opt-in compiled browser smoke suite for native forms, keyboard, reset, disabled fieldset, Tab and Snackbar. v0.0.58 restores intended visual focus design: Input/Textarea and dependent fields use existing border color via focus-within, no decorative outer ring; existing error message/icon retained and invalid border stays dashed while focused. Checkbox/Button use existing border, grouped Radio uses row border/background (standalone native radio unchanged), Slider uses track/fill, Toggle and navigation use background and selection markers, popup keyboard options reuse hover colors with dotted/double underline. Color Picker preview uses outer border and copy uses a separate cue. Necessary native/color-range and forced-colors focus indicators remain. Update obsolete outline regressions and add two new groups. Extend compiled smoke suite with focus geometry assertions. No API/token/dependency changes. Record final browser setup requirement in docs. Recorded 464 tests, 461 passed and 3 existing Sass-dependent skips in source environment; full compiled test acceptance pending.

## 4. Evidence and technical architecture at v0.0.58

| Measure | Phase 5 recorded | v0.0.58 source evidence |
| --- | ---: | ---: |
| Registered components | 39 | 39 |
| Light / Shadow DOM | 38 / 1 | 38 / 1 |
| Explicit JSX role evidence | 1 | 23 |
| Keyboard-event evidence | 4 | 12 |
| Stylesheets with focus selectors | 6 | 18 |
| Reduced-motion stylesheets | 4 | 15 |
| Forced-colors stylesheets | 0 | 19 |
| Form-associated custom elements | 0 | 9 |
| Angular Forms targets | 0 | 11 |
| Public decorated properties/events/methods | 308/49/24 at Phase 3 | 336/49/24 |
| Registered source tests | 337 | 464 |

Syntactic evidence is not behavioral coverage or accessibility scores. Shared architecture: consumer wrappers and native custom elements → canonical props/events/methods → 39 Stencil components → native fields/ElementInternals, shared value/lifecycle/overlay utilities and runtime design tokens → generated distribution. Package builds, metadata and framework adapters remain generated from source, never hand-edited. Existing API and CSS architecture baselines stay reviewed and unchanged. Verification commands: verify:api, verify:tokens, verify:css, verify:accessibility; audit commands are informational. Tooling/source regression suite 18+446 = 464. Phase 6 growth +127; from original seven tests to 464 (66.3×). The full component matrix and debt registry are in ACCESSIBILITY-COMPATIBILITY.md.

## 5. Future lines — 55 remaining missions

Version ranges assume a single patch increment per mission after v0.0.58. Hotfixes shift version numbers; no deadlines or guarantees of release readiness. Final stable release remains contingent on acceptance.

### Phase 7 — Component hardening (7 missions, projected .59–.65)

| Task | Version | Scope / outcome |
| --- | --- | --- |
| 7.01 | .59 | Text and validation: Input/Textarea constraints, IME/composition, normalization, programmatic updates, reset/locks and error feedback. |
| 7.02 | .60 | Selection/async: malformed, empty/duplicate data, stable accepted selection, loading, stale requests, rapid filtering and removal. |
| 7.03 | .61 | Navigation/hierarchy: dynamic Tree and Tab, Stepper/Paginator bounds, focus retention, long labels and responsive slots. |
| 7.04 | .62 | Calendar/Datepicker: Gregorian/Persian leap and boundary cases, cross-midnight/overlapping events, view transitions. |
| 7.05 | .63 | Numeric/progress: NaN, infinity, range clamps, steps, zero/maximum, pointer and RTL semantics. |
| 7.06 | .64 | Feedback/overlays: repeat openings, races, timers, dismissal, teardown, detached focus/position and viewport changes. |
| 7.07 | .65 | Presentation and compatibility: unusual content, passive semantics, defaults and regression review. |

### Phase 8 — Performance optimization (9 missions, .66–.74)

8.01 baseline and bundle audit; 8.02 icon registry loading; 8.03 rendering/reactive updates; 8.04 large lists and trees; 8.05 Calendar rendering and event computations; 8.06 overlay positioning; 8.07 CSS/font/assets; 8.08 memory/listeners/resource lifetimes; 8.09 budgets and final benchmarks. Measure first, optimize identified bottlenecks, verify before/after. Virtualization or lazy loading only where justified.

### Phase 9 — Framework integration (9 missions, .75–.83)

9.01 framework audit; 9.02 native Web Component contracts; 9.03 Angular wrapper improvements; 9.04 Angular consumer builds and forms; 9.05 React wrapper and forms improvements (.79); 9.06 Vue wrapper and forms improvements (.80); 9.07 SSR/hydration safety; 9.08 package exports and typing; 9.09 cross-framework review. React target: idiomatic controlled props/events, focus/touched/disabled/reset, optional hook and React Hook Form Controller examples. Vue target: modelValue/update:modelValue, v-model, reactive/composable pattern and optional VeeValidate examples. Both receive showcase forms demonstrations and real compiled tests, reusing native forms and domain values. Proposed entrypoints and APIs are not implemented yet; no mandatory form-library dependencies planned.

### Phase 10 — Metadata and developer experience (10 missions, .84–.93)

10.01 metadata/docs audit; 10.02 complete discovery; 10.03 typed properties/defaults; 10.04 events/methods; 10.05 slots/composition; 10.06 token/style contracts; 10.07 framework usage examples; 10.08 showcases/playgrounds; 10.09 installation, migration and troubleshooting; 10.10 generation and DX validation. Source-derived documentation and curated practical examples are the target.

### Phase 11 — Testing and quality assurance (10 missions, .94–.103)

11.01 infrastructure/coverage audit; 11.02 compiled Stencil integration; 11.03 E2E interactions; 11.04 cross-browser; 11.05 visual regression; 11.06 accessibility automation and actual assistive technology validation; 11.07 framework consumer matrix; 11.08 performance/resource regressions; 11.09 CI and release gates; 11.10 full quality review. Expand beyond representative fixtures. Include keyboard, touch, screen readers, zoom/reflow, forced colors, motion and supported locales/schemes. Automation is not a WCAG certification.

### Phase 12 — Production release (10 missions, development .104–.113; target 1.0.0)

12.01 readiness audit; 12.02 licensing/assets; 12.03 dependencies/security; 12.04 distribution/publishing; 12.05 semver/compatibility; 12.06 automated releases/changelog; 12.07 migration/production integration; 12.08 release candidate; 12.09 final consumer/production acceptance; 12.10 stable release and maintenance handover. Stable 1.0.0 only after agreed gates. Font redistribution rights, third-party notices, private package configuration and actual production publish validation are blockers to public release, not reasons to bundle speculative licensing claims.

| Closing milestone | Cumulative missions | Progress | Projected version |
| --- | ---: | ---: | --- |
| Phase 6 | 51 | 48.1% | .58 |
| Phase 7 | 58 | 54.7% | .65 |
| Phase 8 | 67 | 63.2% | .74 |
| Phase 9 | 76 | 71.7% | .83 |
| Phase 10 | 86 | 81.1% | .93 |
| Phase 11 | 96 | 90.6% | .103 |
| Phase 12 | 106 | 100% | stable 1.0.0 target |

## 6. Technical debt and acceptance

- Phase 7: edge-case resilience across all component families, including Persian Calendar and real focus behavior. Browser autofill/form-state restoration remains open.
- Phase 8: no comprehensive performance budget yet. Measure before optimizing.
- Phase 9: React/Vue forms, SSR/hydration and cross-framework behavior remain open.
- Phase 11: complete rendered component/browser/consumer matrix, visual regressions, zoom/mobile and physical assistive technology. Source audits alone do not prove accessibility.
- Phase 12: verify font/third-party redistribution rights and licensing, dependencies/security, publishing configuration (`private: true` today), final packaging and acceptance.
- Local environment: full Stencil/Angular/APF toolchain, tsx, Dart Sass, Puppeteer dependencies and Node types are not installed. Source tests use global TypeScript/PostCSS, Node transformation and an import resolver. Three Sass-dependent checks are skipped. Fresh build, full typecheck and actual compiled smoke suite not run. Existing generated output cannot be used as evidence of a fresh build.

### Final v0.0.58 acceptance

From `ensemble-ui`, with complete existing development dependencies: `npm run verify:css`, `npm run verify:tokens`, `npm run verify:api`, `npm run verify:accessibility`, `npm run typecheck`, `npm run test:tooling`, `npm run test:unit`, `npm run build`, `npm run pack:check`. Expected full suite: 18 tooling + 446 unit = 464 tests; no skips in fully installed environment. Run `npx puppeteer browsers install chrome` if Puppeteer's expected browser is missing, or select an installed browser with EUI_BROWSER_EXECUTABLE. Then run `npm run test:browser:a11y` after fresh build. Review focus for bordered fields, invalid and readonly states, clear actions, dropdown keyboard options, selected nav, standalone and grouped Radio, Slider, Toggle, Color Picker, both themes/directions and forced colors. Check Angular `/forms` and prior Chips, Calendar, Side Nav and alphabetical showcase fixes. Approve v0.0.58 before starting EUI-7.01.

### Continuing engineering rules

Audit first; smallest effective change; native semantics before custom ones; preserve approved APIs and baselines; no unnecessary dependencies or component-wide architecture rewrites; maintain English/Persian, LTR/RTL, Light/Dark/System and accessible focus without arbitrary decorative outlines. Test, document, release source-only ZIP and Git patch; disclose unverified items and obtain manual approval before moving forward.
