# Repository structure

Current layout: v0.0.116. In the source repository, see `scripts/README.md` and `docs/PRODUCTION-READINESS.md` for the maintained build workflow and release boundaries. The phase-specific notes below preserve historical architectural rationale; they are not current acceptance reports.

```text
EUI/
  ensemble-ui/               Core library and adapter build pipeline
    src/components/          Handwritten Stencil components and styles
    src/fonts/               Bundled font assets
    packages/core/           Design tokens, global theme and utilities
    packages/icons/          SVG sources and generated icon registry
    packages/react/          Generated React wrapper source
    packages/vue/            Generated Vue wrapper source
    packages/framework-forms/ Handwritten optional React/Vue Forms adapters
    angular-build/           Internal Angular APF build project
      src/generated/         Generated Angular wrapper source
    scripts/                 Build, metadata and verification tooling
    dist/                    Generated core outputs and metadata
    dist-react/              Compiled React wrappers
    dist-vue/                Compiled Vue wrappers
    dist-angular/            Compiled Angular wrappers
    dist-tokens/             Optional legacy intermediate output (ignored)
    loader/                  Generated Stencil loader
    www/                     Generated Stencil development site
  ensemble-angular/          Angular wrapper showcase
  ensemble-angular-web/      Angular native Web Component showcase
  ensemble-react/            React showcase
  ensemble-vue/              Vue showcase
```

The core component implementation and design tokens are the source of truth. Build outputs and framework wrapper sources are generated, not edited manually. The sibling showcase applications are independent consumers of the same local package.

Shared value helpers live in `packages/core/utils/helpers/values.ts`. Text conversion, numeric stepping, ratio normalization and selection labels are independently tested. Public component values and event payload types remain component-owned; normalize at the point of use rather than coercing arbitrary props globally.

`packages/core/utils/helpers/lifecycle.ts` provides `CleanupScope` for a resource lifetime. Use independent scopes for independent resources; `reset()` cancels the previous lifetime and returns an abort signal for native listeners and asynchronous guards. Register external cleanup functions with `add()` and call `clear()` when the resource closes or the host disconnects. Stencil `@Listen` remains preferred for host/document listeners where suitable.

Use `positionOverlay()` from `packages/core/utils/helpers/floatingOverlay.ts` for body-mounted popups. Pass the existing positioning `CleanupScope`; the helper starts a new lifetime, measures after applying layout styles, and ignores stale results. Components still create, restore and remove their own popup elements. The default is bottom-start with a 6px gap, 8px shift padding and anchor-matched width; use `positionInputOverlay()` for native-input-based popups (full-field geometry, native-input theme source). Color Picker retains top placement, an 8px gap and natural width.

Internal data from flexible selection APIs stays `unknown` until inspected. Use `readField()` / `deepGet()` for dynamic fields, `readInputValue()` for native text input events, and `CustomEvent<T>` when only the event detail is needed. Keep consumer-facing `any` prop/event declarations unchanged until the API standardization phase. `isCalendarView()` validates unknown view selections against the existing enum.

Datepicker retains trigger-matched positioning, with its CSS minimum and maximum width controlling the measured calendar layout. Popup-only grid rules adapt to narrow viewports without changing standalone calendar cards.

## Shared architecture completion (EUI-2.08)

Use `validateText()` for common text validation. Components own alert presentation and event emission; the helper returns a boolean or the custom message. `filterByDisplayField()` reuses existing nested-field lookup for local selection search. Do not apply it to Autocomplete's externally supplied search function.

The compact Input clear icon uses a token-sized square independently of the input line height. Other icon-bar actions retain their existing styles.

Phase 2 audit: all 39 component implementations use the common attribute and style utilities; the six body-mounted positioning paths use `positionOverlay()`. Keep component-specific state, selection behavior and rendering in components. Public event/value conventions, native form integration, general selector scoping, full overlay viewport sizing, accessibility and performance remain scheduled for subsequent phases. No generic component base class or overlay manager is needed for the current architecture.

For source changes, run `npm run build` with installed dependencies and local font assets; then run `npm run typecheck` against the generated declarations. Transpilation/syntax checks and helper tests alone do not catch missing component members.

## Component API standardization (EUI-3.01)

