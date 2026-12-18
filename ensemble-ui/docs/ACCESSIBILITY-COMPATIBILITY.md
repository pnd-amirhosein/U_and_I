# Accessibility and forms compatibility review (EUI-6.10)

Release v0.0.58 (final focus styling correction to v0.0.57). Phase 6 closure requires the release acceptance checks below. This release adds verification, documentation and compiled-consumer smoke infrastructure. v0.0.57 introduced no component behavior or style change; v0.0.58 revises focus styling only, without altering public API, reviewed baselines or dependencies.

## Phase 6 implementation history

| Mission | Release | Review outcome |
| --- | --- | --- |
| 6.01 | 0.0.45 | Inventory all registered components and prioritize findings. |
| 6.02 | 0.0.46 | Accessible names, native semantics, state and error associations. |
| 6.03 | 0.0.47–0.0.48 | Basic keyboard and focus, Side Nav motion and Calendar event corrections. |
| 6.04 | 0.0.49 | Selection controls, combobox/listbox relationships and keyboard operation. |
| 6.05 | 0.0.50 | Navigation and Calendar keyboard contracts. |
| 6.06 | 0.0.51 | Overlay/feedback semantics, dismissal and focus. |
| 6.07 | 0.0.52 | Native form submission, validation, disabled fieldsets and reset. |
| 6.08 | 0.0.53–0.0.55 | Opt-in Angular Forms adapter and offline shared-peer synchronization. |
| 6.09 | 0.0.56 | Default contrast, visual states, motion, Chips packing and showcase navigation. |
| 6.10 | 0.0.57–0.0.58 | Reviewed contracts, build gate, compiled smoke harness, border/background focus correction and remaining debt. |

## Source evidence comparison

Counts are syntactic inventory only; native semantics, shared helper indirection, consumer slots, portals, computed styles and assistive technology are not fully represented. A count is not a pass rate or compliance score. Changes in explicit roles or event sites are not goals by themselves.

| Measure | v0.0.44 | v0.0.58 |
| --- | ---: | ---: |
| Registered components | 39 | 39 |
| Shadow components | 1 | 1 |
| Explicit JSX role evidence | 1 | 23 |
| Keyboard-event evidence | 4 | 12 |
| Stylesheets with focus selectors | 6 | 18 |
| Stylesheets with reduced-motion queries | 4 | 15 |
| Stylesheets with forced-colors queries | 0 | 19 |
| Form-associated custom elements | 0 | 9 |
| Angular form controls | 0 | 11 |
| Registered regression tests (tooling + unit) | 337 | 464 |

## Reviewed component matrix

`../scripts/validation/accessibility-review.json` is the canonical reviewed registry. Each row describes the current implementation contract and unresolved follow-up, not a component accessibility certification. Native and compound form ownership are separate; standalone Radio is native and is intentionally not an Angular CVA target. A slotted or presentation-only component does not need a synthetic role or tab stop.

