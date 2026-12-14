# CSS compatibility and Phase 5 completion (EUI-5.08)

## Commands and review process

- `npm run audit:css -- --summary`: informational source inventory.
- `npm run verify:css`: read-only architecture gate against `scripts/validation/css-baseline.json`.
- `npm run verify:tokens`: generated registries and scheme-aware fallback checks.
- `npm run verify:api`: public component compatibility checks.
- `npm run build:prepare`: token and CSS verification **before** destructive cleanup.

The baseline is a reviewed list of exceptions and per-stylesheet nesting budgets, not a byte-for-byte stylesheet snapshot. It allows simpler selectors, removed overrides, new correctly owned shallow rules and logical layout declarations. New stylesheets start with a maximum depth of three and zero deeply nested rules (four or more levels). Existing stylesheets have their individual Phase 5 closing budgets. A deliberate architectural change that exceeds a budget or requires a new exception must update the baseline with a documented reason. `node scripts/validation/verify-css.mjs --snapshot` emits a **candidate** to stdout only; inspect the diff and retain only justified changes. Do not automatically regenerate the baseline to silence a failed check.

## Rules protected by the gate

1. Every declared SCSS association must exist; every component SCSS file must be owned. Light-DOM root branches must start at a tag actually declaring that stylesheet or an explicitly registered popup identity. This protects all ten Calendar owners and both Radio owners. A generic `.eui-*` prefix is not proof of ownership. Shadow/scoped roots use their own encapsulation.
2. Intentional global selector branches are enumerated individually in the baseline, not blanket-exempted by filename. Native Button and Badge contracts, `.eui--table`, root scheme attributes, body typography, global `eui-icon` alignment, scoped/opt-in autofill and the shared scheme implementation are retained.
3. Keyframe names must have the owning component's folder namespace and be unique, even within a file. Generic `spin` is not allowed. The Autocomplete popup/animation namespace remains `eui-autocomplete-*`; the actual registered host is **`eui-auto-complete`**. Two incorrect host guards were corrected in this release.
4. Unreviewed Sass imports and includes, `@at-root`, `@extend`, interpolation in selectors and potentially escaping parent-selector patterns require review. The allowed internal modules are the scheme implementation and declaration-only popup/text-control foundations. Fonts remain a dedicated `@font-face` stylesheet. Shared mixins do not emit selectors or component-specific hooks.
5. The 43 existing `!important` declarations and five physical horizontal properties have exact context/property/value and occurrence budgets. Changing or duplicating one requires review; removing one is allowed. The physical exceptions are Color Picker (two coordinates), Knob centering, Stepper vertical connector centering, and Toggle's physical offset. Preserve geometry rather than blindly rewriting it.
6. Existing source-depth budgets prevent aggregate nesting counts from hiding new complexity in one sheet. They are complexity indicators, not computed specificity measurements.

This is a deliberately constrained handwritten core SCSS gate using existing PostCSS and TypeScript tooling. It is not a general Sass evaluator or CSS selector/cascade proof. It excludes generated styles, framework showcase CSS, inline TSX styles, dynamic runtime CSS and consumer styles. It does not prove that descendants in slots/nested components are isolated, nor does it fully analyze sibling selectors, CSS shorthand direction, at-rule semantics, compiled CSS or accessibility. Token generation and the existing Sass regression tests remain independent safeguards. Changes to component DOM, Stencil compilation or browser behavior still require integration validation.

## User-reported fixes included in 0.0.44

### Textarea resize grip

In 0.0.42, normal-flow action reservation narrowed the native `textarea`, so its native resize handle ended at the text column rather than the bordered field's corner. The visible `.textarea` field now owns vertical CSS resizing and scrolling; the actual native `textarea` disables its own resize handle and stretches in the normal-flow flex layout. The icon bar stays aligned to the top and can wrap without covering text. Native `rows`, text input, selection, validation, disabled/readonly behavior and events are unchanged. The native browser handle is at the bottom inline-end corner (right in LTR, left in RTL). When the field is shrunk below its content, the outer overflow can scroll rather than clipping actions. The native textarea can also scroll its own text. Consumer CSS previously styling the inner textarea resize property/handle should target the outer `.textarea` for field resizing. CSS resizing remains browser/platform-dependent; this does not add a custom pointer or keyboard resize widget.

### Popup scrollbars

The six body-mounted popup paths now use `popup.scrollbar` and `popup.dark-scrollbar`, both declaration-only mixins: `scrollbar-width: thin`, light thumb `var(--color-neutral-400)`, dark thumb `var(--color-neutral-300)`, transparent track. The actual popup surface therefore shows behind the track; the native scrollbar is clipped to the popup's rounded scroll container. Suggestion and selected-chip menus hide horizontal overflow and continue wrapping long values. Calendar and Color Picker retain their existing ability to scroll when constrained. Scrolling remains native (mouse, wheel, touch and keyboard as supported by the browser). No global scrollbar rule, new token, JS scroll interception or hidden scrollbar is introduced. Modern browsers support the standard properties; older browsers can retain native styling. Native arrow buttons, overlay/classic behavior and exact thumb geometry remain platform-dependent, and forced-colors mode can override colors.

## Phase 5 closing inventory

| Source measure | 0.0.36 audit | 0.0.44 |
| --- | ---: | ---: |
| Component SCSS files | 29 | 29 |
| Light-DOM generic root branches | 101 | 44 |
| Light-DOM native element root branches | 20 | 12 |
| Explicit EUI element/guard branches | 36 | 128 |
| Light-DOM `:host` branches | 2 | 0 |
| Maximum nesting depth | 7 | 5 |
| Deeply nested rules | 215 | 195 |
| `!important` declarations | 50 | 43 |
| Physical horizontal declarations | 53 | 5 |
| Registered runtime customization names | 199 | 264 |
| Semantic/component token adoption (expanded) | 11/29 | 28/29 |

Remaining 44 generic branches and 12 native element branches are intentional Button/Badge compatibility selectors. The 12 independently prefixed popup-root branches (including repeated scheme branches) are also retained. Icon uses the existing external inherited hook instead of another alias. Two additional shared Sass files account for the rise from 34 to 36 inventoried files. These are source-level counts, not bundle-size or performance claims.

The Phase 5 implementation closes with the CSS gate plus targeted visual corrections, not with a claim of exhaustive browser compatibility. Full Stencil builds, real framework integration, cross-browser visual regression and accessibility/form participation remain later roadmap work. Phase 6 begins with an accessibility/forms audit after approval.