See [API conventions](docs/API-CONVENTIONS.md) for the proposed Phase 3 development standard and API audit (repository history) for the source baseline inventory and migration risks. The maintainer approved the conventions in v0.0.17. See [v0.0.18 property migration](docs/API-MIGRATION-0.0.18.md) for the first additive runtime migrations. Existing legacy property names and event contracts remain supported.

## Event standardization (EUI-3.03)

Canonical `valueChange` events carry domain values. Existing events remain unchanged; subscribe to one contract for a given action. Private composed controls use `internalValueChangeListener` from `events.ts` at the child boundary, not global native event suppression. See [v0.0.19 event migration](docs/API-MIGRATION-0.0.19.md).

## Value ownership (EUI-3.04)

See [v0.0.20 value ownership migration](docs/API-MIGRATION-0.0.20.md). Existing mutable controls retain legacy behavior unless `valueMode="controlled"` is selected at initial load. Newly introduced selection props infer ownership from the initial `value` (including null or an empty array). One-time defaults are `defaultValue`, except Dropdown and Datepicker use `defaultSelection` to preserve their legacy string props. Keep query and draft state separate from committed values; external writes are silent. Tests use actual handwritten component methods with lightweight fixtures, not compiled custom elements.

### Interaction states (v0.0.21)

See [v0.0.21 interaction state migration](docs/API-MIGRATION-0.0.21.md). Disabled controls block activation and clear/step/selection actions; readonly controls preserve inspection without modifications. Loading Button blocks repeat submission, while text/search controls remain editable. Locking overlays or Slider disposes active resources. Programmatic value updates and existing event payloads remain supported.

For Angular showcases, bind boolean properties with `[disabled]="true"` (or a boolean expression), not `disabled="true"`. After public API changes, build the library and compile both Angular showcases (`npm run build` in each sibling application) with strict template checking; a successful library build alone is insufficient.

### Validation contracts (v0.0.23)

See [v0.0.23 validation migration](docs/API-MIGRATION-0.0.23.md). Use `evaluateTextValidation()` and `resolveValidationAlert()` for Input/Textarea. Evaluate accepted values independently of feedback visibility; do not mutate `alert`. Use stable rule objects and pass a custom callback, not its result. External errors are additive (`invalid`, `errorMessage`); optional `validationDisplay="blur"` delays local feedback until the first enabled blur. All four showcase custom-validation examples use actual callbacks. Verify all four showcase builds whenever contracts change.

### Public component methods (v0.0.24)

See [v0.0.24 method migration](docs/API-MIGRATION-0.0.24.md). Public Stencil methods are asynchronous, use `setFocus()` and `clearValue()` rather than colliding names, and respect ownership and interaction locks. Popup open/close operations are idempotent; close always releases resources. Text `validate()` returns effective validity and reveals feedback without changing the value. Rebuild the library and validate native element refs and all wrapper outputs; do not edit generated declarations manually.

### Compatibility review (v0.0.25)

See [Phase 3 final API audit and migration guide](docs/API-MIGRATION-0.0.25.md). Run `npm run verify:api` to compare source contracts against `scripts/validation/api-baseline.json`, the approved v0.0.24 declaration snapshot. The compatibility tests run through `test:unit` after compilation in the full build. Review any changes to the baseline explicitly; regenerate wrappers and validate actual framework consumers for runtime changes. Phase 3 intentionally retains legacy contracts and documented behavior exceptions.


## Design tokens and theming (EUI-4.01)

See design token audit (repository history) for the complete generated token inventory, source usage and Phase 4 priorities. Run `npm run audit:tokens` for a read-only static report. Existing CSS names and visual defaults are unchanged; the planned semantic/component layers and runtime theme selection are not implemented yet.

### Token reference corrections (v0.0.27)

See the 4.02 follow-up (repository history). Use typography tokens with their matching CSS properties. Calendar day/week hour height is based on `--font-form-fontSize` independently of caption labels. Preserve existing generated token names and values even when unused in core source. The audit distinguishes fallback-backed external references, locally declared names and missing required references; these are static classifications, not cascade guarantees. Metadata retains the existing manifest shape and reports external references with explicit fallbacks separately.

### Semantic design tokens (v0.0.28)