| Registration | Native form ownership | Angular adapter | Reviewed responsibility | Remaining follow-up |
| --- | --- | --- | --- | --- | --- |
| `eui-auto-complete` | associated | Yes | Combobox delegated to Input; detached suggestions and accepted values. | Async races, real screen-reader option announcements (7.02/11.06). |
| `eui-badge` | — | — | Passive status text and semantic foreground/surface tokens. | Consumer status text and custom contrast (11.06). |
| `eui-breadcrumb` | — | — | Named actions and current page; wrapping. | Consumer destinations and long labels (7.03). |
| `eui-button` | — | — | Native activation, loading/disabled guards and focus styling. | Icon-only names and explicit type for non-submit actions (7.07). |
| `eui-calendar` | — | — | Delegates view/navigation semantics and interactive flag. | Cross-view focus, Persian calendar/date boundaries and event summaries (7.04). |
| `eui-calendar-header` | — | — | Delegates navigator and named view selection. | View changes and focus continuity in compiled consumer (7.04). |
| `eui-calendar-navigator` | — | — | Named period actions and live current period. | Boundary dates and announcement repetition (7.04). |
| `eui-card` | — | — | Passive slot and background image; no automatic role. | Consumer-provided meaningful text alternatives (7.07). |
| `eui-checkbox` | associated | Yes | Shadow DOM four-state keyboard control and required validation. | External labels, mixed state and screen-reader testing (11.06). |
| `eui-chips` | associated | Yes | Combobox, selected-item removal menu and repeated form entries; clipped preview is not a keyboard target. | Rapid changes and very narrow/zoomed layouts (7.02). |
| `eui-color-picker` | associated | Yes | Keyboard color channels, nonmodal dialog, accepted hex and focus return. | Popup focus and viewport/zoom/AT checks (7.06). |
| `eui-datepicker` | associated | Yes | Named nonmodal date editor, keyboard navigation and local civil date. | Date boundaries, external shadow roots and actual focus return (7.04). |
| `eui-day-view` | — | — | Named day action and delegated Month Card; events are read-only. | Dense events and long accessible names (7.04). |
| `eui-decade-card` | — | — | Named year selection and directional focus. | Range boundaries (7.04). |
| `eui-dialogue` | — | — | Named inline message panel; native modal composition remains consumer-owned. | Modal composition, slotted actions and screen-reader tests (7.06/11.06). |
| `eui-dropdown` | associated | Yes | Combobox, listbox/active options, accepted selection instead of query. | Large/empty lists and external Shadow DOM (7.02). |
| `eui-empty-state` | — | — | Passive text with delegated Button actions. | Consumer action labels and heading hierarchy (7.07). |
| `eui-feed` | — | — | Passive text and status tokens; avatar background. | Meaningful avatar alternative and reading order (7.07). |
| `eui-icon` | — | — | SVG artwork; interactive owner supplies its name and role. | Consumer decorative versus meaningful icon usage (7.07). |
| `eui-input` | native | Yes | Native label/description/validation, named actions and reset bridge. | IME, autofill, external forms and validation edge cases (7.01). |
| `eui-knob` | — | — | Read-only meter and reduced-motion handling. | Extreme numeric values and accessible naming (7.05). |
| `eui-month-card` | — | — | Named dates and seven-column roving focus. | Adjacent months and date boundaries (7.04). |
| `eui-month-view` | — | — | Named date actions, event text and directional focus. | Event density and date boundaries (7.04). |
| `eui-paginator` | — | — | Named page actions and current page semantics. | Changing page counts and focus retention (7.03). |
| `eui-progressbar` | — | — | Read-only range and name; reduced-motion support. | Numeric limits and indeterminate use cases (7.05). |
| `eui-radio` | native | — | Native radio; group-owned children do not submit competing values. | Standalone grouping, reset, labels and fieldset behavior (7.05). |
| `eui-radio-group` | associated | Yes | Named group, directional selection and single accepted value. | Dynamic children and nested groups (7.05). |
| `eui-side-nav` | — | — | Navigation landmark and native slotted link/button focus. | Consumer semantics and focus during responsive collapse (7.03). |
| `eui-slider` | associated | Yes | Named range, arrow keys and normalized submitted ratio. | Touch/AT, extreme numeric values and RTL (7.05). |
| `eui-snackbar` | — | — | Separate live regions, inert closed panel and interaction-aware timing. | Repeated announcements, timeout policy and screen-reader behavior (7.06). |
| `eui-stat` | — | — | Passive data and status text; default contrast tokens. | Consumer reading order and labels (7.07). |
| `eui-stepper` | — | — | Named actions, current step and disabled guards. | Dynamic steps and overflow/focus (7.03). |
| `eui-tab` | — | — | Manual activation and roving focus; panels remain consumer-owned. | Consumer panel relationships and changing item data (7.03). |
| `eui-textarea` | native | Yes | Native text field, validation, focus, resize and reset. | Long text, IME and validation edge cases (7.01). |
| `eui-toggle` | associated | Yes | Radio-style directional selection and selected-index value. | Dynamic data and selected-index boundaries (7.05). |
| `eui-tree` | — | — | Visible-node traversal and inert collapsed descendants. | Large/dynamic trees and nested focus (7.03). |
| `eui-week-view` | — | — | Named day actions and seven-date navigation; read-only events. | Cross-midnight and overlapping events (7.04). |
| `eui-year` | — | — | Delegates interactive state to month cards. | Focus order and year/date transitions (7.04). |
| `eui-year-card` | — | — | Named months and three-column directional focus. | Selection boundaries and RTL (7.04). |

## Permanent verification