See [semantic token conventions](docs/SEMANTIC-TOKENS.md). The source registry `packages/core/tokens/semantic.json` records light/dark primitive mappings for 40 semantic roles. Use `var(--eui-role, var(--color-primitive))` at the consuming declaration, with its scheme-specific primitive fallback. Do not bind these aliases unconditionally on `:root`: computed custom-property inheritance would mask existing descendant primitive overrides. Eleven pilot components consume the new hooks; remaining raw references and media queries are retained for incremental migration. `audit:tokens` distinguishes the roles from optional external hooks; metadata includes the documented light fallback expression. Runtime theme switching and overlay theme inheritance remain later Phase 4 work.

### Component-level design tokens (v0.0.29)

See [component token conventions](docs/COMPONENT-TOKENS.md). The source registry `packages/core/tokens/component.json` records 67 component override hooks across the 11 semantic-pilot stylesheets. Use `var(--eui-component-role, var(--eui-role, var(--color-primitive)))` or a direct primitive fallback for selected radii. Existing semantic and primitive customization remains valid. No unconditional global aliases, API changes or runtime theme switching are introduced.


### Runtime theme switching (v0.0.30)

See [runtime theme contracts](docs/RUNTIME-THEMES.md). Import `createThemeController` and `ThemeOverrides` from `@ilecy/ensemble-ui/theme` after rebuilding. Apply whole token override maps to the document root or a mounted subtree; reset/dispose restores owned inline styles. The shared positioning adapter mirrors registered token inheritance differences before first measurement and refreshes on runtime changes. Call `refresh()` after manual scoped CSS changes while overlays are open. Explicit light/dark/system selection is available from v0.0.31.

### Light, dark and system themes (v0.0.31)

See [color scheme contracts](docs/COLOR-SCHEMES.md). Call `setScheme('light' | 'dark' | 'system')` on the document-root theme controller. Mode selection and token overrides are independent. `resetScheme()` restores the previous document mode; `dispose()` restores both. All 123 core dark branches use the shared Sass scheme policy, preserving original state rules and local primitive fallbacks. All four showcases expose the scheme selector alongside the existing token editor. Scoped controllers continue to apply token maps but do not select separate color schemes.

The v0.0.32 test-only hotfix normalizes equivalent quoted and unquoted scheme attribute selectors in the Dart Sass regression; it does not change the color-scheme policy.

### Custom branding (v0.0.33)

See [custom branding](docs/CUSTOM-BRANDING.md). Compose a pure `createBrandTheme({ primary, secondary })` override map with application-specific tokens and pass it to the existing controller. Explicitly link Info or Success only when intended. Use `getColorContrast()` to review opaque hex pairs; generated palettes do not guarantee accessible component states. All four playgrounds include brand generation.

### Typography (v0.0.34)

Typography configuration is available through `createTypographyTheme()` from `@ilecy/ensemble-ui/theme`. It composes with brand maps and individual overrides, uses generated defaults, and does not change root rem units. See `docs/TYPOGRAPHY.md` for scoped font inheritance, Calendar geometry and font licensing considerations.

### Token generation and validation (v0.0.35)

Run `npm run tokens` to regenerate the two checked-in token outputs from canonical sources and `npm run verify:tokens` to validate them without modifying repository files. The strict gate runs before build cleanup. All 199 customization names and the existing token values are preserved. Metadata now follows declared stylesheet associations and literal component TSX references. See [token generation and validation](docs/TOKEN-GENERATION.md).

## CSS architecture audit (EUI-5.01)

Run `npm run audit:css -- --summary` for source inventory totals or `node scripts/validation/audit-css.mjs` for line-level JSON. The audit follows literal Stencil stylesheet declarations and distinguishes light DOM, shadow DOM, root selector shapes, nesting, literal and token-backed declarations, physical horizontal properties and repeated groups. It is informational, not a Sass/cascade evaluator. See `docs/archive/CSS-ARCHITECTURE-AUDIT.md` for the v0.0.35 baseline and approved Phase 5 sequence. Preserve native Button/Badge contracts, global theme utilities, shared Calendar sheets and detached popup ownership during later changes.

## CSS selector ownership (EUI-5.02)

Use zero-specificity `:where(eui-...)` guards for internal light-DOM roots, direct children where render structure permits, and explicit namespaced classes for detached popups. Retain legacy DOM class names and intentional native Button/Badge and table styling contracts. Plain disabled buttons are no longer styled by EUI unless they carry a recognized EUI marker. See `docs/CSS-ISOLATION.md` for portal identities, compatibility boundaries and verification.

## CSS specificity and nesting (EUI-5.03)

See [CSS specificity conventions and migration](docs/CSS-SPECIFICITY.md). Keep state precedence explicit; flatten role/state rules without changing ownership, declaration order or default token values. Stepper and Paginator locked hover states now respect their interaction flags, and the compact Input clear action retains its independent square. Browser autofill styling stays global for load order, but requires the EUI native field or the explicit `eui-autofill` class on a native input. The audit remains informational; targeted tests protect the changed sheets.

## Shared styling foundations (EUI-5.04)

Use the declaration-only Sass modules `packages/core/theme/_popup.scss` and `_text-control.scss` with their explicit `popup` and `textControl` aliases. Keep owner selectors, state branches and scheme gates in each component stylesheet. Metadata follows the supported mixin includes; token verification checks their literal primitive references and, from EUI-5.05, semantic references at each inclusion site. The compiled CSS equivalence test ignores comments and empty ordinary style rules, retaining declaration order, priorities and at-rule structure (v0.0.40 hotfix). See [shared CSS foundations](docs/CSS-FOUNDATIONS.md). All four showcase playgrounds start collapsed and retain their theme state and form drafts when closed.

## Token adoption and CSS consistency (EUI-5.05)

See [CSS token adoption](docs/CSS-TOKEN-ADOPTION.md). Runtime customization now covers 264 registered names; 28 of 29 component stylesheets use semantic/component hooks after explicit mixin expansion. Icon retains its external inherited hook. The three Button variant size primitives retain their rem units and follow typography scaling. Semantic roles in shared declarations are checked in their actual consumer scheme contexts; component hooks remain local. The four collapsed playgrounds expose 87 selected token options.


## Responsive layout and sizing (EUI-5.06)

See [responsive CSS layout](docs/CSS-RESPONSIVE.md). Side Nav reserves its collapsed icon rail and expands to viewport-bounded content width; Tree branches use intrinsic height. Input, Textarea and Chips use normal-flow actions; long navigation labels wrap or scroll in their own containers. Native-input popup geometry follows the full field while theme inheritance remains tied to the native input. The six popup identities, public component APIs, 264 registered customization names and all four showcase playgrounds are unchanged.


## RTL and detached overlay consistency (EUI-5.07)

See [RTL and detached overlays](docs/CSS-RTL.md). Prefer HTML `dir` on the document or a local subtree. Logical separators, corners, connectors and navigation arrows follow direction; Slider maps physical pointer coordinates to its inline-start-relative fill. Side Nav retains its explicit direction prop. The six detached popup paths synchronize computed direction and semantic `dir` before Floating UI measures, observe ancestor `dir` changes while open, and restore owned styles/attributes on cleanup. CSS-only changes still use `refresh()` or reopening. Physical Color Picker/Toggle geometry remains unchanged. All 264 registered names and existing component APIs are preserved.


## CSS validation and compatibility review (EUI-5.08)

See [CSS compatibility and Phase 5 completion](docs/CSS-COMPATIBILITY.md). `npm run verify:css` protects actual host and popup ownership, enumerated global/native contracts, reviewed overrides, physical geometry exceptions, and per-sheet nesting budgets before build cleanup. Textarea resizing belongs to the entire bordered field; actions retain their reserved space. All six detached popup paths use thin native scheme-aware scrollbars with transparent tracks. Autocomplete host guards match `eui-auto-complete`. Public APIs, 264 registered customization names and dependencies remain unchanged.

## Accessibility and forms audit (EUI-6.01)

Run `npm run audit:accessibility -- --summary` for source evidence counts, or `node scripts/validation/audit-accessibility.mjs` for the line-level JSON inventory. See the accessibility and forms audit (repository history) for all 39 registrations, prioritized findings, representative browser reproductions and the approved Phase 6 sequence. This is informational, not an accessibility score or WCAG conformance gate. Prefer native semantics, preserve existing value ownership and avoid duplicate form entries. No runtime or style changes in v0.0.45.