- `npm run audit:accessibility -- --summary` remains a read-only inventory. The full audit now also records `@AttachInternals` members and shared `syncCompoundForm` calls separately from native form API sites.
- `npm run verify:accessibility` fails if a component is unreviewed/removed, a reviewed explicit native element or role disappears, form association changes, a FACE loses its internals/ownership/reset/disable/sync evidence, a canonical Angular control loses its event, or the Angular directive selectors and bridge tag registry diverge. The gate runs before build cleanup. It checks intentional source contracts, not counts, and has no automatic baseline rewrite. A legitimate semantic refactor may require explicit review of the registry.
- Eight v0.0.57 source regression groups include negative/mutation checks; v0.0.58 adds two focus-style groups and revises the obsolete outline assertions; all prior keyboard, selection, overlay, form, framework bridge, contrast and layout tests remain registered. The public API and CSS architecture baselines remain unchanged.
- `npm run test:browser:a11y` loads the real compiled lazy Stencil loader via a loopback-only server and existing Puppeteer development dependency. It covers exact FormData entries (all nine FACE controls plus native text/Radio), required Checkbox activation, Slider keyboard action, disabled fieldset/external form, canceled and ordinary resets, manual Tab activation, closed Snackbar and live status text, across four direction/scheme combinations. It is not a full integration suite and does not check screen-reader speech. Run `npx puppeteer browsers install chrome` once if its matching browser is absent, or set `EUI_BROWSER_EXECUTABLE` to an installed Chrome executable. Run **after a fresh full build**; the harness cannot prove the provenance of generated artifacts. An optional `EUI_BROWSER_EXECUTABLE` environment variable selects a locally installed Chromium executable. It fails on assertion/runtime errors and does not silently skip missing Puppeteer or browser dependencies. Browser checks are opt-in, not added to prepack/build.

## Release acceptance commands

Inside `@ilecy/ensemble-ui` with the normal development dependencies installed:

```sh
npm pkg get version
npm run verify:css
npm run verify:tokens
npm run verify:api
npm run audit:accessibility -- --summary
npm run verify:accessibility
npm run typecheck
npm run test:tooling
npm run test:unit
npm run build
npm run pack:check
npm run test:browser:a11y
```

Expected source suite: 18 tooling + 446 unit = 464 tests, zero failures or skips in a complete installation. The local source-only environment recorded 18 tooling passes and 443 unit passes, with three existing Dart Sass skips, using Node's TypeScript transformation and import-resolution shim for the unit suite. Local API, CSS, token and accessibility gates passed. The full typecheck/build and compiled smoke suite are not verified here: Stencil, Puppeteer, tsx, Sass and complete type dependencies are unavailable. The baseline archive includes generated artifacts from before the later Phase 6 patches; do not use those to claim a fresh build. The compiled browser harness, including the new border-color and geometry assertions, has been syntax checked only. Package contents must be checked after a fresh build.

## Consumer and assistive technology validation

- Test the Angular `/forms` page with `npm run dev:angular`; verify `ngModel`, reactive forms, disabled/reset, deferred updates and validation; run the existing Angular consumer spec. Keep the approved offline snapshot and shared peer checks.
- Test native labels, empty required states, keyboard-only selection/dismissal, focus restoration, readonly/disabled/loading states, viewport zoom/reflow, and Light/Dark/System, LTR/RTL, English/Persian. Test on current Chromium, Firefox and Safari, including mobile touch. Actual screen-reader evaluation with NVDA/Firefox or Chrome, VoiceOver/Safari, and TalkBack remains an acceptance activity for the broader quality phase.
- Verify consumer-provided accessible names, native links in Side Nav, tab panel relationships, custom palette contrast and meaningful text alternatives; library source cannot guarantee the accessibility of arbitrary consumer content. Dialogue is an inline message panel; use native `dialog.showModal()` for true modal focus containment.
- Review remaining edge cases in Phase 7: text/IME and native constraints (7.01), selection and async (7.02), dynamic navigation (7.03), calendar boundaries and events (7.04), numeric controls (7.05), overlays/feedback (7.06), presentation (7.07). Browser autofill/form-state restoration, comprehensive forced-color/zoom checks, cross-browser and assistive technology testing remain open. No WCAG 2.2 AA conformance claim is made.
- React controlled fields and optional React Hook Form integration remain planned for 9.05; Vue `v-model` and optional VeeValidate examples remain planned for 9.06. Both reuse the native form and canonical value contracts; no new mandatory framework dependencies are planned. Full compiled consumer matrix and automated accessibility coverage belong to Phase 11.

## Roadmap handoff

After v0.0.58 approval: 51 of 106 missions (48.1%), six of twelve phases complete. Phase 7 contains seven component-hardening tasks. The next is EUI-7.01, text and validation controls (target v0.0.59): verify Input/Textarea constraints, programmatic changes, empty/malformed values, IME/composition, validation feedback, reset and locks without reworking the Phase 6 architecture. Further version numbers remain projections; hotfixes may shift them.