## Accessible names and semantic ownership (EUI-6.02)

See [accessible semantics](docs/ACCESSIBLE-SEMANTICS.md). Text fields and composed selectors retain host IDs, use stable distinct native IDs, bridge external labels and describe visible validation. Existing text icon actions have named keyboard activation. Checkbox owns its name/state at the shadow focus target; Progressbar and Knob expose passive ranges. Native form association and broader focus/keyboard work remain planned; no new dependencies or public API changes.


## UI and Calendar regression hotfix (v0.0.47)

Vertical Stepper grows with its contents; horizontal Stepper and Paginator scroll only when constrained, using existing thin scheme-aware scrollbar mixins. Paginator artwork stays within its items. Textarea retains outer-field resizing and themes both native scrollports. Datepicker day/month/year hover uses the existing toolbar semantic role without changing selected borders. Side Nav measures its slotted group widths independently of the collapsed rail, caps the animated width at the viewport and respects reduced motion. Calendar week indices use local calendar days and arrows navigate consecutive Sunday-to-Saturday rows across month/year boundaries. All public API and design-token registrations remain unchanged. This is a dedicated hotfix before EUI-6.03 (v0.0.48).


## Focus management, keyboard interaction and Calendar consistency (EUI-6.03)

See [keyboard and Calendar contracts](docs/KEYBOARD-AND-CALENDAR.md). Slider supports arrows, Home/End and Page keys, Toggle and Radio groups support roving focus and directional selection, and basic controls expose focus indicators without altering ordinary visual defaults. Existing value ownership and interaction locks remain authoritative. Side Nav labels retain stable single-line geometry through the width animation. Month, Week and Day share full-date overlap filtering; timed views clip and pack events on a fixed 24-hour wall-clock grid. Date changes synchronize the navigator and Day card. Native form participation and composite selection keyboard behavior remain separate Phase 6 tasks.


## Accessible selection controls (EUI-6.04)

See [accessible selection contracts](docs/ACCESSIBLE-SELECTION.md). Dropdown, Autocomplete and Chips retain focus at their native text input while keyboard arrows navigate the independently identified detached listbox. Enter uses the original commit handlers, Escape and Tab dismiss without committing, and active option state never replaces controlled selection. Autocomplete invalidates pending results on dismissal or replacement. The Chips selected-items counter opens a named group of removal actions with independent focus restoration. Existing direction, theme and layout contracts remain intact. Native forms and Calendar/navigation accessibility remain scheduled separately.


## Accessible navigation and Calendar controls (EUI-6.05)

See [accessible navigation contracts](docs/ACCESSIBLE-NAVIGATION.md). Tab and Tree use roving focus; Stepper, Breadcrumb and Paginator expose named keyboard actions and current state. Side Nav retains consumer-owned slots and adds landmark semantics and native-action focus styling. Calendar date/month/year cells expose names and event summaries, use directional keyboard navigation, and honor the interactive flag across child views. Datepicker opens a named nonmodal dialog using keyboard actions, restores focus on dismissal, and normalizes month/year navigation. Calendar event geometry and Side Nav animation remain unchanged. The Year View `interactive` property is additive.


## Overlay and feedback accessibility (EUI-6.06)

See [accessible overlay contracts](docs/ACCESSIBLE-OVERLAYS.md). Dialogue is a named inline message panel unless the application explicitly owns a dialogue context. Snackbar exposes stable status/alert regions, protects hidden actions and suspends the controlled dismissal request during interaction. Color Picker opens a named nonmodal editor with independent keyboard-adjustable hue, saturation and brightness, editable hex and appropriate focus restoration. Existing popup positioning and controlled values are retained. Native form participation is covered in EUI-6.07 below.


## Native form participation (EUI-6.07)

See [native form contracts](docs/NATIVE-FORMS.md). Nine compound controls use form-associated custom elements to submit accepted values, validate required selections, honor disabled fieldsets and reset without user-originated value notifications. Input, Textarea and standalone Radio continue using native inputs; compound editors never submit their internal query or duplicate the owning selection. Controlled resets preserve the latest parent-accepted value. No Angular forms adapter changes are included.

## Angular forms integration (EUI-6.08)

See [Angular forms](docs/ANGULAR-FORMS.md). The optional `@ilecy/ensemble-ui/angular/forms` secondary APF entrypoint exports `EuiValueAccessor` and `euiCheckboxRequired`. The standalone directive supports Reactive Forms and template-driven Forms for eleven canonical value-bearing components. It preserves domain values, accepts pending view changes before Angular callbacks, and treats linked detached editors as part of the focus boundary. Native form semantics remain independent; existing core and primary Angular wrapper exports are unchanged.

### Angular wrapper showcase consumer isolation (v0.0.55)

`npm run dev:angular` builds and synchronizes an offline published-file snapshot of EUI into the Angular showcase before launch. The `sync:angular` command can also be used before manual showcase builds and tests. The snapshot reuses installed runtime dependencies without re-resolving the consumer dependency tree. The consumer must resolve the same Angular/RxJS peers as its application, rather than inheriting the library’s development dependencies through a directory link. See [Angular forms](docs/ANGULAR-FORMS.md#local-angular-consumer-hotfix-v0055).


## Accessible visual states and motion (EUI-6.09)

See [accessible visual states](docs/ACCESSIBLE-VISUAL-STATES.md). Default contrast improvements use existing semantic roles; Button text defaults account for variant backgrounds. Selected states, errors and keyboard focus have non-color cues, with targeted forced-colors support. Motion preferences suppress nonessential transitions and Knob interpolation. Chips previews wrap whole bounded pills into a single visible row while preserving full selection data. All four showcase link lists are alphabetical. Native and Angular forms contracts remain intact. React and Vue idiomatic forms adapters are proposed for Phase 9, not implemented in this release.

## Accessibility compatibility review (EUI-6.10)

See [the Phase 6 compatibility review](docs/ACCESSIBILITY-COMPATIBILITY.md) and [the visual-state reference](docs/ACCESSIBLE-VISUAL-STATES.md). `npm run verify:accessibility` checks reviewed source contracts before build cleanup; the syntax inventory remains informational. Run `npm run test:browser:a11y` after a fresh full build for the compiled native-form, keyboard and feedback smoke scenarios. Real cross-browser and assistive technology checks remain open; no conformance score is claimed. React/Vue Forms integration was subsequently implemented in Phase 9; see [React Forms](docs/REACT-FORMS.md) and [Vue Forms](docs/VUE-FORMS.md).

## Phase 6 final focus styling correction (v0.0.58)

See [accessible visual states](docs/ACCESSIBLE-VISUAL-STATES.md) and [Phase 6 compatibility review](docs/ACCESSIBILITY-COMPATIBILITY.md). Bordered fields use their existing border on focus; compound actions and navigation use visible hover surfaces without decorative outer outlines. Forced colors and color range controls retain necessary focus indicators. Phase 7 starts at projected v0.0.59 after acceptance.

Full engineering retrospective and roadmap: Overdrive Phases 1–6 (repository history).

## Text and validation control hardening (EUI-7.01)

Phase 6 closed on the approved v0.0.58 baseline. See [text control hardening](docs/TEXT-CONTROL-HARDENING.md). Standalone Input and Textarea defer canonical IME edits until composition completion, guard stale controlled reconciliation, honor native constraints in `validate()`, and normalize native boolean forwarding. Input preserves incomplete number drafts; Textarea uses LF for comparison, validation and reset. Compound query editing stays unchanged pending EUI-7.02. No visual or public API changes.


## EUI-7.02: Selection hardening

See [selection hardening](docs/SELECTION-HARDENING.md). Compound search editors defer query work until IME completion, invalidate obsolete option/request lifetimes, tolerate malformed option arrays and preserve accepted selection ownership. Input type changes retain draft cleanup with a non-private Stencil watcher.

### Navigation hardening (0.0.61)

See [navigation hardening](docs/NAVIGATION-HARDENING.md). Tab and Stepper preserve numeric ownership while rejecting obsolete actions. Tree bounds recursive malformed hierarchies, Paginator derives live page ranges, Breadcrumb handles invalid rows, and Side Nav refreshes dimensions for slotted content changes.

### Calendar hardening (0.0.62)

See the source repository’s `docs/CALENDAR-HARDENING.md` for the historical engineering notes. Gregorian civil dates, Persian holiday annotations, local day membership, bounded timed geometry and Datepicker accepted selection remain separate contracts. Invalid dates and stale navigation actions cannot poison valid state.

EUI-8.03: [Rendering and reactive updates](docs/RENDERING-PERFORMANCE.md). Bounded pure-helper caches and no-op reactive/DOM write avoidance; live consumer data and existing visual contracts are retained.

EUI-8.04: [Large lists and trees](docs/LIST-PERFORMANCE.md). Operation-scoped selection and hierarchy optimizations; all rows remain accessible.

EUI-8.05: [Calendar performance](docs/CALENDAR-PERFORMANCE.md). Render-scoped event membership and timed geometry reuse without persistent event caches.

EUI-8.09: [Performance budgets and Phase 8 review](docs/PERFORMANCE-BUDGETS.md). Generate a full current package report with `audit:performance`, then run `npm run verify:performance -- <report.json>`; package/font/icon limits are explicit release checks, not timing or heap gates.

## Framework integration audit

See Framework integration audit (repository history) for the EUI-9.01 baseline and optional `npm run audit:frameworks` inventory. Generated name parity is not consumer compatibility.

## Native Web Component contracts

See [native integration](docs/NATIVE-INTEGRATION.md) for EUI-9.02 registration ownership, property assignment and native-form integration. After a fresh complete build, run `npm run test:browser:native` to verify both compiled output modes independently.

## Angular wrapper contracts

EUI-9.03 separates wrapper and native-loader showcase registration. See [Angular wrappers](docs/ANGULAR-WRAPPERS.md) for the full-build recovery workflow and `npm run test:angular:wrappers` after explicit snapshot synchronization.

## SSR and hydration boundaries (EUI-9.07)

See [SSR, registration and hydration safety](docs/SSR-AND-HYDRATION.md). `npm run test:ssr` verifies actual DOM-free package imports and representative React/Vue server rendering; `npm run test:browser:upgrade` checks native upgrade of pre-existing HTML in both registration modes. Neither certifies complete framework hydration. Both are internal optional diagnostics requiring a complete local build.

## Exports and generated typing (EUI-9.08)

See [Package portability](docs/PACKAGE-PORTABILITY.md). The distribution build normalizes generated declaration paths and explicit module boundaries, while preserving public import names and CommonJS. `npm run test:package:consumer` is an optional internal diagnostic of actual independent tarball installation and typed/server consumers.

## Phase 9 cross-framework review (EUI-9.09)

See Phase 9 integration review (repository history) for verified compatibility boundaries, Forms parity, and the optional `npm run test:frameworks` acceptance runner. Run after a complete build and explicit showcase synchronization. Customers do not need any internal diagnostic fixture. Full framework hydration and broader compatibility remain unverified.


## Metadata and developer experience (EUI-10.01)

See metadata and documentation audit (repository history) for the actual source inventory, archived output comparison and prioritized Phase 10 gap register. Run `npm run --silent audit:metadata` for a read-only JSON report. It distinguishes missing source descriptions, shallow generator discovery, generated artifact drift, directory README ownership and literal showcase occurrences. No metadata schema or generator change yet; the audit is advisory and does not certify fresh artifacts, compiled examples or runtime behavior.

## Complete component discovery (EUI-10.02)

The schema-1 metadata manifest now includes every recursively discovered registration and a `discovery` record for each component. The authored catalog is validated against source tags; supporting Calendar entries remain public. See [component discovery](docs/COMPONENT-DISCOVERY.md). `npm run verify:metadata` checks the existing manifest and public type contract and is also part of package verification. The advisory audit reports discovery coverage separately from source JSDoc coverage.

## Property reference (EUI-10.03)

All public property declarations have descriptive JSDoc. The schema-1 manifest includes additive `documentation` records alongside the existing normalized types and default expressions. See [property reference](docs/PROPERTY-REFERENCE.md) for initializer semantics, data shapes and value ownership. `verify:metadata` enforces completeness; `audit:metadata` reports source and generated parity.
